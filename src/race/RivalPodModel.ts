import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { PodModificationId, PodTelemetry } from '../types';
import { jetStrength, WASH_INNER_M, washHalfWidth } from './ExhaustWash';
import type { RivalModelId } from './RivalRoster';
import { buildRivalPodParts } from './pods/index';
import { getRivalSculpt, type RivalSculpt, type SculptBody } from './pods/RivalSculpt';
import {
  box,
  cyl,
  strut,
  type BinderStyle,
  type Geo,
  type MaterialPreset,
  type ModelParts,
  type NozzleSpec,
  type PartSet,
} from './pods/podPrimitives';

/**
 * Opponent pods. The bodywork is a Blender-built sculpt (one textured mesh per engine and cockpit,
 * with simpler versions for distance and shadows) when its file is loaded, and otherwise a set of
 * primitives merged into one mesh per material. Neither uses dynamic lights, so a full field of seven
 * rivals stays cheap. Supports custom engine/cockpit stances, asymmetric engines,
 * multi-nozzle merged plumes, styled energy binders, custom cable/mod anchors, and material
 * presets, while sharing static cable/jet buffers & textures across all instances.
 */

const DEFAULT_ENGINE_X = 1.35;
const DEFAULT_ENGINE_Y = 0;
const DEFAULT_ENGINE_Z = 0;
const DEFAULT_COCKPIT_Y = 0.85;
const DEFAULT_COCKPIT_Z = 5.325;
const DEFAULT_COCKPIT_SCALE = 0.72;
const DEFAULT_BINDER_Y = 0.05;
const DEFAULT_BINDER_Z = -2.3;
const DEFAULT_MOD_ANCHOR: readonly [number, number, number] = [0, 0, 0];
/** Up to here a sculpted pod shows its full surface, then a simpler one, then the simplest. */
const NEAR_DETAIL_M = 24;
const MID_DETAIL_M = 75;

let sharedCableGeo: Geo | null = null;
let sharedJetGeo: Geo | null = null;
let sharedJetTex: THREE.DataTexture | null = null;

function addModHardware(
  p: PartSet,
  mod: PodModificationId,
  anchor: readonly [number, number, number],
  mirrorX = false
): void {
  const sx = mirrorX ? -1 : 1;
  const [ax, ay, az] = anchor;
  if (mod === 'nitro') {
    p.accent.push(
      cyl(0.13, 0.13, 1.1, 8, sx * (0.32 + ax), 0.42 + ay, -1.6 + az),
      cyl(0.13, 0.13, 1.1, 8, sx * (-0.05 + ax), 0.5 + ay, -1.6 + az)
    );
    p.glow.push(cyl(0.08, 0.08, 0.06, 6, sx * (0.32 + ax), 0.42 + ay, -2.18 + az));
  } else if (mod === 'cooled') {
    for (let k = 0; k < 4; k++) {
      p.metal.push(box(0.32, 0.04, 0.16, sx * (0.62 + ax), -0.15 + k * 0.1 + ay, -1.3 + az));
    }
    p.glow.push(box(0.03, 0.34, 0.9, sx * (0.78 + ax), ay, -1.3 + az));
  } else if (mod === 'flying') {
    p.accent.push(box(0.9, 0.05, 0.7, sx * (0.8 + ax), 0.12 + ay, -0.6 + az, 0, -0.5 * sx, -0.25 * sx));
  }
}

