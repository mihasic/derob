import * as THREE from 'three';
import type { CameraMode } from '../data/types';

const CAMERA_CYCLE: CameraMode[] = ['chase', 'far', 'hood', 'cockpit', 'orbit', 'photo'];

export type CameraRaycaster = (
  origin: { x: number; y: number; z: number },
  dir: { x: number; y: number; z: number },
  maxDist: number,
) => number | null;

export class CameraController {
  public mode: CameraMode = 'chase';
  public orbitYaw = 0;
  public orbitPitch = 0.24;
  public zoomDistance = 7.4;

  private currentPos = new THREE.Vector3(0, 5, 42);
  private currentLook = new THREE.Vector3(0, 1.5, 32);
  private studioAngle = 0.65;
  private raycaster: CameraRaycaster | null = null;

  constructor(public camera: THREE.PerspectiveCamera) {}

  setRaycaster(fn: CameraRaycaster) {
    this.raycaster = fn;
  }

  cycleMode(): CameraMode {
    const idx = CAMERA_CYCLE.indexOf(this.mode);
    this.mode = CAMERA_CYCLE[(idx + 1) % CAMERA_CYCLE.length];
    return this.mode;
  }

  applyOrbitDeltas(yaw: number, pitch: number, zoom: number) {
    this.orbitYaw += yaw;
    this.orbitPitch = THREE.MathUtils.clamp(this.orbitPitch + pitch, -0.05, 1.15);
    this.zoomDistance = THREE.MathUtils.clamp(this.zoomDistance + zoom, 3.8, 16);
    if (Math.abs(yaw) > 0.0001) {
      this.studioAngle += yaw;
    }
  }

  /**
   * Studio 3D Turntable camera for Dealership or Live Garage Customization!
   */
  updateStudioOrbit(dt: number, targetPos: THREE.Vector3, autoSpin: boolean, radius = 6.2, height = 2.1) {
    if (autoSpin) this.studioAngle += dt * 0.32;
    const desiredPos = new THREE.Vector3(
      targetPos.x + Math.sin(this.studioAngle) * radius,
      targetPos.y + height + Math.sin(this.orbitPitch) * 1.4,
      targetPos.z + Math.cos(this.studioAngle) * radius,
    );
    const desiredLook = new THREE.Vector3(targetPos.x, targetPos.y + 0.85, targetPos.z);
    this.currentPos.lerp(desiredPos, Math.min(1, dt * 8));
    this.currentLook.lerp(desiredLook, Math.min(1, dt * 10));
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
    this.setSmoothFov(dt, 46);
  }

  /**
   * Smooth on-foot third-person camera with real wall & ceiling raycast collision
   * so when walking inside any room/house/building the camera ALWAYS stays cleanly inside!
   */
  updateOnFoot(dt: number, avatarPos: THREE.Vector3, _avatarHeading: number, _isDragging: boolean) {
    const headOrigin = new THREE.Vector3(avatarPos.x, avatarPos.y + 1.48, avatarPos.z);

    // Check if player is indoors under a roof/ceiling
    let ceilingHit: number | null = null;
    if (this.raycaster) {
      ceilingHit = this.raycaster(headOrigin, { x: 0, y: 1, z: 0 }, 4.2);
    }
    const isIndoors = ceilingHit !== null;

    const maxDist = isIndoors ? Math.min(this.zoomDistance, 4.4) : this.zoomDistance;
    const dist = THREE.MathUtils.clamp(maxDist, 2.2, 11);
    const effPitch = isIndoors ? Math.min(this.orbitPitch, 0.28) : this.orbitPitch;

    const rawDesired = new THREE.Vector3(
      avatarPos.x + Math.sin(this.orbitYaw) * Math.cos(effPitch) * dist,
      avatarPos.y + (isIndoors ? 1.68 : 1.85) + Math.sin(effPitch) * dist,
      avatarPos.z + Math.cos(this.orbitYaw) * Math.cos(effPitch) * dist,
    );
    if (ceilingHit !== null) {
      rawDesired.y = Math.min(rawDesired.y, headOrigin.y + ceilingHit - 0.35);
    }
    rawDesired.y = Math.max(avatarPos.y + 0.65, rawDesired.y);

    // Raycast from avatar head toward desired camera position — pull inside wall if obstructed!
    const desiredPos = rawDesired.clone();
    let blockedByWall = false;
    if (this.raycaster) {
      const toCam = rawDesired.clone().sub(headOrigin);
      const rayLen = toCam.length();
      if (rayLen > 0.2) {
        const dir = toCam.divideScalar(rayLen);
        const hitToi = this.raycaster(headOrigin, dir, rayLen + 0.25);
        if (hitToi !== null && hitToi < rayLen) {
          const safeDist = Math.max(0.85, hitToi - 0.42);
          desiredPos.copy(headOrigin).addScaledVector(dir, safeDist);
          blockedByWall = true;
        }
      }
    }

    const desiredLook = new THREE.Vector3(avatarPos.x, avatarPos.y + 1.38, avatarPos.z);
    // Snap inside walls swiftly when blocked so camera never pokes outside a room; ease smoothly when opening up
    const lerpSpeed = blockedByWall ? 26 : isIndoors ? 15 : 9;
    this.currentPos.lerp(desiredPos, Math.min(1, dt * lerpSpeed));
    this.currentLook.lerp(desiredLook, Math.min(1, dt * 14));
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
    this.setSmoothFov(dt, isIndoors ? 66 : 60);
  }

