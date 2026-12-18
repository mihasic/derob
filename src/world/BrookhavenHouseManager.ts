import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { Vec3Tuple } from '../data/types';
import type { PhysicsWorld } from '../physics/PhysicsWorld';

export type BrookhavenHouseStyle = 'modern_villa' | 'cozy_family' | 'agency_bunker';
export type FurnitureId = 'sofa' | 'tv' | 'bed' | 'gaming' | 'arcade' | 'dining';

export interface BrookhavenHomeState {
  spawned: boolean;
  style: BrookhavenHouseStyle;
  wallColor: string;
  accentColor: string;
  doorLocked: boolean;
  lightsOn: boolean;
  onFire: boolean;
  furniture: FurnitureId[];
}

export interface InteractiveHouseDoor {
  id: string;
  label: string;
  isFront: boolean;
  worldPos: THREE.Vector3;
  hingeGroup: THREE.Group;
  colliderBody: RAPIER.RigidBody;
  closedPos: { x: number; y: number; z: number };
  isOpen: boolean;
  currentAngle: number;
  openAngle: number;
}

export const DEFAULT_BROOKHAVEN_HOME: BrookhavenHomeState = {
  spawned: true,
  style: 'modern_villa',
  wallColor: '#fff7ed',
  accentColor: '#0ea5e9',
  doorLocked: false,
  lightsOn: true,
  onFire: false,
  furniture: ['sofa', 'tv', 'bed', 'gaming', 'dining', 'arcade'],
};

export const BROOKHAVEN_HOME_PLOT_POS: Vec3Tuple = { x: 42, y: 0.5, z: 108 };

/**
 * Colorful 2-Floor Enterable Residence (24m x 18m x 9.8m):
 * - Floor 1 (y = 0..5.0m):
 *   1. Гостиная (Living Room, teal accent wall; 4K TV mounted cleanly on LEFT wall — zero doorways blocked!)
 *   2. Кухня и столовая (Kitchen & Dining, fresh mint accent wall)
 *   3. Игровая (Gaming Studio behind openable door, vibrant indigo walls)
 *   4. Ванная (Bathroom behind openable door, aqua-sky walls, bathtub, sink & mirror)
 *   5. Спальня (Bedroom 1 behind openable door, warm coral walls, Queen bed, wardrobe & Home Safe)
 *   + Smooth walkable wooden Staircase up to Floor 2!
 * - Floor 2 (y = 5.0..9.8m):
 *   6. Холл 2-го этажа + Балкон (Sunny gold lounge + openable glass Balcony Door + outdoor balcony!)
 *   7. Кинотеатр (Home Cinema behind openable door, rich purple walls, giant screen & 3 cinema seats)
 *   8. Мастер-люкс (Penthouse Suite behind openable door, sunset terracotta walls, canopy bed & desk)
 * - 7 Interactive Hinged Doors that smoothly swing open/closed with [E] & toggle Rapier3D colliders!
 */
export class BrookhavenHouseManager {
  public root = new THREE.Group();
  public safePos: Vec3Tuple = { x: 42 + 9.5, y: 0.5, z: 108 - 7.0 };
  public safeAvailable = true;
  public doors: InteractiveHouseDoor[] = [];

  private houseGroup = new THREE.Group();
  private wallBodies: RAPIER.RigidBody[] = [];
  private interiorLights: THREE.PointLight[] = [];
  private fireGroup = new THREE.Group();
  private fireFlames: THREE.Mesh[] = [];
  private currentKey = '';
  private doorLockedState = false;
  private doorOpenMemory: Record<string, boolean> = {
    front: false,
    bedroom: false,
    gaming: false,
    bathroom: false,
    balcony: false,
    cinema: false,
    suite: false,
  };

  constructor(scene: THREE.Scene, private physics: PhysicsWorld) {
    this.root.name = 'CustomTwoFloorHome';
    this.root.position.set(BROOKHAVEN_HOME_PLOT_POS.x, 0, BROOKHAVEN_HOME_PLOT_POS.z);
    this.root.add(this.houseGroup);
    this.root.add(this.fireGroup);
    this.buildFireEffect();
    scene.add(this.root);
  }

