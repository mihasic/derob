import * as THREE from 'three';

// Faceted single-engine airframe. The nose points down local +Z.
export function fighter() {
  const group = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({
    color: 0x566677,
    roughness: 0.55,
    metalness: 0.34,
    flatShading: true,
  });
  const graphite = new THREE.MeshStandardMaterial({ color: 0x253241, roughness: 0.54, metalness: 0.5 });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x14202b,
    metalness: 0.62,
    roughness: 0.11,
    clearcoat: 1,
  });
  const enamel = new THREE.MeshStandardMaterial({ color: 0xbd622b });
  const gear = new THREE.Group();
  group.add(gear);
  function part(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
    parent = group,
  ) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }
  // Loft the fuselage through elliptical sections from nozzle to radome.
  const stations = [
    [-6, 0.78, 0.73, 1.58],
    [-4, 1.35, 0.86, 1.6],
    [0, 1.56, 1, 1.56],
    [2.5, 1.02, 0.92, 1.61],
    [4.4, 0.78, 0.65, 1.54],
    [7.6, 0.035, 0.035, 1.42],
  ];
  const points: number[] = [],
    triangles: number[] = [];
  stations.forEach(([z, w, h, y], j) => {
    for (let i = 0; i < 12; i++) {
      const angle = (i * Math.PI) / 6;
      points.push(w * Math.cos(angle), y + h * Math.sin(angle), z);
      if (j) {
        const a = (j - 1) * 12 + i,
          b = (j - 1) * 12 + ((i + 1) % 12);
        triangles.push(a, b, a + 12, b, b + 12, a + 12);
      }
    }
  });
  const hull = new THREE.BufferGeometry();
  hull.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  hull.setIndex(triangles);
  hull.computeVertexNormals();
  part(hull, skin, 0, 0, 0);
  const canopy = part(new THREE.SphereGeometry(1, 24, 16), glass, 0, 2.29, 2.81);
  canopy.scale.set(0.64, 0.69, 1.98);
  canopy.rotation.x = 0.15;
  function panel(coords: number[][], x: number, y: number, z: number, mat = skin) {
    const shape = new THREE.Shape(coords.map(([u, v]) => new THREE.Vector2(u, v)));
    return part(
      new THREE.ExtrudeGeometry(shape, { depth: 0.115, bevelSize: 0.034, bevelThickness: 0.03, bevelSegments: 1 }),
      mat,
      x,
      y,
      z,
    );
  }
  for (const s of [-1, 1]) {
    panel(
      [
        [0, -3.3],
        [5.7 * s, 1.1],
        [5.7 * s, 2.56],
        [2 * s, 3.8],
        [0, 3.6],
      ],
      0,
      1.49,
      0,
    ).rotation.x = -Math.PI / 2;
    panel(
      [
        [0, 0],
        [3.55 * s, 2.3],
        [3.1 * s, 3.7],
        [0, 3.25],
      ],
      0,
      1.42,
      -3.09,
    ).rotation.x = -Math.PI / 2;
    const fin = panel(
      [
        [0, 0],
        [1.84, 2.57],
        [3.14, 2.57],
        [2.48, 0],
      ],
      s * 0.98,
      1.75,
      -2.9,
    );
    fin.rotation.set(0, Math.PI / 2, -s * 0.41, 'ZXY');
    const stripe = panel(
      [
        [0, 0],
        [1.24, 0],
        [1.18, 0.16],
        [0.12, 0.16],
      ],
      s * 1.93,
      3.89,
      -4.58,
      enamel,
    );
    stripe.rotation.copy(fin.rotation);
    part(new THREE.BoxGeometry(0.8, 0.71, 2.78), skin, s * 1.22, 1.43, 0.41).rotation.y = -s * 0.12;
    part(new THREE.BoxGeometry(0.63, 0.53, 0.1), graphite, s * 1.05, 1.44, 1.84);
  }
  part(new THREE.CylinderGeometry(0.76, 0.64, 1.13, 16), graphite, 0, 1.59, -6.14).rotation.x = Math.PI / 2;
  const exhaust = part(
    new THREE.CircleGeometry(0.51, 24),
    new THREE.MeshBasicMaterial({ color: 0xff9d46 }),
    0,
    1.59,
    -6.72,
  );
  exhaust.rotation.y = Math.PI;
  exhaust.visible = false;
  for (const [x, z] of [
    [-1.18, -1.15],
    [1.18, -1.15],
    [0, 3.45],
  ]) {
    part(new THREE.CylinderGeometry(0.065, 0.065, 1.13, 8), skin, x, 0.82, z, gear);
    part(new THREE.CylinderGeometry(0.32, 0.32, 0.23, 18), graphite, x, 0.32, z, gear).rotation.z = Math.PI / 2;
  }
  return {
    group,
    animate: (dt: number, thrust: boolean) => {
      exhaust.visible = thrust;
      gear.position.y =
        dt === 0 ? 0 : THREE.MathUtils.damp(gear.position.y, group.position.y > 12 ? 1.38 : 0, 4, dt);
      gear.visible = gear.position.y < 1.32;
    },
  };
}
