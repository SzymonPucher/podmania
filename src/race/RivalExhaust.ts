import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getHullMalfunctionTier } from '../pod/PodConfig';
import type { PodTelemetry } from '../types';
import type { Geo, NozzleSpec } from './pods/podPrimitives';

/**
 * Rival exhaust with the same ingredients as the player's (see PodMeshBuilder): soft outer flame,
 * white-hot core with running shock diamonds, glowing nozzle throat, reverse-thrust puff and embers.
 * All layers of all nozzles of an engine share one mesh and one shader, so an engine costs a single
 * draw call. Colours are premultiplied: a layer that writes zero alpha adds light, the others cover.
 */
const LAYER_OUTER = 0;
const LAYER_CORE = 1;
const LAYER_THROAT = 2;
const LAYER_PUFF = 3;
const LAYER_EMBER = 4;

/** Nozzle radius the player's plume profile was drawn for. */
const PROFILE_NOZZLE_R = 0.33;
/** Profiles as [radius, distance behind the nozzle], the same curves as the player's. */
const OUTER_PROFILE = [[0.35, 0], [0.38, 0.27], [0.29, 1.12], [0.145, 1.94], [0.012, 2.45]];
const CORE_PROFILE = [[0.21, 0], [0.22, 0.23], [0.155, 0.92], [0.018, 1.66]];
const EMBERS_PER_ENGINE = 14;

const VERTEX = /* glsl */ `
  attribute vec3 aCenter;
  attribute float aLayer;
  uniform float uRadius;
  uniform float uLength;
  uniform float uReverse;
  uniform float uEmbers;
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying float vLayer;
  varying float vFade;
  void main() {
    vUv = uv;
    vLayer = aLayer;
    vFade = 1.0;
    vec3 stretch = vec3(1.0);
    vec3 drift = vec3(0.0);
    if (aLayer < 0.5) {
      stretch = vec3(uRadius * 1.12, uRadius * 1.12, uLength);
    } else if (aLayer < 1.5) {
      stretch = vec3(uRadius, uRadius, uLength * 0.85);
    } else if (aLayer > 2.5 && aLayer < 3.5) {
      stretch = vec3(uReverse);
    } else if (aLayer > 3.5) {
      // For embers the normal holds random numbers: direction (x, y) and phase (z)
      float age = fract(normal.z + uTime * (1.5 + normal.x * 0.4));
      drift = vec3(normal.xy * (0.12 + age * 0.55), 0.3 + age * 5.2);
      stretch = vec3(uEmbers * (1.0 - age * 0.6));
      vFade = (1.0 - age) * smoothstep(0.0, 0.08, age);
    }
    vec4 wp = modelMatrix * vec4(aCenter + position * stretch + drift, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = mat3(modelMatrix) * (normal * stretch);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const FRAGMENT = /* glsl */ `
  uniform vec3 uColorInner;
  uniform vec3 uColorOuter;
  uniform float uThroat;
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying float vLayer;
  varying float vFade;
  void main() {
    if (vLayer > 3.5) {
      gl_FragColor = vec4(mix(uColorOuter, uColorInner, vFade) * vFade * 1.9, 0.0);
      return;
    }
    if (vLayer > 1.5 && vLayer < 2.5) {
      // Throat: hot flame-holder ring around a dimmer middle (uv.y runs from centre to rim)
      float ring = smoothstep(0.3, 0.78, vUv.y) * (1.0 - smoothstep(0.86, 1.0, vUv.y));
      vec3 hot = mix(uColorOuter, uColorInner, 0.35);
      gl_FragColor = vec4(hot * (0.3 * (1.0 - vUv.y) + ring) * uThroat, 0.0);
      return;
    }
    float ndv = clamp(abs(dot(normalize(vWorldNormal), normalize(cameraPosition - vWorldPos))), 0.0, 1.0);
    if (vLayer > 2.5) {
      gl_FragColor = vec4(uColorOuter * 0.75 * ndv * ndv, 0.0);
      return;
    }
    float core = step(0.5, vLayer);
    float axial = clamp(vUv.y, 0.0, 1.0);
    float edgeSoft = mix(0.46, 1.0, pow(ndv, 0.78));
    float tipFade = pow(max(0.0, 1.0 - axial), 0.92) * smoothstep(0.0, 0.04, axial);
    float turb = 0.93 + 0.07 * sin(axial * 10.0 - uTime * 30.0 + sin(vUv.x * 12.56) * 2.4);
    float diamonds = pow(max(0.0, sin(axial * 12.0 - uTime * 14.0)), 3.0) * (1.0 - axial * 0.85);
    float coreMix = clamp((1.0 - axial) * 0.44 + pow(ndv, 1.2) * 0.36 + diamonds * 0.18, 0.0, 1.0);
    vec3 col = mix(mix(uColorOuter, uColorInner, coreMix), uColorInner, core);
    float boost = mix(1.30, 1.62, core) + diamonds * 0.20;
    float alpha = clamp((edgeSoft * tipFade * turb + diamonds * 0.06) * mix(0.78, 0.86, core), 0.0, 1.0);
    if (alpha <= 0.004) discard;
    gl_FragColor = vec4(col * boost * alpha, alpha * (1.0 - core));
  }
