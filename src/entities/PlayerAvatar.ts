import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { sleeve, forearm, trousers } from './CharacterGeometry';
import * as THREE from 'three';
import {
  DEFAULT_RP_PROFILE,
  type AvatarHatPreset,
  type BackpackToolId,
  type BrookhavenJobId,
  type EmoteId,
  type RpAvatarProfile,
} from '../data/brookhaven';

/**
 * Faithful articulated 3D Roblox "Bacon Hair" Player Avatar matching
 * docs/assets/player-avatar-reference.png, upgraded with full Brookhaven RP:
 *  - Live Nameplate + Bio + Job Badge
 *  - Adult / Teen / Kid Scale, Outfit Colors & 3D Hats/Helmets
 *  - 9 Interactive 3D Held Backpack Tools (including real SpotLight Flashlight & Skateboard!)
 *  - 8 Full-Body Emote Animations
 */
export class PlayerAvatar {
  public root = new THREE.Group();
  private bodyGroup = new THREE.Group();
  private headGroup = new THREE.Group();
  private hatMount = new THREE.Group();
  private leftArmPivot = new THREE.Group();
  private rightArmPivot = new THREE.Group();
  private handToolMount = new THREE.Group();
  private skateboardMount = new THREE.Group();
  private leftLegPivot = new THREE.Group();
  private rightLegPivot = new THREE.Group();
  private nameplateSprite: THREE.Sprite | null = null;
  private flashlightSpot: THREE.SpotLight | null = null;

  private skinMat!: THREE.MeshStandardMaterial;
  private jacketMat!: THREE.MeshStandardMaterial;
  private denimMat!: THREE.MeshStandardMaterial;

  private animPhase = 0;
  private emotePhase = 0;
  private consumeAnimTimer = 0;
  private onConsumed?: () => void;
  private isSeated = false;
  private baseScale = 1.0;
  private activeEmote: EmoteId = 'none';
  private equippedTool: BackpackToolId = 'none';
  public flashlightOn = true;

  constructor() {
    this.root.name = 'BaconHairPlayerAvatar';
    this.buildCharacter();
  }

  private createFaceTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#ead7c7';
    ctx.fillRect(0, 0, 256, 256);

