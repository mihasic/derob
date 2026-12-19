import * as THREE from 'three';
import type { RaceResultSummary, RaceSpec, Vec3Tuple } from '../data/types';
import { RACE_CATALOG } from '../data/races';
import { createDefaultCustomization, VEHICLE_CATALOG } from '../data/vehicles';
import { VehicleEntity } from '../entities/VehicleEntity';
import type { AssetManager } from '../engine/AssetManager';
import type { SoundEngine } from '../audio/SoundEngine';
import { getLicenseForXp, useGameStore } from '../store/useGameStore';
import { telemetry } from '../store/telemetry';

interface AIRacerInstance {
  name: string;
  carName: string;
  entity: VehicleEntity;
  pos: THREE.Vector3;
  heading: number;
  verticalSpeed: number;
  speedMs: number;
  baseMaxSpeedMs: number;
  lap: number;
  cpIndex: number;
  finished: boolean;
  finishTimeMs: number;
}

const AI_DRIVER_NAMES = ['Апекс', 'ДрифтерGT', 'ТурбоМакс', 'Молния', 'НитроИмпульс', 'СеверныйВетер', 'Шторм'];

export class RaceManager {
  public activeRace: RaceSpec | null = null;
  public isCountdown = false;
  public countdownRemaining = 0;

  private raceGroup = new THREE.Group();
  private nextBeaconMesh: THREE.Mesh;
  private nextRingMesh: THREE.Mesh;
  private gpsArrowMesh: THREE.Mesh;
  private aiRacers: AIRacerInstance[] = [];

  private playerLap = 1;
  private playerCpIndex = 0;
  private raceElapsedMs = 0;
  private lapStartMs = 0;
  private bestLapMs: number | null = null;
  private raceTopSpeedMph = 0;
  private lastClearedPos: Vec3Tuple = { x: 0, y: 0.5, z: 0 };
  private lastClearedHeading = 0;
  private lastBeepSec = 4;

  constructor(
    private scene: THREE.Scene,
    private assets: AssetManager,
    private sound: SoundEngine,
    private roadHeight: (x:number,z:number)=>number,
  ) {
    this.raceGroup.name = 'ActiveRaceObjects';
    this.scene.add(this.raceGroup);

    // Tall translucent cyan/blue Driving Empire checkpoint beam
    this.nextBeaconMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(6.8, 6.8, 48, 24, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x00d2ff,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.nextBeaconMesh.visible = false;
    this.raceGroup.add(this.nextBeaconMesh);

    this.nextRingMesh = new THREE.Mesh(
      new THREE.RingGeometry(6.2, 7.6, 32),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide }),
    );
    this.nextRingMesh.rotation.x = -Math.PI / 2;
    this.nextRingMesh.visible = false;
    this.raceGroup.add(this.nextRingMesh);

