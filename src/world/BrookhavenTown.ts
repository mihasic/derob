import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { MapPoi, Vec3Tuple } from '../data/types';
import type { AssetManager } from '../engine/AssetManager';
import type { PhysicsWorld } from '../physics/PhysicsWorld';

export interface BrookhavenInteractiveSpot {
  id: string;
  kind:
    | 'bank_vault'
    | 'bank_loot'
    | 'hospital_bed'
    | 'hospital_secret'
    | 'police_cells'
    | 'fire_alarm'
    | 'cafe_coffee'
    | 'school_board'
    | 'fountain_secret'
    | 'bench_sit';
  label: string;
  pos: Vec3Tuple;
  radius: number;
}

export const BROOKHAVEN_POIS: MapPoi[] = [
  { id: 'poi-bh-bank', name: 'Городской банк и хранилище', category: 'landmark', pos: { x: -72, y: 0.5, z: 36 }, heading: Math.PI, color: '#22c55e' },
  { id: 'poi-bh-hospital', name: 'Больница', category: 'landmark', pos: { x: 72, y: 0.5, z: 36 }, heading: Math.PI, color: '#ef4444' },
  { id: 'poi-bh-police', name: 'Полицейский участок', category: 'job', pos: { x: -72, y: 0.5, z: -120 }, heading: 0, color: '#3b82f6' },
  { id: 'poi-bh-fire', name: 'Пожарная часть', category: 'job', pos: { x: 72, y: 0.5, z: -120 }, heading: 0, color: '#f97316' },
  { id: 'poi-bh-cafe', name: 'Кофейня и пекарня', category: 'landmark', pos: { x: -64, y: 0.5, z: 108 }, heading: Math.PI / 2, color: '#10b981' },
  { id: 'poi-bh-school', name: 'Лицей и стадион', category: 'landmark', pos: { x: 136, y: 0.5, z: 185 }, heading: 0, color: '#eab308' },
];

/**
 * Walkable & Enterable Roblox Brookhaven RP Town Buildings integrated directly into the
 * central Maple Drive / Wayfort plaza: Bank (with crackable vault & gold loot),
 * Hospital (with ER beds & hidden Agency X-Ray secret room), Police Station (toggleable jail cells),
 * Fire Station (with Firetruck & town alarm), Starbrooks Café, High School + kickable Soccer Ball,
 * and Town Fountain Secret Agency hatch!
 */
export class BrookhavenTown {
  public root = new THREE.Group();
  public spots: BrookhavenInteractiveSpot[] = [];

  // Interactive dynamic building parts
  public bankVaultOpen = false;
  public bankLootAvailable = true;
  public jailCellsLocked = true;
  public fireAlarmActive = false;

  private vaultDoorPivot = new THREE.Group();
  private vaultDoorBody: RAPIER.RigidBody | null = null;
  private bankLootGroup = new THREE.Group();
  private bankAlarmLight!: THREE.PointLight;
  private jailBarsMesh!: THREE.Mesh;
  private jailBarsBody: RAPIER.RigidBody | null = null;
  private secretDoorMesh!: THREE.Mesh;
  public hospitalSecretOpen = false;

  // Kickable physics-lite soccer ball on Brookhaven High field
  private soccerBall!: THREE.Mesh;
  private ballPos = new THREE.Vector3(168, 0.55, 190);
  private ballVel = new THREE.Vector3();

  constructor(
    scene: THREE.Scene,
    private physics: PhysicsWorld,
    private assets: AssetManager,
  ) {
    this.root.name = 'BrookhavenRPTown';
    scene.add(this.root);
    this.buildAllBuildings();
  }

