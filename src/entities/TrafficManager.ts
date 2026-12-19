import * as THREE from 'three';
import type { AssetManager } from '../engine/AssetManager';

interface TrafficCar {
  mesh: THREE.Group;
  wheels?: THREE.Object3D[];
  x: number;
  z: number;
  heading: number;
  speedMs: number;
  loopType: 'highway' | 'downtown' | 'central_ns' | 'central_ew' | 'molendam_polder' | 'molendam_ring' | 'outlaw_target';
  t: number;
  dir: 1 | -1;
  headlightMat: THREE.MeshStandardMaterial;
}

/**
 * Pooled ambient Wayfort AI traffic + dynamic Outlaw getaway suspect for Police pursuit bounties!
 */
export class TrafficManager {
  public group = new THREE.Group();
  private cars: TrafficCar[] = [];
  private boats: { mesh: THREE.Group; t: number; speed: number; radiusX: number; radiusZ: number }[] = [];
  private outlawSuspect: TrafficCar | null = null;

  constructor(private scene: THREE.Scene, private assets: AssetManager) {
    this.group.name = 'WayfortAmbientTraffic';
    scene.add(this.group);
    this.spawnInitialTraffic();
    this.upgradeTrafficToRealGlbsAsync();
  }

  private async upgradeTrafficToRealGlbsAsync() {
    const glbPool = [
      'assets/models/kenney-cars/sedan.glb',
      'assets/models/kenney-cars/taxi.glb',
      'assets/models/kenney-cars/suv.glb',
      'assets/models/kenney-cars/sedan-sports.glb',
      'assets/models/kenney-cars/hatchback-sports.glb',
      'assets/models/kenney-cars/van.glb',
      'assets/models/kenney-cars/suv-luxury.glb',
    ];
    for (let i = 0; i < this.cars.length; i++) {
      const mdl = await this.assets.loadClonedScene(glbPool[i % glbPool.length], { detailedWheels: false });
      if (!mdl) continue;
      mdl.scale.setScalar(1.68);
      const wheels:THREE.Object3D[]=[];
      mdl.traverse(obj=>{if(obj.name.startsWith('wheel-')) wheels.push(obj);});
      this.cars[i].wheels=wheels;
      this.cars[i].mesh.clear();
      this.cars[i].mesh.add(mdl);
    }
    if (this.outlawSuspect) {
      const suspectMdl = await this.assets.loadClonedScene('assets/models/kenney-cars/race-future.glb');
      if (suspectMdl) {
        suspectMdl.scale.setScalar(1.75);
        this.outlawSuspect.mesh.clear();
        this.outlawSuspect.mesh.add(suspectMdl);
        const beacon = new THREE.Mesh(
          new THREE.ConeGeometry(0.65, 1.4, 4),
          new THREE.MeshBasicMaterial({ color: 0xef4444 }),
        );
        beacon.rotation.x = Math.PI;
        beacon.position.y = 3.2;
        this.outlawSuspect.mesh.add(beacon);
      }
    }
  }