  private buildFireEffect() {
    const flameColors = [0xf97316, 0xfacc15, 0xef4444];
    for (let i = 0; i < 12; i++) {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(1.15 + (i % 3) * 0.4, 3.8 + (i % 4) * 0.7, 7),
        new THREE.MeshBasicMaterial({
          color: flameColors[i % flameColors.length],
          transparent: true,
          opacity: 0.86,
        }),
      );
      cone.position.set(-9 + (i % 6) * 3.6, 5.4 + (i % 2) * 4.5, -5.5 + Math.floor(i / 6) * 10);
      this.fireGroup.add(cone);
      this.fireFlames.push(cone);
    }
    const fireLight = new THREE.PointLight(0xf97316, 42, 36);
    fireLight.position.set(0, 9.5, 0);
    this.fireGroup.add(fireLight);
    this.fireGroup.visible = false;
  }

  sync(state: BrookhavenHomeState) {
    this.fireGroup.visible = state.spawned && state.onFire;
    this.doorLockedState = state.doorLocked;

    const key = JSON.stringify({
      sp: state.spawned,
      st: state.style,
      wc: state.wallColor,
      ac: state.accentColor,
      fu: state.furniture,
    });
    if (key !== this.currentKey) {
      this.currentKey = key;
      this.rebuildHouse(state);
    }

    for (const light of this.interiorLights) {
      light.intensity = state.lightsOn ? 18 : 1.5;
    }

    const front = this.doors.find((d) => d.isFront);
    if (front) {
      if (state.doorLocked && front.isOpen) {
        front.isOpen = false;
        this.doorOpenMemory.front = false;
      }
      this.syncDoorCollider(front, state.spawned);
    }
  }

  private syncDoorCollider(door: InteractiveHouseDoor, spawned = true) {
    if (!spawned || door.isOpen) {
      door.colliderBody.setTranslation({ x: door.closedPos.x, y: -60, z: door.closedPos.z }, true);
    } else {
      door.colliderBody.setTranslation(door.closedPos, true);
    }
  }

  getNearestDoor(pos: THREE.Vector3, maxDist = 4.0): InteractiveHouseDoor | null {
    let best: InteractiveHouseDoor | null = null;
    let bestD = maxDist;
    for (const d of this.doors) {
      // Check vertical floor match so Floor 1 player doesn't trigger Floor 2 doors!
      if (Math.abs(d.worldPos.y - (pos.y + 1.2)) > 2.4) continue;
      const dist = Math.hypot(d.worldPos.x - pos.x, d.worldPos.z - pos.z);
      if (dist < bestD) {
        bestD = dist;
        best = d;
      }
    }
    return best;
  }

  toggleDoor(doorId: string): { ok: boolean; isOpen: boolean; label: string; locked?: boolean } {
    const door = this.doors.find((d) => d.id === doorId);
    if (!door) return { ok: false, isOpen: false, label: '' };
    if (door.isFront && this.doorLockedState) {
      return { ok: false, isOpen: false, label: door.label, locked: true };
    }
    door.isOpen = !door.isOpen;
    this.doorOpenMemory[door.id] = door.isOpen;
    this.syncDoorCollider(door, true);
    return { ok: true, isOpen: door.isOpen, label: door.label };
  }

  private clearPhysicsBodies() {
    for (const b of this.wallBodies) {
      this.physics.world.removeRigidBody(b);
    }
    this.wallBodies = [];
    for (const d of this.doors) {
      this.physics.world.removeRigidBody(d.colliderBody);
    }
    this.doors = [];
  }

  private addSolidBox(
    lx: number,
    ly: number,
    lz: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    rotY = 0,
    rotX = 0,
  ) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(lx, ly, lz);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = rotY;
    mesh.rotation.x = rotX;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.houseGroup.add(mesh);

    const px = BROOKHAVEN_HOME_PLOT_POS.x + lx;
    const pz = BROOKHAVEN_HOME_PLOT_POS.z + lz;
    this.wallBodies.push(this.physics.addStaticBox(px, ly, pz, w / 2, h / 2, d / 2, rotY, rotX));
  }

  private addAccentPanel(
    lx: number,
    ly: number,
    lz: number,
    w: number,
    h: number,
    d: number,
    colorHex: number,
  ) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.7 }),
    );
    mesh.position.set(lx, ly, lz);
    mesh.receiveShadow = true;
    this.houseGroup.add(mesh);
  }

  private addInteractiveDoor(
    id: string,
    label: string,
    isFront: boolean,
    hingeX: number,
    baseY: number,
    hingeZ: number,
    doorWidth: number,
    doorHeight: number,
    storyHeight: number,
    doorColor: number,
    openAngle: number,
    glassWindow = false,
  ) {
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 });
    const leafMat =
      isFront || glassWindow
        ? new THREE.MeshPhysicalMaterial({
            color: doorColor,
            roughness: 0.25,
            metalness: 0.15,
            clearcoat: 0.7,
          })
        : new THREE.MeshStandardMaterial({ color: doorColor, roughness: 0.52 });
    const handleMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9, roughness: 0.2 });

    // Top lintel above doorway (solid collider too so camera & jumps stay clean!)
    const lintelH = Math.max(0.35, storyHeight - doorHeight);
    const lintelY = baseY + doorHeight + lintelH / 2;
    this.addSolidBox(hingeX + doorWidth / 2, lintelY, hingeZ, doorWidth + 0.4, lintelH, 0.42, frameMat);

    // Side posts
    for (const ox of [0, doorWidth]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, doorHeight, 0.42), frameMat);
      post.position.set(hingeX + ox, baseY + doorHeight / 2, hingeZ);
      this.houseGroup.add(post);
    }

    // Hinged door leaf group
    const hingeGroup = new THREE.Group();
    hingeGroup.position.set(hingeX, baseY + 0.06, hingeZ);

    const leaf = new THREE.Mesh(new THREE.BoxGeometry(doorWidth - 0.08, doorHeight - 0.08, 0.16), leafMat);
    leaf.position.set(doorWidth / 2, (doorHeight - 0.08) / 2, 0);
    leaf.castShadow = true;
    hingeGroup.add(leaf);

    if (isFront || glassWindow) {
      const glassPane = new THREE.Mesh(
        new THREE.BoxGeometry(doorWidth * 0.58, doorHeight * 0.46, 0.19),
        new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.55, roughness: 0.1 }),
      );
      glassPane.position.set(doorWidth / 2, doorHeight * 0.58, 0);
      hingeGroup.add(glassPane);
    }

    // Brass handles on both sides
    for (const hz of [-0.12, 0.12]) {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.08), handleMat);
      handle.position.set(doorWidth - 0.34, 1.32, hz);
      hingeGroup.add(handle);
    }

    this.houseGroup.add(hingeGroup);

    const isOpen = this.doorOpenMemory[id] ?? false;
    const initAngle = isOpen ? openAngle : 0;
    hingeGroup.rotation.y = initAngle;

    const worldCenterX = BROOKHAVEN_HOME_PLOT_POS.x + hingeX + doorWidth / 2;
    const worldCenterY = baseY + doorHeight / 2;
    const worldCenterZ = BROOKHAVEN_HOME_PLOT_POS.z + hingeZ;
    const closedPos = { x: worldCenterX, y: worldCenterY, z: worldCenterZ };
    const colliderBody = this.physics.addStaticBox(
      closedPos.x,
      isOpen ? -60 : closedPos.y,
      closedPos.z,
      doorWidth / 2,
      doorHeight / 2,
      0.24,
    );

    this.doors.push({
      id,
      label,
      isFront,
      worldPos: new THREE.Vector3(worldCenterX, baseY + 1.2, worldCenterZ),
      hingeGroup,
      colliderBody,
      closedPos,
      isOpen,
      currentAngle: initAngle,
      openAngle,
    });
  }

  private makeRoomSign(text: string, border = '#38bdf8'): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 112;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 512, 112);
    ctx.strokeStyle = border;
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 500, 100);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 42px "Exo 2", Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 56);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private rebuildHouse(state: BrookhavenHomeState) {
    this.houseGroup.clear();
    this.clearPhysicsBodies();
    this.interiorLights = [];

    if (!state.spawned) {
      const signPost = new THREE.Mesh(
        new THREE.BoxGeometry(0.4, 3.2, 0.4),
        new THREE.MeshStandardMaterial({ color: 0x334155 }),
      );
      signPost.position.y = 1.6;
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(4.6, 1.6, 0.25),
        new THREE.MeshStandardMaterial({ map: this.makeRoomSign('УЧАСТОК №1') }),
      );
      board.position.y = 3.2;
      this.houseGroup.add(signPost, board);
      return;
    }

    const wallMat = new THREE.MeshStandardMaterial({ color: state.wallColor, roughness: 0.55 });
    const accentMat = new THREE.MeshStandardMaterial({
      color: state.accentColor,
      emissive: state.style === 'modern_villa' || state.style === 'agency_bunker' ? state.accentColor : '#000000',
      emissiveIntensity: state.style === 'cozy_family' ? 0 : 0.45,
      roughness: 0.35,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.38,
      clearcoat: 1,
      roughness: 0.08,
    });
    const porcelainMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, metalness: 0.1 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.18 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.62 });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.6 });

    // Distinct vibrant painted wall materials for each room!
    const tealWallMat = new THREE.MeshStandardMaterial({ color: 0x14b8a6, roughness: 0.65 });
    const mintWallMat = new THREE.MeshStandardMaterial({ color: 0x34d399, roughness: 0.65 });
    const indigoWallMat = new THREE.MeshStandardMaterial({ color: 0x6366f1, roughness: 0.65 });
    const aquaWallMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.58 });
    const coralWallMat = new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.65 });
    const goldWallMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.65 });
    const purpleWallMat = new THREE.MeshStandardMaterial({ color: 0x7c3aed, roughness: 0.65 });
    const sunsetWallMat = new THREE.MeshStandardMaterial({ color: 0xfb923c, roughness: 0.65 });
    const slabMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });

    const w = 24;
    const d = 18;
    const f1Y = 0;
    const f1H = 4.8;
    const f2Y = 5.0;
    const f2H = 4.6;
    const totalH = f2Y + f2H; // 9.6m tall two-story home!

    // --- YARD, PORCH & FLOOR 1 ROOM FLOORING ---
    const yard = new THREE.Mesh(
      new THREE.PlaneGeometry(w + 10, d + 12),
      new THREE.MeshStandardMaterial({ color: 0x4d7c4f, roughness: 0.9 }),
    );
    yard.rotation.x = -Math.PI / 2;
    yard.position.set(0, 0.03, 1);
    this.houseGroup.add(yard);

    const porch = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 0.16, 4.4),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 }),
    );
    porch.position.set(0, 0.08, d / 2 + 2.2);
    this.houseGroup.add(porch);

    // Floor 1 distinct room floors
    const addFloorTile = (lx: number, ly: number, lz: number, fw: number, fd: number, hex: number) => {
      const fl = new THREE.Mesh(
        new THREE.BoxGeometry(fw, 0.24, fd),
        new THREE.MeshStandardMaterial({ color: hex, roughness: 0.62 }),
      );
      fl.position.set(lx, ly, lz);
      fl.receiveShadow = true;
      this.houseGroup.add(fl);
    };

    addFloorTile(-6, 0.12, 4.5, 12, 9, 0xd6bfa3);     // Living Room oak
    addFloorTile(6, 0.12, 4.5, 12, 9, 0xf1f5f9);      // Kitchen light stone
    addFloorTile(6.5, 0.12, -4.5, 11, 9, 0xfecdd3);   // Bedroom 1 warm rose carpet
    addFloorTile(-1.75, 0.12, -4.5, 5.5, 9, 0xbae6fd);// Bathroom aqua ceramic
    addFloorTile(-8.25, 0.12, -4.5, 7.5, 9, 0x1e1b4b);// Gaming Room dark studio

    // --- OUTER SOLID WALLS (2 FULL STORIES!) ---
    this.addSolidBox(0, totalH / 2, -d / 2, w, totalH, 0.5, wallMat);        // Back
    this.addSolidBox(-w / 2, totalH / 2, 0, 0.5, totalH, d, wallMat);        // Left
    this.addSolidBox(w / 2, totalH / 2, 0, 0.5, totalH, d, wallMat);         // Right

    // Colorful Exterior Facade Bands & Trim!
    const trimBand = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.45, d + 0.6), accentMat);
    trimBand.position.set(0, f2Y - 0.1, 0);
    this.houseGroup.add(trimBand);

    // Front wall — Floor 1 flanking 3.6m Front Entrance Door (x: -1.8..+1.8)
    this.addSolidBox(-6.9, f1H / 2, d / 2, 10.2, f1H, 0.45, tealWallMat);
    this.addSolidBox(6.9, f1H / 2, d / 2, 10.2, f1H, 0.45, mintWallMat);
    // Decorative front panoramic windows on Floor 1
    this.addAccentPanel(-6.9, 2.6, d / 2 + 0.24, 5.4, 2.4, 0.06, 0xbae6fd);
    this.addAccentPanel(6.9, 2.6, d / 2 + 0.24, 5.4, 2.4, 0.06, 0xbae6fd);

    // Front wall — Floor 2 flanking 3.2m Balcony Glass Door (x: -1.6..+1.6)
    this.addSolidBox(-6.8, f2Y + f2H / 2, d / 2, 10.4, f2H, 0.45, goldWallMat);
    this.addSolidBox(6.8, f2Y + f2H / 2, d / 2, 10.4, f2H, 0.45, sunsetWallMat);
    this.addAccentPanel(-6.8, f2Y + 2.3, d / 2 + 0.24, 5.6, 2.4, 0.06, 0xbae6fd);
    this.addAccentPanel(6.8, f2Y + 2.3, d / 2 + 0.24, 5.6, 2.4, 0.06, 0xbae6fd);

    // Exterior house sign above entrance
    const homeSign = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 1.1, 0.25),
      new THREE.MeshStandardMaterial({ map: this.makeRoomSign('МОЙ ДОМ · 2 ЭТАЖА', '#f59e0b') }),
    );
    homeSign.position.set(0, f2Y - 0.15, d / 2 + 0.4);
    this.houseGroup.add(homeSign);

    // --- COLORFUL INTERIOR ACCENT LININGS ON OUTER WALLS ---
    // Floor 1: Living Room (Left wall: vibrant teal), Kitchen (Right wall: fresh mint),
    // Gaming Room (Back-Left: indigo), Bathroom (Back-Center: aqua), Bedroom 1 (Back-Right: coral)
    this.addAccentPanel(-11.72, f1H / 2, 4.5, 0.08, f1H - 0.3, 8.8, 0x0d9488);
    this.addAccentPanel(11.72, f1H / 2, 4.5, 0.08, f1H - 0.3, 8.8, 0x10b981);
    this.addAccentPanel(-8.25, f1H / 2, -8.72, 7.2, f1H - 0.3, 0.08, 0x4f46e5);
    this.addAccentPanel(-11.72, f1H / 2, -4.5, 0.08, f1H - 0.3, 8.6, 0x6366f1);
    this.addAccentPanel(-1.75, f1H / 2, -8.72, 5.2, f1H - 0.3, 0.08, 0x0ea5e9);
    this.addAccentPanel(6.5, f1H / 2, -8.72, 10.6, f1H - 0.3, 0.08, 0xf43f5e);
    this.addAccentPanel(11.72, f1H / 2, -4.5, 0.08, f1H - 0.3, 8.6, 0xfb7185);

    // Floor 2: Upper Hall (sunny gold), Home Cinema (rich violet), Master Suite (warm sunset orange)
    this.addAccentPanel(-11.72, f2Y + f2H / 2, 4.5, 0.08, f2H - 0.3, 8.8, 0xf59e0b);
    this.addAccentPanel(-6.0, f2Y + f2H / 2, -8.72, 11.6, f2H - 0.3, 0.08, 0x6d28d9);
    this.addAccentPanel(-11.72, f2Y + f2H / 2, -4.5, 0.08, f2H - 0.3, 8.6, 0x7c3aed);
    this.addAccentPanel(6.0, f2Y + f2H / 2, -8.72, 11.6, f2H - 0.3, 0.08, 0xea580c);
    this.addAccentPanel(11.72, f2Y + f2H / 2, -4.5, 0.08, f2H - 0.3, 8.6, 0xfb923c);

    // --- FLOOR 1 FRONT DOOR & 3 INTERIOR ROOM DOORS ---
    this.addInteractiveDoor('front', 'Входная дверь', true, -1.8, f1Y, d / 2, 3.6, 3.8, f1H, 0x0f172a, -1.85, true);

    // Floor 1 partition walls (y: 0..f1H)
    this.addSolidBox(-4.5, f1H / 2, -4.5, 0.38, f1H, 9.0, indigoWallMat);
    this.addSolidBox(1.0, f1H / 2, -4.5, 0.38, f1H, 9.0, aquaWallMat);

    // Gaming Room front wall (z = 0, doorway x: -8.6..-6.2) — 100% CLEAR (TV moved to left wall!)
    this.addSolidBox(-10.3, f1H / 2, 0, 3.4, f1H, 0.38, indigoWallMat);
    this.addSolidBox(-5.35, f1H / 2, 0, 1.7, f1H, 0.38, indigoWallMat);
    this.addInteractiveDoor('gaming', 'Дверь в игровую', false, -8.6, f1Y, 0, 2.4, 3.5, f1H, 0x4f46e5, -1.75);

    // Bathroom front wall (z = 0, doorway x: -2.8..-0.6)
    this.addSolidBox(-3.65, f1H / 2, 0, 1.7, f1H, 0.38, aquaWallMat);
    this.addSolidBox(0.2, f1H / 2, 0, 1.6, f1H, 0.38, aquaWallMat);
    this.addInteractiveDoor('bathroom', 'Дверь в ванную', false, -2.8, f1Y, 0, 2.2, 3.5, f1H, 0x0ea5e9, -1.75);

    // Bedroom 1 front wall (z = 0, doorway x: +3.2..+5.8)
    this.addSolidBox(2.1, f1H / 2, 0, 2.2, f1H, 0.38, coralWallMat);
    this.addSolidBox(8.9, f1H / 2, 0, 6.2, f1H, 0.38, coralWallMat);
    this.addInteractiveDoor('bedroom', 'Дверь в спальню', false, 3.2, f1Y, 0, 2.6, 3.5, f1H, 0xe11d48, -1.75);

    // Floor 1 crisp room plaques above each doorway
    const f1Signs: [string, number, string][] = [
      ['ИГРОВАЯ', -7.4, '#818cf8'],
      ['ВАННАЯ', -1.7, '#38bdf8'],
      ['СПАЛЬНЯ', 4.5, '#fb7185'],
    ];
    for (const [label, rx, border] of f1Signs) {
      const plaque = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.58, 0.12),
        new THREE.MeshStandardMaterial({ map: this.makeRoomSign(label, border) }),
      );
      plaque.position.set(rx, 4.15, 0.28);
      this.houseGroup.add(plaque);
    }

    // --- FLOOR 2 SOLID WALKABLE SLAB (with right-side stairwell cutout x: 9.0..12.0, z: 0.4..9.0!) ---
    // Main slab covering x: -12..+9.0 (width 21), z: -9..+9 (depth 18)
    this.addSolidBox(-1.5, f2Y - 0.18, 0, 21.0, 0.36, 18.0, slabMat);
    // Back-right landing behind stairwell covering x: +9.0..+12.0 (width 3), z: -9..+0.4 (depth 9.4)
    this.addSolidBox(10.5, f2Y - 0.18, -4.3, 3.0, 0.36, 9.4, slabMat);

    // Floor 2 decorative colorful room carpets/flooring
    addFloorTile(-1.5, f2Y + 0.02, 4.5, 20.6, 8.6, 0xfef9c3); // Upper Hall warm cream-gold
    addFloorTile(-6.0, f2Y + 0.02, -4.5, 11.6, 8.6, 0x3b0764); // Home Cinema plush dark violet
    addFloorTile(6.0, f2Y + 0.02, -4.5, 11.6, 8.6, 0xffedd5);  // Master Suite warm sand

    // --- GRAND WALKABLE STAIRCASE FROM FLOOR 1 TO FLOOR 2 (x: +9.2..+11.7, z: +7.6 -> +0.4) ---
    const stairStartZ = 7.6;
    const stairEndZ = 0.4;
    const stairRise = f2Y - 0.22; // 4.78m
    const stairRun = stairStartZ - stairEndZ; // 7.2m
    const stairLen = Math.hypot(stairRise, stairRun);
    const stairSlope = Math.atan2(stairRise, stairRun); // ~0.586 rad (33.5 deg, super smooth walk!)

    // Smooth solid ramp collider underneath visible wooden steps for silk-smooth walking up & down!
    const rampCenterY = 0.22 + stairRise / 2 - 0.18;
    const rampCenterZ = (stairStartZ + stairEndZ) / 2;
    this.wallBodies.push(
      this.physics.addStaticBox(
        BROOKHAVEN_HOME_PLOT_POS.x + 10.45,
        rampCenterY,
        BROOKHAVEN_HOME_PLOT_POS.z + rampCenterZ,
        1.25,
        0.18,
        stairLen / 2,
        0,
        stairSlope,
        1.0,
      ),
    );

    // Visual wooden stair treads + turquoise riser accents
    const stepCount = 16;
    for (let i = 0; i < stepCount; i++) {
      const frac = (i + 0.5) / stepCount;
      const sy = 0.22 + frac * stairRise;
      const sz = stairStartZ - frac * stairRun;
      const tread = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.14, 0.52), woodMat);
      tread.position.set(10.45, sy, sz);
      tread.castShadow = true;
      tread.receiveShadow = true;
      this.houseGroup.add(tread);
    }

    // Staircase side stringer + handrail
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, stairLen), chromeMat);
    rail.position.set(9.18, 0.22 + stairRise / 2 + 0.95, rampCenterZ);
    rail.rotation.x = stairSlope;
    this.houseGroup.add(rail);

    // Stairwell glass safety barrier on Floor 2 (prevents walking off the edge!)
    this.addSolidBox(9.05, f2Y + 0.65, 4.7, 0.14, 1.3, 8.6, glassMat);

    // Staircase sign on Floor 1
    const stairSign = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 0.55, 0.12),
      new THREE.MeshStandardMaterial({ map: this.makeRoomSign('2 ЭТАЖ ↑', '#fbbf24') }),
    );
    stairSign.position.set(10.45, 3.8, 7.9);
    this.houseGroup.add(stairSign);

    // --- FLOOR 2 OUTDOOR BALCONY (x: -9..+9, z: +9..+12.8) ---
    this.addSolidBox(0, f2Y - 0.18, d / 2 + 1.9, 18.0, 0.36, 3.8, slabMat);
    // Glass balcony railings
    this.addSolidBox(0, f2Y + 0.65, d / 2 + 3.7, 18.0, 1.3, 0.16, glassMat);
    this.addSolidBox(-8.92, f2Y + 0.65, d / 2 + 1.9, 0.16, 1.3, 3.6, glassMat);
    this.addSolidBox(8.92, f2Y + 0.65, d / 2 + 1.9, 0.16, 1.3, 3.6, glassMat);
    // Balcony lounge chairs & colorful planter
    for (const bx of [-5.2, 5.2]) {
      const chair = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 0.75, 1.8),
        new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.7 }),
      );
      chair.position.set(bx, f2Y + 0.38, d / 2 + 2.0);
      this.houseGroup.add(chair);
    }

    // --- FLOOR 2 ROOMS & 3 OPENABLE DOORS ---
    this.addInteractiveDoor('balcony', 'Дверь на балкон', false, -1.6, f2Y, d / 2, 3.2, 3.5, f2H, 0x0284c7, -1.75, true);

    // Divider wall between Home Cinema (x: -12..0) and Master Suite (x: 0..+12)
    this.addSolidBox(0, f2Y + f2H / 2, -4.5, 0.38, f2H, 9.0, purpleWallMat);

    // Home Cinema front wall (z = 0, doorway x: -7.2..-4.8)
    this.addSolidBox(-9.6, f2Y + f2H / 2, 0, 4.8, f2H, 0.38, purpleWallMat);
    this.addSolidBox(-2.4, f2Y + f2H / 2, 0, 4.8, f2H, 0.38, purpleWallMat);
    this.addInteractiveDoor('cinema', 'Дверь в кинотеатр', false, -7.2, f2Y, 0, 2.4, 3.4, f2H, 0x7c3aed, -1.75);

    // Master Suite front wall (z = 0, doorway x: +3.0..+5.4)
    this.addSolidBox(1.5, f2Y + f2H / 2, 0, 3.0, f2H, 0.38, sunsetWallMat);
    this.addSolidBox(8.7, f2Y + f2H / 2, 0, 6.6, f2H, 0.38, sunsetWallMat);
    this.addInteractiveDoor('suite', 'Дверь в люкс', false, 3.0, f2Y, 0, 2.4, 3.4, f2H, 0xea580c, -1.75);

    // Floor 2 room plaques
    const f2Signs: [string, number, string][] = [
      ['КИНОТЕАТР', -6.0, '#c084fc'],
      ['ЛЮКС', 4.2, '#fb923c'],
    ];
    for (const [label, rx, border] of f2Signs) {
      const plaque = new THREE.Mesh(
        new THREE.BoxGeometry(2.8, 0.58, 0.12),
        new THREE.MeshStandardMaterial({ map: this.makeRoomSign(label, border) }),
      );
      plaque.position.set(rx, f2Y + 4.0, 0.28);
      this.houseGroup.add(plaque);
    }

    // --- SOLID ROOF (with Rapier3D collider so indoor camera stays cleanly inside Floor 2!) ---
    this.addSolidBox(0, totalH + 0.35, 0, w + 1.4, 0.7, d + 1.4, wallMat);
    if (state.style === 'cozy_family') {
      const pitched = new THREE.Mesh(new THREE.ConeGeometry(17.2, 4.6, 4), accentMat);
      pitched.position.y = totalH + 2.9;
      pitched.rotation.y = Math.PI / 4;
      pitched.castShadow = true;
      this.houseGroup.add(pitched);
    } else {
      const neonTrim = new THREE.Mesh(new THREE.BoxGeometry(w + 1.6, 0.32, d + 1.6), accentMat);
      neonTrim.position.y = totalH + 0.05;
      this.houseGroup.add(neonTrim);
    }

    // --- WARM CEILING LIGHTS ON BOTH FLOORS ---
    const lightPositions: [number, number, number][] = [
      [-6, f1H - 0.5, 4.5],    // F1 Living
      [5.5, f1H - 0.5, 4.5],   // F1 Kitchen
      [6.5, f1H - 0.5, -4.5],  // F1 Bedroom
      [-8.2, f1H - 0.5, -4.5], // F1 Gaming
      [-1.7, f1H - 0.5, -4.5], // F1 Bathroom
      [-2.0, totalH - 0.5, 4.5], // F2 Upper Hall
      [-6.0, totalH - 0.5, -4.5],// F2 Cinema
      [6.0, totalH - 0.5, -4.5], // F2 Master Suite
    ];
    for (const [lx, ly, lz] of lightPositions) {
      const lamp = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.42, 0.12, 12),
        new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 0.9 }),
      );
      lamp.position.set(lx, ly + 0.35, lz);
      this.houseGroup.add(lamp);

      const pt = new THREE.PointLight(0xfff7ed, state.lightsOn ? 18 : 1.5, 22, 1.5);
      pt.position.set(lx, ly - 0.2, lz);
      this.houseGroup.add(pt);
      this.interiorLights.push(pt);
    }

    // --- FLOOR 1 BATHROOM FIXTURES (Ванная: x -4.5..+1, z -9..0) ---
    const tub = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.85, 4.0), porcelainMat);
    tub.position.set(-2.9, 0.55, -6.4);
    const tubWater = new THREE.Mesh(
      new THREE.PlaneGeometry(1.8, 3.5),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.1, transparent: true, opacity: 0.7 }),
    );
    tubWater.rotation.x = -Math.PI / 2;
    tubWater.position.set(-2.9, 0.99, -6.4);
    const faucet = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.45, 0.35), chromeMat);
    faucet.position.set(-2.9, 1.15, -8.1);
    const vanity = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.1, 2.2), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
    vanity.position.set(0.05, 0.65, -5.2);
    const sink = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.36, 0.2, 14), porcelainMat);
    sink.position.set(0.05, 1.28, -5.2);
    const mirror = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 1.7, 1.8),
      new THREE.MeshStandardMaterial({ color: 0xe0f2fe, metalness: 0.95, roughness: 0.05 }),
    );
    mirror.position.set(0.74, 2.4, -5.2);
    this.houseGroup.add(tub, tubWater, faucet, vanity, sink, mirror);

    // --- HOME SAFE INSIDE BEDROOM 1 ---
    const safe = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 1.9, 1.3),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.25 }),
    );
    safe.position.set(9.5, 1.08, -7.0);
    const dial = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.14, 14),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9 }),
    );
    dial.rotation.x = Math.PI / 2;
    dial.position.set(9.5, 1.2, -6.3);
    this.houseGroup.add(safe, dial);

    // --- FLOOR 1 PLACEABLE FURNITURE (TV MOVED TO LEFT WALL — ZERO DOORWAYS BLOCKED!) ---
    const f = new Set(state.furniture);

    // 1. LIVING ROOM: L-Sofa facing LEFT toward the wall-mounted TV + Fireplace on front-left!
    if (f.has('sofa')) {
      const sofaMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.78 });
      const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.8, 4.6), sofaMat);
      sofaBase.position.set(-5.6, 0.6, 4.6);
      const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.3, 4.6), sofaMat);
      sofaBack.position.set(-5.0, 1.05, 4.6);
      const sofaSide = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.8, 1.5), sofaMat);
      sofaSide.position.set(-7.1, 0.6, 6.4);
      const rug = new THREE.Mesh(
        new THREE.PlaneGeometry(5.6, 5.2),
        new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.92 }),
      );
      rug.rotation.x = -Math.PI / 2;
      rug.position.set(-8.2, 0.26, 4.6);
      const coffeeTable = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.55, 2.5), woodMat);
      coffeeTable.position.set(-8.2, 0.45, 4.6);
      this.houseGroup.add(sofaBase, sofaBack, sofaSide, rug, coffeeTable);
    }

    // 2. LIVING ROOM: 4K TV mounted cleanly on the LEFT outer wall (x = -11.35, facing +X!)
    if (f.has('tv')) {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.82, 4.2), new THREE.MeshStandardMaterial({ color: 0x18181b }));
      stand.position.set(-11.15, 0.58, 4.6);
      const screen = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 2.1, 3.8),
        new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0284c7, emissiveIntensity: 0.78 }),
      );
      screen.position.set(-11.5, 2.25, 4.6);
      this.houseGroup.add(stand, screen);
    }

    // 3. KITCHEN & DINING (front-right, leaving x: 9.2..11.8 wide open for the staircase!)
    if (f.has('dining')) {
      const counterMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.45 });
      const counter = new THREE.Mesh(new THREE.BoxGeometry(5.0, 1.15, 1.4), counterMat);
      counter.position.set(5.4, 0.7, 7.9);
      const counterTop = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.12, 1.5), porcelainMat);
      counterTop.position.set(5.4, 1.32, 7.9);
      const fridge = new THREE.Mesh(new THREE.BoxGeometry(1.3, 3.1, 1.4), chromeMat);
      fridge.position.set(8.2, 1.7, 7.9);
      const table = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.18, 2.1), woodMat);
      table.position.set(5.2, 1.15, 4.2);
      const tableLeg = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.0, 1.2), darkWoodMat);
      tableLeg.position.set(5.2, 0.65, 4.2);
      this.houseGroup.add(counter, counterTop, fridge, table, tableLeg);

      const chairColors = [0xf59e0b, 0x06b6d4, 0xf43f5e, 0x10b981];
      [
        [4.2, 2.7],
        [6.2, 2.7],
        [4.2, 5.7],
        [6.2, 5.7],
      ].forEach(([cx, cz], idx) => {
        const seat = new THREE.Mesh(
          new THREE.BoxGeometry(0.85, 0.68, 0.85),
          new THREE.MeshStandardMaterial({ color: chairColors[idx], roughness: 0.6 }),
        );
        seat.position.set(cx, 0.52, cz);
        this.houseGroup.add(seat);
      });
    }

    // 4. FLOOR 1 BEDROOM
    if (f.has('bed')) {
      const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.55, 4.4), darkWoodMat);
      bedFrame.position.set(5.6, 0.45, -5.8);
      const mattress = new THREE.Mesh(
        new THREE.BoxGeometry(3.5, 0.45, 4.1),
        new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.78 }),
      );
      mattress.position.set(5.6, 0.88, -5.8);
      const headboard = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.8, 0.3), darkWoodMat);
      headboard.position.set(5.6, 1.15, -7.95);
      const pillowL = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.28, 0.75), porcelainMat);
      pillowL.position.set(4.7, 1.2, -7.3);
      const pillowR = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.28, 0.75), porcelainMat);
      pillowR.position.set(6.5, 1.2, -7.3);
      const wardrobe = new THREE.Mesh(new THREE.BoxGeometry(1.5, 3.2, 3.0), woodMat);
      wardrobe.position.set(10.8, 1.75, -3.2);
      const nightstand = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.9, 1.0), darkWoodMat);
      nightstand.position.set(3.0, 0.6, -7.5);
      const lampShade = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.34, 0.42, 10),
        new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.8 }),
      );
      lampShade.position.set(3.0, 1.38, -7.5);
      this.houseGroup.add(bedFrame, mattress, headboard, pillowL, pillowR, wardrobe, nightstand, lampShade);
    }

    // 5. FLOOR 1 GAMING ROOM
    if (f.has('gaming')) {
      const desk = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.0, 1.3), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
      desk.position.set(-8.4, 0.65, -7.6);
      const monL = new THREE.Mesh(
        new THREE.BoxGeometry(1.35, 0.85, 0.12),
        new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0x9333ea, emissiveIntensity: 0.95 }),
      );
      monL.position.set(-9.1, 1.65, -7.9);
      const monR = new THREE.Mesh(
        new THREE.BoxGeometry(1.35, 0.85, 0.12),
        new THREE.MeshStandardMaterial({ color: 0x06b6d4, emissive: 0x0891b2, emissiveIntensity: 0.95 }),
      );
      monR.position.set(-7.6, 1.65, -7.9);
      const pcTower = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.95, 0.85),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, emissive: 0xec4899, emissiveIntensity: 0.55 }),
      );
      pcTower.position.set(-6.9, 1.6, -7.6);
      const chair = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 1.5, 0.9),
        new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.5 }),
      );
      chair.position.set(-8.4, 0.9, -6.1);
      this.houseGroup.add(desk, monL, monR, pcTower, chair);
    }

    if (f.has('arcade')) {
      const cab = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 2.7, 1.3),
        new THREE.MeshStandardMaterial({ color: 0xec4899, emissive: 0xdb2777, emissiveIntensity: 0.55 }),
      );
      cab.position.set(-10.8, 1.5, -3.5);
      const scr = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.9, 0.95),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.9 }),
      );
      scr.position.set(-10.08, 1.85, -3.5);
      this.houseGroup.add(cab, scr);
    }

    // --- FLOOR 2 RICH INTERIORS ---
    // 6. FLOOR 2 UPPER LOUNGE (warm yellow-gold hall: colorful lounge sofa, bookshelf & potted plant)
    const upSofa = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.85, 1.5),
      new THREE.MeshStandardMaterial({ color: 0x14b8a6, roughness: 0.75 }),
    );
    upSofa.position.set(-6.8, f2Y + 0.48, 5.2);
    const upTable = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.52, 1.2), woodMat);
    upTable.position.set(-6.8, f2Y + 0.3, 3.3);
    const plantPot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.35, 0.8, 10),
      new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.7 }),
    );
    plantPot.position.set(-10.8, f2Y + 0.45, 7.6);
    const plantLeaves = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.75),
      new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.8 }),
    );
    plantLeaves.position.set(-10.8, f2Y + 1.35, 7.6);
    this.houseGroup.add(upSofa, upTable, plantPot, plantLeaves);

    // 7. FLOOR 2 HOME CINEMA (x: -12..0, z: -9..0)
    const cinemaScreen = new THREE.Mesh(
      new THREE.BoxGeometry(7.6, 3.1, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x6366f1, emissiveIntensity: 0.75 }),
    );
    cinemaScreen.position.set(-6.0, f2Y + 2.35, -8.5);
    this.houseGroup.add(cinemaScreen);
    for (const cx of [-8.4, -6.0, -3.6]) {
      const seat = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 1.15, 1.5),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.75 }),
      );
      seat.position.set(cx, f2Y + 0.62, -3.6);
      this.houseGroup.add(seat);
    }

    // 8. FLOOR 2 MASTER SUITE (x: 0..+12, z: -9..0)
    const kingBed = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.55, 4.6), darkWoodMat);
    kingBed.position.set(6.2, f2Y + 0.32, -5.8);
    const kingMattress = new THREE.Mesh(
      new THREE.BoxGeometry(3.9, 0.45, 4.3),
      new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.75 }),
    );
    kingMattress.position.set(6.2, f2Y + 0.75, -5.8);
    const suiteDesk = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.95, 1.1), woodMat);
    suiteDesk.position.set(10.0, f2Y + 0.52, -2.5);
    suiteDesk.rotation.y = Math.PI / 2;
    const artCanvas = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 1.8, 0.1),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.2 }),
    );
    artCanvas.position.set(6.2, f2Y + 2.5, -8.55);
    this.houseGroup.add(kingBed, kingMattress, suiteDesk, artCanvas);
  }

  collectSafe(): boolean {
    if (!this.safeAvailable) return false;
    this.safeAvailable = false;
    setTimeout(() => {
      this.safeAvailable = true;
    }, 45_000);
    return true;
  }

  update(timeSec: number, dt = 0.016) {
    for (const door of this.doors) {
      const target = door.isOpen ? door.openAngle : 0;
      if (Math.abs(door.currentAngle - target) > 0.004) {
        door.currentAngle += (target - door.currentAngle) * Math.min(1, dt * 8.5);
        door.hingeGroup.rotation.y = door.currentAngle;
      }
    }

    if (!this.fireGroup.visible) return;
    this.fireFlames.forEach((cone, idx) => {
      const s = 0.8 + Math.sin(timeSec * 12 + idx * 1.3) * 0.3;
      cone.scale.set(1, s, 1);
      cone.rotation.y = timeSec * 2 + idx;
    });
  }
}
