import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Single draw call per wheel, with a rounded tyre shoulder, recessed brake disc and machined spokes.
function makeWheel() {
  const parts: THREE.BufferGeometry[] = [];
  function add(geo: THREE.BufferGeometry, hex: number) {
    const color = new THREE.Color(hex);
    const count = geo.getAttribute('position').count;
    const values = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) color.toArray(values, i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(values, 3));
    parts.push(geo);
  }
  const section = [
    [0.18, -0.099],
    [0.249, -0.1],
    [0.285, -0.092],
    [0.299, -0.065],
    [0.3, 0.065],
    [0.285, 0.092],
    [0.249, 0.1],
    [0.18, 0.099],
    [0.18, -0.099],
  ];
  add(
    new THREE.LatheGeometry(
      section.map(([x, y]) => new THREE.Vector2(x, y)),
      32,
    ).rotateZ(-Math.PI / 2),
    0x1e2022,
  );
  add(new THREE.CylinderGeometry(0.195, 0.195, 0.16, 32).rotateZ(-Math.PI / 2), 0x41454b);
  add(new THREE.TorusGeometry(0.194, 0.012, 6, 32).rotateY(Math.PI / 2).translate(0.098, 0, 0), 0xb8bec3);
  add(new THREE.CylinderGeometry(0.048, 0.048, 0.22, 14).rotateZ(-Math.PI / 2), 0x8e9599);
  for (let i = 0; i < 8; i++) {
    add(new THREE.BoxGeometry(0.016, 0.16, 0.026).translate(0.096, 0.117, 0).rotateX((i * Math.PI) / 4), 0xc4c9cf);
  }
  const geometry = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return geometry;
}
const wheel = makeWheel();
const rubber = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.18, roughness: 0.56 });

export function fitRoadWheels(model: THREE.Group) {
  const wheels: THREE.Mesh[] = [];
  model.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !obj.name.startsWith('wheel-')) return;
    obj.geometry.computeBoundingBox();
    const bounds = obj.geometry.boundingBox!;
    const side = Math.sign(obj.position.x);
    if (!side || !bounds || Math.abs(bounds.max.y - 0.3) > 0.02) return;
    obj.position.x += side > 0 ? bounds.max.x - 0.095 : bounds.min.x + 0.095;
    obj.geometry = wheel;
    obj.material = rubber;
    obj.rotation.order = 'YXZ';
    obj.rotation.z = side < 0 ? Math.PI : 0;
    wheels.push(obj);
  });
  return wheels;
}
