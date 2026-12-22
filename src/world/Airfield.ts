import { dryLand, wrapAxis } from './FlightRegion';
import { aircraft } from '../entities/Airplane';
import { fighter } from '../entities/Fighter';
import { VehicleEntity } from '../entities/VehicleEntity';
import type { AssetManager } from '../engine/AssetManager';
import { createDefaultCustomization, getVehicleSpec } from '../data/vehicles';
import { fly } from '../physics/Flight';
import * as THREE from 'three';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import type { InputState } from '../engine/InputManager';

// Batch architectural details by site, with a single material and per-instance colours.
export class Masonry {
  private parts: number[][] = [];
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number) {
    this.parts.push([x, y, z, w, h, d, color]);
  }
  build(parent: THREE.Object3D) {
    const mesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(),
      new THREE.MeshStandardMaterial(),
      this.parts.length,
    );
    this.parts.forEach(([x, y, z, w, h, d, c], i) => {
      mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(w, h, d).setPosition(x, y, z));
      mesh.setColorAt(i, new THREE.Color(c));
    });
    mesh.receiveShadow = mesh.castShadow = true;
    parent.add(mesh);
  }
}

const white = 0xf1f5f4,
  steel = 0x304355,
  glass = 0x18394b,
  gold = 0xffbb29;
