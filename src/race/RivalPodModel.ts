import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { PodModificationId, PodTelemetry } from '../types';
import { jetStrength, WASH_INNER_M, washHalfWidth } from './ExhaustWash';
import type { RivalModelId } from './RivalRoster';

/**
 * Lightweight opponent pods. Every body style is built from a handful of primitives merged into
 * one mesh per material (about a dozen draw calls per pod, no lights), so a full field of seven
 * rivals stays cheap. Layout matches the player's pod: two engines at x = +-1.35 out front
 * (forward is -Z) pulling a cockpit at z = 5.3 on cables, joined by a glowing binder.
 */

type Geo = THREE.BufferGeometry;

interface PartSet {
  body: Geo[];
  accent: Geo[];
  metal: Geo[];
  glow: Geo[];
}

interface ModelParts {
  /** Right engine, centred on x = 0 (mirrored for the left engine). */
  engine: PartSet;
  cockpit: PartSet;
  canopy: Geo[];
  /** Exhaust nozzle radius and z of the nozzle exit. */
  nozzleR: number;
  nozzleZ: number;
  /** Cockpit size multiplier. */
  cockpitScale: number;
}

const COCKPIT_Z = 5.325;

function parts(): PartSet {
  return { body: [], accent: [], metal: [], glow: [] };
}

/** Lathe along the Z axis: profile points are [radius, distance back from the nose]. */
function lathe(profile: [number, number][], segs: number, zNose: number, sx = 1, sy = 1, phase = 0): Geo {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(0.001, r), y));
  const g = new THREE.LatheGeometry(pts, segs, phase);
  g.rotateX(Math.PI / 2);
  g.scale(sx, sy, 1);
  g.translate(0, 0, zNose);
  return g;
}

function box(w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): Geo {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')));
  g.translate(x, y, z);
  return g;
}

function cyl(rTop: number, rBot: number, len: number, segs: number, x: number, y: number, z: number, alongZ = true): Geo {
  const g = new THREE.CylinderGeometry(rTop, rBot, len, segs);
  if (alongZ) g.rotateX(Math.PI / 2);
  g.translate(x, y, z);
  return g;
}

function ring(r: number, tube: number, z: number, segs = 20, sx = 1, sy = 1): Geo {
  const g = new THREE.TorusGeometry(r, tube, 6, segs);
  g.scale(sx, sy, 1);
  g.translate(0, 0, z);
  return g;
}

function sphere(r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1): Geo {
  const g = new THREE.SphereGeometry(r, 14, 10);
  g.scale(sx, sy, sz);
  g.translate(x, y, z);
  return g;
}

/** Standard cockpit tub (lathe) shared by most models, tuned by the arguments. */
function tub(p: PartSet, len: number, r: number, sx: number, sy: number, segs = 16): void {
  p.body.push(
    lathe(
      [
        [0.02, 0],
        [r * 0.55, len * 0.12],
        [r * 0.95, len * 0.35],
        [r, len * 0.6],
        [r * 0.82, len * 0.86],
        [r * 0.35, len],
      ],
      segs,
      -len * 0.5,
      sx,
      sy
    )
  );
}

