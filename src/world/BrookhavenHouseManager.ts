import { Masonry } from './Airfield';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { Vec3Tuple } from '../data/types';
import type { PhysicsWorld } from '../physics/PhysicsWorld';

export type BrookhavenHouseStyle =
  | 'modern_villa'
  | 'cozy_family'
  | 'canal_townhouse'
  | 'wooden_chalet'
  | 'pink_dreamhouse'
  | 'agency_bunker';
export type FurnitureId = 'sofa' | 'tv' | 'bed' | 'gaming' | 'arcade' | 'dining';

export interface BrookhavenHousePreset {
  id: BrookhavenHouseStyle;
  name: string;
  emoji: string;
  subtitle: string;
  wallColor: string;
  accentColor: string;
  roofColor: string;
  previewBg: string;
}

export const BROOKHAVEN_HOUSE_CATALOG: BrookhavenHousePreset[] = [
  {
    id: 'cozy_family',
    name: 'Уютный семейный дом',
    emoji: '🏡',
    subtitle: 'Тёплый фасад, черепичная крыша, дымоход и ставни',
    wallColor: '#fff7ed',
    accentColor: '#b45309',
    roofColor: '#9a3412',
    previewBg: 'from-amber-400/30 to-orange-600/30',
  },
  {
    id: 'modern_villa',
    name: 'Современная вилла',
    emoji: '🏛️',
    subtitle: 'Светлый камень, большие окна и тёмная крыша',
    wallColor: '#f8fafc',
    accentColor: '#0ea5e9',
    roofColor: '#3f4c5e',
    previewBg: 'from-sky-400/30 to-slate-600/30',
  },
  {
    id: 'canal_townhouse',
    name: 'Домик у канала',
    emoji: '🌷',
    subtitle: 'Голландский кирпич, ступенчатая крыша и тюльпаны',
    wallColor: '#b44c3c',
    accentColor: '#15803d',
    roofColor: '#7c2d12',
    previewBg: 'from-rose-500/30 to-amber-700/30',
  },
  {
    id: 'wooden_chalet',
    name: 'Деревянный коттедж',
    emoji: '🌲',
    subtitle: 'Тёплое дерево, брёвна, зелёная крыша и камин',
    wallColor: '#d4a373',
    accentColor: '#1e4d3b',
    roofColor: '#1e4d3b',
    previewBg: 'from-emerald-600/30 to-amber-700/30',
  },
  {
    id: 'pink_dreamhouse',
    name: 'Розовый домик',
    emoji: '🌸',
    subtitle: 'Нежно-розовый фасад, белые колонны и цветочки',
    wallColor: '#fce7f3',
    accentColor: '#ec4899',
    roofColor: '#7e5a8c',
    previewBg: 'from-pink-400/30 to-purple-500/30',
  },
  {
    id: 'agency_bunker',
    name: 'Секретный штаб',
    emoji: '🏢',
    subtitle: 'Тёмный стальной фасад и стильная плоская крыша',
    wallColor: '#334155',
    accentColor: '#38bdf8',
    roofColor: '#0f172a',
    previewBg: 'from-slate-600/40 to-cyan-600/30',
  },
];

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
export const BROOKHAVEN_HOME_PARKING_POS: Vec3Tuple = { x: 42 + 15.2, y: 0.5, z: 108 + 10.2 };
export const BROOKHAVEN_HOME_PARKING_HEADING = 0;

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
    frameColor = 0x334155,
    woodPanel = false,
  ) {
    const frameMat = new THREE.MeshStandardMaterial({ color: frameColor, roughness: 0.55 });
    const leafMat =
      isFront || glassWindow
        ? new THREE.MeshPhysicalMaterial({
            color: doorColor,
            roughness: 0.25,
            metalness: 0.15,
            clearcoat: 0.7,
          })
        : new THREE.MeshStandardMaterial({ color: doorColor, roughness: 0.58 });
    const handleMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.85, roughness: 0.25 });

    // Top lintel above doorway (solid collider too so camera & jumps stay clean!)
    const lintelH = Math.max(0.35, storyHeight - doorHeight);
    const lintelY = baseY + doorHeight + lintelH / 2;
    this.addSolidBox(hingeX + doorWidth / 2, lintelY, hingeZ, doorWidth + 0.4, lintelH, 0.42, frameMat);

    // Side posts + top casing trim
    for (const ox of [0, doorWidth]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, doorHeight, 0.44), frameMat);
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

    if (woodPanel) {
      const panelMat = new THREE.MeshStandardMaterial({ color: 0x855834, roughness: 0.65 });
      for (const py of [doorHeight * 0.28, doorHeight * 0.68]) {
        const inset = new THREE.Mesh(new THREE.BoxGeometry(doorWidth * 0.64, doorHeight * 0.28, 0.185), panelMat);
        inset.position.set(doorWidth / 2, py, 0);
        hingeGroup.add(inset);
      }
    }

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
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.08), handleMat);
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

  private makeCozyDoorPlaque(text: string): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 384;
    c.height = 96;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#faf5eb';
    ctx.fillRect(0, 0, 384, 96);
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, 372, 84);
    ctx.fillStyle = '#451a03';
    ctx.font = '700 36px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 192, 48);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private addFramedWindow(
    lx: number,
    ly: number,
    lz: number,
    w: number,
    h: number,
    rotY = 0,
    withCurtains = false,
    curtainHex = 0xe2d5c3,
  ) {
    const g = new THREE.Group();
    g.position.set(lx, ly, lz);
    g.rotation.y = rotY;

    const frameMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
    const paneMat = new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      emissive: 0xbae6fd,
      emissiveIntensity: 0.16,
      roughness: 0.1,
      metalness: 0.08,
      clearcoat: 0.9,
    });

    // Window pane
    const pane = new THREE.Mesh(new THREE.BoxGeometry(w - 0.18, h - 0.18, 0.08), paneMat);
    g.add(pane);

    // Outer white wood frame + windowsill
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 0.14, 0.18), frameMat);
    topBar.position.set(0, h / 2, 0);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.12, 0.26), frameMat);
    sill.position.set(0, -h / 2, 0);
    const leftBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, h, 0.18), frameMat);
    leftBar.position.set(-w / 2, 0, 0);
    const rightBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, h, 0.18), frameMat);
    rightBar.position.set(w / 2, 0, 0);
    // Classic residential cross muntins
    const midV = new THREE.Mesh(new THREE.BoxGeometry(0.08, h - 0.12, 0.12), frameMat);
    const midH = new THREE.Mesh(new THREE.BoxGeometry(w - 0.12, 0.08, 0.12), frameMat);
    midH.position.set(0, 0.08, 0);
    g.add(topBar, sill, leftBar, rightBar, midV, midH);

    // Soft interior curtains on the +Z side of local frame
    if (withCurtains) {
      const rodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.5 });
      const curMat = new THREE.MeshStandardMaterial({ color: curtainHex, roughness: 0.88 });
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, w + 0.85, 8), rodMat);
      rod.rotation.z = Math.PI / 2;
      rod.position.set(0, h / 2 + 0.22, 0.14);
      g.add(rod);
      for (const sx of [-1, 1]) {
        const drape = new THREE.Mesh(new THREE.BoxGeometry(0.56, h + 0.55, 0.12), curMat);
        drape.position.set(sx * (w / 2 + 0.14), -0.05, 0.12);
        g.add(drape);
      }
    }

    this.houseGroup.add(g);
  }

  private addFramedPainting(
    lx: number,
    ly: number,
    lz: number,
    w: number,
    h: number,
    rotY: number,
    skyHex: number,
    hillHex: number,
    accentHex: number,
  ) {
    const g = new THREE.Group();
    g.position.set(lx, ly, lz);
    g.rotation.y = rotY;
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.16, h + 0.16, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.58 }),
    );
    const sky = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, 0.095),
      new THREE.MeshStandardMaterial({ color: skyHex, roughness: 0.7 }),
    );
    const hill = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.96, h * 0.38, 0.105),
      new THREE.MeshStandardMaterial({ color: hillHex, roughness: 0.8 }),
    );
    hill.position.set(0, -h * 0.28, 0);
    const sun = new THREE.Mesh(
      new THREE.CylinderGeometry(Math.min(w, h) * 0.14, Math.min(w, h) * 0.14, 0.11, 12),
      new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.5 }),
    );
    sun.rotation.x = Math.PI / 2;
    sun.position.set(w * 0.22, h * 0.18, 0);
    g.add(frame, sky, hill, sun);
    this.houseGroup.add(g);
  }

  private addBookcase(lx: number, baseY: number, lz: number, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(lx, baseY, lz);
    g.rotation.y = rotY;
    const shelfMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.62 });
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.5, 0.1), shelfMat);
    back.position.set(0, 1.25, -0.26);
    g.add(back);
    for (const sx of [-1.05, 1.05]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.5, 0.58), shelfMat);
      side.position.set(sx, 1.25, 0);
      g.add(side);
    }
    const bookPalette = [0xdc2626, 0x54716c, 0x16a34a, 0xd97706, 0x7c3aed, 0x0d9488];
    for (let row = 0; row < 4; row++) {
      const sy = 0.2 + row * 0.72;
      const plank = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 0.56), shelfMat);
      plank.position.set(0, sy, 0);
      g.add(plank);
      if (row < 3) {
        for (let b = 0; b < 6; b++) {
          const bh = 0.36 + ((row + b) % 3) * 0.07;
          const book = new THREE.Mesh(
            new THREE.BoxGeometry(0.22, bh, 0.36),
            new THREE.MeshStandardMaterial({ color: bookPalette[(row * 5 + b) % bookPalette.length], roughness: 0.7 }),
          );
          book.position.set(-0.78 + b * 0.31, sy + 0.04 + bh / 2, 0.02);
          g.add(book);
        }
      }
    }
    this.houseGroup.add(g);
  }

  private addPottedPlant(lx: number, baseY: number, lz: number, scale = 1.0) {
    const g = new THREE.Group();
    g.position.set(lx, baseY, lz);
    g.scale.setScalar(scale);
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.26, 0.62, 10),
      new THREE.MeshStandardMaterial({ color: 0xc26d48, roughness: 0.72 }),
    );
    pot.position.y = 0.31;
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.07, 0.7, 6),
      new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.8 }),
    );
    stem.position.y = 0.82;
    const foliage1 = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.58),
      new THREE.MeshStandardMaterial({ color: 0x2f855a, roughness: 0.8 }),
    );
    foliage1.position.set(0, 1.25, 0);
    const foliage2 = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.4),
      new THREE.MeshStandardMaterial({ color: 0x38a169, roughness: 0.78 }),
    );
    foliage2.position.set(0.24, 1.5, 0.1);
    g.add(pot, stem, foliage1, foliage2);
    this.houseGroup.add(g);
  }

  private addCozyBed(
    lx: number,
    baseY: number,
    lz: number,
    bedW: number,
    bedL: number,
    duvetHex: number,
    pillowHex = 0xffffff,
  ) {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.6 });
    const sheetMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.82 });
    const duvetMat = new THREE.MeshStandardMaterial({ color: duvetHex, roughness: 0.84 });
    const pillowMat = new THREE.MeshStandardMaterial({ color: pillowHex, roughness: 0.85 });

    const frame = new THREE.Mesh(new THREE.BoxGeometry(bedW, 0.44, bedL), woodMat);
    frame.position.set(lx, baseY + 0.22, lz);
    const headboard = new THREE.Mesh(new THREE.BoxGeometry(bedW + 0.14, 1.55, 0.22), woodMat);
    headboard.position.set(lx, baseY + 0.82, lz - bedL / 2 + 0.08);
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(bedW - 0.16, 0.34, bedL - 0.18), sheetMat);
    mattress.position.set(lx, baseY + 0.56, lz);
    const duvet = new THREE.Mesh(new THREE.BoxGeometry(bedW - 0.08, 0.22, bedL * 0.68), duvetMat);
    duvet.position.set(lx, baseY + 0.66, lz + bedL * 0.13);
    this.houseGroup.add(frame, headboard, mattress, duvet);

    const pillowCount = bedW >= 3.2 ? 2 : 1;
    const pW = pillowCount === 2 ? bedW * 0.36 : bedW * 0.64;
    for (let i = 0; i < pillowCount; i++) {
      const px = pillowCount === 2 ? lx + (i === 0 ? -bedW * 0.22 : bedW * 0.22) : lx;
      const pillow = new THREE.Mesh(new THREE.BoxGeometry(pW, 0.22, 0.66), pillowMat);
      pillow.position.set(px, baseY + 0.82, lz - bedL / 2 + 0.62);
      this.houseGroup.add(pillow);
    }
  }

  private addBedsideTable(lx: number, baseY: number, lz: number) {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.6 });
    const knobMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.25 });
    const table = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.72, 0.78), woodMat);
    table.position.set(lx, baseY + 0.36, lz);
    const knob = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.08), knobMat);
    knob.position.set(lx, baseY + 0.46, lz + 0.41);
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.15, 0.22, 10),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 }),
    );
    base.position.set(lx, baseY + 0.83, lz);
    const shade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.26, 0.32, 12),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 0.65, roughness: 0.7 }),
    );
    shade.position.set(lx, baseY + 1.08, lz);
    this.houseGroup.add(table, knob, base, shade);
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

    // Distinct painted wall materials (Floor 1 vibrant rooms + Floor 2 warm normal residential home!)
    const indigoWallMat = new THREE.MeshStandardMaterial({ color: 0x747e97, roughness: 0.65 });
    const aquaWallMat = new THREE.MeshStandardMaterial({ color: 0x93bdbe, roughness: 0.58 });
    const coralWallMat = new THREE.MeshStandardMaterial({ color: 0xcba898, roughness: 0.65 });
    const f2HallWallMat = new THREE.MeshStandardMaterial({ color: 0xf5efe6, roughness: 0.72 });
    const baseboardMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
    const slabMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });

    const w = 24;
    const d = 18;
    const f1Y = 0;
    const f1H = 4.8;
    const f2Y = 5.0;
    const f2H = 4.6;
    const totalH = f2Y + f2H; // 9.6m tall two-story home!

    // --- YARD, PORCH, HOME DRIVEWAY PARKING & FLOOR 1 ROOM FLOORING ---
    const yard = new THREE.Mesh(
      new THREE.PlaneGeometry(w + 15, d + 12),
      new THREE.MeshStandardMaterial({ color: 0x4d7c4f, roughness: 0.9 }),
    );
    yard.rotation.x = -Math.PI / 2;
    yard.position.set(2.2, 0.03, 1);
    this.houseGroup.add(yard);

    // Dedicated Home Driveway Parking Pad right next to the house (for the player's chosen car!)
    const drivewayPad = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 0.08, 9.2),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 }),
    );
    drivewayPad.position.set(15.2, 0.04, 10.2);
    drivewayPad.receiveShadow = true;
    this.houseGroup.add(drivewayPad);
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
    for (const sx of [-2.2, 2.2]) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 7.6), stripeMat);
      line.position.set(15.2 + sx, 0.05, 10.2);
      this.houseGroup.add(line);
    }

    const porch = new THREE.Mesh(
      new THREE.BoxGeometry(7.6, 0.16, 4.4),
      new THREE.MeshStandardMaterial({
        color: state.style === 'wooden_chalet' ? 0x92400e : state.style === 'agency_bunker' ? 0x475569 : 0xe2e8f0,
        roughness: 0.7,
      }),
    );
    porch.position.set(0, 0.08, d / 2 + 2.2);
    this.houseGroup.add(porch);

    // Porch decorative columns for cozy / dreamhouse / chalet styles!
    if (state.style === 'cozy_family' || state.style === 'pink_dreamhouse' || state.style === 'wooden_chalet') {
      const colMat = new THREE.MeshStandardMaterial({
        color: state.style === 'wooden_chalet' ? 0x5c3a21 : 0xf8fafc,
        roughness: 0.55,
      });
      for (const px of [-3.4, 3.4]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.32, f1H, 0.32), colMat);
        col.position.set(px, f1H / 2, d / 2 + 3.5);
        col.castShadow = true;
        this.houseGroup.add(col);
      }
    }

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

    this.wallBodies.push(this.physics.addStaticBox(BROOKHAVEN_HOME_PLOT_POS.x, .12, BROOKHAVEN_HOME_PLOT_POS.z, 12, .12, 9));
    this.wallBodies.push(this.physics.addStaticBox(BROOKHAVEN_HOME_PLOT_POS.x - 17, .12, BROOKHAVEN_HOME_PLOT_POS.z + 4.5, 5, .12, 4.5));
    addFloorTile(-6, 0.12, 4.5, 12, 9, 0xd6bfa3);     // Living Room oak
    addFloorTile(6, 0.12, 4.5, 12, 9, 0xd6bfa3);      // Reading nook
    addFloorTile(6.5, 0.12, -4.5, 11, 9, 0xfecdd3);   // Bedroom 1 warm rose carpet
    addFloorTile(-1.75, 0.12, -4.5, 5.5, 9, 0xbae6fd);// Bathroom aqua ceramic
    addFloorTile(-8.25, 0.12, -4.5, 7.5, 9, 0x1e1b4b);// Gaming Room dark studio

    // --- OUTER SOLID WALLS (2 FULL STORIES!) ---
    this.addSolidBox(0, totalH / 2, -d / 2, w, totalH, 0.5, wallMat);        // Back
    this.addSolidBox(-12, totalH / 2, -4.5, .5, totalH, 9, wallMat);
    this.addSolidBox(-12, f2Y + f2H / 2, 4.5, .5, f2H, 9, wallMat);
    this.addSolidBox(w / 2, totalH / 2, 0, 0.5, totalH, d, wallMat);         // Right

    // Exterior cornice band between Floor 1 and Floor 2 (clean residential trim)
    const corniceMat = new THREE.MeshStandardMaterial({
      color: state.style === 'wooden_chalet' ? 0x5c3a21 : state.style === 'agency_bunker' ? 0x1e293b : 0xf1f5f9,
      roughness: 0.5,
    });
    // Perimeter only. A full-width solid cornice would close the stairwell.
    for (const side of [-1,1]) {
      const facade = new THREE.Mesh(new THREE.BoxGeometry(w+.6,.36,.38),corniceMat);
      facade.position.set(0,f2Y-.1,side*d/2);
      const edge = new THREE.Mesh(new THREE.BoxGeometry(.38,.36,d),corniceMat);
      edge.position.set(side*w/2,f2Y-.1,0);
      this.houseGroup.add(facade,edge);
    }

    // Wooden Chalet corner timber beams!
    if (state.style === 'wooden_chalet') {
      const beamMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.72 });
      for (const cx of [-w / 2 - 0.12, w / 2 + 0.12]) {
        for (const cz of [-d / 2 - 0.12, d / 2 + 0.12]) {
          const beam = new THREE.Mesh(new THREE.BoxGeometry(0.45, totalH, 0.45), beamMat);
          beam.position.set(cx, totalH / 2, cz);
          this.houseGroup.add(beam);
        }
      }
    }

    // Front wall — Floor 1 flanking 3.6m Front Entrance Door (x: -1.8..+1.8)
    // Uses chosen house wallMat so picking ANY house transforms the entire exterior coherently!
    this.addSolidBox(-6.9, f1H / 2, d / 2, 10.2, f1H, 0.45, wallMat);
    this.addSolidBox(6.9, f1H / 2, d / 2, 10.2, f1H, 0.45, wallMat);
    // Framed residential front windows on Floor 1
    this.addFramedWindow(-6.9, 2.55, d / 2 + 0.24, 4.6, 2.1, 0, false);
    this.addFramedWindow(6.9, 2.55, d / 2 + 0.24, 4.6, 2.1, 0, false);

    // Optional charming window shutters & flower boxes on Cozy / Canal / Pink Dreamhouse!
    if (state.style === 'cozy_family' || state.style === 'canal_townhouse' || state.style === 'pink_dreamhouse') {
      const shutterColor =
        state.style === 'canal_townhouse' ? 0x14532d : state.style === 'pink_dreamhouse' ? 0xf9a8d4 : 0x78350f;
      const shutterMat = new THREE.MeshStandardMaterial({ color: shutterColor, roughness: 0.6 });
      const flowerColors =
        state.style === 'pink_dreamhouse' ? [0xf472b6, 0xfbcfe8, 0xfef08a] : [0xef4444, 0xfacc15, 0xec4899];
      for (const [wx, wy] of [
        [-6.9, 2.55],
        [6.9, 2.55],
        [-6.8, f2Y + 2.35],
        [6.8, f2Y + 2.35],
      ]) {
        for (const sx of [-2.55, 2.55]) {
          const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.1, 0.08), shutterMat);
          shutter.position.set(wx + sx, wy, d / 2 + 0.28);
          this.houseGroup.add(shutter);
        }
        const box = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.34, 0.36), woodMat);
        box.position.set(wx, wy - 1.24, d / 2 + 0.4);
        this.houseGroup.add(box);
        for (let fi = -2; fi <= 2; fi++) {
          const bloom = new THREE.Mesh(
            new THREE.DodecahedronGeometry(0.18),
            new THREE.MeshStandardMaterial({ color: flowerColors[(fi + 4) % flowerColors.length], roughness: 0.7 }),
          );
          bloom.position.set(wx + fi * 0.58, wy - 0.98, d / 2 + 0.42);
          this.houseGroup.add(bloom);
        }
      }
    }

    // Front wall — Floor 2 flanking 3.2m Balcony Glass Door (x: -1.6..+1.6) — cohesive normal house facade!
    this.addSolidBox(-6.8, f2Y + f2H / 2, d / 2, 10.4, f2H, 0.45, wallMat);
    this.addSolidBox(6.8, f2Y + f2H / 2, d / 2, 10.4, f2H, 0.45, wallMat);
    // Framed multi-pane windows on Floor 2 front wall (exterior + interior with curtains!)
    this.addFramedWindow(-6.8, f2Y + 2.35, d / 2 + 0.24, 4.2, 2.1, 0, false);
    this.addFramedWindow(6.8, f2Y + 2.35, d / 2 + 0.24, 4.2, 2.1, 0, false);
    this.addFramedWindow(-6.8, f2Y + 2.35, d / 2 - 0.24, 4.2, 2.1, Math.PI, true, 0xd6c7b2);
    this.addFramedWindow(6.8, f2Y + 2.35, d / 2 - 0.24, 4.2, 2.1, Math.PI, true, 0xd6c7b2);

    // Framed residential side windows on Floor 2 (both outside and inside the bedrooms!)
    this.addFramedWindow(-w / 2 - 0.25, f2Y + 2.35, -4.5, 3.6, 2.0, -Math.PI / 2, false);
    this.addFramedWindow(-w / 2 + 0.28, f2Y + 2.35, -4.5, 3.6, 2.0, Math.PI / 2, true, 0xbfd7ea);
    this.addFramedWindow(w / 2 + 0.25, f2Y + 2.35, -4.5, 3.6, 2.0, Math.PI / 2, false);
    this.addFramedWindow(w / 2 - 0.28, f2Y + 2.35, -4.5, 3.6, 2.0, -Math.PI / 2, true, 0xd8d0c3);

    // Exterior house sign above entrance showing chosen house name!
    const presetInfo = BROOKHAVEN_HOUSE_CATALOG.find((p) => p.id === state.style);
    const homeSign = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 1.0, 0.22),
      new THREE.MeshStandardMaterial({ map: this.makeCozyDoorPlaque(presetInfo?.name ?? 'Мой дом') }),
    );
    homeSign.position.set(0, f2Y - 0.12, d / 2 + 0.4);
    this.houseGroup.add(homeSign);

    // --- INTERIOR WALL LININGS ON OUTER WALLS ---
    // Ground floor plaster and timber-lined openings.
    this.addAccentPanel(-6.9, f1H / 2, d / 2 - 0.24, 10.0, f1H - 0.2, 0.06, 0xe3d6c3);
    this.addAccentPanel(6.9, f1H / 2, d / 2 - 0.24, 10.0, f1H - 0.2, 0.06, 0xe3d6c3);
    this.addFramedWindow(-6.9, 2.55, 8.68, 4.6, 2.1, Math.PI, true);
    this.addAccentPanel(11.72, f1H / 2, 4.5, 0.08, f1H - 0.3, 8.8, 0xa2b4a0);
    this.addAccentPanel(-8.25, f1H / 2, -8.72, 7.2, f1H - 0.3, 0.08, 0x47576b);
    this.addAccentPanel(-11.72, f1H / 2, -4.5, 0.08, f1H - 0.3, 8.6, 0x747e97);
    this.addAccentPanel(-1.75, f1H / 2, -8.72, 5.2, f1H - 0.3, 0.08, 0x0ea5e9);
    this.addAccentPanel(6.5, f1H / 2, -8.72, 10.6, f1H - 0.3, 0.08, 0xb87e68);
    this.addAccentPanel(11.72, f1H / 2, -4.5, 0.08, f1H - 0.3, 8.6, 0xcba898);

    // Floor 2: Calm, cozy normal house plaster walls (warm ivory hallway, soft sky-cream kids room, warm linen & sage master bedroom)
    this.addAccentPanel(-11.72, f2Y + f2H / 2, 4.5, 0.08, f2H - 0.1, 8.8, 0xf5efe6);
    this.addAccentPanel(11.72, f2Y + f2H / 2, 4.5, 0.08, f2H - 0.1, 8.8, 0xf5efe6);
    this.addAccentPanel(-6.0, f2Y + f2H / 2, -8.72, 11.6, f2H - 0.1, 0.08, 0xe8f1f8);
    this.addAccentPanel(-11.72, f2Y + f2H / 2, -4.5, 0.08, f2H - 0.1, 8.6, 0xe8f1f8);
    this.addAccentPanel(6.0, f2Y + f2H / 2, -8.72, 11.6, f2H - 0.1, 0.08, 0xdde7dc);
    this.addAccentPanel(11.72, f2Y + f2H / 2, -4.5, 0.08, f2H - 0.1, 8.6, 0xf3ebe1);

    // --- FLOOR 1 FRONT DOOR & 3 INTERIOR ROOM DOORS ---
    const frontDoorColor =
      state.style === 'canal_townhouse'
        ? 0x14532d
        : state.style === 'cozy_family' || state.style === 'wooden_chalet'
          ? 0x78350f
          : state.style === 'pink_dreamhouse'
            ? 0xdb2777
            : 0x0f172a;
    this.addInteractiveDoor('front', 'Входная дверь', true, -1.8, f1Y, d / 2, 3.6, 3.8, f1H, frontDoorColor, -1.85, true);

    // Floor 1 partition walls (y: 0..f1H)
    this.addSolidBox(-4.5, f1H / 2, -4.5, 0.38, f1H, 9.0, indigoWallMat);
    this.addSolidBox(1.0, f1H / 2, -4.5, 0.38, f1H, 9.0, aquaWallMat);

    // Gaming Room front wall (z = 0, doorway x: -8.6..-6.2) — 100% CLEAR (TV moved to left wall!)
    this.addSolidBox(-10.3, f1H / 2, 0, 3.4, f1H, 0.38, indigoWallMat);
    this.addSolidBox(-5.35, f1H / 2, 0, 1.7, f1H, 0.38, indigoWallMat);
    this.addInteractiveDoor('gaming', 'Дверь в игровую', false, -8.6, f1Y, 0, 2.4, 3.5, f1H, 0x976d4f, -1.75, false, 0xe9dcc9, true);

    // Bathroom front wall (z = 0, doorway x: -2.8..-0.6)
    this.addSolidBox(-3.65, f1H / 2, 0, 1.7, f1H, 0.38, aquaWallMat);
    this.addSolidBox(0.2, f1H / 2, 0, 1.6, f1H, 0.38, aquaWallMat);
    this.addInteractiveDoor('bathroom', 'Дверь в ванную', false, -2.8, f1Y, 0, 2.2, 3.5, f1H, 0x976d4f, -1.75, false, 0xe9dcc9, true);

    // Bedroom 1 front wall (z = 0, doorway x: +3.2..+5.8)
    this.addSolidBox(2.1, f1H / 2, 0, 2.2, f1H, 0.38, coralWallMat);
    this.addSolidBox(8.9, f1H / 2, 0, 6.2, f1H, 0.38, coralWallMat);
    this.addInteractiveDoor('bedroom', 'Дверь в спальню', false, 3.2, f1Y, 0, 2.6, 3.5, f1H, 0x976d4f, -1.75, false, 0xe9dcc9, true);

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

    // L-shaped stairwell. The upper flight opens onto the lounge, clear of the suite door.
    const slab = (x: number, z: number, width: number, depth: number) => {
      this.addSolidBox(x, f2Y - 0.18, z, width, 0.36, depth, slabMat);
      addFloorTile(x, f2Y + 0.02, z, width, depth, 0xd4b28c);
    };
    slab(0, -4, 24, 10);
    slab(-3.25, 5, 17.5, 8);
    slab(7.25, 6.25, 3.5, 5.5);
    slab(10.5, 8, 3, 2);
    this.addSolidBox(10.375, 2.25, 2.25, 2.75, 0.3, 2.5, woodMat);

    const flight = (x: number, z: number, y: number, run: number, rise: number, yaw: number, count: number) => {
      const group = new THREE.Group();
      group.position.set(x, y, z);
      group.rotation.y = yaw;
      this.houseGroup.add(group);
      const slope = Math.atan2(rise, run);
      const length = Math.hypot(run, rise);
      this.wallBodies.push(
        this.physics.addStaticBox(
          BROOKHAVEN_HOME_PLOT_POS.x + x - (Math.sin(yaw) * run) / 2,
          y + rise / 2 - 0.12 / Math.cos(slope),
          BROOKHAVEN_HOME_PLOT_POS.z + z - (Math.cos(yaw) * run) / 2,
          1.24,
          0.12,
          length / 2 + 0.06,
          yaw,
          slope,
        ),
      );
      const tread = new THREE.BoxGeometry(2.48, 0.06, run / count + 0.04);
      const riser = new THREE.BoxGeometry(2.44, rise / count, 0.04);
      const spindle = new THREE.BoxGeometry(0.055, 0.95, 0.055);
      for (let i = 0; i < count; i++) {
        const height = (rise * (i + 1)) / count;
        const top = new THREE.Mesh(tread, woodMat);
        top.position.set(0, height - 0.03, (-run * (i + 0.5)) / count);
        const face = new THREE.Mesh(riser, baseboardMat);
        face.position.set(0, height - rise / count / 2, (-run * i) / count);
        const post = new THREE.Mesh(spindle, baseboardMat);
        post.position.set(-1.19, height + 0.44, top.position.z);
        group.add(top, face, post);
      }
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, length), woodMat);
      rail.position.set(-1.19, rise / 2 + 1, -run / 2);
      rail.rotation.x = slope;
      group.add(rail);
    };
    flight(10.25, 7, 0.14, 3.5, 2.26, 0, 13);
    flight(9, 2.25, 2.4, 3.5, 2.6, Math.PI / 2, 15);
    const guard = (x: number, z: number, width: number, depth: number) => {
      this.addSolidBox(x, f2Y + 0.55, z, width, 1.1, depth, glassMat);
      this.addSolidBox(x, f2Y + 1.12, z, width, 0.09, depth, woodMat);
    };
    guard(8.7, 1, 6.4, 0.12);
    guard(7.25, 3.55, 3.5, 0.12);
    guard(9, 5.25, 0.12, 3.5);
    guard(10.4, 7, 2.8, 0.12);

    // --- FLOOR 2 OUTDOOR BALCONY (x: -9..+9, z: +9..+12.8) ---
    this.addSolidBox(0, f2Y - 0.18, d / 2 + 1.9, 18.0, 0.36, 3.8, slabMat);
    addFloorTile(0, f2Y + 0.02, d / 2 + 1.9, 17.6, 3.5, 0xb88b5a); // Warm timber balcony deck
    // Glass + wooden handrail balcony railings
    this.addSolidBox(0, f2Y + 0.6, d / 2 + 3.7, 18.0, 1.2, 0.14, glassMat);
    this.addSolidBox(-8.92, f2Y + 0.6, d / 2 + 1.9, 0.14, 1.2, 3.6, glassMat);
    this.addSolidBox(8.92, f2Y + 0.6, d / 2 + 1.9, 0.14, 1.2, 3.6, glassMat);
    const balcTopFront = new THREE.Mesh(new THREE.BoxGeometry(18.1, 0.1, 0.22), woodMat);
    balcTopFront.position.set(0, f2Y + 1.22, d / 2 + 3.7);
    const balcTopL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 3.7), woodMat);
    balcTopL.position.set(-8.92, f2Y + 1.22, d / 2 + 1.9);
    const balcTopR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 3.7), woodMat);
    balcTopR.position.set(8.92, f2Y + 1.22, d / 2 + 1.9);
    this.houseGroup.add(balcTopFront, balcTopL, balcTopR);
    // Cozy patio chairs, bistro table & flower planters on balcony
    for (const bx of [-5.2, 5.2]) {
      const chairBase = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.55, 1.15), woodMat);
      chairBase.position.set(bx, f2Y + 0.32, d / 2 + 2.0);
      const cushion = new THREE.Mesh(
        new THREE.BoxGeometry(1.0, 0.18, 1.0),
        new THREE.MeshStandardMaterial({ color: 0xf5efe6, roughness: 0.85 }),
      );
      cushion.position.set(bx, f2Y + 0.66, d / 2 + 2.0);
      const chairBack = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.72, 0.18), woodMat);
      chairBack.position.set(bx, f2Y + 0.88, d / 2 + 1.48);
      this.houseGroup.add(chairBase, cushion, chairBack);
    }
    const bistroTop = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.08, 16), woodMat);
    bistroTop.position.set(3.4, f2Y + 0.78, d / 2 + 2.1);
    const bistroLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.72, 10), darkWoodMat);
    bistroLeg.position.set(3.4, f2Y + 0.4, d / 2 + 2.1);
    this.houseGroup.add(bistroTop, bistroLeg);
    this.addPottedPlant(-7.8, f2Y + 0.05, d / 2 + 2.9, 0.85);
    this.addPottedPlant(7.8, f2Y + 0.05, d / 2 + 2.9, 0.85);

    // --- FLOOR 2 ROOMS & 3 NORMAL RESIDENTIAL WOODEN/GLASS DOORS ---
    this.addInteractiveDoor('balcony', 'Дверь на балкон', false, -1.6, f2Y, d / 2, 3.2, 3.4, f2H, 0xf8fafc, -1.75, true, 0xf1f5f9);

    // Divider wall between Kids/Guest Bedroom (x: -12..0) and Master Bedroom (x: 0..+12)
    this.addSolidBox(0, f2Y + f2H / 2, -4.5, 0.38, f2H, 9.0, f2HallWallMat);

    // Floor 2 hallway partition wall (warm ivory with crisp white door frames & natural wooden panel doors!)
    this.addSolidBox(-9.6, f2Y + f2H / 2, 0, 4.8, f2H, 0.38, f2HallWallMat);
    this.addSolidBox(-2.4, f2Y + f2H / 2, 0, 4.8, f2H, 0.38, f2HallWallMat);
    this.addInteractiveDoor('cinema', 'Дверь в детскую', false, -7.2, f2Y, 0, 2.4, 3.3, f2H, 0xb07d52, -1.75, false, 0xf8fafc, true);

    this.addSolidBox(1.5, f2Y + f2H / 2, 0, 3.0, f2H, 0.38, f2HallWallMat);
    this.addSolidBox(8.7, f2Y + f2H / 2, 0, 6.6, f2H, 0.38, f2HallWallMat);
    this.addInteractiveDoor('suite', 'Дверь в спальню', false, 3.0, f2Y, 0, 2.4, 3.3, f2H, 0xb07d52, -1.75, false, 0xf8fafc, true);

    // Inner room side wall linings on z = -0.22 so each bedroom has its own cozy color inside
    this.addAccentPanel(-9.6, f2Y + f2H / 2, -0.22, 4.7, f2H - 0.1, 0.05, 0xe8f1f8);
    this.addAccentPanel(-2.4, f2Y + f2H / 2, -0.22, 4.7, f2H - 0.1, 0.05, 0xe8f1f8);
    this.addAccentPanel(1.5, f2Y + f2H / 2, -0.22, 2.9, f2H - 0.1, 0.05, 0xf3ebe1);
    this.addAccentPanel(8.7, f2Y + f2H / 2, -0.22, 6.5, f2H - 0.1, 0.05, 0xf3ebe1);

    // Crisp white baseboards (плинтусы) along Floor 2 hallway walls for authentic normal-home finish!
    const baseboards: [number, number, number, number][] = [
      [-9.6, 0.22, 4.6, 0.08],
      [-0.9, 0.22, 7.6, 0.08],
      [8.7, 0.22, 6.4, 0.08],
      [-11.68, 4.5, 0.08, 8.7],
      [-6.8, 8.74, 10.2, 0.08],
      [5.3, 8.74, 7.4, 0.08],
    ];
    for (const [bx, bz, bw, bd] of baseboards) {
      const bb = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.2, bd), baseboardMat);
      bb.position.set(bx, f2Y + 0.22, bz);
      this.houseGroup.add(bb);
    }

    // Subtle, tasteful wooden residential door plaques on Floor 2
    const f2Signs: [string, number][] = [
      ['Детская', -6.0],
      ['Спальня', 4.2],
    ];
    for (const [label, rx] of f2Signs) {
      const plaque = new THREE.Mesh(
        new THREE.BoxGeometry(1.55, 0.36, 0.08),
        new THREE.MeshStandardMaterial({ map: this.makeCozyDoorPlaque(label) }),
      );
      plaque.position.set(rx, f2Y + 3.85, 0.25);
      this.houseGroup.add(plaque);
    }

    // --- CLEAN WHITE INTERIOR CEILING + SOLID RESIDENTIAL ROOF ---
    // Interior white drywall ceiling (guarantees zero exterior trim bleeding inside Floor 2!)
    const f2Ceiling = new THREE.Mesh(
      new THREE.BoxGeometry(w - 0.4, 0.1, d - 0.4),
      new THREE.MeshStandardMaterial({ color: 0xfafaf9, roughness: 0.78 }),
    );
    f2Ceiling.position.set(0, totalH - 0.05, 0);
    this.houseGroup.add(f2Ceiling);

    // Solid roof slab collider above Floor 2 ceiling
    const roofSlabMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.68 });
    this.addSolidBox(0, totalH + 0.35, 0, w + 1.4, 0.7, d + 1.4, roofSlabMat);

    // Exterior roof eaves trim (strictly on the OUTSIDE rim — never inside the ceiling!)
    const eavesMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
    const eavesFront = new THREE.Mesh(new THREE.BoxGeometry(w + 1.6, 0.26, 0.22), eavesMat);
    eavesFront.position.set(0, totalH + 0.14, d / 2 + 0.72);
    const eavesBack = new THREE.Mesh(new THREE.BoxGeometry(w + 1.6, 0.26, 0.22), eavesMat);
    eavesBack.position.set(0, totalH + 0.14, -d / 2 - 0.72);
    const eavesL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, d + 1.6), eavesMat);
    eavesL.position.set(-w / 2 - 0.72, totalH + 0.14, 0);
    const eavesR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, d + 1.6), eavesMat);
    eavesR.position.set(w / 2 + 0.72, totalH + 0.14, 0);
    this.houseGroup.add(eavesFront, eavesBack, eavesL, eavesR);

    if (state.style === 'agency_bunker') {
      const trimH = 0.22;
      const trimY = totalH + 0.65;
      const tF = new THREE.Mesh(new THREE.BoxGeometry(w + 1.5, trimH, 0.18), accentMat);
      tF.position.set(0, trimY, d / 2 + 0.74);
      const tB = new THREE.Mesh(new THREE.BoxGeometry(w + 1.5, trimH, 0.18), accentMat);
      tB.position.set(0, trimY, -d / 2 - 0.74);
      this.houseGroup.add(tF, tB);
    } else if (state.style === 'canal_townhouse') {
      // Iconic Dutch Stepped Gable roof (ступенчатый фронтон) + dark tile gable cap!
      const gableSteps: [number, number, number][] = [
        [22.0, 1.3, totalH + 1.3],
        [16.0, 1.3, totalH + 2.6],
        [10.0, 1.3, totalH + 3.9],
        [4.8, 1.3, totalH + 5.2],
      ];
      for (const [gw, gh, gy] of gableSteps) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(gw, gh, 0.65), wallMat);
        step.position.set(0, gy, d / 2);
        step.castShadow = true;
        const cap = new THREE.Mesh(new THREE.BoxGeometry(gw + 0.4, 0.2, 0.8), eavesMat);
        cap.position.set(0, gy + gh / 2 + 0.08, d / 2);
        this.houseGroup.add(step, cap);
      }
      const dutchRoof = new THREE.Mesh(
        new THREE.ConeGeometry(16.8, 4.4, 4),
        new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.8 }),
      );
      dutchRoof.position.set(0, totalH + 2.85, -0.4);
      dutchRoof.rotation.y = Math.PI / 4;
      dutchRoof.scale.set(1.02, 1, 0.78);
      this.houseGroup.add(dutchRoof);
    } else {
      // Distinct pitched residential house roof for Cozy Family / Modern Villa / Wooden Chalet / Pink Dreamhouse!
      const roofHex =
        state.style === 'cozy_family'
          ? 0x9a3412
          : state.style === 'wooden_chalet'
            ? 0x1e4d3b
            : state.style === 'pink_dreamhouse'
              ? 0x7e5a8c
              : 0x3f4c5e;
      const roofH = state.style === 'modern_villa' ? 3.4 : 4.8;
      const roofTileMat = new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.78 });
      const pitched = new THREE.Mesh(new THREE.ConeGeometry(17.4, roofH, 4), roofTileMat);
      pitched.position.y = totalH + 0.65 + roofH / 2;
      pitched.rotation.y = Math.PI / 4;
      pitched.scale.set(1.06, 1, 0.82);
      pitched.castShadow = true;
      this.houseGroup.add(pitched);

      const chimneyColor = state.style === 'wooden_chalet' ? 0x64748b : state.style === 'pink_dreamhouse' ? 0xf8fafc : 0x9a3412;
      const chimney = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 3.2, 1.5),
        new THREE.MeshStandardMaterial({ color: chimneyColor, roughness: 0.85 }),
      );
      chimney.position.set(-6.5, totalH + 2.8, -3.5);
      const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.22, 1.75), roofSlabMat);
      chimneyCap.position.set(-6.5, totalH + 4.45, -3.5);
      this.houseGroup.add(chimney, chimneyCap);
    }

    // --- WARM CEILING LIGHTS ON BOTH FLOORS ---
    const lightPositions: [number, number, number][] = [
      [-17, f1H - 0.5, 3.3],
      [-6, f1H - 0.5, 4.5],    // F1 Living
      [5.5, f1H - 0.5, 4.5],   // F1 Reading nook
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
      new THREE.MeshStandardMaterial({ color: 0x93bdbe, roughness: 0.1, transparent: true, opacity: 0.7 }),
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

    // Sectional facing the slatted TV divider.
    if (f.has('sofa')) {
      const sofaMat = new THREE.MeshStandardMaterial({ color: 0x54716c, roughness: 0.78 });
      const sofaBase = new THREE.Mesh(new RoundedBoxGeometry(1.6, 0.8, 4.6, 2, .15), sofaMat);
      sofaBase.position.set(-5.6, 0.6, 4.6);
      const sofaBack = new THREE.Mesh(new RoundedBoxGeometry(0.45, 1.3, 4.6, 2, .15), sofaMat);
      sofaBack.position.set(-5.0, 1.05, 4.6);
      const sofaSide = new THREE.Mesh(new RoundedBoxGeometry(2.8, 0.8, 1.5, 2, .15), sofaMat);
      sofaSide.position.set(-7.1, 0.6, 6.4);
      const rug = new THREE.Mesh(
        new THREE.PlaneGeometry(5.6, 5.2),
        new THREE.MeshStandardMaterial({ color: 0xb29a80, roughness: 0.92 }),
      );
      rug.rotation.x = -Math.PI / 2;
      rug.position.set(-8.2, 0.26, 4.6);
      const coffeeTable = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.55, 2.5), woodMat);
      coffeeTable.position.set(-8.2, 0.45, 4.6);
      for (const z of [3.15, 4.55, 5.95]) {
        const cushion = new THREE.Mesh(new RoundedBoxGeometry(.45, .8, 1.12, 2, .18),
          new THREE.MeshStandardMaterial({ color: z === 4.55 ? 0xb6714e : 0xe7d9c4 }));
        cushion.position.set(-5.36, 1.36, z);
        cushion.rotation.z = -.16;
        this.houseGroup.add(cushion);
      }
      this.houseGroup.add(sofaBase, sofaBack, sofaSide, rug, coffeeTable);
    }

    // Media console on the living-room side of the divider.
    if (f.has('tv')) {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.82, 4.2), new THREE.MeshStandardMaterial({ color: 0x18181b }));
      stand.position.set(-11.15, 0.65, 4.6);
      const screen = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 2.1, 3.8),
        new THREE.MeshStandardMaterial({ color: 0x192535, emissive: 0x142232, emissiveIntensity: 0.3 }),
      );
      screen.position.set(-11.5, 2.25, 4.6);
      this.houseGroup.add(stand, screen);
    }

    // A single-storey kitchen wing. Leave both sides of the TV divider open.
    const oak = 0xb18156, sage = 0x637b70, linen = 0xf2eee3, iron = 0x273238;
    const fittings = new Masonry();
    const box = fittings.box.bind(fittings);
    const solid = (x: number, z: number, width: number, height: number, depth: number) => {
      this.wallBodies.push(this.physics.addStaticBox(
        BROOKHAVEN_HOME_PLOT_POS.x + x, .24 + height / 2, BROOKHAVEN_HOME_PLOT_POS.z + z,
        width / 2, height / 2, depth / 2,
      ));
    };
    addFloorTile(-17, .12, 4.5, 10, 9, 0xd6bfa3);
    this.addSolidBox(-17, 2.4, 0, 10, 4.8, .45, wallMat);
    this.addSolidBox(-17, 2.4, 9, 10, 4.8, .45, wallMat);
    this.addSolidBox(-22, 2.4, 4.5, .45, 4.8, 9, wallMat);
    this.addSolidBox(-17.15, 4.97, 4.5, 10.7, .34, 9.9, slabMat);
    box(-17.2, 5.19, 4.5, 10.8, .13, 10, iron);
    this.addFramedWindow(-17, 2.55, 9.24, 5.2, 2.1);
    this.addFramedWindow(-17, 2.55, 8.74, 5.2, 2.1, Math.PI, true, 0xd6c7b2);
    this.addFramedWindow(-22.25, 2.55, 5.5, 4, 2, -Math.PI / 2);
    this.addFramedWindow(-21.73, 2.55, 5.5, 4, 2, Math.PI / 2, true);
    for (let i=0; i<17; i++) box(-12, 2.51, 2.72+i*.23, .19, 4.56, .15, oak);
    solid(-12, 4.56, .2, 4.56, 3.84);
    if (f.has('dining')) {
      // Cabinet run, stone worktop, inset oven and brass pulls.
      box(-18.5, .79, .93, 6.2, 1.1, 1.34, sage);
      box(-18.5, 1.39, .93, 6.32, .1, 1.46, linen);
      solid(-18.5, .93, 6.32, 1.2, 1.46);
      for (let i=0; i<6; i++) {
        const x = -21.08 + i*1.03;
        box(x, .85, 1.62, .99, .94, .06, i===1 ? iron : sage);
        box(x, 1.18, 1.69, .52, .035, .08, 0xd7b67e);
        box(x, 2.97, .61, .99, 1.33, .77, 0xe7ddc9);
        box(x, 2.52, 1.03, .44, .04, .08, iron);
      }
      box(-20.05, 1.46, .95, 1.12, .04, .86, iron);
      box(-20.05, .8, 1.66, .78, .5, .04, 0x47535b);
      box(-17.5, 1.46, .98, 1.35, .045, .79, 0x899da1);
      box(-17.5, 1.7, .51, .08, .55, .08, iron);
      box(-17.5, 1.95, .72, .08, .08, .47, iron);
      box(-14.55, 1.68, 1, 1.48, 2.88, 1.5, 0xb8c1c2);
      solid(-14.55, 1, 1.48, 2.88, 1.5);
      box(-14.55, 1.17, 1.76, 1.48, .04, .04, iron);
      box(-15.12, 2, 1.8, .06, 1.04, .09, iron);
      // Six chairs and a pendant above the dining table.
      box(-17.5, 1.15, 5.55, 4.1, .14, 1.72, oak);
      solid(-17.5, 5.55, 4.1, .98, 1.72);
      for (const side of [-1,1]) {
        box(-17.5+side*1.58, .66, 5.55, .16, .86, 1.35, iron);
        for (const x of [-18.8,-17.5,-16.2]) {
          const z = 5.55 + side*1.23;
          box(x,.74,z,.83,.16,.79,sage);
          box(x,1.1,z+side*.36,.83,.82,.1,sage);
          for (const a of [-.32,.32]) for(const b of [-.3,.3]) box(x+a,.46,z+b,.075,.45,.075,oak);
        }
        box(-17.5+side,3.98,5.55,.035,1.64,.035,iron);
      }
      box(-17.5,3.16,5.55,3,.18,.4,iron);
      box(-17.5,3.05,5.55,2.9,.05,.35,0xffe6ad);
      this.addPottedPlant(-20.96,.24,7.96,1.05);
    }
    // Reading nook beside the entrance. The full front aisle leads to the first tread.
    this.addBookcase(7.1, .24, .69);
    this.addPottedPlant(8.35,.24,1.1,.78);
    box(5.5,.265,4.35,5,.04,3.9,0xc0ad92);
    for (const side of [-1,1]) {
      const x = 5.5 + side*1.58;
      box(x,.59,4.3,1.35,.68,1.65,sage);
      box(x+side*.58,1.07,4.3,.28,1.15,1.65,sage);
      for(const z of [3.57,5.03]) box(x,1,z,1.35,.35,.2,sage);
      solid(x,4.3,1.35,.92,1.65);
    }
    box(5.5,.55,4.3,.55,.6,.55,iron);
    box(5.5,.9,4.3,1.1,.12,1.1,oak);
    box(5.5,.99,4.3,.48,.06,.65,linen);
    fittings.build(this.houseGroup);

    // 4. FLOOR 1 BEDROOM
    if (f.has('bed')) {
      const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.55, 4.4), darkWoodMat);
      bedFrame.position.set(5.6, 0.45, -5.8);
      const mattress = new THREE.Mesh(
        new THREE.BoxGeometry(3.5, 0.45, 4.1),
        new THREE.MeshStandardMaterial({ color: 0xb87e68, roughness: 0.78 }),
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
        new THREE.MeshStandardMaterial({ color: 0x93bdbe, emissive: 0x0ea5e9, emissiveIntensity: 0.9 }),
      );
      scr.position.set(-10.08, 1.85, -3.5);
      this.houseGroup.add(cab, scr);
    }

    // --- FLOOR 2 COZY NORMAL-HOME INTERIORS ---
    // 6. FLOOR 2 UPPER HALL & READING LOUNGE (warm ivory walls, oak floor, console table, sofa, bookcase, paintings & plants!)
    const hallRug = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 3.0),
      new THREE.MeshStandardMaterial({ color: 0xe7d8c5, roughness: 0.94 }),
    );
    hallRug.rotation.x = -Math.PI / 2;
    hallRug.position.set(-0.9, f2Y + 0.145, 3.2);
    this.houseGroup.add(hallRug);

    // Center hallway console table + warm lamp + framed landscape painting between the two bedroom doors!
    const consoleTop = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.12, 0.78), woodMat);
    consoleTop.position.set(-0.9, f2Y + 0.92, 0.65);
    for (const cx of [-2.05, 0.25]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.84, 0.68), darkWoodMat);
      leg.position.set(cx, f2Y + 0.48, 0.65);
      this.houseGroup.add(leg);
    }
    const vase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.18, 0.36, 10),
      new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.35 }),
    );
    vase.position.set(-1.55, f2Y + 1.15, 0.65);
    const hallLampBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.16, 0.26, 10),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }),
    );
    hallLampBase.position.set(-0.2, f2Y + 1.1, 0.65);
    const hallLampShade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.3, 0.36, 12),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 0.7 }),
    );
    hallLampShade.position.set(-0.2, f2Y + 1.38, 0.65);
    this.houseGroup.add(consoleTop, vase, hallLampBase, hallLampShade);
    this.addFramedPainting(-0.9, f2Y + 2.55, 0.24, 2.1, 1.3, 0, 0x93c5fd, 0x4ade80, 0xfef08a);
    this.addPottedPlant(-3.4, f2Y + 0.12, 0.72, 0.9);
    this.addPottedPlant(1.6, f2Y + 0.12, 0.72, 0.9);

    // Left-side cozy family seating area (fabric sofa + throw pillows + wooden coffee table + rug + bookcase)
    const loungeRug = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 4.2),
      new THREE.MeshStandardMaterial({ color: 0xd9cbb8, roughness: 0.92 }),
    );
    loungeRug.rotation.x = -Math.PI / 2;
    loungeRug.position.set(-7.6, f2Y + 0.145, 5.1);
    const sofaFabric = new THREE.MeshStandardMaterial({ color: 0x6b8e78, roughness: 0.85 });
    const upSofaBase = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.56, 1.35), sofaFabric);
    upSofaBase.position.set(-7.4, f2Y + 0.42, 6.2);
    const upSofaBack = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.88, 0.36), sofaFabric);
    upSofaBack.position.set(-7.4, f2Y + 0.86, 6.72);
    const upPillowL = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.48, 0.25), new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.88 }));
    upPillowL.position.set(-8.6, f2Y + 0.86, 6.32);
    const upPillowR = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.48, 0.25), new THREE.MeshStandardMaterial({ color: 0xfed7aa, roughness: 0.88 }));
    upPillowR.position.set(-6.2, f2Y + 0.86, 6.32);
    const upTable = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.46, 1.05), woodMat);
    upTable.position.set(-7.4, f2Y + 0.35, 4.4);
    this.houseGroup.add(loungeRug, upSofaBase, upSofaBack, upPillowL, upPillowR, upTable);
    this.addBookcase(-11.3, f2Y + 0.12, 4.6, Math.PI / 2);
    this.addPottedPlant(-10.8, f2Y + 0.12, 7.6, 1.05);

    // Right-side reading nook near the front window (armchair + small side table)
    const armChairMat = new THREE.MeshStandardMaterial({ color: 0xb08968, roughness: 0.84 });
    const armSeat = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.52, 1.3), armChairMat);
    armSeat.position.set(5.4, f2Y + 0.38, 6.5);
    const armBack = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.82, 0.28), armChairMat);
    armBack.position.set(5.4, f2Y + 0.82, 7.04);
    const sideTbl = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.62, 14), woodMat);
    sideTbl.position.set(6.8, f2Y + 0.42, 6.6);
    this.houseGroup.add(armSeat, armBack, sideTbl);

    // 7. FLOOR 2 KIDS / GUEST BEDROOM (Детская: x: -12..0, z: -9..0)
    const kidsRug = new THREE.Mesh(
      new THREE.PlaneGeometry(5.2, 4.2),
      new THREE.MeshStandardMaterial({ color: 0xcbe4f5, roughness: 0.92 }),
    );
    kidsRug.rotation.x = -Math.PI / 2;
    kidsRug.position.set(-6.0, f2Y + 0.145, -4.4);
    this.houseGroup.add(kidsRug);
    this.addCozyBed(-8.6, f2Y + 0.12, -6.2, 2.5, 4.0, 0x3b82f6, 0xffffff);
    this.addBedsideTable(-6.6, f2Y + 0.12, -7.6);
    // Study desk + chair + desk lamp + bookshelf + wardrobe
    const kidsDesk = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.88, 1.05), woodMat);
    kidsDesk.position.set(-2.6, f2Y + 0.56, -7.7);
    const kidsChair = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.92, 0.76), new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.65 }));
    kidsChair.position.set(-2.6, f2Y + 0.56, -6.4);
    const kidsWardrobe = new THREE.Mesh(new THREE.BoxGeometry(1.35, 3.0, 2.6), woodMat);
    kidsWardrobe.position.set(-1.1, f2Y + 1.62, -3.4);
    this.houseGroup.add(kidsDesk, kidsChair, kidsWardrobe);
    this.addBookcase(-4.6, f2Y + 0.12, -8.3, 0);
    this.addFramedPainting(-8.6, f2Y + 2.55, -8.62, 1.8, 1.2, 0, 0xbae6fd, 0x86efac, 0xfde047);
    this.addPottedPlant(-10.8, f2Y + 0.12, -1.5, 0.85);

    // 8. FLOOR 2 MASTER BEDROOM (Главная спальня: x: 0..+12, z: -9..0)
    const masterRug = new THREE.Mesh(
      new THREE.PlaneGeometry(6.4, 4.8),
      new THREE.MeshStandardMaterial({ color: 0xebe3d5, roughness: 0.94 }),
    );
    masterRug.rotation.x = -Math.PI / 2;
    masterRug.position.set(6.2, f2Y + 0.145, -5.2);
    this.houseGroup.add(masterRug);
    this.addCozyBed(6.2, f2Y + 0.12, -6.0, 3.8, 4.3, 0x5c7c6a, 0xfaf5eb);
    this.addBedsideTable(3.5, f2Y + 0.12, -7.5);
    this.addBedsideTable(8.9, f2Y + 0.12, -7.5);
    // Wooden wardrobe, vanity desk with mirror & framed art
    const masterWardrobe = new THREE.Mesh(new THREE.BoxGeometry(1.45, 3.1, 3.2), darkWoodMat);
    masterWardrobe.position.set(1.15, f2Y + 1.66, -4.6);
    const suiteDesk = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.88, 1.05), woodMat);
    suiteDesk.position.set(10.6, f2Y + 0.56, -2.6);
    suiteDesk.rotation.y = Math.PI / 2;
    const vanityMirror = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 1.35, 1.5),
      new THREE.MeshStandardMaterial({ color: 0xe0f2fe, metalness: 0.9, roughness: 0.08 }),
    );
    vanityMirror.position.set(11.62, f2Y + 1.95, -2.6);
    const vanityStool = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.58, 0.75), new THREE.MeshStandardMaterial({ color: 0xd6c7b2, roughness: 0.8 }));
    vanityStool.position.set(9.45, f2Y + 0.4, -2.6);
    this.houseGroup.add(masterWardrobe, suiteDesk, vanityMirror, vanityStool);
    this.addFramedPainting(6.2, f2Y + 2.55, -8.62, 2.4, 1.35, 0, 0xfde68a, 0x65a30d, 0xf97316);
    this.addPottedPlant(10.6, f2Y + 0.12, -7.6, 0.95);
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
