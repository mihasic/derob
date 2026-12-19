import * as THREE from 'three';
import { Masonry } from './Airfield';
import type { PhysicsWorld } from '../physics/PhysicsWorld';

export interface EastHotelSpec {
  cx: number;
  cz: number;
  stone: number;
  accent: number;
  name: string;
}

export const EAST_HOTELS: EastHotelSpec[] = [
  { cx: 910, cz: -280, stone: 0xdacdb9, accent: 0x8f2d38, name: 'HOTEL GRAND OOST' },
  { cx: 1090, cz: -280, stone: 0xc0ad95, accent: 0x1f5f6b, name: 'HOTEL PANORAMA' },
  { cx: 1090, cz: -40, stone: 0xab694d, accent: 0x2c4c7e, name: 'HOTEL LINDEN' },
];

export function isEastHotelSlot(x: number, z: number): EastHotelSpec | undefined {
  return EAST_HOTELS.find((h) => Math.abs(h.cx - x) < 1 && Math.abs(h.cz - z) < 1);
}

/**
 * Builds an enterable 3-floor city hotel matching the surrounding East District architecture:
 *  - Floor 1: Reception lobby, full restaurant (tables, chairs, bar/kitchen), and restrooms.
 *  - Floors 2 & 3: Central corridor with 4 separate guest suites per floor (8 total),
 *    each containing a bedroom and a private bathroom with walk-in shower, toilet, and sink.
 *  - Full walkable staircase connecting all 3 floors with Rapier static colliders.
 */
