import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { PerformanceUpgrades, VehicleSpec } from '../data/types';
import { computeEffectiveStats } from '../data/upgrades';
import type { InputState } from '../engine/InputManager';
import type { PhysicsWorld } from './PhysicsWorld';

export interface VehiclePhysicsTelemetry {
  speedMph: number;
  speedKmh: number;
  forwardSpeedMs: number;
  rpm: number;
  maxRpm: number;
  gear: number;
  nitro: number;
  isBoosting: boolean;
  isDrifting: boolean;
  isBraking: boolean;
  isUpsideDown: boolean;
  steerAngle: number;
  suspensionLengths: number[];
  wheelSpinDelta: number;
  hardCrashOccurred: boolean;
}

/**
 * Arcade-Sim Driving Empire Vehicle Controller powered by Rapier3D DynamicRayCastVehicleController,
 * with seamless Boat & Helicopter flight modes for marine/aviation vehicles.
 */
export class VehiclePhysics {
  public chassisBody!: RAPIER.RigidBody;
  public controller: RAPIER.DynamicRayCastVehicleController | null = null;
  public spec: VehicleSpec;
  public upgrades: PerformanceUpgrades;

  public gear = 1; // -1=R, 0=N, 1..6
  public transmissionMode: 'auto' | 'manual' = 'auto';
  public nitro = 100;
  public cruiseControlMph: number | null = null;

  private steerSmoothed = 0;
  private nitroCooldown = 0;
  private prevSpeedMs = 0;
  private currentRpm = 900;

  // Derived stats
  private topSpeedMs = 55;
  private enginePower = 38;
  private brakeStrength = 34;
  private baseGrip = 4.2;
  private boostPower = 1.3;
  private isBoat = false;
  private isAircraft = false;
  private isAirplane = false;
  private planeHeading = 0;
  private planePitch = 0;
  private planeRoll = 0;
  private planeSpeedMs = 0;

  constructor(
    private physics: PhysicsWorld,
    spec: VehicleSpec,
    upgrades: PerformanceUpgrades,
    spawnPos: { x: number; y: number; z: number },
    spawnHeading = 0,
  ) {
    this.spec = spec;
    this.upgrades = { ...upgrades };
    this.isBoat = spec.category === 'Boat';
    this.isAircraft = spec.category === 'Aircraft';
    this.isAirplane = spec.modelKind === 'proc_airplane' || spec.modelKind === 'proc_jet';
    this.planeHeading = spawnHeading;
    this.recomputeTuning();
    this.createRigidBody(spawnPos, spawnHeading);
  }

  recomputeTuning() {
    const eff = computeEffectiveStats(this.spec, this.upgrades);
    this.topSpeedMs = eff.topSpeedMph * 0.44704;
    // Punchy, responsive Roblox Driving Empire acceleration from 0-60 mph rating
    const accelMs2 = (26.82 / Math.max(1.2, eff.zeroToSixty)) * 2.25;
    this.enginePower = accelMs2;
    this.brakeStrength = 18 + eff.braking * 0.4;
    this.baseGrip = 3.4 + (eff.handling / 100) * 3.8;
    this.boostPower = 1.32 + (eff.boost / 100) * 0.28;
  }

  updateUpgrades(upgrades: PerformanceUpgrades) {
    this.upgrades = { ...upgrades };
    this.recomputeTuning();
    if (this.controller) {
      for (let i = 0; i < 4; i++) {
        this.controller.setWheelFrictionSlip(i, this.baseGrip);
      }
    }
  }

