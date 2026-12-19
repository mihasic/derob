import * as THREE from 'three';
import type { VehicleCustomization, VehicleSpec, WrapStyle } from '../data/types';
import { EXHAUST_FLAME_OPTIONS } from '../data/upgrades';
import type { AssetManager } from '../engine/AssetManager';

export interface VehicleLightingState {
  headlights: boolean;
  highBeams: boolean;
  braking: boolean;
  leftBlinker: boolean;
  rightBlinker: boolean;
  hazards: boolean;
  boosting: boolean;
  siren: boolean;
  doorsOpen: boolean;
}

const wrapCache = new Map<string, THREE.CanvasTexture>();

function getWrapTexture(wrap: WrapStyle, primary: string, secondary: string): THREE.CanvasTexture | null {
  if (wrap === 'none') return null;
  const key = `${wrap}:${primary}:${secondary}`;
  if (wrapCache.has(key)) return wrapCache.get(key)!;

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, 512, 512);

  if (wrap === 'stripes') {
    ctx.fillStyle = secondary;
    ctx.fillRect(190, 0, 52, 512);
    ctx.fillRect(270, 0, 52, 512);
  } else if (wrap === 'carbon') {
    ctx.fillStyle = '#18181b';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 16) {
      for (let x = 0; x < 512; x += 16) {
        ctx.fillStyle = (x / 16 + y / 16) % 2 === 0 ? '#27272a' : '#09090b';
        ctx.fillRect(x, y, 16, 16);
      }
    }
  } else if (wrap === 'cyber') {
    ctx.fillStyle = '#090d1a';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = primary;
    ctx.lineWidth = 4;
    for (let i = 0; i < 512; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
  } else if (wrap === 'camo') {
    const palette = [primary, secondary, '#1e293b', '#475569'];
    for (let i = 0; i < 120; i++) {
      ctx.fillStyle = palette[i % palette.length];
      ctx.beginPath();
      ctx.ellipse(
        (i * 73) % 512,
        (i * 131) % 512,
        30 + (i % 45),
        18 + (i % 28),
        (i % 6) * 0.5,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  } else if (wrap === 'sunset') {
    const g = ctx.createLinearGradient(0, 0, 512, 512);
    g.addColorStop(0, '#ec4899');
    g.addColorStop(0.5, '#f97316');
    g.addColorStop(1, '#facc15');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  wrapCache.set(key, tex);
  return tex;
}

function createLicensePlateTexture(text: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  // Authentic Dutch Yellow License Plate with EU Blue "NL" Left Strip!
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 256, 96);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, 42, 96);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 90);
  // EU star ring hint + NL label
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(21, 28, 9, 0, Math.PI * 2);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 22px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('NL', 21, 78);

  ctx.fillStyle = '#0f172a';
  ctx.font = '700 38px "Chakra Petch", monospace';
  ctx.fillText((text || 'HD-458-K').toUpperCase().slice(0, 8), 148, 62);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Renders any Driving Empire vehicle (either a real bundled GLB like ferrari.glb / Kenney / PMNDRS
 * or a sculpted multi-part clearcoat PBR vehicle silhouette) with full live customization:
 * paint finishes, wraps, rims, calipers, spoilers, stance, underglow, headlights, blinkers,
 * brake lights, custom license plates, exhaust flames, openable doors, and seated driver mount.
 */
export class VehicleEntity {
  public root = new THREE.Group();
  public bodyGroup = new THREE.Group();
  public driverSeatAnchor = new THREE.Group();
  public catSeatAnchor = new THREE.Group();

  public spec: VehicleSpec;
  public customization: VehicleCustomization;

  // Dynamic visual sub-elements
  private bodyMaterials: THREE.MeshPhysicalMaterial[] = [];
  private secondaryMaterials: THREE.MeshStandardMaterial[] = [];
  private glassMaterials: THREE.MeshPhysicalMaterial[] = [];
  private wheelHubs: THREE.Group[] = []; // [FL, FR, RL, RR]
  private wheelSpins: THREE.Group[] = [];
  private glbNativeWheels: THREE.Object3D[] = [];
  private glbFrontWheels: THREE.Object3D[] = [];
  private glbTexturedBodyMats: THREE.MeshPhysicalMaterial[] = [];
  private rimGroupContainer: THREE.Group[] = [];
  private spoilerMount = new THREE.Group();
  private leftDoorPivot: THREE.Group | null = null;
  private rightDoorPivot: THREE.Group | null = null;
  private plateMat: THREE.MeshStandardMaterial;

  // Lights & VFX
  private headlightMat: THREE.MeshStandardMaterial;
  private taillightMat: THREE.MeshStandardMaterial;
  private leftBlinkerMat: THREE.MeshStandardMaterial;
  private rightBlinkerMat: THREE.MeshStandardMaterial;
  private headlightBeamL: THREE.SpotLight;
  private headlightBeamR: THREE.SpotLight;
  private underglowLight: THREE.PointLight;
  private underglowMesh: THREE.Mesh;
  private nitroFlames: THREE.Mesh[] = [];
  private policeRedMat: THREE.MeshStandardMaterial | null = null;
  private policeBlueMat: THREE.MeshStandardMaterial | null = null;
  private heliMainRotor: THREE.Group | null = null;
  private heliTailRotor: THREE.Group | null = null;
  private planePropeller: THREE.Group | null = null;
  private bikeSteerGroup: THREE.Group | null = null;
  private bikeWheelFront: THREE.Group | null = null;
  private bikeWheelRear: THREE.Group | null = null;
  private bikeCrankGroup: THREE.Group | null = null;
  private bikeLeanAngle = 0;

  private wheelBaseZ = 1.42;
  private trackHalfX = 0.94;
  private wheelRadius = 0.36;
  private doorAngle = 0;

  constructor(spec: VehicleSpec, customization: VehicleCustomization, private assets: AssetManager) {
    this.spec = spec;
    this.customization = { ...customization };
    this.root.name = `Vehicle_${spec.id}`;
    this.root.add(this.bodyGroup);

    this.driverSeatAnchor.position.set(-0.36, 0.72, 0.05);
    this.catSeatAnchor.position.set(0, 1.32, -0.2);
    this.bodyGroup.add(this.driverSeatAnchor);
    this.bodyGroup.add(this.catSeatAnchor);
    this.bodyGroup.add(this.spoilerMount);

    this.headlightMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xe0f2fe,
      emissiveIntensity: 0.3,
    });
    this.taillightMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: 0xef4444,
      emissiveIntensity: 0.4,
    });
    this.leftBlinkerMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.0,
    });
    this.rightBlinkerMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.0,
    });
    this.plateMat = new THREE.MeshStandardMaterial({
      map: createLicensePlateTexture(customization.licensePlate),
      roughness: 0.35,
    });

    // Real headlights (SpotLights)
    this.headlightBeamL = new THREE.SpotLight(0xf8fafc, 0, 55, Math.PI / 5.5, 0.45, 1.3);
    this.headlightBeamL.position.set(-0.68, 0.78, 2.05);
    this.headlightBeamL.target.position.set(-0.68, 0.1, 24);
    this.bodyGroup.add(this.headlightBeamL, this.headlightBeamL.target);

    this.headlightBeamR = new THREE.SpotLight(0xf8fafc, 0, 55, Math.PI / 5.5, 0.45, 1.3);
    this.headlightBeamR.position.set(0.68, 0.78, 2.05);
    this.headlightBeamR.target.position.set(0.68, 0.1, 24);
    this.bodyGroup.add(this.headlightBeamR, this.headlightBeamR.target);

    // Underglow light + neon tube strip
    this.underglowLight = new THREE.PointLight(customization.underglowColor, 0, 9, 1.6);
    this.underglowLight.position.set(0, 0.2, 0);
    this.bodyGroup.add(this.underglowLight);

    this.underglowMesh = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.48, 24),
      new THREE.MeshBasicMaterial({
        color: customization.underglowColor,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      }),
    );
    this.underglowMesh.rotation.x = -Math.PI / 2;
    this.underglowMesh.position.set(0, 0.11, 0);
    this.underglowMesh.visible = false;
    this.bodyGroup.add(this.underglowMesh);

    this.buildChassisAndWheels();
    this.applyCustomization(customization);
  }

  spinRotors(dt: number) {
    if (this.heliMainRotor) this.heliMainRotor.rotation.y += dt * 24;
    if (this.heliTailRotor) this.heliTailRotor.rotation.x += dt * 36;
  }

  private createBodyPaintMat(): THREE.MeshPhysicalMaterial {
    const mat = new THREE.MeshPhysicalMaterial({
      color: this.customization.primaryColor,
      metalness: 0.35,
      roughness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });
    this.bodyMaterials.push(mat);
    return mat;
  }

  private createSecondaryMat(): THREE.MeshStandardMaterial {
    const mat = new THREE.MeshStandardMaterial({
      color: this.customization.secondaryColor,
      metalness: 0.4,
      roughness: 0.42,
    });
    this.secondaryMaterials.push(mat);
    return mat;
  }

  private createGlassMat(): THREE.MeshPhysicalMaterial {
    const mat = new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      metalness: 0.1,
      roughness: 0.06,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.52,
    });
    this.glassMaterials.push(mat);
    return mat;
  }

  private buildChassisAndWheels() {
    const kind = this.spec.modelKind;

    if (
      kind === 'glb_ferrari' ||
      kind === 'glb_pmndrs' ||
      kind === 'glb_kenney_car' ||
      kind === 'glb_kenney_moto' ||
      kind === 'glb_kenney_truck'
    ) {
      // Load real GLB asynchronously; meanwhile show a sleek temporary silhouette that gets replaced cleanly
      this.buildProceduralChassis('proc_supercar');
      this.loadRealGlbAsync(kind);
    } else {
      this.buildProceduralChassis(kind);
    }

    // Build Nitro Exhaust Flames
    const flameGeo = new THREE.ConeGeometry(0.12, 0.95, 10);
    flameGeo.rotateX(-Math.PI / 2);
    const flameMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.88,
    });
    for (const fx of [-0.46, 0.46]) {
      const flame = new THREE.Mesh(flameGeo, flameMat.clone());
      flame.position.set(fx, 0.36, -2.55);
      flame.visible = false;
      this.bodyGroup.add(flame);
      this.nitroFlames.push(flame);
    }
  }

  private async loadRealGlbAsync(kind: VehicleSpec['modelKind']) {
    if (!this.spec.glbPath) return;
    const glb = await this.assets.loadClonedScene(this.spec.glbPath);
    if (!glb) return;

    // Remove temporary placeholder procedural meshes while keeping lights, flames, spoiler, seat
    const toRemove: THREE.Object3D[] = [];
    this.bodyGroup.children.forEach((ch) => {
      if (ch.userData.isChassisPlaceholder) toRemove.push(ch);
    });
    toRemove.forEach((ch) => this.bodyGroup.remove(ch));
    this.bodyMaterials = [];
    this.glassMaterials = [];
    this.glbNativeWheels = [];
    this.glbFrontWheels = [];
    this.glbTexturedBodyMats = [];

    const wrapper = new THREE.Group();
    wrapper.userData.isRealGlb = true;

    if (kind === 'glb_ferrari') {
      // Three.js ferrari.glb faces -Z by default; rotate 180 deg so +Z is forward!
      glb.rotation.y = Math.PI;
      glb.scale.setScalar(1.0);
      glb.position.set(0, 0.02, 0);

      // Hide our procedural wheels since Ferrari has its own detailed 3D wheels (`wheel_fl/fr/rl/rr`)
      this.wheelHubs.forEach((h) => (h.visible = false));

      glb.traverse((obj) => {
        if (/wheel_(fl|fr|rl|rr)/i.test(obj.name)) {
          this.glbNativeWheels.push(obj);
        }
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          const mat = mesh.material as THREE.MeshStandardMaterial;
          const mName = (mat?.name || mesh.name || '').toLowerCase();
          if (mName.includes('body') || mName.includes('paint') || mName === 'red') {
            const phys = this.createBodyPaintMat();
            mesh.material = phys;
          } else if (mName.includes('glass')) {
            mesh.material = this.createGlassMat();
          }
        }
      });
      this.spoilerMount.position.set(0, 0.94, -2.02);
      this.driverSeatAnchor.position.set(0.36, 0.56, 0.06);
      const ferrariBox = new THREE.Box3().setFromObject(glb);
      this.catSeatAnchor.position.set(0, Math.max(1.12, ferrariBox.max.y - 0.02), -0.22);
    } else if (kind === 'glb_pmndrs') {
      glb.scale.setScalar(1.05);
      glb.position.set(0, 0.55, 0);
      glb.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          const mName = ((mesh.material as THREE.Material)?.name || mesh.name || '').toLowerCase();
          if (mName.includes('body') || mName.includes('chassis') || mName.includes('yellow') || mName.includes('paint')) {
            mesh.material = this.createBodyPaintMat();
          } else if (mName.includes('glass') || mName.includes('window')) {
            mesh.material = this.createGlassMat();
          }
        }
      });
      this.spoilerMount.position.set(0, 1.05, -1.9);
      const pmBox = new THREE.Box3().setFromObject(glb);
      this.catSeatAnchor.position.set(0, Math.max(1.25, pmBox.max.y - 0.02), -0.15);
    } else if (kind === 'glb_kenney_car') {
      // Kenney Car Kit GLBs face +Z with wheelbase ~1.62 -> scale ~1.72 for realistic 4.45m proportions!
      const isSuvOrRace = this.spec.category === 'SUV' || this.spec.category === 'Hypercar';
      glb.scale.setScalar(isSuvOrRace ? 1.76 : 1.72);
      glb.position.set(0, 0, 0);
      this.wheelHubs.forEach((h) => (h.visible = false));

      glb.traverse((obj) => {
        const nm = obj.name.toLowerCase();
        if (nm.startsWith('wheel-')) {
          this.glbNativeWheels.push(obj);
          if (nm.includes('front')) this.glbFrontWheels.push(obj);
        }
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          const oldMat = mesh.material as THREE.MeshStandardMaterial;
          // Upgrade Kenney colormap material to glossy clearcoat PBR while keeping crisp headlights/windows/grille!
          if (oldMat && oldMat.map) {
            const phys = new THREE.MeshPhysicalMaterial({
              map: oldMat.map,
              color: 0xffffff,
              metalness: 0.22,
              roughness: 0.2,
              clearcoat: 1.0,
              clearcoatRoughness: 0.07,
            });
            mesh.material = phys;
            if (!nm.startsWith('wheel-')) {
              this.glbTexturedBodyMats.push(phys);
            }
          }
        }
      });

      // Measure actual roof top BEFORE adding police lightbars so the cat sits flush on the roof!
      glb.updateMatrixWorld(true);
      const carBox = new THREE.Box3().setFromObject(glb);
      const roofTop = Number.isFinite(carBox.max.y) ? carBox.max.y : 1.55;
      this.catSeatAnchor.position.set(0, roofTop - 0.02, this.spec.category === 'Police' ? -0.52 : -0.16);

      // Mirror housings and reflective glass sit just outside the beltline.
      if (roofTop < 2.45) {
        const trim = new THREE.MeshStandardMaterial({color:0x22262a,roughness:.42});
        const silver = new THREE.MeshStandardMaterial({color:0x9caab5,metalness:.85,roughness:.14});
        for (const side of [-1,1]) {
          const mirror = new THREE.Mesh(new THREE.SphereGeometry(1,14,8),trim);
          mirror.scale.set(.18,.085,.109);
          mirror.position.set(side*(carBox.max.x+.05),roofTop*.66,.57);
          const lens = new THREE.Mesh(new THREE.SphereGeometry(1,12,8),silver);
          lens.scale.set(.13,.058,.025);
          lens.position.copy(mirror.position);
          lens.position.z-=.084;
          const stalk = new THREE.Mesh(new THREE.BoxGeometry(.28,.047,.05),trim);
          stalk.position.set(side*(carBox.max.x-.115),roofTop*.66-.038,.57);
          wrapper.add(stalk,mirror,lens);
        }
      }
      // Add glowing police strobe bar on top of police.glb
      if (this.spec.category === 'Police') {
        this.policeRedMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.5 });
        this.policeBlueMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 0.5 });
        const redB = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.22), this.policeRedMat);
        redB.position.set(-0.24, 1.85, 0.05);
        const blueB = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.22), this.policeBlueMat);
        blueB.position.set(0.24, 1.85, 0.05);
        wrapper.add(redB, blueB);
      }

      this.spoilerMount.position.set(0, 1.15, -1.95);
      this.driverSeatAnchor.position.set(-0.32, 0.55, 0.08);
    } else if (kind === 'glb_kenney_moto') {
      // Realistic sportbike scale (~2.15m long, ~1.18m handlebar height) so the 1.82m rider sits cleanly ON TOP!
      glb.scale.setScalar(0.95);
      glb.position.set(0, 0, 0);
      this.wheelHubs.forEach((h) => (h.visible = false));
      glb.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          if (!mesh.name.toLowerCase().includes('wheel')) {
            const mat = this.createBodyPaintMat();
            mesh.material = mat;
          } else {
            this.glbNativeWheels.push(obj);
          }
        }
      });
      glb.updateMatrixWorld(true);
      const motoBox = new THREE.Box3().setFromObject(glb);
      const saddleY = Number.isFinite(motoBox.max.y) ? Math.max(0.92, motoBox.max.y * 0.72) : 0.96;
      // Place rider cleanly ON TOP of the motorcycle saddle (full torso & shoulders clearly above tank/bars!)
      this.driverSeatAnchor.position.set(0, saddleY + 0.14, -0.22);
      this.catSeatAnchor.position.set(0, saddleY + 0.12, -0.76);
    } else if (kind === 'glb_kenney_truck') {
      glb.scale.setScalar(1.65);
      glb.position.set(0, 0.05, 0);
      this.wheelHubs.forEach((h) => (h.visible = false));
      glb.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          const mName = ((mesh.material as THREE.Material)?.name || mesh.name || '').toLowerCase();
          if (mName.includes('paint') || mName.includes('red') || mName.includes('body')) {
            mesh.material = this.createBodyPaintMat();
          }
        }
      });
      this.driverSeatAnchor.position.set(-0.32, 0.92, 0.1);
      glb.updateMatrixWorld(true);
      const truckBox = new THREE.Box3().setFromObject(glb);
      this.catSeatAnchor.position.set(0, Number.isFinite(truckBox.max.y) ? truckBox.max.y - 0.02 : 2.1, 0.35);
    }

    wrapper.add(glb);
    this.bodyGroup.add(wrapper);
    this.applyCustomization(this.customization);
  }

  /**
   * Builds sculpted, realistic multi-part clearcoat PBR vehicle bodies using profiled ExtrudeGeometry
   * (streamlined hoods, fastback rooflines, wheel arches, diffusers, splitters, grille, mirrors,
   * interior cockpit & openable doors) — never primitive boxes!
   */
  private buildProceduralChassis(kind: VehicleSpec['modelKind']) {
    const container = new THREE.Group();
    container.userData.isChassisPlaceholder = true;
    const paintMat = this.createBodyPaintMat();
    const secMat = this.createSecondaryMat();
    const glassMat = this.createGlassMat();
    const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55, metalness: 0.35 });

    if (kind === 'proc_bicycle') {
      // Classic Dutch City Bicycle (Omafiets) with spoked wheels, turning handlebars, basket, leather saddle, spinning pedals & rear rack!
      const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.22 });
      const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.88 });
      const leatherMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.65 });
      const basketMat = new THREE.MeshStandardMaterial({ color: 0xd4a373, roughness: 0.82 });

      const buildBikeWheel = () => {
        const wg = new THREE.Group();
        const tire = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.042, 10, 22), tireMat);
        tire.rotation.y = Math.PI / 2;
        tire.castShadow = true;
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.315, 0.016, 8, 20), chromeMat);
        rim.rotation.y = Math.PI / 2;
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.1, 10), chromeMat);
        hub.rotation.z = Math.PI / 2;
        wg.add(tire, rim, hub);
        for (let s = 0; s < 6; s++) {
          const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.62, 6), chromeMat);
          spoke.rotation.x = (s * Math.PI) / 6;
          wg.add(spoke);
        }
        return wg;
      };

      const addTube = (p1: THREE.Vector3, p2: THREE.Vector3, r: number, mat: THREE.Material, parent: THREE.Object3D) => {
        const dir = p2.clone().sub(p1);
        const len = dir.length();
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10), mat);
        cyl.position.copy(p1).addScaledVector(dir, 0.5);
        cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
        cyl.castShadow = true;
        parent.add(cyl);
      };

      // Rear wheel (z = -0.64, y = 0.38)
      this.bikeWheelRear = buildBikeWheel();
      this.bikeWheelRear.position.set(0, 0.38, -0.64);
      container.add(this.bikeWheelRear);

      // Frame tubes
      const bb = new THREE.Vector3(0, 0.38, -0.10);     // bottom bracket
      const seatTop = new THREE.Vector3(0, 0.84, -0.24); // seat tube top
      const headBot = new THREE.Vector3(0, 0.72, 0.44);  // head tube bottom
      const headTop = new THREE.Vector3(0, 0.94, 0.38);  // head tube top
      const rearAxleL = new THREE.Vector3(-0.07, 0.38, -0.64);
      const rearAxleR = new THREE.Vector3(0.07, 0.38, -0.64);

      addTube(bb, seatTop, 0.028, paintMat, container);
      addTube(bb, headBot, 0.030, paintMat, container);
      addTube(seatTop, headTop, 0.024, paintMat, container);
      addTube(headBot, headTop, 0.032, paintMat, container);
      addTube(bb, rearAxleL, 0.018, paintMat, container);
      addTube(bb, rearAxleR, 0.018, paintMat, container);
      addTube(seatTop, rearAxleL, 0.016, paintMat, container);
      addTube(seatTop, rearAxleR, 0.016, paintMat, container);

      // Seatpost + Leather Saddle
      addTube(seatTop, new THREE.Vector3(0, 0.96, -0.27), 0.018, chromeMat, container);
      const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.075, 0.34), leatherMat);
      saddle.position.set(0, 0.98, -0.26);
      saddle.castShadow = true;
      container.add(saddle);

      // Rear Luggage Rack (also holds companion cats!)
      const rack = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.50), darkTrimMat);
      rack.position.set(0, 0.82, -0.64);
      addTube(rearAxleL, new THREE.Vector3(-0.11, 0.82, -0.78), 0.012, darkTrimMat, container);
      addTube(rearAxleR, new THREE.Vector3(0.11, 0.82, -0.78), 0.012, darkTrimMat, container);
      const tailReflector = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.04), this.taillightMat);
      tailReflector.position.set(0, 0.82, -0.90);
      container.add(rack, tailReflector);

      // Spinning Crankset & Pedals
      this.bikeCrankGroup = new THREE.Group();
      this.bikeCrankGroup.position.copy(bb);
      const chainring = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 14), chromeMat);
      chainring.rotation.z = Math.PI / 2;
      chainring.position.x = 0.05;
      this.bikeCrankGroup.add(chainring);
      for (const side of [-1, 1]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.18, 0.03), chromeMat);
        arm.position.set(side * 0.09, side * 0.08, 0);
        const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.08), darkTrimMat);
        pedal.position.set(side * 0.16, side * 0.16, 0);
        this.bikeCrankGroup.add(arm, pedal);
      }
      container.add(this.bikeCrankGroup);

      // Articulated Steering Assembly (front fork + front wheel + Dutch curved handlebars + wicker basket + lamp!)
      this.bikeSteerGroup = new THREE.Group();
      this.bikeSteerGroup.position.set(0, 0.72, 0.44);
      const stemTop = new THREE.Vector3(0, 0.42, -0.06);
      addTube(new THREE.Vector3(0, 0, 0), stemTop, 0.022, chromeMat, this.bikeSteerGroup);
      // Fork blades down to front axle
      addTube(new THREE.Vector3(-0.04, 0, 0), new THREE.Vector3(-0.07, -0.34, 0.22), 0.018, paintMat, this.bikeSteerGroup);
      addTube(new THREE.Vector3(0.04, 0, 0), new THREE.Vector3(0.07, -0.34, 0.22), 0.018, paintMat, this.bikeSteerGroup);
      // Curved handlebars + leather grips + brass bell
      addTube(new THREE.Vector3(-0.34, 0.43, -0.14), new THREE.Vector3(0.34, 0.43, -0.14), 0.018, chromeMat, this.bikeSteerGroup);
      for (const sx of [-1, 1]) {
        const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.14, 10), leatherMat);
        grip.rotation.z = Math.PI / 2;
        grip.position.set(sx * 0.34, 0.43, -0.14);
        this.bikeSteerGroup.add(grip);
      }
      const bell = new THREE.Mesh(
        new THREE.SphereGeometry(0.036, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9, roughness: 0.2 }),
      );
      bell.position.set(0.18, 0.46, -0.12);
      // Front wicker basket + warm front bike lamp
      const basket = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.26), basketMat);
      basket.position.set(0, 0.24, 0.18);
      const bikeLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.09, 10), this.headlightMat);
      bikeLamp.rotation.x = Math.PI / 2;
      bikeLamp.position.set(0, 0.12, 0.16);
      this.bikeSteerGroup.add(bell, basket, bikeLamp);

      this.bikeWheelFront = buildBikeWheel();
      this.bikeWheelFront.position.set(0, -0.34, 0.22);
      this.bikeSteerGroup.add(this.bikeWheelFront);
      container.add(this.bikeSteerGroup);

      // Hide procedural car wheels, flames & wide car headlights
      this.wheelHubs.forEach((h) => (h.visible = false));
      this.driverSeatAnchor.position.set(0, 1.00, -0.26);
      this.catSeatAnchor.position.set(0, 0.85, -0.66);
      this.bodyGroup.add(container);
      return;
    }

    if (kind === 'proc_boat') {
      // Sleek offshore V-hull speedboat
      const hullShape = new THREE.Shape();
      hullShape.moveTo(-2.6, 0.15);
      hullShape.lineTo(1.8, 0.15);
      hullShape.quadraticCurveTo(3.0, 0.45, 3.2, 0.95);
      hullShape.lineTo(1.6, 1.05);
      hullShape.lineTo(-2.5, 0.95);
      hullShape.closePath();

      const hullGeo = new THREE.ExtrudeGeometry(hullShape, { depth: 2.0, bevelEnabled: true, bevelSize: 0.14, bevelThickness: 0.14 });
      hullGeo.translate(0, 0, -1.0);
      hullGeo.rotateY(-Math.PI / 2);
      const hull = new THREE.Mesh(hullGeo, paintMat);
      hull.castShadow = true;
      container.add(hull);

      const deck = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.18, 4.4), secMat);
      deck.position.set(0, 0.98, -0.1);
      container.add(deck);

      const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.55, 1.1), glassMat);
      windshield.position.set(0, 1.28, 0.55);
      windshield.rotation.x = -0.55;
      container.add(windshield);

      // Twin outboard motors
      for (const ox of [-0.42, 0.42]) {
        const motor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.72, 0.45), darkTrimMat);
        motor.position.set(ox, 0.75, -2.65);
        container.add(motor);
      }
      this.driverSeatAnchor.position.set(0, 0.88, -0.35);
      this.catSeatAnchor.position.set(0.48, 1.07, -0.35);
      this.bodyGroup.add(container);
      return;
    }

    if (kind === 'proc_airplane' || kind === 'proc_jet') {
      const isAirliner = kind === 'proc_jet';
      const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
      const navRed = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2.2 });
      const navGreen = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 2.2 });
      const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 });

      if (isAirliner) {
        // --- PASSENGER AIRLINER (Большой пассажирский самолёт с иллюминаторами и 2 турбинами под крыльями!) ---
        const fuseLen = 11.4;
        const fuseRad = 1.05;
        const fuselage = new THREE.Mesh(
          new THREE.CylinderGeometry(fuseRad, fuseRad * 0.96, fuseLen, 20),
          paintMat,
        );
        fuselage.rotation.x = Math.PI / 2;
        fuselage.position.set(0, 1.85, 0);
        fuselage.castShadow = true;
        container.add(fuselage);

        // Rounded airline nose + cockpit windows + tapered rear tail cone
        const noseDome = new THREE.Mesh(new THREE.SphereGeometry(fuseRad, 18, 14), paintMat);
        noseDome.scale.set(1, 0.95, 1.75);
        noseDome.position.set(0, 1.82, fuseLen / 2);
        container.add(noseDome);

        const cockpitWin = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.44, 0.72), glassMat);
        cockpitWin.position.set(0, 2.18, fuseLen / 2 + 0.88);
        cockpitWin.rotation.x = -0.35;
        container.add(cockpitWin);

        const tailCone = new THREE.Mesh(new THREE.ConeGeometry(fuseRad * 0.96, 3.2, 16), paintMat);
        tailCone.rotation.x = -Math.PI / 2;
        tailCone.position.set(0, 1.92, -fuseLen / 2 - 1.55);
        container.add(tailCone);

        // Signature blue airline cheatline + 10 glowing passenger porthole windows on BOTH sides!
        const winGlowMat = new THREE.MeshStandardMaterial({
          color: 0xbae6fd,
          emissive: 0x38bdf8,
          emissiveIntensity: 0.45,
          roughness: 0.15,
        });
        for (const sx of [-1, 1]) {
          const cheatline = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, fuseLen - 0.6), secMat);
          cheatline.position.set(sx * (fuseRad - 0.02), 1.68, 0);
          container.add(cheatline);
          for (let wi = 0; wi < 10; wi++) {
            const win = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.28, 0.34), winGlowMat);
            win.position.set(sx * (fuseRad - 0.01), 2.08, 4.1 - wi * 0.88);
            container.add(win);
          }
        }

        // Large swept passenger airliner wings + upturned blue winglets + 2 under-wing turbofan engines!
        const wingSpan = 14.6;
        const mainWing = new THREE.Mesh(new THREE.BoxGeometry(wingSpan, 0.22, 2.45), paintMat);
        mainWing.position.set(0, 1.48, 0.35);
        mainWing.castShadow = true;
        container.add(mainWing);

        for (const sx of [-1, 1]) {
          const winglet = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.15, 1.15), secMat);
          winglet.position.set(sx * (wingSpan / 2), 2.0, 0.0);
          winglet.rotation.z = -sx * 0.22;
          container.add(winglet);

          const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), sx < 0 ? navRed : navGreen);
          beacon.position.set(sx * (wingSpan / 2 + 0.08), 1.52, 0.35);
          container.add(beacon);

          // Under-wing turbofan jet nacelle!
          const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.55, 1.2), chromeMat);
          pylon.position.set(sx * 3.1, 1.22, 0.65);
          const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.46, 2.25, 16), secMat);
          nacelle.rotation.x = Math.PI / 2;
          nacelle.position.set(sx * 3.1, 0.92, 0.85);
          nacelle.castShadow = true;
          const intake = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.1, 14), darkTrimMat);
          intake.rotation.x = Math.PI / 2;
          intake.position.set(sx * 3.1, 0.92, 1.98);
          container.add(pylon, nacelle, intake);
        }

        // Tall painted vertical airline tail fin + horizontal tailplanes
        const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.5, 2.4), secMat);
        vFin.position.set(0, 3.65, -fuseLen / 2 - 0.85);
        vFin.castShadow = true;
        const hStab = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.16, 1.3), paintMat);
        hStab.position.set(0, 2.1, -fuseLen / 2 - 1.1);
        container.add(vFin, hStab);

        // Sturdy tricycle landing gear
        for (const [gx, gz] of [
          [0, 4.6],
          [-2.1, -0.35],
          [2.1, -0.35],
        ]) {
          const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.1, 8), chromeMat);
          strut.position.set(gx, 0.82, gz);
          const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 14), tireMat);
          wheel.rotation.z = Math.PI / 2;
          wheel.position.set(gx, 0.32, gz);
          container.add(strut, wheel);
        }

        // Position twin jet exhaust flames behind the two under-wing turbofans!
        if (this.nitroFlames.length >= 2) {
          this.nitroFlames[0].position.set(-3.1, 0.92, -0.7);
          this.nitroFlames[1].position.set(3.1, 0.92, -0.7);
        }

        this.wheelHubs.forEach((h) => (h.visible = false));
        this.driverSeatAnchor.position.set(0, 1.78, 4.8);
        this.catSeatAnchor.position.set(0, 1.85 + fuseRad + 0.02, 0.4);
        this.bodyGroup.add(container);
        return;
      }

      // --- SMALL SINGLE-SEAT PROPELLER AIRPLANE (Маленький одноместный винтовой самолёт!) ---
      const fuseLen = 4.4;
      const fuseRad = 0.48;
      const fuselage = new THREE.Mesh(
        new THREE.CylinderGeometry(fuseRad * 0.92, fuseRad * 0.65, fuseLen, 16),
        paintMat,
      );
      fuselage.rotation.x = Math.PI / 2;
      fuselage.position.set(0, 1.08, -0.1);
      fuselage.castShadow = true;
      container.add(fuselage);

      const cowling = new THREE.Mesh(new THREE.ConeGeometry(fuseRad * 0.92, 0.95, 16), secMat);
      cowling.rotation.x = Math.PI / 2;
      cowling.position.set(0, 1.08, fuseLen / 2 + 0.36);
      cowling.castShadow = true;
      container.add(cowling);

      const tailCone = new THREE.Mesh(new THREE.ConeGeometry(fuseRad * 0.65, 1.45, 14), paintMat);
      tailCone.rotation.x = -Math.PI / 2;
      tailCone.position.set(0, 1.1, -fuseLen / 2 - 0.78);
      container.add(tailCone);

      // Single-seat bubble cockpit glass canopy (pilot clearly visible!)
      const canopy = new THREE.Mesh(new THREE.SphereGeometry(fuseRad * 0.92, 16, 12), glassMat);
      canopy.scale.set(0.95, 0.85, 1.55);
      canopy.position.set(0, 1.48, 0.25);
      container.add(canopy);

      // High-visibility sport prop wings + wing struts + red/green wingtip nav lights
      const wingSpan = 7.4;
      const mainWing = new THREE.Mesh(new THREE.BoxGeometry(wingSpan, 0.13, 1.25), paintMat);
      mainWing.position.set(0, 1.02, 0.42);
      mainWing.castShadow = true;
      const wingStripe = new THREE.Mesh(new THREE.BoxGeometry(wingSpan * 0.94, 0.145, 0.24), secMat);
      wingStripe.position.set(0, 1.02, 0.62);
      container.add(mainWing, wingStripe);

      for (const sx of [-1, 1]) {
        const winglet = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 0.68), secMat);
        winglet.position.set(sx * (wingSpan / 2), 1.24, 0.35);
        winglet.rotation.z = -sx * 0.22;
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), sx < 0 ? navRed : navGreen);
        beacon.position.set(sx * (wingSpan / 2 + 0.05), 1.04, 0.42);
        container.add(winglet, beacon);
      }

      // Tail fin + horizontal stabilizer
      const tailZ = -fuseLen / 2 - 0.88;
      const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.42, 1.2), secMat);
      vFin.position.set(0, 1.85, tailZ);
      const hStab = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.1, 0.72), paintMat);
      hStab.position.set(0, 1.24, tailZ - 0.1);
      container.add(vFin, hStab);

      // Fast-spinning 3-Blade Nose Propeller!
      this.planePropeller = new THREE.Group();
      this.planePropeller.position.set(0, 1.08, fuseLen / 2 + 0.86);
      const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.3, 12), chromeMat);
      spinner.rotation.x = Math.PI / 2;
      this.planePropeller.add(spinner);
      for (let b = 0; b < 3; b++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.55, 0.04), darkTrimMat);
        blade.rotation.z = (b * Math.PI) / 3;
        this.planePropeller.add(blade);
      }
      container.add(this.planePropeller);

      // Tricycle Landing Gear
      for (const [gx, gz] of [
        [0, 1.85],
        [-1.15, 0.12],
        [1.15, 0.12],
      ]) {
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.66, 8), chromeMat);
        strut.position.set(gx, 0.52, gz);
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.15, 14), tireMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(gx, 0.22, gz);
        container.add(strut, wheel);
      }

      this.wheelHubs.forEach((h) => (h.visible = false));
      this.driverSeatAnchor.position.set(0, 1.22, 0.22);
      this.catSeatAnchor.position.set(0, 1.08 + fuseRad + 0.02, -0.55);
      this.bodyGroup.add(container);
      return;
    }

    if (kind === 'proc_helicopter') {
      // Executive twin-turbine helicopter
      const fuselage = new THREE.Mesh(new THREE.SphereGeometry(1.2, 20, 16), paintMat);
      fuselage.scale.set(0.95, 0.92, 2.05);
      fuselage.position.set(0, 1.35, 0.3);
      fuselage.castShadow = true;
      container.add(fuselage);

      const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.06, 16, 12), glassMat);
      canopy.scale.set(.98, .83, 1.28);
      canopy.position.set(0, 1.51, 1.55);
      container.add(canopy);

      const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.145, 5.55, 16), paintMat);
      tailBoom.rotation.x = Math.PI / 2;
      tailBoom.position.set(0, 1.55, -3.54);
      container.add(tailBoom);

      const fin = new THREE.Mesh(new THREE.BoxGeometry(.145, 1.85, .72), paintMat);
      fin.position.set(0, 2.04, -6.1);
      fin.rotation.x = -.35;
      const stabilizer = new THREE.Mesh(new THREE.BoxGeometry(2.7,.1,.54),secMat);
      stabilizer.position.set(0,1.58,-5.24);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.098,.135,.85,16),darkTrimMat);
      shaft.position.set(0,2.7,.12);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(.32,.23,.18,16),secMat);
      hub.position.set(0,3.05,.12);
      container.add(stabilizer,shaft,hub);
      const frame = new THREE.Mesh(new THREE.TorusGeometry(1,.018,8,40),darkTrimMat);
      frame.rotation.y=Math.PI/2;
      frame.scale.set(1.37,.89,1);
      frame.position.copy(canopy.position);
      container.add(frame);
      container.add(fin);

      // Landing skids
      for (const sx of [-1.05, 1.05]) {
        const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.6, 8), darkTrimMat);
        skid.rotation.x = Math.PI / 2;
        skid.position.set(sx, 0.14, 0.2);
        container.add(skid);
        for (const z of [-.8,1]) {
          const strut = new THREE.Mesh(new THREE.CylinderGeometry(.055,.055,.85,8),darkTrimMat);
          strut.position.set(sx*.84,.51,z);
          strut.rotation.z = Math.sign(sx)*.44;
          container.add(strut);
        }
        const window = new THREE.Mesh(new THREE.SphereGeometry(1,16,10),glassMat);
        window.position.set(sx*.98,1.52,.04);
        window.scale.set(.125,.48,.86);
        container.add(window);
        const engine = new THREE.Mesh(new THREE.SphereGeometry(1,20,12),paintMat);
        engine.scale.set(.39,.36,1.23);
        engine.position.set(sx*.38,2.25,-.32);
        const outlet = new THREE.Mesh(new THREE.CylinderGeometry(.185,.2,.6,16),darkTrimMat);
        outlet.rotation.x = Math.PI/2;
        outlet.position.set(sx*.38,2.25,-1.47);
        const light = new THREE.Mesh(new THREE.SphereGeometry(.068,10,8),
          new THREE.MeshBasicMaterial({color:sx<0?0x00ff88:0xff3020}));
        light.position.set(sx*1.28,1.64,-5.24);
        const sill = new THREE.Mesh(new THREE.BoxGeometry(.05,.07,1.65),secMat);
        sill.position.set(sx*.995,1.04,.24);
        const handle = new THREE.Mesh(new THREE.BoxGeometry(.07,.04,.22),darkTrimMat);
        handle.position.set(sx*1.07,1.18,-.21);
        container.add(engine,outlet,light,sill,handle);
      }

      // Spinning main & tail rotors
      this.heliMainRotor = new THREE.Group();
      this.heliMainRotor.position.set(0,3.04,.12);
      for (let i = 0; i < 4; i++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(.24,.042,5.25), darkTrimMat);
        blade.rotation.y = (i * Math.PI) / 2;
        blade.position.set(Math.sin(blade.rotation.y)*2.65,0,Math.cos(blade.rotation.y)*2.65);
        const tip=new THREE.Mesh(new THREE.BoxGeometry(.245,.05,.22),secMat);
        tip.position.z=2.49;
        blade.add(tip);
        this.heliMainRotor.add(blade);
      }
      container.add(this.heliMainRotor);

      this.heliTailRotor = new THREE.Group();
      this.heliTailRotor.position.set(.16,1.77,-6.02);
      const tBlade = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.15, 0.14), secMat);
      const cross=tBlade.clone();
      cross.rotation.x=Math.PI/2;
      this.heliTailRotor.add(tBlade,cross);
      container.add(this.heliTailRotor);

      this.driverSeatAnchor.position.set(0, 0.95, 0.75);
      this.catSeatAnchor.position.set(0.42, 1.02, 0.82);
      this.bodyGroup.add(container);
      return;
    }

    // --- AUTOMOBILE SILHOUETTE PROFILES ---
    const isHyper = kind === 'proc_hypercar' || kind === 'proc_supercar';
    const isSuv = kind === 'proc_suv';
    const isMuscle = kind === 'proc_muscle';
    const isHatch = kind === 'proc_hatchback';
    const isPolice = kind === 'proc_police';

    const halfWidth = isHyper ? 1.02 : isSuv ? 1.02 : 0.94;
    const roofY = isHyper ? 1.12 : isSuv ? 1.64 : isHatch ? 1.44 : 1.28;
    const hoodY = isHyper ? 0.68 : isSuv ? 1.1 : 0.84;
    const bodyLen = isHyper ? 4.65 : isSuv ? 4.65 : isHatch ? 4.15 : 4.55;
    const halfLen = bodyLen / 2;

    this.wheelBaseZ = isHatch ? 1.32 : 1.46;
    this.trackHalfX = halfWidth + 0.03;
    this.wheelRadius = isSuv ? 0.43 : 0.37;

    // 1. Sleek Lower Sculpted Aerodynamic Body (curved nose, low beltline, aggressive rear haunches)
    const lowerProfile = new THREE.Shape();
    lowerProfile.moveTo(-halfLen + 0.05, 0.26);
    lowerProfile.lineTo(halfLen - 0.2, 0.24);
    lowerProfile.quadraticCurveTo(halfLen + 0.12, 0.42, halfLen - 0.12, hoodY - 0.08);
    lowerProfile.quadraticCurveTo(halfLen * 0.55, hoodY + 0.04, halfLen * 0.22, hoodY + 0.02);
    lowerProfile.lineTo(-halfLen * 0.58, hoodY + 0.08);
    lowerProfile.quadraticCurveTo(-halfLen * 0.92, hoodY + 0.04, -halfLen, hoodY - 0.06);
    lowerProfile.closePath();

    const lowerGeo = new THREE.ExtrudeGeometry(lowerProfile, {
      depth: halfWidth * 1.88,
      bevelEnabled: true,
      bevelThickness: 0.12,
      bevelSize: 0.08,
      bevelSegments: 4,
    });
    lowerGeo.translate(0, 0, -halfWidth * 0.94);
    lowerGeo.rotateY(-Math.PI / 2);

    const chassisMesh = new THREE.Mesh(lowerGeo, paintMat);
    chassisMesh.castShadow = true;
    chassisMesh.receiveShadow = true;
    container.add(chassisMesh);

    // 2. Narrow Tapered Fastback Cabin Roof + Wraparound Dark Glass Greenhouse (gives true supercar/coupe proportions!)
    const cabinProfile = new THREE.Shape();
    cabinProfile.moveTo(-halfLen * 0.66, hoodY);
    cabinProfile.lineTo(halfLen * 0.36, hoodY);
    cabinProfile.quadraticCurveTo(halfLen * 0.16, roofY, halfLen * 0.02, roofY);
    cabinProfile.lineTo(-halfLen * 0.36, roofY);
    cabinProfile.quadraticCurveTo(-halfLen * 0.56, roofY * 0.88, -halfLen * 0.72, hoodY + 0.02);
    cabinProfile.closePath();

    const cabinGeo = new THREE.ExtrudeGeometry(cabinProfile, {
      depth: halfWidth * 1.38,
      bevelEnabled: true,
      bevelThickness: 0.09,
      bevelSize: 0.06,
      bevelSegments: 3,
    });
    cabinGeo.translate(0, 0, -halfWidth * 0.69);
    cabinGeo.rotateY(-Math.PI / 2);
    const glassGreenhouse = new THREE.Mesh(cabinGeo, glassMat);
    glassGreenhouse.castShadow = true;
    container.add(glassGreenhouse);

    // Painted sculpted roof cap & rear pillars over greenhouse
    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(halfWidth * 1.24, 0.07, bodyLen * 0.28), paintMat);
    roofCap.position.set(0, roofY + 0.02, -0.26);
    container.add(roofCap);
    this.catSeatAnchor.position.set(0, roofY + 0.055, isPolice ? -0.58 : -0.26);

    // 3. Flared Widebody Wheel Arch Fenders (all 4 corners!)
    const fenderGeo = new THREE.CylinderGeometry(this.wheelRadius + 0.15, this.wheelRadius + 0.17, 0.24, 16, 1, false, 0, Math.PI);
    fenderGeo.rotateZ(Math.PI / 2);
    for (const [fx, fz] of [
      [-halfWidth + 0.02, this.wheelBaseZ],
      [halfWidth - 0.02, this.wheelBaseZ],
      [-halfWidth + 0.02, -this.wheelBaseZ],
      [halfWidth - 0.02, -this.wheelBaseZ],
    ]) {
      const arch = new THREE.Mesh(fenderGeo, paintMat);
      arch.position.set(fx, this.wheelRadius + 0.02, fz);
      arch.rotation.x = -Math.PI / 2;
      container.add(arch);
    }

    // 4. Aggressive Carbon Front Splitter + Aero Winglets + Side Skirts + Quad Rear Diffuser
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(halfWidth * 2.1, 0.09, 0.62), darkTrimMat);
    splitter.position.set(0, 0.22, halfLen - 0.12);
    container.add(splitter);

    for (const sx of [-1, 1]) {
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, this.wheelBaseZ * 1.55), darkTrimMat);
      skirt.position.set(sx * (halfWidth + 0.04), 0.25, 0);
      container.add(skirt);
    }

    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(halfWidth * 2.02, 0.28, 0.45), darkTrimMat);
    diffuser.position.set(0, 0.30, -halfLen + 0.06);
    container.add(diffuser);
    // Vertical diffuser aero fins
    for (const fx of [-0.52, -0.18, 0.18, 0.52]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.36), secMat);
      fin.position.set(fx, 0.28, -halfLen - 0.06);
      container.add(fin);
    }

    // Hood cooling vents / Muscle supercharger blower / Hypercar rear engine louvers
    if (isMuscle) {
      const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.22, 1.05), darkTrimMat);
      scoop.position.set(0, hoodY + 0.12, halfLen * 0.54);
      container.add(scoop);
      const intake = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.08), new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b }));
      intake.position.set(0, hoodY + 0.14, halfLen * 0.54 + 0.52);
      container.add(intake);
    } else {
      // Sculpted hood vents
      for (const sx of [-0.42, 0.42]) {
        const vent = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.55), darkTrimMat);
        vent.position.set(sx, hoodY + 0.05, halfLen * 0.48);
        container.add(vent);
      }
      if (isHyper) {
        for (const sx of [-1, 1]) {
          const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.38, 1.35), secMat);
          blade.position.set(sx * (halfWidth + 0.05), 0.56, -0.35);
          container.add(blade);
        }
        for (let i = 0; i < 4; i++) {
          const louver = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.04, 0.18), darkTrimMat);
          louver.position.set(0, hoodY + 0.11, -0.95 - i * 0.24);
          louver.rotation.x = 0.22;
          container.add(louver);
        }
      }
    }

    // Sleek Full-Width Rear LED Lightbar + Quad Exhausts!
    const rearLightBar = new THREE.Mesh(new THREE.BoxGeometry(halfWidth * 1.72, 0.09, 0.1), this.taillightMat);
    rearLightBar.position.set(0, hoodY - 0.08, -halfLen - 0.05);
    container.add(rearLightBar);

    // Police Cruiser Red/Blue LED Lightbar & Push Bumper!
    if (isPolice) {
      const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.1, 0.28), darkTrimMat);
      barBase.position.set(0, roofY + 0.14, 0.0);
      container.add(barBase);
      this.policeRedMat = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xef4444,
        emissiveIntensity: 0.4,
      });
      this.policeBlueMat = new THREE.MeshStandardMaterial({
        color: 0x3b82f6,
        emissive: 0x3b82f6,
        emissiveIntensity: 0.4,
      });
      const redBar = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.14, 0.24), this.policeRedMat);
      redBar.position.set(-0.3, roofY + 0.18, 0.0);
      const blueBar = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.14, 0.24), this.policeBlueMat);
      blueBar.position.set(0.3, roofY + 0.18, 0.0);
      container.add(redBar, blueBar);

      const pushBar = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.44, 0.18), darkTrimMat);
      pushBar.position.set(0, 0.56, halfLen + 0.12);
      container.add(pushBar);

      // White doors decal panel
      const whiteDoor = new THREE.Mesh(
        new THREE.BoxGeometry(halfWidth * 2.06, 0.52, 1.55),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 }),
      );
      whiteDoor.position.set(0, 0.62, 0.0);
      container.add(whiteDoor);
    }

    // Openable Hinged Doors (left & right door panels!)
    if (this.spec.openableDoors) {
      this.leftDoorPivot = new THREE.Group();
      this.leftDoorPivot.position.set(-halfWidth - 0.03, 0.62, 0.68);
      const lDoor = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 1.25), paintMat);
      lDoor.position.set(0, 0, -0.62);
      this.leftDoorPivot.add(lDoor);
      container.add(this.leftDoorPivot);

      this.rightDoorPivot = new THREE.Group();
      this.rightDoorPivot.position.set(halfWidth + 0.03, 0.62, 0.68);
      const rDoor = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 1.25), paintMat);
      rDoor.position.set(0, 0, -0.62);
      this.rightDoorPivot.add(rDoor);
      container.add(this.rightDoorPivot);
    }

    // Headlights, Taillights & Blinker Strips
    for (const sx of [-1, 1]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.12), this.headlightMat);
      hl.position.set(sx * (halfWidth * 0.66), hoodY - 0.16, halfLen - 0.01);
      container.add(hl);

      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.12), this.taillightMat);
      tl.position.set(sx * (halfWidth * 0.64), hoodY - 0.08, -halfLen - 0.02);
      container.add(tl);

      const blinkMat = sx < 0 ? this.leftBlinkerMat : this.rightBlinkerMat;
      const blFront = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.10, 0.14), blinkMat);
      blFront.position.set(sx * (halfWidth * 0.92), hoodY - 0.22, halfLen - 0.06);
      const blRear = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.10, 0.14), blinkMat);
      blRear.position.set(sx * (halfWidth * 0.92), hoodY - 0.14, -halfLen - 0.02);
      container.add(blFront, blRear);
    }

    // Front Grille & Twin Exhaust Pipes
    const grille = new THREE.Mesh(new THREE.BoxGeometry(halfWidth * 1.1, 0.24, 0.08), darkTrimMat);
    grille.position.set(0, 0.44, halfLen + 0.02);
    container.add(grille);

    const pipeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.2 });
    for (const px of [-0.46, 0.46]) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.22, 10), pipeMat);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(px, 0.32, -halfLen - 0.06);
      container.add(pipe);
    }

    // Custom License Plate on Rear Bumper
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.24), this.plateMat);
    plate.rotation.y = Math.PI;
    plate.position.set(0, 0.48, -halfLen - 0.11);
    container.add(plate);

    // Side Mirrors
    for (const sx of [-1, 1]) {
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.11, 0.14), paintMat);
      mirror.position.set(sx * (halfWidth + 0.10), hoodY + 0.14, 0.52);
      container.add(mirror);
    }

    // Spoiler mount point
    this.spoilerMount.position.set(0, hoodY + 0.12, -halfLen + 0.24);
    this.driverSeatAnchor.position.set(-0.34, 0.44, 0.05);

    this.bodyGroup.add(container);

    // Build 4 independent wheel hubs (FL, FR, RL, RR) with brake calipers & customizable rims
    this.buildWheels();
  }

  private buildWheels() {
    const wheelOffsets: [number, number, number][] = [
      [-this.trackHalfX, this.wheelRadius, this.wheelBaseZ],  // FL
      [this.trackHalfX, this.wheelRadius, this.wheelBaseZ],   // FR
      [-this.trackHalfX, this.wheelRadius, -this.wheelBaseZ], // RL
      [this.trackHalfX, this.wheelRadius, -this.wheelBaseZ],  // RR
    ];

    const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85, metalness: 0.05 });

    wheelOffsets.forEach(([wx, wy, wz], idx) => {
      const hub = new THREE.Group();
      hub.position.set(wx, wy, wz);
      this.root.add(hub);

      const spin = new THREE.Group();
      hub.add(spin);

      // Tire rubber cylinder
      const tireGeo = new THREE.CylinderGeometry(this.wheelRadius, this.wheelRadius, 0.28, 22);
      tireGeo.rotateZ(Math.PI / 2);
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.castShadow = true;
      spin.add(tire);

      // Brake caliper inside wheel (non-spinning)
      const caliper = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.16, 0.18),
        new THREE.MeshStandardMaterial({ color: this.customization.caliperColor, roughness: 0.35, metalness: 0.5 }),
      );
      caliper.name = 'brake_caliper';
      caliper.position.set(idx % 2 === 0 ? 0.06 : -0.06, 0.06, -0.11);
      hub.add(caliper);

      const rimHolder = new THREE.Group();
      spin.add(rimHolder);

      this.wheelHubs.push(hub);
      this.wheelSpins.push(spin);
      this.rimGroupContainer.push(rimHolder);
    });

    this.rebuildRims();
  }

  private rebuildRims() {
    const style = this.customization.rimStyle;
    const rimMat = new THREE.MeshStandardMaterial({
      color: this.customization.rimColor,
      metalness: 0.85,
      roughness: 0.22,
    });
    const r = this.wheelRadius * 0.72;

    this.rimGroupContainer.forEach((holder, idx) => {
      holder.clear();
      const side = idx % 2 === 0 ? -1 : 1;

      // Outer barrel ring
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.29, 18), rimMat);
      barrel.rotation.z = Math.PI / 2;
      holder.add(barrel);

      // Spoke pattern
      const spokeCount = style === 'sport5' ? 5 : style === 'mesh' ? 10 : style === 'forged' ? 7 : style === 'turbofan' ? 12 : 6;
      for (let i = 0; i < spokeCount; i++) {
        const a = (i / spokeCount) * Math.PI * 2;
        const spoke = new THREE.Mesh(
          new THREE.BoxGeometry(0.05, style === 'turbofan' ? r * 1.7 : r * 1.82, style === 'mesh' ? 0.035 : 0.065),
          rimMat,
        );
        spoke.position.set(side * 0.135, 0, 0);
        spoke.rotation.x = a;
        holder.add(spoke);
      }

      // Center lock nut
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.31, 10), rimMat);
      cap.rotation.z = Math.PI / 2;
      holder.add(cap);
    });
  }

  private rebuildSpoiler() {
    this.spoilerMount.clear();
    if (!this.spec.bodykitSupported) return;
    const style = this.customization.spoiler;
    if (style === 'none') return;

    const carbonMat = new THREE.MeshPhysicalMaterial({
      color: 0x111827,
      roughness: 0.25,
      metalness: 0.4,
      clearcoat: 0.9,
    });
    const accentMat = new THREE.MeshStandardMaterial({ color: this.customization.primaryColor, roughness: 0.25 });

    if (style === 'lip') {
      const lip = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.08, 0.24), carbonMat);
      lip.position.set(0, 0.05, -0.05);
      lip.rotation.x = 0.25;
      this.spoilerMount.add(lip);
    } else if (style === 'gt' || style === 'swan') {
      const h = style === 'swan' ? 0.42 : 0.30;
      for (const sx of [-0.52, 0.52]) {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, h, 0.22), carbonMat);
        strut.position.set(sx, h / 2, 0);
        this.spoilerMount.add(strut);
      }
      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.06, 0.36), carbonMat);
      wing.position.set(0, h + 0.02, -0.04);
      wing.rotation.x = 0.08;
      this.spoilerMount.add(wing);

      for (const sx of [-0.99, 0.99]) {
        const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.26, 0.42), accentMat);
        endplate.position.set(sx, h + 0.02, -0.04);
        this.spoilerMount.add(endplate);
      }
    }
  }

  applyCustomization(c: VehicleCustomization) {
    this.customization = { ...c };

    // 1. Paint Color, Finish & Wrap
    const wrapTex = getWrapTexture(c.wrap, c.primaryColor, c.secondaryColor);
    for (const mat of this.bodyMaterials) {
      mat.map = wrapTex;
      mat.color.set(wrapTex ? '#ffffff' : c.primaryColor);
      if (c.finish === 'gloss') {
        mat.metalness = 0.18;
        mat.roughness = 0.14;
        mat.clearcoat = 1.0;
        mat.clearcoatRoughness = 0.06;
        mat.iridescence = 0;
      } else if (c.finish === 'metallic') {
        mat.metalness = 0.65;
        mat.roughness = 0.20;
        mat.clearcoat = 1.0;
        mat.clearcoatRoughness = 0.08;
        mat.iridescence = 0;
      } else if (c.finish === 'matte') {
        mat.metalness = 0.1;
        mat.roughness = 0.78;
        mat.clearcoat = 0;
        mat.iridescence = 0;
      } else if (c.finish === 'chrome') {
        mat.metalness = 1.0;
        mat.roughness = 0.05;
        mat.clearcoat = 1.0;
        mat.iridescence = 0;
      } else if (c.finish === 'iridescent') {
        mat.metalness = 0.55;
        mat.roughness = 0.16;
        mat.clearcoat = 1.0;
        mat.iridescence = 1.0;
        mat.iridescenceIOR = 1.45;
      }
      mat.needsUpdate = true;
    }

    for (const mat of this.glbTexturedBodyMats) {
      // Blend player finish & subtle tint cleanly onto textured Kenney GLB models
      const isDefault = c.primaryColor.toLowerCase() === this.spec.defaultColor.toLowerCase();
      mat.color.set(isDefault ? '#ffffff' : c.primaryColor);
      mat.metalness = c.finish === 'chrome' ? 0.95 : c.finish === 'metallic' ? 0.55 : c.finish === 'matte' ? 0.05 : 0.22;
      mat.roughness = c.finish === 'matte' ? 0.8 : c.finish === 'chrome' ? 0.08 : 0.18;
      mat.clearcoat = c.finish === 'matte' ? 0 : 1.0;
      mat.iridescence = c.finish === 'iridescent' ? 1.0 : 0;
      mat.needsUpdate = true;
    }

    for (const mat of this.secondaryMaterials) {
      mat.color.set(c.secondaryColor);
    }

    // 2. Window Tint
    for (const gm of this.glassMaterials) {
      gm.opacity = 0.25 + c.windowTint * 0.72;
      gm.color.setHex(c.windowTint > 0.6 ? 0x050811 : 0x1e293b);
    }

    // 3. Underglow Neon
    this.underglowLight.color.set(c.underglowColor);
    this.underglowLight.intensity = c.underglowEnabled ? 5.5 : 0;
    (this.underglowMesh.material as THREE.MeshBasicMaterial).color.set(c.underglowColor);
    this.underglowMesh.visible = c.underglowEnabled;

    // 4. Stance: Ride Height, Camber, Wheel Offset
    this.bodyGroup.position.y = c.rideHeight;
    this.wheelHubs.forEach((hub, idx) => {
      const side = idx % 2 === 0 ? -1 : 1;
      hub.position.x = side * (this.trackHalfX + c.wheelOffset);
      const camberRad = (c.camberDeg * Math.PI) / 180;
      hub.rotation.z = side * -camberRad;
      const caliper = hub.getObjectByName('brake_caliper') as THREE.Mesh | undefined;
      if (caliper) (caliper.material as THREE.MeshStandardMaterial).color.set(c.caliperColor);
    });

    // 5. Rims & Spoiler
    this.rebuildRims();
    this.rebuildSpoiler();

    // 6. Custom License Plate
    this.plateMat.map = createLicensePlateTexture(c.licensePlate);
    this.plateMat.needsUpdate = true;

    // 7. Exhaust Flame Color
    const flameOpt = EXHAUST_FLAME_OPTIONS.find((f) => f.id === c.exhaustFlame) ?? EXHAUST_FLAME_OPTIONS[0];
    this.nitroFlames.forEach((f) => (f.material as THREE.MeshBasicMaterial).color.set(flameOpt.hex));
  }

  updateVisuals(
    dt: number,
    timeSec: number,
    wheelSpinDelta: number,
    steerAngle: number,
    suspensionLengths: number[],
    lights: VehicleLightingState,
  ) {
    // 1. Wheel spin, steering & suspension travel
    const meanTravel = suspensionLengths.reduce((sum,value)=>sum+value,0)/Math.max(1,suspensionLengths.length);
    this.wheelHubs.forEach((hub, i) => {
      if (i < 2) hub.rotation.y = steerAngle;
      if (suspensionLengths[i] !== undefined) {
        hub.position.y = Math.max(0.18, this.wheelRadius + meanTravel - suspensionLengths[i]);
      }
      this.wheelSpins[i].rotation.x += wheelSpinDelta;
    });

    // Spin & steer native GLB wheels (Ferrari & Kenney Car Kit!)
    const spinSign = this.spec.modelKind === 'glb_ferrari' ? -1 :
      this.spec.modelKind === 'glb_kenney_car' ? .36/.516 : 1;
    this.glbNativeWheels.forEach((w) => {
      w.rotation.x += wheelSpinDelta * spinSign;
    });
    this.glbFrontWheels.forEach((fw) => {
      fw.rotation.y = steerAngle;
    });

    // Bicycle spinning spoked wheels, steering handlebars/fork, spinning pedals & 2-wheel lean!
    if (this.bikeWheelFront) this.bikeWheelFront.rotation.x += wheelSpinDelta * 1.15;
    if (this.bikeWheelRear) this.bikeWheelRear.rotation.x += wheelSpinDelta * 1.15;
    if (this.bikeCrankGroup) this.bikeCrankGroup.rotation.x += wheelSpinDelta * 0.72;
    if (this.bikeSteerGroup) this.bikeSteerGroup.rotation.y = steerAngle * 1.15;

    if (this.spec.category === 'Motorcycle' || this.spec.category === 'Bicycle') {
      const targetLean = THREE.MathUtils.clamp(-steerAngle * 0.42, -0.24, 0.24);
      this.bikeLeanAngle += (targetLean - this.bikeLeanAngle) * Math.min(1, dt * 10);
      this.bodyGroup.rotation.z = this.bikeLeanAngle;
    } else {
      this.bodyGroup.rotation.z = 0;
    }

    // Helicopter rotor & Airplane propeller spin!
    this.spinRotors(dt);
    if (this.planePropeller) this.planePropeller.rotation.z += dt * (18 + Math.abs(wheelSpinDelta) * 28);

    // 2. Headlights & High Beams
    const hlIntensity = lights.headlights ? (lights.highBeams ? 85 : 42) : 0;
    this.headlightBeamL.intensity = hlIntensity;
    this.headlightBeamR.intensity = hlIntensity;
    this.headlightMat.emissiveIntensity = lights.headlights ? (lights.highBeams ? 3.5 : 2.0) : 0.2;

    // 3. Brake & Taillights
    this.taillightMat.emissiveIntensity = lights.braking ? 3.6 : lights.headlights ? 1.4 : 0.35;

    // 4. Blinkers & Hazards (2Hz flash)
    const blinkOn = Math.floor(timeSec * 2.4) % 2 === 0;
    this.leftBlinkerMat.emissiveIntensity = (lights.leftBlinker || lights.hazards) && blinkOn ? 3.5 : 0;
    this.rightBlinkerMat.emissiveIntensity = (lights.rightBlinker || lights.hazards) && blinkOn ? 3.5 : 0;

    // 5. Police Red/Blue Strobe
    if (this.policeRedMat && this.policeBlueMat) {
      if (lights.siren) {
        const phase = Math.floor(timeSec * 8) % 2 === 0;
        this.policeRedMat.emissiveIntensity = phase ? 4.5 : 0.2;
        this.policeBlueMat.emissiveIntensity = phase ? 0.2 : 4.5;
      } else {
        this.policeRedMat.emissiveIntensity = 0.25;
        this.policeBlueMat.emissiveIntensity = 0.25;
      }
    }

    // 6. Nitro Exhaust Flames (no fiery exhaust on bicycles!)
    const showFlames = lights.boosting && this.spec.category !== 'Bicycle';
    for (const f of this.nitroFlames) {
      f.visible = showFlames;
      if (showFlames) {
        const flicker = 0.8 + Math.random() * 0.55;
        f.scale.set(1, 1, flicker);
      }
    }

    // 7. Smooth Openable Doors Animation
    const targetDoor = lights.doorsOpen ? 1.05 : 0;
    this.doorAngle += (targetDoor - this.doorAngle) * Math.min(1, dt * 8);
    if (this.leftDoorPivot) this.leftDoorPivot.rotation.y = -this.doorAngle;
    if (this.rightDoorPivot) this.rightDoorPivot.rotation.y = this.doorAngle;
  }
}
