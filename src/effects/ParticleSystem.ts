import * as THREE from 'three';

interface Particle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
  size: number;
  grow: number;
  color: THREE.Color;
}

/**
 * Lightweight InstancedMesh 3D Particle System for Driving Empire action VFX:
 *  - White tire drift smoke clouds
 *  - Glowing cyan/orange nitro trail puffs
 *  - Golden sparks on hard jump landings & stunt ramps
 *  - Burst confetti/gold sparks when collecting Cash Rings or hitting Speed Traps!
 */
export class ParticleSystem {
  public mesh: THREE.InstancedMesh;
  private particles: Particle[] = [];
  private readonly maxCount = 260;
  private cursor = 0;
  private dummy = new THREE.Object3D();

  constructor(scene: THREE.Scene) {
    const geo = new THREE.DodecahedronGeometry(0.32, 0);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, this.maxCount);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;

    for (let i = 0; i < this.maxCount; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(0, -999, 0),
        vel: new THREE.Vector3(),
        age: 0,
        maxAge: 1,
        size: 0.001,
        grow: 1,
        color: new THREE.Color(0xffffff),
      });
      this.dummy.position.set(0, -999, 0);
      this.dummy.scale.setScalar(0.001);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, new THREE.Color(0xffffff));
    }
    scene.add(this.mesh);
  }

  spawn(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    colorHex: number,
    size = 0.65,
    maxAge = 0.65,
    grow = 2.2,
  ) {
    const p = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % this.maxCount;
    p.active = true;
    p.pos.set(x, y, z);
    p.vel.set(vx, vy, vz);
    p.age = 0;
    p.maxAge = maxAge;
    p.size = size;
    p.grow = grow;
    p.color.setHex(colorHex);
  }

  emitDriftSmoke(pos: THREE.Vector3, right: THREE.Vector3, back: THREE.Vector3) {
    for (const side of [-0.88, 0.88]) {
      const px = pos.x + right.x * side + back.x * 1.4 + (Math.random() - 0.5) * 0.2;
      const pz = pos.z + right.z * side + back.z * 1.4 + (Math.random() - 0.5) * 0.2;
      this.spawn(
        px,
        Math.max(0.2, pos.y - 0.15),
        pz,
        (Math.random() - 0.5) * 1.6,
        1.1 + Math.random() * 0.9,
        (Math.random() - 0.5) * 1.6,
        0xe2e8f0,
        0.7,
        0.72,
        2.6,
      );
    }
  }

  emitNitroTrail(pos: THREE.Vector3, back: THREE.Vector3, colorHex: number) {
    const px = pos.x + back.x * 2.3 + (Math.random() - 0.5) * 0.4;
    const pz = pos.z + back.z * 2.3 + (Math.random() - 0.5) * 0.4;
    this.spawn(
      px,
      pos.y + 0.15,
      pz,
      back.x * 4 + (Math.random() - 0.5) * 1.2,
      0.4 + Math.random() * 0.5,
      back.z * 4 + (Math.random() - 0.5) * 1.2,
      colorHex,
      0.48,
      0.32,
      1.8,
    );
  }

  emitBurst(pos: THREE.Vector3, colorHex: number, count = 18) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 3 + Math.random() * 7;
      this.spawn(
        pos.x,
        pos.y + 0.8,
        pos.z,
        Math.cos(a) * spd,
        3.5 + Math.random() * 6,
        Math.sin(a) * spd,
        colorHex,
        0.45,
        0.85,
        0.4,
      );
    }
  }

  update(dt: number) {
    let anyDirty = false;
    for (let i = 0; i < this.maxCount; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyDirty = true;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        this.dummy.position.set(0, -999, 0);
        this.dummy.scale.setScalar(0.001);
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      const life = p.age / p.maxAge;
      p.pos.addScaledVector(p.vel, dt);
      p.vel.multiplyScalar(0.95);
      const s = Math.max(0.02, p.size * (1 + life * p.grow) * (1 - life * 0.72));
      this.dummy.position.copy(p.pos);
      this.dummy.rotation.set(p.age * 2, p.age * 3, 0);
      this.dummy.scale.setScalar(s);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, p.color);
    }
    if (anyDirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
      if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    }
  }
}