  private createRigidBody(pos: { x: number; y: number; z: number }, heading: number) {
    const R = this.physics.rapier;
    const cy = Math.cos(heading * 0.5);
    const sy = Math.sin(heading * 0.5);

    const desc = R.RigidBodyDesc.dynamic()
      .setTranslation(pos.x, pos.y + 0.52, pos.z)
      .setRotation({ x: 0, y: sy, z: 0, w: cy })
      .setLinearDamping(this.isAircraft ? 0.65 : this.isBoat ? 0.45 : 0.14)
      .setAngularDamping(this.isAircraft ? 1.8 : 4.2)
      .setCcdEnabled(true)
      .setCanSleep(false);

    this.chassisBody = this.physics.world.createRigidBody(desc);

    const massScale = Math.max(0.75, 1 - this.upgrades.weightReduction * 0.07);
    // Low center of mass + wide base so braking and high-speed turns stay planted and never flip!
    const colDesc = R.ColliderDesc.cuboid(1.02, 0.30, 2.08)
      .setTranslation(0, -0.08, 0)
      .setDensity(1.15 * massScale)
      .setFriction(0.08)
      .setRestitution(0.14);
    this.physics.world.createCollider(colDesc, this.chassisBody);

    // Light upper cabin/roof collider so flipped cars still rest cleanly ON TOP of the road
    if (!this.isBoat && !this.isAircraft) {
      const roofCol = R.ColliderDesc.cuboid(0.74, 0.34, 1.12)
        .setTranslation(0, 0.52, -0.08)
        .setDensity(0.02 * massScale)
        .setFriction(0.32)
        .setRestitution(0.02);
      this.physics.world.createCollider(roofCol, this.chassisBody);
    }

    if (!this.isBoat && !this.isAircraft) {
      const vc = this.physics.world.createVehicleController(this.chassisBody);
      vc.indexUpAxis = 1;
      vc.setIndexForwardAxis = 2;

      const suspRest = 0.36;
      const wheelRadius = 0.34;
      const suspDir = { x: 0, y: -1, z: 0 };
      const axleDir = { x: -1, y: 0, z: 0 };
      const wheelPositions = [
        { x: -0.92, y: -0.05, z: 1.42 },  // FL
        { x: 0.92, y: -0.05, z: 1.42 },   // FR
        { x: -0.92, y: -0.05, z: -1.42 }, // RL
        { x: 0.92, y: -0.05, z: -1.42 },  // RR
      ];

      wheelPositions.forEach((wp, i) => {
        vc.addWheel(wp, suspDir, axleDir, suspRest, wheelRadius);
        vc.setWheelSuspensionStiffness(i, 115 + this.upgrades.suspension * 12);
        vc.setWheelSuspensionCompression(i, 12.0);
        vc.setWheelSuspensionRelaxation(i, 14.0);
        vc.setWheelMaxSuspensionTravel(i, 0.28);
        vc.setWheelFrictionSlip(i, this.baseGrip);
        vc.setWheelSideFrictionStiffness(i, 1.6);
      });
      this.controller = vc;
    }
  }

  teleport(pos: { x: number; y: number; z: number }, heading: number) {
    const cy = Math.cos(heading * 0.5);
    const sy = Math.sin(heading * 0.5);
    this.chassisBody.setTranslation({ x: pos.x, y: Math.max(0.55, pos.y + 0.52), z: pos.z }, true);
    this.chassisBody.setRotation({ x: 0, y: sy, z: 0, w: cy }, true);
    this.chassisBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.chassisBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.planeHeading = heading;
    this.planePitch = 0;
    this.planeRoll = 0;
    this.planeSpeedMs = 0;
    this.gear = 1;
    this.cruiseControlMph = null;
  }

  recoverUpright(turnAround = false) {
    const t = this.chassisBody.translation();
    const rot = this.chassisBody.rotation();
    const q = new THREE.Quaternion(rot.x, rot.y, rot.z, rot.w);
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
    // Project onto XZ plane cleanly even if car is upside down!
    const baseHeading = Math.hypot(fwd.x, fwd.z) > 0.05 ? Math.atan2(fwd.x, fwd.z) : 0;
    const heading = turnAround ? baseHeading + Math.PI : baseHeading;
    this.teleport({ x: t.x, y: Math.max(0.55, t.y + 0.4), z: t.z }, heading);
  }

  shiftUp() {
    if (this.transmissionMode !== 'manual') return;
    this.gear = Math.min(6, this.gear + 1);
  }

  shiftDown() {
    if (this.transmissionMode !== 'manual') return;
    this.gear = Math.max(-1, this.gear - 1);
  }