  /**
   * Driving camera with smooth spring-follow & dynamic Nitro FOV punch
   */
  updateDriving(
    dt: number,
    carPos: THREE.Vector3,
    carQuat: THREE.Quaternion,
    speedMph: number,
    isBoosting: boolean,
    isDragging: boolean,
  ) {
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(carQuat);
    const up = new THREE.Vector3(0, 1, 0);
    const heading = Math.atan2(fwd.x, fwd.z);

    let desiredPos: THREE.Vector3;
    let desiredLook: THREE.Vector3;
    let targetFov = 62 + Math.min(10, speedMph * 0.04) + (isBoosting ? 9 : 0);

    if (this.mode === 'hood') {
      desiredPos = carPos.clone().addScaledVector(fwd, 0.85).addScaledVector(up, 1.48);
      desiredLook = carPos.clone().addScaledVector(fwd, 16).addScaledVector(up, 1.15);
      this.camera.position.copy(desiredPos);
      this.camera.lookAt(desiredLook);
      this.setSmoothFov(dt, targetFov);
      return;
    }

    if (this.mode === 'cockpit') {
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(carQuat);
      desiredPos = carPos.clone().addScaledVector(fwd, 0.12).addScaledVector(right, -0.34).addScaledVector(up, 1.24);
      desiredLook = carPos.clone().addScaledVector(fwd, 18).addScaledVector(up, 1.18);
      this.camera.position.copy(desiredPos);
      this.camera.lookAt(desiredLook);
      this.setSmoothFov(dt, 68 + (isBoosting ? 7 : 0));
      return;
    }

    if (this.mode === 'photo') {
      this.updateStudioOrbit(dt, carPos, !isDragging, 6.0, 1.6);
      return;
    }

    if (this.mode === 'orbit' || isDragging) {
      const dist = this.zoomDistance;
      desiredPos = new THREE.Vector3(
        carPos.x + Math.sin(this.orbitYaw) * Math.cos(this.orbitPitch) * dist,
        carPos.y + 1.5 + Math.sin(this.orbitPitch) * dist,
        carPos.z + Math.cos(this.orbitYaw) * Math.cos(this.orbitPitch) * dist,
      );
      desiredLook = new THREE.Vector3(carPos.x, carPos.y + 0.9, carPos.z);
    } else {
      const dist = this.mode === 'far' ? 10.6 : 7.6;
      const height = this.mode === 'far' ? 3.8 : 2.75;
      // Align orbitYaw gently behind car so dragging seamlessly starts from behind
      this.orbitYaw = heading + Math.PI;
      desiredPos = carPos
        .clone()
        .addScaledVector(fwd, -dist)
        .addScaledVector(up, height);
      desiredLook = carPos.clone().addScaledVector(fwd, 7.5).addScaledVector(up, 1.05);
    }

    desiredPos.y = Math.max(0.65, desiredPos.y);
    this.currentPos.lerp(desiredPos, Math.min(1, dt * 8.5));
    this.currentLook.lerp(desiredLook, Math.min(1, dt * 12));
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
    this.setSmoothFov(dt, targetFov);
  }

  private setSmoothFov(dt: number, targetFov: number) {
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 7);
      this.camera.updateProjectionMatrix();
    }
  }
}
