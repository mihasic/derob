import * as THREE from 'three';
import type { Vec3Tuple } from '../data/types';

export interface StreetCat {
  id: string;
  name: string;
  group: THREE.Group;
  headGroup: THREE.Group;
  tailPivot: THREE.Group;
  legs: THREE.Mesh[];
  pos: THREE.Vector3;
  heading: number;
  waypoints: [number, number][];
  wpIndex: number;
  speed: number;
  pauseTimer: number;
  hopTimer: number;
  followingPlayer: boolean;
  phase: number;
}

interface CatDef {
  name: string;
  coat: number;
  belly: number;
  eye: number;
  waypoints: [number, number][];
  speed: number;
}

/**
 * Spawns 16 lively articulated 3D street cats walking along sidewalks, plaza, canals,
 * café terrace, park & right outside the player's home!
 * Players can pet any cat with [E] to hear a cute meow, spark pink hearts, and have
 * the cat happily follow them around town (and even inside their 2-floor home!).
 */
export class CatManager {
  public root = new THREE.Group();
  public cats: StreetCat[] = [];

  constructor(scene: THREE.Scene) {
    this.root.name = 'StreetCats';
    scene.add(this.root);
    this.spawnCats();
  }

  private buildCatMesh(coatHex: number, bellyHex: number, eyeHex: number) {
    const g = new THREE.Group();
    const coatMat = new THREE.MeshStandardMaterial({ color: coatHex, roughness: 0.78 });
    const bellyMat = new THREE.MeshStandardMaterial({ color: bellyHex, roughness: 0.82 });
    const pinkMat = new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.6 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: eyeHex, emissive: eyeHex, emissiveIntensity: 0.35 });
    const pupilMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.2 });

    // Torso + furry chest
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.56), coatMat);
    body.position.set(0, 0.32, 0);
    body.castShadow = true;
    g.add(body);

    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.22), bellyMat);
    chest.position.set(0, 0.28, 0.18);
    g.add(chest);

    // Head group with pointed ears, inner pink ears, bright eyes & nose
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.48, 0.31);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.24, 0.25), coatMat);
    head.castShadow = true;
    headGroup.add(head);

    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.1, 0.08), bellyMat);
    muzzle.position.set(0, -0.04, 0.13);
    headGroup.add(muzzle);

    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.04), pinkMat);
    nose.position.set(0, -0.01, 0.165);
    headGroup.add(nose);

    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.13, 4), coatMat);
      ear.position.set(sx * 0.09, 0.17, 0.01);
      ear.rotation.y = Math.PI / 4;
      const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.08, 4), pinkMat);
      innerEar.position.set(sx * 0.09, 0.16, 0.035);
      innerEar.rotation.y = Math.PI / 4;
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.05, 0.03), eyeMat);
      eye.position.set(sx * 0.07, 0.03, 0.125);
      const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.042, 0.035), pupilMat);
      pupil.position.set(sx * 0.07, 0.03, 0.128);
      headGroup.add(ear, innerEar, eye, pupil);
    }
    g.add(headGroup);

    // Cute curved swaying tail
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.38, -0.26);
    const tailBase = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.042, 0.34, 6), coatMat);
    tailBase.position.set(0, 0.14, -0.1);
    tailBase.rotation.x = -0.6;
    const tailTip = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.032, 0.24, 6), bellyMat);
    tailTip.position.set(0, 0.32, -0.17);
    tailTip.rotation.x = -0.18;
    tailPivot.add(tailBase, tailTip);
    g.add(tailPivot);

    // 4 animated walking paws
    const legs: THREE.Mesh[] = [];
    const legOffsets: [number, number][] = [
      [-0.09, 0.19],
      [0.09, 0.19],
      [-0.09, -0.19],
      [0.09, -0.19],
    ];
    for (const [lx, lz] of legOffsets) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.24, 0.085), coatMat);
      leg.position.set(lx, 0.12, lz);
      leg.castShadow = true;
      const paw = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.1), bellyMat);
      paw.position.set(0, -0.1, 0.02);
      leg.add(paw);
      g.add(leg);
      legs.push(leg);
    }

    // Scale slightly up so street cats are super charming & clearly visible while walking or driving!
    g.scale.setScalar(1.25);
    return { g, headGroup, tailPivot, legs };
  }

  private spawnCats() {
    const defs: CatDef[] = [
      // Right near spawn & Dealership sidewalk!
      { name: 'Рыжик', coat: 0xf97316, belly: 0xffedd5, eye: 0x22c55e, speed: 2.1, waypoints: [[-14, 24], [-14, -18], [-26, -18], [-26, 24]] },
      { name: 'Мурзик', coat: 0x1e293b, belly: 0xf8fafc, eye: 0xfacc15, speed: 1.9, waypoints: [[14, 28], [14, -14], [26, -14], [26, 28]] },
      // Right outside player's 2-floor home porch!
      { name: 'Персик', coat: 0xfb923c, belly: 0xfef3c7, eye: 0x38bdf8, speed: 1.8, waypoints: [[36, 122], [48, 122], [48, 127], [36, 127]] },
      { name: 'Снежок', coat: 0xf8fafc, belly: 0xffffff, eye: 0x38bdf8, speed: 1.7, waypoints: [[28, 102], [28, 118], [33, 124], [24, 110]] },
      // Outside Café & Bakery terrace
      { name: 'Муся', coat: 0xd97706, belly: 0xffffff, eye: 0x4ade80, speed: 2.0, waypoints: [[-54, 104], [-54, 120], [-74, 120], [-74, 104]] },
      { name: 'Буся', coat: 0x78350f, belly: 0xfde68a, eye: 0xfbbf24, speed: 1.6, waypoints: [[-48, 88], [-64, 88], [-64, 96], [-48, 96]] },
      // Central Plaza & Fountain
      { name: 'Дымок', coat: 0x64748b, belly: 0xe2e8f0, eye: 0xfacc15, speed: 2.2, waypoints: [[-18, 46], [-18, 76], [18, 76], [18, 46]] },
      { name: 'Облачко', coat: 0xf1f5f9, belly: 0xffffff, eye: 0x60a5fa, speed: 1.8, waypoints: [[18, -28], [46, -28], [46, -42], [18, -42]] },
      // Bank & Hospital sidewalks
      { name: 'Барсик', coat: 0xb45309, belly: 0xfef3c7, eye: 0x22c55e, speed: 1.9, waypoints: [[-58, 22], [-58, 42], [-86, 42], [-86, 22]] },
      { name: 'Луна', coat: 0x0f172a, belly: 0x334155, eye: 0x38bdf8, speed: 2.1, waypoints: [[58, 22], [86, 22], [86, 42], [58, 42]] },
      // Police & Fire Station streets
      { name: 'Марсель', coat: 0x94a3b8, belly: 0xffffff, eye: 0x4ade80, speed: 2.0, waypoints: [[-58, -104], [-86, -104], [-86, -94], [-58, -94]] },
      { name: 'Тишка', coat: 0xea580c, belly: 0xfef9c3, eye: 0xfacc15, speed: 1.8, waypoints: [[58, -104], [86, -104], [86, -94], [58, -94]] },
      // Canal Promenade & Tulip Fields
      { name: 'Соня', coat: 0xf59e0b, belly: 0xffffff, eye: 0x22c55e, speed: 1.9, waypoints: [[-22, 170], [-22, 245], [-30, 245], [-30, 170]] },
      { name: 'Кекс', coat: 0x7c2d12, belly: 0xffedd5, eye: 0xfbbf24, speed: 2.1, waypoints: [[22, 170], [22, 245], [30, 245], [30, 170]] },
      // School & Park
      { name: 'Зефир', coat: 0xe2e8f0, belly: 0xffffff, eye: 0x38bdf8, speed: 1.9, waypoints: [[124, 172], [156, 172], [156, 196], [124, 196]] },
      { name: 'Плюша', coat: 0x475569, belly: 0xf1f5f9, eye: 0x4ade80, speed: 1.7, waypoints: [[-18, -88], [-18, -128], [18, -128], [18, -88]] },
    ];

    defs.forEach((d, idx) => {
      const m = this.buildCatMesh(d.coat, d.belly, d.eye);
      const [sx, sz] = d.waypoints[0];
      m.g.position.set(sx, 0.04, sz);
      this.root.add(m.g);
      this.cats.push({
        id: `cat-${idx}`,
        name: d.name,
        group: m.g,
        headGroup: m.headGroup,
        tailPivot: m.tailPivot,
        legs: m.legs,
        pos: new THREE.Vector3(sx, 0.04, sz),
        heading: 0,
        waypoints: d.waypoints,
        wpIndex: 1 % d.waypoints.length,
        speed: d.speed,
        pauseTimer: (idx % 4) * 0.6,
        hopTimer: 0,
        followingPlayer: false,
        phase: idx * 1.3,
      });
    });
  }

  getNearestCat(pos: THREE.Vector3, maxDist = 4.2): StreetCat | null {
    let best: StreetCat | null = null;
    let bestD = maxDist;
    for (const c of this.cats) {
      const d = Math.hypot(c.pos.x - pos.x, c.pos.z - pos.z);
      if (d < bestD && Math.abs(c.pos.y - pos.y) < 3.0) {
        bestD = d;
        best = c;
      }
    }
    return best;
  }

  petCat(catId: string): StreetCat | null {
    const cat = this.cats.find((c) => c.id === catId);
    if (!cat) return null;
    // Only 1 cat follows at a time so the player can adopt a buddy & bring them home!
    for (const c of this.cats) {
      c.followingPlayer = c.id === catId;
    }
    cat.hopTimer = 0.65;
    cat.pauseTimer = 0;
    return cat;
  }

  update(dt: number, timeSec: number, playerPos: Vec3Tuple, isInVehicle: boolean) {
    for (const c of this.cats) {
      let moving = false;
      let targetX = c.pos.x;
      let targetZ = c.pos.z;
      let targetY = 0.04;

      if (c.followingPlayer && !isInVehicle) {
        const distPlayer = Math.hypot(playerPos.x - c.pos.x, playerPos.z - c.pos.z);
        if (distPlayer > 40) {
          // Too far away — resume strolling neighborhood
          c.followingPlayer = false;
        } else if (distPlayer > 2.4) {
          targetX = playerPos.x;
          targetZ = playerPos.z;
          targetY = Math.max(0.04, playerPos.y);
          moving = true;
        } else {
          // Sit politely & look up at player!
          const lookHeading = Math.atan2(playerPos.x - c.pos.x, playerPos.z - c.pos.z);
          const diff = Math.atan2(Math.sin(lookHeading - c.heading), Math.cos(lookHeading - c.heading));
          c.heading += diff * Math.min(1, dt * 6);
          targetY = Math.max(0.04, playerPos.y);
        }
      } else {
        if (c.pauseTimer > 0) {
          c.pauseTimer -= dt;
        } else {
          const [wx, wz] = c.waypoints[c.wpIndex];
          const dist = Math.hypot(wx - c.pos.x, wz - c.pos.z);
          if (dist < 0.7) {
            c.wpIndex = (c.wpIndex + 1) % c.waypoints.length;
            c.pauseTimer = 1.4 + (c.phase % 2.2);
          } else {
            targetX = wx;
            targetZ = wz;
            moving = true;
          }
        }
      }

      if (moving) {
        const dx = targetX - c.pos.x;
        const dz = targetZ - c.pos.z;
        const len = Math.hypot(dx, dz) || 1;
        const stepSpeed = c.followingPlayer ? Math.min(8.5, Math.max(c.speed * 1.4, len * 1.4)) : c.speed;
        const step = Math.min(len, stepSpeed * dt);
        c.pos.x += (dx / len) * step;
        c.pos.z += (dz / len) * step;
        const desiredHeading = Math.atan2(dx, dz);
        const diff = Math.atan2(Math.sin(desiredHeading - c.heading), Math.cos(desiredHeading - c.heading));
        c.heading += diff * Math.min(1, dt * 7);
      }

      // Smoothly match height (e.g., following player onto porch or Floor 2!)
      c.pos.y += (targetY - c.pos.y) * Math.min(1, dt * 8);

      // Happy hop when petted!
      let hopY = 0;
      if (c.hopTimer > 0) {
        c.hopTimer = Math.max(0, c.hopTimer - dt);
        hopY = Math.abs(Math.sin(c.hopTimer * Math.PI * 3)) * 0.42;
      }

      c.group.position.set(c.pos.x, c.pos.y + hopY, c.pos.z);
      c.group.rotation.y = c.heading;

      // Animate walking paws + expressive wagging tail + curious head tilt!
      const stride = moving ? Math.sin(timeSec * 11 + c.phase) * 0.55 : 0;
      c.legs[0].rotation.x = stride;
      c.legs[1].rotation.x = -stride;
      c.legs[2].rotation.x = -stride;
      c.legs[3].rotation.x = stride;

      c.tailPivot.rotation.z = Math.sin(timeSec * (c.hopTimer > 0 ? 12 : 4.2) + c.phase) * 0.35;
      c.headGroup.rotation.y = moving ? 0 : Math.sin(timeSec * 1.8 + c.phase) * 0.28;
    }
  }
}