  toggleCruiseControl(currentMph: number) {
    if (this.cruiseControlMph !== null) {
      this.cruiseControlMph = null;
    } else if (currentMph > 12) {
      this.cruiseControlMph = Math.round(currentMph);
    }
  }

  /**
   * Called inside PhysicsWorld's fixed 60Hz substep!
   */
  step(fixedDt: number, input: InputState, allowControl: boolean): VehiclePhysicsTelemetry {
    const t = this.chassisBody.translation();
    const rot = this.chassisBody.rotation();
    const lin = this.chassisBody.linvel();

    const quat = new THREE.Quaternion(rot.x, rot.y, rot.z, rot.w);
    const forwardVec = new THREE.Vector3(0, 0, 1).applyQuaternion(quat);
    const rightVec = new THREE.Vector3(1, 0, 0).applyQuaternion(quat);
    const upVec = new THREE.Vector3(0, 1, 0).applyQuaternion(quat);
    const isUpsideDown = !this.isBoat && !this.isAircraft && upVec.y < 0.38;
    const velVec = new THREE.Vector3(lin.x, lin.y, lin.z);

    // Absolute anti-tunneling safety floor: vehicle can NEVER sink below the road (even upside down!)
    const minSafeY = isUpsideDown ? 0.94 : 0.38;
    if (!this.isBoat && !this.isAircraft && t.y < minSafeY) {
      this.chassisBody.setTranslation({ x: t.x, y: minSafeY + 0.06, z: t.z }, true);
      if (lin.y < 0) {
        this.chassisBody.setLinvel({ x: lin.x * 0.85, y: 0, z: lin.z * 0.85 }, true);
      }
    }

    const forwardSpeed = velVec.dot(forwardVec);
    const lateralSpeed = velVec.dot(rightVec);
    const totalSpeedMs = velVec.length();
    const speedMph = totalSpeedMs / 0.44704;
    const speedKmh = totalSpeedMs * 3.6;

    // Detect hard crash for clean driving streak reset
    const hardCrashOccurred = this.prevSpeedMs - totalSpeedMs > 11.5;
    this.prevSpeedMs = totalSpeedMs;

    // Raw inputs
    let throttle = allowControl ? (input.forward ? 1 : input.touchThrottle) : 0;
    const brakeInput = allowControl ? (input.backward ? 1 : input.touchBrake) : 0;
    const handbrake = allowControl && (input.handbrake || input.touchHandbrake);
    const rawSteer = allowControl
      ? (input.left ? 1 : 0) - (input.right ? 1 : 0) - input.touchSteer
      : 0;
    const wantBoost = allowControl && (input.boost || input.touchBoost);

    // Cancel cruise control if driver brakes or presses full gas
    if (brakeInput > 0.1 || handbrake) {
      this.cruiseControlMph = null;
    }
    if (this.cruiseControlMph !== null && throttle < 0.05) {
      const targetMs = this.cruiseControlMph * 0.44704;
      if (forwardSpeed < targetMs) {
        throttle = Math.min(0.75, (targetMs - forwardSpeed) * 0.25);
      }
    }

    // Nitro tank logic
    let isBoosting = false;
    const drainRate = Math.max(16, 28 - this.upgrades.nitrous * 2.5);
    const rechargeRate = 11 + this.upgrades.nitrous * 3.5;
    if (wantBoost && this.nitro > 2 && throttle > 0.05) {
      isBoosting = true;
      this.nitro = Math.max(0, this.nitro - drainRate * fixedDt);
      this.nitroCooldown = 1.25;
    } else {
      if (this.nitroCooldown > 0) this.nitroCooldown -= fixedDt;
      else this.nitro = Math.min(100, this.nitro + rechargeRate * fixedDt);
    }

    // --- BOAT MODE ---
    if (this.isBoat) {
      return this.stepBoat(fixedDt, throttle, brakeInput, rawSteer, isBoosting, forwardVec, velVec, t, speedMph, speedKmh, hardCrashOccurred);
    }

    // --- AIRPLANE & HELICOPTER FLIGHT MODES ---
    if (this.isAirplane) {
      return this.stepAirplane(fixedDt, throttle, brakeInput, rawSteer, handbrake, isBoosting, t, hardCrashOccurred);
    }
    if (this.isAircraft) {
      return this.stepHelicopter(fixedDt, throttle, brakeInput, rawSteer, handbrake, isBoosting, forwardVec, rightVec, velVec, t, speedMph, speedKmh, hardCrashOccurred);
    }

    // --- AUTOMOBILE / MOTORCYCLE RAYCAST VEHICLE ---
    const maxSpeedNow = this.topSpeedMs * (isBoosting ? this.boostPower : 1.0);
    const speedRatio = Math.min(1, Math.abs(forwardSpeed) / Math.max(1, maxSpeedNow));

    // Speed-sensitive steering (crisp at city speeds, rock-solid at 280+ MPH!)
    const maxSteerAngle = THREE.MathUtils.lerp(0.54, 0.11, Math.pow(speedRatio, 0.72));
    const targetSteer = rawSteer * maxSteerAngle;
    this.steerSmoothed += (targetSteer - this.steerSmoothed) * Math.min(1, fixedDt * 11);

    // Auto vs Manual Gearbox
    const gearRatios = [0, 0.22, 0.38, 0.54, 0.71, 0.87, 1.0];
    if (this.transmissionMode === 'auto') {
      if (forwardSpeed < -0.8 && brakeInput > 0.1) {
        this.gear = -1;
      } else {
        this.gear = 1;
        for (let g = 1; g <= 6; g++) {
          if (speedRatio >= gearRatios[g - 1] * 0.92) this.gear = g;
        }
      }
    }

    const gearMaxRatio = this.gear > 0 ? gearRatios[Math.min(6, this.gear)] : 0.28;
    const gearMinRatio = this.gear > 1 ? gearRatios[this.gear - 1] * 0.65 : 0;
    const inGearFrac = THREE.MathUtils.clamp(
      (speedRatio - gearMinRatio) / Math.max(0.12, gearMaxRatio - gearMinRatio),
      0,
      1.08,
    );
    const targetRpm = throttle > 0.05 || Math.abs(forwardSpeed) > 1
      ? 1200 + inGearFrac * 6800 + (isBoosting ? 600 : 0)
      : 900;
    this.currentRpm += (targetRpm - this.currentRpm) * Math.min(1, fixedDt * 10);

    // Decide engine force vs braking (scaled cleanly by rigid-body mass!)
    const mass = Math.max(1, this.chassisBody.mass());
    let driveForce = 0;
    let brakeForce = 0;
    let isBraking = false;

    if (throttle > 0.02) {
      if (forwardSpeed < -1.5) {
        brakeForce = this.brakeStrength * mass * 0.25;
        isBraking = true;
      } else if (forwardSpeed < maxSpeedNow) {
        const revCut = this.transmissionMode === 'manual' && this.gear > 0 && speedRatio > gearMaxRatio * 1.05 ? 0.15 : 1.0;
        const boostMult = isBoosting ? this.boostPower * 1.25 : 1.0;
        driveForce = throttle * this.enginePower * mass * boostMult * revCut;
      }
    } else if (brakeInput > 0.02) {
      if (forwardSpeed > 1.8) {
        brakeForce = brakeInput * this.brakeStrength * mass * 0.25;
        isBraking = true;
      } else if (forwardSpeed > -22) {
        driveForce = -brakeInput * this.enginePower * mass * 0.55;
      }
    } else if (Math.abs(forwardSpeed) < 0.8) {
      brakeForce = 4.0 * mass;
    }

    if (handbrake) {
      brakeForce = Math.max(brakeForce, this.brakeStrength * mass * 0.18);
      isBraking = true;
    }

    const vc = this.controller!;
    vc.setWheelSteering(0, this.steerSmoothed);
    vc.setWheelSteering(1, this.steerSmoothed);

    // Drivetrain torque split (FWD / RWD / AWD)
    const dtType = this.spec.drivetrain;
    const frontShare = dtType === 'FWD' ? 1.0 : dtType === 'AWD' ? 0.45 : 0.0;
    const rearShare = dtType === 'RWD' ? 1.0 : dtType === 'AWD' ? 0.55 : 0.0;

    vc.setWheelEngineForce(0, driveForce * frontShare * 0.5);
    vc.setWheelEngineForce(1, driveForce * frontShare * 0.5);
    vc.setWheelEngineForce(2, driveForce * rearShare * 0.5);
    vc.setWheelEngineForce(3, driveForce * rearShare * 0.5);

    // Keep Rapier wheel brake torque gentle so tire contact braking NEVER pitches the car nose-over-tail!
    // Primary stopping deceleration is applied smoothly at the center of mass below.
    const gentleWheelBrake = Math.min(12, brakeForce * 0.04);
    vc.setWheelBrake(0, handbrake ? 0 : gentleWheelBrake * 0.6);
    vc.setWheelBrake(1, handbrake ? 0 : gentleWheelBrake * 0.6);
    vc.setWheelBrake(2, gentleWheelBrake);
    vc.setWheelBrake(3, gentleWheelBrake);

    // Drift grip modulation
    const rearGrip = handbrake ? this.baseGrip * 0.34 : this.baseGrip;
    vc.setWheelFrictionSlip(0, this.baseGrip * 1.05);
    vc.setWheelFrictionSlip(1, this.baseGrip * 1.05);
    vc.setWheelFrictionSlip(2, rearGrip);
    vc.setWheelFrictionSlip(3, rearGrip);

    vc.updateVehicle(fixedDt);

    // Arcade-Sim assists: guaranteed responsive acceleration, high-speed downforce & crisp steering
    let groundedWheels = 0;
    const suspensionLengths: number[] = [];
    for (let i = 0; i < 4; i++) {
      if (vc.wheelIsInContact(i)) groundedWheels++;
      suspensionLengths.push(vc.wheelSuspensionLength(i) ?? 0.48);
    }

    const isNearGround = groundedWheels >= 1 || (t.y >= 0.3 && t.y < 1.15);
    if (!isUpsideDown && isNearGround) {
      // Read velocity AFTER vc.updateVehicle so we preserve Rapier suspension & wheel impulses!
      const postLin = this.chassisBody.linvel();
      const postVel = new THREE.Vector3(postLin.x, postLin.y, postLin.z);
      const postFwdSpeed = postVel.dot(forwardVec);
      const postLatSpeed = postVel.dot(rightVec);

      // Gentle vertical downforce ONLY when wheels are on the road (never push through floor!)
      const downforce = groundedWheels >= 2 ? -Math.min(12, totalSpeedMs * totalSpeedMs * 0.003) * fixedDt : 0;
      const newVel = new THREE.Vector3(postLin.x, Math.max(-18, postLin.y + downforce), postLin.z);

      // Direct arcade-sim longitudinal drive so every car matches its 0-60 & topSpeedMph smoothly!
      if (throttle > 0.02 && postFwdSpeed < maxSpeedNow) {
        const boostMult = isBoosting ? this.boostPower * 1.35 : 1.0;
        const accelDelta = throttle * this.enginePower * boostMult * fixedDt;
        newVel.addScaledVector(forwardVec, accelDelta);
      } else if (brakeInput > 0.02) {
        if (postFwdSpeed > 0.6) {
          // Smooth, strong COM-centered braking: zero nose-dive or endo flipping at any speed!
          const decel = Math.min(postFwdSpeed, brakeInput * this.brakeStrength * 0.68 * fixedDt);
          newVel.addScaledVector(forwardVec, -decel);
        } else if (postFwdSpeed > -22) {
          newVel.addScaledVector(forwardVec, -brakeInput * this.enginePower * 0.55 * fixedDt);
        }
      } else if (handbrake && Math.abs(postFwdSpeed) > 0.5) {
        const hbDecel = Math.min(Math.abs(postFwdSpeed), this.brakeStrength * 0.42 * fixedDt);
        newVel.addScaledVector(forwardVec, -Math.sign(postFwdSpeed) * hbDecel);
      } else if (totalSpeedMs > 0.2) {
        newVel.multiplyScalar(1 - 0.14 * fixedDt);
      }

      // Lateral grip stabilization
      const lateralDamp = handbrake ? 0.96 : 0.85;
      newVel.addScaledVector(rightVec, -postLatSpeed * (1 - lateralDamp));

      if (newVel.length() > maxSpeedNow * 1.03) {
        newVel.setLength(maxSpeedNow * 1.03);
      }
      this.chassisBody.setLinvel({ x: newVel.x, y: newVel.y, z: newVel.z }, true);

      // Active anti-roll / anti-pitch stabilization + crisp steering yaw assist
      const av = this.chassisBody.angvel();
      let nextYaw = av.y;
      if (Math.abs(rawSteer) > 0.02 && Math.abs(postFwdSpeed) > 0.8) {
        const turnSign = postFwdSpeed >= 0 ? 1 : -1;
        nextYaw = rawSteer * turnSign * THREE.MathUtils.lerp(2.35, 0.92, speedRatio) * (handbrake ? 1.4 : 1.0);
      } else {
        nextYaw = av.y * 0.86;
      }
      // Pull tilt gently back toward flat level so braking & sharp turns NEVER flip the vehicle!
      const righting = upVec.clone().cross(new THREE.Vector3(0, 1, 0));
      const stabX = THREE.MathUtils.clamp(av.x * 0.45 + righting.x * 7.5, -2.5, 2.5);
      const stabZ = THREE.MathUtils.clamp(av.z * 0.45 + righting.z * 7.5, -2.5, 2.5);
      this.chassisBody.setAngvel({ x: stabX, y: nextYaw, z: stabZ }, true);
    } else if (isUpsideDown) {
      // Upside down: car slides to a halt (cannot drive on roof!) until player flips it upright!
      const postLin = this.chassisBody.linvel();
      this.chassisBody.setLinvel({ x: postLin.x * 0.94, y: Math.max(-10, postLin.y), z: postLin.z * 0.94 }, true);
    }

    // Keep vehicle inside 3.2km world bounds cleanly
    if (Math.abs(t.x) > 1520 || Math.abs(t.z) > 1520) {
      this.chassisBody.setTranslation(
        { x: THREE.MathUtils.clamp(t.x, -1500, 1500), y: Math.max(0.5, t.y), z: THREE.MathUtils.clamp(t.z, -1500, 1500) },
        true,
      );
    }

    const isDrifting = !isUpsideDown && groundedWheels >= 2 && Math.abs(lateralSpeed) > 4.2 && totalSpeedMs > 9;

    return {
      speedMph,
      speedKmh,
      forwardSpeedMs: forwardSpeed,
      rpm: Math.round(this.currentRpm),
      maxRpm: 8000,
      gear: this.gear,
      nitro: this.nitro,
      isBoosting: isBoosting && !isUpsideDown,
      isDrifting,
      isBraking,
      isUpsideDown,
      steerAngle: this.steerSmoothed,
      suspensionLengths,
      wheelSpinDelta: isUpsideDown ? 0 : (forwardSpeed * fixedDt) / 0.36,
      hardCrashOccurred,
    };
  }

