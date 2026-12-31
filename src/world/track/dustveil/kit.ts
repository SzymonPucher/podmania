import * as THREE from 'three';
import type { MapBiome } from '../../../types';
import kitUrl from '../../../assets/models/environment/dustveil.glb?url';

import desert from '../../../assets/models/environment/desert.glb?url';
import volcanic from '../../../assets/models/environment/volcanic.glb?url';
import glacier from '../../../assets/models/environment/glacier.glb?url';
import desert_geode from '../../../assets/models/environment/desert_geode.glb?url';
import badlands from '../../../assets/models/environment/badlands.glb?url';
import skyway from '../../../assets/models/environment/skyway.glb?url';
import starlight from '../../../assets/models/environment/starlight.glb?url';

const kits = { desert, volcanic, glacier, desert_geode, badlands, skyway, starlight };
const kinds = ['needle', 'tower', 'fin', 'mesa', 'ridge', 'shale'] as const;
export type Formation = typeof kinds[number];

export interface RockKit {
  models: Map<Formation, THREE.BufferGeometry[]>;
  stone: THREE.MeshStandardMaterial;
  weathered: THREE.MeshStandardMaterial;
  sand: THREE.MeshStandardMaterial;
  dispose(): void;
}

// GLTFLoader can share materials and bitmaps between meshes. The whole kit belongs
// to one track, including any parts that never get close enough to draw.
function release(scene: THREE.Group): void {
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  scene.traverse(obj => {
    if (!(obj instanceof THREE.Mesh)) return;
    obj.geometry.dispose();
    for (const mat of [obj.material].flat()) materials.add(mat);
  });
  for (const mat of materials) {
    for (const value of Object.values(mat)) {
      if (value instanceof THREE.Texture) textures.add(value);
    }
    mat.dispose();
  }
  for (const texture of textures) {
    texture.dispose();
    texture.image?.close?.();
  }
}

function unpack(scene: THREE.Group, anisotropy: number): RockKit {
  const models = new Map<Formation, THREE.BufferGeometry[]>();
  const materials = new Map<string, THREE.MeshStandardMaterial>();
  for (const kind of kinds) {
    const levels = [0, 1, 2].map(level => {
      const obj = scene.getObjectByName(kind + '_lod' + level);
      if (!(obj instanceof THREE.Mesh) || !(obj.material instanceof THREE.MeshStandardMaterial))
        throw new Error('Missing environment mesh: ' + kind);
      const geo: THREE.BufferGeometry = obj.geometry;
      geo.computeBoundingBox();
      const bounds = geo.boundingBox!;
      if (!geo.hasAttribute('uv') || !geo.hasAttribute('normal') ||
          Math.abs(bounds.min.y) > 0.02 || Math.abs(bounds.max.y - 1) > 0.1)
        throw new Error('Invalid environment scale or vertex data');
      const mat = obj.material;
      if (!mat.map || !mat.normalMap) throw new Error('Missing sediment maps');
      for (const tex of [mat.map, mat.normalMap]) {
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.anisotropy = anisotropy;
      }
      materials.set(mat.name, mat);
      return geo;
    });
    models.set(kind, levels);
  }
  const stone = materials.get('sandstone');
  const sand = materials.get('sand');
  const weathered = materials.get('weathered');
  if (!stone || !sand || !weathered) throw new Error('Missing Dustveil material');
  return { models, stone, sand, weathered, dispose: () => release(scene) };
}

export async function loadRockKit(biome?: MapBiome): Promise<RockKit | undefined> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 6500);
  try {
    const [{ GLTFLoader }, { MeshoptDecoder }, data] = await Promise.all([
      import('three/examples/jsm/loaders/GLTFLoader.js'),
      import('three/examples/jsm/libs/meshopt_decoder.module.js'),
      fetch(biome ? kits[biome] : kitUrl, { signal: controller.signal }).then(r => {
        if (!r.ok) throw new Error('Environment GLB HTTP ' + r.status);
        return r.arrayBuffer();
      }),
    ]);
    const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data, '');
    try {
      return unpack(scene, biome && biome !== 'desert' ? 12 : 4);
    } catch (error) {
      release(scene);
      throw error;
    }
  } catch (error) {
    console.warn('Using procedural rock silhouettes', error);
    return undefined;
  } finally {
    window.clearTimeout(timeout);
  }
}
