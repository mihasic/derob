import { isIPad } from './display';
import { HALF_WORLD, dryLand } from '../world/FlightRegion';
import { Parachute } from '../entities/Parachute';
import * as THREE from 'three';
import type { OwnedVehicle, Vec3Tuple } from '../data/types';
import { createDefaultCustomization, DEFAULT_UPGRADES, getVehicleSpec } from '../data/vehicles';
import { computeEffectiveStats } from '../data/upgrades';
import { HOUSE_CATALOG } from '../data/houses';
import { AssetManager } from './AssetManager';
import { InputManager } from './InputManager';
import { LightingSystem } from './LightingSystem';
import { CameraController } from './CameraController';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { VehiclePhysics } from '../physics/VehiclePhysics';
import { CharacterPhysics } from '../physics/CharacterPhysics';
import { PlayerAvatar } from '../entities/PlayerAvatar';
import { VehicleEntity, type VehicleLightingState } from '../entities/VehicleEntity';
import { TrafficManager } from '../entities/TrafficManager';
import { NPCManager } from '../entities/NPCManager';
import { CatManager } from '../entities/CatManager';
import { MAP_POIS, WayfortMap } from '../world/WayfortMap';
import { BrookhavenTown } from '../world/BrookhavenTown';
import {
  BROOKHAVEN_HOME_PARKING_HEADING,
  BROOKHAVEN_HOME_PARKING_POS,
  BROOKHAVEN_HOME_PLOT_POS,
  BrookhavenHouseManager,
} from '../world/BrookhavenHouseManager';
import { RaceManager } from '../gameplay/RaceManager';
import { SoundEngine } from '../audio/SoundEngine';
import { ParticleSystem } from '../effects/ParticleSystem';
import { EXHAUST_FLAME_OPTIONS } from '../data/upgrades';
import { telemetry } from '../store/telemetry';
import { useGameStore } from '../store/useGameStore';

/**
 * Central Driving Empire Three.js + Rapier3D Engine.
 * Runs cleanly at 60fps outside React's render tree, publishing telemetry
 * to `telemetry` and discrete gameplay events to `useGameStore`.
 */
export class GameEngine {
  public renderer: THREE.WebGLRenderer;
  public scene: THREE.Scene;
  public camera: THREE.PerspectiveCamera;
  public assets: AssetManager;
  public input: InputManager;
  public lighting: LightingSystem;
  public cameraCtrl: CameraController;
  public physics: PhysicsWorld;
  public map!: WayfortMap;
  public brookhaven!: BrookhavenTown;
  public brookhavenHome!: BrookhavenHouseManager;
  public npcs!: NPCManager;
  public cats!: CatManager;
  public avatar: PlayerAvatar;
  public parachute = new Parachute();
  public characterPhysics!: CharacterPhysics;
  public sound: SoundEngine;
  public particles!: ParticleSystem;
  public raceManager!: RaceManager;
  public traffic!: TrafficManager;

  // Active player vehicle
  public activeVehicleEntity: VehicleEntity | null = null;
  public activeVehiclePhysics: VehiclePhysics | null = null;
  private activeOwnedId: string | null = null;
  private activeParkedCarId: string | null = null;

  // Dealership 3D Turntable preview vehicle
  private previewStageGroup = new THREE.Group();
  private previewEntity: VehicleEntity | null = null;
  private previewSpecId: string | null = null;
  private readonly studioPos = new THREE.Vector3(0, 0.8, -64);

  // House Display Driveway vehicles
  private houseDisplayGroup = new THREE.Group();
  private lastHouseDisplayKey = '';

  // Player on-foot state
  private isInVehicle = false;
  private avatarPos = new THREE.Vector3(0, 0.05, 22);
  private avatarVelY = 0;
  private avatarHeading = Math.PI; // facing Dealership showroom!
  private avatarGrounded = true;

  // Vehicle lighting/feature toggles
  private lightState: VehicleLightingState = {
    headlights: false,
    highBeams: false,
    braking: false,
    leftBlinker: false,
    rightBlinker: false,
    hazards: false,
    boosting: false,
    siren: false,
    doorsOpen: false,
  };

  // Economy & Driving Streak accumulators
  private milesSinceCashTick = 0;
  private driftSecAccumulator = 0;
  private cleanDrivingSec = 0;
  private cashPopupCounter = 0;
  private actionBannerCounter = 0;
  private airborneSec = 0;
  private continuousDriftSec = 0;
  private particleEmitTimer = 0;
  private playtimeAccumulator = 0;
  private coffeeBoostUntil = 0;
  private bikePedalPhase = 0;
  private lastAvatarSyncKey = '';

  // Test drive state
  private testDriveSpecId: string | null = null;
  private testDriveRemainingSec = 0;

  // Outlaw heist state
  private outlawPayloadCash = 0;
  private wantedStars = 0;
  private atmCooldowns = new Map<string, number>();

  // Loop state
  private rafId = 0;
  private disposed = false;
  private clock = new THREE.Clock();
  private elapsedSec = 0;
  private fpsFrames = 0;
  private fpsTimer = 0;
  private resolutionPressure = 0;

  private pixelCeiling() {
    const quality = useGameStore.getState().settings.graphicsQuality;
    const cap = isIPad ? (quality === 'low' ? 0.875 : 1) : 1.5;
    return Math.min(window.devicePixelRatio || 1, cap);
  }

  private adaptResolution(fps: number) {
    // Require sustained pressure or headroom before reallocating the drawing buffer.
    const direction = fps < 42 ? -1 : fps >= 58 ? 1 : 0;
    if (direction !== Math.sign(this.resolutionPressure)) this.resolutionPressure = 0;
    this.resolutionPressure += direction;
    if (this.resolutionPressure > -3 && this.resolutionPressure < 12) return;
    this.resolutionPressure = 0;
    const current = this.renderer.getPixelRatio();
    const ceiling = this.pixelCeiling();
    const next = Math.min(ceiling, Math.max(isIPad ? 0.625 : 1, current + direction * (isIPad ? 0.125 : 0.25)));
    if (next !== current) this.renderer.setPixelRatio(next);
  }

  constructor(private container: HTMLElement) {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, container.clientWidth / Math.max(1, container.clientHeight), 0.15, 3200);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !isIPad,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(this.pixelCeiling());
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    container.appendChild(this.renderer.domElement);

    this.assets = new AssetManager();
    this.input = new InputManager(this.renderer.domElement);
    this.lighting = new LightingSystem(this.scene);
    this.cameraCtrl = new CameraController(this.camera);
    this.physics = new PhysicsWorld();
    this.avatar = new PlayerAvatar();
    this.scene.add(this.parachute);
    this.sound = new SoundEngine();
    this.particles = new ParticleSystem(this.scene);

    this.avatar.root.position.copy(this.avatarPos);
    this.avatar.root.rotation.y = this.avatarHeading;
    this.scene.add(this.avatar.root);

    // Dealership Turntable Studio Stage (placed inside the glass Dealership showroom!)
    this.previewStageGroup.position.copy(this.studioPos);
    const stageSpot = new THREE.SpotLight(0xffffff, 80, 26, Math.PI / 3, 0.4);
    stageSpot.position.set(0, 9.5, 4);
    stageSpot.target.position.set(0, 0, 0);
    this.previewStageGroup.add(stageSpot, stageSpot.target);
    this.scene.add(this.previewStageGroup);
    this.scene.add(this.houseDisplayGroup);