  private stepBoat(
    dt: number,
    throttle: number,
    brake: number,
    steer: number,
    isBoosting: boolean,
    fwd: THREE.Vector3,
    vel: THREE.Vector3,
    pos: { x: number; y: number; z: number },
    speedMph: number,
    speedKmh: number,
    hardCrashOccurred: boolean,
  ): VehiclePhysicsTelemetry {
    const thrust = (throttle - brake * 0.5) * (isBoosting ? 42 : 28);
    const nextVel = vel.clone().addScaledVector(fwd, thrust * dt);
    if (nextVel.length() > this.topSpeedMs) nextVel.setLength(this.topSpeedMs);
    // Buoyant water lock at y ~ 0.45
    const buoyY = (0.45 - pos.y) * 6.0;
    this.chassisBody.setLinvel({ x: nextVel.x * 0.985, y: buoyY, z: nextVel.z * 0.985 }, true);
    this.chassisBody.setAngvel({ x: 0, y: steer * 1.75, z: -steer * 0.12 }, true);
    const rpm = Math.round(1100 + (speedMph / Math.max(1, this.spec.stats.topSpeedMph)) * 6500);
    return {
      speedMph,
      speedKmh,
      forwardSpeedMs: vel.dot(fwd),
      rpm,
      maxRpm: 8000,
      gear: 1,
      nitro: this.nitro,
      isBoosting,
      isDrifting: false,
      isBraking: brake > 0.1,
      isUpsideDown: false,
      steerAngle: steer * 0.4,
      suspensionLengths: [0.44, 0.44, 0.44, 0.44],
      wheelSpinDelta: 0,
      hardCrashOccurred,
    };
  }

