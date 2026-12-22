import * as THREE from 'three';
import type { InputState } from '../engine/InputManager';

// The canopy follows the character's feet, independently of emotes and outfit scale.
export class Parachute extends THREE.Group {
  held = new Set<keyof InputState>();
  private elapsed = 0;
  private glide = 0;
  private sink = 0;
  heading = 0;

  constructor() {
    super();
    this.visible = false;
    const colors = [0xff5824, 0xfff4db, 0x1066ac].map((color) => new THREE.MeshStandardMaterial({ color }));
    const cord = new THREE.LineBasicMaterial({ color: 0x182338 });
    const cell = new THREE.SphereGeometry(1, 16, 12);
    for (let i = -5; i <= 5; i++) {
      const x = i * 0.57,
        y = 5.1 - 0.11 * x * x;
      const panel = new THREE.Mesh(cell, colors[Math.abs(i) % 3]);
      panel.scale.set(0.41, 0.36, 1.52);
      panel.position.set(x, y, 0);
      panel.rotation.z = -x * 0.22;
      panel.castShadow = true;
      this.add(panel);
      if (i % 2 !== 0)
        for (const side of [-1, 1]) {
          const line = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(0.26 * Math.sign(i), 1.25, 0),
            new THREE.Vector3(x, y, side * 0.95),
          ]);
          this.add(new THREE.Line(line, cord));
        }
    }
  }

  deploy(position: THREE.Vector3, heading: number, speed: number) {
    this.position.copy(position);
    this.heading = heading;
    this.elapsed = 0;
    this.glide = Math.min(speed, 22);
    this.sink = 0;
    this.visible = true;
    this.scale.set(0.1, 0.6, 0.1);
  }

  step(dt: number, input: InputState) {
    const steer = THREE.MathUtils.clamp(
      Number(input.left || this.held.has('left')) -
        Number(input.right || this.held.has('right')) -
        input.touchSteer,
      -1,
      1,
    );
    const descend = input.backward || this.held.has('backward') || input.touchBrake > 0.15;
    const accelerate = input.forward || this.held.has('forward') || input.touchThrottle > 0.15;
    this.elapsed += dt;
    const open = THREE.MathUtils.smoothstep(this.elapsed, 0, 0.65);
    this.scale.set(0.1 + 0.9 * open, 0.6 + 0.4 * open, 0.1 + 0.9 * open);
    this.heading += steer * 1.65 * dt;
    this.rotation.set(0, this.heading, THREE.MathUtils.damp(this.rotation.z, -steer * 0.17, 4, dt), 'YXZ');
    this.glide = THREE.MathUtils.damp(this.glide, descend ? 1 : accelerate ? 12 : 6, 2.1, dt);
    this.sink = THREE.MathUtils.damp(this.sink, descend ? 15 : accelerate ? 6 : 4.5, 3, dt);
    return new THREE.Vector3(
      Math.sin(this.heading) * this.glide,
      -this.sink,
      Math.cos(this.heading) * this.glide,
    ).multiplyScalar(dt);
  }

  follow(camera: THREE.Camera) {
    camera.position
      .copy(this.position)
      .add(new THREE.Vector3(-Math.sin(this.heading) * 10, 5.8, -Math.cos(this.heading) * 10));
    camera.lookAt(this.position.x, this.position.y + 2, this.position.z);
  }
}