/** Streaks of hot gas running along the jet (shared singleton across all rivals, tiles along V). */
function makeJetTexture(): THREE.DataTexture {
  const w = 32;
  const h = 64;
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = (x / w) * Math.PI * 2;
      const v = (y / h) * Math.PI * 2;
      const n =
        0.5 +
        0.22 * Math.sin(u * 5 + Math.sin(v) * 1.4) +
        0.18 * Math.sin(u * 9 - Math.sin(v * 2 + 1.3) * 1.1) +
        0.2 * Math.sin(v * 3 + Math.sin(u * 2) * 2.2);
      const c = Math.round(255 * Math.max(0, Math.min(1, n * n * 1.5)));
      const i = (y * w + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = c;
      data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, w, h);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/** The hot zone behind a pod: as long and about as wide as its exhaust wash, fading out at both ends. */
function makeJetGeometry(): Geo {
  const from = 1.2;
  const len = WASH_INNER_M - from;
  const g = new THREE.CylinderGeometry(washHalfWidth(WASH_INNER_M) * 0.82, washHalfWidth(0) * 0.5, len, 18, 8, true);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, from + len / 2);
  const pos = g.getAttribute('position');
  const fade = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    const f = THREE.MathUtils.smoothstep(z, from, 5) * (1 - THREE.MathUtils.smoothstep(z, 8, WASH_INNER_M));
    fade[i * 3] = fade[i * 3 + 1] = fade[i * 3 + 2] = f;
  }
  g.setAttribute('color', new THREE.BufferAttribute(fade, 3));
  return g;
}

function getSharedCableGeo(): Geo {
  if (!sharedCableGeo) {
    sharedCableGeo = new THREE.CylinderGeometry(0.045, 0.045, 1, 6, 1, true);
  }
  return sharedCableGeo;
}

function getSharedJetGeo(): Geo {
  if (!sharedJetGeo) {
    sharedJetGeo = makeJetGeometry();
  }
  return sharedJetGeo;
}

function getSharedJetTex(): THREE.DataTexture {
  if (!sharedJetTex) {
    sharedJetTex = makeJetTexture();
  }
  return sharedJetTex;
}

function merge(geos: Geo[]): Geo | null {
  if (geos.length === 0) return null;
  // Lathe/box/cylinder mixes: make every geometry non-indexed with matching position/normal/uv attributes.
  const prepared = geos.map((g) => {
    const ng = g.index ? g.toNonIndexed() : g;
    if (!ng.getAttribute('normal')) ng.computeVertexNormals();
    if (!ng.getAttribute('uv')) {
      ng.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(ng.getAttribute('position').count * 2), 2));
    }
    for (const name of Object.keys(ng.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv') ng.deleteAttribute(name);
    }
    if (ng !== g) g.dispose();
    return ng;
  });
  const merged = mergeGeometries(prepared, false);
  for (const g of prepared) g.dispose();
  return merged;
}

/** Builds 1 single merged BufferGeometry for all nozzles on an engine (0 extra draw calls). */
function buildPlumeGeometry(nozzles: NozzleSpec[]): { geo: Geo; pos: [number, number, number] } {
  if (nozzles.length === 1) {
    const n = nozzles[0];
    const g = new THREE.ConeGeometry(n.r * 0.92, 1, 12, 1, true);
    g.rotateX(Math.PI / 2);
    g.translate(0, 0, 0.5);
    return { geo: g, pos: [n.x, n.y, n.z + 0.1] };
  }
  const baseZ = nozzles[0].z;
  const cones = nozzles.map((n) => {
    const g = new THREE.ConeGeometry(n.r * 0.92, 1, 10, 1, true);
    g.rotateX(Math.PI / 2);
    g.translate(n.x, n.y, n.z - baseZ + 0.5);
    return g;
  });
  const merged = merge(cones);
  if (merged) return { geo: merged, pos: [0, 0, baseZ + 0.1] };
  const fallback = new THREE.ConeGeometry(0.3, 1, 10, 1, true);
  fallback.rotateX(Math.PI / 2);
  fallback.translate(0, 0, 0.5);
  return { geo: fallback, pos: [0, 0, baseZ + 0.1] };
}

