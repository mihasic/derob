import { buildEastDistrict, eastRoads } from './EastDistrict';
import { buildDutchTown, DUTCH_TOWN_POIS, dutchTownRoads, type DutchTownBuildResult } from './DutchTown';
import { buildRegion, MAINLAND, HALF_WORLD, COAST } from './FlightRegion';
import { Airfield, Masonry } from './Airfield';
import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { MapPoi, Vec3Tuple } from '../data/types';
import { HOUSE_CATALOG } from '../data/houses';
import { RACE_CATALOG } from '../data/races';
import { BROOKHAVEN_POIS } from './BrookhavenTown';
import type { AssetManager } from '../engine/AssetManager';
import type { PhysicsWorld } from '../physics/PhysicsWorld';

export interface RoadSegment {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  width: number;
  isHighway?: boolean;
}

export interface InteractiveZone {
  id: string;
  kind: 'dealership' | 'boats_dealership' | 'aircraft_dealership' | 'houses_dealership' | 'garage' | 'race' | 'atm' | 'outlaw_hideout' | 'police_hq';
  label: string;
  pos: Vec3Tuple;
  radius: number;
  raceId?: string;
}

export const WAYFORT_ROAD_SEGMENTS: RoadSegment[] = [
  ...eastRoads,
  ...dutchTownRoads,
  // Outer 4-lane Highway Ring
  { x1: -840, z1: -760, x2: 840, z2: -760, width: 28, isHighway: true }, // North Interstate
  { x1: 820, z1: -760, x2: 820, z2: 820, width: 28, isHighway: true },   // East Highway
  { x1: -820, z1: -760, x2: -820, z2: 820, width: 28, isHighway: true }, // West Highway
  { x1: -840, z1: 820, x2: 840, z2: 820, width: 28, isHighway: true },   // South Coastal Highway

  // Downtown Wayfort Arterial Cross + Grid
  { x1: 0, z1: -760, x2: 0, z2: 820, width: 22 },         // Central Wayfort Blvd (leads straight to Drawbridge!)
  { x1: -820, z1: 0, x2: 820, z2: 0, width: 22 },         // Oceanview Ave
  { x1: -240, z1: -260, x2: 240, z2: -260, width: 16 },
  { x1: -240, z1: -160, x2: 240, z2: -160, width: 16 },
  { x1: -240, z1: 220, x2: 240, z2: 220, width: 16 },
  { x1: -240, z1: -260, x2: -240, z2: 220, width: 16 },
  { x1: 240, z1: -260, x2: 240, z2: 220, width: 16 },

  // West Drag Strip (dedicated straightaway)
  { x1: -560, z1: -320, x2: -560, z2: 420, width: 22 },

  // Circuit Raceway Loop (NW quadrant)
  { x1: -640, z1: -660, x2: -640, z2: -340, width: 18 },
  { x1: -640, z1: -340, x2: -540, z2: -280, width: 18 },
  { x1: -540, z1: -280, x2: -420, z2: -340, width: 18 },
  { x1: -420, z1: -340, x2: -360, z2: -460, width: 18 },
  { x1: -360, z1: -460, x2: -430, z2: -560, width: 18 },
  { x1: -430, z1: -560, x2: -360, z2: -680, width: 18 },
  { x1: -360, z1: -680, x2: -490, z2: -720, width: 18 },
  { x1: -490, z1: -720, x2: -640, z2: -660, width: 18 },

  // Suburban Hills Access (NE)
  { x1: 240, z1: -480, x2: 820, z2: -480, width: 16 },
  { x1: 460, z1: -760, x2: 460, z2: 0, width: 16 },

  // Ridgeline Pier & Marina Promenade (SE)
  { x1: 240, z1: 480, x2: 820, z2: 480, width: 18 },
  { x1: 540, z1: 0, x2: 540, z2: 820, width: 16 },

  // Airport Island Causeway (Far South)
  { x1: 0, z1: 820, x2: 0, z2: 1240, width: 22 },
  { x1: -280, z1: 1240, x2: 340, z2: 1240, width: 32 }, // Runway!
];

// Include the road mesh overlap at the ends, even at angled junctions.
function clearOfRoads(x: number, z: number, clearance: number) {
  return WAYFORT_ROAD_SEGMENTS.every(({x1, z1, x2, z2, width}) => {
    const dx = x2 - x1, dz = z2 - z1;
    const length = Math.hypot(dx, dz);
    const along = ((x - x1) * dx + (z - z1) * dz) / length;
    const across = Math.abs((x - x1) * dz - (z - z1) * dx) / length;
    const end = width * 0.2 + clearance;
    return along < -end || along > length + end || across > width / 2 + clearance;
  });
}

export const MAP_POIS: MapPoi[] = [
  ...DUTCH_TOWN_POIS,
  { id: 'poi-oost', name: 'Восточный квартал', category: 'landmark', pos: { x: 1000, y: 0.2, z: -310 }, heading: 0, color: '#67e8f9' },
  { id: 'poi-east-hotel', name: '🏨 Отель «Гранд Ост»', category: 'landmark', pos: { x: 910, y: 0.2, z: -254 }, heading: Math.PI, color: '#f43f5e' },
  { id: 'poi-linde', name: 'Восточная деревня', category: 'landmark', pos: { x: 1220, y: 0.2, z: -100 }, heading: Math.PI, color: '#fb923c' },
  { id: 'poi-my-home', name: '🏠 Мой дом', category: 'house', pos: { x: 42, y: 0.5, z: 121 }, heading: Math.PI, color: '#c084fc' },
  { id: 'poi-dealership', name: 'Автосалон', category: 'dealership', pos: { x: 0, y: 0.5, z: -24 }, heading: 0, color: '#00d2ff' },
  { id: 'poi-garage', name: 'Тюнинг-гараж', category: 'garage', pos: { x: 46, y: 0.5, z: -64 }, heading: Math.PI, color: '#38bdf8' },
  { id: 'poi-boats', name: 'Пристань и катера', category: 'dealership', pos: { x: 740, y: 0.5, z: 740 }, heading: -Math.PI / 2, color: '#06b6d4' },
  { id: 'poi-helicopters', name: 'Вертолётные площадки', category: 'dealership', pos: { x: -76, y: .2, z: 1199 }, heading: Math.PI, color: '#f97316' },
  { id: 'poi-airliner', name: 'Пассажирский самолёт', category: 'dealership', pos: { x: -289, y: 0.5, z: 1231 }, heading: 0, color: '#38bdf8' },
  { id: 'poi-airport', name: 'Аэропорт', category: 'dealership', pos: { x: -103, y: 0.5, z: 1189 }, heading: Math.PI, color: '#818cf8' },
  { id: 'poi-houses', name: 'Коттеджный район', category: 'house', pos: { x: 460, y: 0.5, z: -430 }, heading: 0, color: '#a855f7' },
  { id: 'poi-observatory', name: 'Технопарк', category: 'landmark', pos: { x: 0, y: 18.5, z: -1020 }, heading: Math.PI / 2, color: '#f59e0b' },
  { id: 'poi-drawbridge', name: 'Вантовый мост', category: 'landmark', pos: { x: 0, y: 1.0, z: 460 }, heading: 0, color: '#f97316' },
  { id: 'poi-carmeet', name: 'Автосходка у порта', category: 'landmark', pos: { x: 660, y: 0.5, z: 620 }, heading: 0, color: '#ec4899' },
  { id: 'poi-police', name: 'Штаб полиции', category: 'job', pos: { x: -120, y: 0.5, z: 110 }, heading: Math.PI / 2, color: '#3b82f6' },
  { id: 'poi-outlaw', name: 'Склад в порту', category: 'job', pos: { x: 660, y: 0.5, z: -120 }, heading: -Math.PI / 2, color: '#ef4444' },
  ...BROOKHAVEN_POIS,
  ...RACE_CATALOG.map((r) => ({
    id: `poi-race-${r.id}`,
    name: r.name,
    category: 'race' as const,
    pos: r.startPos,
    heading: r.startHeading,
    color: '#facc15',
  })),
];

export interface SpeedTrapZone {
  id: string;
  name: string;
  pos: Vec3Tuple;
  radius: number;
  targetMph: number;
  cooldownUntil: number;
  flashMesh: THREE.Mesh;
}

export interface CashRingItem {
  id: string;
  pos: Vec3Tuple;
  value: number;
  mesh: THREE.Mesh;
  respawnAt: number;
}

export interface WorldParkedCar {
  id: string;
  specId: string;
  pos: Vec3Tuple;
  heading: number;
  group: THREE.Group;
  colliderBody?: RAPIER.RigidBody;
}

export class WayfortMap {
  public root = new THREE.Group();
  public interactiveZones: InteractiveZone[] = [];
  public speedTraps: SpeedTrapZone[] = [];
  public cashRings: CashRingItem[] = [];
  public parkedCars: WorldParkedCar[] = [];
  public waterMesh!: THREE.Mesh;

  private readonly ringBob = 0.16;
  private lampEmissiveMat!: THREE.MeshStandardMaterial;
  private windowEmissiveMat!: THREE.MeshStandardMaterial;
  private portalBeacons: THREE.Mesh[] = [];
  private signGlowMats: THREE.MeshStandardMaterial[] = [];
  private ferrisWheelRotor: THREE.Group | null = null;
  private windmillBlades: THREE.Group[] = [];
  private clouds: { group: THREE.Group; speed: number }[] = [];
  private bouncyBalls: { mesh: THREE.Mesh; vel: THREE.Vector3; radius: number }[] = [];
  private dutchTownData: DutchTownBuildResult | null = null;

  constructor(
    private scene: THREE.Scene,
    private physics: PhysicsWorld,
    private assets: AssetManager,
  ) {
    this.root.name = 'WayfortOpenWorld';
    scene.add(this.root);
  }

