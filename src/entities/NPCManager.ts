import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { sleeve, forearm, trousers } from './CharacterGeometry';
import * as THREE from 'three';
import type { Vec3Tuple } from '../data/types';

export interface BrookhavenNPC {
  id: string;
  name: string;
  role: string;
  quote: string;
  group: THREE.Group;
  nameplate: THREE.Sprite;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  homePos: Vec3Tuple;
  patrolRadius: number;
  phase: number;
  speed: number;
  pos: THREE.Vector3;
}

/**
 * Spawns 12 lively articulated Roblox-style Brookhaven RP NPCs around Town Square,
 * Hospital, Bank, Police, Fire Station, Starbrooks Café, and High School with
 * crisp floating Nameplate + Role Badges and interactive [E] Talk lines!
 */
export class NPCManager {
  public root = new THREE.Group();
  public npcs: BrookhavenNPC[] = [];

  constructor(scene: THREE.Scene) {
    this.root.name = 'BrookhavenTownNPCs';
    scene.add(this.root);
    this.spawnTownsfolk();
  }

  private createNameplateSprite(name: string, role: string, badgeColor: string): THREE.Sprite {
    const c = document.createElement('canvas');
    c.width = 384;
    c.height = 112;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
    ctx.beginPath();
    ctx.roundRect(12, 12, 360, 88, 22);
    ctx.fill();
    ctx.strokeStyle = badgeColor;
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 32px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(name, 192, 50);

    ctx.fillStyle = badgeColor;
    ctx.font = '700 22px "Chakra Petch", sans-serif';
    ctx.fillText(role.toUpperCase(), 192, 82);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true, depthWrite: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(2.4, 0.7, 1);
    sp.position.y = 2.45;
    return sp;
  }