function buildModel(id: RivalModelId): ModelParts {
  const e = parts();
  const c = parts();
  const canopy: Geo[] = [];
  let nozzleR = 0.36;
  let nozzleZ = -0.12;
  let cockpitScale = 0.72;

  switch (id) {
    case 'dart': {
      // Slim engines with needle intakes and swept blade fins.
      e.body.push(lathe([[0.02, 0], [0.22, 0.35], [0.38, 1.0], [0.4, 2.2], [0.33, 3.0]], 18, -3.25));
      e.accent.push(ring(0.405, 0.05, -1.9), ring(0.395, 0.05, -1.5));
      e.metal.push(cyl(0.12, 0.02, 0.7, 10, 0, 0, -3.5));
      e.accent.push(box(0.06, 0.62, 1.2, 0, 0.55, -0.9, -0.5, 0, 0));
      e.accent.push(box(0.55, 0.05, 0.9, 0.42, -0.05, -0.8, 0, -0.35, 0));
      nozzleR = 0.3;
      tub(c, 3.2, 0.9, 0.9, 0.75);
      c.accent.push(box(0.08, 0.6, 1.0, 0, 0.75, 1.0, -0.6, 0, 0));
      canopy.push(sphere(0.62, 0, 0.42, -0.35, 0.95, 0.7, 1.5));
      cockpitScale = 0.66;
      break;
    }
    case 'hauler': {
      // Fat four-sided engines with armour plates: a flying cargo hauler.
      e.body.push(lathe([[0.3, 0], [0.62, 0.25], [0.66, 1.2], [0.66, 2.6], [0.55, 3.1]], 4, -3.25, 1.05, 0.9, Math.PI / 4));
      e.metal.push(box(1.0, 0.12, 2.2, 0, 0.56, -1.6), box(1.0, 0.12, 2.2, 0, -0.56, -1.6));
      e.accent.push(box(0.14, 0.9, 1.6, 0.62, 0, -1.7));
      e.metal.push(cyl(0.48, 0.52, 0.25, 12, 0, 0, -3.25));
      e.glow.push(cyl(0.34, 0.34, 0.05, 12, 0, 0, -3.39));
      nozzleR = 0.48;
      nozzleZ = -0.15;
      tub(c, 3.6, 1.15, 1.1, 0.8, 6);
      c.metal.push(box(1.8, 0.16, 2.0, 0, -0.62, 0.3));
      c.accent.push(box(1.5, 0.12, 0.5, 0, 0.55, 1.1));
      canopy.push(box(1.2, 0.45, 0.9, 0, 0.62, -0.55, -0.25, 0, 0));
      cockpitScale = 0.74;
      break;
    }
    case 'lancer': {
      // Long, thin engines with lance spikes: built for straights.
      e.body.push(lathe([[0.05, 0], [0.3, 0.45], [0.36, 1.2], [0.36, 3.0], [0.3, 3.5]], 16, -3.65));
      e.metal.push(cyl(0.06, 0.005, 1.4, 8, 0, 0, -4.3));
      e.accent.push(box(0.05, 0.75, 2.2, 0, 0.42, -1.2, -0.12, 0, 0));
      e.accent.push(ring(0.37, 0.045, -0.5), ring(0.37, 0.045, -0.8));
      nozzleR = 0.28;
      tub(c, 3.5, 0.85, 0.85, 0.7);
      c.accent.push(box(0.06, 0.8, 1.6, 0, 0.7, 1.0, -0.45, 0, 0));
      canopy.push(sphere(0.55, 0, 0.4, -0.5, 0.9, 0.62, 1.9));
      cockpitScale = 0.68;
      break;
    }
    case 'coldframe': {
      // Medium engines wrapped in radiator ribs; dorsal radiator on the cockpit.
      e.body.push(lathe([[0.1, 0], [0.42, 0.3], [0.48, 1.0], [0.48, 2.6], [0.4, 3.1]], 20, -3.25));
      for (let k = 0; k < 6; k++) e.metal.push(ring(0.49, 0.035, -2.5 + k * 0.32));
      e.accent.push(box(0.08, 0.3, 2.4, 0, 0.5, -1.6));
      e.glow.push(box(0.05, 0.08, 2.2, 0.48, 0, -1.6));
      tub(c, 3.2, 1.0, 1.0, 0.8);
      for (let k = 0; k < 4; k++) c.metal.push(box(0.9, 0.06, 0.12, 0, 0.66, 0.4 + k * 0.28));
      c.accent.push(box(0.12, 0.12, 2.2, 0.75, 0.1, 0.2), box(0.12, 0.12, 2.2, -0.75, 0.1, 0.2));
      canopy.push(sphere(0.6, 0, 0.45, -0.45, 0.95, 0.7, 1.45));
      break;
    }
    case 'classic': {
      // Rounded old-school engines with chrome rings and a bubble canopy.
      e.body.push(lathe([[0.15, 0], [0.4, 0.2], [0.5, 0.8], [0.5, 2.3], [0.42, 2.9], [0.3, 3.1]], 22, -3.25));
      e.metal.push(ring(0.5, 0.05, -2.6), ring(0.5, 0.05, -1.2), ring(0.44, 0.05, -0.35));
      e.metal.push(cyl(0.18, 0.12, 0.4, 12, 0, 0, -3.35));
      e.accent.push(box(0.1, 0.1, 1.8, 0, 0.5, -1.9));
      tub(c, 3.0, 1.0, 1.0, 0.85, 20);
      c.metal.push(ring(0.9, 0.05, 0.9, 24, 1, 0.85));
      canopy.push(sphere(0.7, 0, 0.5, -0.25, 1, 0.85, 1.2));
      break;
    }
    case 'warden': {
      // Armoured six-sided engines with side bumpers; built to block.
      e.body.push(lathe([[0.25, 0], [0.55, 0.3], [0.6, 1.2], [0.6, 2.6], [0.5, 3.1]], 6, -3.25, 1.1, 0.95));
      e.metal.push(box(0.22, 0.55, 2.6, 0.7, 0, -1.7));
      e.accent.push(box(0.24, 0.2, 2.4, 0.72, 0.32, -1.7));
      e.metal.push(box(0.9, 0.2, 0.35, 0, -0.1, -3.4));
      e.accent.push(box(0.9, 0.12, 0.3, 0, 0.2, -3.38));
      nozzleR = 0.42;
      tub(c, 3.4, 1.05, 1.05, 0.82, 8);
      c.metal.push(box(2.1, 0.2, 0.5, 0, -0.2, -1.2));
      c.accent.push(box(0.5, 0.14, 2.0, 0, 0.62, 0.6));
      canopy.push(box(1.0, 0.38, 1.0, 0, 0.58, -0.6, -0.3, 0, 0));
      cockpitScale = 0.74;
      break;
    }
    case 'manta': {
      // Flattened engines with wide ray wings (flying engines).
      e.body.push(lathe([[0.1, 0], [0.4, 0.35], [0.5, 1.2], [0.5, 2.6], [0.38, 3.1]], 18, -3.25, 1.25, 0.62));
      e.accent.push(box(1.4, 0.06, 1.6, 0.95, -0.05, -1.4, 0, -0.45, -0.08));
      e.metal.push(box(0.9, 0.05, 0.6, 1.2, -0.04, -0.5, 0, -0.2, -0.08));
      e.glow.push(box(1.3, 0.03, 0.08, 1.0, -0.02, -2.0, 0, -0.45, -0.08));
      tub(c, 3.4, 1.0, 1.4, 0.6);
      c.accent.push(box(2.6, 0.06, 1.0, 0, 0.0, 0.8, 0, 0, 0));
      canopy.push(sphere(0.6, 0, 0.32, -0.35, 1, 0.55, 1.6));
      break;
    }
    case 'spectre': {
      // Faceted low-poly engines with blade fins: a ghost.
      e.body.push(lathe([[0.04, 0], [0.38, 0.5], [0.46, 1.4], [0.42, 2.7], [0.3, 3.15]], 5, -3.3, 1, 0.85));
      e.accent.push(box(0.04, 0.9, 1.4, 0, 0.6, -1.0, -0.55, 0, 0));
      e.accent.push(box(0.04, 0.55, 1.0, 0, -0.45, -1.0, 0.55, 0, 0));
      e.glow.push(box(0.05, 0.05, 2.4, 0.4, 0.05, -1.7));
      nozzleR = 0.3;
      tub(c, 3.4, 0.9, 0.95, 0.7, 5);
      c.accent.push(box(0.04, 0.7, 1.4, 0, 0.7, 0.9, -0.6, 0, 0));
      canopy.push(sphere(0.55, 0, 0.36, -0.5, 0.9, 0.55, 1.8));
      cockpitScale = 0.7;
      break;
    }
    case 'crownline': {
      // Sleek long engines with crown intake rings and gold trims: the champion's pod.
      e.body.push(lathe([[0.12, 0], [0.4, 0.4], [0.46, 1.2], [0.44, 2.8], [0.34, 3.4]], 24, -3.5));
      e.accent.push(ring(0.47, 0.06, -3.05), ring(0.45, 0.04, -0.6));
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        e.accent.push(box(0.06, 0.06, 0.35, Math.cos(a) * 0.45, Math.sin(a) * 0.45, -3.3));
      }
      e.glow.push(ring(0.32, 0.03, -3.48, 18));
      e.metal.push(box(0.05, 0.5, 1.8, 0, 0.45, -1.6, -0.2, 0, 0));
      nozzleR = 0.32;
      tub(c, 3.3, 0.95, 0.95, 0.78, 24);
      c.accent.push(ring(0.86, 0.06, 0.1, 24, 1, 0.82));
      c.accent.push(box(0.1, 0.5, 1.2, 0, 0.62, 1.1, -0.5, 0, 0));
      canopy.push(sphere(0.6, 0, 0.42, -0.4, 0.95, 0.62, 1.6));
      break;
    }
  }
  // Every engine gets an exhaust nozzle collar
  e.metal.push(cyl(nozzleR + 0.04, nozzleR - 0.02, 0.22, 16, 0, 0, nozzleZ));
  return { engine: e, cockpit: c, canopy, nozzleR, nozzleZ, cockpitScale };
}

