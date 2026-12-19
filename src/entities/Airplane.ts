import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Cross sections are in local metres for the prop planes. The airliner is scaled as a unit.
export function aircraft(color: number, jet: boolean, variant: number) {
  const group = new THREE.Group(),
    gear = new THREE.Group(),
    prop = new THREE.Group();
  const batches = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const finish = (c: number, roughness = 0.38, metalness = 0.2) =>
    new THREE.MeshStandardMaterial({ color: c, roughness, metalness });
  const paint = finish(color),
    ivory = finish(0xf1f2ed),
    dark = finish(0x1d2530),
    tyre = finish(0x181a1d, 0.91, 0);
  const metal = finish(0x919ba4, 0.29, 0.72),
    glass = finish(0x14293c, 0.13, 0.54);
  const high = variant === 1,
    sport = variant === 2;

  function add(geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent = group) {
    if (parent !== group) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      parent.add(m);
      return;
    }
    const list = batches.get(mat) ?? [];
    list.push((geo.index ? geo.toNonIndexed() : geo).translate(x, y, z));
    batches.set(mat, list);
  }
  function oval(m: THREE.Material, x: number, y: number, z: number, a: number, b: number, c: number) {
    add(new THREE.SphereGeometry(1, 20, 12).scale(a, b, c), m, x, y, z);
  }
  function rod(a: number[], b: number[], r: number, m: THREE.Material, parent = group) {
    const from = new THREE.Vector3(...a),
      to = new THREE.Vector3(...b);
    const dir = to.clone().sub(from),
      mid = from.lerp(to, 0.5);
    const geo = new THREE.CylinderGeometry(r, r, dir.length(), 10);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
    add(geo, m, mid.x, mid.y, mid.z, parent);
  }
  // Loft a continuous skin from the raised tail cone to the nose.
  const stations = jet
    ? [
        [-4.68, 0.04, 1.71],
        [-4, 0.22, 1.55],
        [-3.4, 0.375, 1.38],
        [-2.8, 0.485, 1.29],
        [-2.2, 0.51, 1.27],
        [3.3, 0.51, 1.27],
        [3.66, 0.47, 1.24],
        [4, 0.375, 1.16],
        [4.32, 0.24, 1.1],
        [4.46, 0.11, 1.08],
        [4.49, 0.005, 1.08],
      ]
    : [
        [-4.32, 0.085, 1.67],
        [-3.4, 0.174, 1.59],
        [-1.28, 0.376, 1.4],
        [0.12, 0.562, 1.34],
        [1.45, 0.535, 1.34],
        [2.46, 0.41, 1.32],
        [2.74, 0.32, 1.32],
        [2.8, 0.05, 1.32],
      ];
  const points: number[] = [],
    indices: number[] = [];
  stations.forEach(([z, r, y], j) => {
    for (let i = 0; i < 32; i++) {
      const a = (i * Math.PI) / 16;
      points.push(r * Math.cos(a), y + r * Math.sin(a), z);
      if (j) {
        const u = (j - 1) * 32 + i,
          v = (j - 1) * 32 + ((i + 1) % 32);
        indices.push(u, v, u + 32, v, v + 32, u + 32);
      }
    }
  });
  const shell = new THREE.BufferGeometry();
  shell.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  shell.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((points.length / 3) * 2), 2));
  shell.setIndex(indices);
  shell.computeVertexNormals();
  add(shell, ivory, 0, 0, 0);
  function panel(path: number[][], thickness: number) {
    const outline = new THREE.Shape(path.map(([a, b]) => new THREE.Vector2(a, b)));
    return new THREE.ExtrudeGeometry(outline, {
      depth: thickness,
      bevelSize: 0.012,
      bevelThickness: 0.012,
      bevelSegments: 1,
    });
  }
  const fin = panel(
    jet
      ? [
          [0, 0],
          [1.05, 1.54],
          [1.45, 1.54],
          [1.25, 0],
        ]
      : [
          [0, 0],
          [0.71, 1.28],
          [1.16, 1.26],
          [1.04, 0],
        ],
    0.09,
  );
  add(fin.rotateY(Math.PI / 2), paint, -0.045, 1.6, -3.04);
  const wingY = jet ? 1.03 : high ? 2.16 : sport ? 1.05 : 1.13;
  const span = jet ? 4.48 : high ? 5.84 : sport ? 4.19 : 5.12;
  const sweep = jet ? 2.08 : sport ? 1.33 : 0.65;
  for (const s of [-1, 1]) {
    const wing = panel(
      [
        [0, -1.15],
        [s * span, sweep - 1.15],
        [s * span, sweep - 0.55],
        [s * span * 0.42, 0.66],
        [0, 1.13],
      ],
      jet ? 0.069 : 0.102,
    );
    add(wing.rotateX(-Math.PI / 2).rotateZ(s * (jet ? 0.066 : high ? 0.013 : 0.058)), ivory, 0, wingY, 0);
    const tipY = wingY + span * (jet ? 0.066 : high ? 0.013 : 0.058);
    const tipZ = 0.85 - sweep;
    add(new THREE.BoxGeometry(0.185, 0.13, 0.618), paint, s * span, tipY + 0.045, tipZ);
    if (jet)
      add(
        panel(
          [
            [0, 0],
            [0.48, 0.57],
            [0.71, 0.56],
            [0.61, 0],
          ],
          0.036,
        )
          .rotateY(Math.PI / 2)
          .rotateZ(-s * 0.34),
        paint,
        s * span,
        tipY,
        tipZ + 0.31,
      );
    const lamp = new THREE.MeshBasicMaterial({ color: s > 0 ? 0xff3020 : 0x00ff99 });
    oval(lamp, s * (span + 0.09), tipY + 0.065, tipZ + 0.23, 0.04, 0.046, 0.078);
    const tail = panel(
      [
        [0, 0],
        [s * 1.72, 0.79],
        [s * 1.72, 1.18],
        [0, 1.06],
      ],
      0.056,
    );
    add(tail.rotateX(-Math.PI / 2).rotateZ(s * 0.08), ivory, 0, 1.56, -3.04);
    if (jet) {
      // Window band, passenger doors and cockpit glazing.
      for (let i = -13; i <= 18; i++) {
        const z = i * 0.162;
        if (Math.abs(i + 11) < 2 || Math.abs(i - 16) < 2) continue;
        oval(glass, s * 0.499, 1.395, z, 0.024, 0.062, 0.043);
      }
      for (const z of [-1.78, 2.59]) {
        add(new THREE.BoxGeometry(0.024, 0.44, 0.222), metal, s * 0.5, 1.3, z);
        add(new THREE.BoxGeometry(0.026, 0.402, 0.195), ivory, s * 0.504, 1.3, z);
        oval(glass, s * 0.518, 1.39, z, 0.01, 0.041, 0.039);
      }
      oval(glass, s * 0.275, 1.413, 3.892, 0.129, 0.101, 0.224);
      add(
        new THREE.BoxGeometry(0.27, 0.145, 0.09).rotateX(-0.6).rotateY(s * 0.32),
        glass,
        s * 0.134,
        1.375,
        4.089,
      );
      rod([s * 0.47, 1.065, -2.36], [s * 0.47, 1.065, 3.3], 0.038, paint);
      // Wing pylons and high-bypass nacelles with intake lips and recessed fans.
      const x = s * 1.64;
      add(new THREE.BoxGeometry(0.128, 0.467, 0.65).rotateX(0.21), ivory, x, 1.016, 0.36);
      add(new THREE.CylinderGeometry(0.337, 0.262, 1.08, 32).rotateX(Math.PI / 2), paint, x, 0.675, 0.47);
      add(new THREE.TorusGeometry(0.309, 0.035, 8, 32), metal, x, 0.675, 1.024);
      add(new THREE.CircleGeometry(0.295, 32), dark, x, 0.675, 1.015);
      for (let j = 0; j < 12; j++) {
        const a = (j * Math.PI) / 6;
        add(
          new THREE.BoxGeometry(0.026, 0.207, 0.008).rotateZ(-a + 0.21),
          metal,
          x + 0.16 * Math.sin(a),
          0.675 + 0.16 * Math.cos(a),
          1.024,
        );
      }
      oval(metal, x, 0.675, 1.03, 0.073, 0.073, 0.1);
      add(new THREE.CylinderGeometry(0.215, 0.169, 0.36, 20).rotateX(Math.PI / 2), dark, x, 0.675, -0.189);
    } else {
      if (high) rod([s * 0.43, 1.02, 0.12], [s * 3.47, 2.16, 0.09], 0.037, ivory);
      rod([s * 0.394, 1.34, -1.24], [s * 0.57, 1.32, 0.19], 0.046, paint);
      rod([s * 0.57, 1.32, 0.19], [s * 0.42, 1.32, 2.46], 0.046, paint);
      rod([s * 0.127, 1.65, -4.06], [s * 0.394, 1.34, -1.24], 0.046, paint);
      rod([s * 0.5, 1.59, 0.66], [s * 0.29, 2.125, 0.66], 0.041, ivory);
      oval(dark, s * 0.212, 1.38, 2.713, 0.093, 0.057, 0.036);
    }
  }
  if (!jet) {
    oval(glass, 0, 1.715, 0.591, 0.514, high ? 0.525 : 0.556, sport ? 1.19 : 1.04);
    oval(paint, 0, 2.17, 0.54, 0.39, 0.115, 0.592);
    oval(paint, 0, 1.32, 2.83, 0.21, 0.21, 0.319);
    prop.position.set(0, 1.32, 2.813);
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      add(
        new THREE.SphereGeometry(1, 12, 8).scale(0.074, 0.593, 0.03).rotateZ(-a),
        dark,
        0.61 * Math.sin(a),
        0.61 * Math.cos(a),
        0,
        prop,
      );
      add(
        new THREE.BoxGeometry(0.084, 0.085, 0.043).rotateZ(-a),
        paint,
        1.132 * Math.sin(a),
        1.132 * Math.cos(a),
        0,
        prop,
      );
    }
  }
  for (const side of [-1, 0, 1]) {
    const x = side * (jet ? 0.812 : 1.01),
      z = side ? -0.44 : jet ? 3.12 : 2.08;
    const r = jet ? 0.147 : 0.212;
    rod([x * 0.57, 1.182, z], [x, r, z], jet ? 0.037 : 0.049, metal, gear);
    for (const offset of jet ? [-0.078, 0.078] : [0]) {
      add(new THREE.CylinderGeometry(r, r, 0.119, 20).rotateZ(Math.PI / 2), tyre, x + offset, r, z, gear);
      add(
        new THREE.CylinderGeometry(r * 0.56, r * 0.56, 0.129, 20).rotateZ(Math.PI / 2),
        metal,
        x + offset,
        r,
        z,
        gear,
      );
    }
  }
  for (const [mat, parts] of batches) {
    const mesh = new THREE.Mesh(mergeGeometries(parts), mat);
    mesh.castShadow = true;
    group.add(mesh);
    parts.forEach((g) => g.dispose());
  }
  group.add(prop, gear);
  if (jet) group.scale.setScalar(3.9);
  return {
    group,
    animate: (dt: number, thrust: boolean) => {
      prop.rotation.z += dt * (thrust ? 35 : 8);
      if (jet || sport) {
        gear.position.y =
          dt === 0 ? 0 : THREE.MathUtils.damp(gear.position.y, group.position.y > 14 ? 1 : 0, 3, dt);
        gear.visible = gear.position.y < 0.96;
      }
    },
  };
}
