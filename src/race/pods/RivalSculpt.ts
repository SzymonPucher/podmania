import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { PodModificationId } from '../../types';
import type { RivalModelId } from '../RivalRoster';
import type { Geo, NozzleSpec, PodStance } from './podPrimitives';

/**
 * Blender-built rival pods. Files come from scripts/blender/build_rival_pods.py; node names
 * (engine, engine_left, cockpit, mod_*, *_lod1, *_lod2), material names (hull, glow) and the "spec" property
 * are the contract between the two. All side parts are modelled for the right side and mirrored.
 *
 * This module has no bundler-specific imports, so the headless race simulation can include it.
 */
export interface SculptBody {
  /** All levels of detail in one buffer; pick one with setDrawRange. */
  hull: Geo;
  /** Index ranges from the full surface to the simplest one. */
  levels: [start: number, count: number][];
  glow: Geo | null;
}

interface SculptPart {
  hull: Geo | null;
  glow: Geo | null;
}

interface SpecFile extends Omit<PodStance, 'nozzles' | 'leftNozzles' | 'nozzleR' | 'nozzleZ'> {
  nozzles: number[][];
  leftNozzles?: number[][];
}

const PART_NAMES = [
  'engine',
  'engine_left',
  'cockpit',
  'mod_nitro',
  'mod_cooled',
  'mod_flying',
  'engine_lod1',
  'engine_left_lod1',
  'cockpit_lod1',
  'engine_lod2',
  'engine_left_lod2',
  'cockpit_lod2',
] as const;
type PartName = (typeof PART_NAMES)[number];

const REQUIRED: readonly PartName[] = ['engine', 'cockpit'];

/** Plain float copy of a (possibly quantized) mesh, moved into the pod's own space. */
function toPlainGeometry(mesh: THREE.Mesh): Geo {
  const src = mesh.geometry;
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv'] as const) {
    const a = src.getAttribute(name);
    const data = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) {
      for (let c = 0; c < a.itemSize; c++) data[i * a.itemSize + c] = a.getComponent(i, c);
    }
    out.setAttribute(name, new THREE.BufferAttribute(data, a.itemSize));
  }
  const count = src.index ? src.index.count : src.getAttribute('position').count;
  const index = new Uint32Array(count);
  for (let i = 0; i < count; i++) index[i] = src.index ? src.index.getX(i) : i;
  out.setIndex(new THREE.BufferAttribute(index, 1));
  out.applyMatrix4(mesh.matrixWorld);
  return out;
}

function mergeAll(geos: Geo[]): Geo {
  const merged = mergeGeometries(geos, false);
  if (!merged) throw new Error('Rival pod parts could not be merged');
  return merged;
}

const indexCount = (geos: Geo[]): number => geos.reduce((sum, g) => sum + (g.index?.count ?? 0), 0);

/**
 * The heat mask is only the red channel of the roughness/metalness texture; the stock shader would
 * also tint the glow with the other two.
 */
function readHeatFromRed(shader: { fragmentShader: string }): void {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <emissivemap_fragment>',
    'totalEmissiveRadiance *= texture2D( emissiveMap, vEmissiveMapUv ).r;'
  );
}

export class RivalSculpt {
  public readonly stance: PodStance;
  private readonly material: THREE.MeshStandardMaterial;
  private readonly parts = new Map<PartName, SculptPart>();
  private readonly bodies = new Map<string, SculptBody>();

  constructor(scene: THREE.Object3D) {
    scene.updateMatrixWorld(true);
    let material: THREE.MeshStandardMaterial | null = null;
    for (const name of PART_NAMES) {
      const node = scene.getObjectByName(name);
      if (!node) continue;
      const part: SculptPart = { hull: null, glow: null };
      node.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
        const mat = obj.material as THREE.MeshStandardMaterial;
        if (mat.name === 'glow') {
          part.glow = toPlainGeometry(obj);
        } else {
          part.hull = toPlainGeometry(obj);
          material ??= mat;
        }
      });
      this.parts.set(name, part);
    }
    for (const name of REQUIRED) {
      if (!this.parts.get(name)?.hull) throw new Error(`Rival pod model is missing part "${name}"`);
    }
    if (!material) throw new Error('Rival pod model has no hull material');
    this.material = material;
    if (this.material.map) this.material.map.anisotropy = 2;
    this.material.emissiveMap = this.material.roughnessMap;

    const raw = scene.getObjectByName('cockpit')?.userData.spec as string | undefined;
    if (!raw) throw new Error('Rival pod model has no spec');
    const spec = JSON.parse(raw) as SpecFile;
    const toNozzle = ([x, y, z, r]: number[]): NozzleSpec => ({ x, y, z, r });
    const nozzles = spec.nozzles.map(toNozzle);
    this.stance = {
      ...spec,
      nozzles,
      leftNozzles: spec.leftNozzles?.map(toNozzle),
      nozzleR: nozzles[0].r,
      nozzleZ: nozzles[0].z,
    };
  }

  /** A pod's own hull material (its engine heat differs from other pods'); textures stay shared. */
  public createMaterial(): THREE.MeshStandardMaterial {
    const mat = this.material.clone();
    mat.onBeforeCompile = readHeatFromRed;
    return mat;
  }

  public get textures(): THREE.Texture[] {
    const { map, roughnessMap, normalMap } = this.material;
    return [map, roughnessMap, normalMap].filter((t): t is THREE.Texture => t !== null);
  }

  public get hasLeftEngine(): boolean {
    return this.parts.has('engine_left');
  }

  /** Engine with the modification kit welded on, so a kit costs no extra draw call. */
  public engine(side: 'right' | 'left', mod: PodModificationId): SculptBody {
    const name = side === 'left' && this.hasLeftEngine ? 'engine_left' : 'engine';
    return this.body(name, this.parts.get(`mod_${mod}` as PartName));
  }

  public cockpit(): SculptBody {
    return this.body('cockpit');
  }

  private body(name: 'engine' | 'engine_left' | 'cockpit', kit?: SculptPart): SculptBody {
    const key = `${name}|${kit ? [...this.parts.values()].indexOf(kit) : ''}`;
    const cached = this.bodies.get(key);
    if (cached) return cached;
    const part = this.parts.get(name)!;
    const kitHull = kit?.hull ? [kit.hull] : [];
    const glow = [part.glow, kit?.glow ?? null].filter((g): g is Geo => g !== null);
    const pieces: Geo[] = [];
    const levels: SculptBody['levels'] = [];
    for (const suffix of ['', '_lod1', '_lod2']) {
      const surface = this.parts.get(`${name}${suffix}` as PartName)?.hull;
      if (!surface) continue;
      const level = [surface, ...kitHull];
      levels.push([indexCount(pieces), indexCount(level)]);
      pieces.push(...level);
    }
    const body: SculptBody = { hull: mergeAll(pieces), levels, glow: glow.length > 0 ? mergeAll(glow) : null };
    this.bodies.set(key, body);
    return body;
  }

  /** Frees video memory after a race. Everything uploads again by itself when the pod is next drawn. */
  public releaseGpu(): void {
    for (const b of this.bodies.values()) {
      b.hull.dispose();
      b.glow?.dispose();
    }
    for (const t of this.textures) t.dispose();
  }
}

const loaded = new Map<RivalModelId, RivalSculpt>();

export function registerRivalSculpt(model: RivalModelId, sculpt: RivalSculpt): void {
  loaded.set(model, sculpt);
}

export function getRivalSculpt(model: RivalModelId): RivalSculpt | undefined {
  return loaded.get(model);
}
