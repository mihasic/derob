import * as THREE from 'three';
import { Masonry } from './Airfield';
import { buildEastHotel, isEastHotelSlot } from './EastHotel';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import type { RoadSegment } from './WayfortMap';

export const eastRoads: RoadSegment[] = [
  ...[-480, -240, 0].map((z) => ({ x1: 820, x2: 1380, z1: z, z2: z, width: 16 })),
  ...[1000, 1180, 1380].map((x) => ({ x1: x, x2: x, z1: -480, z2: 0, width: 16 })),
  ...[-140, -100].map((z) => ({ x1: 1180, x2: 1380, z1: z, z2: z, width: 10 })),
];

export function buildEastDistrict(root: THREE.Group, physics: PhysicsWorld) {
  const cream = 0xf3e7cb,
    glass = 0x284456;
  // Separate batches keep the detailed street fronts out of unrelated views.
  for (const cx of [910, 1090, 1280])
    for (const cz of [-360, -120]) {
      if (cx === 1280 && cz === -120) continue;
      const block = new Masonry();
      const width = cx === 1280 ? 180 : 160;
      for (const side of [-1, 1]) {
        block.box(cx, 0.035, cz + side * 108, width, 0.14, 7, 0xb6b1a6);
        block.box(cx + side * (width / 2 - 3), 0.035, cz, 6, 0.14, 208, 0xb6b1a6);
        for (let j = 0; j < 3; j++) {
          const x = cx + (j - 1) * 47,
            z = cz + side * 80;
          const hotel = isEastHotelSlot(x, z);
          if (hotel) {
            buildEastHotel(root, physics, hotel);
            continue;
          }
          const id = cx / 10 + cz / 10 + j * 5 + side * 3;
          const floors = 4 + (id % 9),
            h = floors * 3.35 + 4;
          const stone = [0xab694d, 0xc0ad95, 0x646e77, 0xdacdb9][id % 4];
          block.box(x, h / 2, z, 39, h, 40, stone);
          physics.addStaticBox(x, h / 2, z, 19.5, h / 2, 20);
          block.box(x, h + 0.3, z, 40, 0.6, 41, cream);
          block.box(x, h + 1.6, z, 13, 2.6, 9, 0x656963);
          for (const face of [-1, 1]) {
            block.box(x, 2, z + 20 * face, 36, 3.8, 0.24, glass);
            block.box(x, 4, z + 21 * face, 37, 0.34, 2.6, 0x3c514e);
            for (let floor = 0; floor < floors; floor++) {
              const y = 5.65 + floor * 3.35;
              block.box(x, y, z + 20 * face, 36, 2.15, 0.22, glass);
              block.box(x + 19.5 * face, y, z, 0.22, 2.15, 36, glass);
            }
            for (let k = -2; k <= 2; k++) {
              block.box(x + k * 7, h / 2, z + 20 * face, 0.65, h, 0.52, stone);
              block.box(x + 19.5 * face, h / 2, z + k * 7, 0.52, h, 0.65, stone);
            }
          }
        }
        // Garden courts with pedestrian paths and raised planting beds.
        block.box(cx, 0.015, cz + side * 37, 125, 0.09, 4, 0xcabda6);
        for (const x of [cx - 40, cx + 40]) block.box(x, 0.45, cz + side * 31, 27, 1, 3, 0x3a633b);
      }
      block.box(cx, 0.015, cz, 5, 0.09, 198, 0xcabda6);
      block.build(root);
    }

  const village = new Masonry();
  const brick = [0x944735, 0x743c32, 0xc2875d, 0x435850, 0xab5939, 0x713b30];
  const roofProfile = new THREE.Shape();
  roofProfile.moveTo(-4.2, 0);
  roofProfile.lineTo(4.2, 0);
  roofProfile.lineTo(0, 4.1);
  roofProfile.closePath();
  const roofs = new THREE.InstancedMesh(
    new THREE.ExtrudeGeometry(roofProfile, { depth: 13, bevelEnabled: false }),
    new THREE.MeshStandardMaterial(),
    32,
  );
  roofs.castShadow = roofs.receiveShadow = true;
  let index = 0;
  village.box(1280, 0.018, -120, 182, 0.07, 17, 0x337984);
  for (const side of [-1, 1]) {
    const quay = -120 + side * 9;
    village.box(1280, 0.08, quay + side * 3, 182, 0.18, 7, 0xb29b84);
    village.box(1280, 0.32, quay, 182, 0.7, 0.65, 0x704738);
    physics.addStaticBox(1280, 0.35, quay, 91, 0.35, 0.33);
    village.box(1280, 0.04, -120 + side * 28, 182, 0.18, 6, 0xbe9d82);
    for (let i = 0; i < 16; i++) {
      const x = 1203 + i * 10.2 + (i >= 8 ? 1 : 0),
        z = -120 + side * 37;
      const front = z - side * 6,
        h = 6.6 + (index % 3) * 0.52;
      const color = brick[(i * 5 + side + 6) % 6];
      village.box(x, h / 2, z, 8, h, 12, color);
      physics.addStaticBox(x, h / 2, z, 4, h / 2, 6);
      roofs.setMatrixAt(index, new THREE.Matrix4().makeTranslation(x, h, z - 6.5));
      roofs.setColorAt(index++, new THREE.Color(i % 3 === 0 ? 0x41444a : 0x9b4830));
      village.box(x + 2.5, h + 1.6, z + side * 3, 1, 4, 1, 0x66392e);
      village.box(x, h, front - side * 0.4, 8.5, 0.28, 0.6, cream);
      if (i % 3 !== 0) {
        for (let tier = 0; tier < 5; tier++) {
          const w = 8 - tier * 1.6;
          village.box(x, h + 0.44 + tier * 0.82, front - side * 0.65, w, 0.86, 0.46, color);
          village.box(x, h + 0.88 + tier * 0.82, front - side * 0.65, w + 0.18, 0.13, 0.55, cream);
        }
      }
      for (const column of [-1, 0, 1])
        for (const level of [0, 1]) {
          const wx = x + column * 2.52,
            door = column === -1 && level === 0;
          const y = level ? h - 1.6 : door ? 1.46 : 1.9;
          village.box(wx, y, front - side * 0.14, 1.81, door ? 2.8 : 2.26, 0.3, cream);
          village.box(wx, y, front - side * 0.31, 1.53, door ? 2.6 : 2, 0.1, door ? 0x18443d : glass);
          if (!door) {
            village.box(wx, y + 0.22, front - side * 0.38, 1.6, 0.09, 0.08, cream);
            village.box(wx, y, front - side * 0.38, 0.085, 2, 0.08, cream);
          }
        }
      village.box(x, h + 1.62, front - side * 0.91, 1.24, 1.45, 0.14, cream);
      village.box(x, h + 1.62, front - side, 1, 1.2, 0.09, glass);
      village.box(x + 1.25, 0.41, front - side * 0.75, 4.6, 0.62, 0.7, 0x38613f);
      village.box(x + 1.25, 0.8, front - side * 0.75, 4.4, 0.2, 0.6, [0xd53547, 0xffb636, 0xdc6792][i % 3]);
      village.box(x, 1, z + side * 14, 9, 2, 1.4, 0x3b603b);
    }
  }
  root.add(roofs);
  village.build(root);
}
