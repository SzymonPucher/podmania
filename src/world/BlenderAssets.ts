import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { MapBiome } from '../types';
import {
  registerBiomeGroundTextures,
  registerBiomeWallTextures,
  registerFloatingRockTextures,
  registerStoneGateTextures,
  type SurfaceTextures,
} from './BiomeTextures';

export interface BlenderPodracerGeometries {
  engineMetalL: THREE.BufferGeometry;
  engineMetalR: THREE.BufferGeometry;
  engineArmorL: THREE.BufferGeometry;
  engineArmorR: THREE.BufferGeometry;
  engineBellyL: THREE.BufferGeometry;
  engineBellyR: THREE.BufferGeometry;
  engineNozzle: THREE.BufferGeometry;
  engineTailSpike: THREE.BufferGeometry;
  engineFlap: THREE.BufferGeometry;
  cockpitHullSatin: THREE.BufferGeometry;
  cockpitHullMetal: THREE.BufferGeometry;
  cockpitCanopy: THREE.BufferGeometry;
  cockpitCheekL: THREE.BufferGeometry;
  cockpitCheekR: THREE.BufferGeometry;
  cockpitArmL: THREE.BufferGeometry;
  cockpitArmR: THREE.BufferGeometry;
}

const gltfLoader = new GLTFLoader();
const textureLoader = new THREE.TextureLoader();

const worldPropCache = new Map<string, THREE.BufferGeometry>();
const landmarkCache = new Map<string, THREE.BufferGeometry>();
const canyonDressingCache = new Map<string, THREE.BufferGeometry>();
const trackSetpieceCache = new Map<string, THREE.BufferGeometry>();
let podracerGeos: BlenderPodracerGeometries | null = null;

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

function loadBakedSurfaceSet(name: string): Promise<SurfaceTextures | null> {
  let pending = textureSetPromises.get(name);
  if (!pending) {
    pending = (async () => {
      try {
        const [map, roughnessMap, normalMap] = await Promise.all([
          loadTextureAsync(`assets/textures/${name}_albedo.webp`, true, 4),
          loadTextureAsync(`assets/textures/${name}_rough.webp`, false, 1),
          loadTextureAsync(`assets/textures/${name}_normal.webp`, false, 4),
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
 * Preloads all shared Blender GLB model packs (world props, biome landmarks, hero podracer)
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
        podMap,
        stoneGateTex,
        floatingRockTex,
      ] = await Promise.all([
        loadGlbGeometryMap('assets/models/world_props.glb'),
        loadGlbGeometryMap('assets/models/biome_landmarks.glb'),
        loadGlbGeometryMap('assets/models/canyon_dressing.glb'),
        loadGlbGeometryMap('assets/models/track_setpieces.glb'),
        loadGlbGeometryMap('assets/models/podracer_parts.glb'),
        loadBakedSurfaceSet('stone_gate'),
        loadBakedSurfaceSet('floating_rock'),
      ]);

      for (const [k, g] of propsMap) worldPropCache.set(k, g);
      for (const [k, g] of landmarksMap) landmarkCache.set(k, g);
      for (const [k, g] of canyonMap) canyonDressingCache.set(k, g);
      for (const [k, g] of setpiecesMap) trackSetpieceCache.set(k, g);

      if (stoneGateTex) registerStoneGateTextures(stoneGateTex);
      if (floatingRockTex) registerFloatingRockTextures(floatingRockTex);

      const get = (k: string) => podMap.get(k);
      const emL = get('engine_metal_l');
      const emR = get('engine_metal_r');
      const eaL = get('engine_armor_l');
      const eaR = get('engine_armor_r');
      const ebL = get('engine_belly_l');
      const ebR = get('engine_belly_r');
      const enz = get('engine_nozzle');
      const ets = get('engine_tail_spike');
      const efl = get('engine_flap');
      const chs = get('cockpit_hull_satin');
      const chm = get('cockpit_hull_metal');
      const ccn = get('cockpit_canopy');
      const cckL = get('cockpit_cheek_l');
      const cckR = get('cockpit_cheek_r');
      const carL = get('cockpit_arm_l');
      const carR = get('cockpit_arm_r');

      if (
        emL && emR && eaL && eaR && ebL && ebR && enz && ets && efl &&
        chs && chm && ccn && cckL && cckR && carL && carR
      ) {
        podracerGeos = {
          engineMetalL: emL,
          engineMetalR: emR,
          engineArmorL: eaL,
          engineArmorR: eaR,
          engineBellyL: ebL,
          engineBellyR: ebR,
          engineNozzle: enz,
          engineTailSpike: ets,
          engineFlap: efl,
          cockpitHullSatin: chs,
          cockpitHullMetal: chm,
          cockpitCanopy: ccn,
          cockpitCheekL: cckL,
          cockpitCheekR: cckR,
          cockpitArmL: carL,
          cockpitArmR: carR,
        };
      }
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
    loadBakedSurfaceSet(biome),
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

/** Returns cached Blender hero podracer geometries once preloaded. */
export function getBlenderPodracerGeometries(): BlenderPodracerGeometries | null {
  return podracerGeos;
}