/** Builds 1 single merged BufferGeometry spanning 2 * engineX for the glowing energy binder. */
function buildBinderGeometry(style: BinderStyle, engineX: number): Geo {
  const span = engineX * 2;
  const half = engineX;
  const geos: Geo[] = [];

  switch (style) {
    case 'chevron': {
      geos.push(
        strut(-half, 0, 0, 0, 0, -0.42, 0.036, 6),
        strut(0, 0, -0.42, half, 0, 0, 0.036, 6),
        box(0.14, 0.07, 0.14, 0, 0, -0.42, 0, Math.PI / 4, 0)
      );
      break;
    }
    case 'twin': {
      geos.push(
        box(span, 0.042, 0.042, 0, 0.045, -0.12),
        box(span, 0.042, 0.042, 0, -0.045, 0.12),
        strut(-half * 0.45, 0.045, -0.12, -half * 0.45, -0.045, 0.12, 0.025, 5),
        strut(half * 0.45, 0.045, -0.12, half * 0.45, -0.045, 0.12, 0.025, 5)
      );
      break;
    }
    case 'yoke': {
      geos.push(
        box(span, 0.065, 0.065, 0, 0.11, 0),
        box(span, 0.065, 0.065, 0, -0.11, 0),
        box(0.06, 0.24, 0.06, -half * 0.55, 0, 0),
        box(0.08, 0.28, 0.08, 0, 0, 0),
        box(0.06, 0.24, 0.06, half * 0.55, 0, 0)
      );
      break;
    }
    case 'arch': {
      const h = 0.34;
      geos.push(
        strut(-half, 0, 0, -half * 0.5, h * 0.75, 0, 0.036, 6),
        strut(-half * 0.5, h * 0.75, 0, 0, h, 0, 0.036, 6),
        strut(0, h, 0, half * 0.5, h * 0.75, 0, 0.036, 6),
        strut(half * 0.5, h * 0.75, 0, half, 0, 0, 0.036, 6)
      );
      break;
    }
    case 'crown': {
      geos.push(
        box(span, 0.036, 0.036, 0, -0.05, 0),
        strut(-half, -0.05, 0, -half * 0.55, 0.16, -0.06, 0.028, 5),
        strut(-half * 0.55, 0.16, -0.06, -half * 0.25, 0.04, 0, 0.028, 5),
        strut(-half * 0.25, 0.04, 0, 0, 0.28, -0.1, 0.03, 5),
        strut(0, 0.28, -0.1, half * 0.25, 0.04, 0, 0.03, 5),
        strut(half * 0.25, 0.04, 0, half * 0.55, 0.16, -0.06, 0.028, 5),
        strut(half * 0.55, 0.16, -0.06, half, -0.05, 0, 0.028, 5)
      );
      break;
    }
    case 'jagged': {
      geos.push(
        strut(-half, 0.02, 0.04, -half * 0.52, 0.16, -0.14, 0.032, 5),
        strut(-half * 0.52, 0.16, -0.14, -half * 0.12, -0.12, 0.1, 0.032, 5),
        strut(-half * 0.12, -0.12, 0.1, half * 0.26, 0.18, -0.08, 0.032, 5),
        strut(half * 0.26, 0.18, -0.08, half * 0.62, -0.09, 0.12, 0.032, 5),
        strut(half * 0.62, -0.09, 0.12, half, -0.02, -0.02, 0.032, 5)
      );
      break;
    }
    case 'bar':
    default: {
      geos.push(
        box(span, 0.055, 0.055, 0, 0, 0),
        box(0.14, 0.11, 0.11, -half + 0.1, 0, 0),
        box(0.14, 0.11, 0.11, half - 0.1, 0, 0)
      );
      break;
    }
  }

  return merge(geos) ?? new THREE.BoxGeometry(span, 0.05, 0.05);
}

