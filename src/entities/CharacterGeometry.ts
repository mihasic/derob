import * as THREE from 'three';

// Radius and height relative to the joint. Share silhouettes across pedestrians.
function profile(points: [number, number][], depth = 1) {
  return new THREE.LatheGeometry(
    points.map(([r, y]) => new THREE.Vector2(r, y)),
    16,
  ).scale(1, 1, depth);
}

export const sleeve = profile(
  [
    [0, -0.27],
    [0.095, -0.27],
    [0.102, -0.26],
    [0.112, -0.1],
    [0.116, -0.02],
    [0.105, 0.035],
    [0.074, 0.078],
    [0.04, 0.094],
    [0, 0.1],
  ],
  1.12,
);
export const forearm = profile(
  [
    [0, -0.57],
    [0.061, -0.56],
    [0.066, -0.51],
    [0.086, -0.36],
    [0.087, -0.29],
    [0.08, -0.24],
    [0, -0.22],
  ],
  1.1,
);
export const trousers = profile(
  [
    [0, -0.61],
    [0.087, -0.61],
    [0.099, -0.59],
    [0.096, -0.53],
    [0.106, -0.41],
    [0.105, -0.33],
    [0.115, -0.29],
    [0.122, -0.16],
    [0.132, -0.06],
    [0.125, 0.015],
    [0.09, 0.064],
    [0, 0.08],
  ],
  1.19,
);