  private makeSign(text: string, bg: string, fg: string, border: string): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 768;
    c.height = 160;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 768, 160);
    ctx.strokeStyle = border;
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 752, 144);
    ctx.fillStyle = fg;
    ctx.font = '700 44px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 384, 82);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  /**
   * Builds a crisp, enterable 3D building shell with an open front doorway (no front collider!)
   * so players can literally walk inside on foot and explore furnished interiors!
   */
  private buildEnterableShell(
    cx: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    wallColor: number,
    trimColor: number,
    floorColor: number,
    signText: string,
    signBg: string,
    signBorder: string,
    doorFacesZ: 1 | -1 = 1,
  ): THREE.Group {
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);

    const wallMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.6 });
    const trimMat = new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.38, metalness: 0.25 });
    const floorMat = new THREE.MeshStandardMaterial({ color: floorColor, roughness: 0.5 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.32,
      roughness: 0.1,
      clearcoat: 1,
    });

    // Interior tiled floor
    const floor = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, d), floorMat);
    floor.position.y = 0.11;
    floor.receiveShadow = true;
    g.add(floor);

    // Roof + neon/color cornice trim (with solid collider so indoor camera raycasting stays cleanly inside!)
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 0.8, d + 0.8), trimMat);
    roof.position.y = h + 0.4;
    roof.castShadow = true;
    g.add(roof);
    this.physics.addStaticBox(cx, h + 0.4, cz, w / 2 + 0.4, 0.4, d / 2 + 0.4);

    // Back wall (opposite door)
    const backZ = -doorFacesZ * (d / 2);
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.6), wallMat);
    backWall.position.set(0, h / 2, backZ);
    backWall.castShadow = true;
    g.add(backWall);
    this.physics.addStaticBox(cx, h / 2, cz + backZ, w / 2, h / 2, 0.4);

    // Left & right side walls
    for (const side of [-1, 1]) {
      const sw = new THREE.Mesh(new THREE.BoxGeometry(0.6, h, d), wallMat);
      sw.position.set(side * (w / 2), h / 2, 0);
      sw.castShadow = true;
      g.add(sw);
      this.physics.addStaticBox(cx + side * (w / 2), h / 2, cz, 0.4, h / 2, d / 2);
    }

    // Front glass walls flanking a wide 6m walkable doorway — WITH SOLID WALL COLLIDERS!
    const frontZ = doorFacesZ * (d / 2);
    const sideWidth = (w - 6.2) / 2;
    if (sideWidth > 1) {
      for (const side of [-1, 1]) {
        const fx = side * (3.1 + sideWidth / 2);
        const fw = new THREE.Mesh(new THREE.BoxGeometry(sideWidth, h, 0.45), glassMat);
        fw.position.set(fx, h / 2, frontZ);
        g.add(fw);
        this.physics.addStaticBox(cx + fx, h / 2, cz + frontZ, sideWidth / 2, h / 2, 0.35);
      }
    }

    // Door frame lintel & glowing welcome sign
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(6.6, 1.4, 0.7), trimMat);
    lintel.position.set(0, h - 0.7, frontZ);
    g.add(lintel);

    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(Math.min(w - 1, 18), 2.8, 0.4),
      new THREE.MeshStandardMaterial({
        map: this.makeSign(signText, signBg, '#ffffff', signBorder),
        emissive: signBorder,
        emissiveIntensity: 0.25,
      }),
    );
    sign.position.set(0, h + 1.8, frontZ + doorFacesZ * 0.25);
    if (doorFacesZ === -1) sign.rotation.y = Math.PI;
    g.add(sign);

    // Warm interior ceiling light
    const light = new THREE.PointLight(0xfff7ed, 16, 26, 1.4);
    light.position.set(0, h - 1.2, 0);
    g.add(light);

    this.root.add(g);
    return g;
  }

  private buildAllBuildings() {
    this.buildBank();
    this.buildHospital();
    this.buildPoliceStation();
    this.buildFireStation();
    this.buildStarbrooksCafe();
    this.buildHighSchoolAndSoccer();
    this.buildTownSquareBenchesAndSecret();
  }

  private buildBank() {
    const cx = -72;
    const cz = 18;
    const g = this.buildEnterableShell(
      cx,
      cz,
      24,
      8.5,
      20,
      0xe2e8f0,
      0x14532d,
      0xdbeafe,
      'ГОРОДСКОЙ БАНК',
      '#052e16',
      '#22c55e',
      1,
    );

    // Teller counter inside lobby
    const counter = new THREE.Mesh(
      new THREE.BoxGeometry(12, 1.2, 1.2),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 }),
    );
    counter.position.set(-4, 0.7, 2);
    g.add(counter);

    // Vault room back enclosure & Hinged Heavy Steel Vault Door (with real solid physics!)
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.85, roughness: 0.28 });
    const vaultFrameL = new THREE.Mesh(new THREE.BoxGeometry(6, 6, 0.8), steelMat);
    vaultFrameL.position.set(-8, 3, -3.5);
    const vaultFrameR = new THREE.Mesh(new THREE.BoxGeometry(6, 6, 0.8), steelMat);
    vaultFrameR.position.set(8, 3, -3.5);
    g.add(vaultFrameL, vaultFrameR);
    this.physics.addStaticBox(cx - 8, 3, cz - 3.5, 3, 3, 0.45);
    this.physics.addStaticBox(cx + 8, 3, cz - 3.5, 3, 3, 0.45);
    this.vaultDoorBody = this.physics.addStaticBox(cx, 2.7, cz - 3.5, 2.5, 2.7, 0.4);

    this.vaultDoorPivot.position.set(-2.5, 0, -3.5);
    const doorSlab = new THREE.Mesh(new THREE.BoxGeometry(5.0, 5.2, 0.65), steelMat);
    doorSlab.position.set(2.5, 2.7, 0);
    const wheel = new THREE.Mesh(
      new THREE.TorusGeometry(0.9, 0.14, 10, 18),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9, roughness: 0.2 }),
    );
    wheel.position.set(2.5, 2.8, 0.42);
    this.vaultDoorPivot.add(doorSlab, wheel);
    g.add(this.vaultDoorPivot);

    // Gold Bullion & Cash Stacks inside the Vault!
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.45,
      metalness: 0.9,
      roughness: 0.2,
    });
    const cashMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.5 });
    for (let i = 0; i < 6; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.5, 0.6), i % 2 === 0 ? goldMat : cashMat);
      bar.position.set(-3 + i * 1.25, 0.55 + (i % 2) * 0.35, -7.2);
      this.bankLootGroup.add(bar);
    }
    g.add(this.bankLootGroup);

    this.bankAlarmLight = new THREE.PointLight(0xef4444, 0, 28);
    this.bankAlarmLight.position.set(0, 7, 0);
    g.add(this.bankAlarmLight);

    this.spots.push(
      {
        id: 'spot-bank-vault',
        kind: 'bank_vault',
        label: '[E] Взломать хранилище банка (C4 или ключ-карта)',
        pos: { x: cx, y: 0.5, z: cz - 1.5 },
        radius: 6,
      },
      {
        id: 'spot-bank-loot',
        kind: 'bank_loot',
        label: '[E] Забрать золото и евро (+€35 000!)',
        pos: { x: cx, y: 0.5, z: cz - 7.0 },
        radius: 5.5,
      },
    );
  }

  private buildHospital() {
    const cx = 72;
    const cz = 18;
    const g = this.buildEnterableShell(
      cx,
      cz,
      26,
      9,
      20,
      0xf8fafc,
      0xdc2626,
      0xe0f2fe,
      'ГОРОДСКАЯ БОЛЬНИЦА',
      '#7f1d1d',
      '#f87171',
      1,
    );

    // Iconic Red Cross Emblem above entrance
    const crossMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.6 });
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.75, 0.3), crossMat);
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.6, 0.3), crossMat);
    c1.position.set(-9, 6.2, 10.2);
    c2.position.set(-9, 6.2, 10.2);
    g.add(c1, c2);

    // 3 Furnished ER Patient Beds inside
    const bedMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.5 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.5 });
    for (let i = 0; i < 3; i++) {
      const bx = -7 + i * 7;
      const bed = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.6, 3.8), bedMat);
      bed.position.set(bx, 0.65, -4.5);
      const pillow = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.25, 0.7), frameMat);
      pillow.position.set(bx, 1.05, -5.8);
      g.add(bed, pillow);
    }

    // Secret X-Ray Agency Panel on right wall!
    this.secretDoorMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 4.2, 3.2),
      new THREE.MeshStandardMaterial({
        color: 0x06b6d4,
        emissive: 0x0891b2,
        emissiveIntensity: 0.8,
      }),
    );
    this.secretDoorMesh.position.set(12.2, 2.3, -4);
    g.add(this.secretDoorMesh);

    this.spots.push(
      {
        id: 'spot-hospital-bed',
        kind: 'hospital_bed',
        label: '[E] Отдохнуть и восстановить силы в больнице',
        pos: { x: cx, y: 0.5, z: cz - 4.5 },
        radius: 6,
      },
      {
        id: 'spot-hospital-secret',
        kind: 'hospital_secret',
        label: '[E] Осмотреть секретную рентген-панель',
        pos: { x: cx + 10, y: 0.5, z: cz - 4 },
        radius: 5.5,
      },
    );
  }

  private buildPoliceStation() {
    const cx = -72;
    const cz = -134;
    const g = this.buildEnterableShell(
      cx,
      cz,
      24,
      8.5,
      18,
      0x1e293b,
      0x1d4ed8,
      0x334155,
      'ПОЛИЦИЯ',
      '#172554',
      '#60a5fa',
      1,
    );

    // Holding Cell Bars (toggleable open/closed with real physics barrier!)
    const barsMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.25 });
    this.jailBarsMesh = new THREE.Mesh(new THREE.BoxGeometry(9, 4.6, 0.25), barsMat);
    this.jailBarsMesh.position.set(5, 2.4, -3);
    g.add(this.jailBarsMesh);
    this.jailBarsBody = this.physics.addStaticBox(cx + 5, 2.4, cz - 3, 4.5, 2.3, 0.25);

    // CCTV Monitor Desk
    const desk = new THREE.Mesh(
      new THREE.BoxGeometry(6, 1.2, 1.6),
      new THREE.MeshStandardMaterial({ color: 0x0f172a }),
    );
    desk.position.set(-5, 0.7, -3);
    const screen = new THREE.Mesh(
      new THREE.BoxGeometry(4.5, 1.8, 0.2),
      new THREE.MeshStandardMaterial({ color: 0x00d2ff, emissive: 0x0284c7, emissiveIntensity: 0.9 }),
    );
    screen.position.set(-5, 2.3, -3.5);
    g.add(desk, screen);

    this.spots.push({
      id: 'spot-police-cells',
      kind: 'police_cells',
      label: '[E] Открыть/закрыть камеры и вступить в полицию',
      pos: { x: cx + 4, y: 0.5, z: cz - 1 },
      radius: 6.5,
    });
  }

  private buildFireStation() {
    const cx = 72;
    const cz = -134;
    const g = this.buildEnterableShell(
      cx,
      cz,
      24,
      9,
      18,
      0x991b1b,
      0xf97316,
      0x475569,
      'ПОЖАРНАЯ ЧАСТЬ',
      '#450a0a',
      '#fb923c',
      1,
    );

    // Park real CC0 Kenney Firetruck GLB right inside the bay!
    this.assets.loadClonedScene('assets/models/kenney-cars/firetruck.glb').then((ft) => {
      if (!ft) return;
      ft.scale.setScalar(1.85);
      ft.position.set(-4, 0.22, -1);
      g.add(ft);
    });

    // Red Emergency Alarm Button Pillar
    const btn = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 2.2, 1.2),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xea580c, emissiveIntensity: 0.6 }),
    );
    btn.position.set(7, 1.2, 3);
    g.add(btn);

    this.spots.push({
      id: 'spot-fire-alarm',
      kind: 'fire_alarm',
      label: '[E] Тревога пожарной части и смена роли на пожарного',
      pos: { x: cx + 7, y: 0.5, z: cz + 3 },
      radius: 6,
    });
  }

  private buildStarbrooksCafe() {
    const cx = -64;
    const cz = 108;
    const g = this.buildEnterableShell(
      cx,
      cz,
      20,
      7.5,
      16,
      0xfef3c7,
      0x065f46,
      0x78350f,
      'КОФЕЙНЯ И ПЕКАРНЯ',
      '#022c22',
      '#34d399',
      1,
    );

    // Espresso Counter + Pastry Display Case + Espresso Machine + Cold Soda Fridge!
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(11, 1.25, 1.6),
      new THREE.MeshStandardMaterial({ color: 0x064e3b, roughness: 0.45 }),
    );
    bar.position.set(0, 0.72, -3);
    const barTop = new THREE.Mesh(
      new THREE.BoxGeometry(11.2, 0.12, 1.8),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.4 }),
    );
    barTop.position.set(0, 1.38, -3);
    // Espresso machine
    const espresso = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.9, 0.9),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.2 }),
    );
    espresso.position.set(-2.4, 1.88, -3.1);
    // Glass pastry display with colorful donuts & cakes
    const pastryGlass = new THREE.Mesh(
      new THREE.BoxGeometry(3.0, 0.85, 1.0),
      new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.42, roughness: 0.1 }),
    );
    pastryGlass.position.set(2.2, 1.85, -3.0);
    for (let pi = 0; pi < 4; pi++) {
      const treat = new THREE.Mesh(
        new THREE.TorusGeometry(0.18, 0.08, 8, 12),
        new THREE.MeshStandardMaterial({ color: [0xf472b6, 0xfacc15, 0x92400e, 0x34d399][pi], roughness: 0.5 }),
      );
      treat.rotation.x = Math.PI / 2;
      treat.position.set(1.15 + pi * 0.7, 1.56, -3.0);
      g.add(treat);
    }
    // Cold Soda Drinks Fridge behind counter
    const fridge = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 3.4, 1.2),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35 }),
    );
    fridge.position.set(6.8, 1.8, -6.2);
    const fridgeGlow = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 2.6, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.45 }),
    );
    fridgeGlow.position.set(6.8, 1.9, -5.56);
    g.add(bar, barTop, espresso, pastryGlass, fridge, fridgeGlow);

    // Cozy Indoor Café Tables & Chairs!
    const cafeWood = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.6 });
    const cafeSeat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.7 });
    for (const [tx, tz] of [
      [-5.8, 2.2],
      [5.8, 2.2],
      [-5.8, 5.2],
      [5.8, 5.2],
    ]) {
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.1, 14), cafeWood);
      top.position.set(tx, 1.0, tz);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.95, 10), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
      leg.position.set(tx, 0.5, tz);
      g.add(top, leg);
      for (const sx of [-1.25, 1.25]) {
        const chair = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.65, 0.65), cafeSeat);
        chair.position.set(tx + sx, 0.42, tz);
        g.add(chair);
      }
    }

    // Outdoor Patio Tables & Umbrellas!
    const umbColors = [0x10b981, 0xf97316, 0x0ea5e9];
    for (let i = 0; i < 3; i++) {
      const tx = -6 + i * 6;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.8, 8), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }));
      pole.position.set(tx, 1.4, 11.5);
      const canopy = new THREE.Mesh(
        new THREE.ConeGeometry(1.9, 0.9, 8),
        new THREE.MeshStandardMaterial({ color: umbColors[i], roughness: 0.6 }),
      );
      canopy.position.set(tx, 2.9, 11.5);
      const patioTop = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.1, 14), cafeWood);
      patioTop.position.set(tx, 0.98, 11.5);
      g.add(pole, canopy, patioTop);
    }

    this.spots.push({
      id: 'spot-cafe-coffee',
      kind: 'cafe_coffee',
      label: '[E] Меню кафе: кофе, газировка и еда!',
      pos: { x: cx, y: 0.5, z: cz - 1 },
      radius: 7.5,
    });
  }

  private buildHighSchoolAndSoccer() {
    const cx = 136;
    const cz = 175;
    const g = this.buildEnterableShell(
      cx,
      cz,
      26,
      8.5,
      18,
      0xd97706,
      0x1e3a8a,
      0xfef9c3,
      'ГОРОДСКОЙ ЛИЦЕЙ',
      '#1e3a8a',
      '#facc15',
      1,
    );

    // Classroom Chalkboard & Desks
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(10, 3.2, 0.2),
      new THREE.MeshStandardMaterial({ color: 0x14532d }),
    );
    board.position.set(0, 3.5, -8.3);
    g.add(board);

    // Lush Green Soccer Field right beside the school (x=168, z=190)
    const field = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 52),
      new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.9 }),
    );
    field.rotation.x = -Math.PI / 2;
    field.position.set(168, 0.09, 190);
    this.root.add(field);

    // White Goal Posts
    const goalMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
    for (const gz of [165, 215]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(8, 0.25, 0.25), goalMat);
      bar.position.set(168, 2.8, gz);
      const pL = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.8, 0.25), goalMat);
      pL.position.set(164, 1.4, gz);
      const pR = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.8, 0.25), goalMat);
      pR.position.set(172, 1.4, gz);
      this.root.add(bar, pL, pR);
    }

    // Interactive Kickable Soccer Ball!
    this.soccerBall = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.55, 1),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }),
    );
    this.soccerBall.position.copy(this.ballPos);
    this.soccerBall.castShadow = true;
    this.root.add(this.soccerBall);

    this.spots.push({
      id: 'spot-school-board',
      kind: 'school_board',
      label: '[E] Посетить урок в лицее (+€2 000 стипендия)',
      pos: { x: cx, y: 0.5, z: cz - 3 },
      radius: 7,
    });
  }

  private buildTownSquareBenchesAndSecret() {
    // Cozy park benches right outside Town Fountain
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 });
    for (const [bx, bz] of [
      [-26, -18],
      [-42, -18],
    ]) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.25, 1.0), woodMat);
      seat.position.set(bx, 0.65, bz);
      this.root.add(seat);
    }

    // Secret Glowing Agency Trapdoor Hatch beside Town Fountain!
    const hatch = new THREE.Mesh(
      new THREE.CylinderGeometry(1.6, 1.6, 0.16, 18),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, emissive: 0x06b6d4, emissiveIntensity: 0.7 }),
    );
    hatch.position.set(-34, 0.12, -14);
    this.root.add(hatch);

    this.spots.push({
      id: 'spot-fountain-secret',
      kind: 'fountain_secret',
      label: '[E] Открыть секретный люк под фонтаном (+€12 000!)',
      pos: { x: -34, y: 0.5, z: -14 },
      radius: 5.5,
    });
  }

  openBankVault() {
    this.bankVaultOpen = true;
    this.bankLootAvailable = true;
    this.bankLootGroup.visible = true;
    if (this.vaultDoorBody) this.vaultDoorBody.setTranslation({ x: -72, y: -50, z: 14.5 }, true);
  }

  collectBankLoot(): boolean {
    if (!this.bankVaultOpen || !this.bankLootAvailable) return false;
    this.bankLootAvailable = false;
    this.bankLootGroup.visible = false;
    // Respawn vault loot after 60s
    setTimeout(() => {
      this.bankVaultOpen = false;
      this.bankLootAvailable = true;
      this.bankLootGroup.visible = true;
      if (this.vaultDoorBody) this.vaultDoorBody.setTranslation({ x: -72, y: 2.7, z: 14.5 }, true);
    }, 60_000);
    return true;
  }

  toggleJailCells(): boolean {
    this.jailCellsLocked = !this.jailCellsLocked;
    if (this.jailBarsBody) {
      this.jailBarsBody.setTranslation({ x: -67, y: this.jailCellsLocked ? 2.4 : -50, z: -137 }, true);
    }
    return this.jailCellsLocked;
  }

  update(dt: number, timeSec: number, playerPos: THREE.Vector3) {
    // Animate Bank Vault Door swinging open
    const targetVaultYaw = this.bankVaultOpen ? -Math.PI * 0.68 : 0;
    this.vaultDoorPivot.rotation.y += (targetVaultYaw - this.vaultDoorPivot.rotation.y) * Math.min(1, dt * 4);
    this.bankAlarmLight.intensity =
      this.bankVaultOpen && Math.floor(timeSec * 5) % 2 === 0 ? 35 : 0;

    // Animate BHPD Jail Bars sliding open/closed
    const targetBarsY = this.jailCellsLocked ? 2.4 : 6.4;
    this.jailBarsMesh.position.y += (targetBarsY - this.jailBarsMesh.position.y) * Math.min(1, dt * 6);

    // Animate Hospital Secret X-Ray Panel sliding open
    const targetSecretY = this.hospitalSecretOpen ? 6.2 : 2.3;
    this.secretDoorMesh.position.y += (targetSecretY - this.secretDoorMesh.position.y) * Math.min(1, dt * 5);

    // Kickable Soccer Ball physics on Brookhaven High field!
    const distBall = Math.hypot(playerPos.x - this.ballPos.x, playerPos.z - this.ballPos.z);
    if (distBall < 2.1 && playerPos.y < 2.2) {
      const dx = this.ballPos.x - playerPos.x;
      const dz = this.ballPos.z - playerPos.z;
      const len = Math.hypot(dx, dz) || 1;
      this.ballVel.set((dx / len) * 14, 4.2, (dz / len) * 14);
    }
    this.ballVel.y -= 14 * dt;
    this.ballPos.addScaledVector(this.ballVel, dt);
    if (this.ballPos.y < 0.55) {
      this.ballPos.y = 0.55;
      this.ballVel.y = Math.abs(this.ballVel.y) > 1.2 ? -this.ballVel.y * 0.55 : 0;
      this.ballVel.x *= 0.96;
      this.ballVel.z *= 0.96;
    }
    // Keep ball inside soccer field bounds
    if (this.ballPos.x < 152 || this.ballPos.x > 184) this.ballVel.x *= -0.8;
    if (this.ballPos.z < 164 || this.ballPos.z > 216) this.ballVel.z *= -0.8;
    this.ballPos.x = THREE.MathUtils.clamp(this.ballPos.x, 152, 184);
    this.ballPos.z = THREE.MathUtils.clamp(this.ballPos.z, 164, 216);
    this.soccerBall.position.copy(this.ballPos);
    this.soccerBall.rotation.x += this.ballVel.z * dt;
    this.soccerBall.rotation.z -= this.ballVel.x * dt;
  }
}
