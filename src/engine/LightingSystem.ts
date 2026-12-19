import * as THREE from 'three';
import type { TimeOfDayMode } from '../data/types';
import type { AssetManager } from './AssetManager';

export class LightingSystem {
  public sunLight: THREE.DirectionalLight;
  public hemiLight: THREE.HemisphereLight;
  public skyDome: THREE.Mesh;
  public fog: THREE.FogExp2;
  public isNight = false;
  public timeHours = 12.0;

  private scene: THREE.Scene;
  private dayEnv: THREE.Texture | null = null;
  private sunsetEnv: THREE.Texture | null = null;
  private skyMat: THREE.ShaderMaterial;

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    this.fog = new THREE.FogExp2(0x9bd0f5, 0.00058);
    scene.fog = this.fog;

    // Hemisphere ambient sky/ground bounce
    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x475569, 0.9);
    scene.add(this.hemiLight);

    // Primary California sunlight with crisp follow shadow frustum
    this.sunLight = new THREE.DirectionalLight(0xfffbeb, 2.4);
    this.sunLight.position.set(120, 180, 90);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 520;
    const d = 140;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0006;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    // Smooth atmospheric gradient sky dome
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x1d68c4) },
        horizonColor: { value: new THREE.Color(0xbce3ff) },
        bottomColor: { value: new THREE.Color(0x64748b) },
        sunDir: { value: new THREE.Vector3(0.4, 0.7, 0.3).normalize() },
        sunColor: { value: new THREE.Color(0xfff7d6) },
      },
      vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldPosition = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 horizonColor;
        uniform vec3 bottomColor;
        uniform vec3 sunDir;
        uniform vec3 sunColor;
        varying vec3 vWorldPosition;
        void main() {
          float h = vWorldPosition.y;
          vec3 col = h >= 0.0
            ? mix(horizonColor, topColor, pow(clamp(h, 0.0, 1.0), 0.55))
            : mix(horizonColor, bottomColor, clamp(-h * 4.0, 0.0, 1.0));
          float sunAmt = max(dot(normalize(vWorldPosition), normalize(sunDir)), 0.0);
          col += sunColor * pow(sunAmt, 64.0) * 0.9;
          col += sunColor * pow(sunAmt, 8.0) * 0.16;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(2400, 32, 20), this.skyMat);
    this.skyDome.renderOrder = 1000; // Shade only sky pixels left uncovered by opaque geometry.
    scene.add(this.skyDome);
  }

  async initHDRIs(assets: AssetManager, renderer: THREE.WebGLRenderer) {
    const [day, sunset] = await Promise.all([
      assets.loadHDRI('assets/hdri/kloofendal_48d_partly_cloudy_puresky_1k.hdr', renderer),
      assets.loadHDRI('assets/hdri/kloppenheim_02_puresky_1k.hdr', renderer),
    ]);
    this.dayEnv = day;
    this.sunsetEnv = sunset;
    if (day) {
      this.scene.environment = day;
    }
  }

  setShadowQuality(quality: 'low' | 'medium' | 'high') {
    const size = quality === 'high' ? 2048 : quality === 'medium' ? 1024 : 512;
    this.sunLight.castShadow = quality !== 'low';
    if (this.sunLight.shadow.mapSize.x !== size) {
      this.sunLight.shadow.mapSize.set(size, size);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }
  }

  update(dt: number, mode: TimeOfDayMode, focusPos: THREE.Vector3) {
    if (mode === 'auto') {
      // Full 24h cycle every ~6 minutes
      this.timeHours = (this.timeHours + dt * 0.066) % 24;
    } else if (mode === 'morning') {
      this.timeHours = 8.2;
    } else if (mode === 'noon') {
      this.timeHours = 12.5;
    } else if (mode === 'sunset') {
      this.timeHours = 18.4;
    } else if (mode === 'night') {
      this.timeHours = 22.5;
    }

    const angle = ((this.timeHours - 6) / 24) * Math.PI * 2;
    const sunY = Math.sin(angle);
    const sunX = Math.cos(angle);
    const sunZ = 0.38;

    this.isNight = sunY < 0.06;

    const sunDir = new THREE.Vector3(sunX, Math.max(0.14, Math.abs(sunY)), sunZ).normalize();
    this.skyMat.uniforms.sunDir.value.copy(sunDir);

    // Move shadow frustum smoothly with player/car
    this.sunLight.position.copy(focusPos).addScaledVector(sunDir, 220);
    this.sunLight.target.position.copy(focusPos);
    this.skyDome.position.copy(focusPos);

    if (sunY > 0.25) {
      // Bright sunny California midday
      this.skyMat.uniforms.topColor.value.setHex(0x1b66c9);
      this.skyMat.uniforms.horizonColor.value.setHex(0xbde4ff);
      this.skyMat.uniforms.sunColor.value.setHex(0xfff9e6);
      this.sunLight.color.setHex(0xfffcf0);
      this.sunLight.intensity = 2.45;
      this.hemiLight.color.setHex(0xdbeafe);
      this.hemiLight.groundColor.setHex(0x64748b);
      this.hemiLight.intensity = 0.95;
      this.fog.color.setHex(0xaad6f5);
      this.fog.density = 0.00052;
      if (this.dayEnv && this.scene.environment !== this.dayEnv) {
        this.scene.environment = this.dayEnv;
      }
      this.scene.environmentIntensity = 0.95;
    } else if (sunY >= -0.05) {
      // Golden Wayfort Sunset / Dawn
      this.skyMat.uniforms.topColor.value.setHex(0x312e81);
      this.skyMat.uniforms.horizonColor.value.setHex(0xfb923c);
      this.skyMat.uniforms.sunColor.value.setHex(0xfef08a);
      this.sunLight.color.setHex(0xfdba74);
      this.sunLight.intensity = 1.85;
      this.hemiLight.color.setHex(0xfed7aa);
      this.hemiLight.groundColor.setHex(0x334155);
      this.hemiLight.intensity = 0.72;
      this.fog.color.setHex(0xd97757);
      this.fog.density = 0.00068;
      if (this.sunsetEnv && this.scene.environment !== this.sunsetEnv) {
        this.scene.environment = this.sunsetEnv;
      }
      this.scene.environmentIntensity = 0.75;
    } else {
      // Clear Moonlit California Night (Streetlights & Underglow pop!)
      this.skyMat.uniforms.topColor.value.setHex(0x020617);
      this.skyMat.uniforms.horizonColor.value.setHex(0x0f172a);
      this.skyMat.uniforms.sunColor.value.setHex(0x93c5fd);
      this.sunLight.color.setHex(0x93c5fd);
      this.sunLight.intensity = 0.65;
      this.hemiLight.color.setHex(0x334155);
      this.hemiLight.groundColor.setHex(0x0f172a);
      this.hemiLight.intensity = 0.48;
      this.fog.color.setHex(0x091122);
      this.fog.density = 0.00078;
      this.scene.environmentIntensity = 0.35;
    }
  }
}
