import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { PhysicsWorld } from './PhysicsWorld';

/**
 * Real Rapier3D Kinematic Character Controller for on-foot avatar movement:
 *  - Capsule collider (radius 0.36m, height 1.82m)
 *  - Slides smoothly along building walls, canal quays, locked doors, closed bank vaults, and parked cars
 *  - Steps cleanly onto curbs, ramps, and bridges via Rapier autostep
 */
export class CharacterPhysics {
  public body: RAPIER.RigidBody;
  public collider: RAPIER.Collider;
  public controller: RAPIER.KinematicCharacterController;
  public readonly centerYOffset = 0.92; // feet at y = body.y - 0.92

  private enabled = true;

  constructor(private physics: PhysicsWorld, startPos: THREE.Vector3) {
    const R = physics.rapier;
    const bodyDesc = R.RigidBodyDesc.kinematicPositionBased().setTranslation(
      startPos.x,
      startPos.y + this.centerYOffset,
      startPos.z,
    );
    this.body = physics.world.createRigidBody(bodyDesc);

    const colDesc = R.ColliderDesc.capsule(0.54, 0.36).setFriction(0.0);
    this.collider = physics.world.createCollider(colDesc, this.body);

    this.controller = physics.world.createCharacterController(0.06);
    this.controller.setUp({ x: 0, y: 1, z: 0 });
    this.controller.setMaxSlopeClimbAngle(Math.PI * 0.28);
    this.controller.setMinSlopeSlideAngle(Math.PI * 0.36);
    this.controller.enableAutostep(0.42, 0.24, true);
    this.controller.enableSnapToGround(0.32);
    this.controller.setSlideEnabled(true);
  }

  setEnabled(active: boolean, pos?: THREE.Vector3) {
    this.enabled = active;
    if (!active) {
      // Park capsule safely out of the way while seated inside a vehicle
      this.body.setTranslation({ x: 0, y: -120, z: 0 }, true);
    } else if (pos) {
      this.teleport(pos);
    }
  }

  teleport(feetPos: THREE.Vector3) {
    this.body.setTranslation(
      { x: feetPos.x, y: Math.max(0.05, feetPos.y) + this.centerYOffset, z: feetPos.z },
      true,
    );
  }

  move(dx: number, dy: number, dz: number): { feetPos: THREE.Vector3; grounded: boolean } {
    if (!this.enabled) {
      return { feetPos: new THREE.Vector3(), grounded: true };
    }
    this.controller.computeColliderMovement(this.collider, { x: dx, y: dy, z: dz });
    const corr = this.controller.computedMovement();
    const cur = this.body.translation();
    const nx = THREE.MathUtils.clamp(cur.x + corr.x, -1500, 1500);
    const ny = Math.max(this.centerYOffset + 0.02, cur.y + corr.y);
    const nz = THREE.MathUtils.clamp(cur.z + corr.z, -1500, 1500);

    this.body.setTranslation({ x: nx, y: ny, z: nz }, true);
    const grounded = this.controller.computedGrounded() || ny <= this.centerYOffset + 0.06;
    return {
      feetPos: new THREE.Vector3(nx, ny - this.centerYOffset, nz),
      grounded,
    };
  }
}
