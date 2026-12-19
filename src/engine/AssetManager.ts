import { fitRoadWheels } from '../entities/RoadWheel';
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';

export class AssetManager {
  private gltfLoader: GLTFLoader;
  private rgbeLoader: RGBELoader;
  private textureLoader: THREE.TextureLoader;
  private gltfCache = new Map<string, Promise<GLTF | null>>();
  private textureCache = new Map<string, THREE.Texture>();
  private hdrCache = new Map<string, Promise<THREE.Texture | null>>();

  constructor() {
    this.gltfLoader = new GLTFLoader();
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('assets/draco/');
    this.gltfLoader.setDRACOLoader(dracoLoader);

    this.rgbeLoader = new RGBELoader();
    this.textureLoader = new THREE.TextureLoader();
  }

  loadGLTF(url: string): Promise<GLTF | null> {
    if (this.gltfCache.has(url)) {
      return this.gltfCache.get(url)!;
    }
    const p = new Promise<GLTF | null>((resolve) => {
      this.gltfLoader.load(
        url,
        (gltf) => resolve(gltf),
        undefined,
        (err) => {
          console.warn(`[AssetManager] Could not load GLB ${url}:`, err);
          resolve(null);
        },
      );
    });
    this.gltfCache.set(url, p);
    return p;
  }

  async loadClonedScene(url: string, { detailedWheels = true } = {}): Promise<THREE.Group | null> {
    const gltf = await this.loadGLTF(url);
    if (!gltf) return null;
    const clone = gltf.scene.clone(true);
    // Deep-clone materials so each vehicle/instance can customize colors independently
    clone.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((m) => m.clone());
        } else if (mesh.material) {
          mesh.material = mesh.material.clone();
        }
      }
    });
    if (detailedWheels && url.includes('kenney-cars/')) fitRoadWheels(clone);
    return clone;
  }

  loadTexture(url: string, repeatX = 1, repeatY = 1, isSRGB = true): THREE.Texture {
    const cacheKey = `${url}:${repeatX}:${repeatY}:${isSRGB}`;
    if (this.textureCache.has(cacheKey)) {
      return this.textureCache.get(cacheKey)!;
    }
    const tex = this.textureLoader.load(url);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 8;
    if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
    this.textureCache.set(cacheKey, tex);
    return tex;
  }

  loadHDRI(url: string, renderer: THREE.WebGLRenderer): Promise<THREE.Texture | null> {
    if (this.hdrCache.has(url)) return this.hdrCache.get(url)!;
    const p = new Promise<THREE.Texture | null>((resolve) => {
      this.rgbeLoader.load(
        url,
        (dataTex) => {
          const pmrem = new THREE.PMREMGenerator(renderer);
          pmrem.compileEquirectangularShader();
          const envRT = pmrem.fromEquirectangular(dataTex);
          dataTex.dispose();
          pmrem.dispose();
          resolve(envRT.texture);
        },
        undefined,
        (err) => {
          console.warn(`[AssetManager] Could not load HDRI ${url}:`, err);
          resolve(null);
        },
      );
    });
    this.hdrCache.set(url, p);
    return p;
  }
}