export class RivalPodModel {
  public readonly root = new THREE.Group();
  private readonly leftEngine = new THREE.Group();
  private readonly rightEngine = new THREE.Group();
  private readonly cockpit = new THREE.Group();
  private readonly plumeL: THREE.Mesh;
  private readonly plumeR: THREE.Mesh;
  private readonly plumeMultiL: boolean;
  private readonly plumeMultiR: boolean;
  private readonly jet: THREE.Mesh;
  private readonly jetMat: THREE.MeshBasicMaterial;
  private readonly jetTex: THREE.DataTexture;
  private readonly binder: THREE.Mesh;
  private readonly cableL: THREE.Mesh;
  private readonly cableR: THREE.Mesh;
  private readonly plumeMatL: THREE.MeshBasicMaterial;
  private readonly plumeMatR: THREE.MeshBasicMaterial;
  private readonly binderMat: THREE.MeshBasicMaterial;
  private readonly glowMat: THREE.MeshBasicMaterial;
  private readonly engineBodyMat: THREE.MeshStandardMaterial;
  /** Red and green share of the engine heat glow at full heat. */
  private readonly heatGlow: readonly [number, number];
  private readonly sculpt: RivalSculpt | undefined;
  /** Level of detail: 0 full, 1 mid distance, 2 far. */
  private detail = 0;
  private readonly shadowMeshes: THREE.Mesh[] = [];
  private shadowsEnabled = true;
  private readonly geometries: Geo[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly engineX: number;
  private readonly engineY: number;
  private readonly engineZ: number;
  private readonly cockpitY: number;
  private readonly cockpitZ: number;
  private readonly binderY: number;
  private readonly binderZ: number;
  private readonly cableEngX: number;
  private readonly cableEngY: number;
  private readonly cableEngZ: number;
  private readonly cableCockpitX: number;
  private readonly cableCockpitY: number;
  private readonly cableCockpitZ: number;
  private readonly glowColor: THREE.Color;
  private readonly nitroColor = new THREE.Color(0xff4d6d);
  private readonly jetColor = new THREE.Color(0xff9d5c);
  private readonly boostColor = new THREE.Color(0x7dd3fc);
  private readonly frostColor = new THREE.Color(0xbae6fd);
  private readonly tmpA = new THREE.Vector3();
  private readonly tmpB = new THREE.Vector3();
  private readonly tmpQ = new THREE.Quaternion();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly flipAxis = new THREE.Vector3(1, 0, 0);

  constructor(model: RivalModelId, primary: number, accent: number, glow: number, mod: PodModificationId) {
    this.root.rotation.order = 'YXZ';
    this.cockpit.rotation.order = 'YXZ';
    this.leftEngine.rotation.order = 'YXZ';
    this.rightEngine.rotation.order = 'YXZ';
    this.glowColor = new THREE.Color(glow);

    this.sculpt = getRivalSculpt(model);
    const simple = this.sculpt ? null : buildRivalPodParts(model);
    const spec = this.sculpt?.stance ?? simple!;
    this.engineX = spec.engineX ?? DEFAULT_ENGINE_X;
    this.engineY = spec.engineY ?? DEFAULT_ENGINE_Y;
    this.engineZ = spec.engineZ ?? DEFAULT_ENGINE_Z;
    this.cockpitY = spec.cockpitY ?? DEFAULT_COCKPIT_Y;
    this.cockpitZ = spec.cockpitZ ?? DEFAULT_COCKPIT_Z;
    this.binderY = spec.binderY ?? DEFAULT_BINDER_Y;
    this.binderZ = spec.binderZ ?? DEFAULT_BINDER_Z;

    const engAnchor = spec.cableEngineAnchor;
    this.cableEngX = engAnchor ? engAnchor[0] : -0.1;
    this.cableEngY = engAnchor ? engAnchor[1] : 0.1;
    this.cableEngZ = engAnchor ? engAnchor[2] : spec.nozzleZ + 0.15;

    const cockpitAnchor = spec.cableCockpitAnchor;
    this.cableCockpitX = cockpitAnchor ? cockpitAnchor[0] : 0.35;
    this.cableCockpitY = cockpitAnchor ? cockpitAnchor[1] : -0.05;
    this.cableCockpitZ = cockpitAnchor ? cockpitAnchor[2] : -0.9;

    this.glowMat = this.mat(
      new THREE.MeshBasicMaterial({
        color: glow,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const metalMat = this.mat(
      new THREE.MeshStandardMaterial({
        color: simple?.materials?.metalColor ?? 0x2b3038,
        metalness: simple?.materials?.metalMetalness ?? 0.82,
        roughness: simple?.materials?.metalRoughness ?? 0.32,
      })
    );
    if (this.sculpt) {
      this.engineBodyMat = this.mat(this.sculpt.createMaterial());
      this.heatGlow = [1.3, 0.26];
      this.buildSculptedBody(this.sculpt, mod);
    } else {
      this.engineBodyMat = this.mat(new THREE.MeshStandardMaterial({ color: primary }));
      this.heatGlow = [0.45, 0.06];
      this.buildSimpleBody(simple!, primary, accent, glow, metalMat, mod);
    }
    this.leftEngine.position.set(-this.engineX, this.engineY, this.engineZ);
    this.rightEngine.position.set(this.engineX, this.engineY, this.engineZ);

    const hasLeftEngine = Boolean(simple?.leftEngine);
    // Exhaust plumes (1 merged BufferGeometry per engine -> 0 extra draw calls)
    const rightNozzles: NozzleSpec[] =
      spec.nozzles && spec.nozzles.length > 0
        ? spec.nozzles
        : [{ x: 0, y: 0, z: spec.nozzleZ, r: spec.nozzleR }];
    const rightPlume = buildPlumeGeometry(rightNozzles);
    this.geometries.push(rightPlume.geo);
    this.plumeMultiR = rightNozzles.length > 1;

    let leftPlumeGeo = rightPlume.geo;
    let leftPlumePos = rightPlume.pos;
    let leftPlumeMulti = this.plumeMultiR;
    if (spec.leftNozzles && spec.leftNozzles.length > 0) {
      // Sculpted left engines are modelled as right-hand parts and mirrored, nozzles included.
      const ln = hasLeftEngine || this.sculpt
        ? spec.leftNozzles
        : spec.leftNozzles.map((n) => ({ x: -n.x, y: n.y, z: n.z, r: n.r }));
      const lp = buildPlumeGeometry(ln);
      this.geometries.push(lp.geo);
      leftPlumeGeo = lp.geo;
      leftPlumePos = lp.pos;
      leftPlumeMulti = ln.length > 1;
    } else if (hasLeftEngine && rightNozzles.some((n) => n.x !== 0)) {
      const mirrored = rightNozzles.map((n) => ({ x: -n.x, y: n.y, z: n.z, r: n.r }));
      const lp = buildPlumeGeometry(mirrored);
      this.geometries.push(lp.geo);
      leftPlumeGeo = lp.geo;
      leftPlumePos = lp.pos;
      leftPlumeMulti = mirrored.length > 1;
    }
    this.plumeMultiL = leftPlumeMulti;

    this.plumeMatL = this.mat(
      new THREE.MeshBasicMaterial({
        color: glow,
        transparent: true,
        opacity: 0.75,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    this.plumeMatR = this.mat(this.plumeMatL.clone());
    this.plumeL = new THREE.Mesh(leftPlumeGeo, this.plumeMatL);
    this.plumeR = new THREE.Mesh(rightPlume.geo, this.plumeMatR);
    this.plumeL.position.set(leftPlumePos[0], leftPlumePos[1], leftPlumePos[2]);
    this.plumeR.position.set(rightPlume.pos[0], rightPlume.pos[1], rightPlume.pos[2]);
    this.leftEngine.add(this.plumeL);
    this.rightEngine.add(this.plumeR);

    this.cockpit.scale.setScalar(spec.cockpitScale ?? DEFAULT_COCKPIT_SCALE);
    this.cockpit.position.set(0, this.cockpitY, this.cockpitZ);

    // Styled energy binder spanning between the engines (1 merged BufferGeometry = 1 draw call)
    const binderGeo = buildBinderGeometry(spec.binderStyle ?? 'bar', this.engineX);
    this.geometries.push(binderGeo);
    this.binderMat = this.mat(
      new THREE.MeshBasicMaterial({
        color: glow,
        transparent: true,
        opacity: 0.7,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.binder = new THREE.Mesh(binderGeo, this.binderMat);
    this.binder.position.set(0, this.binderY + this.engineY, this.binderZ + this.engineZ);

    // Tow cables from each engine to the cockpit (shared static singleton geometry)
    const cableGeo = getSharedCableGeo();
    this.cableL = new THREE.Mesh(cableGeo, metalMat);
    this.cableR = new THREE.Mesh(cableGeo, metalMat);
    this.placeCable(this.cableL, this.leftEngine, -1);
    this.placeCable(this.cableR, this.rightEngine, 1);

    // Hot exhaust behind the pod (shared static singleton geometry & texture)
    this.jetTex = getSharedJetTex();
    this.jetMat = this.mat(
      new THREE.MeshBasicMaterial({
        map: this.jetTex,
        vertexColors: true,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    this.jet = new THREE.Mesh(getSharedJetGeo(), this.jetMat);
    this.jet.visible = false;

    this.root.add(this.leftEngine, this.rightEngine, this.cockpit, this.binder, this.cableL, this.cableR, this.jet);
  }

  /** Fallback bodywork from merged primitives. */
  private buildSimpleBody(
    spec: ModelParts,
    primary: number,
    accent: number,
    glow: number,
    metalMat: THREE.Material,
    mod: PodModificationId
  ): void {
    const modAnchor = spec.modAnchor ?? DEFAULT_MOD_ANCHOR;
    addModHardware(spec.engine, mod, modAnchor, false);
    if (spec.leftEngine) {
      addModHardware(spec.leftEngine, mod, modAnchor, true);
    }

    const mp: MaterialPreset = spec.materials ?? {};
    const bodyMetalness = mp.bodyMetalness ?? 0.55;
    const bodyRoughness = mp.bodyRoughness ?? 0.36;
    this.engineBodyMat.metalness = bodyMetalness;
    this.engineBodyMat.roughness = bodyRoughness;
    const cockpitBodyMat = this.mat(
      new THREE.MeshStandardMaterial({ color: primary, metalness: bodyMetalness, roughness: bodyRoughness })
    );
    const accentMat = this.mat(
      new THREE.MeshStandardMaterial({
        color: accent,
        metalness: mp.accentMetalness ?? 0.5,
        roughness: mp.accentRoughness ?? 0.42,
      })
    );
    const canopyMat = this.mat(
      new THREE.MeshStandardMaterial({
        color: mp.canopyColor ?? 0x0b1622,
        metalness: 0.9,
        roughness: mp.canopyRoughness ?? 0.08,
        emissive: glow,
        emissiveIntensity: mp.canopyEmissiveIntensity ?? 0.12,
      })
    );

    const buildPartMeshes = (set: PartSet, bodyMat: THREE.Material, shadow: boolean): THREE.Mesh[] => {
      const pairs: [Geo[], THREE.Material, boolean][] = [
        [set.body, bodyMat, shadow],
        [set.accent, accentMat, false],
        [set.metal, metalMat, false],
        [set.glow, this.glowMat, false],
      ];
      const meshes: THREE.Mesh[] = [];
      for (const [geos, m, sh] of pairs) {
        const g = merge(geos);
        if (!g) continue;
        this.geometries.push(g);
        const mesh = new THREE.Mesh(g, m);
        mesh.castShadow = sh;
        if (sh) this.shadowMeshes.push(mesh);
        meshes.push(mesh);
      }
      return meshes;
    };

    // Engines: symmetric models share one merged set (left mirrored via scale.x = -1);
    // asymmetric models build a separate merged leftEngine with scale.x = +1.
    const rightMeshes = buildPartMeshes(spec.engine, this.engineBodyMat, true);
    for (const m of rightMeshes) this.rightEngine.add(m);
    if (spec.leftEngine) {
      for (const m of buildPartMeshes(spec.leftEngine, this.engineBodyMat, true)) {
        this.leftEngine.add(m);
      }
      this.leftEngine.scale.x = 1;
    } else {
      for (const m of rightMeshes) {
        const l = new THREE.Mesh(m.geometry, m.material);
        l.castShadow = m.castShadow;
        if (l.castShadow) this.shadowMeshes.push(l);
        this.leftEngine.add(l);
      }
      this.leftEngine.scale.x = -1;
    }

    // Cockpit
    for (const m of buildPartMeshes(spec.cockpit, cockpitBodyMat, true)) {
      this.cockpit.add(m);
    }
    const canopyGeo = merge(spec.canopy);
    if (canopyGeo) {
      this.geometries.push(canopyGeo);
      this.cockpit.add(new THREE.Mesh(canopyGeo, canopyMat));
    }
  }

  /** Textured bodywork: one hull and one lamp mesh per engine and for the cockpit. */
  private buildSculptedBody(sculpt: RivalSculpt, mod: PodModificationId): void {
    const attach = (group: THREE.Group, body: SculptBody): void => {
      const hull = new THREE.Mesh(body.hull, this.engineBodyMat);
      hull.castShadow = true;
      const coarsest = body.levels.length - 1;
      hull.onBeforeRender = () => body.hull.setDrawRange(...body.levels[Math.min(this.detail, coarsest)]);
      hull.onBeforeShadow = () => body.hull.setDrawRange(...body.levels[Math.min(this.detail + 1, coarsest)]);
      this.shadowMeshes.push(hull);
      group.add(hull);
      if (body.glow) group.add(new THREE.Mesh(body.glow, this.glowMat));
    };
    attach(this.rightEngine, sculpt.engine('right', mod));
    attach(this.leftEngine, sculpt.engine('left', mod));
    this.leftEngine.scale.x = -1;
    attach(this.cockpit, sculpt.cockpit());
  }

  private mat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  public set visible(v: boolean) {
    this.root.visible = v;
  }

  public get visible(): boolean {
    return this.root.visible;
  }

  public setShadowsEnabled(enabled: boolean): void {
    if (this.shadowsEnabled === enabled) return;
    this.shadowsEnabled = enabled;
    for (const m of this.shadowMeshes) m.castShadow = enabled;
    // Distance-cull thin 4.5cm tow cables beyond 130m where they are sub-pixel (saves 2 draw calls/pod)
    this.cableL.visible = enabled;
    this.cableR.visible = enabled;
    if (enabled) {
      this.placeCable(this.cableL, this.leftEngine, -1);
      this.placeCable(this.cableR, this.rightEngine, 1);
    }
  }

  /** Distant pods draw a simpler surface. No effect on the fallback bodywork, which has only one. */
  public setViewDistanceSq(distSq: number): void {
    this.detail = distSq < NEAR_DETAIL_M * NEAR_DETAIL_M ? 0 : distSq < MID_DETAIL_M * MID_DETAIL_M ? 1 : 2;
  }

  /** Poses the pod from (interpolated) physics telemetry. `hotJet`: its exhaust can reach other pods. */
  public update(t: PodTelemetry, elapsed: number, hotJet = false): void {
    this.root.position.copy(t.pos);
    this.root.rotation.set(t.pitch, t.yaw, t.roll, 'YXZ');

    const idle = 1 - Math.min(1, t.speedMs / 18);
    const engL = t.engineLeftOffset;
    const engR = t.engineRightOffset;
    this.leftEngine.position.set(
      -this.engineX + engL.x + Math.sin(elapsed * 1.6 + 0.8) * 0.04 * idle,
      this.engineY + engL.y + Math.sin(elapsed * 2.3 + 1.9) * 0.035 * idle,
      this.engineZ + engL.z
    );
    this.leftEngine.rotation.set(engL.pitch, engL.yaw, engL.roll, 'YXZ');
    this.rightEngine.position.set(
      this.engineX + engR.x + Math.sin(elapsed * 1.5 + 3.4) * 0.04 * idle,
      this.engineY + engR.y + Math.sin(elapsed * 2.2 + 4.5) * 0.035 * idle,
      this.engineZ + engR.z
    );
    this.rightEngine.rotation.set(engR.pitch, engR.yaw, engR.roll, 'YXZ');

    this.cockpit.position.set(
      t.cockpitLatOffset + Math.sin(elapsed * 1.45) * 0.08 * idle,
      this.cockpitY + t.cockpitVertOffset + Math.sin(elapsed * 2.15 + 0.6) * 0.06 * idle,
      this.cockpitZ + t.cockpitLongOffset
    );
    this.cockpit.rotation.set(t.cockpitPitchOffset, t.cockpitYawOffset, t.cockpitRollOffset, 'YXZ');

    // Exhaust plumes follow engine power; nitro burns pink-hot, a vector boost flashes blue.
    this.updatePlume(this.plumeL, this.plumeMatL, this.plumeMultiL, t.pLeft, t.nitroActive, t.landingBoost);
    this.updatePlume(this.plumeR, this.plumeMatR, this.plumeMultiR, t.pRight, t.nitroActive, t.landingBoost);

    const strength = hotJet ? jetStrength(t) : 0;
    this.jet.visible = strength > 0.05;
    if (this.jet.visible) {
      this.jetMat.color.copy(t.nitroActive ? this.nitroColor : this.jetColor);
      this.jetMat.opacity = 0.2 * strength * (0.85 + 0.15 * Math.sin(elapsed * 37 + t.pos.x));
      this.jetTex.offset.y = -(elapsed * 2.6) % 1;
    }

    const heat = Math.max(t.heatLeft, t.heatRight) / 100;
    this.engineBodyMat.emissive.setRGB(heat * heat * this.heatGlow[0], heat * heat * this.heatGlow[1], 0);
    if (t.coolantActive) this.glowMat.color.copy(this.frostColor);
    else this.glowMat.color.copy(this.glowColor);
    this.binderMat.opacity = 0.45 + Math.sin(elapsed * 23 + t.pos.x) * 0.15 + Math.max(0, t.pLeft + t.pRight) * 0.12;
    this.binder.position.set(
      (this.leftEngine.position.x + this.rightEngine.position.x) * 0.5,
      this.binderY + (this.leftEngine.position.y + this.rightEngine.position.y) * 0.5,
      this.binderZ + (this.leftEngine.position.z + this.rightEngine.position.z) * 0.5
    );

    if (this.shadowsEnabled) {
      this.placeCable(this.cableL, this.leftEngine, -1);
      this.placeCable(this.cableR, this.rightEngine, 1);
    }
  }

  private updatePlume(
    mesh: THREE.Mesh,
    mat: THREE.MeshBasicMaterial,
    multi: boolean,
    p: number,
    nitroActive: boolean,
    landingBoost: number
  ): void {
    const pw = Math.max(0, p);
    const len = 0.25 + pw * (nitroActive ? 3.4 : 1.7) + landingBoost * 1.2;
    if (multi) {
      mesh.scale.set(1, 1, len);
    } else {
      const rScale = 0.7 + pw * 0.35;
      mesh.scale.set(rScale, rScale, len);
    }
    mesh.visible = pw > 0.02 || landingBoost > 0.05;
    if (nitroActive) mat.color.copy(this.nitroColor);
    else if (landingBoost > 0.05) mat.color.copy(this.boostColor);
    else mat.color.copy(this.glowColor);
    mat.opacity = 0.35 + pw * 0.5;
  }

  private placeCable(cable: THREE.Mesh, engine: THREE.Group, side: number): void {
    this.tmpA.set(
      engine.position.x + this.cableEngX * side,
      engine.position.y + this.cableEngY,
      engine.position.z + this.cableEngZ
    );
    this.tmpB.set(
      this.cockpit.position.x + this.cableCockpitX * side,
      this.cockpit.position.y + this.cableCockpitY,
      this.cockpit.position.z + this.cableCockpitZ
    );
    const len = this.tmpA.distanceTo(this.tmpB);
    cable.position.copy(this.tmpA).add(this.tmpB).multiplyScalar(0.5);
    if (len > 1e-5) {
      this.tmpB.sub(this.tmpA).divideScalar(len);
      if (this.tmpB.y < -0.9999) {
        this.tmpQ.setFromAxisAngle(this.flipAxis, Math.PI);
      } else {
        this.tmpQ.setFromUnitVectors(this.up, this.tmpB);
      }
      cable.quaternion.copy(this.tmpQ);
    }
    cable.scale.set(1, len, 1);
  }

  public dispose(): void {
    this.root.removeFromParent();
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.sculpt?.releaseGpu();
  }
}
