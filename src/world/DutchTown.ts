import * as THREE from 'three';
import { Masonry } from './Airfield';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import type { InteractiveZone, RoadSegment } from './WayfortMap';
import type { MapPoi, Vec3Tuple } from '../data/types';

/**
 * Molendam — a second, self-contained small Dutch town located ~1,320–1,520m west
 * of downtown Wayfort (comparable in distance to the Airport Island at z=1240),
 * connected via the scenic N206 polder road across tulip fields and drainage ditches.
 */
export const DUTCH_TOWN_CENTER = { x: -1520, z: 0 } as const;

export const dutchTownRoads: RoadSegment[] = [
  // N206 Polderweg connecting West Highway (x=-820) to Molendam entrance (x=-1320)
  { x1: -1320, z1: 0, x2: -820, z2: 0, width: 18 },
  // Hoofdstraat & Central Canal Drawbridge (across Molengracht at x=-1520)
  { x1: -1720, z1: 0, x2: -1320, z2: 0, width: 14 },
  // Town Ring (Singel): East, West, North, South
  { x1: -1320, z1: -200, x2: -1320, z2: 200, width: 14 },
  { x1: -1720, z1: -200, x2: -1720, z2: 200, width: 14 },
  { x1: -1720, z1: -200, x2: -1320, z2: -200, width: 14 },
  { x1: -1720, z1: 200, x2: -1320, z2: 200, width: 14 },
  // Canal-side Quay Streets (Oostkade & Westkade flanking the central canal at x=-1520)
  { x1: -1494, z1: -200, x2: -1494, z2: 200, width: 12 },
  { x1: -1546, z1: -200, x2: -1546, z2: 200, width: 12 },
];

export const DUTCH_TOWN_POIS: MapPoi[] = [
  {
    id: 'poi-molendam',
    name: 'Западный городок',
    category: 'landmark',
    pos: { x: -1455, y: 0.2, z: -12 },
    heading: -Math.PI / 2,
    color: '#f97316',
  },
  {
    id: 'poi-molendam-garage',
    name: 'Гараж в Западном городке',
    category: 'garage',
    pos: { x: -1374, y: 0.5, z: 42 },
    heading: Math.PI / 2,
    color: '#38bdf8',
  },
];

export interface DutchTownBuildResult {
  windmillBlades: THREE.Group[];
  interactiveZones: InteractiveZone[];
  parkedCarSpots: [number, number, number, number, string, string][];
  bikeSpots: [number, number, number][];
  cashRingCoords: Vec3Tuple[];
}

function createDutchSignTexture(text: string, bg: string, fg: string, border: string): THREE.CanvasTexture {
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
  ctx.font = '700 44px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 512, 98);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildWindmill(
  root: THREE.Group,
  physics: PhysicsWorld,
  x: number,
  z: number,
  rotY: number,
  withGallery = false,
): THREE.Group {
  const thatchMat = new THREE.MeshStandardMaterial({ color: 0x785a3a, roughness: 0.9 });
  const baseBrickMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.82 });
  const woodSailMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.6 });
  const sailTimberMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.8 });
  const trimWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });

  const mill = new THREE.Group();
  mill.position.set(x, 0, z);
  mill.rotation.y = rotY;

  const base = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.8, 6.5, 8), baseBrickMat);
  base.position.y = 3.25;
  base.castShadow = true;
  base.receiveShadow = true;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 5.4, 15.5, 8), thatchMat);
  body.position.y = 14;
  body.castShadow = true;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(4.1, 4.6, 8), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
  cap.position.y = 24;
  mill.add(base, body, cap);

  if (withGallery) {
    // Traditional Dutch wooden stage gallery (stelling)
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.2, 0.45, 10), sailTimberMat);
    deck.position.y = 6.6;
    const rail = new THREE.Mesh(new THREE.TorusGeometry(7.0, 0.14, 6, 16), trimWhite);
    rail.rotation.x = Math.PI / 2;
    rail.position.y = 7.7;
    mill.add(deck, rail);
  }

  const rotor = new THREE.Group();
  rotor.position.set(0, 20.2, 4.4);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 1.4, 10), sailTimberMat);
  hub.rotation.x = Math.PI / 2;
  rotor.add(hub);

  for (let b = 0; b < 4; b++) {
    const armGrp = new THREE.Group();
    armGrp.rotation.z = (b * Math.PI) / 2;
    const spar = new THREE.Mesh(new THREE.BoxGeometry(0.38, 14.8, 0.35), sailTimberMat);
    spar.position.y = 7.4;
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(2.3, 12.4, 0.12), woodSailMat);
    cloth.position.set(1.15, 7.7, 0.08);
    armGrp.add(spar, cloth);
    rotor.add(armGrp);
  }

  mill.add(rotor);
  root.add(mill);
  physics.addStaticBox(x, 10, z, 5.8, 10, 5.8);
  return rotor;
}