    // Classic Roblox eyes (vertical black ovals)
    ctx.fillStyle = '#0f0f12';
    ctx.beginPath();
    ctx.ellipse(98, 118, 9, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(158, 118, 9, 17, 0, 0, Math.PI * 2);
    ctx.fill();

    for (const x of [98,158]) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x-2,112,3,0,Math.PI*2);
      ctx.fill();
      ctx.strokeStyle = '#67422a';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x-13,91);
      ctx.quadraticCurveTo(x,84,x+13,90);
      ctx.stroke();
    }
    // Smile
    ctx.strokeStyle = '#0f0f12';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(128, 146, 29, 0.22 * Math.PI, 0.78 * Math.PI);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createTorsoTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d')!;

    // Base cerulean blue shirt
    ctx.fillStyle = '#1479b8';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle fabric gradient
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, 'rgba(255,255,255,0.12)');
    grad.addColorStop(1, 'rgba(0,0,0,0.18)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Black motorcycle silhouette graphic on the chest (matching reference image!)
    ctx.save();
    ctx.translate(256, 255);
    ctx.fillStyle = '#081a28';
    ctx.strokeStyle = '#081a28';
    ctx.lineWidth = 12;
    // Rear & front wheels
    ctx.beginPath();
    ctx.arc(-68, 42, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(68, 42, 34, 0, Math.PI * 2);
    ctx.stroke();
    // Frame, tank, handlebars & engine block
    ctx.beginPath();
    ctx.moveTo(-68, 42);
    ctx.lineTo(-14, -18);
    ctx.lineTo(44, -22);
    ctx.lineTo(68, 42);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-6, -20, 42, 16, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-34, 4, 62, 34);
    // Handlebars & headlight
    ctx.beginPath();
    ctx.moveTo(36, -24);
    ctx.lineTo(22, -56);
    ctx.lineTo(48, -64);
    ctx.stroke();
    ctx.restore();

    // Open black jacket left & right panels
    ctx.fillStyle = '#1b1d22';
    ctx.fillRect(0, 0, 148, 512);
    ctx.fillRect(364, 0, 148, 512);

    // Jacket lapel seams & pockets
    ctx.strokeStyle = '#2d313a';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 134, 496);
    ctx.strokeRect(370, 8, 134, 496);
    ctx.fillStyle = '#14161a';
    ctx.fillRect(20, 340, 108, 18);
    ctx.fillRect(384, 340, 108, 18);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createDenimTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#1e2724';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1600; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.07)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createHairMaterial(): THREE.MeshStandardMaterial {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    const g = ctx.createLinearGradient(0, 0, 256, 256);
    g.addColorStop(0, '#6a3310');
    g.addColorStop(0.35, '#a85b1c');
    g.addColorStop(0.65, '#7c3d14');
    g.addColorStop(1, '#c07628');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    // Streaky bacon-hair strands
    for (let x = 0; x < 256; x += 6) {
      ctx.fillStyle = x % 12 === 0 ? 'rgba(255,190,90,0.22)' : 'rgba(55,22,5,0.28)';
      ctx.fillRect(x, 0, 3, 256);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0.05 });
  }

  private buildCharacter() {
    this.skinMat = new THREE.MeshStandardMaterial({ color: 0xead7c7, roughness: 0.65 });
    this.jacketMat = new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.72 });
    this.denimMat = new THREE.MeshStandardMaterial({ map: this.createDenimTexture(), roughness: 0.85 });
    const skinMat = this.skinMat;
    const jacketMat = this.jacketMat;
    const denimMat = this.denimMat;
    const shoeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45 });
    const shoeBlackMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.6 });
    const hairMat = this.createHairMaterial();

    // Scale: ~1.82m tall realistic Roblox avatar proportion
    this.root.add(this.bodyGroup);
    this.root.add(this.skateboardMount);

    // --- TORSO ---
    const torsoFrontTex = this.createTorsoTexture();
    const torsoMaterials = [
      jacketMat, // +x
      jacketMat, // -x
      jacketMat, // +y
      jacketMat, // -y
      new THREE.MeshStandardMaterial({ map: torsoFrontTex, roughness: 0.68 }), // +z front
      jacketMat, // -z back
    ];
    const torsoMesh = new THREE.Mesh(new RoundedBoxGeometry(0.57, 0.72, 0.34, 3, 0.085), torsoMaterials);
    torsoMesh.position.set(0, 1.12, 0);
    torsoMesh.castShadow = true;
    torsoMesh.receiveShadow = true;
    this.bodyGroup.add(torsoMesh);

    // Subtle 3D jacket lapel ridges
    for (const side of [-1, 1]) {
      const lapel = new THREE.Mesh(new RoundedBoxGeometry(0.132, 0.65, 0.04, 2, 0.018), jacketMat);
      lapel.position.set(side * 0.184, 1.12, 0.165);
      lapel.castShadow = true;
      this.bodyGroup.add(lapel);
    }

    // --- HEAD + BACON HAIR ---
    this.headGroup.position.set(0, 1.46, 0);
    this.headGroup.scale.set(.86,.91,.9);
    this.bodyGroup.add(this.headGroup);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.12, 12), skinMat);
    neck.position.y = 0.04;
    this.headGroup.add(neck);

    // Rounded Roblox head cylinder
    const headMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.36, 20), skinMat);
    headMesh.position.y = 0.24;
    headMesh.castShadow = true;
    this.headGroup.add(headMesh);

    const headCapTop = new THREE.Mesh(new THREE.SphereGeometry(0.21, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), skinMat);
    headCapTop.position.y = 0.42;
    headCapTop.scale.set(1, 0.32, 1);
    this.headGroup.add(headCapTop);

    const headCapBot = new THREE.Mesh(new THREE.SphereGeometry(0.21, 18, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), skinMat);
    headCapBot.position.y = 0.06;
    headCapBot.scale.set(1, 0.32, 1);
    this.headGroup.add(headCapBot);

    // Face decal curved onto front (+Z)
    const faceGeo = new THREE.CylinderGeometry(0.214, 0.214, 0.30, 16, 1, true, -Math.PI * 0.34, Math.PI * 0.68);
    const faceMat = new THREE.MeshStandardMaterial({
      map: this.createFaceTexture(),
      roughness: 0.6,
    });
    const faceMesh = new THREE.Mesh(faceGeo, faceMat);
    faceMesh.position.y = 0.24;
    this.headGroup.add(faceMesh);

    // Iconic layered spiky "Bacon Hair" clusters
    const hairGroup = new THREE.Group();
    hairGroup.position.set(0, 0.43, -0.01);
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), hairMat);
    crown.scale.set(1.08, 0.58, 1.08);
    crown.castShadow = true;
    hairGroup.add(crown);

    const spikes: [number, number, number, number, number, number, number, number, number][] = [
      // [x, y, z, sx, sy, sz, rx, ry, rz]
      [-0.14, 0.05, 0.14, 0.10, 0.22, 0.08, 0.32, 0.2, 0.28],
      [-0.03, 0.07, 0.19, 0.09, 0.24, 0.07, 0.42, 0.05, 0.06],
      [0.08, 0.05, 0.17, 0.10, 0.22, 0.08, 0.36, -0.15, -0.22],
      [0.19, -0.04, 0.08, 0.09, 0.24, 0.10, 0.12, -0.4, -0.35],
      [-0.21, -0.04, 0.06, 0.10, 0.25, 0.11, 0.12, 0.4, 0.38],
      [-0.18, 0.10, -0.02, 0.13, 0.20, 0.14, -0.12, 0.2, 0.45],
      [0.16, 0.09, -0.04, 0.13, 0.20, 0.14, -0.15, -0.2, -0.4],
      [0.0, 0.02, -0.20, 0.24, 0.28, 0.12, -0.22, 0, 0],
      [-0.14, -0.06, -0.16, 0.13, 0.26, 0.11, -0.18, 0.3, 0.15],
      [0.14, -0.06, -0.16, 0.13, 0.26, 0.11, -0.18, -0.3, -0.15],
    ];
    for (const [x, y, z, sx, sy, sz, rx, ry, rz] of spikes) {
      const spike = new THREE.Mesh(new RoundedBoxGeometry(sx, sy, sz, 2, .047), hairMat);
      spike.position.set(x, y, z);
      spike.rotation.set(rx, ry, rz);
      spike.castShadow = true;
      hairGroup.add(spike);
    }
    this.headGroup.add(hairGroup);
    this.hatMount.position.set(0, 0.50, 0);
    this.headGroup.add(this.hatMount);

    const buildArm = (pivot: THREE.Group, side: number) => {
      pivot.position.set(side * .356, 1.39, 0);
      this.bodyGroup.add(pivot);
      const upper = new THREE.Mesh(sleeve, jacketMat);
      const lower = new THREE.Mesh(forearm, skinMat);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(.084, 14, 10), skinMat);
      hand.scale.set(.85,1.24,1);
      hand.position.set(0,-.613,.015);
      const thumb = new THREE.Mesh(new THREE.SphereGeometry(.036, 10, 8), skinMat);
      thumb.position.set(-side*.045,-.59,.08);
      thumb.scale.y = 1.4;
      for (const part of [upper,lower,hand,thumb]) {
        part.castShadow = true;
        pivot.add(part);
      }
    };
    buildArm(this.leftArmPivot, -1);
    buildArm(this.rightArmPivot, 1);
    this.handToolMount.position.set(0, -0.62, 0.14);
    this.rightArmPivot.add(this.handToolMount);

    // --- LEGS (dark denim + black/white sneakers) ---
    const buildLeg = (pivot: THREE.Group, side: number) => {
      pivot.position.set(side * 0.137, 0.76, 0);
      this.bodyGroup.add(pivot);

      const leg = new THREE.Mesh(trousers, denimMat);

      leg.castShadow = true;
      pivot.add(leg);

      // Sneaker upper (black)
      const shoeUpper = new THREE.Mesh(new RoundedBoxGeometry(.225,.14,.338,2,.055), shoeBlackMat);
      shoeUpper.position.set(0, -0.63, 0.03);
      shoeUpper.castShadow = true;
      pivot.add(shoeUpper);

      // White sole & toe cap
      const sole = new THREE.Mesh(new RoundedBoxGeometry(.232,.055,.391,2,.026), shoeWhiteMat);
      sole.position.set(0, -0.71, 0.04);
      sole.castShadow = true;
      pivot.add(sole);

      const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), shoeWhiteMat);
      toeCap.scale.set(.85,.51,.73);
      toeCap.position.set(0, -0.66, 0.16);
      pivot.add(toeCap);
    };
    buildLeg(this.leftLegPivot, -1);
    buildLeg(this.rightLegPivot, 1);
    this.applyRpProfile(DEFAULT_RP_PROFILE, 'citizen');
  }

  applyRpProfile(profile: RpAvatarProfile, _job: BrookhavenJobId) {
    this.skinMat.color.set(profile.skinColor);
    this.jacketMat.color.set(profile.jacketColor);
    this.denimMat.color.set(profile.pantsColor);

    this.baseScale = profile.scale === 'kid' ? 0.68 : profile.scale === 'teen' ? 0.86 : 1.0;
    if (!this.isSeated) {
      this.bodyGroup.scale.setScalar(this.baseScale);
    }

    this.rebuildHat(profile.hat);
    // Keep view above player clean (no floating overhead nameplate/role card)
    if (this.nameplateSprite) {
      this.root.remove(this.nameplateSprite);
      this.nameplateSprite = null;
    }
  }

  private rebuildHat(hat: AvatarHatPreset) {
    this.hatMount.clear();
    if (hat === 'none') return;

    if (hat === 'crown') {
      const gold = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9, roughness: 0.18, emissive: 0xca8a04, emissiveIntensity: 0.35 });
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.14, 12), gold);
      base.position.y = 0.08;
      this.hatMount.add(base);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 4), gold);
        tip.position.set(Math.cos(a) * 0.21, 0.18, Math.sin(a) * 0.21);
        this.hatMount.add(tip);
      }
    } else if (hat === 'police_cap') {
      const navy = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.5 });
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.04, 14), new THREE.MeshStandardMaterial({ color: 0x09090b }));
      brim.position.set(0, 0.04, 0.06);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.16, 14), navy);
      top.position.y = 0.14;
      const badge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.04), new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85 }));
      badge.position.set(0, 0.15, 0.24);
      this.hatMount.add(brim, top, badge);
    } else if (hat === 'fire_helmet') {
      const red = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3, metalness: 0.2 });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), red);
      dome.position.y = 0.05;
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.05, 16), red);
      brim.position.set(0, 0.04, -0.04);
      const shield = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.04), new THREE.MeshStandardMaterial({ color: 0xfacc15 }));
      shield.position.set(0, 0.16, 0.25);
      this.hatMount.add(dome, brim, shield);
    } else if (hat === 'cap') {
      const capMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.55 });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), capMat);
      dome.position.y = 0.04;
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.24), capMat);
      visor.position.set(0, 0.05, 0.22);
      this.hatMount.add(dome, visor);
    } else if (hat === 'headphones') {
      const dark = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.4 });
      const cyan = new THREE.MeshStandardMaterial({ color: 0x00d2ff, emissive: 0x00d2ff, emissiveIntensity: 0.9 });
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.03, 8, 16, Math.PI), dark);
      band.position.y = 0.04;
      this.hatMount.add(band);
      for (const sx of [-0.26, 0.26]) {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.07, 12), cyan);
        cup.rotation.z = Math.PI / 2;
        cup.position.set(sx, -0.14, 0);
        this.hatMount.add(cup);
      }
    }
  }

  setEquippedTool(tool: BackpackToolId) {
    if (tool !== this.equippedTool) {
      this.consumeAnimTimer = 0;
      this.onConsumed = undefined;
    }
    this.equippedTool = tool;
    this.handToolMount.clear();
    this.skateboardMount.clear();
    this.flashlightSpot = null;

    if (tool === 'none') return;

    if (tool === 'phone') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.19, 0.02), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.16), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
      scr.position.z = 0.012;
      this.handToolMount.add(body, scr);
    } else if (tool === 'flashlight') {
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.34, 10), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7 }));
      cyl.rotation.x = Math.PI / 2;
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.05, 10), new THREE.MeshBasicMaterial({ color: 0xfef9c3 }));
      lens.position.z = 0.175;
      const spot = new THREE.SpotLight(0xfef9c3, 45, 36, Math.PI / 5, 0.4);
      spot.position.set(0, 0, 0.18);
      spot.target.position.set(0, -0.5, 18);
      this.flashlightSpot = spot;
      this.handToolMount.add(cyl, lens, spot, spot.target);
    } else if (tool === 'c4') {
      const pack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.14), new THREE.MeshStandardMaterial({ color: 0x3f3f46 }));
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      led.position.set(0, 0.08, 0.02);
      this.handToolMount.add(pack, led);
    } else if (tool === 'extinguisher') {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.44, 12), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 }));
      const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 8), new THREE.MeshStandardMaterial({ color: 0x18181b }));
      nozzle.rotation.x = Math.PI / 2;
      nozzle.position.set(0, 0.2, 0.14);
      this.handToolMount.add(tank, nozzle);
    } else if (tool === 'coffee') {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.055, 0.22, 12), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.025, 12), new THREE.MeshStandardMaterial({ color: 0x3f3f46 }));
      lid.position.y = 0.12;
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.064, 0.09, 12), new THREE.MeshStandardMaterial({ color: 0x065f46 }));
      this.handToolMount.add(cup, lid, sleeve);
    } else if (tool === 'soda') {
      const can = new THREE.Mesh(
        new THREE.CylinderGeometry(0.065, 0.065, 0.21, 14),
        new THREE.MeshStandardMaterial({ color: 0xef4444, metalness: 0.35, roughness: 0.25 }),
      );
      const stripe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.067, 0.067, 0.055, 14),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 }),
      );
      const straw = new THREE.Mesh(
        new THREE.CylinderGeometry(0.01, 0.01, 0.16, 8),
        new THREE.MeshStandardMaterial({ color: 0xfacc15 }),
      );
      straw.position.set(0.015, 0.14, 0);
      straw.rotation.z = -0.25;
      this.handToolMount.add(can, stripe, straw);
    } else if (tool === 'burger') {
      const bunMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.72 });
      const botBun = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.10, 0.045, 12), bunMat);
      botBun.position.y = -0.04;
      const patty = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.04, 12), new THREE.MeshStandardMaterial({ color: 0x5c2b12, roughness: 0.85 }));
      const cheese = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.016, 0.2), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 }));
      cheese.position.y = 0.025;
      const lettuce = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.018, 10), new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.7 }));
      lettuce.position.y = 0.04;
      const topBun = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), bunMat);
      topBun.position.y = 0.045;
      this.handToolMount.add(botBun, patty, cheese, lettuce, topBun);
    } else if (tool === 'pizza') {
      const crust = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.035, 0.05), new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.75 }));
      crust.position.set(0, 0.01, -0.09);
      const slice = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.26, 3), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6 }));
      slice.rotation.x = Math.PI / 2;
      slice.scale.set(1, 1, 0.18);
      slice.position.set(0, 0.01, 0.04);
      const pep = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 8), new THREE.MeshStandardMaterial({ color: 0xdc2626 }));
      pep.position.set(0.02, 0.028, 0.02);
      const pep2 = pep.clone();
      pep2.position.set(-0.03, 0.028, -0.02);
      this.handToolMount.add(crust, slice, pep, pep2);
    } else if (tool === 'donut') {
      const dough = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.038, 10, 16), new THREE.MeshStandardMaterial({ color: 0xd99b52, roughness: 0.75 }));
      const glaze = new THREE.Mesh(new THREE.TorusGeometry(0.086, 0.03, 10, 16), new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.35 }));
      glaze.position.z = 0.014;
      this.handToolMount.add(dough, glaze);
    } else if (tool === 'icecream') {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.20, 10), new THREE.MeshStandardMaterial({ color: 0xd99b52, roughness: 0.8 }));
      cone.rotation.x = Math.PI;
      cone.position.y = -0.04;
      const scoop1 = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), new THREE.MeshStandardMaterial({ color: 0xfbcfe8, roughness: 0.55 }));
      scoop1.position.y = 0.08;
      const scoop2 = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.55 }));
      scoop2.position.set(0.015, 0.15, 0);
      this.handToolMount.add(cone, scoop1, scoop2);
    } else if (tool === 'guitar') {
      const wood = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.45 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.1), wood);
      const neck = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.06), new THREE.MeshStandardMaterial({ color: 0x451a03 }));
      neck.position.set(0, 0.42, 0);
      this.handToolMount.add(body, neck);
    } else if (tool === 'balloon') {
      const str = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.9, 6), new THREE.MeshBasicMaterial({ color: 0xe2e8f0 }));
      str.position.y = 0.45;
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 14, 12),
        new THREE.MeshPhysicalMaterial({ color: 0xef4444, clearcoat: 1, roughness: 0.15 }),
      );
      ball.scale.set(0.95, 1.15, 0.95);
      ball.position.y = 1.05;
      this.handToolMount.add(str, ball);
    } else if (tool === 'stethoscope') {
      const tube = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.025, 8, 16), new THREE.MeshStandardMaterial({ color: 0x0ea5e9 }));
      this.handToolMount.add(tube);
    } else if (tool === 'skateboard') {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 1.15), new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.4 }));
      deck.position.y = 0.12;
      this.skateboardMount.add(deck);
      const wMat = new THREE.MeshStandardMaterial({ color: 0xf97316 });
      for (const [wx, wz] of [
        [-0.18, 0.38],
        [0.18, 0.38],
        [-0.18, -0.38],
        [0.18, -0.38],
      ]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 10), wMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.06, wz);
        this.skateboardMount.add(w);
      }
    }
  }

  setEmote(emote: EmoteId) {
    this.activeEmote = emote;
    this.emotePhase = 0;
  }

  playConsumeAnimation(onConsumed?: () => void) {
    this.onConsumed = onConsumed;
    this.consumeAnimTimer = 0.85;
  }

  setSeatedPose(
    seated: boolean,
    steerInput = 0,
    mode: 'car' | 'moto' | 'bicycle' = 'car',
    pedalPhase = 0,
  ) {
    this.isSeated = seated;
    if (this.nameplateSprite) this.nameplateSprite.visible = !seated;
    if (seated) {
      if (mode === 'moto' || mode === 'bicycle') {
        const riderScale = (mode === 'moto' ? 0.94 : 0.88) * this.baseScale;
        this.bodyGroup.scale.setScalar(riderScale);
        // Place torso bottom (local y = 0.76) cleanly ON TOP of driverSeatAnchor saddle (zero sinking!)
        const hipOffsetY = (mode === 'moto' ? -0.54 : -0.62) * riderScale;
        this.bodyGroup.position.set(0, hipOffsetY, mode === 'moto' ? -0.04 : -0.02);
        const forwardLean = mode === 'moto' ? 0.28 : 0.16;
        const turnLean = THREE.MathUtils.clamp(-steerInput * 0.14, -0.22, 0.22);
        this.bodyGroup.rotation.set(forwardLean, 0, turnLean);

        if (mode === 'bicycle') {
          // Live pedaling leg motion straddling the bicycle frame!
          const pedalSwing = Math.sin(pedalPhase) * 0.42;
          this.leftLegPivot.rotation.set(-0.34 + pedalSwing, 0, 0.22);
          this.rightLegPivot.rotation.set(-0.34 - pedalSwing, 0, -0.22);
          // Hands reaching forward to curved Dutch handlebars
          this.leftArmPivot.rotation.set(-1.04 + steerInput * 0.24, 0, 0.16);
          this.rightArmPivot.rotation.set(-1.04 - steerInput * 0.24, 0, -0.16);
          this.headGroup.rotation.set(-0.1, steerInput * 0.26, 0);
        } else {
          // Athletic motorcycle riding pose: legs straddling tank/footpegs, arms gripping wide handlebars!
          this.leftLegPivot.rotation.set(-0.42, 0, 0.30);
          this.rightLegPivot.rotation.set(-0.42, 0, -0.30);
          this.leftArmPivot.rotation.set(-1.18 + steerInput * 0.2, 0, 0.24);
          this.rightArmPivot.rotation.set(-1.18 - steerInput * 0.2, 0, -0.24);
          this.headGroup.rotation.set(-0.2, steerInput * 0.28, 0);
        }
      } else {
        this.bodyGroup.scale.setScalar(0.64);
        this.bodyGroup.position.set(0, -0.58, 0);
        this.bodyGroup.rotation.set(0, 0, 0);
        this.leftLegPivot.rotation.set(-Math.PI * 0.46, 0, 0);
        this.rightLegPivot.rotation.set(-Math.PI * 0.46, 0, 0);
        this.leftArmPivot.rotation.set(-Math.PI * 0.44 + steerInput * 0.22, 0, 0.18);
        this.rightArmPivot.rotation.set(-Math.PI * 0.44 - steerInput * 0.22, 0, -0.18);
        this.headGroup.rotation.set(0, steerInput * 0.28, 0);
      }
    } else {
      this.bodyGroup.scale.setScalar(this.baseScale);
      this.bodyGroup.position.set(0, 0, 0);
      this.bodyGroup.rotation.set(0, 0, 0);
      this.headGroup.rotation.set(0, 0, 0);
    }
  }

  update(dt: number, moveSpeed: number, isGrounded: boolean, gliding = false) {
    if (gliding) {
      this.bodyGroup.rotation.set(0,0,0);
      this.bodyGroup.position.set(0,0,0);
      this.leftArmPivot.rotation.set(-2.85,0,-.17);
      this.rightArmPivot.rotation.set(-2.85,0,.17);
      this.leftLegPivot.rotation.set(-.35,0,.09);
      this.rightLegPivot.rotation.set(-.45,0,-.09);
      return;
    }
    if (this.isSeated) return;

    if (this.flashlightSpot) {
      this.flashlightSpot.intensity = this.flashlightOn ? 48 : 0;
    }

    // Cancel static emotes if player starts running
    if (moveSpeed > 0.5 && (this.activeEmote === 'sit' || this.activeEmote === 'sleep')) {
      this.activeEmote = 'none';
    }

    // Active Brookhaven Emote Animations!
    if (this.activeEmote !== 'none' && moveSpeed < 0.5) {
      this.emotePhase += dt;
      const t = this.emotePhase;
      this.bodyGroup.rotation.set(0, 0, 0);
      this.bodyGroup.position.set(0, 0, 0);

      if (this.activeEmote === 'wave') {
        this.rightArmPivot.rotation.set(-2.6, 0, -0.35 + Math.sin(t * 10) * 0.35);
        this.leftArmPivot.rotation.set(0, 0, 0.15);
        this.leftLegPivot.rotation.set(0, 0, 0);
        this.rightLegPivot.rotation.set(0, 0, 0);
        return;
      }
      if (this.activeEmote === 'dance') {
        this.bodyGroup.position.y = Math.abs(Math.sin(t * 7)) * 0.22;
        this.bodyGroup.rotation.y = Math.sin(t * 3.5) * 0.4;
        this.leftArmPivot.rotation.set(-1.6 + Math.sin(t * 7) * 0.9, 0, 0.45);
        this.rightArmPivot.rotation.set(-1.6 - Math.sin(t * 7) * 0.9, 0, -0.45);
        this.leftLegPivot.rotation.set(Math.sin(t * 7) * 0.5, 0, 0);
        this.rightLegPivot.rotation.set(-Math.sin(t * 7) * 0.5, 0, 0);
        return;
      }
      if (this.activeEmote === 'sit') {
        this.bodyGroup.position.y = -0.42 * this.baseScale;
        this.leftLegPivot.rotation.set(-Math.PI * 0.48, 0, 0);
        this.rightLegPivot.rotation.set(-Math.PI * 0.48, 0, 0);
        this.leftArmPivot.rotation.set(-0.35, 0, 0.18);
        this.rightArmPivot.rotation.set(-0.35, 0, -0.18);
        return;
      }
      if (this.activeEmote === 'sleep') {
        this.bodyGroup.rotation.x = -Math.PI / 2;
        this.bodyGroup.position.y = 0.24;
        this.leftArmPivot.rotation.set(0, 0, 0.15);
        this.rightArmPivot.rotation.set(0, 0, -0.15);
        this.leftLegPivot.rotation.set(0, 0, 0);
        this.rightLegPivot.rotation.set(0, 0, 0);
        return;
      }
      if (this.activeEmote === 'cheer') {
        this.bodyGroup.position.y = Math.abs(Math.sin(t * 8)) * 0.35;
        this.leftArmPivot.rotation.set(-2.9, 0, 0.35);
        this.rightArmPivot.rotation.set(-2.9, 0, -0.35);
        return;
      }
      if (this.activeEmote === 'salute') {
        this.rightArmPivot.rotation.set(-2.35, 0, 0.45);
        this.leftArmPivot.rotation.set(0, 0, 0.08);
        return;
      }
      if (this.activeEmote === 'backflip') {
        const flipProg = Math.min(1, t / 0.85);
        this.bodyGroup.position.y = Math.sin(flipProg * Math.PI) * 1.65;
        this.bodyGroup.rotation.x = -flipProg * Math.PI * 2;
        if (flipProg >= 1) this.activeEmote = 'none';
        return;
      }
    }

    this.bodyGroup.rotation.set(0, 0, 0);
    const ridingBoard = this.equippedTool === 'skateboard';
    const baseYOffset = ridingBoard ? 0.16 : 0;

    if (!isGrounded) {
      this.leftArmPivot.rotation.set(-0.6, 0, 0.35);
      this.rightArmPivot.rotation.set(-0.6, 0, -0.35);
      this.leftLegPivot.rotation.set(-0.35, 0, 0);
      this.rightLegPivot.rotation.set(0.35, 0, 0);
      this.bodyGroup.position.y = baseYOffset;
      return;
    }

    const holdingForwardTool =
      this.equippedTool === 'flashlight' ||
      this.equippedTool === 'phone' ||
      this.equippedTool === 'coffee' ||
      this.equippedTool === 'soda' ||
      this.equippedTool === 'burger' ||
      this.equippedTool === 'pizza' ||
      this.equippedTool === 'donut' ||
      this.equippedTool === 'icecream' ||
      this.equippedTool === 'extinguisher' ||
      this.equippedTool === 'c4' ||
      this.equippedTool === 'balloon';

    if (this.consumeAnimTimer > 0) {
      this.consumeAnimTimer = Math.max(0, this.consumeAnimTimer - dt);
      if (this.consumeAnimTimer === 0) {
        const finish = this.onConsumed;
        this.onConsumed = undefined;
        finish?.();
      }
    }
    const sipLift = this.consumeAnimTimer > 0 ? Math.sin((this.consumeAnimTimer / 0.85) * Math.PI) : 0;

    if (moveSpeed > 0.25) {
      this.animPhase += dt * Math.min(14, 5.5 + moveSpeed * 1.05);
      const swing = ridingBoard ? 0.05 : Math.sin(this.animPhase) * Math.min(0.68, 0.29 + moveSpeed * 0.042);
      this.leftLegPivot.rotation.set(swing, 0, 0);
      this.rightLegPivot.rotation.set(-swing, 0, 0);
      this.leftArmPivot.rotation.set(-swing * 0.85, 0, 0.12);
      this.rightArmPivot.rotation.set(
        holdingForwardTool ? -1.15 - sipLift * 0.95 : swing * 0.85,
        0,
        sipLift > 0 ? 0.35 * sipLift : -0.12,
      );
      this.bodyGroup.position.y = baseYOffset + (ridingBoard ? 0 : Math.abs(Math.cos(this.animPhase)) * 0.035);
      this.headGroup.rotation.set(sipLift * 0.18, Math.sin(this.animPhase * 0.5) * 0.05, 0);
    } else {
      this.animPhase += dt * 2.2;
      const idle = Math.sin(this.animPhase) * 0.04;
      this.leftLegPivot.rotation.x *= 0.85;
      this.rightLegPivot.rotation.x *= 0.85;
      this.leftArmPivot.rotation.set(idle, 0, 0.14);
      this.rightArmPivot.rotation.set(
        holdingForwardTool ? -1.15 - sipLift * 0.95 : -idle,
        0,
        sipLift > 0 ? 0.35 * sipLift : -0.14,
      );
      this.bodyGroup.position.y = baseYOffset + idle * 0.3;
      this.headGroup.rotation.set(sipLift * 0.18, Math.sin(this.animPhase * 0.4) * 0.08, 0);
    }
  }
}