export function buildEastHotel(root: THREE.Group, physics: PhysicsWorld, spec: EastHotelSpec) {
  const { cx, cz, stone, accent, name } = spec;
  const m = new Masonry();

  const cream = 0xf3e7cb;
  const glass = 0x284456;
  const showerGlass = 0x9bd3e6;
  const wallIn = 0xf5f0e6;
  const bathTile = 0xdbe7ec;
  const woodDark = 0x5c3d28;
  const woodWarm = 0x8c5e3c;
  const woodLight = 0xb8895a;
  const marble = 0xe8e2d5;
  const porcelain = 0xf8fafc;
  const chrome = 0x94a3b8;
  const linen = 0xfefce8;
  const restaurantFloor = 0x7b4f34;

  const FH = 4.0;
  const H = FH * 3; // 12.0m interior height (3 floors)

  const solid = (lx: number, y: number, lz: number, w: number, h: number, d: number, color: number) => {
    m.box(cx + lx, y, cz + lz, w, h, d, color);
    physics.addStaticBox(cx + lx, y, cz + lz, w / 2, h / 2, d / 2);
  };

  const deco = (lx: number, y: number, lz: number, w: number, h: number, d: number, color: number) => {
    m.box(cx + lx, y, cz + lz, w, h, d, color);
  };

  // --- FLOOR SLABS & ROOF ---
  // Ground floor slab (top at y = 0.08)
  solid(0, 0.04, 0, 39, 0.08, 40, marble);
  // Restaurant warm wood inlay
  deco(-7.5, 0.09, -4.5, 22, 0.02, 29, restaurantFloor);
  // Lobby red/accent carpet runner from entrance to reception
  deco(0, 0.09, 14.5, 3.8, 0.02, 10.5, accent);

  // Floor 2 slab (y = 3.9, h = 0.2 -> top at y = 4.0)
  // Cutout over Flight 1: lx in [11.5, 15.4], lz in [-3.0, 5.5]
  solid(-4.0, 3.9, 0, 31.0, 0.2, 40.0, woodLight); // lx in [-19.5, 11.5]
  solid(15.5, 3.9, -11.5, 8.0, 0.2, 17.0, woodLight); // lx in [11.5, 19.5], lz in [-20, -3]
  solid(15.5, 3.9, 12.75, 8.0, 0.2, 14.5, woodLight); // lx in [11.5, 19.5], lz in [5.5, 20]
  solid(17.45, 3.9, 1.25, 4.1, 0.2, 8.5, woodLight); // lx in [15.4, 19.5], lz in [-3, 5.5]

  // Floor 3 slab (y = 7.9, h = 0.2 -> top at y = 8.0)
  // Cutout over Flight 2: lx in [15.4, 19.5], lz in [-3.5, 5.0]
  solid(-4.0, 7.9, 0, 31.0, 0.2, 40.0, woodLight); // lx in [-19.5, 11.5]
  solid(15.5, 7.9, -11.75, 8.0, 0.2, 16.5, woodLight); // lx in [11.5, 19.5], lz in [-20, -3.5]
  solid(15.5, 7.9, 12.5, 8.0, 0.2, 15.0, woodLight); // lx in [11.5, 19.5], lz in [5.0, 20]
  solid(13.45, 7.9, 0.75, 3.9, 0.2, 8.5, woodLight); // lx in [11.5, 15.4], lz in [-3.5, 5.0]

  // Roof slab, cornice & rooftop HVAC (matching other East District blocks)
  solid(0, H + 0.15, 0, 39.2, 0.3, 40.2, cream);
  deco(0, H + 0.45, 0, 40.2, 0.5, 41.2, cream);
  deco(0, H + 1.7, 0, 13, 2.4, 9, 0x656963);

  // --- EXTERIOR WALLS (matching East District style, with open South entrance) ---
  // North wall (lz = -19.75)
  solid(0, H / 2, -19.75, 39, H, 0.5, stone);
  // West wall (lx = -19.25)
  solid(-19.25, H / 2, 0, 0.5, H, 40, stone);
  // East wall (lx = +19.25)
  solid(19.25, H / 2, 0, 0.5, H, 40, stone);

  // South wall (lz = +19.75) with wide 4.6m x 3.4m open entrance at lx in [-2.3, 2.3]
  solid(-10.9, H / 2, 19.75, 17.2, H, 0.5, stone); // lx in [-19.5, -2.3]
  solid(10.9, H / 2, 19.75, 17.2, H, 0.5, stone); // lx in [2.3, 19.5]
  solid(0, 7.7, 19.75, 4.6, 8.6, 0.5, stone); // above entrance (y = 3.4..12.0)

  // Exterior architectural trim: window bands, pilasters, canopy
  for (const face of [-1, 1]) {
    // Upper floor window bands (Floors 2 & 3)
    for (let floor = 1; floor <= 2; floor++) {
      const y = floor * FH + 2.1;
      deco(0, y, 20.02 * face, 36, 2.0, 0.14, glass);
      deco(19.52 * face, y, 0, 0.14, 2.0, 36, glass);
    }
    // Ground floor storefront windows (split on South face around entrance)
    if (face === -1) {
      deco(0, 2.0, -20.02, 36, 3.2, 0.14, glass);
    } else {
      deco(-11, 2.0, 20.02, 15, 3.2, 0.14, glass);
      deco(11, 2.0, 20.02, 15, 3.2, 0.14, glass);
    }
    deco(19.52 * face, 2.0, 0, 0.14, 3.2, 36, glass);
    // Pilasters
    for (let k = -2; k <= 2; k++) {
      if (face === 1 && k === 0) continue;
      deco(k * 7, H / 2, 20.05 * face, 0.65, H, 0.42, stone);
      deco(19.55 * face, H / 2, k * 7, 0.42, H, 0.65, stone);
    }
  }
  // Entrance canopy & warm portal frame
  deco(0, 3.65, 21.5, 7.4, 0.38, 3.4, accent);
  deco(-2.45, 1.75, 20.05, 0.3, 3.5, 0.5, cream);
  deco(2.45, 1.75, 20.05, 0.3, 3.5, 0.5, cream);
  deco(0, 3.45, 20.05, 5.2, 0.3, 0.5, cream);

  // --- STAIRWELL (East side, connecting Floor 1 -> Floor 2 -> Floor 3) ---
  // Flight 1: Floor 1 (y=0) -> Floor 2 (y=4.0), lx in [12.0, 15.2], lz from +5.0 to -3.0
  const steps = 16;
  const stepRise = FH / steps; // 0.25m
  const stepRun = 8.0 / steps; // 0.50m
  for (let i = 0; i < steps; i++) {
    const sy = i * stepRise + stepRise / 2;
    const sz = 5.0 - (i + 0.5) * stepRun;
    solid(13.6, sy, sz, 3.2, stepRise, stepRun + 0.04, woodWarm);
  }
  // Flight 2: Floor 2 (y=4.0) -> Floor 3 (y=8.0), lx in [15.6, 18.8], lz from -3.0 to +5.0
  for (let i = 0; i < steps; i++) {
    const sy = FH + i * stepRise + stepRise / 2;
    const sz = -3.0 + (i + 0.5) * stepRun;
    solid(17.2, sy, sz, 3.2, stepRise, stepRun + 0.04, woodWarm);
  }
  // Stairwell safety railings on Floor 2 & Floor 3 cutouts
  solid(11.6, FH + 0.55, 1.25, 0.16, 1.1, 8.5, woodDark); // Floor 2 West rail
  solid(13.5, FH + 0.55, 5.45, 3.9, 1.1, 0.16, woodDark); // Floor 2 South rail
  solid(15.45, FH * 2 + 0.55, 0.75, 0.16, 1.1, 8.5, woodDark); // Floor 3 West rail
  solid(17.45, FH * 2 + 0.55, -3.45, 4.0, 1.1, 0.16, woodDark); // Floor 3 North rail

  // --- FLOOR 1: RECEPTION LOBBY, RESTAURANT & RESTROOMS ---
  // Reception desk (South-East lobby)
  solid(6.5, 0.55, 11.5, 5.0, 1.1, 1.1, woodDark);
  deco(6.5, 1.12, 11.5, 5.2, 0.08, 1.25, marble);
  deco(6.5, 1.38, 11.3, 0.55, 0.42, 0.08, 0x1e293b); // computer screen
  deco(6.5, 2.2, 9.2, 4.4, 1.4, 0.14, woodWarm); // key rack wall panel

  // Lobby lounge seating (South-West of entrance)
  solid(-7.5, 0.35, 14.5, 2.8, 0.7, 1.0, accent);
  solid(-7.5, 0.65, 15.0, 2.8, 0.6, 0.25, accent);
  solid(-7.5, 0.25, 12.6, 1.6, 0.5, 0.9, woodDark); // coffee table

  // Partition between Lobby & Restaurant (with wide 5m open archway)
  solid(-14.0, 2.0, 9.8, 10.0, 3.9, 0.3, wallIn);
  solid(4.0, 2.0, 9.8, 0.3, 3.9, 8.0, wallIn); // East side of restaurant

  // Restaurant Bar / Kitchen counter along North wall (lz = -15.5)
  solid(-8.0, 0.55, -15.2, 14.0, 1.1, 1.2, woodDark);
  deco(-8.0, 1.13, -15.2, 14.2, 0.08, 1.35, marble);
  deco(-12.0, 1.45, -15.2, 0.8, 0.55, 0.6, chrome); // espresso machine
  deco(-4.0, 2.3, -19.2, 12.0, 1.8, 0.45, woodWarm); // bar shelves
  for (let s = 0; s < 5; s++) {
    const sx = -13.0 + s * 2.5;
    deco(sx, 0.35, -13.6, 0.45, 0.7, 0.45, woodWarm); // bar stools
    deco(sx, 0.72, -13.6, 0.5, 0.08, 0.5, accent);
  }

  // Restaurant Dining Tables (2 columns x 3 rows = 6 tables with chairs & plates)
  for (const tx of [-13.5, -5.5]) {
    for (const tz of [-9.5, -3.0, 3.5]) {
      solid(tx, 0.42, tz, 2.0, 0.84, 1.3, woodDark);
      deco(tx, 0.86, tz, 2.08, 0.06, 1.38, linen); // tablecloth
      // Plates & centerpiece
      deco(tx - 0.55, 0.91, tz, 0.32, 0.04, 0.32, porcelain);
      deco(tx + 0.55, 0.91, tz, 0.32, 0.04, 0.32, porcelain);
      deco(tx, 1.0, tz, 0.14, 0.22, 0.14, 0xfbbf24); // candle/lamp
      // Chairs around table
      for (const side of [-1, 1]) {
        deco(tx - 0.5, 0.28, tz + side * 1.05, 0.5, 0.56, 0.5, woodWarm);
        deco(tx + 0.5, 0.28, tz + side * 1.05, 0.5, 0.56, 0.5, woodWarm);
      }
    }
  }

  // Ground-floor Restrooms (North-East corner: lx in [6.5, 19.0], lz in [-19.5, -11.0])
  deco(12.75, 0.09, -15.25, 12.2, 0.02, 8.2, bathTile);
  solid(6.5, 2.0, -15.25, 0.3, 3.9, 8.5, wallIn); // West restroom wall
  solid(14.5, 2.0, -11.0, 9.0, 3.9, 0.3, wallIn); // South wall (open doorway lx in [6.5, 10.0])
  // 2 Toilet stalls along North wall
  for (let i = 0; i < 2; i++) {
    const bx = 9.0 + i * 3.6;
    solid(bx + 1.8, 1.25, -17.5, 0.15, 2.5, 3.6, wallIn); // stall divider
    // Toilet bowl + cistern
    solid(bx, 0.24, -18.5, 0.52, 0.48, 0.65, porcelain);
    solid(bx, 0.68, -18.95, 0.56, 0.55, 0.26, porcelain);
  }
  // Restroom sinks + mirrors along East wall
  for (const sz of [-13.5, -16.5]) {
    solid(18.4, 0.45, sz, 0.75, 0.9, 1.2, woodLight);
    deco(18.35, 0.93, sz, 0.55, 0.1, 0.7, porcelain);
    deco(18.92, 1.65, sz, 0.08, 0.95, 1.0, showerGlass); // mirror
  }

  // --- FLOORS 2 & 3: GUEST ROOM SUITES (4 separate suites per floor = 8 suites) ---
  const buildSuite = (floorY: number, xMin: number, xMax: number, zMin: number, zMax: number, doorOnSouth: boolean) => {
    const doorZ = doorOnSouth ? zMax : zMin;
    const outerZ = doorOnSouth ? zMin : zMax;
    const zSign = doorOnSouth ? -1 : 1; // points into the suite from corridor
    const suiteW = xMax - xMin;
    const suiteCx = (xMin + xMax) / 2;
    const suiteCz = (zMin + zMax) / 2;

    // Corridor-facing wall with 1.8m open doorway near the bedroom side
    const doorX = xMin + 3.2;
    const leftW = doorX - 0.9 - xMin;
    if (leftW > 0.2) solid(xMin + leftW / 2, floorY + 1.95, doorZ, leftW, 3.9, 0.28, wallIn);
    const rightStart = doorX + 0.9;
    const rightW = xMax - rightStart;
    if (rightW > 0.2) solid(rightStart + rightW / 2, floorY + 1.95, doorZ, rightW, 3.9, 0.28, wallIn);
    solid(doorX, floorY + 3.35, doorZ, 1.8, 1.1, 0.28, wallIn); // lintel above doorway

    // Partition wall dividing Bedroom (West ~62%) and Private Bathroom (East ~38%)
    const bathX = xMax - 5.0;
    // Leave 1.5m doorway between bedroom & bathroom near the corridor side
    const bathDoorZ = doorZ + zSign * 2.2;
    const seg1Len = Math.abs(bathDoorZ - zSign * 0.75 - doorZ);
    if (seg1Len > 0.2) {
      solid(bathX, floorY + 1.95, doorZ + (zSign * seg1Len) / 2, 0.24, 3.9, seg1Len, wallIn);
    }
    const seg2Start = bathDoorZ + zSign * 0.75;
    const seg2Len = Math.abs(outerZ - seg2Start);
    if (seg2Len > 0.2) {
      solid(bathX, floorY + 1.95, seg2Start + (zSign * seg2Len) / 2, 0.24, 3.9, seg2Len, wallIn);
    }
    solid(bathX, floorY + 3.35, bathDoorZ, 0.24, 1.1, 1.5, wallIn);

    // --- BEDROOM ---
    const bedCx = (xMin + bathX) / 2;
    // Double bed against the outer/side wall
    const bedZ = outerZ - zSign * 3.2;
    solid(bedCx, floorY + 0.28, bedZ, 2.4, 0.56, 2.6, woodDark); // bed frame
    deco(bedCx, floorY + 0.58, bedZ, 2.26, 0.22, 2.46, linen); // mattress
    deco(bedCx, floorY + 0.62, bedZ - zSign * 0.35, 2.28, 0.2, 1.6, accent); // blanket
    deco(bedCx - 0.55, floorY + 0.76, bedZ + zSign * 0.85, 0.75, 0.16, 0.45, porcelain); // pillow 1
    deco(bedCx + 0.55, floorY + 0.76, bedZ + zSign * 0.85, 0.75, 0.16, 0.45, porcelain); // pillow 2
    solid(bedCx, floorY + 0.75, bedZ + zSign * 1.25, 2.5, 1.2, 0.16, woodWarm); // headboard
    // Nightstands + lamps
    for (const side of [-1, 1]) {
      solid(bedCx + side * 1.65, floorY + 0.32, bedZ + zSign * 0.9, 0.65, 0.64, 0.55, woodWarm);
      deco(bedCx + side * 1.65, floorY + 0.82, bedZ + zSign * 0.9, 0.24, 0.36, 0.24, 0xfef08a);
    }
    // Wardrobe & desk
    solid(xMin + 0.7, floorY + 1.15, suiteCz, 0.9, 2.3, 2.2, woodDark);
    solid(bedCx, floorY + 0.4, doorZ + zSign * 1.1, 1.6, 0.8, 0.7, woodLight);

    // --- PRIVATE BATHROOM (Walk-in Shower + Toilet + Sink) ---
    const bathCx = (bathX + xMax) / 2;
    deco(bathCx, floorY + 0.02, suiteCz, xMax - bathX - 0.3, 0.04, Math.abs(zMax - zMin) - 0.4, bathTile);

    // Walk-in Shower cabin in the far corner
    const shX = xMax - 1.45;
    const shZ = outerZ - zSign * 1.75;
    deco(shX, floorY + 0.08, shZ, 2.1, 0.14, 2.1, porcelain); // shower tray
    solid(shX - 1.05, floorY + 1.15, shZ, 0.1, 2.2, 2.1, showerGlass); // glass partition
    deco(shX + 0.9, floorY + 2.15, shZ, 0.12, 0.12, 0.12, chrome); // showerhead arm
    deco(shX + 0.65, floorY + 2.1, shZ, 0.35, 0.06, 0.35, chrome); // rain showerhead
    deco(shX + 0.92, floorY + 1.25, shZ, 0.1, 0.22, 0.32, chrome); // shower mixer

    // Toilet
    const wcX = bathX + 1.1;
    const wcZ = outerZ - zSign * 1.4;
    solid(wcX, floorY + 0.24, wcZ, 0.52, 0.48, 0.68, porcelain);
    solid(wcX, floorY + 0.68, wcZ + zSign * 0.25, 0.56, 0.55, 0.26, porcelain);

    // Sink vanity & mirror
    const sinkZ = doorZ + zSign * 4.5;
    solid(xMax - 0.65, floorY + 0.45, sinkZ, 0.75, 0.9, 1.4, woodLight);
    deco(xMax - 0.68, floorY + 0.93, sinkZ, 0.52, 0.1, 0.72, porcelain);
    deco(xMax - 0.18, floorY + 1.65, sinkZ, 0.08, 0.95, 1.1, showerGlass);

    // Suppress unused variable warning for suiteW
    void suiteW;
  };

  for (let floor = 1; floor <= 2; floor++) {
    const fy = floor * FH;
    // Corridor carpet runner
    deco(-4.0, fy + 0.02, 0, 30.0, 0.03, 3.2, accent);

    // Dividing wall between West suites and East suites (lx = -3.8)
    solid(-3.8, fy + 1.95, -11.5, 0.28, 3.9, 16.0, wallIn);
    solid(-3.8, fy + 1.95, 11.5, 0.28, 3.9, 16.0, wallIn);

    // Separating wall between East suites and Stairwell (lx = 11.4)
    solid(11.4, fy + 1.95, -11.5, 0.28, 3.9, 16.0, wallIn);
    solid(11.4, fy + 1.95, 11.5, 0.28, 3.9, 16.0, wallIn);

    // 4 Separate Suites per floor:
    // North-West & North-East (corridor at z = -3.5, outer wall at z = -19.5)
    buildSuite(fy, -19.0, -3.95, -19.5, -3.5, true);
    buildSuite(fy, -3.65, 11.25, -19.5, -3.5, true);
    // South-West & South-East (corridor at z = +3.5, outer wall at z = +19.5)
    buildSuite(fy, -19.0, -3.95, 3.5, 19.5, false);
    buildSuite(fy, -3.65, 11.25, 3.5, 19.5, false);
  }

  m.build(root);

  // Exterior "HOTEL" fascia sign above the entrance canopy
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = `#${accent.toString(16).padStart(6, '0')}`;
    ctx.fillRect(0, 0, 512, 96);
    ctx.strokeStyle = '#f8e7b5';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 500, 84);
    ctx.fillStyle = '#fff8dc';
    ctx.font = 'bold 42px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, 256, 50);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(6.6, 1.25),
    new THREE.MeshBasicMaterial({ map: tex }),
  );
  sign.position.set(cx, 4.45, cz + 20.32);
  root.add(sign);
}