  airfield!: Airfield;
  private elevatedRoads: THREE.Mesh[] = [];
  private roadRay = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0,-1,0));

  // Only driving surfaces count. Roofs, gantries and overhead signs must never lift a car.
  roadHeight = (x:number,z:number) => {
    this.roadRay.ray.origin.set(x,40,z);
    return this.roadRay.intersectObjects(this.elevatedRoads,false)[0]?.point.y ?? .075;
  };

  build() {
    this.lampEmissiveMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfde68a,
      emissiveIntensity: 0.2,
    });
    this.windowEmissiveMat = new THREE.MeshStandardMaterial({
      color: 0x436075,
      emissive: 0xffd69a,
      emissiveIntensity: 0.15,
      metalness: 0.85,
      roughness: 0.15,
    });

    this.buildBaseTerrainAndOcean();
    this.buildWaterfrontSandyShoulders();
    buildRegion(this.root,this.physics);
    this.buildRoadNetwork();
    buildEastDistrict(this.root, this.physics);
    this.dutchTownData = buildDutchTown(this.root, this.physics, this.lampEmissiveMat);
    this.windmillBlades.push(...this.dutchTownData.windmillBlades);
    this.interactiveZones.push(...this.dutchTownData.interactiveZones);
    this.buildDrawbridgeAndMountain();
    this.buildDowntownAndDealership();
    this.buildCircuitAndDragStrip();
    this.buildSuburbsAndMarinaAndAirport();
    this.buildJobsAndRacePortals();
    this.buildActionStuntsSpeedTrapsAndRings();
    this.buildDutchLandmarksCanalsWindmillsTulips();
    this.buildRichCityBlocksAndFerrisWheel();
    this.buildStreetLifeCloudsAndPlayBalls();
    this.buildInstancedNatureAndLamps();
    this.loadKenneyLandmarksAsync();
  }

  private buildBaseTerrainAndOcean() {
    // Thick 40m-deep solid ground collider (top surface at exact y=0 — physically impossible to tunnel through!)
    this.physics.addStaticBox(0, -20, 0, HALF_WORLD+10, 20, HALF_WORLD+10, 0, 0, 1.0);

    // Coastal California grass / parkland base
    const grassCanvas = document.createElement('canvas');
    grassCanvas.width = 256;
    grassCanvas.height = 256;
    const gctx = grassCanvas.getContext('2d')!;
    gctx.fillStyle = '#4d7c4f';
    gctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2000; i++) {
      gctx.fillStyle = i % 2 === 0 ? 'rgba(95,145,75,0.22)' : 'rgba(45,82,48,0.22)';
      gctx.fillRect(Math.random() * 256, Math.random() * 256, 6, 6);
    }
    const grassTex = new THREE.CanvasTexture(grassCanvas);
    grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping;
    grassTex.repeat.set(185, 108);
    grassTex.colorSpace = THREE.SRGBColorSpace;

    const landGeo = new THREE.PlaneGeometry(2*MAINLAND, MAINLAND+COAST);
    const landMat = new THREE.MeshStandardMaterial({
      map: grassTex,
      roughness: 0.92,
      metalness: 0.02,
    });
    const landMesh = new THREE.Mesh(landGeo, landMat);
    landMesh.rotation.x = -Math.PI / 2;
    landMesh.position.set(0,-.04,(COAST-MAINLAND)/2);
    landMesh.receiveShadow = true;
    this.root.add(landMesh);

    // Downtown paved urban plaza slab
    const plazaMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 });
    const plaza = new THREE.Mesh(new THREE.PlaneGeometry(540, 540), plazaMat);
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.set(0, 0.0, 0);
    plaza.receiveShadow = true;
    this.root.add(plaza);

    // Golden California sandy beach strip along the South Bay & Ridgeline Coast (extended west toward Molendam)
    const sandMat = new THREE.MeshStandardMaterial({ color: 0xe6d3a3, roughness: 0.94 });
    const beach = new THREE.Mesh(new THREE.PlaneGeometry(4200, 260), sandMat);
    beach.rotation.x = -Math.PI / 2;
    beach.position.set(-350, 0.01, 560);
    beach.receiveShadow = true;
    this.root.add(beach);

    // Animated South Bay Ocean Water (for Boats Dealership & Drawbridge!)
    const waterGeo = new THREE.PlaneGeometry(2*MAINLAND, 1400, 48, 24);
    const waterMat = new THREE.MeshPhysicalMaterial({
      color: 0x0284c7,
      roughness: 0.14,
      metalness: 0.1,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
      transparent: true,
      opacity: 0.92,
    });
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(2*HALF_WORLD+7000,2*HALF_WORLD+7000),
      new THREE.MeshStandardMaterial({color:0x135e80,roughness:.36,metalness:.18}));
    sea.rotation.x = -Math.PI/2;
    sea.position.y = -.14;
    this.root.add(sea);
    this.waterMesh = new THREE.Mesh(waterGeo, waterMat);
    this.waterMesh.rotation.x = -Math.PI / 2;
    this.waterMesh.position.set(0, 0.03, 1280);
    this.waterMesh.receiveShadow = true;
    this.root.add(this.waterMesh);

    // Water channel under the Drawbridge
    const channel = new THREE.Mesh(new THREE.PlaneGeometry(320, 180), waterMat);
    channel.rotation.x = -Math.PI / 2;
    channel.position.set(0, 0.04, 590);
    this.root.add(channel);

    // Airport Island concrete tarmac
    const island = new THREE.Mesh(
      new THREE.BoxGeometry(760, 0.5, 320),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 }),
    );
    island.position.set(0, -0.18, 1240);
    island.receiveShadow = true;
    this.root.add(island);
  }

  /**
   * Builds extra golden sandy embankments & wet shoreline aprons flanking every road
   * that runs alongside or over open water (South Coastal Highway, Airport Causeway,
   * waterfront highway legs, and Airport Island shoreline) with zero road overlap.
   */
  private buildWaterfrontSandyShoulders() {
    const sand = new Masonry();
    const drySand = 0xe6d3a3;
    const wetSand = 0xcbb482;

    // Helper: add a non-overlapping sandy strip whose top sits cleanly above ocean waves (y=0.064 dry / 0.052 wet)
    const addSand = (x: number, z: number, w: number, d: number, wet = false) => {
      if (w <= 0.1 || d <= 0.1) return;
      sand.box(x, wet ? -0.184 : -0.176, z, w, wet ? 0.472 : 0.48, d, wet ? wetSand : drySand);
    };

    // 1. South Coastal Highway (z=820, width=28 => z in [806, 834], x in [-840, 840])
    // North dry sandy shoulder (z in [788, 806], split cleanly around vertical roads at x=-820, 0, 540, 820)
    const northDrySpans: [number, number][] = [
      [-866, -834],
      [-806, -11],
      [11, 532],
      [548, 806],
      [834, 866],
    ];
    for (const [x1, x2] of northDrySpans) {
      addSand((x1 + x2) / 2, 797, x2 - x1, 18);
    }
    // North wet shoreline fringe (z in [782, 788], trimmed clear of vertical leg sandy shoulders)
    const northWetSpans: [number, number][] = [
      [-866, -850],
      [-790, -27],
      [27, 516],
      [564, 790],
      [850, 866],
    ];
    for (const [x1, x2] of northWetSpans) {
      addSand((x1 + x2) / 2, 785, x2 - x1, 6, true);
    }

    // South ocean-facing sandy beach shoulder (z in [834, 854], split cleanly around Airport Causeway x in [-11, 11])
    for (const [x1, x2] of [
      [-866, -11],
      [11, 866],
    ] as [number, number][]) {
      addSand((x1 + x2) / 2, 844, x2 - x1, 20);
    }
    for (const [x1, x2] of [
      [-866, -27],
      [27, 866],
    ] as [number, number][]) {
      addSand((x1 + x2) / 2, 857, x2 - x1, 6, true);
    }
    // Outer West & East end caps of South Coastal Highway (x in [-866, -840] & [840, 866], z in [806, 834])
    addSand(-853, 820, 26, 28);
    addSand(853, 820, 26, 28);
    addSand(-869, 820, 6, 80, true);
    addSand(869, 820, 6, 80, true);

    // 2. Airport Island Causeway (x=0, width=22 => x in [-11, 11], z in [854, 1058])
    const causewayLen = 1058 - 854;
    const causewayMidZ = (854 + 1058) / 2;
    for (const side of [-1, 1]) {
      addSand(side * 19, causewayMidZ, 16, causewayLen);
      addSand(side * 30, causewayMidZ, 6, causewayLen - 12, true);
    }

    // 3. Waterfront vertical road legs running across the South Bay (from z=576 shoreline to z=788)
    const waterfrontLegs: [number, number, number, number][] = [
      // [roadX, halfWidth, zStart, zEnd]
      [-820, 14, 576, 788], // West Highway waterfront leg
      [820, 14, 576, 788], // East Highway waterfront leg
      [540, 8, 576, 788], // Marina Promenade waterfront leg
      [0, 11, 680, 788], // Central Blvd south of Drawbridge channel
    ];
    for (const [rx, hw, z1, z2] of waterfrontLegs) {
      const len = z2 - z1;
      const midZ = (z1 + z2) / 2;
      for (const side of [-1, 1]) {
        addSand(rx + side * (hw + 8), midZ, 16, len);
        addSand(rx + side * (hw + 19), midZ - 3, 6, len - 6, true);
      }
    }

    // 4. Sandy coastal beach border wrapping Airport Island tarmac (x in [-380, 380], z in [1080, 1400])
    // North shore (split cleanly around causeway road x in [-11, 11])
    addSand(-206.5, 1069, 391, 22);
    addSand(206.5, 1069, 391, 22);
    addSand(-214.5, 1055, 375, 6, true);
    addSand(214.5, 1055, 375, 6, true);
    // South shore
    addSand(0, 1411, 804, 22);
    addSand(0, 1425, 816, 6, true);
    // West & East shores
    addSand(-391, 1240, 22, 320);
    addSand(391, 1240, 22, 320);
    addSand(-405, 1240, 6, 370, true);
    addSand(405, 1240, 6, 370, true);

    sand.build(this.root);
  }

  private createRoadTexture(isHighway: boolean): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#262b33';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle aggregate grain
    for (let i = 0; i < 4500; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
    }

    // Crisp outer shoulder lines
    // Worn wheel paths and aggregate break up the repeating asphalt.
    for (const x of (isHighway ? [63,107,169,215,297,343,405,449] : [100,161,351,412])) {
      const wear = ctx.createLinearGradient(x-20,0,x+20,0);
      wear.addColorStop(0,'rgba(9,12,15,0)');
      wear.addColorStop(.5,'rgba(9,12,15,.19)');
      wear.addColorStop(1,'rgba(9,12,15,0)');
      ctx.fillStyle=wear;
      ctx.fillRect(x-20,0,40,512);
    }
    ctx.fillStyle = '#c9c8bf';
    ctx.fillRect(22, 0, 10, 512);
    ctx.fillRect(480, 0, 10, 512);

    // Double yellow California centerline
    ctx.fillStyle = '#d4ae57';
    ctx.fillRect(246, 0, 7, 512);
    ctx.fillRect(259, 0, 7, 512);

    if (isHighway) {
      // Dashed white lane dividers for 4-lane highway
      ctx.fillStyle = '#f8fafc';
      for (let y = 0; y < 512; y += 128) {
        ctx.fillRect(136, y + 18, 7, 72);
        ctx.fillRect(369, y + 18, 7, 72);
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createCleanAsphaltTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#262b33';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2400; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.055)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private buildRoadNetwork() {
    const asphaltRough = this.assets.loadTexture('assets/textures/asphalt_02_rough_1k.jpg', 1, 1, false);
    const streetTexBase = this.createRoadTexture(false);
    const hwyTexBase = this.createRoadTexture(true);
    const cleanAsphaltTex = this.createCleanAsphaltTexture();

    const horizSegs: RoadSegment[] = [];
    const vertSegs: RoadSegment[] = [];

    WAYFORT_ROAD_SEGMENTS.forEach((seg, idx) => {
      const dx = seg.x2 - seg.x1;
      const dz = seg.z2 - seg.z1;
      const len = Math.hypot(dx, dz);
      const midX = (seg.x1 + seg.x2) / 2;
      const midZ = (seg.z1 + seg.z2) / 2;
      const angle = Math.atan2(dx, dz);

      const isHoriz = Math.abs(dz) < 0.5;
      const isVert = Math.abs(dx) < 0.5;
      if (isHoriz) horizSegs.push(seg);
      if (isVert) vertSegs.push(seg);

      const tex = (seg.isHighway ? hwyTexBase : streetTexBase).clone();
      tex.needsUpdate = true;
      tex.repeat.set(1, Math.max(1, len / 22));

      const roadMat = new THREE.MeshStandardMaterial({
        map: tex,
        roughnessMap: asphaltRough,
        roughness: 0.82,
        metalness: 0.04,
      });

      // Distinct Y offsets per direction so crossing road meshes NEVER share a depth plane (zero Z-fighting!)
      const yBase = seg.isHighway
        ? isHoriz ? 0.076 : 0.070
        : isHoriz ? 0.062 : isVert ? 0.054 : 0.066 + (idx % 6) * 0.0012;

      const roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(seg.width, len + seg.width * 0.4), roadMat);
      roadMesh.name = 'Road surface';
      roadMesh.rotation.order = 'YXZ';
      roadMesh.rotation.x = -Math.PI / 2;
      roadMesh.rotation.z = angle;
      roadMesh.position.set(midX, yBase, midZ);
      roadMesh.receiveShadow = true;
      this.root.add(roadMesh);
    });

    // Clean, stripe-free dark asphalt intersection pads covering EVERY crossing so there are NO blinking markings!
    const intersectionMat = new THREE.MeshStandardMaterial({
      map: cleanAsphaltTex,
      roughnessMap: asphaltRough,
      roughness: 0.84,
      metalness: 0.04,
    });
    const placedPads = new Set<string>();
    const addCleanIntersection = (ix: number, iz: number, padW: number, padD: number) => {
      const key = `${Math.round(ix / 4)}:${Math.round(iz / 4)}`;
      if (placedPads.has(key)) return;
      placedPads.add(key);
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(padW, padD), intersectionMat);
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(ix, 0.096, iz);
      pad.receiveShadow = true;
      this.root.add(pad);
    };

    for (const h of horizSegs) {
      const hMinX = Math.min(h.x1, h.x2) - h.width * 0.5;
      const hMaxX = Math.max(h.x1, h.x2) + h.width * 0.5;
      const hz = h.z1;
      for (const v of vertSegs) {
        const vMinZ = Math.min(v.z1, v.z2) - v.width * 0.5;
        const vMaxZ = Math.max(v.z1, v.z2) + v.width * 0.5;
        const vx = v.x1;
        if (vx >= hMinX && vx <= hMaxX && hz >= vMinZ && hz <= vMaxZ) {
          addCleanIntersection(vx, hz, v.width + 1.8, h.width + 1.8);
        }
      }
    }

    this.buildHighwayGantry(900, 0, -Math.PI / 2, 'ВОСТОЧНЫЙ КВАРТАЛ  •  ВОСТОЧНАЯ ДЕРЕВНЯ  →');
    this.buildHighwayGantry(-900, 0, Math.PI / 2, '←  ТРАССА N206  •  ЗАПАДНЫЙ ГОРОДОК');
    // Highway Overhead Gantry Signs
    this.buildHighwayGantry(0, -760, Math.PI / 2, 'ТРАССА A2  •  ЦЕНТР  •  ТЕХНОПАРК');
    this.buildHighwayGantry(820, 85, 0, 'ТРАССА A4  •  ПОРТ  •  АЭРОПОРТ');
  }

  private buildHighwayGantry(x: number, z: number, rotY: number, text: string) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;

    const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.35 });
    for (const side of [-16, 16]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 11, 10), steelMat);
      pole.position.set(side, 5.5, 0);
      pole.castShadow = true;
      g.add(pole);
    }
    const truss = new THREE.Mesh(new THREE.BoxGeometry(33, 1.0, 0.9), steelMat);
    truss.position.set(0, 10.6, 0);
    g.add(truss);

    const signTex = this.createSignTexture(text, '#1d4ed8', '#ffffff', '#e2e8f0');
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(22, 3.0, 0.35),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.35 }),
    );
    sign.position.set(0, 10.6, 0.6);
    g.add(sign);
    this.root.add(g);
  }

  private createSignTexture(text: string, bg: string, fg: string, border = '#00d2ff'): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 192;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1024, 192);
    ctx.strokeStyle = border;
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, 1004, 172);
    ctx.fillStyle = fg;
    ctx.font = '700 42px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 512, 98);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private buildDrawbridgeAndMountain() {
    // --- ICONIC WAYFORT DRAWBRIDGE (x=0, z=510..670) ---
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72, metalness: 0.25 });
    const trussMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.4, metalness: 0.55 });

    // Southbound ramp up (z=515..585, pitch ~7.5 deg)
    const rampLen = 74;
    const pitch = Math.asin(5.55 / rampLen);
    const ramp1 = new THREE.Mesh(new THREE.BoxGeometry(22, 1.0, rampLen), deckMat);
    ramp1.position.set(0, 2.325, 545);
    ramp1.rotation.x = -pitch;
    ramp1.receiveShadow = true;
    ramp1.castShadow = true;
    this.root.add(ramp1);
    this.physics.addStaticBox(0, 2.325, 545, 11, 0.5, rampLen / 2, 0, -pitch, 1.0);

    // Center crest span (slight jump gap feel but smoothly drivable!)
    const crest = new THREE.Mesh(new THREE.BoxGeometry(22, 1.0, 26), deckMat);
    crest.position.set(0, 5.1, 595);
    crest.receiveShadow = true;
    this.root.add(crest);
    this.physics.addStaticBox(0, 5.1, 595, 11, 0.5, 13, 0, 0, 1.0);

    // South ramp down (z=608..680)
    const ramp2 = new THREE.Mesh(new THREE.BoxGeometry(22, 1.0, rampLen), deckMat);
    ramp2.position.set(0, 2.325, 645);
    ramp2.rotation.x = pitch;
    ramp2.receiveShadow = true;
    ramp2.castShadow = true;
    this.root.add(ramp2);
    this.physics.addStaticBox(0, 2.325, 645, 11, 0.5, rampLen / 2, 0, pitch, 1.0);

    // Iconic White Cable-Stayed ROTTERDAM ERASMUSBRUG ("The Swan") Harp Pylon & Stay Cables!
    const swanMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28, metalness: 0.35 });
    const cableMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 });

    // Angled Swan Pylon leaning over Nieuwe Maas river
    const pylonLower = new THREE.Mesh(new THREE.BoxGeometry(3.2, 34, 3.8), swanMat);
    pylonLower.position.set(0, 16, 615);
    pylonLower.rotation.x = 0.24;
    pylonLower.castShadow = true;
    this.root.add(pylonLower);

    const pylonUpper = new THREE.Mesh(new THREE.BoxGeometry(2.6, 26, 2.8), swanMat);
    pylonUpper.position.set(0, 41, 614);
    pylonUpper.rotation.x = -0.18;
    pylonUpper.castShadow = true;
    this.root.add(pylonUpper);

    // Steel Harp Stay Cables fanning down to the bridge deck
    for (let i = 0; i < 6; i++) {
      const targetZ = 528 + i * 13;
      const topY = 48 - i * 4.2;
      const dz = 614 - targetZ;
      const dy = topY - 4.5;
      const len = Math.hypot(dz, dy);
      for (const side of [-10.5, 10.5]) {
        const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, len, 6), cableMat);
        cable.position.set(side, (topY + 4.5) / 2, (614 + targetZ) / 2);
        cable.rotation.x = Math.atan2(dz, dy);
        this.root.add(cable);
      }
    }

    // --- EINDHOVEN HIGH TECH PLATEAU & ICONIC EVOLUON SAUCER DOME (North, z=-1020) ---
    const mountainMat = new THREE.MeshStandardMaterial({ color: 0x576652, roughness: 0.94 });
    const plateau = new THREE.Mesh(new THREE.BoxGeometry(460, 18, 220), mountainMat);
    plateau.position.set(0, 8.8, -1040);
    plateau.receiveShadow = true;
    this.root.add(plateau);
    this.physics.addStaticBox(0, 8.8, -1040, 230, 9, 110, 0, 0, 1.0);

    // Smooth East & West mountain approach ramps so Cross Country flows down to highway
    const mRampW = new THREE.Mesh(new THREE.BoxGeometry(220, 1.5, 36), deckMat);
    mRampW.position.set(-320, 8.18, -940);
    mRampW.rotation.z = 0.082;
    this.root.add(mRampW);
    this.physics.addStaticBox(-320, 8.18, -940, 18, .75, 110, Math.PI/2, -.082);

    const mRampE = new THREE.Mesh(new THREE.BoxGeometry(220, 1.5, 36), deckMat);
    mRampE.position.set(320, 8.18, -940);
    mRampE.rotation.z = -0.082;
    this.root.add(mRampE);
    this.physics.addStaticBox(320, 8.18, -940, 18, .75, 110, Math.PI/2, .082);
    this.elevatedRoads.push(plateau,mRampW,mRampE,ramp1,ramp2,crest);

    // Iconic Flying-Saucer EINDHOVEN EVOLUON Glowing Dome Landmark!
    const obsBase = new THREE.Mesh(
      new THREE.CylinderGeometry(16, 20, 10, 24),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45 }),
    );
    obsBase.position.set(0, 22, -1085);
    obsBase.castShadow = true;
    this.root.add(obsBase);

    const saucer = new THREE.Mesh(
      new THREE.SphereGeometry(32, 32, 16),
      new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, metalness: 0.35, roughness: 0.2, clearcoat: 0.9 }),
    );
    saucer.scale.set(1.2, 0.28, 1.2);
    saucer.position.set(0, 29, -1085);
    saucer.castShadow = true;
    this.root.add(saucer);

    const saucerRing = new THREE.Mesh(
      new THREE.TorusGeometry(36, 0.7, 10, 36),
      new THREE.MeshStandardMaterial({ color: 0x00d2ff, emissive: 0x00d2ff, emissiveIntensity: 1.5 }),
    );
    saucerRing.rotation.x = Math.PI / 2;
    saucerRing.position.set(0, 28.5, -1085);
    this.root.add(saucerRing);

    // Scenic Rocky Peaks around North border
    const peakMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.92 });
    const peaks = [
      [-620, 85, -1180, 150],
      [-260, 110, -1240, 180],
      [260, 105, -1220, 175],
      [680, 90, -1160, 160],
    ];
    for (const [px, ph, pz, pr] of peaks) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(pr, ph * 2, 7), peakMat);
      cone.position.set(px, ph * 0.7, pz);
      this.root.add(cone);
    }
  }

  private buildDowntownAndDealership() {
    // --- CARS & MOTORCYCLES DEALERSHIP (0, 0, -56) ---
    const dealerGroup = new THREE.Group();
    dealerGroup.position.set(0, 0, -64);

    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.2 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.36,
      roughness: 0.08,
      metalness: 0.2,
      clearcoat: 1.0,
    });
    const neonMat = new THREE.MeshStandardMaterial({
      color: 0x00d2ff,
      emissive: 0x00d2ff,
      emissiveIntensity: 1.8,
    });
    this.signGlowMats.push(neonMat);

    // Showroom floor & roof canopy
    const showroomFloor = new THREE.Mesh(new THREE.BoxGeometry(58, 0.4, 34), concreteMat);
    showroomFloor.position.set(0, 0.2, 0);
    showroomFloor.receiveShadow = true;
    dealerGroup.add(showroomFloor);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(62, 2.2, 38), concreteMat);
    roof.position.set(0, 12.5, 0);
    roof.castShadow = true;
    dealerGroup.add(roof);

    // Neon trim ring on roof
    const trim = new THREE.Mesh(new THREE.BoxGeometry(62.4, 0.45, 38.4), neonMat);
    trim.position.set(0, 11.4, 0);
    dealerGroup.add(trim);

    // Glass front walls (open central walk-in arch)
    const glassLeft = new THREE.Mesh(new THREE.BoxGeometry(20, 11, 0.4), glassMat);
    glassLeft.position.set(-19, 5.8, 17);
    dealerGroup.add(glassLeft);
    const glassRight = new THREE.Mesh(new THREE.BoxGeometry(20, 11, 0.4), glassMat);
    glassRight.position.set(19, 5.8, 17);
    dealerGroup.add(glassRight);

    // Dealership glowing sign
    const signMesh = new THREE.Mesh(
      new THREE.BoxGeometry(36, 4.2, 0.6),
      new THREE.MeshStandardMaterial({
        map: this.createSignTexture('АВТОСАЛОН  •  АВТО И МОТО', '#0f172a', '#f8fafc', '#00d2ff'),
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.28,
      }),
    );
    signMesh.position.set(0, 15.6, 18.8);
    dealerGroup.add(signMesh);

    // Rotating showroom pedestals inside dealership
    for (const px of [-16, 0, 16]) {
      const ped = new THREE.Mesh(
        new THREE.CylinderGeometry(4.2, 4.6, 0.45, 24),
        new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.2, metalness: 0.3 }),
      );
      ped.position.set(px, 0.5, -2);
      dealerGroup.add(ped);
    }

    this.root.add(dealerGroup);
    // Solid back wall + front glass flanking walls (keeping central 18m entrance wide open!)
    this.physics.addStaticBox(0, 6, -82, 30, 6, 1.2);
    this.physics.addStaticBox(-19, 5.8, -47, 10, 5.5, 0.4);
    this.physics.addStaticBox(19, 5.8, -47, 10, 5.5, 0.4);
    this.physics.addStaticBox(-29, 6, -64, 0.8, 6, 17);
    this.physics.addStaticBox(29, 6, -64, 0.8, 6, 17);

    // Interactive Dealership Zone
    this.interactiveZones.push({
      id: 'zone-dealership',
      kind: 'dealership',
      label: '[E] 🚗 Автосалон',
      pos: { x: 0, y: 0.5, z: -42 },
      radius: 14,
    });

    // --- MAIN CUSTOMIZATION GARAGE (Right next to Dealership: x=54, z=-64) ---
    const garageGroup = new THREE.Group();
    garageGroup.position.set(54, 0, -64);
    const garageRoof = new THREE.Mesh(new THREE.BoxGeometry(28, 1.8, 28), concreteMat);
    garageRoof.position.set(0, 9.5, 0);
    garageRoof.castShadow = true;
    garageGroup.add(garageRoof);

    const garageSign = new THREE.Mesh(
      new THREE.BoxGeometry(24, 3.2, 0.5),
      new THREE.MeshStandardMaterial({
        map: this.createSignTexture('ТЮНИНГ-ГАРАЖ', '#0f172a', '#38bdf8', '#f59e0b'),
        emissive: 0x38bdf8,
        emissiveIntensity: 0.25,
      }),
    );
    garageSign.position.set(0, 11.8, 14);
    garageGroup.add(garageSign);

    // Glowing cyan drive-in bay pad
    const bayPad = new THREE.Mesh(
      new THREE.RingGeometry(5.5, 6.4, 32),
      new THREE.MeshBasicMaterial({ color: 0x00d2ff, side: THREE.DoubleSide }),
    );
    bayPad.rotation.x = -Math.PI / 2;
    bayPad.position.set(0, 0.12, 2);
    garageGroup.add(bayPad);
    this.root.add(garageGroup);

    this.interactiveZones.push({
      id: 'zone-garage-main',
      kind: 'garage',
      label: '[E] 🔧 Тюнинг',
      pos: { x: 54, y: 0.5, z: -62 },
      radius: 12,
    });

    // --- DOWNTOWN WAYFORT SKYLINE TOWERS ---
    const towerSpecs: [number, number, number, number, number, number][] = [
      // [x, z, w, h, d, colorHex]
      [-95, -90, 38, 92, 38, 0x334155],
      [-155, -80, 34, 68, 34, 0x475569],
      [115, -95, 42, 118, 42, 0x1e293b],
      [175, -85, 34, 78, 34, 0x334155],
      [-95, 90, 40, 84, 38, 0x1e293b],
      [95, 95, 38, 104, 38, 0x334155],
      [165, 115, 34, 66, 34, 0x475569],
      [-175, 130, 38, 72, 34, 0x334155],
      [95, -210, 36, 86, 36, 0x1e293b],
      [-105, -210, 36, 96, 36, 0x334155],
      [-175, -210, 32, 62, 32, 0x475569],
      [175, -210, 32, 74, 32, 0x334155],
    ];

    const streets = new Masonry();
    // Raised kerbs, crossings and stop bars at the main junctions.
    for (const z of [-160, 0, 220]) {
      for (const side of [-1, 1]) {
        for (let i = -6; i <= 6; i++) {
          streets.box(i * 1.52, 0.111, z + side * 14, 0.78, 0.024, 3.8, 0xf1eee2);
          streets.box(side * 14, 0.111, z + i * 1.52, 3.8, 0.024, 0.78, 0xf1eee2);
        }
        streets.box(side * 5.3, 0.111, z + side * 17, 9.8, 0.024, 0.38, 0xf1eee2);
        streets.box(side * 17, 0.111, z - side * 5.3, 0.38, 0.024, 9.8, 0xf1eee2);
      }
    }
    for (const side of [-1, 1]) {
      for (let z = -250; z < 210; z += 4) {
        if ([-160, 0, 220].some((c) => Math.abs(c - z) < 16)) continue;
        streets.box(side * 12.7, 0.05, z, 3.35, 0.14, 3.97, 0xa7a6a1);
        streets.box(side * 11.1, 0.09, z, 0.26, 0.18, 4, 0xd7d5c9);
      }
    }
    for (const [bx, bz, bw, bh, bd, col] of towerSpecs) {
      const frame = bh>90 ? 0xb5bfc4 : 0x746e67;
      for(const side of [-1,1]) {
        for(let i=-5;i<=5;i++) {
          streets.box(bx+i*bw/10,bh/2,bz+side*bd/2,.45,bh,1.1,frame);
          streets.box(bx+side*bw/2,bh/2,bz+i*bd/10,1.1,bh,.45,frame);
        }
        streets.box(bx,3,bz+side*bd/2,bw,6,.45,0x345060);
        streets.box(bx+side*bw/2,3,bz,.45,6,bd,0x345060);
      }
      streets.box(bx,6,bz,bw+3,.65,bd+3,frame);
      streets.box(bx,bh+4,bz,bw*.4,4,bd*.5,frame);
      streets.box(bx,bh+9,bz,.38,14,.38,0x454954);
      const bGroup = new THREE.Group();
      bGroup.position.set(bx, 0, bz);
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(bw, bh, bd),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.45, metalness: 0.35 }),
      );
      body.position.y = bh / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      bGroup.add(body);

      // Glowing glass window bands
      const bandCount = Math.floor(bh / 10);
      for (let i = 1; i < bandCount; i++) {
        const band = new THREE.Mesh(
          new THREE.BoxGeometry(bw + 0.35, 3.6, bd + 0.35),
          this.windowEmissiveMat,
        );
        band.position.y = i * 10;
        bGroup.add(band);
      }

      // Rooftop beacon
      const crown = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.72, 2.5, bd * 0.72), concreteMat);
      crown.position.y = bh + 1.25;
      bGroup.add(crown);

      this.root.add(bGroup);
      this.physics.addStaticBox(bx, bh / 2, bz, bw / 2, bh / 2, bd / 2);
    }
    streets.build(this.root);
  }

  private buildCircuitAndDragStrip() {
    // --- DRAG STRIP CHRISTMAS TREE & WALLS (-560, z=-260..360) ---
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.8 });
    for (const side of [-14, 14]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.0, 680), wallMat);
      wall.position.set(-560 + side, 1.0, 50);
      wall.receiveShadow = true;
      this.root.add(wall);
      this.physics.addStaticBox(-560 + side, 1.0, 50, 0.6, 1.0, 340);
    }

    // Drag Start Arch
    const arch = new THREE.Mesh(
      new THREE.BoxGeometry(28, 3.2, 1.2),
      new THREE.MeshStandardMaterial({
        map: this.createSignTexture('ДРАГ-СТРИП  •  400 М', '#18181b', '#facc15', '#ef4444'),
      }),
    );
    arch.position.set(-560, 8.5, -245);
    this.root.add(arch);

    // Christmas Tree light post
    const treePole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25, 0.3, 5.5, 10),
      new THREE.MeshStandardMaterial({ color: 0x18181b }),
    );
    treePole.position.set(-560, 2.75, -235);
    this.root.add(treePole);

    // --- DUTCH CIRCUIT RACEWAY GRANDSTAND & START GANTRY (-640, -480) ---
    const circuitArch = new THREE.Mesh(
      new THREE.BoxGeometry(24, 3.4, 1.2),
      new THREE.MeshStandardMaterial({
        map: this.createSignTexture('КОЛЬЦЕВОЙ АВТОДРОМ', '#0f172a', '#ffffff', '#f97316'),
      }),
    );
    circuitArch.position.set(-640, 8.2, -460);
    this.root.add(circuitArch);

    // Grandstand bleachers next to start straight
    const standMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });
    const stand = new THREE.Mesh(new THREE.BoxGeometry(14, 11, 70), standMat);
    stand.position.set(-668, 5.5, -480);
    stand.castShadow = true;
    this.root.add(stand);
    this.physics.addStaticBox(-668, 5.5, -480, 7, 5.5, 35);
  }

  private buildSuburbsAndMarinaAndAirport() {
    // --- SUBURBAN HOUSES & UTRECHT MAKELAAR ---
    const houseHubSign = new THREE.Mesh(
      new THREE.BoxGeometry(22, 3.4, 0.5),
      new THREE.MeshStandardMaterial({
        map: this.createSignTexture('КОТТЕДЖИ И ВИЛЛЫ', '#1e1b4b', '#e9d5ff', '#a855f7'),
      }),
    );
    houseHubSign.position.set(460, 8.5, -418);
    this.root.add(houseHubSign);

    this.interactiveZones.push({
      id: 'zone-houses-dealership',
      kind: 'houses_dealership',
      label: '[E] 🏠 Дома',
      pos: { x: 460, y: 0.5, z: -430 },
      radius: 14,
    });

    // Build stylized residential villas at every HOUSE_CATALOG plot
    for (const h of HOUSE_CATALOG) {
      const hg = new THREE.Group();
      hg.position.set(h.spawnPos.x, 0, h.spawnPos.z - 28);
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(30, 10, 18),
        new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 }),
      );
      wall.position.y = 5;
      wall.castShadow = true;
      hg.add(wall);

      const accent = new THREE.Mesh(
        new THREE.BoxGeometry(31, 1.4, 19),
        new THREE.MeshStandardMaterial({ color: h.accentColor, roughness: 0.35 }),
      );
      accent.position.y = 10.6;
      hg.add(accent);

      const driveway = new THREE.Mesh(
        new THREE.PlaneGeometry(46, 26),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.8 }),
      );
      driveway.rotation.x = -Math.PI / 2;
      driveway.position.set(0, 0.08, 18);
      hg.add(driveway);

      this.root.add(hg);
      this.physics.addStaticBox(h.spawnPos.x, 5, h.spawnPos.z - 28, 15, 5, 9);
    }

    // --- RIDGELINE MARINA & BOATS DEALERSHIP (SE: 740, 740) ---
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.85 });
    const pier = new THREE.Mesh(new THREE.BoxGeometry(18, 1.2, 130), woodMat);
    pier.position.set(740, 0.45, 815);
    pier.castShadow = true;
    this.root.add(pier);

    const boatSign = new THREE.Mesh(
      new THREE.BoxGeometry(24, 3.2, 0.5),
      new THREE.MeshStandardMaterial({
        map: this.createSignTexture('ПРИСТАНЬ  •  КАТЕРА', '#083344', '#67e8f9', '#06b6d4'),
      }),
    );
    boatSign.position.set(740, 7.5, 748);
    this.root.add(boatSign);

    this.interactiveZones.push({
      id: 'zone-boats-dealership',
      kind: 'boats_dealership',
      label: '[E] 🚤 Катера',
      pos: { x: 740, y: 0.5, z: 740 },
      radius: 15,
    });

    // --- LUCHTHAVEN SCHIPHOL HANGAR & CONTROL TOWER (0, 1200) ---
    this.airfield = new Airfield(this.root, this.physics, this.assets);
    this.physics.addStaticBox(46,21,1165,3,21,3);

    // Schiphol Air Traffic Control Tower
    const atcStem = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 3.2, 42, 12),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 }),
    );
    atcStem.position.set(46, 21, 1165);
    const atcCab = new THREE.Mesh(
      new THREE.CylinderGeometry(6.5, 4.2, 6, 12),
      new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, metalness: 0.3, roughness: 0.1, clearcoat: 1 }),
    );
    atcCab.position.set(46, 44, 1165);
    this.root.add(atcStem, atcCab);

    const airSign = new THREE.Mesh(
      new THREE.BoxGeometry(26, 3.2, 0.5),
      new THREE.MeshStandardMaterial({
        map: this.createSignTexture('АНГАР 01   •   F  ПОЛЁТ', '#1e1b4b', '#c7d2fe', '#818cf8'),
      }),
    );
    airSign.position.set(-100, 16, 1180.6);
    this.root.add(airSign);
    const terminalSign = new THREE.Mesh(new THREE.BoxGeometry(32,3.6,.3),
      new THREE.MeshStandardMaterial({map:this.createSignTexture('ВЫЛЕТЫ   /   DEPARTURES','#163047','#ffffff','#ffbf32')}));
    terminalSign.position.set(130,8.5,1169.5);
    this.root.add(terminalSign);

    this.interactiveZones.push({
      id: 'zone-aircraft-dealership',
      kind: 'aircraft_dealership',
      label: '[E] ✈️ Авиация',
      pos: { x: 0, y: 0.5, z: 1195 },
      radius: 16,
    });
  }

  private buildJobsAndRacePortals() {
    // Police HQ
    const policeSign = new THREE.Mesh(
      new THREE.BoxGeometry(20, 3.0, 0.5),
      new THREE.MeshStandardMaterial({
        map: this.createSignTexture('ШТАБ ПОЛИЦИИ', '#0f172a', '#60a5fa', '#2563eb'),
      }),
    );
    policeSign.position.set(-120, 8, 110);
    this.root.add(policeSign);
    this.interactiveZones.push({
      id: 'zone-police-hq',
      kind: 'police_hq',
      label: '[E] 🚓 В полицию',
      pos: { x: -120, y: 0.5, z: 110 },
      radius: 14,
    });

    // Outlaw Hideout
    const outlawSign = new THREE.Mesh(
      new THREE.BoxGeometry(20, 3.0, 0.5),
      new THREE.MeshStandardMaterial({
        map: this.createSignTexture('СКЛАД В ПОРТУ', '#2a0a0a', '#fca5a5', '#ef4444'),
      }),
    );
    outlawSign.position.set(660, 8, -120);
    this.root.add(outlawSign);
    this.interactiveZones.push({
      id: 'zone-outlaw-hideout',
      kind: 'outlaw_hideout',
      label: '[E] 💰 Сдать добычу',
      pos: { x: 660, y: 0.5, z: -120 },
      radius: 16,
    });

    // Interactive ATMs around Downtown & Coast for Outlaw Heists
    const atmPositions: Vec3Tuple[] = [
      { x: -34, y: 0.5, z: 26 },
      { x: 68, y: 0.5, z: 42 },
      { x: -140, y: 0.5, z: -140 },
      { x: 650, y: 0.5, z: 610 },
    ];
    const atmMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.5 });
    atmPositions.forEach((pos, idx) => {
      const kiosk = new THREE.Mesh(new THREE.BoxGeometry(1.8, 3.0, 1.4), atmMat);
      kiosk.position.set(pos.x, 1.5, pos.z);
      kiosk.castShadow = true;
      this.root.add(kiosk);
      this.interactiveZones.push({
        id: `atm-${idx}`,
        kind: 'atm',
        label: '[E] Взломать банкомат',
        pos,
        radius: 8,
      });
    });

    // Glowing Race Start Portals for all 6 permanent races
    const portalMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide });

    for (const race of RACE_CATALOG) {
      const beacon = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.5, 22, 20, 1, true), portalMat);
      beacon.position.set(race.startPos.x, race.startPos.y + 11, race.startPos.z);
      this.root.add(beacon);
      this.portalBeacons.push(beacon);

      const ring = new THREE.Mesh(new THREE.RingGeometry(5.2, 6.4, 28), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(race.startPos.x, race.startPos.y + 0.14, race.startPos.z);
      this.root.add(ring);

      this.interactiveZones.push({
        id: `race-portal-${race.id}`,
        kind: 'race',
        label: `[E] 🏁 ${race.name}`,
        pos: race.startPos,
        radius: 13,
        raceId: race.id,
      });
    }
  }

  private buildActionStuntsSpeedTrapsAndRings() {
    // --- 8 DRIVABLE GLOWING STUNT JUMP RAMPS (with real Rapier3D physics!) ---
    const rampTex = this.createSignTexture('>>>  ТРАМПЛИН  >>>', '#0f172a', '#f97316', '#00d2ff');
    const rampMat = new THREE.MeshStandardMaterial({ map: rampTex, roughness: 0.45, metalness: 0.25 });
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x00d2ff,
      emissive: 0x00d2ff,
      emissiveIntensity: 1.4,
    });

    const ramps: [number, number, number][] = [
      // [x, z, rotY] — right down Central Blvd, East/West Ave, Coast, Pier & Runway!
      [6, 130, 0],
      [-6, 330, 0],
      [140, -6, Math.PI / 2],
      [-140, 6, -Math.PI / 2],
      [380, -760, Math.PI / 2],
      [820, 140, 0],
      [420, 480, Math.PI / 2],
    ];

    const rampLen = 18;
    const rampPitch = 0.21;
    for (const [rx, rz, ry] of ramps) {
      const rg = new THREE.Group();
      rg.position.set(rx, 0, rz);
      rg.rotation.y = ry;

      const deck = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.7, rampLen), rampMat);
      deck.position.set(0, 1.55, 0);
      deck.rotation.x = -rampPitch;
      deck.castShadow = true;
      deck.receiveShadow = true;
      rg.add(deck);
      this.elevatedRoads.push(deck);

      for (const sx of [-4.4, 4.4]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.55, rampLen), railMat);
        rail.position.set(sx, 1.85, 0);
        rail.rotation.x = -rampPitch;
        rg.add(rail);
      }
      this.root.add(rg);
      this.physics.addStaticBox(rx, 1.55, rz, 4.25, 0.35, rampLen / 2, ry, -rampPitch, 0.95);
    }

    // --- 6 GLOWING SPEED TRAP CAMERA ARCHES (Metric KM/H!) ---
    const traps: { id: string; name: string; pos: Vec3Tuple; rotY: number; targetMph: number }[] = [
      { id: 'trap-blvd', name: 'Камера на проспекте', pos: { x: 0, y: 0.5, z: 240 }, rotY: 0, targetMph: 81 },
      { id: 'trap-ocean', name: 'Камера у канала', pos: { x: 260, y: 0.5, z: 0 }, rotY: Math.PI / 2, targetMph: 93 },
      { id: 'trap-north-hwy', name: 'Радар трассы A2', pos: { x: 160, y: 0.5, z: -760 }, rotY: Math.PI / 2, targetMph: 143 },
      { id: 'trap-east-hwy', name: 'Радар трассы A4', pos: { x: 820, y: 0.5, z: -180 }, rotY: 0, targetMph: 149 },
      { id: 'trap-coast', name: 'Радар на набережной', pos: { x: 320, y: 0.5, z: 820 }, rotY: Math.PI / 2, targetMph: 118 },
      { id: 'trap-molendam-n206', name: 'Радар N206 — Западный городок', pos: { x: -1060, y: 0.5, z: 0 }, rotY: Math.PI / 2, targetMph: 93 },
    ];

    const archMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.65, roughness: 0.35 });
    for (const t of traps) {
      const tg = new THREE.Group();
      tg.position.set(t.pos.x, 0, t.pos.z);
      tg.rotation.y = t.rotY;

      for (const sx of [-13, 13]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.9, 9.5, 0.9), archMat);
        post.position.set(sx, 4.75, 0);
        post.castShadow = true;
        tg.add(post);
      }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(27, 1.3, 1.1), archMat);
      beam.position.set(0, 9.2, 0);
      tg.add(beam);

      const flashMat = new THREE.MeshStandardMaterial({
        color: 0x00d2ff,
        emissive: 0x00d2ff,
        emissiveIntensity: 1.8,
      });
      const flashStrip = new THREE.Mesh(new THREE.BoxGeometry(24, 0.45, 1.22), flashMat);
      flashStrip.position.set(0, 8.6, 0);
      tg.add(flashStrip);

      const targetKmh = Math.round(t.targetMph * 1.60934);
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(14, 2.2, 0.35),
        new THREE.MeshStandardMaterial({
          map: this.createSignTexture(`РАДАР  •  ${targetKmh} КМ/Ч`, '#082f49', '#38bdf8', '#00d2ff'),
        }),
      );
      board.position.set(0, 10.7, 0);
      tg.add(board);

      this.root.add(tg);
      this.speedTraps.push({
        id: t.id,
        name: t.name,
        pos: t.pos,
        radius: 15,
        targetMph: t.targetMph,
        cooldownUntil: 0,
        flashMesh: flashStrip,
      });
    }

    for (const mesh of this.elevatedRoads) mesh.updateWorldMatrix(true,false);

    // Cash rings must clear the driving surface even at the bottom of their bob.
    const ringCoords: Vec3Tuple[] = [
      { x: 0, y: 2.0, z: 75 },
      { x: 6, y: 4.8, z: 146 },    // Floating right at apex of Downtown stunt jump!
      { x: 0, y: 2.0, z: 290 },
      { x: 0, y: 7.4, z: 595 },    // High over Wayfort Drawbridge crest!
      { x: 110, y: 2.0, z: 0 },
      { x: -110, y: 2.0, z: 0 },
      { x: 240, y: 2.0, z: -120 },
      { x: -240, y: 2.0, z: 120 },
      { x: -340, y: 2.0, z: -760 },
      { x: 0, y: 2.0, z: -760 },
      { x: 460, y: 2.0, z: -760 },
      { x: 820, y: 2.0, z: -340 },
      { x: 820, y: 2.0, z: 260 },
      { x: 640, y: 2.0, z: 620 },  // Car Meet Plaza
      { x: 480, y: 2.0, z: -480 }, // Suburbs
      { x: -560, y: 2.0, z: 40 },  // Drag Strip
      { x: -490, y: 2.0, z: -720 },// Circuit apex
      ...(this.dutchTownData?.cashRingCoords ?? []),
    ];

    const ringGeo = new THREE.TorusGeometry(2.1, 0.21, 12, 48);
    const clearance = ringGeo.parameters.radius + ringGeo.parameters.tube + this.ringBob + .18;
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.36,
      metalness: 0.78,
      roughness: 0.18,
    });

    ringCoords.forEach((pos, idx) => {
      const surface = Math.max(.15,this.roadHeight(pos.x,pos.z));
      pos.y = Math.max(pos.y, surface + clearance);
      const mesh = new THREE.Mesh(ringGeo, ringMat);
      mesh.position.set(pos.x, pos.y, pos.z);
      this.root.add(mesh);
      this.cashRings.push({
        id: `ring-${idx}`,
        pos,
        value: 2500,
        mesh,
        respawnAt: 0,
      });
    });
  }

  /**
   * Authentic Netherlands Landscape:
   *  - Amsterdam Stepped-Gable Brick Canal Houses (Grachtenpanden) + Shimmering Canal (Herengracht)
   *  - 6 Rotating Dutch Windmills (Leiden / Kinderdijk Molens) with spinning 4-blade wooden sails
   *  - Vibrant Striped Keukenhof Tulip Fields (Bollenstreek)
   *  - Utrecht Gothic Domtoren Spire (112m landmark!)
   */
  private buildDutchLandmarksCanalsWindmillsTulips() {
    // 1. AMSTERDAM SHIMMERING CANAL (Herengracht) running along x = -34 & x = 34 south of Town Square
    const canalMat = new THREE.MeshPhysicalMaterial({
      color: 0x0369a1,
      roughness: 0.14,
      metalness: 0.15,
      clearcoat: 0.9,
    });
    const brickQuayMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.85 });
    for (const cx of [-34, 34]) {
      const water = new THREE.Mesh(new THREE.PlaneGeometry(11, 210), canalMat);
      water.rotation.x = -Math.PI / 2;
      water.position.set(cx, 0.05, 345);
      this.root.add(water);
      for (const wallSide of [-6, 6]) {
        const quay = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 210), brickQuayMat);
        quay.position.set(cx + wallSide, 0.35, 345);
        this.root.add(quay);
        this.physics.addStaticBox(cx + wallSide, 0.55, 345, 0.45, 0.55, 105);
      }
    }

    // 2. ICONIC AMSTERDAM STEPPED-GABLE CANAL HOUSES (Grachtenpanden!) lining both canals
    const dutchColors = [0x9a3412, 0x1e3a5f, 0x14532d, 0x78350f, 0xb45309, 0x7f1d1d, 0x312e81];
    const whiteTrim = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
    const winGlass = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2, metalness: 0.4 });

    for (let i = 0; i < 16; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const z = 252 + Math.floor(i / 2) * 22;
      const x = side * 49;
      const w = 11;
      const h = 15 + (i % 3) * 3.5;
      const d = 12;

      const house = new THREE.Group();
      house.position.set(x, 0, z);
      const brick = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshStandardMaterial({ color: dutchColors[i % dutchColors.length], roughness: 0.72 }),
      );
      brick.position.y = h / 2;
      brick.castShadow = true;
      house.add(brick);

      // Iconic White Stepped Dutch Gable Roofline (Trapgevel!)
      for (let step = 0; step < 3; step++) {
        const sw = w - step * 2.8;
        const cap = new THREE.Mesh(new THREE.BoxGeometry(sw, 1.4, d * 0.85), whiteTrim);
        cap.position.y = h + 0.7 + step * 1.3;
        house.add(cap);
      }

      // Tall narrow Dutch windows with crisp white mullions facing the canal
      const faceX = -side * (w / 2 + 0.08);
      for (let fy = 4; fy < h - 1.5; fy += 4.2) {
        for (const fz of [-3.2, 0, 3.2]) {
          const frame = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.7, 1.8), whiteTrim);
          frame.position.set(faceX, fy, fz);
          const pane = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.2, 1.35), winGlass);
          pane.position.set(faceX, fy, fz);
          house.add(frame, pane);
        }
      }
      this.root.add(house);
      this.physics.addStaticBox(x, h / 2, z, w / 2, h / 2, d / 2);
    }

    // 3. SIX ROTATING DUTCH WINDMILLS (LEIDEN & KINDERDIJK MOLENS!)
    const millSpots: [number, number, number][] = [
      [1428, -124, -1.2],
      [-165, 360, 0.4],
      [-230, 420, 0.55],
      [185, 385, -0.4],
      [-340, -180, 0.8],
      [330, -240, -0.7],
      [390, 620, -0.3],
    ];
    const thatchMat = new THREE.MeshStandardMaterial({ color: 0x785a3a, roughness: 0.9 });
    const baseBrickMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.82 });
    const woodSailMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.6 });
    const sailTimberMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.8 });

    for (const [mx, mz, ry] of millSpots) {
      const mill = new THREE.Group();
      mill.position.set(mx, 0, mz);
      mill.rotation.y = ry;

      const base = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.8, 6, 8), baseBrickMat);
      base.position.y = 3;
      base.castShadow = true;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 5.4, 15, 8), thatchMat);
      body.position.y = 13.5;
      body.castShadow = true;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(4.1, 4.5, 8), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
      cap.position.y = 23.2;

      const rotor = new THREE.Group();
      rotor.position.set(0, 19.5, 4.4);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 1.4, 10), sailTimberMat);
      hub.rotation.x = Math.PI / 2;
      rotor.add(hub);

      for (let b = 0; b < 4; b++) {
        const armGrp = new THREE.Group();
        armGrp.rotation.z = (b * Math.PI) / 2;
        const spar = new THREE.Mesh(new THREE.BoxGeometry(0.38, 14.5, 0.35), sailTimberMat);
        spar.position.y = 7.25;
        const cloth = new THREE.Mesh(new THREE.BoxGeometry(2.3, 12.2, 0.12), woodSailMat);
        cloth.position.set(1.15, 7.6, 0.08);
        armGrp.add(spar, cloth);
        rotor.add(armGrp);
      }

      mill.add(base, body, cap, rotor);
      this.root.add(mill);
      this.windmillBlades.push(rotor);
      this.physics.addStaticBox(mx, 10, mz, 5.5, 10, 5.5);
    }

    // 4. VIBRANT STRIPED KEUKENHOF / LEIDEN TULIP FIELDS (BOLLENSTREEK!)
    const tulipPalette = [0xe11d48, 0xfacc15, 0xf97316, 0xec4899, 0xa855f7, 0xef4444];
    const tulipZones: [number, number][] = [
      [1446, -226],
      [-340, 360],
      [280, 380],
      [-380, -340],
      [340, -640],
    ];
    for (const [tx, tz] of tulipZones) {
      for (let strip = 0; strip < 8; strip++) {
        const row = new THREE.Mesh(
          new THREE.BoxGeometry(110, 0.35, 9),
          new THREE.MeshStandardMaterial({
            color: tulipPalette[strip % tulipPalette.length],
            roughness: 0.78,
          }),
        );
        row.position.set(tx, 0.18, tz + strip * 11.5);
        row.receiveShadow = true;
        this.root.add(row);
      }
    }

    // 5. UTRECHT GOTHIC DOMTOREN SPIRE LANDMARK (x=420, z=-575)
    const dom = new THREE.Group();
    dom.position.set(420, 0, -575);
    const domBrick = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.78 });
    const domStone = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.65 });
    const t1 = new THREE.Mesh(new THREE.BoxGeometry(16, 42, 16), domBrick);
    t1.position.y = 21;
    t1.castShadow = true;
    const t2 = new THREE.Mesh(new THREE.BoxGeometry(12.5, 30, 12.5), domBrick);
    t2.position.y = 57;
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.8, 22, 8), domStone);
    lantern.position.y = 83;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(5.6, 18, 8), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
    spire.position.y = 103;
    dom.add(t1, t2, lantern, spire);
    this.root.add(dom);
    this.physics.addStaticBox(420, 21, -575, 8, 21, 8);
  }

  private buildRichCityBlocksAndFerrisWheel() {
    // --- DENSE DOWNTOWN MID-RISES, COLORFUL STOREFRONTS & BILLBOARDS ---
    const palette = [0x1e293b, 0x334155, 0x475569, 0x293548, 0x3b485c, 0x4b5563];
    const awningColors = [0x0ea5e9, 0xf97316, 0x10b981, 0xec4899, 0x8b5cf6, 0xfacc15];
    const extraBlocks: [number, number, number, number, number][] = [
      // [x, z, w, h, d] — filling empty Downtown & avenue corners cleanly outside roads!
      [-55, -190, 28, 38, 28],
      [55, -190, 30, 44, 28],
      [-55, 165, 32, 34, 30],
      [55, 165, 32, 42, 30],
      [-145, 55, 34, 48, 32],
      [145, 55, 36, 52, 32],
      [-145, -195, 30, 36, 28],
      [145, -195, 30, 40, 28],
      [-210, -90, 28, 56, 30],
      [210, -90, 28, 62, 30],
      [-210, 80, 30, 46, 28],
      [210, 80, 30, 50, 28],
      [-295, -120, 36, 34, 34],
      [-295, 120, 36, 38, 34],
      [295, -120, 38, 44, 36],
      [295, 120, 38, 36, 36],
      [295, 290, 34, 32, 34],
      [-295, 290, 34, 28, 34],
      [120, 310, 32, 34, 30],
      [-120, 310, 32, 30, 30],
      [340, 360, 30, 26, 28],
      [420, 360, 28, 22, 28],
      [350, -340, 34, 26, 30],
      [560, -340, 32, 24, 30],
      [680, -340, 34, 28, 30],
      [680, -610, 32, 22, 30],
      [-350, 120, 30, 24, 30],
      [-430, 120, 30, 20, 30],
    ];

    const details = new Masonry();
    extraBlocks.forEach(([bx, bz, bw, bh, bd], idx) => {
      const grp = new THREE.Group();
      grp.position.set(bx, 0, bz);
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(bw, bh, bd),
        new THREE.MeshStandardMaterial({ color: palette[idx % palette.length], roughness: 0.55, metalness: 0.25 }),
      );
      body.position.y = bh / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      grp.add(body);

      // Street-level colorful storefront awning
      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(bw + 1.4, 1.2, bd + 1.4),
        new THREE.MeshStandardMaterial({ color: awningColors[idx % awningColors.length], roughness: 0.4 }),
      );
      awning.position.y = 5.5;
      grp.add(awning);

      const trim = [0xd8c6ab, 0x899597, 0x995638, 0xdddcd5][idx % 4];
      details.box(bx, 0.08, bz, bw + 4, 0.14, bd + 4, 0x999995);
      details.box(bx, bh, bz, bw + 1, 0.75, bd + 1, trim);
      details.box(bx, bh + 1.6, bz, bw * 0.54, 3, bd * 0.6, 0x536170);
      for (let j = 0; j < 3; j++) details.box(bx - 5 + j * 4, bh + 3.6, bz, 3, 1, 4, 0x9ca5a6);
      for (const side of [-1, 1]) {
        for (let i = -4; i <= 4; i++) {
          details.box(bx + (i * bw) / 8, bh / 2, bz + (side * bd) / 2, 0.67, bh, 0.86, trim);
          details.box(bx + (side * bw) / 2, bh / 2, bz + (i * bd) / 8, 0.86, bh, 0.67, trim);
        }
        details.box(bx, 2.4, bz + (side * bd) / 2, bw, 4.6, 0.38, 0x244555);
        details.box(bx + (side * bw) / 2, 2.4, bz, 0.38, 4.6, bd, 0x244555);
        details.box(bx, 4.4, bz + side * (bd / 2 + 1), 7, 0.26, 2.6, trim);
        for (const j of [-1, 1])
          details.box(bx + j * 1.14, 2, bz + side * (bd / 2 + 0.24), 2.13, 4, 0.2, 0x62899b);
      }
      // Window strips
      for (let wy = 11; wy < bh - 3; wy += 8) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.3, 2.8, bd + 0.3), this.windowEmissiveMat);
        win.position.y = wy;
        grp.add(win);
      }

      this.root.add(grp);
      this.physics.addStaticBox(bx, bh / 2, bz, bw / 2, bh / 2, bd / 2);
    });

    details.build(this.root);

    // --- VIBRANT ROADSIDE DUTCH BILLBOARDS ---
    const billboards: [number, number, number, string, string, string][] = [
      [-28, 95, 0.35, 'ГОРОДСКОЙ ТЮНИНГ  •  ТУРБО', '#0f172a', '#f97316'],
      [28, 205, -0.35, 'СПРИНТ ЧЕРЕЗ МОСТ  •  €47 000', '#1e1b4b', '#facc15'],
      [-28, 395, 0.3, 'НАБЕРЕЖНАЯ  •  АВТОСХОДКА', '#083344', '#ec4899'],
      [260, -28, 0, 'АВТОСАЛОН  •  СУПЕРКАРЫ', '#0f172a', '#00d2ff'],
    ];
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.4 });
    for (const [bx, bz, ry, text, bg, accent] of billboards) {
      const bgGrp = new THREE.Group();
      bgGrp.position.set(bx, 0, bz);
      bgGrp.rotation.y = ry;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 10, 8), poleMat);
      post.position.y = 5;
      bgGrp.add(post);
      const panel = new THREE.Mesh(
        new THREE.BoxGeometry(16, 4.4, 0.5),
        new THREE.MeshStandardMaterial({
          map: this.createSignTexture(text, bg, '#ffffff', accent),
          emissive: accent,
          emissiveIntensity: 0.22,
        }),
      );
      panel.position.y = 11.2;
      bgGrp.add(panel);
      this.root.add(bgGrp);
    }

    // --- INTERSECTION TRAFFIC LIGHT GANTRIES IN DOWNTOWN ---
    const intersections: [number, number][] = [
      [0, 0],
      [0, 220],
      [0, -160],
      [240, 0],
      [-240, 0],
    ];
    for (const [ix, iz] of intersections) {
      for (const [ox, oz] of [
        [13, 13],
        [-13, -13],
      ]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 7.2, 8), poleMat);
        post.position.set(ix + ox, 3.6, iz + oz);
        this.root.add(post);
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(0.65, 1.65, 0.55),
          new THREE.MeshStandardMaterial({ color: 0x09090b }),
        );
        box.position.set(ix + ox * 0.72, 6.8, iz + oz);
        this.root.add(box);
        const greenDot = new THREE.Mesh(
          new THREE.SphereGeometry(0.16, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0x22c55e }),
        );
        greenDot.position.set(ix + ox * 0.72, 6.35, iz + oz + (oz > 0 ? -0.3 : 0.3));
        this.root.add(greenDot);
      }
    }

    // --- SPINNING RIDGELINE PIER FERRIS WHEEL LANDMARK (660, 710) ---
    const fwGroup = new THREE.Group();
    fwGroup.position.set(660, 0, 710);
    const fwMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.45, roughness: 0.3 });
    for (const legX of [-9, 9]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.9, 34, 8), fwMat);
      leg.position.set(legX * 0.5, 15, 0);
      leg.rotation.z = legX > 0 ? 0.26 : -0.26;
      fwGroup.add(leg);
    }
    this.ferrisWheelRotor = new THREE.Group();
    this.ferrisWheelRotor.position.set(0, 30, 0);
    const wheelRim = new THREE.Mesh(
      new THREE.TorusGeometry(22, 0.65, 10, 32),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.7 }),
    );
    this.ferrisWheelRotor.add(wheelRim);
    const podColors = [0xef4444, 0xfacc15, 0x22c55e, 0x00d2ff, 0xa855f7, 0xf97316];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.35, 44, 0.35), fwMat);
      spoke.rotation.z = a;
      this.ferrisWheelRotor.add(spoke);
      const pod = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 2.2, 2.4),
        new THREE.MeshStandardMaterial({
          color: podColors[i % podColors.length],
          emissive: podColors[i % podColors.length],
          emissiveIntensity: 0.35,
        }),
      );
      pod.position.set(Math.cos(a) * 22, Math.sin(a) * 22, 0);
      this.ferrisWheelRotor.add(pod);
    }
    fwGroup.add(this.ferrisWheelRotor);
    this.root.add(fwGroup);

    // --- 26 ENTERABLE PARKED CARS ALL OVER THE CITY (Walk up & press [F / E] to drive ANY of them!) ---
    const parkedSpots: [number, number, number, number, string, string][] = [
      // [x, z, rotY, glowColor, glbUrl, specId]
      // Dealership & Showroom plaza
      [-18, -32, 0.3, 0xef4444, 'assets/models/vehicles/ferrari.glb', 'scuderia-458-italia'],
      [-26, -32, 0.3, 0x06b6d4, 'assets/models/kenney-cars/race-future.glb', 'angelholm-jesko-apex'],
      [22, -32, -0.3, 0xfacc15, 'assets/models/kenney-cars/race.glb', 'stuttgart-911-gt'],
      [30, -32, -0.3, 0xa855f7, 'assets/models/kenney-cars/suv-luxury.glb', 'sierra-titan-suv'],
      [42, -32, -0.25, 0xf97316, 'assets/models/kenney-racing/vehicle-motorcycle.glb', 'apex-moto-rr'],
      // Main Boulevard near Spawn & Plaza
      [-14, 16, 0, 0x38bdf8, 'assets/models/kenney-cars/sedan-sports.glb', 'bavaria-m4-sedan'],
      [-14, 28, 0, 0xfacc15, 'assets/models/kenney-cars/taxi.glb', 'wayfort-yellow-cab'],
      [14, 24, Math.PI, 0x22c55e, 'assets/models/kenney-cars/hatchback-sports.glb', 'wayfort-civic-rs'],
      [14, 52, Math.PI, 0xef4444, 'assets/models/kenney-cars/suv.glb', 'sierra-titan-suv'],
      [-14, 62, 0, 0xec4899, 'assets/models/vehicles/ferrari.glb', 'scuderia-458-italia'],
      // Outside Café & Bank & Hospital
      [-50, 114, 0, 0x34d399, 'assets/models/kenney-cars/taxi.glb', 'wayfort-yellow-cab'],
      [-48, 32, Math.PI, 0x6366f1, 'assets/models/kenney-cars/sedan.glb', 'bavaria-m4-sedan'],
      [56, 32, Math.PI, 0xef4444, 'assets/models/kenney-cars/ambulance.glb', 'brookhaven-ambulance'],
      // Police & Fire Station fleet!
      [-54, -118, 0, 0x3b82f6, 'assets/models/kenney-cars/police.glb', 'wayfort-interceptor'],
      [-46, -118, 0, 0x2563eb, 'assets/models/kenney-cars/police.glb', 'wayfort-interceptor'],
      [54, -118, 0, 0xf97316, 'assets/models/kenney-cars/firetruck.glb', 'brookhaven-firetruck'],
      // Canal Promenade, School & Park
      [-14, 152, 0, 0xf59e0b, 'assets/models/kenney-cars/delivery.glb', 'wayfort-trail-rig'],
      [14, 175, Math.PI, 0x38bdf8, 'assets/models/kenney-cars/van.glb', 'sierra-titan-suv'],
      [118, 184, 0, 0xfacc15, 'assets/models/kenney-cars/hatchback-sports.glb', 'wayfort-civic-rs'],
      // Port Car Meet & Marina showcase!
      [642, 608, 0.2, 0xec4899, 'assets/models/kenney-cars/race-future.glb', 'angelholm-jesko-apex'],
      [652, 608, 0.1, 0x22c55e, 'assets/models/kenney-cars/sedan-sports.glb', 'bavaria-m4-sedan'],
      [662, 608, -0.1, 0xf97316, 'assets/models/kenney-cars/hatchback-sports.glb', 'wayfort-civic-rs'],
      [672, 608, -0.2, 0xef4444, 'assets/models/vehicles/ferrari.glb', 'scuderia-458-italia'],
      // Airport Runway Hangar
      [-28, 1214, Math.PI / 2, 0x38bdf8, 'assets/models/kenney-cars/race.glb', 'stuttgart-911-gt'],
      ...(this.dutchTownData?.parkedCarSpots ?? []),
    ];
    parkedSpots.forEach(([px, pz, ry, col, glbUrl, specId], idx) => {
      const car = new THREE.Group();
      car.position.set(px, 0.06, pz);
      car.rotation.y = ry;
      const glow = new THREE.Mesh(
        new THREE.PlaneGeometry(2.5, 4.9),
        new THREE.MeshBasicMaterial({ color: 0x10141b, transparent: true, opacity: .25, depthWrite: false }),
      );
      glow.rotation.x = -Math.PI / 2;
      glow.position.y = 0.05;

      this.root.add(car);

      const parkedBody = this.physics.addStaticBox(px, 0.8, pz, 1.05, 0.8, 2.25, ry);
      this.parkedCars.push({
        id: `parked-${idx}-${specId}`,
        specId,
        pos: { x: px, y: 0.5, z: pz },
        heading: ry,
        group: car,
        colliderBody: parkedBody,
      });

      // Keep interaction and collider state on the parent, independent of visual LOD.
      const lod = new THREE.LOD();
      car.add(lod);
      const addModel = (model: THREE.Group, distance: number) => {
        const level = new THREE.Group();
        level.add(model, glow.clone());
        lod.addLevel(level, distance, 0.1);
      };
      const exotic = glbUrl.includes('ferrari.glb');
      const distantUrl = exotic ? 'assets/models/kenney-cars/race.glb' : glbUrl;
      this.assets.loadClonedScene(distantUrl, { detailedWheels: false }).then((model) => {
        if (!model) return;
        model.scale.setScalar(1.7);
        addModel(model, exotic ? 24 : 0);
        lod.addLevel(new THREE.Group(), 350, 0.05);
      });
      if (exotic) {
        this.assets.loadClonedScene(glbUrl).then((model) => {
          if (!model) return;
          model.rotation.y = Math.PI;
          addModel(model, 0);
        });
      }
    });

    // --- PINE FOREST HILLS & COASTAL BEACH UMBRELLAS (InstancedMesh) ---
    const pineSpots: [number, number][] = [];
    for (let i = 0; i < 160; i++) {
      const a = (i * 2.399) % (Math.PI * 2);
      const r = 340 + (i % 9) * 65;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r - 180;
      if (Math.abs(x) < 280 && Math.abs(z) < 280) continue; // Keep Downtown clear
      if (z > 490) continue; // Keep beach/ocean clear
      if (Math.abs(x - -560) < 35) continue; // Keep Drag Strip clear
      if (Math.abs(x) < 28 || Math.abs(z) < 28) continue;
      pineSpots.push([x, z]);
    }
    const pTrunk = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.35, 0.55, 5.5, 6),
      new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 }),
      pineSpots.length,
    );
    const pCone = new THREE.InstancedMesh(
      new THREE.ConeGeometry(3.4, 11, 7),
      new THREE.MeshStandardMaterial({ color: 0x1e5631, roughness: 0.85 }),
      pineSpots.length,
    );
    const dummy = new THREE.Object3D();
    pineSpots.forEach(([x, z], i) => {
      const s = 0.8 + (i % 5) * 0.16;
      dummy.position.set(x, 2.75 * s, z);
      dummy.rotation.set(0, i, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      pTrunk.setMatrixAt(i, dummy.matrix);
      dummy.position.set(x, 8.2 * s, z);
      dummy.updateMatrix();
      pCone.setMatrixAt(i, dummy.matrix);
    });
    this.root.add(pTrunk, pCone);
  }

  private buildStreetLifeCloudsAndPlayBalls() {
    // 1. Fluffy Drifting Sky Clouds for realistic daylight depth!
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0.0 });
    for (let i = 0; i < 24; i++) {
      const cg = new THREE.Group();
      const puffs = 3 + (i % 3);
      for (let p = 0; p < puffs; p++) {
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(9 + (p % 2) * 4, 1), cloudMat);
        puff.scale.set(1.5, 0.65, 1.1);
        puff.position.set((p - 1) * 11, (p % 2) * 2.5, (p % 3 - 1) * 4);
        cg.add(puff);
      }
      cg.position.set(-1950 + (i * 233) % 3300, 125 + (i % 5) * 24, -850 + ((i * 257) % 1700));
      this.root.add(cg);
      this.clouds.push({ group: cg, speed: 3.5 + (i % 4) * 1.4 });
    }

    // 2. Realistic Bus Stops along main avenues
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.4 });
    const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.45, roughness: 0.1 });
    const benchMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.65 });
    const busStops: [number, number, number][] = [
      [-15, 76, 0],
      [15, 76, Math.PI],
      [-15, -72, 0],
      [15, 192, Math.PI],
    ];
    for (const [bx, bz, ry] of busStops) {
      const bs = new THREE.Group();
      bs.position.set(bx, 0, bz);
      bs.rotation.y = ry;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 5.2), frameMat);
      roof.position.set(0, 2.9, 0);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.8, 5.0), glassMat);
      back.position.set(-1.0, 1.4, 0);
      const bench = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.52, 3.6), benchMat);
      bench.position.set(-0.5, 0.45, 0);
      const post1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.9, 0.14), frameMat);
      post1.position.set(0.9, 1.45, -2.3);
      const post2 = post1.clone();
      post2.position.set(0.9, 1.45, 2.3);
      bs.add(roof, back, bench, post1, post2);
      this.root.add(bs);
    }

    // 3. Outdoor Café Umbrella Terraces & Street Bicycles!
    const umbrellaColors = [0xef4444, 0x0ea5e9, 0x10b981, 0xf59e0b];
    const cafeSpots: [number, number][] = [
      [-51, 108],
      [-51, 115],
      [-26, 40],
      [26, 40],
    ];
    cafeSpots.forEach(([tx, tz], i) => {
      const grp = new THREE.Group();
      grp.position.set(tx, 0, tz);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.9, 8), frameMat);
      pole.position.y = 1.45;
      const canopy = new THREE.Mesh(
        new THREE.ConeGeometry(2.0, 0.75, 8),
        new THREE.MeshStandardMaterial({ color: umbrellaColors[i % umbrellaColors.length], roughness: 0.75 }),
      );
      canopy.position.y = 2.95;
      const table = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 0.95, 0.1, 12),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }),
      );
      table.position.y = 0.9;
      grp.add(pole, canopy, table);
      this.root.add(grp);
    });

    // Cute RIDEABLE 3D Dutch Bicycles along sidewalks, canals & right outside your home! (Press [F / E] to ride!)
    const bikeColors = [0xef4444, 0x3b82f6, 0xfacc15, 0x22c55e, 0xec4899];
    const bikeSpots: [number, number, number][] = [
      [-18, 8, 0.4],
      [-18, 11, 0.5],
      [18, 12, -0.4],
      [35, 119, 0.1],
      [-52, 99, 0.8],
      [-21, 185, 0.2],
      [21, 195, -0.3],
      ...(this.dutchTownData?.bikeSpots ?? []),
    ];
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
    const leatherMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.65 });
    const basketMat = new THREE.MeshStandardMaterial({ color: 0xd4a373, roughness: 0.82 });
    bikeSpots.forEach(([x, z, ry], i) => {
      const b = new THREE.Group();
      b.position.set(x, 0, z);
      b.rotation.y = ry;
      const bMat = new THREE.MeshStandardMaterial({ color: bikeColors[i % bikeColors.length], roughness: 0.35, metalness: 0.4 });
      for (const wz of [-0.6, 0.6]) {
        const w = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.045, 8, 16), wheelMat);
        w.rotation.y = Math.PI / 2;
        w.position.set(0, 0.36, wz);
        b.add(w);
      }
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.32, 1.1), bMat);
      frame.position.set(0, 0.64, 0);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.07, 0.3), leatherMat);
      seat.position.set(0, 0.94, -0.24);
      const handlebar = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.06, 0.06), frameMat);
      handlebar.position.set(0, 1.08, 0.42);
      const basket = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.24), basketMat);
      basket.position.set(0, 0.92, 0.56);
      b.add(frame, seat, handlebar, basket);
      this.root.add(b);

      this.parkedCars.push({
        id: `parked-bike-${i}`,
        specId: 'amsterdam-city-bike',
        pos: { x, y: 0.5, z },
        heading: ry,
        group: b,
      });
    });

    // 4. Giant Bouncy Colorful Playground Balls you can kick on foot or bump with cars!
    const ballDefs: [number, number, number, number][] = [
      [-24, 52, 1.15, 0xec4899],
      [24, 56, 1.15, 0x38bdf8],
      [42, 134, 0.95, 0xfacc15],
      [148, 192, 1.25, 0x22c55e],
    ];
    for (const [bx, bz, r, hex] of ballDefs) {
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(r, 16, 14),
        new THREE.MeshStandardMaterial({ color: hex, roughness: 0.35, metalness: 0.1 }),
      );
      ball.position.set(bx, r + 0.05, bz);
      ball.castShadow = true;
      this.root.add(ball);
      this.bouncyBalls.push({ mesh: ball, vel: new THREE.Vector3(), radius: r });
    }
  }

  private buildInstancedNatureAndLamps() {
    // California Palm Trees lining boulevards, coast, and highway (InstancedMesh = 2 draw calls!)
    const candidates: [number, number][] = [];
    for (let z = -660; z <= 480; z += 55) {
      if (Math.abs(z) < 90) continue;
      candidates.push([-17, z], [17, z]);
    }
    for (let x = -740; x <= 740; x += 65) {
      if (Math.abs(x) < 100) continue;
      candidates.push([x, -17], [x, 17]);
      candidates.push([x, 515]); // Beachfront palms!
    }
    for (let i = -700; i <= 700; i += 48) {
      candidates.push([i, -783]);
      if (i < 500) candidates.push([-843, i], [840, i]);
    }
    const palmSpots = candidates.filter(([x, z]) => clearOfRoads(x, z, 5.5));

    const trunkGeo = new THREE.CylinderGeometry(0.28, 0.48, 10.5, 7);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c5c3e, roughness: 0.9 });
    const crownGeo = new THREE.DodecahedronGeometry(3.4, 0);
    crownGeo.scale(1.3, 0.48, 1.3);
    const crownMat = new THREE.MeshStandardMaterial({ color: 0x2e8b57, roughness: 0.8 });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, palmSpots.length);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, palmSpots.length);
    trunks.name = 'Roadside palms';
    trunks.castShadow = true;
    crowns.castShadow = true;

    const dummy = new THREE.Object3D();
    palmSpots.forEach(([x, z], idx) => {
      const s = 0.85 + ((idx * 37) % 10) * 0.04;
      dummy.position.set(x, 5.2 * s, z);
      dummy.rotation.set(0, idx * 1.1, 0.04 * (idx % 2 === 0 ? 1 : -1));
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      trunks.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(x, 10.6 * s, z);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      crowns.setMatrixAt(idx, dummy.matrix);
    });
    this.root.add(trunks, crowns);

    // Streetlamps along Downtown & Highways (InstancedMesh)
    const lampCandidates: [number, number][] = [];
    for (let x = -760; x <= 760; x += 80) {
      lampCandidates.push([x, -742], [x, 802]);
    }
    for (let z = -680; z <= 740; z += 80) {
      lampCandidates.push([-802, z], [802, z]);
    }
    for (let z = -220; z <= 220; z += 44) {
      lampCandidates.push([-14, z], [14, z]);
    }

    const lampSpots = lampCandidates.filter(([x, z]) => clearOfRoads(x, z, 1));
    const poleGeo = new THREE.CylinderGeometry(0.14, 0.2, 8.5, 6);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.4 });
    const bulbGeo = new THREE.SphereGeometry(0.45, 8, 8);

    const poles = new THREE.InstancedMesh(poleGeo, poleMat, lampSpots.length);
    const bulbs = new THREE.InstancedMesh(bulbGeo, this.lampEmissiveMat, lampSpots.length);

    lampSpots.forEach(([x, z], i) => {
      dummy.position.set(x, 4.25, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poles.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, 8.5, z);
      dummy.updateMatrix();
      bulbs.setMatrixAt(i, dummy.matrix);
    });
    this.root.add(poles, bulbs);
  }

  /**
   * Asynchronously drops our locally-bundled Kenney CC0 City & Racing GLB props
   * into Downtown, Suburbs, and Circuit Raceway for crisp silhouette richness!
   */
  private async loadKenneyLandmarksAsync() {
    const placements: { url: string; pos: [number, number, number]; scale: number; rotY?: number }[] = [
      // Downtown fountain plaza right outside Spawn / Dealership
      { url: 'assets/models/kenney-city/pavement-fountain.glb', pos: [-34, 0.05, -24], scale: 8.5 },
      // Kenney city buildings enriching Downtown & Suburbs
      { url: 'assets/models/kenney-city/building-small-a.glb', pos: [54, 0.05, 48], scale: 12 },
      { url: 'assets/models/kenney-city/building-small-b.glb', pos: [-58, 0.05, 48], scale: 12 },
      { url: 'assets/models/kenney-city/building-small-c.glb', pos: [340, 0.05, -440], scale: 11 },
      { url: 'assets/models/kenney-city/building-small-d.glb', pos: [380, 0.05, -440], scale: 11 },
      { url: 'assets/models/kenney-city/building-garage.glb', pos: [54, 0.05, -88], scale: 11 },
      // Kenney Racing tents & finish props at Circuit Raceway
      { url: 'assets/models/kenney-racing/decoration-tents.glb', pos: [-610, 0.05, -470], scale: 6.5 },
      { url: 'assets/models/kenney-racing/decoration-tents.glb', pos: [-610, 0.05, -510], scale: 6.5 },
      { url: 'assets/models/kenney-racing/decoration-forest.glb', pos: [-510, 0.05, -420], scale: 7.5 },
    ];

    for (const p of placements) {
      const mdl = await this.assets.loadClonedScene(p.url);
      if (!mdl) continue;
      mdl.position.set(p.pos[0], p.pos[1], p.pos[2]);
      mdl.scale.setScalar(p.scale);
      if (p.rotY) mdl.rotation.y = p.rotY;
      this.root.add(mdl);
    }
  }

  update(timeSec: number, isNight: boolean, hideRacePortals = false, dt = 0.016, playerPos?: THREE.Vector3) {
    // Animate streetlights & building windows smoothly at night
    this.lampEmissiveMat.emissiveIntensity = isNight ? 2.6 : 0.15;
    this.windowEmissiveMat.emissiveIntensity = isNight ? .54 : .018;

    // Gentle ocean wave shimmer
    this.waterMesh.position.y = 0.025 + Math.sin(timeSec * 1.4) * 0.018;

    // Drift fluffy sky clouds peacefully across the world!
    for (const cl of this.clouds) {
      cl.group.position.x += cl.speed * dt;
      if (cl.group.position.x > 1450) cl.group.position.x = -2050;
    }

    // Interactive Giant Bouncy Playground Balls (kick on foot or bump with any car!)
    for (const b of this.bouncyBalls) {
      if (playerPos) {
        const dx = b.mesh.position.x - playerPos.x;
        const dz = b.mesh.position.z - playerPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < b.radius + 1.65 && Math.abs(playerPos.y - b.mesh.position.y) < 2.2) {
          const push = dist > 0.01 ? 14.0 : 12.0;
          b.vel.x = (dx / Math.max(0.1, dist)) * push;
          b.vel.z = (dz / Math.max(0.1, dist)) * push;
          b.vel.y = 5.5;
        }
      }
      b.vel.y -= 15.0 * dt;
      b.mesh.position.addScaledVector(b.vel, dt);
      if (b.mesh.position.y < b.radius + 0.05) {
        b.mesh.position.y = b.radius + 0.05;
        if (b.vel.y < -1.5) b.vel.y = -b.vel.y * 0.62;
        else b.vel.y = 0;
        b.vel.x *= Math.max(0, 1 - 1.8 * dt);
        b.vel.z *= Math.max(0, 1 - 1.8 * dt);
      }
      b.mesh.rotation.x += b.vel.z * dt * 0.6;
      b.mesh.rotation.z -= b.vel.x * dt * 0.6;
    }

    // Animate Ferris Wheel, Dutch Windmill Sails & Collectible Golden Euro Rings!
    if (this.ferrisWheelRotor) {
      this.ferrisWheelRotor.rotation.z = timeSec * 0.18;
    }
    this.windmillBlades.forEach((rotor, idx) => {
      rotor.rotation.z = -timeSec * (0.45 + (idx % 3) * 0.12);
    });
    for (const r of this.cashRings) {
      r.mesh.visible = timeSec >= r.respawnAt;
      if (r.mesh.visible) {
        r.mesh.rotation.y = timeSec * .85;
        r.mesh.position.y = r.pos.y + Math.sin(timeSec * 1.65 + r.pos.x) * this.ringBob;
      }
    }

    // Pulse Race Start Portals (hidden cleanly during active races)
    const pulse = 0.24 + Math.sin(timeSec * 3.0) * 0.1;
    for (const b of this.portalBeacons) {
      b.visible = !hideRacePortals;
      (b.material as THREE.MeshBasicMaterial).opacity = pulse;
      b.rotation.y = timeSec * 0.4;
    }
  }
}