export function buildDutchTown(
  root: THREE.Group,
  physics: PhysicsWorld,
  lampEmissiveMat: THREE.MeshStandardMaterial,
): DutchTownBuildResult {
  const windmillBlades: THREE.Group[] = [];
  const interactiveZones: InteractiveZone[] = [];

  const cream = 0xf4ebd0;
  const glass = 0x243f52;
  const brickRed = 0x8f3d2e;
  const brickWarm = 0xa8553a;
  const brickDark = 0x5c2c24;
  const brickOchre = 0xc38e54;
  const zaansGreen = 0x274c3b;
  const slateBlue = 0x2a3f54;
  const sandColor = 0xe2cfa0;

  // =========================================================================
  // 1. POLDER APPROACH (x = -1265 .. -860): Drainage ditches + sandy shoulders
  // =========================================================================
  const polder = new Masonry();
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b6e99,
    roughness: 0.14,
    metalness: 0.14,
    clearcoat: 0.9,
  });

  // Polder drainage ditches flanking N206 at z = ±34 (width 10m: [29, 39] & [-39, -29])
  for (const side of [-1, 1]) {
    const ditch = new THREE.Mesh(new THREE.PlaneGeometry(400, 10), waterMat);
    ditch.rotation.x = -Math.PI / 2;
    ditch.position.set(-1065, 0.024, side * 34);
    ditch.receiveShadow = true;
    root.add(ditch);

    // Extra sandy space between N206 road (|z|=9) and polder water (|z|=29), plus outer sandy bank (|z|=39..45)
    if (side === -1) {
      polder.box(-1065, -0.005, -19, 410, 0.04, 19.8, sandColor);
    } else {
      // Narrow sand strip between road and Dutch red cycling path (Fietspad), then wide sandy verge to water
      polder.box(-1065, -0.005, 9.6, 410, 0.04, 1.2, sandColor);
      polder.box(-1065, -0.003, 11.5, 410, 0.044, 2.6, 0xa84336);
      polder.box(-1065, -0.005, 20.9, 410, 0.04, 16.2, sandColor);
    }
    polder.box(-1065, -0.005, side * 42.5, 410, 0.04, 7, sandColor);

    // Low wooden pasture fence posts outside the ditch
    for (let fx = -1255; fx <= -875; fx += 14) {
      polder.box(fx, 0.55, side * 46.5, 0.22, 1.1, 0.22, 0x6b4b33);
    }
    polder.box(-1065, 0.85, side * 46.5, 382, 0.12, 0.14, 0x7c5a3e);
  }
  polder.build(root);

  // Dutch Blue Town-Limit Sign ("MOLENDAM") at town entrance
  const welcomeGrp = new THREE.Group();
  welcomeGrp.position.set(-1272, 0, -13.5);
  welcomeGrp.rotation.y = Math.PI / 2;
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.6, roughness: 0.4 });
  for (const px of [-2.4, 2.4]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 4.2, 8), poleMat);
    post.position.set(px, 2.1, 0);
    welcomeGrp.add(post);
  }
  const welcomePanel = new THREE.Mesh(
    new THREE.BoxGeometry(6.8, 1.6, 0.2),
    new THREE.MeshStandardMaterial({
      map: createDutchSignTexture('ЗАПАДНЫЙ ГОРОДОК  •  50', '#1d4ed8', '#ffffff', '#ffffff'),
      roughness: 0.35,
    }),
  );
  welcomePanel.position.set(0, 3.6, 0);
  welcomeGrp.add(welcomePanel);
  root.add(welcomeGrp);

  // =========================================================================
  // 2. CENTRAL CANAL (Molengracht, x=-1520) + QUAYS + BARGES + OPHAALBRUG
  // =========================================================================
  const canalWater = new THREE.Mesh(new THREE.PlaneGeometry(16, 460), waterMat);
  canalWater.rotation.x = -Math.PI / 2;
  canalWater.position.set(-1520, 0.026, 0);
  canalWater.receiveShadow = true;
  root.add(canalWater);

  const canalMasonry = new Masonry();
  // Brick quays & sandy/stone borders along Oostkade (x=-1494) & Westkade (x=-1546)
  // Bridges at z = -200, z = 0, z = +200 remain 100% open & unobstructed!
  const quaySegments: [number, number][] = [
    [-187, -11],
    [11, 187],
  ];
  for (const side of [-1, 1]) {
    const bankX = -1520 + side * 8.5; // -1528.5 & -1511.5
    const walkX = -1520 + side * 14; // fills [-1540..-1528] & [-1512..-1500] cleanly between canal & quay road
    for (const [zStart, zEnd] of quaySegments) {
      const segLen = zEnd - zStart;
      const segMid = (zStart + zEnd) / 2;
      // Brick quay promenade
      canalMasonry.box(walkX, 0.015, segMid, 11.2, 0.06, segLen, 0xb69c84);
      // Low brick retaining curb wall with physics collider
      canalMasonry.box(bankX, 0.32, segMid, 0.85, 0.64, segLen, 0x6f3c2d);
      physics.addStaticBox(bankX, 0.36, segMid, 0.45, 0.4, segLen / 2);

      // Classic dark-green canal bollards along the quay
      for (let bz = zStart + 8; bz <= zEnd - 8; bz += 16) {
        canalMasonry.box(bankX + side * 0.9, 0.55, bz, 0.24, 0.95, 0.24, 0x1f3a32);
      }
    }
    // Outer canal north/south sandy embankments past the outer bridges (|z| = 208..234)
    for (const endSide of [-1, 1]) {
      canalMasonry.box(walkX, 0.004, endSide * 221, 11.2, 0.04, 24, sandColor);
    }
  }

  // Cozy wooden Dutch canal boats (sloepen & houseboats) moored in Molengracht
  const boatZSpots = [-150, -82, -40, 48, 108, 158];
  const boatHullColors = [0x1e3a5f, 0x7c2d12, 0x14532d, 0x334155, 0x991b1b, 0x1f2937];
  boatZSpots.forEach((bz, idx) => {
    const bx = -1520 + (idx % 2 === 0 ? -3.4 : 3.4);
    const col = boatHullColors[idx % boatHullColors.length];
    canalMasonry.box(bx, 0.32, bz, 2.8, 0.64, 9.5, col);
    canalMasonry.box(bx, 0.72, bz, 2.4, 0.16, 8.8, 0xc89f6d);
    if (idx % 2 === 0) {
      // Houseboat cabin with white windows & flower planter
      canalMasonry.box(bx, 1.38, bz - 0.5, 2.2, 1.2, 5.4, cream);
      canalMasonry.box(bx, 2.02, bz - 0.5, 2.35, 0.18, 5.7, 0x7f1d1d);
      canalMasonry.box(bx, 1.42, bz - 0.5, 2.28, 0.55, 4.1, glass);
    }
  });
  canalMasonry.build(root);

  // Iconic White Dutch Bascule Drawbridge (Ophaalbrug — Magere Brug style!) at (-1520, 0)
  // Pylons stand at z = ±9.2 (outside the 14m road z ∈ [-7, 7]) for 100% clear driving!
  const bridgeGrp = new THREE.Group();
  bridgeGrp.position.set(-1520, 0, 0);
  const whiteBridgeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.35 });

  // Vertical portal towers on East bank (x = +9.2 relative to -1520 => world x = -1510.8)
  for (const sz of [-8.8, 8.8]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.95, 9.2, 0.95), whiteBridgeMat);
    post.position.set(9.2, 4.6, sz);
    post.castShadow = true;
    bridgeGrp.add(post);

    // Side safety railings along the bridge span (well outside the 14m road!)
    const rail = new THREE.Mesh(new THREE.BoxGeometry(19, 1.05, 0.3), whiteBridgeMat);
    rail.position.set(0, 0.65, sz);
    bridgeGrp.add(rail);

    // Overhead pivoted balance beam (wip) extending across the canal
    const beam = new THREE.Mesh(new THREE.BoxGeometry(14, 0.65, 0.55), whiteBridgeMat);
    beam.position.set(4.5, 8.9, sz);
    beam.rotation.z = -0.14;
    bridgeGrp.add(beam);

    // Suspension rod from front of balance beam down to bridge rail
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 7.6, 6), ironMat);
    rod.position.set(-1.6, 4.4, sz);
    bridgeGrp.add(rod);

    // Solid physics curb on bridge railings (never blocks z ∈ [-7, 7])
    physics.addStaticBox(-1520, 0.7, sz, 9.5, 0.7, 0.25);
  }
  // Overhead white cross-arch tying the two drawbridge towers together at y = 8.4m
  const topArch = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 18.6), whiteBridgeMat);
  topArch.position.set(9.2, 8.5, 0);
  topArch.castShadow = true;
  const counterWeight = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, 18.4), whiteBridgeMat);
  counterWeight.position.set(11.4, 9.8, 0);
  bridgeGrp.add(topArch, counterWeight);

  // North & South Bridge side railings at z = ±200 (outside z ∈ [193, 207] and [-207, -193])
  for (const bz of [-200, 200]) {
    for (const dz of [-8.4, 8.4]) {
      const rMesh = new THREE.Mesh(new THREE.BoxGeometry(19, 1.0, 0.35), whiteBridgeMat);
      rMesh.position.set(0, 0.6, bz + dz);
      bridgeGrp.add(rMesh);
      physics.addStaticBox(-1520, 0.6, bz + dz, 9.5, 0.6, 0.25);
    }
  }
  root.add(bridgeGrp);

  // =========================================================================
  // 3. CANAL HOUSES (56 authentic Grachtenpanden along Oostkade & Westkade)
  // =========================================================================
  const canalHouses = new Masonry();
  const houseColors = [brickRed, brickDark, brickOchre, zaansGreen, brickWarm, slateBlue, 0x7c3428, 0x3b4d3e];
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-4.8, 0);
  gableShape.lineTo(4.8, 0);
  gableShape.lineTo(0, 4.2);
  gableShape.closePath();
  const canalRoofs = new THREE.InstancedMesh(
    new THREE.ExtrudeGeometry(gableShape, { depth: 12.2, bevelEnabled: false }),
    new THREE.MeshStandardMaterial({ roughness: 0.75 }),
    56,
  );
  canalRoofs.castShadow = canalRoofs.receiveShadow = true;
  let roofIdx = 0;

  // Brick sidewalks lining the canal houses
  for (const side of [-1, 1]) {
    const sidewalkX = side === 1 ? -1485 : -1555; // [ -1488..-1482 ] & [ -1558..-1552 ]
    for (const [zStart, zEnd] of quaySegments) {
      canalHouses.box(sidewalkX, 0.025, (zStart + zEnd) / 2, 6.2, 0.08, zEnd - zStart, 0xc3b4a0);
    }
  }

  for (const side of [-1, 1]) {
    // side = 1 -> East Canal Row at x=-1476 facing West (-X); side = -1 -> West Canal Row at x=-1564 facing East (+X)
    const x = side === 1 ? -1476 : -1564;
    const faceDir = -side; // points toward the canal
    const frontX = x + faceDir * 6.0;

    for (const half of [-1, 1]) {
      for (let i = 0; i < 14; i++) {
        const z = half * (26 + i * 11.4);
        const seed = i * 7 + (side + 2) * 3 + (half + 2) * 5;
        const w = 9.4 + (seed % 3) * 0.4; // width along Z
        const h = 8.4 + (seed % 4) * 1.45;
        const col = houseColors[seed % houseColors.length];

        // Main brick house volume (depth 12m along X, width w along Z)
        canalHouses.box(x, h / 2, z, 12, h, w, col);
        physics.addStaticBox(x, h / 2, z, 6, h / 2, w / 2);

        // Extruded pitched roof oriented with ridge running perpendicular to canal (X-axis)
        const m = new THREE.Matrix4()
          .makeRotationY(Math.PI / 2)
          .setPosition(x - 6.1, h, z);
        canalRoofs.setMatrixAt(roofIdx, m);
        canalRoofs.setColorAt(roofIdx++, new THREE.Color(seed % 3 === 0 ? 0x3b4048 : 0xa3482c));

        // Brick chimney
        canalHouses.box(x - faceDir * 2.5, h + 2.2, z + 2.2, 1.0, 4.0, 1.0, 0x623429);

        // White eaves cornice facing the canal
        canalHouses.box(frontX + faceDir * 0.2, h, z, 0.5, 0.34, w + 0.3, cream);

        // Varied Authentic Dutch Gables (Trapgevel / Halsgevel / Klokgevel)
        const gableType = seed % 3;
        if (gableType === 0) {
          // Stepped Gable (Trapgevel)
          for (let tier = 0; tier < 4; tier++) {
            const tw = w - tier * 2.0;
            canalHouses.box(frontX + faceDir * 0.22, h + 0.55 + tier * 0.92, z, 0.46, 0.96, tw, col);
            canalHouses.box(frontX + faceDir * 0.26, h + 1.04 + tier * 0.92, z, 0.56, 0.16, tw + 0.25, cream);
          }
        } else if (gableType === 1) {
          // Neck Gable (Halsgevel) with cream side scrolls
          canalHouses.box(frontX + faceDir * 0.22, h + 1.9, z, 0.48, 3.8, w * 0.52, col);
          canalHouses.box(frontX + faceDir * 0.26, h + 3.9, z, 0.62, 0.45, w * 0.6, cream);
          for (const sz of [-1, 1]) {
            canalHouses.box(frontX + faceDir * 0.24, h + 1.0, z + sz * (w * 0.34), 0.42, 1.6, 1.1, cream);
          }
        } else {
          // Bell/Spout Gable (Tuitgevel)
          canalHouses.box(frontX + faceDir * 0.22, h + 1.0, z, 0.46, 2.0, w * 0.72, col);
          canalHouses.box(frontX + faceDir * 0.22, h + 2.6, z, 0.46, 1.5, w * 0.38, col);
          canalHouses.box(frontX + faceDir * 0.28, h + 3.45, z, 0.6, 0.32, w * 0.44, cream);
        }

        // Traditional Dutch hoisting beam (Hijsbalk) protruding from attic gable!
        canalHouses.box(frontX + faceDir * 0.95, h + 2.85, z, 1.5, 0.22, 0.22, 0x3b2314);
        // Attic loading window
        canalHouses.box(frontX + faceDir * 0.46, h + 1.65, z, 0.14, 1.45, 1.2, cream);
        canalHouses.box(frontX + faceDir * 0.52, h + 1.65, z, 0.08, 1.15, 0.95, glass);

        // Tall multi-pane white-mullioned Dutch windows + wooden front door (plus rear windows facing town blocks!)
        const backX = x - faceDir * 6.0;
        const floors = h > 11 ? 3 : 2;
        for (let fl = 0; fl < floors; fl++) {
          const wy = fl === 0 ? 1.85 : 1.85 + fl * 3.1;
          for (const colIdx of [-1, 0, 1]) {
            const wz = z + colIdx * 2.75;
            const isDoor = fl === 0 && colIdx === -1;
            canalHouses.box(frontX + faceDir * 0.1, isDoor ? 1.45 : wy, wz, 0.26, isDoor ? 2.75 : 2.15, 1.72, cream);
            canalHouses.box(
              frontX + faceDir * 0.22,
              isDoor ? 1.45 : wy,
              wz,
              0.1,
              isDoor ? 2.5 : 1.88,
              1.42,
              isDoor ? 0x163d34 : glass,
            );
            if (!isDoor) {
              // Crisp white cross mullions
              canalHouses.box(frontX + faceDir * 0.29, wy + 0.2, wz, 0.06, 0.09, 1.48, cream);
              canalHouses.box(frontX + faceDir * 0.29, wy, wz, 0.06, 1.9, 0.08, cream);
            }
            // Rear-facade windows so canal houses look detailed from Marktplein & residential courtyards
            if (colIdx !== 0) {
              canalHouses.box(backX - faceDir * 0.08, wy, wz, 0.2, 1.95, 1.55, cream);
              canalHouses.box(backX - faceDir * 0.18, wy, wz, 0.08, 1.65, 1.25, glass);
            }
          }
          // Side windows on corner canal houses facing Hoofdstraat (i === 0)
          if (i === 0) {
            const cornerFaceZ = z - half * (w / 2);
            for (const wxOff of [-3.2, 0, 3.2]) {
              canalHouses.box(x + wxOff, wy, cornerFaceZ - half * 0.08, 1.6, 2.0, 0.2, cream);
              canalHouses.box(x + wxOff, wy, cornerFaceZ - half * 0.18, 1.3, 1.7, 0.08, glass);
            }
          }
        }
        // Front flower box under ground windows
        canalHouses.box(frontX + faceDir * 0.62, 0.44, z + 1.35, 0.72, 0.58, 4.6, 0x3b633c);
        canalHouses.box(
          frontX + faceDir * 0.62,
          0.8,
          z + 1.35,
          0.62,
          0.22,
          4.3,
          [0xe11d48, 0xfacc15, 0xf97316, 0xec4899][seed % 4],
        );
      }
    }
  }
  root.add(canalRoofs);
  canalHouses.build(root);

  // =========================================================================
  // 4. NE QUADRANT: MARKTPLEIN, DE OUDE KERK, HET STADHUIS & KAASMARKT
  //    Bounds: x ∈ [-1464, -1332], z ∈ [-186, -16]
  // =========================================================================
  const market = new Masonry();
  // Warm cobblestone square slab (y=-0.005, top=0.015, zero overlap with roads or borders!)
  market.box(-1398, -0.005, -101, 130, 0.04, 162, 0xcab99f);
  // Decorative brick border curbs cleanly flanking north/south ends of the square
  market.box(-1398, 0.015, -183.5, 130, 0.08, 3.0, 0x8f4c36);
  market.box(-1398, 0.015, -18.5, 130, 0.08, 3.0, 0x8f4c36);

  // --- DE OUDE KERK (58m Historic Dutch Brick Church & Bell Tower at x=-1395, z=-148) ---
  const kx = -1406;
  const kz = -150;
  market.box(kx, 20, kz, 13, 40, 13, 0x8b3e2f);
  physics.addStaticBox(kx, 20, kz, 6.5, 20, 6.5);
  // Stone corner buttresses & belfry cornices
  for (const cy of [12, 24, 36, 40]) {
    market.box(kx, cy, kz, 13.8, 0.75, 13.8, cream);
  }
  // White clock faces with dark hands on all 4 sides of the church tower (y=31)
  for (const s of [-1, 1]) {
    market.box(kx + s * 6.65, 31, kz, 0.22, 4.4, 4.4, 0xf8fafc);
    market.box(kx + s * 6.8, 31.6, kz, 0.14, 1.6, 0.24, 0x0f172a);
    market.box(kx + s * 6.8, 31, kz + 0.55, 0.14, 0.24, 1.3, 0x0f172a);
    market.box(kx, 31, kz + s * 6.65, 4.4, 4.4, 0.22, 0xf8fafc);
    market.box(kx, 31.6, kz + s * 6.8, 0.24, 1.6, 0.14, 0x0f172a);
    market.box(kx + 0.55, 31, kz + s * 6.8, 1.3, 0.24, 0.14, 0x0f172a);
  }
  // Church nave extending east of the tower
  market.box(kx + 18, 7.5, kz, 24, 15, 16, 0x7e3628);
  physics.addStaticBox(kx + 18, 7.5, kz, 12, 7.5, 8);
  // Tall church windows along the nave
  for (let wi = -2; wi <= 2; wi++) {
    for (const sz of [-8.1, 8.1]) {
      market.box(kx + 18 + wi * 4.4, 7.2, kz + sz, 1.7, 7.2, 0.22, cream);
      market.box(kx + 18 + wi * 4.4, 7.2, kz + sz + Math.sign(sz) * 0.12, 1.3, 6.6, 0.1, 0x2c4e66);
    }
  }

  // Octagonal Gothic Spire + Golden Cross + Pitched Nave Roof (separate crisp meshes)
  const kerkSpireMat = new THREE.MeshStandardMaterial({ color: 0x2a3b4c, roughness: 0.45, metalness: 0.2 });
  const kerkLantern = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5.4, 7, 8), new THREE.MeshStandardMaterial({ color: cream, roughness: 0.6 }));
  kerkLantern.position.set(kx, 43.5, kz);
  const kerkSpire = new THREE.Mesh(new THREE.ConeGeometry(4.8, 15.5, 8), kerkSpireMat);
  kerkSpire.position.set(kx, 54.5, kz);
  kerkSpire.castShadow = true;
  const naveRoof = new THREE.Mesh(new THREE.ConeGeometry(12.2, 8.5, 4), kerkSpireMat);
  naveRoof.position.set(kx + 18, 19.2, kz);
  naveRoof.rotation.y = Math.PI / 4;
  naveRoof.scale.set(1.55, 1, 1.0);
  root.add(kerkLantern, kerkSpire, naveRoof);

  // --- HET STADHUIS (Historic Dutch Town Hall at x=-1395, z=-40) ---
  const sx = -1395;
  const sz = -38;
  market.box(sx, 6.2, sz, 28, 12.4, 14, 0x8e3c2d);
  physics.addStaticBox(sx, 6.2, sz, 14, 6.2, 7);
  // White stone foundation & decorative stepped gable facing north toward the Marktplein
  market.box(sx, 1.1, sz, 28.6, 2.2, 14.6, 0xd6cfc0);
  market.box(sx, 12.5, sz, 29, 0.7, 15, cream);
  for (let tier = 0; tier < 4; tier++) {
    market.box(sx, 13.3 + tier * 1.1, sz - 7.1, 12 - tier * 2.6, 1.1, 0.7, 0x8e3c2d);
    market.box(sx, 13.85 + tier * 1.1, sz - 7.1, 12.4 - tier * 2.6, 0.2, 0.85, cream);
  }
  // Red-and-white classic Dutch shutters framing every window!
  for (let wi = -3; wi <= 3; wi++) {
    const wx = sx + wi * 3.6;
    for (const wy of [4.8, 9.2]) {
      for (const faceZ of [-7.1, 7.1]) {
        market.box(wx, wy, sz + faceZ, 1.8, 2.5, 0.22, cream);
        market.box(wx, wy, sz + faceZ + Math.sign(faceZ) * 0.1, 1.45, 2.2, 0.1, glass);
        // Signature red & white Dutch shutters on both sides of the window
        for (const sh of [-1.2, 1.2]) {
          market.box(wx + sh, wy + 0.55, sz + faceZ + Math.sign(faceZ) * 0.12, 0.65, 1.25, 0.1, 0xb91c1c);
          market.box(wx + sh, wy - 0.65, sz + faceZ + Math.sign(faceZ) * 0.12, 0.65, 1.15, 0.1, 0xf8fafc);
        }
      }
    }
  }
  // Grand double front stairs facing Marktplein (-Z)
  market.box(sx, 1.1, sz - 8.4, 7.2, 2.2, 2.8, 0xd6cfc0);
  market.box(sx, 0.55, sz - 10.4, 8.2, 1.1, 1.6, 0xc7bfb0);
  // Dutch Tricolor Flag (Red / White / Blue) flying proudly above Het Stadhuis!
  market.box(sx, 20.5, sz - 7.1, 0.2, 7.0, 0.2, 0xe2e8f0);
  market.box(sx + 1.6, 23.2, sz - 7.1, 3.0, 0.65, 0.08, 0xdc2626);
  market.box(sx + 1.6, 22.55, sz - 7.1, 3.0, 0.65, 0.08, 0xf8fafc);
  market.box(sx + 1.6, 21.9, sz - 7.1, 3.0, 0.65, 0.08, 0x1d4ed8);

  // Stadhuis pitched roof
  const hallRoof = new THREE.Mesh(new THREE.ConeGeometry(16, 6.2, 4), kerkSpireMat);
  hallRoof.position.set(sx, 15.6, sz);
  hallRoof.rotation.y = Math.PI / 4;
  hallRoof.scale.set(1.45, 1, 0.72);
  root.add(hallRoof);

  // --- KAASMARKT (Dutch Cheese & Flower Market Stalls + Fountain in center of Marktplein) ---
  // Stone Town Fountain at (-1395, -94)
  market.box(-1395, 0.45, -94, 7.2, 0.9, 7.2, 0xcbd5e1);
  market.box(-1395, 0.68, -94, 5.8, 0.35, 5.8, 0x0ea5e9);
  market.box(-1395, 1.8, -94, 1.4, 2.6, 1.4, 0x94a3b8);

  // 6 Striped Cheese & Flower Market Stalls flanking the square
  const stallSpots: [number, number, number][] = [
    [-1434, -108, 0xea580c],
    [-1434, -82, 0x2563eb],
    [-1416, -108, 0xdc2626],
    [-1374, -108, 0xea580c],
    [-1356, -108, 0x16a34a],
    [-1356, -82, 0x2563eb],
  ];
  for (const [stx, stz, canopyColor] of stallSpots) {
    // Counter table
    market.box(stx, 0.55, stz, 7.6, 1.1, 2.4, 0x854d0e);
    physics.addStaticBox(stx, 0.8, stz, 3.8, 0.8, 1.2);
    // Corner poles & striped Dutch canopy
    for (const px of [-3.5, 3.5]) {
      for (const pz of [-1.0, 1.0]) {
        market.box(stx + px, 1.55, stz + pz, 0.14, 3.1, 0.14, 0xf8fafc);
      }
    }
    market.box(stx, 3.15, stz, 8.2, 0.22, 3.2, canopyColor);
    market.box(stx, 3.2, stz, 3.2, 0.24, 3.24, 0xf8fafc);

    // Bright Golden Gouda Cheese Wheels stacked on the counter!
    for (let c = -2; c <= 2; c++) {
      market.box(stx + c * 1.25, 1.28, stz, 0.85, 0.36, 0.85, 0xfacc15);
      if (Math.abs(c) <= 1) {
        market.box(stx + c * 1.25, 1.62, stz, 0.78, 0.34, 0.78, 0xf59e0b);
      }
    }
  }
  market.build(root);

  // =========================================================================
  // 5. SE QUADRANT: GARAGE MOLENDAM, DUTCH HOFJE ROW HOUSES & MOLEN DE HOOP
  //    Bounds: x ∈ [-1464, -1332], z ∈ [16, 186]
  // =========================================================================
  const seMasonry = new Masonry();

  // --- GARAGE MOLENDAM (Interactive Tuning Garage at x=-1356, z=42) ---
  seMasonry.box(-1354, 4.4, 42, 22, 8.8, 22, 0x7a392b);
  seMasonry.box(-1354, 9.1, 42, 23, 0.7, 23, cream);
  seMasonry.box(-1365.2, 3.0, 42, 0.35, 5.6, 10, 0x1e293b); // garage bay opening facing west
  physics.addStaticBox(-1354, 4.4, 42, 11, 4.4, 11);

  const garageSign = new THREE.Mesh(
    new THREE.BoxGeometry(18, 2.8, 0.45),
    new THREE.MeshStandardMaterial({
      map: createDutchSignTexture('ГОРОДСКОЙ ГАРАЖ  •  ТЮНИНГ', '#0f172a', '#38bdf8', '#f59e0b'),
      emissive: 0x38bdf8,
      emissiveIntensity: 0.22,
    }),
  );
  garageSign.rotation.y = -Math.PI / 2;
  garageSign.position.set(-1365.5, 7.6, 42);
  root.add(garageSign);

  // Glowing cyan drive-in pad right in front of Garage Molendam
  const bayPad = new THREE.Mesh(
    new THREE.RingGeometry(4.8, 5.6, 32),
    new THREE.MeshBasicMaterial({ color: 0x00d2ff, side: THREE.DoubleSide }),
  );
  bayPad.rotation.x = -Math.PI / 2;
  bayPad.position.set(-1374, 0.1, 42);
  root.add(bayPad);

  interactiveZones.push({
    id: 'zone-garage-molendam',
    kind: 'garage',
    label: '[E] Войти в тюнинг-гараж',
    pos: { x: -1374, y: 0.5, z: 42 },
    radius: 12,
  });

  // --- COZY DUTCH HOFJE ROW HOUSES (Rijtjeshuizen) ---
  const rowRoofShape = new THREE.Shape();
  rowRoofShape.moveTo(-6.2, 0);
  rowRoofShape.lineTo(6.2, 0);
  rowRoofShape.lineTo(0, 4.0);
  rowRoofShape.closePath();
  const rowRoofs = new THREE.InstancedMesh(
    new THREE.ExtrudeGeometry(rowRoofShape, { depth: 10.2, bevelEnabled: false }),
    new THREE.MeshStandardMaterial({ roughness: 0.78 }),
    10,
  );
  rowRoofs.castShadow = rowRoofs.receiveShadow = true;
  let rIdx = 0;

  // Brick courtyard plaza in the Hofje
  seMasonry.box(-1425, 0.008, 122, 68, 0.04, 42, 0xcab89e);
  seMasonry.box(-1425, 0.4, 122, 18, 0.8, 10, 0x3a6a3d); // leafy courtyard planter

  for (const rz of [86, 158]) {
    for (let i = 0; i < 5; i++) {
      const rx = -1452 + i * 11.4;
      const col = [brickRed, brickWarm, brickOchre, brickDark, brickRed][i % 5];
      seMasonry.box(rx, 3.6, rz, 10.2, 7.2, 12, col);
      physics.addStaticBox(rx, 3.6, rz, 5.1, 3.6, 6);
      const rm = new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(rx - 5.1, 7.2, rz);
      rowRoofs.setMatrixAt(rIdx, rm);
      rowRoofs.setColorAt(rIdx++, new THREE.Color(i % 2 === 0 ? 0xa94a2e : 0x8f3f27));
      // Windows & front garden hedges
      for (const fz of [-6.1, 6.1]) {
        for (const wx of [-2.6, 2.6]) {
          seMasonry.box(rx + wx, 2.0, rz + fz, 1.8, 2.0, 0.2, cream);
          seMasonry.box(rx + wx, 2.0, rz + fz + Math.sign(fz) * 0.1, 1.45, 1.7, 0.08, glass);
          seMasonry.box(rx + wx, 5.1, rz + fz, 1.8, 1.8, 0.2, cream);
          seMasonry.box(rx + wx, 5.1, rz + fz + Math.sign(fz) * 0.1, 1.45, 1.5, 0.08, glass);
        }
      }
      seMasonry.box(rx, 0.7, rz + (rz < 120 ? 9.5 : -9.5), 9.4, 1.4, 1.2, 0x355c37);
    }
  }
  root.add(rowRoofs);
  seMasonry.build(root);

  // =========================================================================
  // 6. NW QUADRANT: ZAANDAM GREEN-TIMBER QUARTER (Zaanse Buurt)
  //    Bounds: x ∈ [-1706, -1574], z ∈ [-186, -16]
  // =========================================================================
  const zaan = new Masonry();
  const zaanRoofs = new THREE.InstancedMesh(
    new THREE.ExtrudeGeometry(rowRoofShape, { depth: 11.4, bevelEnabled: false }),
    new THREE.MeshStandardMaterial({ roughness: 0.76 }),
    10,
  );
  zaanRoofs.castShadow = zaanRoofs.receiveShadow = true;
  let zIdx = 0;

  // Scenic Village Duck Pond framed by non-overlapping sandy banks (-1640, -100)
  const duckPond = new THREE.Mesh(new THREE.PlaneGeometry(46, 24), waterMat);
  duckPond.rotation.x = -Math.PI / 2;
  duckPond.position.set(-1640, 0.022, -100);
  root.add(duckPond);
  zaan.box(-1640, -0.005, -114.5, 56, 0.04, 5, sandColor);
  zaan.box(-1640, -0.005, -85.5, 56, 0.04, 5, sandColor);
  zaan.box(-1665.5, -0.005, -100, 5, 0.04, 24, sandColor);
  zaan.box(-1614.5, -0.005, -100, 5, 0.04, 24, sandColor);

  const zaanGreens = [0x244c3b, 0x2f5e47, 0x1e4032, 0x35684f, 0x264b3c];
  for (const zz of [-46, -152]) {
    for (let i = 0; i < 5; i++) {
      const zx = -1690 + i * 24;
      const col = zaanGreens[(i + (zz < -100 ? 2 : 0)) % zaanGreens.length];
      zaan.box(zx, 3.8, zz, 11.4, 7.6, 12.2, col);
      physics.addStaticBox(zx, 3.8, zz, 5.7, 3.8, 6.1);
      // Crisp white Zaandam corner trim & bargeboards
      for (const cx of [-5.65, 5.65]) {
        for (const cz of [-6.05, 6.05]) {
          zaan.box(zx + cx, 3.8, zz + cz, 0.35, 7.6, 0.35, 0xf8fafc);
        }
      }
      zaan.box(zx, 7.65, zz, 11.9, 0.35, 12.7, 0xf8fafc);
      const zm = new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(zx - 5.7, 7.6, zz);
      zaanRoofs.setMatrixAt(zIdx, zm);
      zaanRoofs.setColorAt(zIdx++, new THREE.Color(0xc24f2d));

      // Multi-pane white windows & white picket front fence
      for (const fz of [-6.2, 6.2]) {
        for (const wx of [-3.0, 0, 3.0]) {
          zaan.box(zx + wx, 2.3, zz + fz, 1.75, 2.1, 0.2, 0xf8fafc);
          zaan.box(zx + wx, 2.3, zz + fz + Math.sign(fz) * 0.1, 1.4, 1.75, 0.08, glass);
        }
        zaan.box(zx, 5.5, zz + fz, 2.2, 1.8, 0.2, 0xf8fafc);
        zaan.box(zx, 5.5, zz + fz + Math.sign(fz) * 0.1, 1.8, 1.45, 0.08, glass);
      }
      zaan.box(zx, 0.65, zz + (zz < -100 ? 10 : -10), 14, 1.1, 0.24, 0xf8fafc);
    }
  }
  root.add(zaanRoofs);
  zaan.build(root);

  // =========================================================================
  // 7. SW QUADRANT: DUTCH TULIP GREENHOUSES (Kassen) & VILLAGE PARK
  //    Bounds: x ∈ [-1706, -1574], z ∈ [16, 186]
  // =========================================================================
  const swMasonry = new Masonry();
  const greenhouseGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xbfe8ff,
    transparent: true,
    opacity: 0.42,
    roughness: 0.1,
    metalness: 0.15,
    clearcoat: 1.0,
  });

  for (const gz of [62, 134]) {
    const gx = -1658;
    // White steel base frame & structural ribs
    swMasonry.box(gx, 0.45, gz, 52, 0.9, 28, 0xdce4ea);
    physics.addStaticBox(gx, 3.2, gz, 26, 3.2, 14);
    for (let rx = -24; rx <= 24; rx += 8) {
      swMasonry.box(gx + rx, 3.2, gz - 14, 0.28, 5.6, 0.28, 0xf8fafc);
      swMasonry.box(gx + rx, 3.2, gz + 14, 0.28, 5.6, 0.28, 0xf8fafc);
      swMasonry.box(gx + rx, 6.0, gz, 0.28, 0.28, 28.4, 0xf8fafc);
    }
    // Colorful tulip flower beds blooming inside the glasshouse!
    const bedColors = [0xe11d48, 0xfacc15, 0xf97316, 0xec4899, 0xa855f7];
    for (let b = 0; b < 5; b++) {
      swMasonry.box(gx, 0.65, gz - 10 + b * 5, 46, 0.7, 2.8, bedColors[b]);
    }
    // Translucent glass enclosure
    const glassShell = new THREE.Mesh(new THREE.BoxGeometry(52, 5.2, 28), greenhouseGlassMat);
    glassShell.position.set(gx, 3.4, gz);
    root.add(glassShell);
  }

  // Cozy Café Terrace & Village Park on the east side of SW Quadrant (non-overlapping grass + path)
  swMasonry.box(-1609.5, -0.004, 102, 18.8, 0.04, 122, 0x5c8a55);
  swMasonry.box(-1586.5, -0.004, 102, 18.8, 0.04, 122, 0x5c8a55);
  swMasonry.box(-1598, 0.002, 102, 4.2, 0.04, 122, 0xd4c3a8);
  // Park café umbrellas near (-1590, 32)
  const umbrellaColors = [0xef4444, 0xf97316, 0x0ea5e9, 0x10b981];
  for (let u = 0; u < 4; u++) {
    const uz = 28 + u * 10;
    swMasonry.box(-1590, 1.3, uz, 0.14, 2.6, 0.14, 0x475569);
    swMasonry.box(-1590, 2.65, uz, 2.8, 0.28, 2.8, umbrellaColors[u]);
    swMasonry.box(-1590, 0.85, uz, 1.3, 0.12, 1.3, 0xf8fafc);
  }
  swMasonry.build(root);

  // =========================================================================
  // 8. FOUR ROTATING DUTCH WINDMILLS + STRIPED KEUKENHOF TULIP FIELDS
  // =========================================================================
  windmillBlades.push(
    buildWindmill(root, physics, -1030, -162, 0.45, false), // North polder mill along N206
    buildWindmill(root, physics, -1145, 136, -0.55, false), // South polder mill along N206
    buildWindmill(root, physics, -1356, 152, -0.75, true), // Molen De Hoop (town stage mill!)
    buildWindmill(root, physics, -1815, -24, 1.15, true), // Western horizon tulip mill
  );

  // Vibrant Keukenhof-style tulip strips flanking N206 and west of Molendam
  const tulipMasonry = new Masonry();
  const tulipPalette = [0xe11d48, 0xfacc15, 0xf97316, 0xec4899, 0xa855f7, 0xef4444];
  const tulipZones: [number, number, number][] = [
    [-1075, -132, 140], // North of N206 approach
    [-1045, 62, 130], // South of N206 approach
    [-1875, -185, 150], // NW of Molendam
    [-1875, 65, 150], // SW of Molendam
  ];
  for (const [tx, tz, len] of tulipZones) {
    for (let strip = 0; strip < 7; strip++) {
      tulipMasonry.box(tx, 0.18, tz + strip * 11, len, 0.36, 8.2, tulipPalette[strip % tulipPalette.length]);
    }
  }
  tulipMasonry.build(root);

  // =========================================================================
  // 9. INSTANCED DUTCH POPLAR/LINDEN TREES & CANAL STREETLAMPS
  // =========================================================================
  const treeSpots: [number, number][] = [];
  // Trees lining the outer edge of the N206 polder road (safely outside sandy verge & ditches!)
  for (let x = -1240; x <= -870; x += 38) {
    treeSpots.push([x, -54], [x, 54]);
  }
  // Leafy linden trees around Molendam's Singel ring & park (strictly clear of all roads!)
  for (let z = -175; z <= 175; z += 44) {
    if (Math.abs(z) < 22) continue;
    treeSpots.push([-1304, z], [-1738, z]);
  }
  for (let x = -1690; x <= -1350; x += 46) {
    if (Math.abs(x - -1520) < 42) continue;
    treeSpots.push([x, -218], [x, 218]);
  }
  // Park trees in SW quadrant
  for (const [px, pz] of [
    [-1610, 74],
    [-1612, 118],
    [-1586, 148],
    [-1610, 166],
    [-1640, -76],
    [-1640, -124],
  ]) {
    treeSpots.push([px, pz]);
  }

  const trunkMesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.26, 0.42, 4.8, 6),
    new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 }),
    treeSpots.length,
  );
  const crownMesh = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(3.1, 1),
    new THREE.MeshStandardMaterial({ color: 0x356d3d, roughness: 0.85 }),
    treeSpots.length,
  );
  trunkMesh.castShadow = true;
  crownMesh.castShadow = true;
  const dummy = new THREE.Object3D();
  treeSpots.forEach(([tx, tz], i) => {
    const s = 0.85 + (i % 5) * 0.1;
    dummy.position.set(tx, 2.4 * s, tz);
    dummy.rotation.set(0, i * 0.9, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    trunkMesh.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 6.2 * s, tz);
    dummy.scale.set(s * 0.95, s * 1.15, s * 0.95);
    dummy.updateMatrix();
    crownMesh.setMatrixAt(i, dummy.matrix);
  });
  root.add(trunkMesh, crownMesh);

  // Warm Heritage Streetlamps along N206, Molendam Quays, and Marktplein
  const lampSpots: [number, number][] = [];
  for (let x = -1260; x <= -880; x += 64) {
    lampSpots.push([x, -11.5], [x, 14.5]);
  }
  for (let z = -170; z <= 170; z += 42) {
    if (Math.abs(z) < 16) continue;
    lampSpots.push([-1503, z], [-1537, z]);
  }
  for (const [lx, lz] of [
    [-1438, -58],
    [-1352, -58],
    [-1438, -134],
    [-1352, -134],
  ]) {
    lampSpots.push([lx, lz]);
  }
  const lampPoles = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.12, 0.18, 6.8, 6),
    new THREE.MeshStandardMaterial({ color: 0x1e3a34, metalness: 0.55, roughness: 0.45 }),
    lampSpots.length,
  );
  const lampBulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.38, 8, 8), lampEmissiveMat, lampSpots.length);
  lampSpots.forEach(([lx, lz], i) => {
    dummy.position.set(lx, 3.4, lz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    lampPoles.setMatrixAt(i, dummy.matrix);

    dummy.position.set(lx, 6.9, lz);
    dummy.updateMatrix();
    lampBulbs.setMatrixAt(i, dummy.matrix);
  });
  root.add(lampPoles, lampBulbs);

  // =========================================================================
  // 10. ENTERABLE PARKED CARS, RIDEABLE DUTCH BICYCLES & COLLECTIBLE RINGS
  // =========================================================================
  const parkedCarSpots: [number, number, number, number, string, string][] = [
    [-1448, -22, Math.PI / 2, 0x38bdf8, 'assets/models/kenney-cars/hatchback-sports.glb', 'wayfort-civic-rs'],
    [-1340, -68, 0, 0xfacc15, 'assets/models/kenney-cars/sedan.glb', 'bavaria-m4-sedan'],
    [-1380, 56, -Math.PI / 2, 0xf97316, 'assets/models/kenney-cars/van.glb', 'sierra-titan-suv'],
    [-1576, 16, 0, 0xef4444, 'assets/models/kenney-cars/sedan-sports.glb', 'bavaria-m4-sedan'],
  ];

  const bikeSpots: [number, number, number][] = [
    [-1504, -18, 0.2],
    [-1504, 18, -0.3],
    [-1536, -18, 2.9],
    [-1442, -32, 0.6],
    [-1350, -32, -0.5],
  ];

  const cashRingCoords: Vec3Tuple[] = [
    { x: -1020, y: 2.0, z: 0 }, // Scenic N206 polder straightaway
    { x: -1240, y: 2.0, z: 0 }, // Molendam town entrance
    { x: -1520, y: 2.0, z: 0 }, // Right over the iconic Dutch Drawbridge!
    { x: -1494, y: 2.0, z: -110 }, // Oostkade canal cruise
    { x: -1720, y: 2.0, z: 80 }, // Westsingel tulip view
  ];

  return {
    windmillBlades,
    interactiveZones,
    parkedCarSpots,
    bikeSpots,
    cashRingCoords,
  };
}