  private createNpcMesh(shirtHex: number, pantsHex: number, hairHex: number, skinHex: number) {
    const g = new THREE.Group();
    const skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.65 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.7 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: pantsHex, roughness: 0.8 });
    const hairMat = new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.6 });

    const torso = new THREE.Mesh(new RoundedBoxGeometry(.57,.72,.34,2,.085), shirtMat);
    torso.position.y = 1.1;
    torso.castShadow = true;
    g.add(torso);

    const head = new THREE.Mesh(new RoundedBoxGeometry(.367,.426,.378,3,.145), skinMat);
    head.position.y = 1.68;
    head.castShadow = true;
    g.add(head);

    const hair = new THREE.Mesh(new RoundedBoxGeometry(.399,.214,.409,3,.102), hairMat);
    hair.position.y = 1.88;
    g.add(hair);

    const dark = new THREE.MeshStandardMaterial({color:0x26242a});
    const arm = (side:number) => {
      const upper = new THREE.Mesh(sleeve,shirtMat);
      upper.position.set(side*.356,1.39,0);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(.082,10,8),skinMat);
      hand.position.set(0,-.61,.012);
      upper.add(new THREE.Mesh(forearm,skinMat),hand);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(.019,8,6),dark);
      eye.position.set(side*.068,1.685,.187);
      g.add(eye);
      return upper;
    };
    const leg = (side:number) => {
      const thigh = new THREE.Mesh(trousers,pantsMat);
      thigh.position.set(side*.137,.76,0);
      const shoe = new THREE.Mesh(new RoundedBoxGeometry(.222,.167,.365,2,.06),dark);
      shoe.position.set(0,-.67,.04);
      thigh.add(shoe);
      return thigh;
    };
    const leftArm=arm(-1), rightArm=arm(1);
    const leftLeg=leg(-1), rightLeg=leg(1);
    g.add(leftArm, rightArm, leftLeg, rightLeg);

    return { g, leftArm, rightArm, leftLeg, rightLeg };
  }

  private spawnTownsfolk() {
    const defs: {
      name: string;
      role: string;
      badge: string;
      quote: string;
      pos: Vec3Tuple;
      patrol: number;
      shirt: number;
      pants: number;
      hair: number;
      skin: number;
    }[] = [
      {
        name: 'Брам',
        role: 'Полиция',
        badge: '#60a5fa',
        quote: 'Присматриваем за хранилищем банка — у взломщиков бывает C4!',
        pos: { x: -64, y: 0.05, z: -118 },
        patrol: 5,
        shirt: 0x1d4ed8,
        pants: 0x0f172a,
        hair: 0x1f2937,
        skin: 0xead7c7,
      },
      {
        name: 'Д-р Лотте',
        role: 'Врач',
        badge: '#f87171',
        quote: 'Добро пожаловать в больницу! Тсс... проверь светящуюся рентген-панель!',
        pos: { x: 72, y: 0.05, z: 24 },
        patrol: 3.5,
        shirt: 0xf8fafc,
        pants: 0x0ea5e9,
        hair: 0x3b1f0b,
        skin: 0xd9a882,
      },
      {
        name: 'Тейс',
        role: 'Пожарный',
        badge: '#fb923c',
        quote: 'Возьми огнетушитель в рюкзаке, если в доме случится пожар!',
        pos: { x: 72, y: 0.05, z: -118 },
        patrol: 4,
        shirt: 0xdc2626,
        pants: 0x18181b,
        hair: 0x92400e,
        skin: 0xf1d6c2,
      },
      {
        name: 'Софи',
        role: 'Бариста',
        badge: '#34d399',
        quote: 'Свежий эспрессо и тёплые вафли! Нажми [E] внутри для ускорения!',
        pos: { x: -64, y: 0.05, z: 112 },
        patrol: 3,
        shirt: 0x065f46,
        pants: 0x1e293b,
        hair: 0xf59e0b,
        skin: 0xf5dcc8,
      },
      {
        name: 'Виллем',
        role: 'Директор банка',
        badge: '#4ade80',
        quote: 'Хранилище банка неприступно... если только кто-то не принесёт C4!',
        pos: { x: -72, y: 0.05, z: 22 },
        patrol: 3,
        shirt: 0x1e293b,
        pants: 0x0f172a,
        hair: 0x64748b,
        skin: 0xe6cbb5,
      },
      {
        name: 'Дан',
        role: 'Гонщик',
        badge: '#facc15',
        quote: 'Встретимся на шоссе или кольцевом автодроме — мой суперкар жмёт 380 км/ч!',
        pos: { x: -16, y: 0.05, z: -26 },
        patrol: 6,
        shirt: 0xef4444,
        pants: 0x111827,
        hair: 0x0f172a,
        skin: 0xe2c0a2,
      },
      {
        name: 'Нор',
        role: 'Ученик',
        badge: '#fde047',
        quote: 'Пошли играть в футбол на поле лицея!',
        pos: { x: 158, y: 0.05, z: 188 },
        patrol: 6,
        shirt: 0x2563eb,
        pants: 0x334155,
        hair: 0x7c3d14,
        skin: 0xead7c7,
      },
      {
        name: 'Санне',
        role: 'Житель',
        badge: '#c084fc',
        quote: 'Посмотри на вращающиеся мельницы и поля тюльпанов к югу от каналов!',
        pos: { x: -26, y: 0.05, z: -12 },
        patrol: 5,
        shirt: 0xa855f7,
        pants: 0x1e293b,
        hair: 0x451a03,
        skin: 0xd4a373,
      },
      {
        name: 'Милан',
        role: 'Автоэксперт',
        badge: '#38bdf8',
        quote: 'Подойди к ЛЮБОЙ припаркованной машине и нажми [F], чтобы сесть за руль!',
        pos: { x: 24, y: 0.05, z: -26 },
        patrol: 5,
        shirt: 0x06b6d4,
        pants: 0x0f172a,
        hair: 0x92400e,
        skin: 0xf0d5be,
      },
      {
        name: 'Ева',
        role: 'Риелтор',
        badge: '#e879f9',
        quote: 'Обустрой свой дом у канала: открывай двери комнат, расставляй мебель и береги сейф!',
        pos: { x: 454, y: 0.05, z: -430 },
        patrol: 4,
        shirt: 0xec4899,
        pants: 0x1e293b,
        hair: 0x78350f,
        skin: 0xead7c7,
      },
    ];

    defs.forEach((d, idx) => {
      const m = this.createNpcMesh(d.shirt, d.pants, d.hair, d.skin);
      const plate = this.createNameplateSprite(d.name, d.role, d.badge);
      m.g.add(plate);
      m.g.position.set(d.pos.x, d.pos.y, d.pos.z);
      this.root.add(m.g);

      this.npcs.push({
        id: `npc-${idx}`,
        name: d.name,
        role: d.role,
        quote: d.quote,
        group: m.g,
        nameplate: plate,
        leftArm: m.leftArm,
        rightArm: m.rightArm,
        leftLeg: m.leftLeg,
        rightLeg: m.rightLeg,
        homePos: d.pos,
        patrolRadius: d.patrol,
        phase: idx * 1.1,
        speed: 0.55 + (idx % 3) * 0.15,
        pos: new THREE.Vector3(d.pos.x, d.pos.y, d.pos.z),
      });
    });
  }

  getNearestNpc(pos: THREE.Vector3, maxDist = 5.5): BrookhavenNPC | null {
    let best: BrookhavenNPC | null = null;
    let bestD = maxDist;
    for (const n of this.npcs) {
      const d = Math.hypot(n.pos.x - pos.x, n.pos.z - pos.z);
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    return best;
  }

  update(dt: number, timeSec: number, focusPos?: Vec3Tuple) {
    for (const n of this.npcs) {
      n.phase += dt * n.speed;
      const nx = n.homePos.x + Math.cos(n.phase) * n.patrolRadius;
      const nz = n.homePos.z + Math.sin(n.phase * 0.7) * n.patrolRadius;
      const dx = nx - n.pos.x;
      const dz = nz - n.pos.z;
      n.pos.set(nx, n.homePos.y, nz);
      n.group.position.copy(n.pos);
      if (focusPos) {
        const distanceSq = (nx - focusPos.x) ** 2 + (nz - focusPos.z) ** 2;
        n.group.visible = distanceSq < 180 ** 2;
        if (!n.group.visible) continue;
        n.nameplate.visible = distanceSq < 42 ** 2;
      }
      if (Math.hypot(dx, dz) > 0.001) {
        n.group.rotation.y = Math.atan2(dx, dz);
      }
      const swing = Math.sin(timeSec * 5.2 + n.phase) * 0.45;
      n.leftLeg.rotation.x = swing;
      n.rightLeg.rotation.x = -swing;
      n.leftArm.rotation.x = -swing * 0.7;
      n.rightArm.rotation.x = swing * 0.7;
    }
  }
}