function addModHardware(p: PartSet, mod: PodModificationId): void {
  if (mod === 'nitro') {
    p.accent.push(cyl(0.13, 0.13, 1.1, 10, 0.32, 0.42, -1.6), cyl(0.13, 0.13, 1.1, 10, -0.05, 0.5, -1.6));
    p.glow.push(cyl(0.08, 0.08, 0.06, 8, 0.32, 0.42, -2.18));
  } else if (mod === 'cooled') {
    for (let k = 0; k < 4; k++) p.metal.push(box(0.32, 0.04, 0.16, 0.62, -0.15 + k * 0.1, -1.3));
    p.glow.push(box(0.03, 0.34, 0.9, 0.78, 0, -1.3));
  } else if (mod === 'flying') {
    p.accent.push(box(0.9, 0.05, 0.7, 0.8, 0.12, -0.6, 0, -0.5, -0.25));
  }
}

/** Streaks of hot gas running along the jet (shared by every rival, tiles along V). */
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

function merge(geos: Geo[]): Geo | null {
  if (geos.length === 0) return null;
  // Lathe/box/cylinder mixes: make every geometry non-indexed with the same attributes.
  const prepared = geos.map((g) => {
    const ng = g.index ? g.toNonIndexed() : g;
    if (!ng.getAttribute('uv')) {
      ng.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((ng.getAttribute('position').count) * 2), 2));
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

export class RivalPodModel {
  public readonly root = new THREE.Group();
  private readonly leftEngine = new THREE.Group();
  private readonly rightEngine = new THREE.Group();
  private readonly cockpit = new THREE.Group();
  private readonly plumeL: THREE.Mesh;
  private readonly plumeR: THREE.Mesh;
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
  private readonly shadowMeshes: THREE.Mesh[] = [];
  private shadowsEnabled = true;
  private readonly geometries: Geo[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly nozzleZ: number;
  private readonly glowColor: THREE.Color;
  private readonly nitroColor = new THREE.Color(0xff4d6d);
  private readonly jetColor = new THREE.Color(0xff9d5c);
  private readonly boostColor = new THREE.Color(0x7dd3fc);
  private readonly frostColor = new THREE.Color(0xbae6fd);
  private readonly tmpA = new THREE.Vector3();
  private readonly tmpB = new THREE.Vector3();
  private readonly tmpQ = new THREE.Quaternion();
  private readonly up = new THREE.Vector3(0, 1, 0);

  constructor(model: RivalModelId, primary: number, accent: number, glow: number, mod: PodModificationId) {
    this.root.rotation.order = 'YXZ';
    this.cockpit.rotation.order = 'YXZ';
    this.leftEngine.rotation.order = 'YXZ';
    this.rightEngine.rotation.order = 'YXZ';
    this.glowColor = new THREE.Color(glow);

    const spec = buildModel(model);
    addModHardware(spec.engine, mod);
    this.nozzleZ = spec.nozzleZ;

    this.engineBodyMat = this.mat(new THREE.MeshStandardMaterial({ color: primary, metalness: 0.55, roughness: 0.36 }));
    const cockpitBodyMat = this.mat(new THREE.MeshStandardMaterial({ color: primary, metalness: 0.55, roughness: 0.36 }));
    const accentMat = this.mat(new THREE.MeshStandardMaterial({ color: accent, metalness: 0.5, roughness: 0.42 }));
    const metalMat = this.mat(new THREE.MeshStandardMaterial({ color: 0x2b3038, metalness: 0.82, roughness: 0.32 }));
    const canopyMat = this.mat(
      new THREE.MeshStandardMaterial({
        color: 0x0b1622,
        metalness: 0.9,
        roughness: 0.08,
        emissive: glow,
        emissiveIntensity: 0.12,
      })
    );
    this.glowMat = this.mat(
      new THREE.MeshBasicMaterial({ color: glow, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })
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

    // Engines: one merged set shared by both sides (the left one is mirrored).
    for (const m of buildPartMeshes(spec.engine, this.engineBodyMat, true)) {
      this.rightEngine.add(m);
      const l = new THREE.Mesh(m.geometry, m.material);
      l.castShadow = m.castShadow;
      if (l.castShadow) this.shadowMeshes.push(l);
      this.leftEngine.add(l);
    }
    this.leftEngine.scale.x = -1;
    this.leftEngine.position.x = -1.35;
    this.rightEngine.position.x = 1.35;

    // Exhaust plumes (cones pointing back, +Z)
    const plumeGeo = new THREE.ConeGeometry(spec.nozzleR * 0.92, 1, 14, 1, true);
    plumeGeo.rotateX(-Math.PI / 2);
    plumeGeo.translate(0, 0, 0.5);
    this.geometries.push(plumeGeo);
    this.plumeMatL = this.mat(
      new THREE.MeshBasicMaterial({ color: glow, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    this.plumeMatR = this.mat(this.plumeMatL.clone());
    this.plumeL = new THREE.Mesh(plumeGeo, this.plumeMatL);
    this.plumeR = new THREE.Mesh(plumeGeo, this.plumeMatR);
    this.plumeL.position.z = spec.nozzleZ + 0.1;
    this.plumeR.position.z = spec.nozzleZ + 0.1;
    this.leftEngine.add(this.plumeL);
    this.rightEngine.add(this.plumeR);

    // Cockpit
    for (const m of buildPartMeshes(spec.cockpit, cockpitBodyMat, true)) {
      this.cockpit.add(m);
    }
    const canopyGeo = merge(spec.canopy);
    if (canopyGeo) {
      this.geometries.push(canopyGeo);
      this.cockpit.add(new THREE.Mesh(canopyGeo, canopyMat));
    }
    this.cockpit.scale.setScalar(spec.cockpitScale);
    this.cockpit.position.set(0, 0.85, COCKPIT_Z);

    // Binder beam between the engines
    const binderGeo = new THREE.BoxGeometry(2.7, 0.05, 0.05);
    this.geometries.push(binderGeo);
    this.binderMat = this.mat(
      new THREE.MeshBasicMaterial({ color: glow, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    this.binder = new THREE.Mesh(binderGeo, this.binderMat);
    this.binder.position.set(0, 0.05, -2.3);

    // Tow cables from each engine to the cockpit
    const cableGeo = new THREE.CylinderGeometry(0.045, 0.045, 1, 6, 1, true);
    this.geometries.push(cableGeo);
    this.cableL = new THREE.Mesh(cableGeo, metalMat);
    this.cableR = new THREE.Mesh(cableGeo, metalMat);

    // Hot exhaust behind the pod: shows where following it costs heat and thrust
    const jetGeo = makeJetGeometry();
    this.geometries.push(jetGeo);
    this.jetTex = makeJetTexture();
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
    this.jet = new THREE.Mesh(jetGeo, this.jetMat);
    this.jet.visible = false;

    this.root.add(this.leftEngine, this.rightEngine, this.cockpit, this.binder, this.cableL, this.cableR, this.jet);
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
  }

  /** Poses the pod from (interpolated) physics telemetry. `hotJet`: its exhaust can reach other pods. */
  public update(t: PodTelemetry, elapsed: number, hotJet = false): void {
    this.root.position.copy(t.pos);
    this.root.rotation.set(t.pitch, t.yaw, t.roll, 'YXZ');

    const idle = 1 - Math.min(1, t.speedMs / 18);
    const engL = t.engineLeftOffset;
    const engR = t.engineRightOffset;
    this.leftEngine.position.set(
      -1.35 + engL.x + Math.sin(elapsed * 1.6 + 0.8) * 0.04 * idle,
      engL.y + Math.sin(elapsed * 2.3 + 1.9) * 0.035 * idle,
      engL.z
    );
    this.leftEngine.rotation.set(engL.pitch, engL.yaw, engL.roll, 'YXZ');
    this.rightEngine.position.set(
      1.35 + engR.x + Math.sin(elapsed * 1.5 + 3.4) * 0.04 * idle,
      engR.y + Math.sin(elapsed * 2.2 + 4.5) * 0.035 * idle,
      engR.z
    );
    this.rightEngine.rotation.set(engR.pitch, engR.yaw, engR.roll, 'YXZ');

    this.cockpit.position.set(
      t.cockpitLatOffset + Math.sin(elapsed * 1.45) * 0.08 * idle,
      0.85 + t.cockpitVertOffset + Math.sin(elapsed * 2.15 + 0.6) * 0.06 * idle,
      COCKPIT_Z + t.cockpitLongOffset
    );
    this.cockpit.rotation.set(t.cockpitPitchOffset, t.cockpitYawOffset, t.cockpitRollOffset, 'YXZ');

    // Exhaust plumes follow engine power; nitro burns pink-hot, a vector boost flashes blue.
    this.updatePlume(this.plumeL, this.plumeMatL, t.pLeft, t.nitroActive, t.landingBoost);
    this.updatePlume(this.plumeR, this.plumeMatR, t.pRight, t.nitroActive, t.landingBoost);

    const strength = hotJet ? jetStrength(t) : 0;
    this.jet.visible = strength > 0.05;
    if (this.jet.visible) {
      this.jetMat.color.copy(t.nitroActive ? this.nitroColor : this.jetColor);
      this.jetMat.opacity = 0.2 * strength * (0.85 + 0.15 * Math.sin(elapsed * 37 + t.pos.x));
      this.jetTex.offset.y = -(elapsed * 2.6) % 1;
    }

    const heat = Math.max(t.heatLeft, t.heatRight) / 100;
    this.engineBodyMat.emissive.setRGB(heat * heat * 0.45, heat * heat * 0.06, 0);
    if (t.coolantActive) this.glowMat.color.copy(this.frostColor);
    else this.glowMat.color.copy(this.glowColor);
    this.binderMat.opacity = 0.45 + Math.sin(elapsed * 23 + t.pos.x) * 0.15 + Math.max(0, t.pLeft + t.pRight) * 0.12;
    this.binder.position.set(
      (this.leftEngine.position.x + this.rightEngine.position.x) * 0.5,
      0.05 + (this.leftEngine.position.y + this.rightEngine.position.y) * 0.5,
      -2.3 + (this.leftEngine.position.z + this.rightEngine.position.z) * 0.5
    );

    this.placeCable(this.cableL, this.leftEngine, -0.35);
    this.placeCable(this.cableR, this.rightEngine, 0.35);
  }

  private updatePlume(
    mesh: THREE.Mesh,
    mat: THREE.MeshBasicMaterial,
    p: number,
    nitroActive: boolean,
    landingBoost: number
  ): void {
    const pw = Math.max(0, p);
    const len = 0.25 + pw * (nitroActive ? 3.4 : 1.7) + landingBoost * 1.2;
    mesh.scale.set(0.7 + pw * 0.35, 0.7 + pw * 0.35, len);
    mesh.visible = pw > 0.02 || landingBoost > 0.05;
    if (nitroActive) mat.color.copy(this.nitroColor);
    else if (landingBoost > 0.05) mat.color.copy(this.boostColor);
    else mat.color.copy(this.glowColor);
    mat.opacity = 0.35 + pw * 0.5;
  }

  private placeCable(cable: THREE.Mesh, engine: THREE.Group, cockpitSide: number): void {
    this.tmpA.set(engine.position.x * 0.92, engine.position.y + 0.1, engine.position.z + this.nozzleZ + 0.15);
    this.tmpB.set(this.cockpit.position.x + cockpitSide, this.cockpit.position.y - 0.05, this.cockpit.position.z - 0.9);
    const len = this.tmpA.distanceTo(this.tmpB);
    cable.position.copy(this.tmpA).add(this.tmpB).multiplyScalar(0.5);
    this.tmpB.sub(this.tmpA).normalize();
    this.tmpQ.setFromUnitVectors(this.up, this.tmpB);
    cable.quaternion.copy(this.tmpQ);
    cable.scale.set(1, len, 1);
  }

  public dispose(): void {
    this.root.removeFromParent();
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.jetTex.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
  }
}