  /**
   * Smooth, joyful arcade-sim Airplane Flight Controller:
   * - [W] Thrust & cruise forward, [Shift] Afterburner/Turbo boost
   * - [Space] Pitch nose up & climb smoothly off the runway into the sky!
   * - [S] Gently descend / brake on the runway for smooth landings
   * - [A / D] Smooth yaw turn with realistic wing banking (roll) in the air!
   */
  private stepAirplane(
    dt: number,
    throttle: number,
    brake: number,
    steer: number,
    climb: boolean,
    isBoosting: boolean,
    pos: { x: number; y: number; z: number },
    hardCrashOccurred: boolean,
  ): VehiclePhysicsTelemetry {
    const isAirborne = pos.y > 1.4;
    const maxSpeed = this.topSpeedMs * (isBoosting ? 1.32 : 1.0);
    const minAirCruise = 22; // gentle glide speed so the plane stays smoothly airborne!

    if (throttle > 0.05) {
      const accel = (isBoosting ? 46 : 30) * throttle;
      this.planeSpeedMs = Math.min(maxSpeed, this.planeSpeedMs + accel * dt);
    } else if (brake > 0.05) {
      const decel = isAirborne ? 18 * brake : 32 * brake;
      this.planeSpeedMs = Math.max(isAirborne ? minAirCruise * 0.7 : 0, this.planeSpeedMs - decel * dt);
    } else {
      if (isAirborne) {
        // Gentle cruise bleed down toward comfortable glide speed
        if (this.planeSpeedMs > minAirCruise) {
          this.planeSpeedMs = Math.max(minAirCruise, this.planeSpeedMs - 4.5 * dt);
        } else {
          this.planeSpeedMs += (minAirCruise - this.planeSpeedMs) * Math.min(1, dt * 1.5);
        }
      } else {
        this.planeSpeedMs = Math.max(0, this.planeSpeedMs - 10 * dt);
      }
    }

    // Climb & descent pitch control
    let targetPitch = 0;
    let verticalVel = 0;
    if (climb) {
      // Allow easy takeoff as soon as you press Space (gives helpful thrust if accelerating!)
      if (this.planeSpeedMs < 24) this.planeSpeedMs = Math.min(maxSpeed, this.planeSpeedMs + 24 * dt);
      targetPitch = -0.30; // Three.js +Z forward: negative X rotation pitches nose UP!
      verticalVel = isBoosting ? 24 : 18;
    } else if (brake > 0.15 && isAirborne) {
      targetPitch = 0.22; // gentle nose-down descent for landing
      verticalVel = -14;
    } else if (isAirborne) {
      targetPitch = 0;
      verticalVel = 0;
    } else {
      targetPitch = 0;
      verticalVel = pos.y > 0.78 ? -4 : 0;
    }

    // Smooth yaw turn & realistic wing bank (roll) when turning in the sky!
    const turnRate = isAirborne ? 1.45 : this.planeSpeedMs > 1 ? 1.75 : 0.85;
    this.planeHeading += steer * turnRate * dt;
    const targetRoll = isAirborne ? -steer * 0.44 : 0;

    this.planePitch += (targetPitch - this.planePitch) * Math.min(1, dt * 6.5);
    this.planeRoll += (targetRoll - this.planeRoll) * Math.min(1, dt * 7.0);

    const euler = new THREE.Euler(this.planePitch, this.planeHeading, this.planeRoll, 'YXZ');
    const q = new THREE.Quaternion().setFromEuler(euler);
    this.chassisBody.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
    this.chassisBody.setAngvel({ x: 0, y: 0, z: 0 }, true);

    const horizFwdX = Math.sin(this.planeHeading);
    const horizFwdZ = Math.cos(this.planeHeading);
    let vy = verticalVel;
    if (pos.y <= 0.75 && vy < 0) vy = 0;
    if (pos.y >= 340 && vy > 0) vy = 0;

    this.chassisBody.setLinvel(
      { x: horizFwdX * this.planeSpeedMs, y: vy, z: horizFwdZ * this.planeSpeedMs },
      true,
    );

    // Keep airplane cleanly inside the 3.2km world sky & above runway floor
    const clampedX = THREE.MathUtils.clamp(pos.x, -1480, 1480);
    const clampedY = THREE.MathUtils.clamp(pos.y, 0.72, 345);
    const clampedZ = THREE.MathUtils.clamp(pos.z, -1480, 1480);
    if (clampedX !== pos.x || clampedY !== pos.y || clampedZ !== pos.z) {
      this.chassisBody.setTranslation({ x: clampedX, y: clampedY, z: clampedZ }, true);
    }

    const totalMs = Math.hypot(this.planeSpeedMs, vy);
    const speedMph = totalMs / 0.44704;
    const speedKmh = totalMs * 3.6;

    return {
      speedMph,
      speedKmh,
      forwardSpeedMs: this.planeSpeedMs,
      rpm: Math.round(2800 + (this.planeSpeedMs / Math.max(1, this.topSpeedMs)) * 5200),
      maxRpm: 8000,
      gear: isAirborne ? 5 : 1,
      nitro: this.nitro,
      isBoosting,
      isDrifting: false,
      isBraking: !isAirborne && brake > 0.1,
      isUpsideDown: false,
      steerAngle: steer * 0.35,
      suspensionLengths: [0.44, 0.44, 0.44, 0.44],
      wheelSpinDelta: (this.planeSpeedMs * dt) / 0.3,
      hardCrashOccurred,
    };
  }

