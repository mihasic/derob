import * as THREE from 'three';
import type { PhysicsWorld } from '../physics/PhysicsWorld';

export const HALF_WORLD = 6000;
export const ROAD_LIMIT = 1490;
export const ROAD_BOUNDS = {
  minX: -2180,
  maxX: ROAD_LIMIT,
  minZ: -ROAD_LIMIT,
  maxZ: ROAD_LIMIT,
} as const;
export const MAINLAND = 3500;
export const COAST = 580;
export function wrapAxis(value: number) {
  if (value >= -HALF_WORLD && value < HALF_WORLD) return value;
  return THREE.MathUtils.euclideanModulo(value + HALF_WORLD, 2 * HALF_WORLD) - HALF_WORLD;
}

export const strips = [
  { x: 0, z: 1240, label: 'Центральный' },
  { x: -2850, z: 1740, label: 'Запад' },
  { x: 2900, z: 1370, label: 'Восток' },
  { x: 160, z: 3480, label: 'Юг' },
  { x: -1870, z: -2480, label: 'Север' },
];

export function dryLand(x: number, z: number) {
  return (
    (Math.abs(x) < MAINLAND && z >= -MAINLAND && z <= COAST) ||
    strips.some((s, i) => Math.abs(x - s.x) < (i ? 620 : 380) && Math.abs(z - s.z) < (i ? 370 : 160))
  );
}

// The border lies in open ocean, beyond the sight line of either coast.
export function buildRegion(root: THREE.Group, physics: PhysicsWorld) {
  const block = new THREE.BoxGeometry();
  const tile = new THREE.Object3D();
  const fields: number[][] = [],
    buildings: number[][] = [],
    trees: number[][] = [];
  const palette = [0x829563, 0x697f4b, 0x9c9b57, 0x506f49, 0x70855b, 0xb49b64];
  let seed = 7629;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let x = -3375; x < 3500; x += 250)
    for (let z = -3375; z < 550; z += 250) {
      if (
        Math.max(Math.abs(x), Math.abs(z)) < 1620 ||
        (x > -2200 && x < -1000 && Math.abs(z) < 500) ||
        strips.some((s) => Math.abs(x - s.x) < 750 && Math.abs(z - s.z) < 500)
      )
        continue;
      fields.push([x, -0.029, z, 246, 0.015, 242, palette[Math.floor(rand() * palette.length)]]);
      if (rand() < 0.24) {
        for (let j = 0; j < 20; j++)
          trees.push([
            x + rand() * 200 - 100,
            7,
            z + rand() * 180 - 90,
            4 + rand() * 4,
            12 + rand() * 11,
            5,
            0x305642,
          ]);
      } else if (rand() < 0.24) {
        for (let j = 0; j < 4; j++) {
          const bx = x + j * 24 - 45;
          buildings.push([bx, 3.5, z, 16, 7, 30, 0xbcafa0], [bx, 7.3, z, 17, 0.75, 31, 0x7d4639]);
          physics.addStaticBox(bx, 3.75, z, 8, 3.75, 15);
        }
      }
    }

  for (const { x, z } of strips.slice(1)) {
    fields.push([x, -0.052, z, 1240, 0.17, 740, 0xbfb28b], [x, 0.045, z, 1170, 0.035, 686, 0x68825d]);
    fields.push([x, 0.082, z, 1020, 0.032, 52, 0x343b41]);
    for (const side of [-1, 1]) {
      fields.push([x, 0.106, z + 24 * side, 1000, 0.014, 0.45, 0xf2eee3]);
      for (let j = -5; j <= 5; j++) fields.push([x + 480 * side, 0.106, z + j * 3, 26, 0.012, 1.3, 0xf2eee3]);
      for (let j = 0; j < 48; j++) {
        trees.push([x + rand() * 1060 - 530, 6, z + side * (225 + rand() * 105), 5, 12 + rand() * 8, 5, 0x294e3e]);
      }
    }
    for (let i = -15; i <= 15; i++) fields.push([x + i * 30, 0.106, z, 14, 0.014, 0.54, 0xffffff]);
    fields.push([x, 0.075, z - 94, 410, 0.02, 126, 0x78818a]);
    for (let i = -2; i <= 2; i++) {
      const bx = x + 66 * i;
      buildings.push(
        [bx, 6, z - 130, 52, 12, 36, 0xc0c3bb],
        [bx, 12, z - 130, 54, 1, 39, 0x374852],
        [bx, 5, z - 111.8, 43, 10, 0.5, 0x5c6e7c],
      );
      physics.addStaticBox(bx, 6, z - 130, 26, 6, 18);
    }
    buildings.push([x + 180, 14, z - 95, 8, 28, 8, 0xdedbc8], [x + 180, 29, z - 95, 15, 5, 15, 0x234453]);
    physics.addStaticBox(x + 180, 15, z - 95, 4, 15, 4);
  }
  // Concrete perimeter with reflective warning panels at the drivable boundary.
  const { minX, maxX, minZ, maxZ } = ROAD_BOUNDS;
  const spanX = maxX - minX;
  const spanZ = maxZ - minZ;
  const midX = (minX + maxX) / 2;
  const midZ = (minZ + maxZ) / 2;
  const walls: [number, number, number, number, boolean][] = [
    [minX, midZ, 1, spanZ, true],
    [maxX, midZ, 1, spanZ, true],
    [midX, minZ, spanX, 1, false],
    [midX, maxZ, spanX, 1, false],
  ];
  for (const [wx, wz, w, d, alongZ] of walls) {
    physics.addStaticBox(wx, 0.65, wz, w / 2, 0.65, d / 2);
    buildings.push([wx, 0.65, wz, w, 1.3, d, 0x848786]);
    const start = (alongZ ? minZ : minX) + 20;
    const end = (alongZ ? maxZ : maxX) - 20;
    for (let j = start; j <= end; j += 30) {
      buildings.push([
        alongZ ? wx : j,
        1,
        alongZ ? j : wz,
        alongZ ? 1.1 : 5,
        0.45,
        alongZ ? 5 : 1.1,
        0xefaf35,
      ]);
    }
  }
  function batch(parts: number[][], geometry: THREE.BufferGeometry) {
    const mesh = new THREE.InstancedMesh(
      geometry,
      new THREE.MeshStandardMaterial({ roughness: 0.88 }),
      parts.length,
    );
    parts.forEach(([x, y, z, w, h, d, c], i) => {
      tile.position.set(x, y, z);
      tile.scale.set(w, h, d);
      tile.updateMatrix();
      mesh.setMatrixAt(i, tile.matrix);
      mesh.setColorAt(i, new THREE.Color(c));
    });
    mesh.receiveShadow = true;
    root.add(mesh);
  }
  batch(fields, block);
  batch(buildings, block);
  batch(trees, new THREE.ConeGeometry(1, 1, 7));
}