`;

const NITRO_OUTER = new THREE.Color(0xf43f5e);
const NITRO_INNER = new THREE.Color(0xffe4b5);
const BOOST_OUTER = new THREE.Color(0x38bdf8);
const BOOST_INNER = new THREE.Color(0xe6f9ff);
const OVERLOAD_OUTER = new THREE.Color(0xef4444);
const FLAME_INNER = new THREE.Color(0xfff0d0);

function tagLayer(g: Geo, layer: number, x: number, y: number, z: number): Geo {
  const n = g.getAttribute('position').count;
  const center = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) center.set([x, y, z], i * 3);
  g.setAttribute('aCenter', new THREE.BufferAttribute(center, 3));
  g.setAttribute('aLayer', new THREE.BufferAttribute(new Float32Array(n).fill(layer), 1));
  return g;
}

function plumeShell(profile: number[][], nozzleR: number, segments: number): Geo {
  const wide = nozzleR / PROFILE_NOZZLE_R;
  // Small nozzles burn shorter, but not in proportion: a stubby flame looks weak
  const long = Math.sqrt(wide);
  const g = new THREE.LatheGeometry(
    profile.map(([r, z]) => new THREE.Vector2(r * wide, z * long)),
    segments
  );
  return g.rotateX(Math.PI / 2);
}

/** Thin crossed slivers; the shader moves them, using the normals as random numbers. */
function emberGeometry(index: number): Geo {
  const a = new THREE.PlaneGeometry(0.035, 0.3).rotateX(Math.PI / 2);
  const b = a.clone().rotateZ(Math.PI / 2);
  const g = mergeGeometries([a, b], false)!;
  a.dispose();
  b.dispose();
  const angle = index * 2.39996;
  const spread = 0.35 + 0.65 * ((index * 0.618) % 1);
  const normals = g.getAttribute('normal');
  for (let i = 0; i < normals.count; i++) {
    normals.setXYZ(i, Math.cos(angle) * spread, Math.sin(angle) * spread, (index * 0.7548) % 1);
  }
  return g;
}

/** One engine's exhaust geometry, in engine space. `frontZ`: where the reverse puff appears. */
export function buildExhaustGeometry(nozzles: readonly NozzleSpec[], frontZ: number): Geo {
  const parts: Geo[] = [];
  const segments = nozzles.length > 1 ? 14 : 20;
  for (const n of nozzles) {
    parts.push(tagLayer(new THREE.RingGeometry(0.001, n.r * 0.95, segments, 1), LAYER_THROAT, n.x, n.y, n.z));
    const uv = parts[parts.length - 1].getAttribute('uv');
    // RingGeometry lists the inner circle first
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0, i < uv.count / 2 ? 0 : 1);
  }
  for (const n of nozzles) {
    parts.push(tagLayer(plumeShell(OUTER_PROFILE, n.r, segments), LAYER_OUTER, n.x, n.y, n.z + 0.03));
  }
  for (const n of nozzles) {
    parts.push(tagLayer(plumeShell(CORE_PROFILE, n.r, segments - 4), LAYER_CORE, n.x, n.y, n.z + 0.03));
  }
  parts.push(tagLayer(new THREE.SphereGeometry(0.4, 10, 8).scale(1, 1, 1.8), LAYER_PUFF, 0, 0, frontZ));
  for (let i = 0; i < EMBERS_PER_ENGINE; i++) {
    const n = nozzles[i % nozzles.length];
    parts.push(tagLayer(emberGeometry(i), LAYER_EMBER, n.x, n.y, n.z));
  }
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error('Rival exhaust layers could not be merged');
  // The shader stretches the flame, so the box of the raw vertices would cull it too early
  merged.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 1), 8);
  return merged;
}

export class RivalExhaust {
  public readonly mesh: THREE.Mesh<Geo, THREE.ShaderMaterial>;
  private readonly outer: THREE.Color;
  private readonly inner: THREE.Color;
  private readonly baseOuter: THREE.Color;
  private readonly baseInner: THREE.Color;

  /** `phase` keeps the two engines of a pod from flickering in step. */
  constructor(geometry: Geo, glow: number, private readonly phase: number) {
    // Team glow colours are pale lamp tints; a flame needs the full-blooded version of the hue
    const hsl = { h: 0, s: 0, l: 0 };
    this.baseOuter = new THREE.Color(glow);
    this.baseOuter.getHSL(hsl);
    this.baseOuter.setHSL(hsl.h, Math.max(0.95, hsl.s), 0.53);
    this.baseInner = this.baseOuter.clone().lerp(FLAME_INNER, 0.78);
    this.outer = this.baseOuter.clone();
    this.inner = this.baseInner.clone();
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: {
        uColorInner: { value: this.inner },
        uColorOuter: { value: this.outer },
        uRadius: { value: 0 },
        uLength: { value: 0 },
        uThroat: { value: 0 },
        uReverse: { value: 0 },
        uEmbers: { value: 0 },
        uTime: { value: 0 },
      },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.renderOrder = 1;
  }

  /** Same response to power, boost, nitro, overload and hull damage as the player's exhaust. */
  public update(t: PodTelemetry, power: number, heat: number, overheated: boolean, elapsed: number): void {
    const u = this.mesh.material.uniforms;
    const time = elapsed + this.phase;
    const nitro = t.nitroActive && !overheated;
    const boost = t.landingBoost;
    const drive = Math.max(0, power, boost * 0.85, nitro ? 1.15 : 0);
    const damage = getHullMalfunctionTier(t.hullIntegrity) / 3;
    const cough = damage > 0 && Math.sin(time * (5 + damage * 6.6)) > 0.92 - damage * 0.14;

    let flicker = 0.92 + Math.sin(time * 283) * 0.1;
    if (t.airborneOverload) flicker *= 0.65 + Math.random() * 0.7;
    if (damage > 0) flicker *= cough ? 0.35 + Math.random() * 0.4 : 1 - damage * 0.25 * Math.random();

    const burning = drive > 0.02;
    u.uLength.value = burning
      ? (0.38 + drive * 1.35) * flicker * (1 + boost * 0.72 + (nitro ? 0.45 : 0))
      : 0;
    u.uRadius.value = burning
      ? (0.72 + Math.min(1.4, drive) * 0.38) * (1 + boost * 0.26 + (nitro ? 0.2 : 0)) * (cough ? 0.82 : 1)
      : 0;
    u.uThroat.value = burning ? (0.75 + drive * 1.45) * flicker : 0.22 + (heat / 100) * 0.6;
    u.uReverse.value = power < -0.05 ? 0.8 + Math.sin(time * 40) * 0.2 : 0;
    u.uEmbers.value = nitro || overheated ? 1 : 0;
    u.uTime.value = time;

    if (t.airborneOverload) {
      this.outer.copy(OVERLOAD_OUTER);
      this.inner.copy(NITRO_INNER);
    } else if (nitro) {
      this.outer.copy(NITRO_OUTER);
      this.inner.copy(NITRO_INNER);
    } else {
      const blue = boost > 0.02 ? Math.min(1, boost * 1.2) : 0;
      this.outer.copy(this.baseOuter).lerp(BOOST_OUTER, blue);
      this.inner.copy(this.baseInner).lerp(BOOST_INNER, blue);
    }
  }
}