export class Airfield {
  private createPlanes() {
    return ['Kestrel 120', 'Finch ST', 'Swift GT', 'Haven Air 320', 'F-39 Lynx'].map((name, i) => {
      const jet = i === 3;
      const military = i === 4;
      const model = military ? fighter() : aircraft([0xe44c32, 0x089578, 0xefac12, 0x1762b8][i], jet, i);
      const stand = new THREE.Vector3([-139, -121, -103, -300, -85][i], 0.15, jet ? 1240 : 1165);
      const yaw = jet ? Math.PI / 2 : 0;
      model.group.rotation.y = yaw;
      model.group.position.copy(stand);
      const body = this.physics.addStaticBox(
        stand.x,
        jet ? 5 : 1.45,
        stand.z,
        jet ? 2 : military ? 1.15 : 0.58,
        jet ? 2.3 : 0.66,
        jet ? 14 : military ? 6 : 3.4,
        yaw,
      );
      return {
        ...model,
        name,
        stand,
        yaw,
        jet,
        military,
        rotorcraft: false,
        body,
        stall: [19, 16, 23, 42, 38][i],
        max: [65, 54, 86, 145, 385][i],
      };
    });
  }
  private createHelicopters(assets: AssetManager) {
    const spec = getVehicleSpec('wayfort-skyhawk-heli');
    return ['Skyhawk Rescue', 'Skyhawk Coastal'].map((name, i) => {
      const entity = new VehicleEntity(
        spec,
        {
          ...createDefaultCustomization(spec),
          primaryColor: i ? '#135aca' : '#ffbf04',
          secondaryColor: i ? '#dae7ef' : '#223041',
          windowTint: 0.78,
        },
        assets,
      );
      const stand = new THREE.Vector3(i ? -52 : -76, 0.15, 1193);
      entity.root.position.copy(stand);
      const body = this.physics.addStaticBox(stand.x, 1.45, stand.z, 1.1, 1.15, 2.4);
      return {
        group: entity.root,
        name,
        body,
        stand,
        yaw: 0,
        stall: 0,
        max: i ? 56 : 48,
        jet: false,
        rotorcraft: true,
        military: false,
        animate: (dt: number) => entity.spinRotors(dt),
      };
    });
  }
  planes: ReturnType<Airfield['createPlanes']>;
  helicopters: ReturnType<Airfield['createHelicopters']>;
  fleet: (Airfield['planes'][number] | Airfield['helicopters'][number])[];
  active: Airfield['fleet'][number] | null = null;
  speed = 0;
  heading = 0;
  climb = 0;
  bank = 0;
  message = '';
  held = new Set<keyof InputState>();
  constructor(
    parent: THREE.Group,
    private physics: PhysicsWorld,
    assets: AssetManager,
  ) {
    this.planes = this.createPlanes();
    this.helicopters = this.createHelicopters(assets);
    this.fleet = [...this.planes, ...this.helicopters];
    const parts = new Masonry();
    const box = parts.box.bind(parts);
    const solid = (x: number, y: number, z: number, w: number, h: number, d: number, c: number) => {
      box(x, y, z, w, h, d, c);
      physics.addStaticBox(x, y, z, w / 2, h / 2, d / 2);
    };
    solid(-100, 9, 1120, 112, 18, 1, steel);
    solid(-100, 18, 1150, 115, 1, 63, 0x8798a3);
    for (const x of [-156, -44]) solid(x, 9, 1150, 1, 18, 60, 0xb4c1cc);
    box(-100, 16, 1180, 112, 3, 1, steel);
    box(-100, 14.4, 1180, 112, 0.35, 1.1, gold);
    box(-100, 0.084, 1150, 111, 0.02, 60, 0x929ca2);
    for (let x = -155; x <= -45; x += 10) {
      box(x, 16.9, 1150, 0.5, 1.35, 60, steel);
      box(x, 8.5, 1121, 0.6, 17, 0.6, white);
      box(x, 16.15, 1150, 0.33, 0.13, 40, white);
      box(x, 12, 1121, 9, 4, 0.2, 0x83bacb);
    }
    for (const heli of this.helicopters) {
      parent.add(heli.group);
      const { x, z } = heli.stand;
      box(x, 0.086, z, 19, 0.025, 19, steel);
      const circle = new THREE.Mesh(
        new THREE.RingGeometry(7.5, 7.88, 64),
        new THREE.MeshBasicMaterial({ color: white }),
      );
      circle.rotation.x = -Math.PI / 2;
      circle.position.set(x, 0.115, z);
      parent.add(circle);
      for (const side of [-1, 1]) box(x + side * 2, 0.115, z, 0.8, 0.02, 7, white);
      box(x, 0.115, z, 3.2, 0.02, 0.8, white);
    }
    for (const plane of this.planes) {
      parent.add(plane.group);
      if (plane.jet) continue;
      const { x, z } = plane.stand;
      box(x, 0.105, (z + 1207) / 2, 0.23, 0.02, 1207 - z, gold);
      box(x, 0.11, z, 6, 0.02, 0.28, gold);
      // Tool cabinets and wheeled service carts along the rear wall.
      box(x, 1, 1123, 4, 2, 1.3, steel);
      box(x, 2.1, 1123, 4.2, 0.2, 1.5, 0xd4ad76);
      for (let j = 0; j < 4; j++) box(x, 0.35 + j * 0.44, 1123.68, 3.8, 0.34, 0.12, 0xb94f35);
      for (const side of [-1, 1]) {
        box(x + side * 7, 0.106, 1155, 0.13, 0.02, 48, white);
        box(x + side * 2, 3.7, 1122, 0.16, 3.2, 0.18, white);
      }
      box(x, 5.3, 1122, 5, 0.25, 1.5, white);
    }
    box(-100, 0.1, 1207, 300, 0.03, 0.24, gold);
    box(-250, 0.1, 1224, 0.24, 0.03, 34, gold);
    // Glazed departures hall and projecting curbside canopy
    solid(130, 6, 1150, 122, 12, 38, glass);
    box(130, 12, 1150, 128, 1, 44, white);
    box(130, 5, 1172, 124, 0.52, 8, white);
    for (let x = 70; x <= 190; x += 5) {
      box(x, 6, 1169, 0.29, 12, 0.56, white);
      box(x, 0.1, 1190, 0.14, 0.02, 9, white);
    }
    box(0, 0.103, 1240, 700, 0.045, 46, 0x32383f);
    const lights = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.27, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xfff4ce }),
      138,
    );
    let n = 0;
    for (const s of [-1, 1]) {
      box(0, 0.14, 1240 + 21 * s, 695, 0.02, 0.32, white);
      for (let x = -340; x <= 340; x += 10)
        lights.setMatrixAt(n++, new THREE.Matrix4().makeTranslation(x, 0.25, 1240 + 22 * s));
      for (let j = -5; j <= 5; j++) box(s * 326, 0.14, 1240 + j * 3, 22, 0.02, 1.55, white);
      for (const side of [-1, 1]) box(s * 255, 0.14, 1240 + side * 11, 26, 0.02, 4, white);
    }
    for (let x = -300; x <= 300; x += 24) box(x, 0.14, 1240, 13, 0.02, 0.45, white);
    parent.add(lights);
    parts.build(parent);
  }
  nearby(pos: THREE.Vector3) {
    return this.fleet.find((p) => p.group.position.distanceTo(pos) < (p.jet ? 19 : 7));
  }
  board(pos: THREE.Vector3) {
    const plane = this.nearby(pos);
    if (!plane) return false;
    this.active = plane;
    plane.body.setEnabled(false);
    this.speed = this.bank = this.climb = 0;
    this.heading = plane.group.rotation.y;
    this.message = '';
    return true;
  }
  park(reset = true) {
    if (!this.active) return;
    const { group, stand, yaw, body, jet } = this.active;
    if (reset) {
      group.position.copy(stand);
      group.rotation.set(0, yaw, 0);
    }
    body.setTranslation({ x: group.position.x, y: jet ? 5 : 1.45, z: group.position.z }, true);
    body.setRotation(group.quaternion, true);
    body.setEnabled(true);
    this.active.animate(0, false);
    this.active = null;
    this.held.clear();
  }
  step(dt: number, input: InputState) {
    const plane = this.active!;
    const p = plane.group.position;
    const airborne = p.y > 0.16;
    const steer = THREE.MathUtils.clamp(
      Number(input.left || this.held.has('left')) -
        Number(input.right || this.held.has('right')) -
        input.touchSteer,
      -1,
      1,
    );
    const brake = input.backward || this.held.has('backward') || input.touchBrake > 0.15;
    const thrustAmount = input.forward || this.held.has('forward') ? 1 : input.touchThrottle;
    const thrust = thrustAmount > 0.15;
    const up = input.handbrake || this.held.has('handbrake') || input.touchHandbrake;
    const next = plane.rotorcraft
      ? {
          speed: THREE.MathUtils.damp(
            this.speed,
            airborne && thrust ? plane.max * thrustAmount : 0,
            thrust ? 0.32 : 1.3,
            dt,
          ),
          heading: this.heading + steer * 1.22 * dt,
          bank: THREE.MathUtils.damp(this.bank, airborne ? steer * 0.22 : 0, 4, dt),
          climb: THREE.MathUtils.damp(this.climb, brake ? -5 : up ? 10 : 0, 3, dt),
          stalling: false,
        }
      : fly(
          dt,
          this.speed,
          this.climb,
          this.bank,
          this.heading,
          airborne,
          plane.stall,
          plane.max,
          plane.military ? 34 : plane.jet ? 4.3 : 6,
          Number(thrust),
          Number(brake),
          steer,
          up,
          plane.military,
        );
    this.speed = next.speed;
    this.heading = next.heading;
    this.climb = next.climb;
    this.bank = next.bank;
    const forward = new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading));
    const scale = plane.group.scale.x;
    for (const offset of [0, -1, 1]) {
      const origin = p
        .clone()
        .add(new THREE.Vector3(forward.z * offset * 4 * scale, 1.3 * scale, -forward.x * offset * 4 * scale));
      if (
        this.physics.castStaticRay(origin, forward, this.speed * dt + (offset ? 1 : 4) * scale, plane.body) !==
        null
      )
        return 'Столкновение';
    }
    p.addScaledVector(forward, this.speed * dt);
    p.y = Math.min(650, p.y + this.climb * dt);
    if (p.y === 650) this.climb = Math.min(0, this.climb);
    p.x = wrapAxis(p.x);
    p.z = wrapAxis(p.z);
    if (p.y <= 0.15) {
      if (!dryLand(p.x, p.z)) return 'Посадка на воду';
      if (this.climb < -9 || Math.abs(this.bank) > 0.42) return 'Жёсткая посадка';
      p.y = 0.15;
      this.climb = 0;
    }
    plane.group.rotation.set(
      plane.rotorcraft ? this.speed * 0.004 : -Math.atan2(this.climb, Math.max(12, this.speed)),
      this.heading,
      -this.bank,
      'YXZ',
    );
    plane.animate(dt, thrust);
    if (plane.rotorcraft) {
      this.message = !airborne ? 'Пробел • взлёт' : this.speed < 1 ? 'Зависание' : 'В полёте';
      return;
    }
    this.message = next.stalling
      ? 'Сваливание • добавьте газ'
      : airborne
        ? 'В полёте'
        : p.z < 1217 && !plane.jet
          ? 'Руление • к полосе прямо, затем налево'
          : 'На земле';
  }
  camera(camera: THREE.Camera) {
    const p = this.active!.group.position;
    const dist = this.active!.jet ? 62 : this.active!.military ? 26 : 19;
    const dir = new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading));
    camera.position.copy(p).addScaledVector(dir, -dist);
    camera.position.y += dist * 0.31;
    camera.lookAt(p.clone().addScaledVector(dir, dist * 0.55));
  }
}