  private createTrafficMesh(colorHex: number, isSuspect = false): { group: THREE.Group; hlMat: THREE.MeshStandardMaterial } {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: colorHex,
      roughness: 0.25,
      metalness: 0.3,
      clearcoat: 0.85,
    });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.4 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
    const hlMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfef9c3, emissiveIntensity: 0.3 });
    const tlMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.9 });

    const base = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.62, 4.15), bodyMat);
    base.position.y = 0.56;
    base.castShadow = true;
    g.add(base);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.56, 2.05), glassMat);
    cabin.position.set(0, 1.08, -0.15);
    g.add(cabin);

    for (const [wx, wz] of [
      [-0.92, 1.32],
      [0.92, 1.32],
      [-0.92, -1.32],
      [0.92, -1.32],
    ]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 12), tireMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, 0.34, wz);
      g.add(w);
    }

    for (const sx of [-0.62, 0.62]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.08), hlMat);
      hl.position.set(sx, 0.62, 2.09);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.08), tlMat);
      tl.position.set(sx, 0.62, -2.09);
      g.add(hl, tl);
    }

    if (isSuspect) {
      // Glowing red suspect beacon above getaway car for Police pursuits
      const beacon = new THREE.Mesh(
        new THREE.ConeGeometry(0.65, 1.4, 4),
        new THREE.MeshBasicMaterial({ color: 0xef4444 }),
      );
      beacon.rotation.x = Math.PI;
      beacon.position.y = 3.2;
      g.add(beacon);
    }

    return { group: g, hlMat };
  }

  private spawnInitialTraffic() {
    const colors = [0xe2e8f0, 0x334155, 0x2563eb, 0xdc2626, 0x10b981, 0xf59e0b, 0x6366f1, 0xec4899, 0x06b6d4];
    // 20 Highway loop cruisers
    for (let i = 0; i < 20; i++) {
      const { group, hlMat } = this.createTrafficMesh(colors[i % colors.length]);
      this.group.add(group);
      this.cars.push({
        mesh: group,
        x: 0,
        z: 0,
        heading: 0,
        speedMs: 22 + (i % 5) * 4.5,
        loopType: 'highway',
        t: i / 20,
        dir: i % 2 === 0 ? 1 : -1,
        headlightMat: hlMat,
      });
    }
    // 14 Downtown Ring cruisers
    for (let i = 0; i < 14; i++) {
      const { group, hlMat } = this.createTrafficMesh(colors[(i + 3) % colors.length]);
      this.group.add(group);
      this.cars.push({
        mesh: group,
        x: 0,
        z: 0,
        heading: 0,
        speedMs: 12 + (i % 4) * 2.4,
        loopType: 'downtown',
        t: i / 14,
        dir: i % 2 === 0 ? 1 : -1,
        headlightMat: hlMat,
      });
    }
    // 8 Lively Central Avenue cars (both directions along main N-S & E-W city boulevards!)
    for (let i = 0; i < 8; i++) {
      const { group, hlMat } = this.createTrafficMesh(colors[(i + 5) % colors.length]);
      this.group.add(group);
      this.cars.push({
        mesh: group,
        x: 0,
        z: 0,
        heading: 0,
        speedMs: 11 + (i % 3) * 2.5,
        loopType: i < 4 ? 'central_ns' : 'central_ew',
        t: (i % 4) / 4,
        dir: i % 2 === 0 ? 1 : -1,
        headlightMat: hlMat,
      });
    }
    // 4 N206 Polderweg cruisers between Wayfort and Molendam + 6 Molendam Town Ring cars
    for (let i = 0; i < 4; i++) {
      const { group, hlMat } = this.createTrafficMesh(colors[(i + 2) % colors.length]);
      this.group.add(group);
      this.cars.push({
        mesh: group,
        x: 0,
        z: 0,
        heading: 0,
        speedMs: 16 + (i % 3) * 2.5,
        loopType: 'molendam_polder',
        t: i / 4,
        dir: i % 2 === 0 ? 1 : -1,
        headlightMat: hlMat,
      });
    }
    for (let i = 0; i < 6; i++) {
      const { group, hlMat } = this.createTrafficMesh(colors[(i + 6) % colors.length]);
      this.group.add(group);
      this.cars.push({
        mesh: group,
        x: 0,
        z: 0,
        heading: 0,
        speedMs: 10 + (i % 3) * 2.0,
        loopType: 'molendam_ring',
        t: i / 6,
        dir: 1,
        headlightMat: hlMat,
      });
    }

    // 4 Cruising Offshore Speedboats in Bay
    for (let i = 0; i < 4; i++) {
      const bg = new THREE.Group();
      const hull = new THREE.Mesh(
        new THREE.BoxGeometry(2.1, 0.9, 5.4),
        new THREE.MeshPhysicalMaterial({ color: colors[(i + 5) % colors.length], clearcoat: 0.9, roughness: 0.2 }),
      );
      hull.position.y = 0.5;
      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 0.7, 2.2),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 }),
      );
      cabin.position.set(0, 1.15, -0.2);
      bg.add(hull, cabin);
      this.group.add(bg);
      this.boats.push({ mesh: bg, t: i * 1.57, speed: 0.14 + i * 0.03, radiusX: 260 + i * 65, radiusZ: 62 + i * 14 });
    }

    // 1 High-Speed Outlaw Suspect on highway for Police pursuit bounties
    const suspect = this.createTrafficMesh(0x18181b, true);
    this.group.add(suspect.group);
    this.outlawSuspect = {
      mesh: suspect.group,
      x: 0,
      z: -760,
      heading: Math.PI / 2,
      speedMs: 36,
      loopType: 'outlaw_target',
      t: 0.15,
      dir: 1,
      headlightMat: suspect.hlMat,
    };
  }

  private sampleRectLoop(tNorm: number, minX: number, maxX: number, minZ: number, maxZ: number) {
    const t = ((tNorm % 1) + 1) % 1;
    const w = maxX - minX;
    const h = maxZ - minZ;
    const perim = 2 * (w + h);
    let d = t * perim;
    if (d < w) return { x: minX + d, z: minZ, heading: Math.PI / 2 };
    d -= w;
    if (d < h) return { x: maxX, z: minZ + d, heading: 0 };
    d -= h;
    if (d < w) return { x: maxX - d, z: maxZ, heading: -Math.PI / 2 };
    d -= w;
    return { x: minX, z: maxZ - d, heading: Math.PI };
  }

  update(
    dt: number,
    enabled: boolean,
    isNight: boolean,
    isPoliceRole: boolean,
    playerPos?: THREE.Vector3,
    playerInVehicle = true,
  ) {
    this.group.visible = enabled;
    if (!enabled) return;

    for (const car of this.cars) {
      // Polite zero-violence yielding: traffic cars gently stop if player walks in front of them!
      let yieldFactor = 1.0;
      if (playerPos && !playerInVehicle) {
        const dx = playerPos.x - car.x;
        const dz = playerPos.z - car.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 11) {
          const fwdX = Math.sin(car.heading);
          const fwdZ = Math.cos(car.heading);
          const aheadDot = (dx * fwdX + dz * fwdZ) / Math.max(0.1, dist);
          if (aheadDot > 0.35) yieldFactor = 0.0;
        }
      }

      if (car.loopType === 'central_ns') {
        car.t = (car.t + (car.speedMs * yieldFactor * dt) / 920) % 1;
        const laneX = car.dir === 1 ? -5.5 : 5.5;
        const z = car.dir === 1 ? -420 + car.t * 920 : 500 - car.t * 920;
        car.x = laneX;
        car.z = z;
        car.heading = car.dir === 1 ? 0 : Math.PI;
      } else if (car.loopType === 'central_ew') {
        car.t = (car.t + (car.speedMs * yieldFactor * dt) / 1400) % 1;
        const laneZ = car.dir === 1 ? 5.5 : -5.5;
        const x = car.dir === 1 ? -700 + car.t * 1400 : 700 - car.t * 1400;
        car.x = x;
        car.z = laneZ;
        car.heading = car.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
      } else if (car.loopType === 'molendam_polder') {
        car.t = (car.t + (car.speedMs * yieldFactor * dt) / 860) % 1;
        const laneZ = car.dir === 1 ? 3.8 : -3.8;
        const x = car.dir === 1 ? -1700 + car.t * 860 : -840 - car.t * 860;
        car.x = x;
        car.z = laneZ;
        car.heading = car.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
      } else if (car.loopType === 'molendam_ring') {
        car.t = (car.t + (car.speedMs * yieldFactor * dt) / 1600) % 1;
        const pose = this.sampleRectLoop(car.t, -1723, -1317, -203, 203);
        car.x = pose.x;
        car.z = pose.z;
        car.heading = pose.heading;
      } else {
        const perim = car.loopType === 'highway' ? 6440 : 1920;
        car.t = (car.t + (car.speedMs * yieldFactor * dt) / perim) % 1;
        const pose =
          car.loopType === 'highway'
            ? this.sampleRectLoop(car.t, -812, 812, -752, 812)
            : this.sampleRectLoop(car.t, -234, 234, -254, 214);
        car.x = pose.x;
        car.z = pose.z;
        car.heading = pose.heading;
      }
      // Keep simulating routes outside the visual range.
      car.mesh.visible = !playerPos || (car.x - playerPos.x) ** 2 + (car.z - playerPos.z) ** 2 < 350 ** 2;
      if (!car.mesh.visible) continue;
      car.wheels?.forEach(w => { w.rotation.x += car.speedMs*yieldFactor*dt/.504; });
      car.mesh.position.set(car.x, 0.082, car.z);
      car.mesh.rotation.y = car.heading;
      car.headlightMat.emissiveIntensity = isNight ? 3.2 : 0.25;
    }

    for (const b of this.boats) {
      b.t += dt * b.speed;
      const bx = 360 + Math.cos(b.t) * b.radiusX;
      const bz = 1045 + Math.sin(b.t) * b.radiusZ;
      const nextX = 360 + Math.cos(b.t + 0.05) * b.radiusX;
      const nextZ = 1045 + Math.sin(b.t + 0.05) * b.radiusZ;
      b.mesh.position.set(bx, 0.12, bz);
      b.mesh.rotation.y = Math.atan2(nextX - bx, nextZ - bz);
    }

    if (this.outlawSuspect) {
      this.outlawSuspect.mesh.visible = isPoliceRole;
      if (isPoliceRole) {
        this.outlawSuspect.t = (this.outlawSuspect.t + (this.outlawSuspect.speedMs * dt) / 6440) % 1;
        const p = this.sampleRectLoop(this.outlawSuspect.t, -826, 826, -766, 826);
        this.outlawSuspect.x = p.x;
        this.outlawSuspect.z = p.z;
        this.outlawSuspect.heading = p.heading;
        this.outlawSuspect.mesh.position.set(p.x, 0.08, p.z);
        this.outlawSuspect.mesh.rotation.y = p.heading;
      }
    }
  }

  getRadarSpeedNear(pos: THREE.Vector3): { speedMph: number; dist: number; isSuspect: boolean } | null {
    let bestDist = 85;
    let bestSpeed = 0;
    let isSuspect = false;

    const all = this.outlawSuspect?.mesh.visible ? [...this.cars, this.outlawSuspect] : this.cars;
    for (const c of all) {
      const d = Math.hypot(c.x - pos.x, c.z - pos.z);
      if (d < bestDist) {
        bestDist = d;
        bestSpeed = Math.round(c.speedMs / 0.44704);
        isSuspect = c.loopType === 'outlaw_target';
      }
    }
    return bestDist < 85 ? { speedMph: bestSpeed, dist: bestDist, isSuspect } : null;
  }

  checkSuspectIntercept(playerPos: THREE.Vector3): boolean {
    if (!this.outlawSuspect || !this.outlawSuspect.mesh.visible) return false;
    const d = Math.hypot(this.outlawSuspect.x - playerPos.x, this.outlawSuspect.z - playerPos.z);
    if (d < 11) {
      // Respawn suspect on opposite side of highway after arrest!
      this.outlawSuspect.t = (this.outlawSuspect.t + 0.45) % 1;
      return true;
    }
    return false;
  }

  getSuspectPos(): { x: number; z: number } | null {
    if (!this.outlawSuspect || !this.outlawSuspect.mesh.visible) return null;
    return { x: this.outlawSuspect.x, z: this.outlawSuspect.z };
  }
}
