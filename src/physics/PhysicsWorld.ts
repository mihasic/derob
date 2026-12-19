import RAPIER from '@dimforge/rapier3d-compat';

// StrictMode can start a second world while the WASM module is still loading.
let rapierReady: Promise<void> | undefined;

export class PhysicsWorld {
  public world!: RAPIER.World;
  public rapier = RAPIER;
  private accumulator = 0;
  private readonly fixedDt = 1 / 60;

  async init() {
    await (rapierReady ??= RAPIER.init());
    this.world = new RAPIER.World({ x: 0, y: -15.5, z: 0 });
    this.world.timestep = this.fixedDt;
  }

  addStaticBox(
    cx: number,
    cy: number,
    cz: number,
    hx: number,
    hy: number,
    hz: number,
    rotY = 0,
    rotX = 0,
    friction = 1.0,
  ): RAPIER.RigidBody {
    const desc = RAPIER.RigidBodyDesc.fixed().setTranslation(cx, cy, cz);
    if (rotY !== 0 || rotX !== 0) {
      // Euler YXZ -> quaternion
      const cy2 = Math.cos(rotY * 0.5);
      const sy2 = Math.sin(rotY * 0.5);
      const cx2 = Math.cos(rotX * 0.5);
      const sx2 = Math.sin(rotX * 0.5);
      desc.setRotation({
        x: cy2 * sx2,
        y: sy2 * cx2,
        z: -sy2 * sx2,
        w: cy2 * cx2,
      });
    }
    const body = this.world.createRigidBody(desc);
    const col = RAPIER.ColliderDesc.cuboid(hx, hy, hz)
      .setFriction(friction)
      .setRestitution(0.05);
    this.world.createCollider(col, body);
    return body;
  }

  /**
   * Raycast against fixed static world geometry only (walls, doors, floors, ceilings)
   * so the camera never clips outside rooms or into buildings!
   */
  castStaticRay(
    origin: { x: number; y: number; z: number },
    dir: { x: number; y: number; z: number },
    maxToi: number,
    exclude?: RAPIER.RigidBody,
  ): number | null {
    if (!this.world) return null;
    const ray = new RAPIER.Ray(origin, dir);
    const flags = RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC | RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC;
    const hit = this.world.castRay(ray, maxToi, true, flags, undefined, undefined, exclude);
    return hit ? hit.timeOfImpact : null;
  }

  step(dt: number, onSubstep?: (fixedDt: number) => void) {
    const clamped = Math.min(dt, 0.05);
    this.accumulator += clamped;
    let steps = 0;
    while (this.accumulator >= this.fixedDt && steps < 4) {
      if (onSubstep) onSubstep(this.fixedDt);
      this.world.step();
      this.accumulator -= this.fixedDt;
      steps++;
    }
  }
}
