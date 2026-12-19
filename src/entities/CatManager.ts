import * as THREE from 'three';
import type { Vec3Tuple } from '../data/types';

export interface StreetCat {
  id: string;
  name: string;
  floorY: number;
  indoor: boolean;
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
  ridingInVehicle: boolean;
  phase: number;
}

interface CatDef {
  name: string;
  floorY?: number;
  indoor?: boolean;
  coat: number;
  belly: number;
  eye: number;
  waypoints: [number, number][];
  speed: number;
}

/**
 * Spawns articulated house and street cats walking along sidewalks, plaza, canals,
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

  private readonly ovalGeometry = new THREE.SphereGeometry(1, 14, 10);
  // Shape one continuous surface, shared by every coat and walking pose.
  private readonly torsoGeometry = (() => {
    const geometry = new THREE.SphereGeometry(1, 24, 20).rotateX(Math.PI / 2);
    const points = geometry.attributes.position;
    for (let i = 0; i < points.count; i++) {
      const z = points.getZ(i);
      const hips = Math.exp(-(((z + .59) / .37) ** 2));
      const shoulders = Math.exp(-(((z - .55) / .42) ** 2));
      const width = .098 + .055 * hips + .046 * shoulders;
      const height = .115 + .046 * hips + .057 * shoulders;
      const spine = .365 + .048 * Math.max(0, z) ** 2;
      points.setXYZ(i, points.getX(i) * width, spine + points.getY(i) * height, z * .345);
    }
    geometry.computeVertexNormals();
    return geometry;
  })();

  private readonly tailGeometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, .1, -.15),
    new THREE.Vector3(.025, .32, -.21), new THREE.Vector3(.085, .44, -.18),
  ]), 16, .025, 8, false);

  private buildCatMesh(coatHex: number, bellyHex: number, eyeHex: number) {
    const g = new THREE.Group();
    const coatMat = new THREE.MeshStandardMaterial({ color: coatHex, roughness: 0.78 });
    const bellyMat = new THREE.MeshStandardMaterial({ color: bellyHex, roughness: 0.82 });
    const pinkMat = new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.6 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: eyeHex, emissive: eyeHex, emissiveIntensity: 0.35 });
    const pupilMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.2 });

    const oval = (w: number, h: number, d: number, mat: THREE.Material) => {
      const mesh = new THREE.Mesh(this.ovalGeometry, mat);
      mesh.scale.set(w / 2, h / 2, d / 2);
      return mesh;
    };

    // Torso + furry chest
    const body = new THREE.Mesh(this.torsoGeometry, coatMat);
    body.castShadow = true;
    g.add(body);

    const chest = oval(.193, .246, .235, bellyMat);
    chest.position.set(0, .35, .235);
    g.add(chest);

    // Head group with pointed ears, inner pink ears, bright eyes & nose
    const headGroup = new THREE.Group();
    headGroup.position.set(0, .515, .325);

    headGroup.scale.set(.79, .84, .87);
    const head = oval(.36, .31, .315, coatMat);
    head.castShadow = true;
    headGroup.add(head);

    const muzzle = oval(.2, .125, .115, bellyMat);
    muzzle.position.set(0, -0.04, 0.13);
    headGroup.add(muzzle);

    const nose = oval(.056, .038, .034, pinkMat);
    nose.position.set(0, -0.016, 0.19);
    headGroup.add(nose);

    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.16, 8), coatMat);
      ear.position.set(sx * 0.09, 0.17, 0.01);
      ear.rotation.z = -sx * .23;
      const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.107, 6), pinkMat);
      innerEar.position.set(sx * 0.09, 0.166, 0.052);
      innerEar.rotation.z = ear.rotation.z;
      const eye = oval(.068, .075, .04, eyeMat);
      eye.position.set(sx * 0.079, 0.024, 0.14);
      const pupil = oval(.024, .061, .025, pupilMat);
      pupil.position.set(sx * 0.079, 0.024, 0.158);
      headGroup.add(ear, innerEar, eye, pupil);
    }
    g.add(headGroup);

    // Cute curved swaying tail
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.38, -0.26);
    const tailBase = new THREE.Mesh(this.tailGeometry, coatMat);
    const tailTip = oval(.053, .056, .053, bellyMat);
    tailTip.position.set(.085, .44, -.18);
    tailPivot.add(tailBase, tailTip);
    g.add(tailPivot);

    // 4 animated walking paws
    const legs: THREE.Mesh[] = [];
    const legOffsets: [number, number][] = [
      [-0.068, 0.196],
      [0.068, 0.196],
      [-0.072, -0.195],
      [0.072, -0.195],
    ];
    for (const [lx, lz] of legOffsets) {
      const leg = oval(.078, .36, lz < 0 ? .108 : .084, coatMat);
      leg.position.set(lx, .185, lz);
      leg.castShadow = true;
      const paw = oval(.084, .068, .119, bellyMat);
      paw.position.set(0, -.151, .023);
      paw.scale.divide(leg.scale);
      paw.position.divide(leg.scale);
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
      // Ground floor, between the sofa and the dining area. Tiles top out at 0.24 m.
      { name: 'Ласик', indoor: true, floorY: 0.26, coat: 0xe65a14, belly: 0xfffdfa, eye: 0x86cc61, speed: 0.85,
        waypoints: [[40.4, 113.8], [39, 114.8], [39, 111.3], [40.7, 112]] },
      { name: 'Лучик', indoor: true, floorY: 0.26, coat: 0x101014, belly: 0xffffff, eye: 0xffc33c, speed: 0.95,
        waypoints: [[43.5, 113.8], [43.3, 110.6], [44.3, 111.5], [44.2, 114.4]] },
      // Lindedam quays and eastern garden courts.
      { name: 'Ириска', coat: 0xf36a1c, belly: 0xffedd5, eye: 0x8bc34a, speed: 1.5, floorY: 0.19,
        waypoints: [[1215, -108], [1260, -108], [1260, -106], [1215, -106]] },
      { name: 'Уголёк', coat: 0x121216, belly: 0xffffff, eye: 0xffcc44, speed: 1.7, floorY: 0.19,
        waypoints: [[1300, -132], [1355, -132], [1355, -134], [1300, -134]] },
      { name: 'Огонёк', coat: 0xe95619, belly: 0xfff4e3, eye: 0x95cf57, speed: 1.8, floorY: 0.08,
        waypoints: [[910, -83], [950, -83], [910, -83], [870, -83]] },
      { name: 'Ночка', coat: 0x111114, belly: 0x262629, eye: 0xb5dc51, speed: 1.6, floorY: 0.08,
        waypoints: [[1090, -157], [1130, -157], [1090, -157], [1050, -157]] },
    ];

    defs.forEach((d, idx) => {
      const m = this.buildCatMesh(d.coat, d.belly, d.eye);
      const [sx, sz] = d.waypoints[0];
      const floorY = d.floorY ?? 0.04;
      m.g.position.set(sx, floorY, sz);
      this.root.add(m.g);
      this.cats.push({
        id: `cat-${idx}`,
        name: d.name,
        floorY,
        indoor: !!d.indoor,
        group: m.g,
        headGroup: m.headGroup,
        tailPivot: m.tailPivot,
        legs: m.legs,
        pos: m.g.position.clone(),
        heading: 0,
        waypoints: d.waypoints,
        wpIndex: 1 % d.waypoints.length,
        speed: d.speed,
        pauseTimer: (idx % 4) * 0.6,
        hopTimer: 0,
        followingPlayer: false,
        ridingInVehicle: false,
        phase: idx * 1.3,
      });
    });
  }

  getNearestCat(pos: THREE.Vector3, maxDist = 4.2, preferUnfollowed = true): StreetCat | null {
    let bestNew: StreetCat | null = null;
    let bestNewD = maxDist;
    let bestAny: StreetCat | null = null;
    let bestAnyD = maxDist;
    for (const c of this.cats) {
      const d = Math.hypot(c.pos.x - pos.x, c.pos.z - pos.z);
      if (d < maxDist && Math.abs(c.pos.y - pos.y) < 3.0) {
        if (!c.followingPlayer && d < bestNewD) {
          bestNewD = d;
          bestNew = c;
        }
        if (d < bestAnyD) {
          bestAnyD = d;
          bestAny = c;
        }
      }
    }
    return preferUnfollowed && bestNew ? bestNew : bestAny;
  }

  getFollowingCats(): StreetCat[] {
    return this.cats.filter((c) => c.followingPlayer);
  }

  getFollowingCat(): StreetCat | null {
    return this.cats.find((c) => c.followingPlayer) ?? null;
  }

  petCat(catId: string): { cat: StreetCat; newlyFollowing: boolean; totalFollowing: number } | null {
    const cat = this.cats.find((c) => c.id === catId);
    if (!cat) return null;
    const newlyFollowing = !cat.followingPlayer;
    // Petting another cat ADDS it to your companion squad so 2+ cats happily walk & ride together!
    cat.followingPlayer = true;
    cat.hopTimer = 0.65;
    cat.pauseTimer = 0;
    return { cat, newlyFollowing, totalFollowing: this.getFollowingCats().length };
  }

  /**
   * Restores previously bonded companion cats from a saved profile and places them beside the player.
   */
  restoreFollowingCats(catIds: string[], playerPos: Vec3Tuple, playerHeading: number): StreetCat[] {
    const idSet = new Set(catIds);
    const restored: StreetCat[] = [];
    for (const cat of this.cats) {
      if (idSet.has(cat.id)) {
        cat.followingPlayer = true;
        cat.pauseTimer = 0;
        cat.hopTimer = 0;
        restored.push(cat);
      }
    }
    if (restored.length > 0) {
      this.teleportFollowingCatNear(playerPos, playerHeading);
    }
    return restored;
  }

  /**
   * Tells a specific cat to stop following the player (and safely hops it off the car if riding).
   */
  unfollowCat(catId: string, dropPos?: Vec3Tuple): StreetCat | null {
    const cat = this.cats.find((c) => c.id === catId);
    if (!cat || !cat.followingPlayer) return null;
    if (cat.ridingInVehicle) {
      const worldPos = new THREE.Vector3();
      cat.group.getWorldPosition(worldPos);
      this.root.add(cat.group);
      cat.ridingInVehicle = false;
      cat.pos.set(
        dropPos ? dropPos.x : worldPos.x + 1.8,
        Math.max(0.04, dropPos ? dropPos.y : 0.04),
        dropPos ? dropPos.z : worldPos.z,
      );
      cat.group.position.copy(cat.pos);
    }
    if (cat.indoor) {
      const [x, z] = cat.waypoints[0];
      cat.pos.set(x, cat.floorY, z);
      cat.group.position.copy(cat.pos);
      cat.wpIndex = 1;
    }
    cat.followingPlayer = false;
    cat.pauseTimer = 1.6;
    cat.hopTimer = 0.25;
    return cat;
  }

  /**
   * Tells all currently following cats to stop following the player.
   */
  unfollowAllCats(dropPos?: Vec3Tuple): number {
    const list = this.getFollowingCats();
    list.forEach((c, idx) => {
      const offsetDrop = dropPos
        ? { x: dropPos.x + (idx % 2 === 0 ? -1.4 : 1.4), y: dropPos.y, z: dropPos.z + Math.floor(idx / 2) * 1.1 }
        : undefined;
      this.unfollowCat(c.id, offsetDrop);
    });
    return list.length;
  }

  private getVehicleSlotOffset(idx: number, total: number): [number, number] {
    if (total <= 1) return [0, 0];
    if (total === 2) return [idx === 0 ? -0.34 : 0.34, 0];
    const row = Math.floor(idx / 2);
    const isLastOdd = total % 2 === 1 && idx === total - 1;
    const x = isLastOdd ? 0 : idx % 2 === 0 ? -0.34 : 0.34;
    const z = 0.24 - row * 0.58;
    return [x, z];
  }

  /**
   * Seats ALL following companion cats side-by-side on the active vehicle's roof/passenger mount
   * so none of them leave or get left behind when you get in a car!
   */
  attachFollowingCatToVehicle(anchor: THREE.Object3D): StreetCat[] {
    const following = this.getFollowingCats();
    following.forEach((cat, idx) => {
      const [sx, sz] = this.getVehicleSlotOffset(idx, following.length);
      anchor.add(cat.group);
      cat.group.position.set(sx, 0, sz);
      cat.group.rotation.set(0, 0, 0);
      cat.ridingInVehicle = true;
      cat.hopTimer = 0.42;
      cat.pauseTimer = 0;
    });
    return following;
  }

  /**
   * Hops all riding companion cats safely back onto the ground spread out beside the player when exiting a vehicle.
   */
  detachFollowingCatFromVehicle(exitPos?: THREE.Vector3, heading = 0): StreetCat[] {
    const riding = this.cats.filter((c) => c.ridingInVehicle);
    const rightX = Math.cos(heading);
    const rightZ = -Math.sin(heading);
    const fwdX = Math.sin(heading);
    const fwdZ = Math.cos(heading);
    riding.forEach((cat, idx) => {
      const worldPos = new THREE.Vector3();
      cat.group.getWorldPosition(worldPos);
      this.root.add(cat.group);
      cat.ridingInVehicle = false;
      if (exitPos) {
        const lateral = riding.length === 1 ? 0 : (idx - (riding.length - 1) / 2) * 1.15;
        const back = Math.floor(idx / 3) * 0.9;
        cat.pos.set(
          exitPos.x + rightX * lateral - fwdX * back,
          Math.max(0.04, exitPos.y),
          exitPos.z + rightZ * lateral - fwdZ * back,
        );
      } else {
        cat.pos.set(worldPos.x, Math.max(0.04, worldPos.y), worldPos.z);
      }
      cat.heading = heading;
      cat.group.position.copy(cat.pos);
      cat.group.rotation.set(0, cat.heading, 0);
      cat.hopTimer = 0.38;
    });
    return riding;
  }

  /**
   * Keeps all companion cats neatly spread beside the player after teleports (e.g. "Домой" button or Map teleport).
   */
  teleportFollowingCatNear(pos: Vec3Tuple, heading: number) {
    const following = this.getFollowingCats().filter((c) => !c.ridingInVehicle);
    const rightX = Math.cos(heading);
    const rightZ = -Math.sin(heading);
    const fwdX = Math.sin(heading);
    const fwdZ = Math.cos(heading);
    following.forEach((cat, idx) => {
      const side = (idx % 2 === 0 ? 1 : -1) * (1.35 + Math.floor(idx / 2) * 0.85);
      const back = 1.1 + Math.floor(idx / 2) * 0.8;
      cat.pos.set(
        pos.x + rightX * side - fwdX * back,
        Math.max(0.04, pos.y),
        pos.z + rightZ * side - fwdZ * back,
      );
      cat.heading = heading;
      cat.group.position.copy(cat.pos);
      cat.group.rotation.set(0, cat.heading, 0);
    });
  }

  update(dt: number, timeSec: number, playerPos: Vec3Tuple, isInVehicle: boolean, playerHeading = 0) {
    const worldTmp = new THREE.Vector3();
    const ridingCats = this.cats.filter((c) => c.followingPlayer && c.ridingInVehicle);
    const walkingFollowers = this.cats.filter((c) => c.followingPlayer && !c.ridingInVehicle);
    const rightX = Math.cos(playerHeading);
    const rightZ = -Math.sin(playerHeading);
    const fwdX = Math.sin(playerHeading);
    const fwdZ = Math.cos(playerHeading);

    for (const c of this.cats) {
      // Avoid drawing and animating distant cats, especially during flight.
      c.group.visible = c.followingPlayer || c.pos.distanceToSquared(playerPos) < 160 * 160;
      if (!c.group.visible) continue;
      // Companion cats riding along together with the player on the car!
      if (c.followingPlayer && c.ridingInVehicle) {
        const rIdx = ridingCats.indexOf(c);
        const [sx, sz] = this.getVehicleSlotOffset(rIdx, ridingCats.length);
        let hopY = 0;
        if (c.hopTimer > 0) {
          c.hopTimer = Math.max(0, c.hopTimer - dt);
          hopY = Math.abs(Math.sin(c.hopTimer * Math.PI * 3)) * 0.28;
        }
        c.group.position.set(sx, hopY, sz);
        c.group.rotation.set(0, 0, 0);
        c.group.getWorldPosition(worldTmp);
        c.pos.copy(worldTmp);

        // Relaxed perched riding pose: tucked paws, happy wagging tail & curious head look!
        c.legs[0].rotation.x = 0.15;
        c.legs[1].rotation.x = 0.15;
        c.legs[2].rotation.x = -0.15;
        c.legs[3].rotation.x = -0.15;
        c.tailPivot.rotation.z = Math.sin(timeSec * 6.5 + c.phase) * 0.42;
        c.headGroup.rotation.y = Math.sin(timeSec * 2.1 + c.phase) * 0.3;
        continue;
      }

      let moving = false;
      let targetX = c.pos.x;
      let targetZ = c.pos.z;
      let targetY = c.floorY;

      if (c.followingPlayer) {
        const fIdx = walkingFollowers.indexOf(c);
        const total = walkingFollowers.length;
        // Spread multiple following cats into a cute side-by-side arc behind the player so they walk together!
        const spread = total <= 1 ? 0 : (fIdx - (total - 1) / 2) * 1.15;
        const backDist = (isInVehicle ? 3.2 : 1.95) + Math.floor(fIdx / 3) * 0.95;
        const slotX = playerPos.x + rightX * spread - fwdX * backDist;
        const slotZ = playerPos.z + rightZ * spread - fwdZ * backDist;
        const distSlot = Math.hypot(slotX - c.pos.x, slotZ - c.pos.z);
        const distPlayer = Math.hypot(playerPos.x - c.pos.x, playerPos.z - c.pos.z);

        if (distPlayer > 28) {
          // Catch up into formation beside the player instead of abandoning them!
          c.pos.set(slotX, Math.max(0.04, playerPos.y), slotZ);
          targetX = c.pos.x;
          targetZ = c.pos.z;
          targetY = Math.max(0.04, playerPos.y);
        } else if (distSlot > 0.75) {
          targetX = slotX;
          targetZ = slotZ;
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