    // Sleek floating directional chevron arrow above player car pointing to next checkpoint
    const arrowGeo = new THREE.ConeGeometry(0.32, 0.92, 4);
    arrowGeo.rotateX(Math.PI / 2);
    this.gpsArrowMesh = new THREE.Mesh(
      arrowGeo,
      new THREE.MeshStandardMaterial({ color: 0x00d2ff, emissive: 0x00d2ff, emissiveIntensity: 0.9 }),
    );
    this.gpsArrowMesh.visible = false;
    this.raceGroup.add(this.gpsArrowMesh);
  }

  startRace(
    raceId: string,
    playerTopSpeedMph: number,
    onTeleportPlayer: (pos: Vec3Tuple, heading: number) => void,
  ): boolean {
    const race = RACE_CATALOG.find((r) => r.id === raceId);
    if (!race) return false;

    this.abortRace();
    this.activeRace = race;
    this.isCountdown = true;
    this.countdownRemaining = 3.2;
    this.lastBeepSec = 4;
    this.playerLap = 1;
    this.playerCpIndex = 0;
    this.raceElapsedMs = 0;
    this.lapStartMs = 0;
    this.bestLapMs = null;
    this.raceTopSpeedMph = 0;
    this.lastClearedPos = { ...race.startPos };
    this.lastClearedHeading = race.startHeading;

    // Position player at starting grid
    onTeleportPlayer(race.startPos, race.startHeading);

    // Spawn AI racers staggered neatly on the starting grid!
    const fwd = new THREE.Vector3(Math.sin(race.startHeading), 0, Math.cos(race.startHeading));
    const right = new THREE.Vector3(Math.cos(race.startHeading), 0, -Math.sin(race.startHeading));

    const landSpecs = VEHICLE_CATALOG.filter((v) => v.category !== 'Boat' && v.category !== 'Aircraft' && v.category !== 'Motorcycle');
    for (let i = 0; i < race.aiCount; i++) {
      const spec = landSpecs[(i * 3 + 2) % landSpecs.length];
      const cust = createDefaultCustomization(spec);
      const colors = ['#ef4444', '#f59e0b', '#10b981', '#8b5cf6', '#ec4899', '#06b6d4'];
      cust.primaryColor = colors[i % colors.length];

      const entity = new VehicleEntity(spec, cust, this.assets);
      const row = Math.floor((i + 1) / 2);
      const laneOffset = i % 2 === 0 ? 4.2 : -4.2;
      const startVec = new THREE.Vector3(race.startPos.x, race.startPos.y, race.startPos.z)
        .addScaledVector(right, laneOffset)
        .addScaledVector(fwd, -row * 7.5);

      startVec.y = this.roadHeight(startVec.x,startVec.z);
      entity.root.position.copy(startVec);
      entity.root.rotation.y = race.startHeading;
      this.raceGroup.add(entity.root);

      // Scale AI speed nicely relative to player's car so every race feels competitive & exciting!
      const skillVariance = 0.78 + (i / Math.max(1, race.aiCount)) * 0.24;
      const targetMph = Math.max(105, Math.min(295, playerTopSpeedMph * skillVariance));

      this.aiRacers.push({
        name: AI_DRIVER_NAMES[i % AI_DRIVER_NAMES.length],
        carName: spec.name,
        entity,
        pos: startVec,
        heading: race.startHeading,
        verticalSpeed: 0,
        speedMs: 0,
        baseMaxSpeedMs: targetMph * 0.44704,
        lap: 1,
        cpIndex: 0,
        finished: false,
        finishTimeMs: 0,
      });
    }

    this.positionCheckpointVisual();
    this.nextBeaconMesh.visible = true;
    this.nextRingMesh.visible = true;
    this.gpsArrowMesh.visible = true;

    telemetry.raceActive = true;
    telemetry.raceCountdown = 3;
    telemetry.raceLap = 1;
    telemetry.raceTotalLaps = race.laps;
    telemetry.raceCheckpoint = 0;
    telemetry.raceTotalCheckpoints = race.checkpoints.length;
    telemetry.raceElapsedMs = 0;
    telemetry.raceTotalRacers = race.aiCount + 1;
    useGameStore.getState().setRaceResult(null);
    useGameStore.getState().pushToast(`Гонка «${race.name}» — на старт!`, 'race');
    return true;
  }

  getLastCheckpointRecovery(): { pos: Vec3Tuple; heading: number } | null {
    if (!this.activeRace) return null;
    return { pos: this.lastClearedPos, heading: this.lastClearedHeading };
  }

  abortRace() {
    this.activeRace = null;
    this.isCountdown = false;
    this.nextBeaconMesh.visible = false;
    this.nextRingMesh.visible = false;
    this.gpsArrowMesh.visible = false;
    for (const ai of this.aiRacers) {
      this.raceGroup.remove(ai.entity.root);
    }
    this.aiRacers = [];
    telemetry.raceActive = false;
    telemetry.raceCountdown = -1;
    telemetry.raceMissedWarning = false;
  }

  private positionCheckpointVisual() {
    if (!this.activeRace) return;
    const cp = this.activeRace.checkpoints[this.playerCpIndex];
    if (!cp) return;
    this.nextBeaconMesh.position.set(cp.x, cp.y + 24, cp.z);
    this.nextRingMesh.position.set(cp.x, Math.max(cp.y,this.roadHeight(cp.x,cp.z)) + .2, cp.z);
    const isFinal = this.playerLap === this.activeRace.laps && this.playerCpIndex === this.activeRace.checkpoints.length - 1;
    (this.nextBeaconMesh.material as THREE.MeshBasicMaterial).color.setHex(isFinal ? 0xfacc15 : 0x00d2ff);
    (this.nextRingMesh.material as THREE.MeshBasicMaterial).color.setHex(isFinal ? 0xfacc15 : 0x38bdf8);
  }

  update(dt: number, timeSec: number, playerPos: THREE.Vector3, playerSpeedMph: number, playerCarName: string) {
    if (!this.activeRace) return;
    const race = this.activeRace;

    // 1. Countdown phase (3 - 2 - 1 - GO!)
    if (this.isCountdown) {
      this.countdownRemaining -= dt;
      const ceilSec = Math.ceil(this.countdownRemaining);
      if (ceilSec < this.lastBeepSec && ceilSec >= 1 && ceilSec <= 3) {
        this.lastBeepSec = ceilSec;
        this.sound.playCountdownBeep(false);
      }
      telemetry.raceCountdown = Math.max(0, ceilSec);
      if (this.countdownRemaining <= 0) {
        this.isCountdown = false;
        telemetry.raceCountdown = -1;
        this.sound.playCountdownBeep(true);
      }
      this.updateGpsArrow(playerPos);
      return;
    }

    // 2. Active race timer & speed tracking
    this.raceElapsedMs += dt * 1000;
    this.raceTopSpeedMph = Math.max(this.raceTopSpeedMph, playerSpeedMph);
    telemetry.raceElapsedMs = this.raceElapsedMs;

    // 3. Check player checkpoint passage
    const targetCp = race.checkpoints[this.playerCpIndex];
    const distToCp = Math.hypot(playerPos.x - targetCp.x, playerPos.z - targetCp.z);
    const cpRadius = race.discipline === 'Drag' ? 14 : 18;

    if (distToCp < cpRadius) {
      this.sound.playCheckpointChime();
      const nextIdx = this.playerCpIndex + 1;
      // Record safe recovery point
      const lookTarget = race.checkpoints[nextIdx % race.checkpoints.length];
      this.lastClearedPos = { x: targetCp.x, y: this.roadHeight(targetCp.x,targetCp.z)+.5, z: targetCp.z };
      this.lastClearedHeading = Math.atan2(lookTarget.x - targetCp.x, lookTarget.z - targetCp.z);

      if (nextIdx >= race.checkpoints.length) {
        const lapTime = this.raceElapsedMs - this.lapStartMs;
        this.bestLapMs = this.bestLapMs === null ? lapTime : Math.min(this.bestLapMs, lapTime);
        this.lapStartMs = this.raceElapsedMs;

        if (this.playerLap >= race.laps) {
          this.finishRace(playerCarName);
          return;
        }
        this.playerLap++;
        this.playerCpIndex = 0;
        useGameStore.getState().pushToast(`Круг ${this.playerLap} / ${race.laps}!`, 'race');
      } else {
        this.playerCpIndex = nextIdx;
      }
      this.positionCheckpointVisual();
    }

    // 4. Advance AI racers along checkpoint path
    for (const ai of this.aiRacers) {
      if (ai.finished) continue;
      const aiTarget = race.checkpoints[ai.cpIndex];
      const dx = aiTarget.x - ai.pos.x;
      const dz = aiTarget.z - ai.pos.z;
      const dist = Math.hypot(dx, dz);

      const desiredHeading = Math.atan2(dx, dz);
      const diff = Math.atan2(Math.sin(desiredHeading - ai.heading), Math.cos(desiredHeading - ai.heading));
      ai.heading += diff * Math.min(1, dt * 4.5);

      // Slow slightly for sharp corners
      const cornerFactor = Math.max(0.52, 1 - Math.abs(diff) * 0.55);
      const targetSpeed = ai.baseMaxSpeedMs * cornerFactor;
      ai.speedMs += (targetSpeed - ai.speedMs) * Math.min(1, dt * 1.4);

      ai.pos.x += Math.sin(ai.heading) * ai.speedMs * dt;
      ai.pos.z += Math.cos(ai.heading) * ai.speedMs * dt;
      const ground = this.roadHeight(ai.pos.x,ai.pos.z);
      ai.verticalSpeed -= 15.5*dt;
      ai.pos.y += ai.verticalSpeed*dt;
      if (ai.pos.y <= ground) {
        ai.pos.y = ground;
        ai.verticalSpeed = 0;
      }

      ai.entity.root.position.copy(ai.pos);
      const dxAxle = Math.sin(ai.heading)*1.4;
      const dzAxle = Math.cos(ai.heading)*1.4;
      const grade = this.roadHeight(ai.pos.x+dxAxle,ai.pos.z+dzAxle) -
        this.roadHeight(ai.pos.x-dxAxle,ai.pos.z-dzAxle);
      const pitch = ai.verticalSpeed === 0 ? THREE.MathUtils.clamp(-Math.atan2(grade,2.8),-.23,.23) : 0;
      ai.entity.root.rotation.set(pitch,ai.heading,0,'YXZ');
      ai.entity.updateVisuals(dt, timeSec, (ai.speedMs * dt) / 0.36, THREE.MathUtils.clamp(diff, -0.4, 0.4), [.36,.36,.36,.36], {
        headlights: false,
        highBeams: false,
        braking: Math.abs(diff) > 0.6,
        leftBlinker: false,
        rightBlinker: false,
        hazards: false,
        boosting: ai.speedMs > ai.baseMaxSpeedMs * 0.9,
        siren: false,
        doorsOpen: false,
      });

      if (dist < 14) {
        if (ai.cpIndex + 1 >= race.checkpoints.length) {
          if (ai.lap >= race.laps) {
            ai.finished = true;
            ai.finishTimeMs = this.raceElapsedMs;
          } else {
            ai.lap++;
            ai.cpIndex = 0;
          }
        } else {
          ai.cpIndex++;
        }
      }
    }

    // 5. Compute Live Position & Telemetry
    const playerScore = (this.playerLap - 1) * race.checkpoints.length + this.playerCpIndex + (1 - Math.min(1, distToCp / 300));
    let rank = 1;
    for (const ai of this.aiRacers) {
      if (ai.finished) {
        rank++;
      } else {
        const aiCp = race.checkpoints[ai.cpIndex];
        const aiDist = Math.hypot(ai.pos.x - aiCp.x, ai.pos.z - aiCp.z);
        const aiScore = (ai.lap - 1) * race.checkpoints.length + ai.cpIndex + (1 - Math.min(1, aiDist / 300));
        if (aiScore > playerScore) rank++;
      }
    }

    telemetry.racePosition = rank;
    telemetry.raceLap = this.playerLap;
    telemetry.raceCheckpoint = this.playerCpIndex;
    telemetry.raceMissedWarning = distToCp > 420;
    this.nextBeaconMesh.rotation.y = timeSec * 1.1;
    this.updateGpsArrow(playerPos);
  }

  private updateGpsArrow(playerPos: THREE.Vector3) {
    if (!this.activeRace) return;
    const cp = this.activeRace.checkpoints[this.playerCpIndex];
    if (!cp) return;
    this.gpsArrowMesh.position.set(playerPos.x, playerPos.y + 3.2, playerPos.z);
    this.gpsArrowMesh.lookAt(cp.x, playerPos.y + 3.2, cp.z);
  }

  getAiRadarPositions() {
    return this.aiRacers.map((ai) => ({ x: ai.pos.x, z: ai.pos.z }));
  }

  private finishRace(playerCarName: string) {
    if (!this.activeRace) return;
    const race = this.activeRace;
    const store = useGameStore.getState();

    // Build complete standings
    const standings: { name: string; carName: string; timeMs: number; isPlayer: boolean }[] = [
      { name: 'Вы', carName: playerCarName, timeMs: this.raceElapsedMs, isPlayer: true },
    ];
    for (const ai of this.aiRacers) {
      const remainingCps =
        (race.laps - ai.lap) * race.checkpoints.length + (race.checkpoints.length - ai.cpIndex);
      const estTime = ai.finished ? ai.finishTimeMs : this.raceElapsedMs + remainingCps * 2800 + Math.random() * 1400;
      standings.push({ name: ai.name, carName: ai.carName, timeMs: estTime, isPlayer: false });
    }
    standings.sort((a, b) => a.timeMs - b.timeMs);

    const placement = standings.findIndex((s) => s.isPlayer) + 1;
    const placeMultipliers = [1.0, 0.72, 0.55, 0.42, 0.34, 0.28, 0.24];
    const placeMult = placeMultipliers[Math.min(placeMultipliers.length - 1, placement - 1)];
    const { current: license } = getLicenseForXp(store.xp);

    const cashEarned = Math.round(race.maxPayout * placeMult * license.payoutBonus);
    const xpEarned = Math.round((placement === 1 ? 320 : placement <= 3 ? 210 : 120) * (race.laps > 1 ? 1.25 : 1));
    const prevBest = store.raceBestTimes[race.id];
    const isPersonalBest = !prevBest || this.raceElapsedMs < prevBest;

    const summary: RaceResultSummary = {
      raceId: race.id,
      raceName: race.name,
      placement,
      totalRacers: standings.length,
      elapsedMs: this.raceElapsedMs,
      bestLapMs: this.bestLapMs,
      topSpeedMph: Math.round(this.raceTopSpeedMph),
      cashEarned,
      xpEarned,
      isPersonalBest,
      standings,
    };

    this.sound.playCashChime();
    this.abortRace();
    store.recordRaceFinish(summary);
  }
}