    window.addEventListener('resize', this.onResize);
    window.addEventListener('pointerdown', this.unlockAudioOnce, { once: true });
    window.addEventListener('keydown', this.unlockAudioOnce, { once: true });
  }

  private unlockAudioOnce = () => {
    this.sound.unlock();
  };

  async init() {
    await this.physics.init();
    if (this.disposed) return;
    this.cameraCtrl.setRaycaster((origin, dir, maxDist) => this.physics.castStaticRay(origin, dir, maxDist));
    this.map = new WayfortMap(this.scene, this.physics, this.assets);
    this.map.build();
    this.brookhaven = new BrookhavenTown(this.scene, this.physics, this.assets);
    this.brookhavenHome = new BrookhavenHouseManager(this.scene, this.physics);
    this.brookhavenHome.sync(useGameStore.getState().brookhavenHome);
    this.characterPhysics = new CharacterPhysics(this.physics, this.avatarPos);
    this.npcs = new NPCManager(this.scene);
    this.cats = new CatManager(this.scene);
    this.raceManager = new RaceManager(this.scene, this.assets, this.sound, this.map.roadHeight);
    this.traffic = new TrafficManager(this.scene, this.assets);

    // Non-blocking HDRI load so startup is instant
    this.lighting.initHDRIs(this.assets, this.renderer);

    this.bindInputActions();

    // Spawn player's active vehicle right outside the Dealership plaza!
    const store = useGameStore.getState();
    const initialOwned = store.ownedVehicles.find((v) => v.id === store.activeVehicleId) ?? store.ownedVehicles[0];
    if (initialOwned) {
      this.spawnOwnedVehicle(initialOwned, { x: 8, y: 0.5, z: 16 }, 0);
    }

    if (store.checkpoint) {
      const { x, y, z, heading } = store.checkpoint;
      if ([x, y, z, heading].every(Number.isFinite) && Math.max(Math.abs(x), Math.abs(z)) <= HALF_WORLD)
        this.teleportTo({ x, y, z }, heading);
    }
    if (store.followingCatIds.length > 0) {
      this.cats.restoreFollowingCats(store.followingCatIds, this.avatarPos, this.avatarHeading);
    }
    window.addEventListener('pagehide', this.saveCheckpoint);
    this.refreshHouseDisplays();
    this.syncAvatarFromStore();
    this.exposeDebugHandle();

    this.clock.start();
    this.loop();
  }

  // Resume on foot at the last stable location, never in midair or during a race.
  private saveCheckpoint = () => {
    if (this.isInVehicle || this.raceManager.activeRace || this.testDriveSpecId || !this.avatarGrounded) return;
    const { x, y, z } = this.avatarPos;
    const heading = this.avatarHeading;
    const prev = useGameStore.getState().checkpoint;
    if (prev && Math.hypot(x - prev.x, y - prev.y, z - prev.z) < 0.1 && Math.abs(heading - prev.heading) < 0.05)
      return;
    useGameStore.setState({ checkpoint: { x, y, z, heading } });
  };

  private bindInputActions() {
    this.input.on('enterExit', () => this.toggleEnterExitVehicle());
    this.input.on('toggleHeadlights', () => {
      if (!this.isInVehicle) return;
      this.lightState.headlights = !this.lightState.headlights;
      if (!this.lightState.headlights) this.lightState.highBeams = false;
    });
    this.input.on('toggleHighBeams', () => {
      if (!this.isInVehicle) return;
      if (!this.lightState.headlights) this.lightState.headlights = true;
      this.lightState.highBeams = !this.lightState.highBeams;
    });
    this.input.on('toggleLeftBlinker', () => {
      if (!this.isInVehicle) return;
      this.lightState.leftBlinker = !this.lightState.leftBlinker;
      if (this.lightState.leftBlinker) this.lightState.rightBlinker = false;
    });
    this.input.on('toggleRightBlinker', () => {
      if (!this.isInVehicle) return;
      this.lightState.rightBlinker = !this.lightState.rightBlinker;
      if (this.lightState.rightBlinker) this.lightState.leftBlinker = false;
    });
    this.input.on('toggleHazards', () => {
      if (!this.isInVehicle) return;
      this.lightState.hazards = !this.lightState.hazards;
    });
    this.input.on('toggleCruise', () => {
      if (!this.isInVehicle || !this.activeVehiclePhysics) return;
      this.activeVehiclePhysics.toggleCruiseControl(telemetry.speedMph);
    });
    this.input.on('toggleTransmission', () => {
      if (!this.activeVehiclePhysics) return;
      this.activeVehiclePhysics.transmissionMode =
        this.activeVehiclePhysics.transmissionMode === 'auto' ? 'manual' : 'auto';
      useGameStore
        .getState()
        .pushToast(`Коробка передач: ${this.activeVehiclePhysics.transmissionMode === 'auto' ? 'АВТО' : 'МЕХАНИКА'}`, 'info');
    });
    this.input.on('shiftUp', () => {
      if (this.isInVehicle && this.activeVehiclePhysics?.transmissionMode === 'manual') {
        this.activeVehiclePhysics.shiftUp();
      }
    });
    this.input.on('shiftDown', () => {
      if (this.isInVehicle && this.activeVehiclePhysics?.transmissionMode === 'manual') {
        this.activeVehiclePhysics.shiftDown();
      }
    });
    this.input.on('cycleCamera', () => {
      const mode = this.cameraCtrl.cycleMode();
      telemetry.cameraMode = mode;
      const modeRu: Record<string, string> = { chase: 'Позади', far: 'Дальняя', hood: 'Капот', cockpit: 'Салон', cinematic: 'Кино' };
      useGameStore.getState().pushToast(`Камера: ${modeRu[mode] ?? mode}`, 'info');
    });
    this.input.on('recoverVehicle', () =>
      this.map.airfield.active ? this.returnToHangar() : this.recoverOrCheckpointReset(),
    );
    this.input.on('toggleDoors', () => {
      if (!this.activeVehicleEntity) return;
      this.lightState.doorsOpen = !this.lightState.doorsOpen;
    });
    this.input.on('toggleSiren', () => {
      const store = useGameStore.getState();
      if (store.teamRole === 'police' || this.activeVehicleEntity?.spec.category === 'Police') {
        this.lightState.siren = !this.lightState.siren;
      }
    });
    this.input.on('interactZone', () => this.handleInteractKey());
  }

  // --- PUBLIC ACTIONS CALLED BY UI ---

  spawnOwnedVehicle(owned: OwnedVehicle, customPos?: Vec3Tuple, customHeading?: number, autoEnter = false) {
    this.endTestDrive(false);
    this.restoreBorrowedParkedCar();
    const spec = getVehicleSpec(owned.specId);

    // Choose smart spawn location (water for Boats, Airport/open for Helicopter, nearby road for Cars)
    let pos: Vec3Tuple = customPos ?? {
      x: this.avatarPos.x + Math.sin(this.avatarHeading) * 5.5,
      y: 0.5,
      z: this.avatarPos.z + Math.cos(this.avatarHeading) * 5.5,
    };
    let heading = customHeading ?? this.avatarHeading;

    if (!customPos) {
      if (spec.category === 'Boat') {
        pos = { x: 740, y: 0.5, z: 920 };
        heading = 0;
      } else if (spec.category === 'Aircraft') {
        pos = { x: -245, y: 0.75, z: 1240 };
        heading = Math.PI / 2;
      }
    }

    this.destroyActiveVehicle();

    this.activeOwnedId = owned.id;
    this.activeVehicleEntity = new VehicleEntity(spec, owned.customization, this.assets);
    this.activeVehiclePhysics = new VehiclePhysics(this.physics, spec, owned.upgrades, pos, heading);
    this.activeVehiclePhysics.transmissionMode = useGameStore.getState().settings.transmissionDefault;
    this.scene.add(this.activeVehicleEntity.root);

    this.lightState.doorsOpen = false;
    this.lightState.siren = false;
    telemetry.hasActiveVehicle = true;
    telemetry.activeOwnedVehicleId = owned.id;
    telemetry.activeVehicleSpecId = spec.id;

    if (autoEnter) {
      this.enterActiveVehicle();
    } else if (this.isInVehicle) {
      this.seatAvatarInVehicle();
    }
  }

  /**
   * Completely puts away / despawns the active vehicle into the Garage so ONLY the player's
   * next chosen vehicle will be active in the world (and removes it from beside the house too!).
   */
  despawnActiveVehicle(silent = false) {
    if (this.raceManager.activeRace) {
      useGameStore.getState().pushToast('Сначала завершите или покиньте гонку!', 'warn');
      return;
    }
    if (this.isInVehicle) {
      this.exitActiveVehicle();
    }
    this.endTestDrive(false);
    this.restoreBorrowedParkedCar();
    this.destroyActiveVehicle();
    this.activeOwnedId = null;
    telemetry.hasActiveVehicle = false;
    telemetry.activeOwnedVehicleId = null;
    telemetry.activeVehicleSpecId = null;
    telemetry.isUpsideDown = false;
    telemetry.speedMph = 0;
    telemetry.speedKmh = 0;
    if (!silent) {
      useGameStore.getState().pushToast('🚗 Машина убрана в гараж! Выберите авто в «Гараже».', 'info');
    }
  }

  /**
   * Spawns ONLY the chosen owned vehicle parked neatly on the driveway right next to the house!
   */
  parkOwnedVehicleAtHome(owned: OwnedVehicle) {
    if (this.isInVehicle) {
      this.exitActiveVehicle();
    }
    this.spawnOwnedVehicle(owned, BROOKHAVEN_HOME_PARKING_POS, BROOKHAVEN_HOME_PARKING_HEADING, false);
    const spec = getVehicleSpec(owned.specId);
    useGameStore.getState().pushToast(`🏠 ${spec.name} теперь стоит рядом с вашим домом!`, 'info');
  }

  startTestDrive(specId: string) {
    const spec = getVehicleSpec(specId);
    this.destroyActiveVehicle();
    this.testDriveSpecId = specId;
    this.testDriveRemainingSec = 60;
    this.activeOwnedId = null;

    const spawnPos =
      spec.category === 'Boat'
        ? { x: 740, y: 0.5, z: 920 }
        : spec.category === 'Aircraft'
          ? { x: -245, y: 0.75, z: 1240 }
          : { x: 0, y: 0.5, z: 10 };

    this.activeVehicleEntity = new VehicleEntity(spec, createDefaultCustomization(spec), this.assets);
    this.activeVehiclePhysics = new VehiclePhysics(
      this.physics,
      spec,
      { ...DEFAULT_UPGRADES },
      spawnPos,
      spec.category === 'Aircraft' ? Math.PI / 2 : 0,
    );
    this.scene.add(this.activeVehicleEntity.root);
    telemetry.hasActiveVehicle = true;
    telemetry.activeOwnedVehicleId = null;
    telemetry.activeVehicleSpecId = spec.id;
    useGameStore.getState().setActiveModal('none');
    this.enterActiveVehicle();
    useGameStore.getState().pushToast(`Тест-драйв: ${spec.name} (60 с)!`, 'info');
  }

  endTestDrive(restoreOwned = true) {
    if (!this.testDriveSpecId) return;
    this.testDriveSpecId = null;
    this.testDriveRemainingSec = 0;
    telemetry.testDriveRemainingSec = 0;
    if (restoreOwned) {
      const store = useGameStore.getState();
      const owned = store.ownedVehicles.find((v) => v.id === store.activeVehicleId) ?? store.ownedVehicles[0];
      if (owned) {
        this.spawnOwnedVehicle(owned, { x: 8, y: 0.5, z: 18 }, 0, false);
        this.exitActiveVehicle();
      }
      store.pushToast('Тест-драйв завершён — вы вернулись к своей машине.', 'info');
    }
  }

  syncActiveVehicleFromStore() {
    if (!this.activeOwnedId || !this.activeVehicleEntity || !this.activeVehiclePhysics) return;
    const owned = useGameStore.getState().ownedVehicles.find((v) => v.id === this.activeOwnedId);
    if (!owned) return;
    this.activeVehicleEntity.applyCustomization(owned.customization);
    this.activeVehiclePhysics.updateUpgrades(owned.upgrades);
  }

  syncAvatarFromStore() {
    const s = useGameStore.getState();
    const key = JSON.stringify({ p: s.rpProfile, j: s.rpJob, t: s.equippedTool });
    if (key === this.lastAvatarSyncKey) return;
    this.lastAvatarSyncKey = key;
    this.avatar.applyRpProfile(s.rpProfile, s.rpJob);
    this.avatar.setEquippedTool(s.equippedTool);
  }

  /**
   * Triggers the active Brookhaven Backpack Tool action (Flashlight toggle, C4 Blast,
   * Fire Extinguisher foam spray, Coffee speed boost, Guitar chord strum, Skateboard kickflip,
   * Balloon float jump, Doctor stethoscope heal, Smartphone selfie!).
   */
  useEquippedTool() {
    const store = useGameStore.getState();
    const tool = store.equippedTool;
    if (tool === 'none') return;
    const focus = this.getFocusPos();

    if (tool === 'flashlight') {
      this.avatar.flashlightOn = !this.avatar.flashlightOn;
      store.pushToast(`Фонарик ${this.avatar.flashlightOn ? 'ВКЛ' : 'ВЫКЛ'}`, 'info');
    } else if (tool === 'c4') {
      this.sound.playTone(95, 0.4, 'sawtooth', 0.22);
      this.particles.emitBurst(focus, 0xf97316, 30);
      const vaultSpot = this.brookhaven.spots.find((x) => x.kind === 'bank_vault');
      const safeDist = Math.hypot(focus.x - this.brookhavenHome.safePos.x, focus.z - this.brookhavenHome.safePos.z);
      if (vaultSpot && Math.hypot(focus.x - vaultSpot.pos.x, focus.z - vaultSpot.pos.z) < 12) {
        this.brookhaven.openBankVault();
        store.pushToast('C4 ВЗОРВАНА! Хранилище банка открыто!', 'warn');
      } else if (safeDist < 10 && this.brookhavenHome.collectSafe()) {
        this.triggerActionReward('СЕЙФ ВЗЛОМАН!', 'Добыча из домашнего сейфа', 8000, 'ring', focus);
      } else {
        store.pushToast('БУМ! C4 взорвана! (Используйте у хранилища банка или сейфа)', 'warn');
      }
    } else if (tool === 'extinguisher') {
      const fwd = new THREE.Vector3(Math.sin(this.avatarHeading), 0, Math.cos(this.avatarHeading));
      for (let i = 0; i < 14; i++) {
        this.particles.spawn(
          focus.x + fwd.x * 1.1,
          focus.y + 1.1,
          focus.z + fwd.z * 1.1,
          fwd.x * (7 + Math.random() * 4) + (Math.random() - 0.5) * 2,
          (Math.random() - 0.3) * 2,
          fwd.z * (7 + Math.random() * 4) + (Math.random() - 0.5) * 2,
          0xf8fafc,
          0.6,
          0.65,
          2.2,
        );
      }
      const distHome = Math.hypot(focus.x - BROOKHAVEN_HOME_PLOT_POS.x, focus.z - BROOKHAVEN_HOME_PLOT_POS.z);
      if (store.brookhavenHome.onFire && distHome < 28) {
        store.updateBrookhavenHome({ onFire: false });
        this.triggerActionReward('ПОЖАР ПОТУШЕН!', 'Премия пожарного', 5000, 'stunt', focus);
      } else {
        store.pushToast('Пена из огнетушителя!', 'info');
      }
    } else if (tool === 'coffee') {
      this.coffeeBoostUntil = this.elapsedSec + 15;
      this.avatar.playConsumeAnimation(() => {
        if (useGameStore.getState().equippedTool !== 'coffee') return;
        store.setEquippedTool('none');
        this.syncAvatarFromStore();
      });
      this.sound.playTone(620, 0.1, 'sine', 0.12);
      setTimeout(() => this.sound.playTone(840, 0.14, 'sine', 0.12), 110);
      this.particles.emitBurst(new THREE.Vector3(focus.x, focus.y + 1.5, focus.z), 0x34d399, 12);
      store.pushToast('☕ Вкусный кофе выпит — заряд бодрости и ускорение на 15 с!', 'cash');
    } else if (tool === 'soda') {
      this.coffeeBoostUntil = this.elapsedSec + 12;
      this.avatar.playConsumeAnimation();
      this.sound.playTone(760, 0.08, 'triangle', 0.12);
      setTimeout(() => this.sound.playTone(1040, 0.12, 'sine', 0.11), 90);
      this.particles.emitBurst(new THREE.Vector3(focus.x, focus.y + 1.5, focus.z), 0x38bdf8, 16);
      store.pushToast('🥤 Освежающая газировка! Пузырьки и прилив сил (+скорость)!', 'info');
    } else if (tool === 'burger' || tool === 'pizza' || tool === 'donut' || tool === 'icecream') {
      this.avatar.playConsumeAnimation();
      this.sound.playTone(320, 0.07, 'triangle', 0.12);
      setTimeout(() => this.sound.playTone(460, 0.08, 'triangle', 0.12), 120);
      const foodColor = tool === 'donut' || tool === 'icecream' ? 0xf472b6 : 0xfacc15;
      this.particles.emitBurst(new THREE.Vector3(focus.x, focus.y + 1.5, focus.z), foodColor, 14);
      const labels: Record<string, string> = {
        burger: '🍔 Вы съели сочный бургер! Очень вкусно!',
        pizza: '🍕 Вы съели горячий кусочек пиццы! Ням-ням!',
        donut: '🍩 Сладкий глазированный пончик — настроение на максимум!',
        icecream: '🍦 Вкусное мороженое в рожке! Освежает!',
      };
      store.pushToast(labels[tool], 'cash');
    } else if (tool === 'guitar') {
      const notes = [261.6, 329.6, 392.0, 523.2];
      notes.forEach((f, idx) => setTimeout(() => this.sound.playTone(f, 0.35, 'triangle', 0.14), idx * 75));
      this.particles.emitBurst(focus, 0xa855f7, 10);
      store.pushToast('Живая музыка у канала!', 'info');
    } else if (tool === 'skateboard') {
      this.avatar.setEmote('backflip');
      store.pushToast('Классный кикфлип на скейте!', 'race');
    } else if (tool === 'balloon') {
      if (!this.isInVehicle) {
        this.avatarVelY = 12.5;
        this.avatarGrounded = false;
      }
      store.pushToast('Полёт с воздушным шаром!', 'info');
    } else if (tool === 'stethoscope') {
      const npc = this.npcs.getNearestNpc(focus, 9);
      this.particles.emitBurst(focus, 0x38bdf8, 16);
      if (npc) {
        this.triggerActionReward('МЕДПОМОЩЬ!', `Вылечили жителя (${npc.name})`, 1500, 'stunt', focus);
      } else {
        store.pushToast('Подойдите к любому жителю и нажмите для лечения (+€1 500)!', 'info');
      }
    } else if (tool === 'phone') {
      this.sound.playTone(1200, 0.08, 'sine', 0.1);
      this.particles.emitBurst(focus, 0x38bdf8, 8);
      store.pushToast('Щёлк! Селфи готово!', 'info');
    }
  }

  private getActiveVehiclePoseMode(): 'car' | 'moto' | 'bicycle' {
    const cat = this.activeVehicleEntity?.spec.category;
    if (cat === 'Bicycle') return 'bicycle';
    if (cat === 'Motorcycle') return 'moto';
    return 'car';
  }

  enterActiveVehicle() {
    if (!this.activeVehicleEntity || !this.activeVehiclePhysics) return;
    const wasInVehicle = this.isInVehicle;
    this.isInVehicle = true;
    this.characterPhysics?.setEnabled(false);
    const attachedCats = this.seatAvatarInVehicle();
    if (attachedCats.length > 0 && !wasInVehicle) {
      this.sound.playCatMeow();
      const names = attachedCats.map((c) => c.name).join(', ');
      useGameStore
        .getState()
        .pushToast(
          attachedCats.length === 1
            ? `🐾 ${names} поехал с вами!`
            : `🐾 Котики (${names}) поехали вместе с вами!`,
          'info',
        );
    }
  }

  private seatAvatarInVehicle() {
    if (!this.activeVehicleEntity) return [];
    this.activeVehicleEntity.driverSeatAnchor.add(this.avatar.root);
    this.avatar.root.position.set(0, 0, 0);
    this.avatar.root.rotation.set(0, 0, 0);
    this.avatar.setSeatedPose(true, 0, this.getActiveVehiclePoseMode(), this.bikePedalPhase);
    return this.cats?.attachFollowingCatToVehicle(this.activeVehicleEntity.catSeatAnchor) ?? [];
  }

  private syncFollowingCatsToStore() {
    const ids = this.cats?.getFollowingCats().map((c) => c.id) ?? [];
    useGameStore.getState().setFollowingCatIds(ids);
  }

  dismissCat(catId: string) {
    const dropPos = this.isInVehicle && this.activeVehiclePhysics
      ? (() => {
          const t = this.activeVehiclePhysics.chassisBody.translation();
          return { x: t.x + 2.2, y: 0.04, z: t.z };
        })()
      : undefined;
    const cat = this.cats?.unfollowCat(catId, dropPos);
    if (cat) {
      this.syncFollowingCatsToStore();
      this.sound.playTone(420, 0.1, 'triangle', 0.1);
      useGameStore.getState().pushToast(`🐾 ${cat.name} больше не ходит за вами.`, 'info');
    }
  }

  dismissAllCats() {
    const dropPos = this.isInVehicle && this.activeVehiclePhysics
      ? (() => {
          const t = this.activeVehiclePhysics.chassisBody.translation();
          return { x: t.x + 2.2, y: 0.04, z: t.z };
        })()
      : undefined;
    const count = this.cats?.unfollowAllCats(dropPos) ?? 0;
    if (count > 0) {
      this.syncFollowingCatsToStore();
      this.sound.playTone(380, 0.12, 'triangle', 0.1);
      useGameStore.getState().pushToast('🐾 Котики больше не ходят за вами.', 'info');
    }
  }

  exitActiveVehicle() {
    if (!this.isInVehicle || !this.activeVehiclePhysics || !this.activeVehicleEntity) return;
    this.isInVehicle = false;
    const t = this.activeVehiclePhysics.chassisBody.translation();
    const rot = this.activeVehiclePhysics.chassisBody.rotation();
    const q = new THREE.Quaternion(rot.x, rot.y, rot.z, rot.w);
    const leftSide = new THREE.Vector3(-2.3, 0, 0).applyQuaternion(q);
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(q);

    this.scene.add(this.avatar.root);
    this.avatarPos.set(t.x + leftSide.x, Math.max(0.05, t.y - 0.25), t.z + leftSide.z);
    this.avatarHeading = Math.atan2(fwd.x, fwd.z);
    this.characterPhysics?.setEnabled(true, this.avatarPos);
    this.avatar.root.position.copy(this.avatarPos);
    this.avatar.root.rotation.set(0, this.avatarHeading, 0);
    this.avatar.setSeatedPose(false);

    // Hop companion cat out right beside the player so it keeps following on foot!
    const catExitPos = this.avatarPos.clone().addScaledVector(fwd, 1.35);
    this.cats?.detachFollowingCatFromVehicle(catExitPos, this.avatarHeading);
  }

  private restoreBorrowedParkedCar() {
    if (!this.activeParkedCarId) return;
    const prev = this.map?.parkedCars.find((p) => p.id === this.activeParkedCarId);
    if (prev) {
      prev.group.visible = true;
      if (prev.colliderBody) {
        prev.colliderBody.setTranslation({ x: prev.pos.x, y: 0.8, z: prev.pos.z }, true);
      }
    }
    this.activeParkedCarId = null;
  }

  /**
   * Lets the player hop into and drive ANY parked showcase/town vehicle around HavenDrive
   * (Ferrari 458, Future Hypercar, Police Cruiser, Firetruck, Ambulance, Yellow Cab, SUV, Track Racer)!
   */
  enterWorldParkedCar(parkedId: string) {
    const parked = this.map.parkedCars.find((p) => p.id === parkedId);
    if (!parked || !parked.group.visible) return;
    this.endTestDrive(false);
    this.restoreBorrowedParkedCar();
    this.destroyActiveVehicle();

    parked.group.visible = false;
    if (parked.colliderBody) {
      parked.colliderBody.setTranslation({ x: parked.pos.x, y: -80, z: parked.pos.z }, true);
    }
    this.activeParkedCarId = parked.id;
    this.activeOwnedId = null;

    const spec = getVehicleSpec(parked.specId);
    this.activeVehicleEntity = new VehicleEntity(spec, createDefaultCustomization(spec), this.assets);
    this.activeVehiclePhysics = new VehiclePhysics(this.physics, spec, { ...DEFAULT_UPGRADES }, parked.pos, parked.heading);
    this.activeVehiclePhysics.transmissionMode = useGameStore.getState().settings.transmissionDefault;
    this.scene.add(this.activeVehicleEntity.root);
    telemetry.hasActiveVehicle = true;
    telemetry.activeOwnedVehicleId = null;
    telemetry.activeVehicleSpecId = spec.id;

    this.enterActiveVehicle();
    useGameStore.getState().pushToast(`За рулём: ${spec.name}!`, 'info');
  }

  private getNearestEnterableParkedCar(maxDist = 6.5) {
    let best = null as (typeof this.map.parkedCars)[number] | null;
    let bestD = maxDist;
    for (const p of this.map.parkedCars) {
      if (!p.group.visible) continue;
      const d = Math.hypot(p.pos.x - this.avatarPos.x, p.pos.z - this.avatarPos.z);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  private deployParachute(heading: number, speed: number) {
    this.avatarGrounded = false;
    this.avatarVelY = 0;
    this.parachute.deploy(this.avatarPos,heading,speed);
  }

  private glide(dt: number) {
    const chute = this.parachute;
    const delta = chute.step(dt,this.input.state);
    const result = this.characterPhysics.move(delta.x,delta.y,delta.z);
    this.avatarPos.copy(result.feetPos);
    this.avatarHeading = chute.heading;
    this.avatar.root.position.copy(this.avatarPos);
    this.avatar.root.rotation.y = chute.heading;
    this.avatarGrounded = result.grounded;
    this.avatar.update(dt,1,result.grounded,!result.grounded);
    chute.position.copy(this.avatarPos);
    if (result.grounded) {
      chute.visible = false;
      chute.held.clear();
      this.cameraCtrl.orbitYaw = chute.heading + Math.PI;
      if (!dryLand(this.avatarPos.x,this.avatarPos.z)) {
        this.teleportToAirport();
        useGameStore.getState().pushToast('Спасатели доставили вас на аэродром.', 'info');
      }
      this.saveCheckpoint();
    }
  }

  private flightInteraction() {
    if (this.parachute.visible) return true;
    const field = this.map.airfield;
    if (field.active) {
      const { group, jet } = field.active;
      const airborne = group.position.y > .16;
      if (!airborne && field.speed >= 2) {
        field.message = 'Сначала остановитесь';
        return true;
      }
      const offset = new THREE.Vector3(jet ? -5 : -2, airborne ? 1 : 0, jet ? 10 : 2)
        .applyAxisAngle(new THREE.Vector3(0,1,0),field.heading);
      this.avatarPos.copy(group.position).add(offset);
      this.avatarHeading = field.heading;
      this.avatar.root.position.copy(this.avatarPos);
      this.avatar.root.visible = true;
      this.characterPhysics.setEnabled(true,this.avatarPos);
      this.cameraCtrl.orbitYaw = field.heading + Math.PI;
      field.park(airborne);
      if (airborne) this.deployParachute(field.heading,field.speed);
      return true;
    }
    if (
      this.isInVehicle ||
      this.raceManager.activeRace ||
      this.testDriveSpecId ||
      useGameStore.getState().activeModal !== 'none' ||
      !field.board(this.avatarPos)
    )
      return false;
    this.saveCheckpoint();
    this.characterPhysics.setEnabled(false);
    this.avatar.root.visible = false;
    return true;
  }

  returnToHangar(reason?: string) {
    this.map.airfield.park();
    this.characterPhysics.setEnabled(true,this.avatarPos);
    this.avatar.root.visible = true;
    if (reason) useGameStore.getState().pushToast(reason + ' • Возврат в ангар', 'warn');
  }

  toggleEnterExitVehicle() {
    if (this.flightInteraction()) return;
    if (this.isInVehicle) {
      if (this.raceManager.activeRace) {
        useGameStore.getState().pushToast('Завершите или покиньте гонку перед выходом!', 'warn');
        return;
      }
      const jump = this.activeVehicleEntity?.spec.category === 'Aircraft' &&
        this.activeVehiclePhysics && this.activeVehiclePhysics.chassisBody.translation().y > 2;
      const speed = telemetry.speedKmh / 3.6;
      this.exitActiveVehicle();
      if (jump) this.deployParachute(this.avatarHeading,speed);
      return;
    }
    // Check if standing near ANY parked street/showroom/emergency car first!
    const nearParked = this.getNearestEnterableParkedCar(6.8);
    if (nearParked) {
      const distActive = this.activeVehiclePhysics
        ? Math.hypot(
            this.activeVehiclePhysics.chassisBody.translation().x - this.avatarPos.x,
            this.activeVehiclePhysics.chassisBody.translation().z - this.avatarPos.z,
          )
        : 999;
      const distParked = Math.hypot(nearParked.pos.x - this.avatarPos.x, nearParked.pos.z - this.avatarPos.z);
      if (distParked < distActive) {
        this.enterWorldParkedCar(nearParked.id);
        return;
      }
    }
    if (!this.activeVehiclePhysics) {
      useGameStore.getState().pushToast('Машина убрана в гараж — откройте «Гараж», чтобы выбрать авто!', 'info');
      return;
    }
    this.enterActiveVehicle();
  }

  orderCafeItem(item: 'coffee' | 'soda' | 'burger' | 'pizza' | 'donut' | 'icecream', consumeNow: boolean) {
    const store = useGameStore.getState();
    store.setEquippedTool(item);
    this.syncAvatarFromStore();
    if (consumeNow) {
      this.useEquippedTool();
    } else {
      const heldLabels: Record<typeof item, string> = {
        coffee: '☕ Вы взяли кофе в руки! Нажмите кнопку внизу, чтобы выпить.',
        soda: '🥤 Вы взяли газировку в руки! Нажмите кнопку внизу, чтобы выпить.',
        burger: '🍔 Вы взяли бургер в руки! Нажмите кнопку внизу, чтобы съесть.',
        pizza: '🍕 Вы взяли пиццу в руки! Нажмите кнопку внизу, чтобы съесть.',
        donut: '🍩 Вы взяли пончик в руки! Нажмите кнопку внизу, чтобы съесть.',
        icecream: '🍦 Вы взяли мороженое в руки! Нажмите кнопку внизу, чтобы съесть.',
      };
      store.pushToast(heldLabels[item], 'info');
    }
  }

  teleportToCafe() {
    if (this.isInVehicle) {
      this.exitActiveVehicle();
    }
    this.teleportTo({ x: -64, y: 0.05, z: 112 }, Math.PI);
    useGameStore.getState().pushToast('☕ Добро пожаловать в кофейню! Нажмите [E] у стойки.', 'info');
  }

  teleportToAirport() {
    if (this.raceManager.activeRace) {
      useGameStore.getState().pushToast('Сначала завершите гонку.', 'warn');
      return;
    }
    this.endTestDrive();
    if (this.isInVehicle) this.exitActiveVehicle();
    const airport = MAP_POIS.find(p => p.id === 'poi-airport')!;
    this.avatarVelY = 0;
    this.teleportTo(airport.pos, airport.heading);
    this.setGpsTarget(null);
  }

  teleportToHome() {
    const store = useGameStore.getState();
    if (!store.brookhavenHome.spawned) {
      store.updateBrookhavenHome({ spawned: true });
    }
    if (this.isInVehicle) {
      this.exitActiveVehicle();
    }
    this.avatarPos.set(BROOKHAVEN_HOME_PLOT_POS.x, 0.05, BROOKHAVEN_HOME_PLOT_POS.z + 12.8);
    this.avatarHeading = Math.PI;
    this.cameraCtrl.orbitYaw = Math.PI * 2;
    this.characterPhysics?.teleport(this.avatarPos);
    this.avatar.root.position.copy(this.avatarPos);
    this.avatar.root.rotation.y = this.avatarHeading;
    this.cats?.teleportFollowingCatNear(this.avatarPos, this.avatarHeading);

    // Park the player's currently active car neatly on the home driveway (never spawns if user put it away!)
    if (this.activeVehiclePhysics) {
      this.activeVehiclePhysics.teleport(BROOKHAVEN_HOME_PARKING_POS, BROOKHAVEN_HOME_PARKING_HEADING);
    }
    store.pushToast('Телепорт к дому! Нажмите [E] у двери, чтобы войти.', 'info');
  }

  teleportTo(pos: Vec3Tuple, heading = 0) {
    if (this.isInVehicle && this.activeVehiclePhysics) {
      this.activeVehiclePhysics.teleport(pos, heading);
    } else {
      this.avatarPos.set(pos.x, Math.max(0.05, pos.y), pos.z);
      this.avatarHeading = heading;
      this.cameraCtrl.orbitYaw = heading + Math.PI;
      this.characterPhysics?.teleport(this.avatarPos);
      this.avatar.root.position.copy(this.avatarPos);
      this.avatar.root.rotation.y = heading;
      this.cats?.teleportFollowingCatNear(this.avatarPos, heading);
      const isNearHome = pos.x > 20 && pos.x < 70 && pos.z > 90 && pos.z < 145;
      if (this.activeVehiclePhysics && pos.y < 2.0 && !isNearHome) {
        this.activeVehiclePhysics.teleport({ x: pos.x + 6, y: pos.y + 0.5, z: pos.z }, heading);
      }
    }
  }

  startRaceById(raceId: string) {
    if (!this.activeVehiclePhysics || !this.activeVehicleEntity) {
      const store = useGameStore.getState();
      const owned = store.ownedVehicles.find((v) => v.id === store.activeVehicleId) ?? store.ownedVehicles[0];
      if (owned) this.spawnOwnedVehicle(owned, undefined, undefined, true);
    }
    if (!this.isInVehicle) this.enterActiveVehicle();

    const eff = computeEffectiveStats(this.activeVehiclePhysics!.spec, this.activeVehiclePhysics!.upgrades);
    useGameStore.getState().setActiveModal('none');
    this.raceManager.startRace(raceId, eff.topSpeedMph, (pos, heading) => {
      this.activeVehiclePhysics?.teleport(pos, heading);
    });
  }

  recoverOrCheckpointReset(turnAround = false) {
    if (!this.activeVehiclePhysics) return;
    const raceRec = this.raceManager.getLastCheckpointRecovery();
    if (raceRec && !turnAround) {
      this.activeVehiclePhysics.teleport(raceRec.pos, raceRec.heading);
      useGameStore.getState().pushToast('Возврат к контрольной точке', 'info');
    } else {
      this.activeVehiclePhysics.recoverUpright(turnAround);
      useGameStore.getState().pushToast(turnAround ? 'Машина развёрнута на 180°' : 'Машина поставлена на колёса!', 'info');
    }
  }

  setGpsTarget(name: string | null, pos?: Vec3Tuple) {
    telemetry.gpsTarget = name && pos ? { name, pos } : null;
  }

  refreshHouseDisplays() {
    const store = useGameStore.getState();
    const key = JSON.stringify({ h: store.ownedHouses, s: store.houseDisplaySlots, v: store.ownedVehicles.map((x) => [x.id, x.customization.primaryColor]) });
    if (key === this.lastHouseDisplayKey) return;
    this.lastHouseDisplayKey = key;

    this.houseDisplayGroup.clear();
    for (const houseId of store.ownedHouses) {
      const house = HOUSE_CATALOG.find((h) => h.id === houseId);
      if (!house) continue;
      const slots = store.houseDisplaySlots[houseId] ?? [];
      slots.forEach((ownedId, idx) => {
        if (!ownedId || !house.displaySlots[idx]) return;
        const owned = store.ownedVehicles.find((v) => v.id === ownedId);
        if (!owned) return;
        const spec = getVehicleSpec(owned.specId);
        const displayCar = new VehicleEntity(spec, owned.customization, this.assets);
        const slot = house.displaySlots[idx];
        displayCar.root.position.set(slot.pos.x, this.map.roadHeight(slot.pos.x,slot.pos.z), slot.pos.z);
        displayCar.root.rotation.y = slot.heading;
        this.houseDisplayGroup.add(displayCar.root);
      });
    }
  }

  private destroyActiveVehicle() {
    this.cats?.detachFollowingCatFromVehicle();
    if (this.isInVehicle) {
      this.scene.add(this.avatar.root);
      this.avatar.setSeatedPose(false);
    }
    if (this.activeVehicleEntity) {
      this.scene.remove(this.activeVehicleEntity.root);
      this.activeVehicleEntity = null;
    }
    if (this.activeVehiclePhysics) {
      this.activeVehiclePhysics.dispose();
      this.activeVehiclePhysics = null;
    }
  }

  private handleInteractKey() {
    if (this.flightInteraction()) return;
    const store = useGameStore.getState();
    if (store.activeModal !== 'none') return;

    const focus = this.getFocusPos();
    // 1. Check nearby interactive world zones
    for (const z of this.map.interactiveZones) {
      const dist = Math.hypot(focus.x - z.pos.x, focus.z - z.pos.z);
      if (dist <= z.radius) {
        if (z.kind === 'dealership' || z.kind === 'boats_dealership' || z.kind === 'aircraft_dealership') {
          store.setActiveModal('dealership');
          return;
        }
        if (z.kind === 'garage') {
          store.setActiveModal('customize');
          return;
        }
        if (z.kind === 'houses_dealership') {
          store.setActiveModal('houses');
          return;
        }
        if (z.kind === 'race' && z.raceId) {
          this.startRaceById(z.raceId);
          return;
        }
        if (z.kind === 'police_hq') {
          store.setTeamRole('police');
          return;
        }
        if (z.kind === 'atm') {
          const readyAt = this.atmCooldowns.get(z.id) ?? 0;
          if (this.elapsedSec < readyAt) {
            store.pushToast('Этот банкомат пуст — найдите другой!', 'warn');
            return;
          }
          if (store.teamRole !== 'outlaw') store.setTeamRole('outlaw');
          this.atmCooldowns.set(z.id, this.elapsedSec + 45);
          this.outlawPayloadCash += 12500;
          this.wantedStars = Math.min(5, this.wantedStars + 1);
          this.sound.playCashChime();
          this.setGpsTarget('Склад в порту', { x: 660, y: 0.5, z: -120 });
          store.pushToast(`Банкомат взломан! Добыча €${this.outlawPayloadCash.toLocaleString()} — везите в порт!`, 'warn');
          return;
        }
        if (z.kind === 'outlaw_hideout' && this.outlawPayloadCash > 0) {
          const payout = this.outlawPayloadCash;
          this.outlawPayloadCash = 0;
          this.wantedStars = 0;
          this.setGpsTarget(null);
          this.sound.playCashChime();
          store.recordJobAction(payout, 'Добыча успешно доставлена!');
          return;
        }
      }
    }

    // 1a. Interactive House Doors (Front Entrance + Bedroom + Gaming Room + Bathroom!)
    if (!this.isInVehicle && store.brookhavenHome.spawned) {
      const nearDoor = this.brookhavenHome.getNearestDoor(focus, 3.8);
      if (nearDoor) {
        const res = this.brookhavenHome.toggleDoor(nearDoor.id);
        if (res.locked) {
          this.sound.playTone(180, 0.16, 'sawtooth', 0.12);
          store.pushToast('Входная дверь заперта! Откройте замок в меню «Дома».', 'warn');
        } else if (res.ok) {
          this.sound.playTone(res.isOpen ? 520 : 340, 0.1, 'triangle', 0.12);
          store.pushToast(`${res.label}: ${res.isOpen ? 'открыта' : 'закрыта'}`, 'info');
        }
        return;
      }
    }

    // 1b. Enterable town buildings (Bank Vault, Hospital, Police, Fire, Café, School, Secrets)
    for (const s of this.brookhaven.spots) {
      if (s.kind === 'bank_vault' && this.brookhaven.bankVaultOpen) continue;
      const dist = Math.hypot(focus.x - s.pos.x, focus.z - s.pos.z);
      if (dist <= s.radius) {
        if (s.kind === 'bank_vault') {
          if (!this.brookhaven.bankVaultOpen) {
            this.brookhaven.openBankVault();
            this.sound.playTone(110, 0.35, 'sawtooth', 0.2);
            this.particles.emitBurst(new THREE.Vector3(s.pos.x, 2, s.pos.z - 2), 0xf97316, 28);
            store.pushToast('БУМ! Хранилище банка взорвано — забирайте золото внутри!', 'warn');
          } else {
            store.pushToast('Хранилище уже открыто — заходите за золотом!', 'info');
          }
          return;
        }
        if (s.kind === 'bank_loot') {
          if (this.brookhaven.collectBankLoot()) {
            this.triggerActionReward('ОГРАБЛЕНИЕ БАНКА!', 'Золото хранилища похищено!', 35000, 'ring', focus);
          } else {
            store.pushToast(this.brookhaven.bankVaultOpen ? 'Золото уже забрано (скоро пополнится)!' : 'Сначала взорвите дверь хранилища!', 'warn');
          }
          return;
        }
        if (s.kind === 'hospital_bed') {
          store.pushToast('Отдых в больнице — силы полностью восстановлены!', 'info');
          this.particles.emitBurst(focus, 0x38bdf8, 12);
          return;
        }
        if (s.kind === 'hospital_secret') {
          this.brookhaven.hospitalSecretOpen = !this.brookhaven.hospitalSecretOpen;
          if (this.brookhaven.hospitalSecretOpen) {
            this.triggerActionReward('СЕКРЕТНАЯ КОМНАТА!', 'Тайна рентген-кабинета раскрыта', 15000, 'speed', focus);
          }
          return;
        }
        if (s.kind === 'police_cells') {
          const locked = this.brookhaven.toggleJailCells();
          store.setTeamRole('police');
          store.pushToast(`Камеры полиции ${locked ? 'ЗАКРЫТЫ' : 'ОТКРЫТЫ'}!`, 'info');
          return;
        }
        if (s.kind === 'fire_alarm') {
          this.brookhaven.fireAlarmActive = !this.brookhaven.fireAlarmActive;
          this.sound.playTone(720, 0.3, 'square', 0.14);
          store.pushToast(
            this.brookhaven.fireAlarmActive
              ? 'Пожарная тревога! Берите пожарную машину или огнетушитель!'
              : 'Пожарная тревога выключена.',
            'warn',
          );
          return;
        }
        if (s.kind === 'cafe_coffee') {
          store.setActiveModal('cafe');
          return;
        }
        if (s.kind === 'school_board') {
          this.triggerActionReward('ОТЛИЧНАЯ ОЦЕНКА!', 'Урок в лицее — стипендия', 2000, 'stunt', focus);
          return;
        }
        if (s.kind === 'fountain_secret') {
          this.triggerActionReward('СЕКРЕТ ПОД ФОНТАНОМ!', 'Найден скрытый люк!', 12000, 'speed', focus);
          return;
        }
      }
    }

    // 1c. Talk to nearby NPC townsfolk!
    const nearNpc = this.npcs.getNearestNpc(focus, 5.5);
    if (nearNpc) {
      store.pushToast(`${nearNpc.name} (${nearNpc.role}): «${nearNpc.quote}»`, 'info');
      return;
    }

    // 1d. Home Safe inside Master Bedroom
    if (
      store.brookhavenHome.spawned &&
      Math.hypot(focus.x - this.brookhavenHome.safePos.x, focus.z - this.brookhavenHome.safePos.z) < 4.8
    ) {
      if (this.brookhavenHome.collectSafe()) {
        this.triggerActionReward('СЕЙФ ОТКРЫТ!', 'Найдены сбережения в домашнем сейфе', 8000, 'ring', focus);
      } else {
        store.pushToast('Домашний сейф пуст (скоро пополнится)!', 'info');
      }
      return;
    }

    // 1e. Home Kitchen Snack Spot (Floor 1 kitchen counter at 42+5.4, 108+7.9)
    if (
      !this.isInVehicle &&
      store.brookhavenHome.spawned &&
      focus.y < 3.0 &&
      Math.hypot(focus.x - (BROOKHAVEN_HOME_PLOT_POS.x + 5.4), focus.z - (BROOKHAVEN_HOME_PLOT_POS.z + 7.2)) < 3.6
    ) {
      store.setActiveModal('cafe');
      return;
    }

    // 2. If on foot near ANY parked town car or active vehicle, E enters it!
    if (!this.isInVehicle) {
      const nearParked = this.getNearestEnterableParkedCar(6.8);
      if (nearParked) {
        this.enterWorldParkedCar(nearParked.id);
        return;
      }
      if (this.activeVehiclePhysics) {
        const vt = this.activeVehiclePhysics.chassisBody.translation();
        if (Math.hypot(vt.x - this.avatarPos.x, vt.z - this.avatarPos.z) < 7.5) {
          this.enterActiveVehicle();
          return;
        }
      }

      // Petting is the fallback only when no other interaction is available.
      const nearCat = this.cats.getNearestCat(focus, 4.2);
      if (nearCat) {
        const res = this.cats.petCat(nearCat.id);
        this.sound.playCatMeow();
        this.particles.emitBurst(new THREE.Vector3(nearCat.pos.x, nearCat.pos.y + 0.7, nearCat.pos.z), 0xf472b6, 14);
        if (res && res.newlyFollowing) {
          this.syncFollowingCatsToStore();
          store.addCash(250, 15);
          const squadMsg =
            res.totalFollowing > 1
              ? `Мур-мяу! ${nearCat.name} теперь гуляет вместе с вами (рядом котиков: ${res.totalFollowing}, +€250)`
              : `Мур-мяу! ${nearCat.name} рад и теперь гуляет рядом с вами (+€250)`;
          store.pushToast(squadMsg, 'cash');
        } else {
          store.pushToast(`Мур-мяу! ${nearCat.name} мурчит! (Нажмите «Не ходи», чтобы отпустить)`, 'info');
        }
        return;
      }
    }
  }

  private getFocusPos(): THREE.Vector3 {
    if (this.map.airfield.active) return this.map.airfield.active.group.position.clone();
    if (this.isInVehicle && this.activeVehiclePhysics) {
      const t = this.activeVehiclePhysics.chassisBody.translation();
      return new THREE.Vector3(t.x, t.y, t.z);
    }
    return this.avatarPos.clone();
  }

  private updateDealershipPreview() {
    const store = useGameStore.getState();
    const wantSpecId = store.activeModal === 'dealership' ? store.dealershipPreviewSpecId : null;
    if (wantSpecId === this.previewSpecId) return;

    if (this.previewEntity) {
      this.previewStageGroup.remove(this.previewEntity.root);
      this.previewEntity = null;
    }
    this.previewSpecId = wantSpecId;
    if (wantSpecId) {
      const spec = getVehicleSpec(wantSpecId);
      this.previewEntity = new VehicleEntity(spec, createDefaultCustomization(spec), this.assets);
      this.previewStageGroup.add(this.previewEntity.root);
    }
  }

  private triggerActionReward(
    title: string,
    subtitle: string,
    cash: number,
    accent: 'stunt' | 'speed' | 'ring' | 'drift',
    burstPos?: THREE.Vector3,
  ) {
    const store = useGameStore.getState();
    store.addCash(cash, Math.round(cash * 0.04));
    this.sound.playCashChime();
    this.actionBannerCounter++;
    telemetry.actionBanner = {
      id: this.actionBannerCounter,
      title,
      subtitle,
      cash,
      accent,
    };
    if (burstPos) {
      const hex = accent === 'ring' ? 0xfacc15 : accent === 'speed' ? 0x00d2ff : accent === 'drift' ? 0xf97316 : 0x22c55e;
      this.particles.emitBurst(burstPos, hex, 18);
    }
  }

  private updateOnFoot(dt: number, allowInput: boolean) {
    if (this.isInVehicle) return;
    const inp = this.input.state;
    const keyTurn = allowInput ? (inp.left ? 1 : 0) - (inp.right ? 1 : 0) : 0;
    const keyFwd = allowInput ? (inp.forward ? 1 : 0) - (inp.backward ? 1 : 0) : 0;
    const hasTouchStick = allowInput && (Math.abs(inp.touchMoveX) > 0.05 || Math.abs(inp.touchMoveY) > 0.05);

    // Smooth, gentle keyboard turning (A/D rotates camera & heading steadily — zero 90° snap!)
    if (keyTurn !== 0 && !hasTouchStick && !this.input.isRightDragging) {
      this.cameraCtrl.orbitYaw += keyTurn * 2.0 * dt;
    }

    const forwardIn = hasTouchStick ? inp.touchMoveY : keyFwd;
    const strafeIn = hasTouchStick ? inp.touchMoveX : this.input.isRightDragging ? -keyTurn : 0;

    let moveSpeed = 0;
    let dx = 0;
    let dz = 0;
    if (Math.abs(forwardIn) > 0.05 || Math.abs(strafeIn) > 0.05) {
      const camYaw = this.cameraCtrl.orbitYaw;
      // Forward relative to camera look direction
      const fwdX = -Math.sin(camYaw);
      const fwdZ = -Math.cos(camYaw);
      const rightX = Math.cos(camYaw);
      const rightZ = -Math.sin(camYaw);

      const moveX = fwdX * forwardIn + rightX * strafeIn;
      const moveZ = fwdZ * forwardIn + rightZ * strafeIn;
      const len = Math.hypot(moveX, moveZ) || 1;
      const store = useGameStore.getState();
      // Brisk 1.5x walking & sprinting speed so exploring the city and multi-room home feels snappy!
      const baseWalk = store.equippedTool === 'skateboard' ? 24.0 : inp.sprint || inp.touchSprint ? 18.5 : 10.5;
      const speed = this.elapsedSec < this.coffeeBoostUntil ? baseWalk * 1.45 : baseWalk;
      moveSpeed = speed * Math.min(1, Math.hypot(forwardIn, strafeIn));

      dx = (moveX / len) * moveSpeed * dt;
      dz = (moveZ / len) * moveSpeed * dt;
      const desiredHeading = Math.atan2(moveX, moveZ);
      const diff = Math.atan2(Math.sin(desiredHeading - this.avatarHeading), Math.cos(desiredHeading - this.avatarHeading));
      // Smooth capped angular turn rate (no sudden snapping!)
      const maxStep = 4.6 * dt;
      this.avatarHeading += THREE.MathUtils.clamp(diff * Math.min(1, dt * 6.5), -maxStep, maxStep);
    } else if (keyTurn !== 0 && !hasTouchStick) {
      // Gently turn character in place when pressing A/D while standing still
      const desiredHeading = this.cameraCtrl.orbitYaw + Math.PI;
      const diff = Math.atan2(Math.sin(desiredHeading - this.avatarHeading), Math.cos(desiredHeading - this.avatarHeading));
      const maxStep = 3.2 * dt;
      this.avatarHeading += THREE.MathUtils.clamp(diff * Math.min(1, dt * 6), -maxStep, maxStep);
    }

    // Real Rapier3D Kinematic Character Controller movement (respects every wall, door, vault, canal quay & car!)
    const hasBalloon = useGameStore.getState().equippedTool === 'balloon';
    if (allowInput && (inp.jump || inp.touchJump) && this.avatarGrounded) {
      this.avatarVelY = hasBalloon ? 12.5 : 8.4;
      this.avatarGrounded = false;
    }
    this.avatarVelY = Math.max(-24, this.avatarVelY - (hasBalloon ? 11 : 22) * dt);
    const dy = this.avatarVelY * dt;

    if (this.characterPhysics) {
      const res = this.characterPhysics.move(dx, dy, dz);
      this.avatarPos.copy(res.feetPos);
      this.avatarGrounded = res.grounded;
      if (this.avatarGrounded && this.avatarVelY < 0) this.avatarVelY = 0;
    }

    this.avatar.root.position.copy(this.avatarPos);
    this.avatar.root.rotation.y = this.avatarHeading;
    this.avatar.update(dt, moveSpeed, this.avatarGrounded);
  }

  private loop = () => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const frameTime = this.clock.getDelta();
    const dt = Math.min(frameTime, 0.05);
    this.elapsedSec += dt;

    // FPS counter
    this.fpsFrames++;
    this.fpsTimer += frameTime;
    if (this.fpsTimer >= 0.5) {
      telemetry.fps = Math.round(this.fpsFrames / this.fpsTimer);
      this.adaptResolution(telemetry.fps);
      this.fpsFrames = 0;
      this.fpsTimer = 0;
    }

    const store = useGameStore.getState();
    const modalOpen = store.activeModal !== 'none' || store.raceResult !== null;
    const allowDrivingControl = this.isInVehicle && !modalOpen && !this.raceManager.isCountdown;

    // Apply settings to Lighting & Audio
    const ceiling = this.pixelCeiling();
    if (this.renderer.getPixelRatio() > ceiling) this.renderer.setPixelRatio(ceiling);
    // Also protect existing saves that started on High. Restore shadows as FPS recovers.
    const ratio = this.renderer.getPixelRatio();
    const quality = store.settings.graphicsQuality;
    this.lighting.setShadowQuality(isIPad && ratio <= 0.75 ? 'low' :
      isIPad && ratio < 1 && quality === 'high' ? 'medium' : quality);
    this.sound.setVolumes(store.settings.masterVolume, store.settings.engineVolume, store.settings.sfxVolume);
    this.refreshHouseDisplays();
    this.updateDealershipPreview();

    // Orbit mouse/wheel deltas
    const orb = this.input.consumeOrbitDeltas();
    if (orb.yaw !== 0 || orb.pitch !== 0 || orb.zoom !== 0) {
      this.cameraCtrl.applyOrbitDeltas(orb.yaw, orb.pitch, orb.zoom);
    }

    // 1. Step Physics & Active Vehicle
    let lastVehTel = null as ReturnType<VehiclePhysics['step']> | null;
    this.physics.step(dt, (fixedDt) => {
      if (this.activeVehiclePhysics) {
        lastVehTel = this.activeVehiclePhysics.step(fixedDt, this.input.state, allowDrivingControl);
      }
    });

    // 2. Sync Active Vehicle visual transform & Economy Cash-per-Mile!
    if (this.activeVehiclePhysics && this.activeVehicleEntity && lastVehTel) {
      const vt = this.activeVehiclePhysics.chassisBody.translation();
      const vr = this.activeVehiclePhysics.chassisBody.rotation();
      const carQuat = new THREE.Quaternion(vr.x, vr.y, vr.z, vr.w);
      const carUp = new THREE.Vector3(0, 1, 0).applyQuaternion(carQuat);
      // Align visual wheels flush with the road surface (offsetting chassis center height cleanly!)
      const {category} = this.activeVehicleEntity.spec;
      const visualOffset = category === 'Boat' || category === 'Aircraft' ? -.35 :
        -this.activeVehiclePhysics.wheelBaseHeight + .06;
      this.activeVehicleEntity.root.position.set(
        vt.x + carUp.x * visualOffset,
        vt.y + carUp.y * visualOffset,
        vt.z + carUp.z * visualOffset,
      );
      this.activeVehicleEntity.root.quaternion.copy(carQuat);

      this.lightState.braking = lastVehTel.isBraking;
      this.lightState.boosting = lastVehTel.isBoosting;
      // Auto headlights at night for convenience if player hasn't toggled
      const lightsNow: VehicleLightingState = {
        ...this.lightState,
        headlights: this.lightState.headlights || this.lighting.isNight,
      };
      this.activeVehicleEntity.updateVisuals(
        dt,
        this.elapsedSec,
        lastVehTel.wheelSpinDelta,
        lastVehTel.steerAngle,
        lastVehTel.suspensionLengths,
        lightsNow,
      );

      if (this.isInVehicle) {
        const poseMode = this.getActiveVehiclePoseMode();
        if (poseMode === 'bicycle') {
          this.bikePedalPhase += lastVehTel.wheelSpinDelta * 0.72;
        }
        this.avatar.setSeatedPose(true, lastVehTel.steerAngle * 2.2, poseMode, this.bikePedalPhase);
      }

      const carFwd = new THREE.Vector3(0, 0, 1).applyQuaternion(carQuat);
      const carHeading = Math.atan2(carFwd.x, carFwd.z);

      // Update live telemetry
      telemetry.vehiclePos = { x: vt.x, y: vt.y, z: vt.z };
      telemetry.vehicleHeading = carHeading;
      telemetry.speedMph = Math.round(lastVehTel.speedMph);
      telemetry.speedKmh = Math.round(lastVehTel.speedKmh);
      telemetry.rpm = lastVehTel.rpm;
      telemetry.maxRpm = lastVehTel.maxRpm;
      telemetry.gear = lastVehTel.gear;
      telemetry.transmissionMode = this.activeVehiclePhysics.transmissionMode;
      telemetry.nitro = lastVehTel.nitro;
      telemetry.isBoosting = lastVehTel.isBoosting;
      telemetry.isDrifting = lastVehTel.isDrifting;
      telemetry.isBraking = lastVehTel.isBraking;
      telemetry.isUpsideDown = lastVehTel.isUpsideDown;
      telemetry.headlightsOn = lightsNow.headlights;
      telemetry.highBeamsOn = lightsNow.highBeams;
      telemetry.leftBlinker = lightsNow.leftBlinker;
      telemetry.rightBlinker = lightsNow.rightBlinker;
      telemetry.hazardsOn = lightsNow.hazards;
      telemetry.cruiseControlMph = this.activeVehiclePhysics.cruiseControlMph;
      telemetry.doorsOpen = lightsNow.doorsOpen;
      telemetry.sirenOn = lightsNow.siren;

      if (lastVehTel.hardCrashOccurred && lastVehTel.speedMph > 12) {
        this.particles.emitBurst(new THREE.Vector3(vt.x, vt.y + 0.5, vt.z), 0xfacc15, 10);
      }

      // Cash-per-Mile & Clean Streak Progression!
      if (this.isInVehicle && !this.testDriveSpecId && lastVehTel.speedMph > 6) {
        if (lastVehTel.hardCrashOccurred) {
          this.cleanDrivingSec = 0;
        } else {
          this.cleanDrivingSec += dt;
        }
        const streakMult = this.cleanDrivingSec > 25 ? 1.5 : this.cleanDrivingSec > 10 ? 1.25 : 1.0;
        telemetry.cleanStreakMultiplier = streakMult;

        const milesDelta = (lastVehTel.speedMph / 3600) * dt;
        this.milesSinceCashTick += milesDelta;
        if (lastVehTel.isDrifting) this.driftSecAccumulator += dt;

        if (this.milesSinceCashTick >= 0.04) {
          const baseRate = 680;
          const speedBonus = 1 + Math.min(0.8, lastVehTel.speedMph / 240);
          const earned = Math.max(
            15,
            Math.round(this.milesSinceCashTick * baseRate * this.activeVehicleEntity.spec.cashPerMileMultiplier * speedBonus * streakMult),
          );
          store.recordDrivingProgress(this.milesSinceCashTick, lastVehTel.speedMph, this.driftSecAccumulator, earned);
          this.cashPopupCounter++;
          telemetry.lastCashPopup = { amount: earned, id: this.cashPopupCounter };
          this.milesSinceCashTick = 0;
          this.driftSecAccumulator = 0;
        }
      }

      // Test drive countdown
      if (this.testDriveSpecId) {
        this.testDriveRemainingSec -= dt;
        telemetry.testDriveRemainingSec = Math.max(0, Math.ceil(this.testDriveRemainingSec));
        if (this.testDriveRemainingSec <= 0) {
          this.endTestDrive(true);
        }
      }

      // Action VFX Particles (Tire Drift Smoke & Nitro Boost Trails)
      this.particleEmitTimer += dt;
      if (this.particleEmitTimer >= 0.045) {
        this.particleEmitTimer = 0;
        const carWorldPos = new THREE.Vector3(vt.x, vt.y, vt.z);
        const carRight = new THREE.Vector3(1, 0, 0).applyQuaternion(carQuat);
        const carBack = carFwd.clone().negate();
        if (lastVehTel.isDrifting || (lastVehTel.isBraking && lastVehTel.speedMph > 45)) {
          this.particles.emitDriftSmoke(carWorldPos, carRight, carBack);
        }
        if (lastVehTel.isBoosting) {
          const fl = EXHAUST_FLAME_OPTIONS.find((f) => f.id === this.activeVehicleEntity!.customization.exhaustFlame);
          const hex = parseInt((fl?.hex ?? '#f97316').replace('#', ''), 16);
          this.particles.emitNitroTrail(carWorldPos, carBack, hex);
        }
      }

      // Action Gameplay: Airtime Stunt Jumps, Continuous Drift Combos, Speed Traps & Cash Rings!
      if (this.isInVehicle && this.activeVehicleEntity.spec.category !== 'Aircraft') {
        const carWorldPos = new THREE.Vector3(vt.x, vt.y, vt.z);
        // 1. Airtime Stunt Jump Bonus
        if (this.activeVehiclePhysics.airborne) {
          this.airborneSec += dt;
        } else {
          if (this.airborneSec >= 0.55) {
            const bonus = Math.round(1400 + this.airborneSec * 1800);
            this.triggerActionReward(
              'ПРЫЖОК В ВОЗДУХЕ!',
              `Полёт ${this.airborneSec.toFixed(1)} с`,
              bonus,
              'stunt',
              carWorldPos,
            );
          }
          this.airborneSec = 0;
        }

        // 2. Continuous Drift Combo Payout
        if (lastVehTel.isDrifting) {
          this.continuousDriftSec += dt;
        } else if (this.continuousDriftSec >= 1.6) {
          const driftBonus = Math.round(900 + this.continuousDriftSec * 650);
          this.triggerActionReward(
            'ДРИФТ-КОМБО!',
            `Занос ${this.continuousDriftSec.toFixed(1)} с`,
            driftBonus,
            'drift',
            carWorldPos,
          );
          this.continuousDriftSec = 0;
        } else {
          this.continuousDriftSec = 0;
        }

        // 3. Speed Trap Camera Gantries
        for (const trap of this.map.speedTraps) {
          if (this.elapsedSec < trap.cooldownUntil) continue;
          const d = Math.hypot(vt.x - trap.pos.x, vt.z - trap.pos.z);
          if (d < trap.radius && lastVehTel.speedMph >= 55) {
            trap.cooldownUntil = this.elapsedSec + 12;
            const beatTarget = lastVehTel.speedMph >= trap.targetMph;
            const bonus = Math.round(lastVehTel.speedMph * (beatTarget ? 26 : 14));
            (trap.flashMesh.material as THREE.MeshStandardMaterial).emissive.setHex(beatTarget ? 0x22c55e : 0xfacc15);
            setTimeout(() => {
              (trap.flashMesh.material as THREE.MeshStandardMaterial).emissive.setHex(0x00d2ff);
            }, 900);
        const trapKmh = Math.round(lastVehTel.speedKmh);
        const targetKmh = Math.round(trap.targetMph * 1.60934);
        this.triggerActionReward(
          `РАДАР · ${trapKmh} КМ/Ч!`,
          beatTarget ? `${trap.name} — РЕКОРД ПОБИТ!` : `${trap.name} (Цель: ${targetKmh} КМ/Ч)`,
          bonus,
          'speed',
          carWorldPos,
        );
          }
        }

        // 4. Collectible Golden Euro Rings
        for (const ring of this.map.cashRings) {
          if (this.elapsedSec < ring.respawnAt) continue;
          const d = Math.hypot(vt.x - ring.pos.x, vt.z - ring.pos.z);
          if (d < 5.6 && Math.abs(vt.y - ring.pos.y) < 4.5) {
            ring.respawnAt = this.elapsedSec + 45;
            this.triggerActionReward('ЗОЛОТОЕ КОЛЬЦО!', 'Бонус за сбор кольца', ring.value, 'ring', carWorldPos);
          }
        }
      }

      // Driving Audio (quiet cycling with cheerful bell chime for Bicycle!)
      const isBicycle = this.activeVehicleEntity.spec.category === 'Bicycle';
      if (isBicycle) {
        // Silent cycling (cheerful bell handled below)
      } else {
        this.sound.updateDrivingAudio(
          this.elapsedSec,
          this.isInVehicle && !modalOpen,
          lastVehTel.rpm,
          lastVehTel.isBoosting,
          this.activeVehiclePhysics.upgrades.aspiration,
          lightsNow.siren,
          this.input.state.horn && this.isInVehicle && !modalOpen,
          this.activeVehicleEntity.customization.horn,
        );
      }
      if (isBicycle && this.input.state.horn && this.isInVehicle && !modalOpen) {
        if (Math.floor(this.elapsedSec * 6) % 2 === 0) {
          this.sound.playTone(1380, 0.08, 'sine', 0.12);
        }
      }
    }

    // 3. On-foot avatar update
    const field = this.map.airfield;
    if (field.active) {
      const reason = field.step(dt, this.input.state);
      if (reason) this.returnToHangar(reason);
    } else if (this.parachute.visible) this.glide(dt);
    else this.updateOnFoot(dt, !modalOpen);

    // 4. Focus position & Playtime milestone ticker
    const focusPos = this.getFocusPos();
    telemetry.isInVehicle = this.isInVehicle;
    telemetry.playerPos = { x: focusPos.x, y: focusPos.y, z: focusPos.z };
    telemetry.playerHeading = field.active
      ? field.heading
      : this.isInVehicle
        ? telemetry.vehicleHeading
        : this.avatarHeading;

    this.playtimeAccumulator += dt;
    if (this.playtimeAccumulator >= 5) {
      this.saveCheckpoint();
      store.tickPlaytime(5);
      this.playtimeAccumulator = 0;
    }

    // 5. Update World, Lighting, Traffic, Races & Proximity Prompts
    this.lighting.update(dt, store.settings.timeOfDay, focusPos);
    telemetry.timeOfDayHours = this.lighting.timeHours;
    this.map.update(this.elapsedSec, this.lighting.isNight, Boolean(this.raceManager.activeRace), dt, focusPos);
    this.brookhaven.update(dt, this.elapsedSec, focusPos);
    this.brookhavenHome.sync(store.brookhavenHome);
    this.brookhavenHome.update(this.elapsedSec, dt);
    this.npcs.update(dt, this.elapsedSec, focusPos);
    this.cats.update(dt, this.elapsedSec, focusPos, this.isInVehicle, telemetry.playerHeading);
    telemetry.followingCats = this.cats.getFollowingCats().map((c) => ({ id: c.id, name: c.name }));
    const nearCatForUi = !this.isInVehicle ? this.cats.getNearestCat(focusPos, 4.2) : null;
    telemetry.nearFollowingCat =
      nearCatForUi && nearCatForUi.followingPlayer ? { id: nearCatForUi.id, name: nearCatForUi.name } : null;
    this.particles.update(dt);
    this.traffic.update(dt, store.settings.trafficEnabled, this.lighting.isNight, store.teamRole === 'police', focusPos, this.isInVehicle);

    // Police speed radar & Outlaw suspect pursuit arrest
    if (store.teamRole === 'police' && this.isInVehicle) {
      const radar = this.traffic.getRadarSpeedNear(focusPos);
      telemetry.policeRadarTargetMph = radar ? radar.speedMph : null;
      const suspectPos = this.traffic.getSuspectPos();
      telemetry.policePursuitDistance = suspectPos
        ? Math.round(Math.hypot(suspectPos.x - focusPos.x, suspectPos.z - focusPos.z))
        : null;
      if (this.traffic.checkSuspectIntercept(focusPos)) {
        this.sound.playCashChime();
        store.recordJobAction(18500, 'Нарушитель задержан!');
      }
    } else {
      telemetry.policeRadarTargetMph = null;
      telemetry.policePursuitDistance = null;
    }
    telemetry.wantedStars = this.wantedStars;
    telemetry.outlawPayloadCash = this.outlawPayloadCash;

    // Active Race update
    if (this.raceManager.activeRace) {
      this.raceManager.update(
        dt,
        this.elapsedSec,
        focusPos,
        telemetry.speedMph,
        this.activeVehicleEntity?.spec.name ?? 'Vehicle',
      );
      telemetry.aiPositions = this.raceManager.getAiRadarPositions();
    } else {
      const sus = this.traffic.getSuspectPos();
      telemetry.aiPositions = sus ? [{ x: sus.x, z: sus.z, isTarget: true }] : [];
    }

    // Interactive zone proximity prompts
    let prompt: string | null = null;
    let touchPrompt: string | null = null;
    let inGarage = false;
    if (!modalOpen && !this.raceManager.activeRace) {
      for (const z of this.map.interactiveZones) {
        const d = Math.hypot(focusPos.x - z.pos.x, focusPos.z - z.pos.z);
        if (d <= z.radius) {
          prompt = z.label;
          if (z.kind === 'garage') inGarage = true;
          break;
        }
      }
      if (!prompt && !this.isInVehicle && store.brookhavenHome.spawned) {
        const nearDoor = this.brookhavenHome.getNearestDoor(focusPos, 3.8);
        if (nearDoor) {
          if (nearDoor.isFront && store.brookhavenHome.doorLocked) {
            prompt = '🔒 Заперто · «Дома»';
          } else {
            prompt = `[E] ${nearDoor.isOpen ? 'Закрыть' : 'Открыть'}: ${nearDoor.label}`;
          }
        } else if (
          Math.hypot(focusPos.x - this.brookhavenHome.safePos.x, focusPos.z - this.brookhavenHome.safePos.z) < 4.5
        ) {
          prompt = '[E] Открыть сейф';
        } else if (
          focusPos.y < 3.0 &&
          Math.hypot(focusPos.x - (BROOKHAVEN_HOME_PLOT_POS.x + 5.4), focusPos.z - (BROOKHAVEN_HOME_PLOT_POS.z + 7.2)) < 3.6
        ) {
          prompt = '[E] 🍽️ Перекусить';
        }
      }
      if (!prompt) {
        for (const s of this.brookhaven.spots) {
          if (s.kind === 'bank_vault' && this.brookhaven.bankVaultOpen) continue;
          if (Math.hypot(focusPos.x - s.pos.x, focusPos.z - s.pos.z) <= s.radius) {
            prompt = s.label;
            break;
          }
        }
      }
      if (!prompt) {
        const npc = this.npcs.getNearestNpc(focusPos, 5.5);
        if (npc) prompt = `[E] 💬 ${npc.name}`;
      }
      if (!prompt && !this.isInVehicle) {
        const nearParked = this.getNearestEnterableParkedCar(6.8);
        const vehicle = this.activeVehiclePhysics?.chassisBody.translation();
        if (nearParked || (vehicle && Math.hypot(vehicle.x - this.avatarPos.x, vehicle.z - this.avatarPos.z) < 7.5)) {
          const spec = nearParked ? getVehicleSpec(nearParked.specId) : this.activeVehicleEntity?.spec;
          const bike = spec?.category === 'Bicycle' || spec?.category === 'Motorcycle';
          prompt = `[F / E] ${bike ? 'Сесть на' : 'За руль ·'} ${spec?.name ?? 'Авто'}`;
          touchPrompt = bike ? (spec.category === 'Bicycle' ? '🚲 Сесть' : '🏍️ Сесть') : '🚗 Сесть за руль';
        }
      }
      if (!prompt && nearCatForUi) {
        prompt = `[E] 🐾 Погладить · ${nearCatForUi.name}`;
        touchPrompt = '🐾 Погладить';
      }
    }
    const nearby = field.nearby(this.avatarPos);
    if (nearby && !this.isInVehicle && !modalOpen && !this.testDriveSpecId && !this.raceManager.activeRace) {
      prompt = '[F / E] За штурвал · ' + nearby.name;
      touchPrompt = '✈️ За штурвал';
    }
    telemetry.touchPrompt = touchPrompt ?? prompt?.replace(/^\[E\] /, '') ?? null;
    telemetry.nearPrompt = prompt;
    telemetry.inGarageBay = inGarage;

    // 6. Camera Update (Studio Turntable vs Garage vs Brookhaven Avatar Studio vs Driving vs On-Foot)
    if (this.parachute.visible) this.parachute.follow(this.camera);
    else if (field.active) field.camera(this.camera);
    else if (store.activeModal === 'dealership' && this.previewEntity) {
      this.cameraCtrl.updateStudioOrbit(dt, this.studioPos, !this.input.isRightDragging, 6.2, 1.9);
    } else if (store.activeModal === 'customize' && this.activeVehicleEntity) {
      this.cameraCtrl.updateStudioOrbit(dt, this.activeVehicleEntity.root.position, !this.input.isRightDragging, 5.8, 1.6);
    } else if (store.activeModal === 'brookhaven_rp') {
      if (this.isInVehicle) this.exitActiveVehicle();
      this.cameraCtrl.updateStudioOrbit(dt, this.avatarPos, !this.input.isRightDragging, 4.2, 1.45);
    } else if (this.isInVehicle && this.activeVehicleEntity) {
      this.cameraCtrl.updateDriving(
        dt,
        this.activeVehicleEntity.root.position,
        this.activeVehicleEntity.root.quaternion,
        telemetry.speedMph,
        telemetry.isBoosting,
        this.input.isRightDragging,
      );
    } else {
      this.cameraCtrl.updateOnFoot(dt, this.avatarPos, this.avatarHeading, this.input.isRightDragging);
    }

    // 7. Render
    this.renderView(this.camera, field.active ? 10 : this.parachute.visible ? 4 : 0.15);
  };

  renderView(camera: THREE.PerspectiveCamera, maxNear: number) {
    // The chase camera has ample clearance. Use it for distant terrain precision
    // while retaining hardware early depth rejection and close-up ground views.
    const near = THREE.MathUtils.clamp((camera.position.y - 20) * 0.1, 0.15, maxNear);
    if (camera.near !== near) {
      camera.near = near;
      camera.updateProjectionMatrix();
    }
    // When a wall pushes the camera against the player, keep the room visible.
    const avatar = this.avatar.root;
    const visible = avatar.visible;
    if (visible && !this.isInVehicle && Math.hypot(camera.position.x - avatar.position.x,
      camera.position.z - avatar.position.z) < 1.5 && Math.abs(camera.position.y - avatar.position.y) < 3) {
      avatar.visible = false;
    }
    this.renderer.render(this.scene, camera);
    avatar.visible = visible;
  }

  private onResize = () => {
    const w = this.container.clientWidth;
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private exposeDebugHandle() {
    (window as unknown as Record<string, unknown>).__DEROB__ = {
      engine: this,
      telemetry,
      store: useGameStore,
      enterVehicle: () => this.enterActiveVehicle(),
      exitVehicle: () => this.exitActiveVehicle(),
      despawnVehicle: () => this.despawnActiveVehicle(),
      parkAtHomeById: (id: string) => {
        const owned = useGameStore.getState().ownedVehicles.find((v) => v.id === id);
        if (owned) this.parkOwnedVehicleAtHome(owned);
      },
      spawnOwnedById: (id: string, autoEnter = true) => {
        const owned = useGameStore.getState().ownedVehicles.find((v) => v.id === id);
        if (owned) this.spawnOwnedVehicle(owned, undefined, undefined, autoEnter);
      },
      startRace: (raceId: string) => this.startRaceById(raceId),
      teleport: (pos: Vec3Tuple, heading = 0) => this.teleportTo(pos, heading),
      syncVehicle: () => this.syncActiveVehicleFromStore(),
    };
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('pagehide', this.saveCheckpoint);
    window.removeEventListener('resize', this.onResize);
    this.input.dispose();
    this.destroyActiveVehicle();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