  private stepHelicopter(
    dt: number,
    throttle: number,
    brake: number,
    steer: number,
    climb: boolean,
    isBoosting: boolean,
    fwd: THREE.Vector3,
    _right: THREE.Vector3,
    vel: THREE.Vector3,
    pos: { x: number; y: number; z: number },
    speedMph: number,
    speedKmh: number,
    hardCrashOccurred: boolean,
  ): VehiclePhysicsTelemetry {
    const liftVel = climb ? 18 : brake > 0.2 && pos.y > 1.2 ? -12 : pos.y > 1.2 ? 0.15 : 0;
    const push = (throttle - brake * 0.4) * (isBoosting ? 48 : 32);
    const nextVel = vel.clone().addScaledVector(fwd, push * dt);
    if (nextVel.length() > this.topSpeedMs) nextVel.setLength(this.topSpeedMs);
    this.chassisBody.setLinvel({ x: nextVel.x * 0.98, y: liftVel, z: nextVel.z * 0.98 }, true);
    // Keep helicopter upright and turn cleanly
    const rot = this.chassisBody.rotation();
    const q = new THREE.Quaternion(rot.x, rot.y, rot.z, rot.w);
    const heading = Math.atan2(fwd.x, fwd.z) + steer * 1.9 * dt;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), heading);
    this.chassisBody.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
    this.chassisBody.setAngvel({ x: 0, y: 0, z: 0 }, true);

    return {
      speedMph,
      speedKmh,
      forwardSpeedMs: vel.dot(fwd),
      rpm: Math.round(4500 + throttle * 3200),
      maxRpm: 8000,
      gear: 1,
      nitro: this.nitro,
      isBoosting,
      isDrifting: false,
      isBraking: false,
      isUpsideDown: false,
      steerAngle: steer * 0.3,
      suspensionLengths: [0.44, 0.44, 0.44, 0.44],
      wheelSpinDelta: 0,
      hardCrashOccurred,
    };
  }

  dispose() {
    if (this.controller) {
      this.physics.world.removeVehicleController(this.controller);
      this.controller = null;
    }
    if (this.chassisBody) {
      this.physics.world.removeRigidBody(this.chassisBody);
    }
  }
}
