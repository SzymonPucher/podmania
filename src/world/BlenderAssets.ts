import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { MapBiome } from '../types';
import {
  registerBiomeGroundTextures,
  registerBiomeWallTextures,
  registerFloatingRockTextures,
  registerStoneGateTextures,
  registerTerrainDetailTexture,
  type SurfaceTextures,
} from './BiomeTextures';

const gltfLoader = new GLTFLoader();
const textureLoader = new THREE.TextureLoader();

const worldPropCache = new Map<string, THREE.BufferGeometry>();
const landmarkCache = new Map<string, THREE.BufferGeometry>();
const canyonDressingCache = new Map<string, THREE.BufferGeometry>();
const trackSetpieceCache = new Map<string, THREE.BufferGeometry>();

let coreLoadPromise: Promise<void> | null = null;
const textureSetPromises = new Map<string, Promise<SurfaceTextures | null>>();

function assetUrl(relPath: string): string {
  const base = import.meta.env.BASE_URL || './';
  return `${base.endsWith('/') ? base : `${base}/`}${relPath}`;
}

async function loadGlbGeometryMap(relPath: string): Promise<Map<string, THREE.BufferGeometry>> {
  const out = new Map<string, THREE.BufferGeometry>();
  try {
    const gltf = await gltfLoader.loadAsync(assetUrl(relPath));
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      const key = mesh.name || mesh.parent?.name || '';
      if (!key || !mesh.geometry) return;
      const geo = mesh.geometry;
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
      out.set(key, geo);
    });
  } catch (err) {
    console.warn(`[BlenderAssets] Failed to load ${relPath}, using procedural fallback:`, err);
  }
  return out;
}

function loadTextureAsync(relPath: string, isSRGB: boolean, anisotropy: number): Promise<THREE.Texture> {
  return new Promise((resolve, reject) => {
    textureLoader.load(
      assetUrl(relPath),
      (tex) => {
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.anisotropy = anisotropy;
        if (isSRGB) {
          tex.colorSpace = THREE.SRGBColorSpace;
        }
        tex.needsUpdate = true;
        resolve(tex);
      },
      undefined,
      (err) => reject(err)
    );
  });
}

function loadBakedSurfaceSet(name: string, anisotropy = 4): Promise<SurfaceTextures | null> {
  let pending = textureSetPromises.get(name);
  if (!pending) {
    pending = (async () => {
      try {
        const [map, roughnessMap, normalMap] = await Promise.all([
          loadTextureAsync(`assets/textures/${name}_albedo.webp`, true, anisotropy),
          loadTextureAsync(`assets/textures/${name}_rough.webp`, false, 1),
          loadTextureAsync(`assets/textures/${name}_normal.webp`, false, anisotropy),
        ]);
        return { map, roughnessMap, normalMap };
      } catch (err) {
        console.warn(`[BlenderAssets] Failed to load baked textures for "${name}":`, err);
        return null;
      }
    })();
    textureSetPromises.set(name, pending);
  }
  return pending;
}

/**
 * Preloads all shared Blender GLB model packs (world props, biome landmarks, canyon dressing, set pieces)
 * and shared stone/bedrock PBR texture sets once per session.
 */
export function preloadCoreBlenderAssets(): Promise<void> {
  if (!coreLoadPromise) {
    coreLoadPromise = (async () => {
      const [
        propsMap,
        landmarksMap,
        canyonMap,
        setpiecesMap,
        stoneGateTex,
        floatingRockTex,
        detailTex,
      ] = await Promise.all([
        loadGlbGeometryMap('assets/models/world_props.glb'),
        loadGlbGeometryMap('assets/models/biome_landmarks.glb'),
        loadGlbGeometryMap('assets/models/canyon_dressing.glb'),
        loadGlbGeometryMap('assets/models/track_setpieces.glb'),
        loadBakedSurfaceSet('stone_gate'),
        loadBakedSurfaceSet('floating_rock'),
        loadTextureAsync('assets/textures/terrain_detail.webp', false, 4).catch((err) => {
          console.warn('[BlenderAssets] Close-range terrain detail unavailable:', err);
          return null;
        }),
      ]);

      for (const [k, g] of propsMap) worldPropCache.set(k, g);
      for (const [k, g] of landmarksMap) landmarkCache.set(k, g);
      for (const [k, g] of canyonMap) canyonDressingCache.set(k, g);
      for (const [k, g] of setpiecesMap) trackSetpieceCache.set(k, g);

      if (stoneGateTex) registerStoneGateTextures(stoneGateTex);
      if (floatingRockTex) registerFloatingRockTextures(floatingRockTex);
      if (detailTex) registerTerrainDetailTexture(detailTex);
    })();
  }
  return coreLoadPromise;
}

/**
 * Preloads the Blender-baked seamless PBR texture set for a specific biome
 * and registers it in BiomeTextures before TrackBuilder runs.
 */
export async function preloadBiomeBlenderTextures(biome: MapBiome): Promise<void> {
  const [floorTex, wallTex] = await Promise.all([
    // The road is seen at grazing angles, so it needs stronger anisotropic filtering to stay sharp
    loadBakedSurfaceSet(biome, 8),
    loadBakedSurfaceSet(`${biome}_wall`),
  ]);
  if (floorTex) {
    registerBiomeGroundTextures(biome, floorTex);
  }
  if (wallTex) {
    registerBiomeWallTextures(biome, wallTex);
  }
}

/** Returns cached immutable Blender world prop geometry (do NOT dispose in map cleanup). */
export function getBlenderWorldProp(name: string): THREE.BufferGeometry | null {
  return worldPropCache.get(name) ?? null;
}

/** Returns cached immutable Blender biome landmark geometry (do NOT dispose in map cleanup). */
export function getBlenderLandmark(name: string): THREE.BufferGeometry | null {
  return landmarkCache.get(name) ?? null;
}

/** Returns cached immutable Blender canyon dressing geometry (cliff buttresses & road trims). */
export function getBlenderCanyonDressing(name: string): THREE.BufferGeometry | null {
  return canyonDressingCache.get(name) ?? null;
}

/** Returns cached immutable Blender track feature set-piece geometry (caves, bridge piers, forks, pylons). */
export function getBlenderTrackSetpiece(name: string): THREE.BufferGeometry | null {
  return trackSetpieceCache.get(name) ?? null;
}
