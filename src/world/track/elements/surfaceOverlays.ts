import { addSteam, springHalfWidth, thermalCrust, thermalWater } from './thermalSpring';
import { surfaceFade } from '../surfaceTransitions';
import * as THREE from 'three';
import type { TrackFeature } from '../../../types';
import {
  BIOME_PALETTES,
  getBlackIceTextures,
  getIonConduitTextures,
  getObsidianGlassTextures,
  getRacingRibbonTextures,
  TRACK_FEATURE_COLORS,
} from '../../BiomeTextures';
import {
  getIonConduitCenter,
  getThermalStreamCenter,
  ION_CONDUIT_HALF_WIDTH,
  THERMAL_STREAM_HALF_WIDTH,
} from '../surfaceLanes';
import type { TrackBuilder } from '../../TrackBuilder';
import type { SampledSlice } from '../trackTypes';
import { hash2D, lerp, smooth01 } from '../trackMath';
import {
  DELTA_BANKS,
  DELTA_SURFACE_SEG_M,
  deltaBankPos,
  gapRampHeight,
  GLIDE_LIP_LEN_M,
  glideDeckStart,
  KICKER_LIP_LENGTH_M,
  oneSideOpenSign,
} from '../featureShapes';

/**
 * Painted and animated surface overlays: water/hazard ribbons, black ice, thermal/magma,
 * ion conduit, chicane kerbs, obsidian trench and delta water.
 */
export function buildAnimatedWaterAndHazardRibbons(ctx: TrackBuilder): void {
  buildSingleFeatureRibbon(ctx, 'water_ford', 0.88, -0.02, () =>
    ctx.trackMat(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uDeepColor: { value: new THREE.Color(0x0284c7) },
          uShallowColor: { value: new THREE.Color(0x67e8f9) },
        },
        vertexShader: `
          attribute float shoreline;
          varying float vShore;
          varying vec2 vUv;
          void main() {
            vShore = shoreline;
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          varying float vShore;
          uniform vec3 uDeepColor;
          uniform vec3 uShallowColor;
          varying vec2 vUv;
          void main() {
            float edge = abs(vUv.x * 2.0 - 1.0);
            float waveA = sin(vUv.y * 0.55 - uTime * 3.8 + sin(vUv.x * 8.0) * 1.2);
            float waveB = cos(vUv.y * 0.92 - uTime * 5.2 - vUv.x * 6.0);
            float crest = smoothstep(0.45, 0.95, 0.5 + 0.25 * (waveA + waveB));
            float foam = smoothstep(0.76, 0.98, edge) * (0.65 + 0.35 * waveA);
            vec3 col = mix(uDeepColor, uShallowColor, crest * 0.55 + foam * 0.85);
            float alpha = mix(0.62, 0.88, foam + crest * 0.25) * (1.0 - smoothstep(0.92, 1.0, edge));
            float wash = 0.13 * sin(vUv.x * 17.0 + waveA) + 0.09 * waveB;
            #ifdef SHALLOW_FORD
              float ripples = sin(vUv.x * 72.0 + waveB * 2.0 + 0.85 * vUv.y)
                            * cos(vUv.y * 3.2 - uTime * 2.0 + waveA);
              float swell = smoothstep(0.65, 1.0, ripples);
              col = mix(uDeepColor, uShallowColor, 0.17 + 0.18 * crest + 0.55 * foam + 0.31 * swell);
              alpha *= 0.86 * (1.0 - smoothstep(0.6, 0.99, edge + 0.31 * wash));
            #endif
            alpha *= smoothstep(0.0, 0.94, vShore + wash * vShore * (1.0 - vShore) * 2.0);
            gl_FragColor = vec4(col, alpha);
          }
        `,
      })
    )
  );

  const isAcid = ctx.biome === 'badlands' || ctx.biome === 'starlight';
  buildSingleFeatureRibbon(ctx, 'hazard_pit', 0.4, -0.32, () =>
    ctx.trackMat(
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uCoreColor: { value: new THREE.Color(isAcid ? 0xa3e635 : 0xff5a1f) },
          uCrustColor: { value: new THREE.Color(isAcid ? 0x1a2e05 : 0x2a0f0a) },
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform vec3 uCoreColor;
          uniform vec3 uCrustColor;
          varying vec2 vUv;
          void main() {
            float edge = abs(vUv.x * 2.0 - 1.0);
            float swirl = sin(vUv.y * 0.35 - uTime * 1.8 + sin(vUv.x * 7.0 + uTime * 0.9));
            float veins = smoothstep(-0.15, 0.55, swirl + 0.45 * cos(vUv.y * 0.68 + vUv.x * 9.0 + uTime * 1.4));
            vec3 col = mix(uCrustColor, uCoreColor * 1.55, veins * (1.0 - edge * 0.45));
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      })
    )
  );
}

export function buildSingleFeatureRibbon(
  ctx: TrackBuilder,
  feature: TrackFeature,
  widthFrac: number,
  yOffset: number,
  createMat: () => THREE.ShaderMaterial
): void {
  if (ctx.sculptedWalls && feature === 'water_ford') {
    // Follow the bank on both sides. A flat plane cuts a hard diagonal
    // through the ford on the approach to a pitched or banked turn.
    const out = createOverlayBuilder();
    for (const [start, end] of collectFeatureSpans(ctx, s => s.feature === feature)) {
      appendConformingStrip(ctx, out, start, end, 24, (s, r, rows) => {
        const half = s.canyonWidth * widthFrac * .5;
        return { dLeft: -half, dRight: half, lift: .07, uvMode: 'normalized',
          spanAlpha: surfaceFade(r, rows, ctx.sliceStepM) };
      });
    }
    if (!out.indices.length) return;
    const mat = createMat();
    mat.defines = { SHALLOW_FORD: 1 };
    mat.uniforms.uDeepColor.value.setHex(0x117988);
    mat.uniforms.uShallowColor.value.setHex(0x88ecdf);
    ctx.animatedShaderMaterials.push(mat);
    const mesh = finalizeOverlayMesh(ctx, out, mat, false)!;
    const alpha = out.colors.filter((_, i) => i % 4 === 3);
    mesh.geometry.setAttribute('shoreline', new THREE.Float32BufferAttribute(alpha, 1));
    return;
  }
  const shoreline: number[] = [];
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  let i = 0;
  while (i < ctx.slices.length) {
    if (ctx.slices[i].feature !== feature) {
      i++;
      continue;
    }
    const start = Math.max(0, i - 1);
    while (i < ctx.slices.length && ctx.slices[i].feature === feature) i++;
    const end = Math.min(ctx.slices.length - 1, i);
    if (end - start < 1) continue;

    const baseVert = positions.length / 3;
    const spanRows = end - start + 1;
    for (let r = 0; r < spanRows; r++) {
      const s = ctx.slices[start + r];
      const hw = s.canyonWidth * 0.5 * widthFrac;
      positions.push(
        s.center.x - s.right.x * hw,
        s.center.y + yOffset,
        s.center.z - s.right.z * hw,
        s.center.x + s.right.x * hw,
        s.center.y + yOffset,
        s.center.z + s.right.z * hw
      );
      shoreline.push(1, 1);
      uvs.push(0, s.distance, 1, s.distance);
    }
    for (let r = 0; r < spanRows - 1; r++) {
      const a = baseVert + r * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }

  if (indices.length === 0) return;

  const geo = ctx.trackGeo(new THREE.BufferGeometry());
  geo.setAttribute('shoreline', new THREE.Float32BufferAttribute(shoreline, 1));
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();

  const mat = createMat();
  ctx.animatedShaderMaterials.push(mat);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.matrixAutoUpdate = false;
  ctx.group.add(mesh);
}

/**
 * Builds high-fidelity conforming PBR surface overlays, animated shaders, and crisp
 * lane/kerb markers for material-distinct terrain features so they never rely on coarse
 * per-vertex coloring on the base canyon grid.
 */
export function buildMaterialSurfaceOverlays(ctx: TrackBuilder): void {
  buildBlackIceOverlays(ctx);
  buildThermalAndMagmaOverlays(ctx);
  buildIonConduitOverlays(ctx);
  buildChicaneRibbonOverlays(ctx);
  buildObsidianTrenchOverlays(ctx);
  buildDeltaWaterAndTrackMarkers(ctx);
}

export function createOverlayBuilder(): {
  positions: number[];
  uvs: number[];
  colors: number[];
  indices: number[];
} {
  return { positions: [], uvs: [], colors: [], indices: [] };
}

/**
 * Appends a terrain-conforming quad strip across slices `[startIdx..endIdx]` into `out`,
 * sampling exact ground height via `sampleGround` and encoding per-vertex RGBA colors
 * (alpha used for seamless edge/span feathering via Three.js `USE_COLOR_ALPHA`).
 */
export function appendConformingStrip(
  ctx: TrackBuilder,
  out: { positions: number[]; uvs: number[]; colors: number[]; indices: number[] },
  startIdx: number,
  endIdx: number,
  latSteps: number,
  sampleRow: (
    s: SampledSlice,
    rowIdx: number,
    rowCount: number
  ) => {
    dLeft: number;
    dRight: number;
    lift?: number;
    uvMode?: 'world' | 'normalized';
    uvScale?: number;
    spanAlpha?: number;
    edgeFeatherLeft?: number;
    edgeFeatherRight?: number;
  } | null,
  sampleVert?: (
    s: SampledSlice,
    d: number,
    u: number,
    rowIdx: number,
    baseAlpha: number,
    colOut: THREE.Color
  ) => number
): void {
  const rowCount = endIdx - startIdx + 1;
  if (rowCount < 2) return;
  const cols = latSteps + 1;
  const colScratch = new THREE.Color(1, 1, 1);

  let prevRowBase = -1;
  for (let r = 0; r < rowCount; r++) {
    const s = ctx.slices[startIdx + r];
    const spec = sampleRow(s, r, rowCount);
    if (!spec || Math.abs(spec.dRight - spec.dLeft) < 0.05) {
      prevRowBase = -1;
      continue;
    }

    const lift = spec.lift ?? 0.07;
    const uvMode = spec.uvMode ?? 'world';
    const uvScale = spec.uvScale ?? 14;
    const spanAlpha = spec.spanAlpha ?? 1;
    const featherL = spec.edgeFeatherLeft ?? 0;
    const featherR = spec.edgeFeatherRight ?? 0;
    const dMin = Math.min(spec.dLeft, spec.dRight);
    const dMax = Math.max(spec.dLeft, spec.dRight);

    const curRowBase = out.positions.length / 3;
    for (let c = 0; c < cols; c++) {
      const u = c / latSteps;
      const d = lerp(dMin, dMax, u);
      const wx = s.center.x + s.right.x * d;
      const wz = s.center.z + s.right.z * d;
      const ground = ctx.sampleGround(wx, s.center.y + 20, wz);
      const fallbackY = s.center.y + d * Math.tan(s.bankingRad);
      const wy = (Number.isFinite(ground.groundY) ? ground.groundY : fallbackY) + lift;

      out.positions.push(wx, wy, wz);
      if (uvMode === 'normalized') {
        out.uvs.push(u, s.distance);
      } else {
        out.uvs.push(d / uvScale, s.distance / uvScale);
      }

      let alpha = spanAlpha;
      if (featherL > 0 && u < featherL) {
        alpha *= smooth01(u / featherL);
      }
      if (featherR > 0 && 1 - u < featherR) {
        alpha *= smooth01((1 - u) / featherR);
      }

      colScratch.setRGB(1, 1, 1);
      if (sampleVert) {
        alpha = sampleVert(s, d, u, r, alpha, colScratch);
      }
      out.colors.push(colScratch.r, colScratch.g, colScratch.b, alpha);
    }

    if (prevRowBase >= 0) {
      for (let c = 0; c < latSteps; c++) {
        const a = prevRowBase + c;
        const b = a + 1;
        const dIdx = curRowBase + c;
        const e = dIdx + 1;
        out.indices.push(a, b, dIdx, b, e, dIdx);
      }
    }
    prevRowBase = curRowBase;
  }
}

export function finalizeOverlayMesh(
  ctx: TrackBuilder,
  out: { positions: number[]; uvs: number[]; colors: number[]; indices: number[] },
  mat: THREE.Material,
  receiveShadow = true,
  renderOrder = 1
): THREE.Mesh | null {
  if (out.indices.length === 0) return null;
  const geo = ctx.trackGeo(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(out.positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(out.uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(out.colors, 4));
  geo.setIndex(out.indices);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = receiveShadow;
  mesh.castShadow = false;
  mesh.renderOrder = renderOrder;
  mesh.matrixAutoUpdate = false;
  ctx.group.add(mesh);
  return mesh;
}

/** Collects contiguous slice spans matching `predicate`. */
export function collectFeatureSpans(ctx: TrackBuilder, predicate: (s: SampledSlice) => boolean): Array<[number, number]> {
  const spans: Array<[number, number]> = [];
  let i = 0;
  while (i < ctx.slices.length) {
    if (!predicate(ctx.slices[i])) {
      i++;
      continue;
    }
    const start = i;
    while (i < ctx.slices.length && predicate(ctx.slices[i])) i++;
    const end = i - 1;
    if (end > start) spans.push([start, end]);
  }
  return spans;
}

/** Crisp repeating motorsport kerb shader (alternating weathered biome-accent & light stone blocks). */
export function createPaintedKerbMaterial(ctx: TrackBuilder, accentHex: number, lightHex: number, periodM = 6.0): THREE.ShaderMaterial {
  return ctx.trackMat(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: true,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -6,
      uniforms: {
        ...THREE.UniformsLib.fog,
        uAccent: { value: new THREE.Color(accentHex) },
        uLight: { value: new THREE.Color(lightHex) },
        uPeriod: { value: periodM },
      },
      vertexShader: `
        #include <fog_pars_vertex>
        attribute vec4 color;
        varying vec2 vUv;
        varying vec4 vCol;
        void main() {
          vUv = uv;
          vCol = color;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }
      `,
      fragmentShader: `
        #include <fog_pars_fragment>
        uniform vec3 uAccent;
        uniform vec3 uLight;
        uniform float uPeriod;
        varying vec2 vUv;
        varying vec4 vCol;
        void main() {
          float phase = fract(vUv.y / uPeriod);
          float stripe = smoothstep(0.47, 0.50, phase) * (1.0 - smoothstep(0.97, 1.0, phase));
          vec3 base = mix(uAccent, uLight, stripe);
          // Subtle beveled kerb ribs and edge shading
          float across = abs(vUv.x * 2.0 - 1.0);
          float bevel = 1.0 - 0.18 * smoothstep(0.55, 1.0, across);
          float grit = 0.94 + 0.06 * sin(vUv.y * 5.2 + vUv.x * 19.0);
          float edgeAlpha = (1.0 - smoothstep(0.84, 1.0, across)) * vCol.a;
          gl_FragColor = vec4(base * bevel * grit * vCol.rgb * 0.86, edgeAlpha * 0.88);
          #include <fog_fragment>
        }
      `,
    })
  );
}

/** Animated glowing volcanic magma fissure shader (matches older hazard_pit aesthetic, with fog). */
export function createMagmaFissureMaterial(ctx: TrackBuilder, isWall = false): THREE.ShaderMaterial {
  const isAcid = ctx.biome === 'badlands' || ctx.biome === 'starlight';
  const coreColor = isAcid ? 0xa3e635 : 0xff5a1f;
  const hotColor = isAcid ? 0xd9f99d : 0xfbbf24;
  const crustColor = isAcid ? 0x1a2e05 : 0x1c0b08;
  const mat = ctx.trackMat(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: true,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
      uniforms: {
        ...THREE.UniformsLib.fog,
        uTime: { value: 0 },
        uCoreColor: { value: new THREE.Color(coreColor) },
        uHotColor: { value: new THREE.Color(hotColor) },
        uCrustColor: { value: new THREE.Color(crustColor) },
        uWallMode: { value: isWall ? 1.0 : 0.0 },
      },
      vertexShader: `
        #include <fog_pars_vertex>
        attribute vec4 color;
        varying vec2 vUv;
        varying vec4 vCol;
        void main() {
          vUv = uv;
          vCol = color;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }
      `,
      fragmentShader: ctx.sculptedWalls && ctx.biome === 'volcanic' && !isWall ? thermalCrust : `
        #include <fog_pars_fragment>
        uniform float uTime;
        uniform vec3 uCoreColor;
        uniform vec3 uHotColor;
        uniform vec3 uCrustColor;
        uniform float uWallMode;
        varying vec2 vUv;
        varying vec4 vCol;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
            mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        void main() {
          vec2 p = vUv * (uWallMode > 0.5 ? vec2(2.8, 1.9) : vec2(2.2, 2.2));
          float warp = noise2(p * 1.4 + vec2(0.0, uTime * 0.06)) * 1.85;
          float ridgeA = 1.0 - abs(sin(p.x * 2.4 + warp * 2.4 + sin(p.y * 1.7)));
          float ridgeB = 1.0 - abs(sin(p.y * 2.1 - warp * 2.2 + cos(p.x * 1.9)));
          float crackA = pow(max(0.0, ridgeA), 7.5);
          float crackB = pow(max(0.0, ridgeB), 8.5);
          float cracks = clamp(max(crackA, crackB) + crackA * crackB * 0.75, 0.0, 1.0);
          float pulse = 0.84 + 0.16 * sin(uTime * 2.1 + p.y * 1.3 + warp * 3.0);

          float halo = smoothstep(0.10, 0.52, cracks);
          float hotCore = smoothstep(0.58, 0.94, cracks);
          vec3 col = mix(uCrustColor, uCoreColor * 1.45 * pulse, halo);
          col = mix(col, uHotColor * 1.85 * pulse, hotCore);

          // Subtle dark charred rock crust around glowing magma fissures
          float alpha = clamp(halo * 0.95 + 0.22 * smoothstep(0.03, 0.25, cracks), 0.0, 0.96) * vCol.a;
          gl_FragColor = vec4(col, alpha);
          #include <fog_fragment>
        }
      `,
    })
  );
  ctx.animatedShaderMaterials.push(mat);
  return mat;
}

/**
 * Glassy Black Ice overlays (`ice_sheet`, `split_grip_curve` inside half, `ice_bridge`),
 * plus high-grip dressed outer basalt & crisp center seam on `split_grip_curve`.
 */
export function buildBlackIceOverlays(ctx: TrackBuilder): void {
  const iceOut = createOverlayBuilder();
  const basaltOut = createOverlayBuilder();
  const seamOut = createOverlayBuilder();
  const pal = BIOME_PALETTES[ctx.biome];

  // 1. Full Black Ice Sheets
  for (const [start, end] of collectFeatureSpans(ctx, (s) => s.feature === 'ice_sheet')) {
    appendConformingStrip(ctx, iceOut, start, end, 10, (s, r, rows) => {
      const halfW = s.canyonWidth * 0.5;
      const spanFade = Math.min(smooth01(r / 2.5), smooth01((rows - 1 - r) / 2.5));
      return {
        dLeft: -halfW * 0.95,
        dRight: halfW * 0.95,
        lift: 0.07,
        uvScale: 13,
        spanAlpha: spanFade,
        edgeFeatherLeft: 0.12,
        edgeFeatherRight: 0.12,
      };
    });
  }

  // 2. Ice Bridge spans (crisp full-deck glassy ice)
  for (const [start, end] of collectFeatureSpans(ctx, (s) => s.variant === 'ice_bridge')) {
    appendConformingStrip(ctx, iceOut, start, end, 6, (s, r, rows) => {
      const halfW = s.canyonWidth * 0.5;
      const spanFade = Math.min(smooth01(r / 1.5), smooth01((rows - 1 - r) / 1.5));
      return {
        dLeft: -halfW * 0.96,
        dRight: halfW * 0.96,
        lift: 0.07,
        uvScale: 11,
        spanAlpha: spanFade,
        edgeFeatherLeft: 0.04,
        edgeFeatherRight: 0.04,
      };
    });
  }

  // 3. Split-Grip Curve: glassy black ice inside half + dark high-grip basalt outside half + crisp divider
  for (const [start, end] of collectFeatureSpans(ctx, (s) => s.feature === 'split_grip_curve')) {
    const iceSide = ctx.slices[start].featSign ?? 1;
    appendConformingStrip(ctx, iceOut, start, end, 6, (s, r, rows) => {
      const halfW = s.canyonWidth * 0.5;
      const spanFade = Math.min(smooth01(r / 2.5), smooth01((rows - 1 - r) / 2.5));
      return {
        dLeft: iceSide > 0 ? 0.1 : -halfW * 0.95,
        dRight: iceSide > 0 ? halfW * 0.95 : -0.1,
        lift: 0.08,
        uvScale: 12,
        spanAlpha: spanFade,
        edgeFeatherLeft: iceSide > 0 ? 0.02 : 0.14,
        edgeFeatherRight: iceSide > 0 ? 0.14 : 0.02,
      };
    });

    appendConformingStrip(ctx, basaltOut, start, end, 6, (s, r, rows) => {
      const halfW = s.canyonWidth * 0.5;
      const spanFade = Math.min(smooth01(r / 2.5), smooth01((rows - 1 - r) / 2.5));
      return {
        dLeft: iceSide > 0 ? -halfW * 0.95 : 0.1,
        dRight: iceSide > 0 ? -0.1 : halfW * 0.95,
        lift: 0.07,
        uvScale: 9,
        spanAlpha: spanFade,
        edgeFeatherLeft: iceSide > 0 ? 0.14 : 0.02,
        edgeFeatherRight: iceSide > 0 ? 0.02 : 0.14,
      };
    });

    appendConformingStrip(ctx, seamOut, start, end, 2, (_s, r, rows) => {
      const spanFade = Math.min(smooth01(r / 2.0), smooth01((rows - 1 - r) / 2.0));
      return {
        dLeft: -0.42,
        dRight: 0.42,
        lift: 0.12,
        uvMode: 'normalized',
        spanAlpha: spanFade,
      };
    });
  }

  if (iceOut.indices.length > 0) {
    const iceTex = getBlackIceTextures();
    const iceMat = ctx.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b7aa8,
        vertexColors: true,
        map: iceTex.map,
        roughnessMap: iceTex.roughnessMap,
        bumpMap: iceTex.bumpMap,
        bumpScale: 0.2,
        roughness: 0.34,
        metalness: 0.28,
        envMapIntensity: 1.55,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -4,
      })
    );
    finalizeOverlayMesh(ctx, iceOut, iceMat, true, 1);
  }

  if (basaltOut.indices.length > 0) {
    const ribTex = getRacingRibbonTextures();
    const basaltColor = new THREE.Color(pal.groove).lerp(new THREE.Color(TRACK_FEATURE_COLORS.hazardLedge), 0.45);
    const basaltMat = ctx.trackMat(
      new THREE.MeshStandardMaterial({
        color: basaltColor,
        vertexColors: true,
        map: ribTex.map,
        roughnessMap: ribTex.roughnessMap,
        bumpMap: ribTex.bumpMap,
        bumpScale: 0.36,
        roughness: 0.72,
        metalness: 0.1,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -4,
      })
    );
    finalizeOverlayMesh(ctx, basaltOut, basaltMat, true, 1);
  }

  if (seamOut.indices.length > 0) {
    const seamLight = new THREE.Color(pal.rim).lerp(new THREE.Color(0xcbd5e1), 0.45);
    const seamMat = createPaintedKerbMaterial(ctx, pal.accentEmissive, seamLight.getHex(), 8.0);
    finalizeOverlayMesh(ctx, seamOut, seamMat, false, 2);
  }
}

/**
 * Animated cooling stream ribbon & glowing volcanic magma fissure overlays for
 * `thermal_stream`, `vent_floor`, and `magma_wall_bend`.
 */
export function buildThermalAndMagmaOverlays(ctx: TrackBuilder): void {
  const spring = ctx.sculptedWalls && ctx.biome === 'volcanic';
  const streamOut = createOverlayBuilder();
  const magmaFloorOut = createOverlayBuilder();

  // 1. Thermal Stream: meandering animated water ribbon + flanking glowing magma crust
  for (const [start, end] of collectFeatureSpans(ctx, (s) => s.feature === 'thermal_stream')) {
    if (spring) addSteam(ctx, start, end);
    const width = spring ? springHalfWidth : THERMAL_STREAM_HALF_WIDTH + .35;
    appendConformingStrip(ctx, streamOut, start, end, spring ? 12 : 6, (s, r, rows) => {
      const halfW = s.canyonWidth * 0.5;
      const streamC = getThermalStreamCenter(s.distance, halfW);
      const spanFade = ctx.sculptedWalls ? surfaceFade(r, rows, ctx.sliceStepM)
        : Math.min(smooth01(r / 2.5), smooth01((rows - 1 - r) / 2.5));
      return {
        dLeft: streamC - width,
        dRight: streamC + width,
        lift: 0.14,
        uvMode: 'normalized',
        spanAlpha: spanFade,
      };
    });

    for (const side of [-1, 1] as const) {
      appendConformingStrip(ctx, magmaFloorOut, start, end, 5, (s, r, rows) => {
        const halfW = s.canyonWidth * 0.5;
        const streamC = getThermalStreamCenter(s.distance, halfW);
        const spanFade = ctx.sculptedWalls ? surfaceFade(r, rows, ctx.sliceStepM)
          : Math.min(smooth01(r / 3.0), smooth01((rows - 1 - r) / 3.0));
        const dLeft = side < 0 ? -halfW * 0.94 : streamC + THERMAL_STREAM_HALF_WIDTH + 0.8;
        const dRight = side < 0 ? streamC - THERMAL_STREAM_HALF_WIDTH - 0.8 : halfW * 0.94;
        if (dRight - dLeft < 1.5) return null;
        return {
          dLeft,
          dRight,
          lift: 0.08,
          uvScale: 12,
          spanAlpha: spanFade,
          edgeFeatherLeft: 0.18,
          edgeFeatherRight: 0.18,
        };
      });
    }
  }

  // 2. Vent Floor: glowing magma fissure flats
  for (const [start, end] of collectFeatureSpans(ctx, (s) => s.feature === 'vent_floor')) {
    appendConformingStrip(ctx, magmaFloorOut, start, end, 8, (s, r, rows) => {
      const halfW = s.canyonWidth * 0.5;
      const spanFade = Math.min(smooth01(r / 3.0), smooth01((rows - 1 - r) / 3.0));
      return {
        dLeft: -halfW * 0.92,
        dRight: halfW * 0.92,
        lift: 0.08,
        uvScale: 12,
        spanAlpha: spanFade,
        edgeFeatherLeft: 0.14,
        edgeFeatherRight: 0.14,
      };
    });
  }

  if (streamOut.indices.length > 0) {
    const streamMat = ctx.trackMat(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: true,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -6,
        uniforms: {
          ...THREE.UniformsLib.fog,
          uTime: { value: 0 },
          uDeepColor: { value: new THREE.Color(0x0284c7) },
          uShallowColor: { value: new THREE.Color(0x67e8f9) },
        },
        vertexShader: `
          #include <fog_pars_vertex>
          attribute vec4 color;
          varying vec2 vUv;
          varying vec4 vCol;
          void main() {
            vUv = uv;
            vCol = color;
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * mvPosition;
            #include <fog_vertex>
          }
        `,
        fragmentShader: spring ? thermalWater : `
          #include <fog_pars_fragment>
          uniform float uTime;
          uniform vec3 uDeepColor;
          uniform vec3 uShallowColor;
          varying vec2 vUv;
          varying vec4 vCol;
          void main() {
            float edge = abs(vUv.x * 2.0 - 1.0);
            float w1 = sin(vUv.y * 0.42 - uTime * 3.8 + sin(vUv.x * 9.0 + vUv.y * 0.14) * 1.4);
            float w2 = cos(vUv.y * 0.86 - uTime * 5.1 - cos(vUv.x * 13.0 - vUv.y * 0.22) * 1.1);
            float w3 = sin((vUv.y * 1.65 + vUv.x * 11.0) - uTime * 6.4);
            float ripple = 0.5 + 0.22 * w1 + 0.18 * w2 + 0.10 * w3;
            float crest = smoothstep(0.54, 0.94, ripple);
            float foam = smoothstep(0.70, 0.96, edge) * (0.58 + 0.42 * (0.5 + 0.5 * w1));
            vec3 col = mix(uDeepColor, uShallowColor, crest * 0.36 + foam * 0.78);
            float alpha = mix(0.62, 0.88, foam + crest * 0.18) * (1.0 - smoothstep(0.86, 1.0, edge)) * vCol.a;
            gl_FragColor = vec4(col, alpha);
            #include <fog_fragment>
          }
        `,
      })
    );
    ctx.animatedShaderMaterials.push(streamMat);
    finalizeOverlayMesh(ctx, streamOut, streamMat, false, 2);
  }

  if (magmaFloorOut.indices.length > 0) {
    finalizeOverlayMesh(ctx, magmaFloorOut, createMagmaFissureMaterial(ctx, false), false, 1);
  }

  // 3. Magma Wall Bend: rich, clip-free molten lava cliff face matching hazard_pit's swirling magma
  //    plus soft warm molten bounce-glow along the adjacent basalt floor edge.
  const magmaWallOut = createOverlayBuilder();
  const magmaFloorGlowOut = createOverlayBuilder();
  for (const [start, end] of collectFeatureSpans(ctx, (s) => s.feature === 'magma_wall_bend')) {
    const magmaSide = ctx.slices[start].featSign ?? 1;
    const latSteps = 22;
    const cols = latSteps + 1;
    const rows = end - start + 1;
    const baseVert = magmaWallOut.positions.length / 3;

    for (let r = 0; r < rows; r++) {
      const s = ctx.slices[start + r];
      const halfW = s.canyonWidth * 0.5;
      const spanFade = Math.min(smooth01(r / 2.5), smooth01((rows - 1 - r) / 2.5));
      for (let c = 0; c < cols; c++) {
        const u = c / latSteps; // 0 = wall base crease, 1.0 = upper cliff rim
        const wallOff = lerp(-0.35, 22.5, u);
        const d = magmaSide * (halfW + wallOff);
        const wx = s.center.x + s.right.x * d;
        const wz = s.center.z + s.right.z * d;
        const g = ctx.sampleGround(wx, s.center.y + 44, wz);
        const baseY = Number.isFinite(g.groundY) ? g.groundY : s.center.y;
        // Push cleanly outward along the true terrain surface normal so cliff triangles never clip through
        const liftScale = 0.44;
        const pushIn = -magmaSide * 0.16 * smooth01((wallOff + 0.35) / 2.5);
        const px = wx + g.normal.x * liftScale + s.right.x * pushIn;
        const py = baseY + g.normal.y * liftScale;
        const pz = wz + g.normal.z * liftScale + s.right.z * pushIn;

        magmaWallOut.positions.push(px, py, pz);
        // Same UV convention as hazard_pit (0..1 across width/height, s.distance along track)
        magmaWallOut.uvs.push(u, s.distance);
        const edgeFade = smooth01(u / 0.06) * (1 - smooth01((u - 0.88) / 0.12));
        magmaWallOut.colors.push(1, 1, 1, spanFade * edgeFade);
      }
    }

    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < latSteps; c++) {
        const a = baseVert + r * cols + c;
        const b = a + 1;
        const dIdx = baseVert + (r + 1) * cols + c;
        const e = dIdx + 1;
        if (magmaSide > 0) {
          magmaWallOut.indices.push(a, b, dIdx, b, e, dIdx);
        } else {
          magmaWallOut.indices.push(a, dIdx, b, b, dIdx, e);
        }
      }
    }

    // Soft warm bounce-light glow along the floor beside the blazing magma wall
    appendConformingStrip(ctx, magmaFloorGlowOut, start, end, 4, (s, r, totalRows) => {
      const halfW = s.canyonWidth * 0.5;
      const spanFade = Math.min(smooth01(r / 3.0), smooth01((totalRows - 1 - r) / 3.0));
      return {
        dLeft: magmaSide > 0 ? halfW - 4.2 : -halfW - 0.3,
        dRight: magmaSide > 0 ? halfW + 0.3 : -halfW + 4.2,
        lift: 0.12,
        uvMode: 'normalized',
        spanAlpha: spanFade,
        edgeFeatherLeft: magmaSide > 0 ? 0.92 : 0.05,
        edgeFeatherRight: magmaSide > 0 ? 0.05 : 0.92,
      };
    });
  }

  if (magmaWallOut.indices.length > 0) {
    const wallMat = ctx.trackMat(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: true,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -8,
        uniforms: {
          ...THREE.UniformsLib.fog,
          uTime: { value: 0 },
          uCrustColor: { value: new THREE.Color(0x1f0a07) },
          uCrimsonColor: { value: new THREE.Color(0xc2270f) },
          uCoreColor: { value: new THREE.Color(0xff5a1f) },
          uHotColor: { value: new THREE.Color(0xfde047) },
        },
        vertexShader: `
          #include <fog_pars_vertex>
          attribute vec4 color;
          varying vec2 vUv;
          varying vec4 vCol;
          void main() {
            vUv = uv;
            vCol = color;
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * mvPosition;
            #include <fog_vertex>
          }
        `,
        fragmentShader: `
          #include <fog_pars_fragment>
          uniform float uTime;
          uniform vec3 uCrustColor;
          uniform vec3 uCrimsonColor;
          uniform vec3 uCoreColor;
          uniform vec3 uHotColor;
          varying vec2 vUv;
          varying vec4 vCol;

          float hash21(vec2 p) {
            p = fract(p * vec2(127.1, 311.7));
            p += dot(p, p + 34.5);
            return fract(p.x * p.y);
          }

          float noise2(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
              mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
              f.y
            );
          }

          void main() {
            float edge = abs(vUv.x * 2.0 - 1.0);
            // Core swirling magma pattern matching hazard_pit, plus downward gravity cascades along cliff height (vUv.x)
            float flowX = vUv.x + uTime * 0.055;
            float swirl = sin(vUv.y * 0.35 - uTime * 1.65 + sin(flowX * 7.0 + uTime * 0.85));
            float veins = smoothstep(-0.18, 0.56, swirl + 0.46 * cos(vUv.y * 0.68 + flowX * 9.0 + uTime * 1.35));

            // Secondary downward-dripping lava streams & rocky volcanic crust grain
            float grain = noise2(vec2(vUv.x * 11.0 + uTime * 0.25, vUv.y * 0.55));
            float fineGrain = noise2(vec2(vUv.x * 24.0 + uTime * 0.45, vUv.y * 1.35));
            float drip = sin(vUv.y * 0.95 + grain * 3.2) * 0.5 + 0.5;
            float cascade = smoothstep(0.62, 0.94, drip) * (0.45 + 0.55 * sin(vUv.x * 12.0 + uTime * 2.8 + vUv.y * 0.25) * 0.5 + 0.25);

            float heat = clamp(veins * (1.0 - edge * 0.35) + cascade * 0.32 + (grain - 0.5) * 0.18, 0.0, 1.0);
            float pulse = 0.92 + 0.10 * sin(uTime * 2.4 + vUv.y * 0.4 + grain * 4.0);

            // Rich 4-stage thermal palette: textured basalt crust -> crimson -> hazard_pit molten orange -> incandescent yellow core
            vec3 crust = uCrustColor * (0.72 + 0.55 * fineGrain);
            vec3 col = mix(crust, uCrimsonColor * 1.15, smoothstep(0.14, 0.42, heat));
            col = mix(col, uCoreColor * 1.55 * pulse, smoothstep(0.38, 0.72, heat));
            col = mix(col, uHotColor * 1.80 * pulse, smoothstep(0.76, 0.97, heat));

            gl_FragColor = vec4(col, vCol.a);
            #include <fog_fragment>
          }
        `,
      })
    );
    ctx.animatedShaderMaterials.push(wallMat);
    finalizeOverlayMesh(ctx, magmaWallOut, wallMat, false, 2);
  }

  if (magmaFloorGlowOut.indices.length > 0) {
    const glowMat = ctx.trackMat(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: true,
        blending: THREE.AdditiveBlending,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -6,
        uniforms: {
          ...THREE.UniformsLib.fog,
          uTime: { value: 0 },
          uGlowColor: { value: new THREE.Color(0xff5a1f) },
        },
        vertexShader: `
          #include <fog_pars_vertex>
          attribute vec4 color;
          varying vec2 vUv;
          varying vec4 vCol;
          void main() {
            vUv = uv;
            vCol = color;
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * mvPosition;
            #include <fog_vertex>
          }
        `,
        fragmentShader: `
          #include <fog_pars_fragment>
          uniform float uTime;
          uniform vec3 uGlowColor;
          varying vec2 vUv;
          varying vec4 vCol;
          void main() {
            float flicker = 0.82 + 0.18 * sin(uTime * 2.6 + vUv.y * 0.45);
            gl_FragColor = vec4(uGlowColor * flicker, vCol.a * 0.36);
            #include <fog_fragment>
          }
        `,
      })
    );
    ctx.animatedShaderMaterials.push(glowMat);
    finalizeOverlayMesh(ctx, magmaFloorGlowOut, glowMat, false, 3);
  }
}

/**
 * Weathered conductive-slate induction bed for `ion_conduit`:
 * softly feathered satin-metallic mineral strip blended into the surrounding lunar regolith
 * with a restrained, gently forward-flowing ionized shimmer (no arrows or sharp side rails).
 */
export function buildIonConduitOverlays(ctx: TrackBuilder): void {
  const deckOut = createOverlayBuilder();
  const shimmerOut = createOverlayBuilder();
  const deckHalfW = ION_CONDUIT_HALF_WIDTH + 1.15;
  const shimmerHalfW = ION_CONDUIT_HALF_WIDTH + 0.5;

  for (const [start, end] of collectFeatureSpans(ctx, (s) => s.feature === 'ion_conduit')) {
    appendConformingStrip(
      ctx,
      deckOut,
      start,
      end,
      12,
      (s, r, rows) => {
        const halfW = s.canyonWidth * 0.5;
        const railC = getIonConduitCenter(s.distance, halfW);
        const spanFade = ctx.sculptedWalls ? surfaceFade(r, rows, ctx.sliceStepM)
          : Math.min(smooth01(r / 3.5), smooth01((rows - 1 - r) / 3.5));
        return {
          dLeft: railC - deckHalfW,
          dRight: railC + deckHalfW,
          lift: 0.07,
          uvScale: 8.5,
          spanAlpha: spanFade,
        };
      },
      (s, _d, u, _rowIdx, baseAlpha) => {
        const edgeDist = Math.min(u, 1 - u);
        // Organic lunar-dust drift along the strip shoulders so the border never looks razor-cut
        const sidePhase = u < 0.5 ? 0.0 : 2.35;
        const drift =
          0.03 * Math.sin(s.distance * 0.085 + sidePhase) +
          0.02 * Math.cos(s.distance * 0.21 - sidePhase * 0.7);
        const softShoulder = smooth01((edgeDist - 0.02 + drift) / 0.24);
        const outerClamp = smooth01(edgeDist / 0.06);
        return baseAlpha * softShoulder * outerClamp;
      }
    );

    appendConformingStrip(ctx, shimmerOut, start, end, 8, (s, r, rows) => {
      const halfW = s.canyonWidth * 0.5;
      const railC = getIonConduitCenter(s.distance, halfW);
      const spanFade = ctx.sculptedWalls ? surfaceFade(r, rows, ctx.sliceStepM)
          : Math.min(smooth01(r / 3.5), smooth01((rows - 1 - r) / 3.5));
      return {
        dLeft: railC - shimmerHalfW,
        dRight: railC + shimmerHalfW,
        lift: 0.11,
        uvMode: 'normalized',
        spanAlpha: spanFade,
      };
    });
  }

  if (deckOut.indices.length > 0) {
    const conduitTex = getIonConduitTextures();
    const deckMat = ctx.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x323b54,
        vertexColors: true,
        map: conduitTex.map,
        roughnessMap: conduitTex.roughnessMap,
        bumpMap: conduitTex.bumpMap,
        bumpScale: 0.22,
        emissive: 0x1a2238,
        emissiveIntensity: 0.07,
        roughness: 0.42,
        metalness: 0.54,
        envMapIntensity: 1.25,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -4,
      })
    );
    finalizeOverlayMesh(ctx, deckOut, deckMat, true, 1);
  }

  if (shimmerOut.indices.length > 0) {
    const shimmerMat = ctx.trackMat(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: true,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -6,
        uniforms: {
          ...THREE.UniformsLib.fog,
          uTime: { value: 0 },
          uBaseTint: { value: new THREE.Color(0x4b587c) },
          uSheenTint: { value: new THREE.Color(0x8fa3c9) },
        },
        vertexShader: `
          #include <fog_pars_vertex>
          attribute vec4 color;
          varying vec2 vUv;
          varying vec4 vCol;
          void main() {
            vUv = uv;
            vCol = color;
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * mvPosition;
            #include <fog_vertex>
          }
        `,
        fragmentShader: `
          #include <fog_pars_fragment>
          uniform float uTime;
          uniform vec3 uBaseTint;
          uniform vec3 uSheenTint;
          varying vec2 vUv;
          varying vec4 vCol;

          float hash21(vec2 p) {
            p = fract(p * vec2(127.1, 311.7));
            p += dot(p, p + 34.23);
            return fract(p.x * p.y);
          }

          float noise2(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
              mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
              f.y
            );
          }

          void main() {
            float x = abs(vUv.x * 2.0 - 1.0);
            float edgeNoise = (noise2(vec2(vUv.x * 3.5, vUv.y * 0.16)) - 0.5) * 0.22;
            float lateralMask = 1.0 - smoothstep(0.26, 0.86, x + edgeNoise);

            // Subtle forward-flowing mineral/ion shimmer (zero arrows, ~7.5-8.5 m/s like water current)
            float n1 = noise2(vec2(vUv.x * 5.2, vUv.y * 0.14 - uTime * 1.15));
            float n2 = noise2(vec2(vUv.x * 9.5 + 4.1, vUv.y * 0.22 - uTime * 1.65));
            float warp = (n1 - 0.5) * 0.26 + (n2 - 0.5) * 0.14;

            // Soft undulating longitudinal ion-flux veins flowing gently forward along the recessed bed
            float veins = 0.5 + 0.5 * cos((vUv.x * 2.0 - 1.0 + warp) * 9.424778);
            veins = smoothstep(0.52, 0.96, veins);

            // Gentle forward-drifting shimmer modulation
            float flow = 0.65 + 0.35 * sin(vUv.y * 0.20 - uTime * 1.65 + n1 * 1.2)
              * (0.75 + 0.25 * cos(vUv.y * 0.11 - uTime * 0.85));
            float coreVeil = exp(-x * x * 3.2) * (0.45 + 0.55 * n1);

            float highlight = clamp(veins * flow * 0.55 + coreVeil * 0.45, 0.0, 1.0);
            vec3 col = mix(uBaseTint, uSheenTint, highlight);
            float alpha = (0.14 * coreVeil + 0.24 * veins * flow) * lateralMask * vCol.a;
            gl_FragColor = vec4(col, alpha);
            #include <fog_fragment>
          }
        `,
      })
    );
    ctx.animatedShaderMaterials.push(shimmerMat);
    finalizeOverlayMesh(ctx, shimmerOut, shimmerMat, false, 2);
  }
}

/**
 * Smooth firm S-chicane racing ribbon and crisp repeating rumble kerbs along the steep 20m walls
 * of `chicane_apron` (no gravel).
 */
export function buildChicaneRibbonOverlays(ctx: TrackBuilder): void {
  const ribbonOut = createOverlayBuilder();
  const kerbOut = createOverlayBuilder();
  const pal = BIOME_PALETTES[ctx.biome];

  for (const [start, end] of collectFeatureSpans(ctx, (s) => s.feature === 'chicane_apron')) {
    appendConformingStrip(ctx, ribbonOut, start, end, 8, (s, r, rows) => {
      const halfW = s.canyonWidth * 0.5;
      const spanFade = Math.min(smooth01(r / 2.5), smooth01((rows - 1 - r) / 2.5));
      return {
        dLeft: -halfW + 0.25,
        dRight: halfW - 0.25,
        lift: 0.14,
        uvScale: 9,
        spanAlpha: spanFade,
        edgeFeatherLeft: 0.04,
        edgeFeatherRight: 0.04,
      };
    });

    for (const side of [-1, 1] as const) {
      appendConformingStrip(ctx, kerbOut, start, end, 2, (s, r, rows) => {
        const halfW = s.canyonWidth * 0.5;
        const kerbC = side * (halfW - 0.55);
        const spanFade = Math.min(smooth01(r / 2.0), smooth01((rows - 1 - r) / 2.0));
        return {
          dLeft: kerbC - 0.55,
          dRight: kerbC + 0.55,
          lift: 0.18,
          uvMode: 'normalized',
          spanAlpha: spanFade,
        };
      });
    }
  }

  if (ribbonOut.indices.length > 0) {
    const ribTex = getRacingRibbonTextures();
    const ribColor = new THREE.Color(pal.groove).lerp(new THREE.Color(TRACK_FEATURE_COLORS.bridgeDeck), 0.38);
    const ribMat = ctx.trackMat(
      new THREE.MeshStandardMaterial({
        color: ribColor,
        vertexColors: true,
        map: ribTex.map,
        roughnessMap: ribTex.roughnessMap,
        bumpMap: ribTex.bumpMap,
        bumpScale: 0.32,
        roughness: 0.66,
        metalness: 0.14,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -4,
      })
    );
    finalizeOverlayMesh(ctx, ribbonOut, ribMat, true, 2);
  }

  if (kerbOut.indices.length > 0) {
    const kerbAccent = new THREE.Color(TRACK_FEATURE_COLORS.cliffRim).lerp(new THREE.Color(pal.sandstone), 0.22);
    const kerbLight = new THREE.Color(pal.rim).lerp(new THREE.Color(0xe2e8f0), 0.55);
    const kerbMat = createPaintedKerbMaterial(ctx, kerbAccent.getHex(), kerbLight.getHex(), 6.5);
    finalizeOverlayMesh(ctx, kerbOut, kerbMat, false, 3);
  }
}

/**
 * Glossy volcanic-glass obsidian floor & crisp continuous luminous starlight edge strips
 * for `obsidian_trench`.
 */
export function buildObsidianTrenchOverlays(ctx: TrackBuilder): void {
  const floorOut = createOverlayBuilder();
  const edgeOut = createOverlayBuilder();

  for (const [start, end] of collectFeatureSpans(ctx, (s) => s.feature === 'obsidian_trench')) {
    appendConformingStrip(ctx, floorOut, start, end, 8, (s, r, rows) => {
      const halfW = s.canyonWidth * 0.5;
      const spanFade = Math.min(smooth01(r / 2.5), smooth01((rows - 1 - r) / 2.5));
      return {
        dLeft: -halfW * 0.94,
        dRight: halfW * 0.94,
        lift: 0.07,
        uvScale: 13,
        spanAlpha: spanFade,
        edgeFeatherLeft: 0.1,
        edgeFeatherRight: 0.1,
      };
    });

    for (const side of [-1, 1] as const) {
      appendConformingStrip(ctx, edgeOut, start, end, 2, (s, r, rows) => {
        const halfW = s.canyonWidth * 0.5;
        const edgeC = side * (halfW - 0.65);
        const spanFade = Math.min(smooth01(r / 2.0), smooth01((rows - 1 - r) / 2.0));
        return {
          dLeft: edgeC - 0.34,
          dRight: edgeC + 0.34,
          lift: 0.12,
          uvMode: 'normalized',
          spanAlpha: spanFade,
        };
      });
    }
  }

  if (floorOut.indices.length > 0) {
    const obsTex = getObsidianGlassTextures();
    const obsMat = ctx.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x161c32,
        vertexColors: true,
        map: obsTex.map,
        roughnessMap: obsTex.roughnessMap,
        bumpMap: obsTex.bumpMap,
        bumpScale: 0.25,
        roughness: 0.28,
        metalness: 0.38,
        envMapIntensity: 1.6,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -4,
      })
    );
    finalizeOverlayMesh(ctx, floorOut, obsMat, true, 1);
  }

  if (edgeOut.indices.length > 0) {
    const edgeMat = ctx.trackMat(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: true,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -6,
        uniforms: {
          ...THREE.UniformsLib.fog,
          uTime: { value: 0 },
          uColorA: { value: new THREE.Color(0x818cf8) },
          uColorB: { value: new THREE.Color(0x38bdf8) },
        },
        vertexShader: `
          #include <fog_pars_vertex>
          attribute vec4 color;
          varying vec2 vUv;
          varying vec4 vCol;
          void main() {
            vUv = uv;
            vCol = color;
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * mvPosition;
            #include <fog_vertex>
          }
        `,
        fragmentShader: `
          #include <fog_pars_fragment>
          uniform float uTime;
          uniform vec3 uColorA;
          uniform vec3 uColorB;
          varying vec2 vUv;
          varying vec4 vCol;
          void main() {
            float across = abs(vUv.x * 2.0 - 1.0);
            float core = exp(-across * across * 4.5);
            float dash = 0.55 + 0.45 * sin(vUv.y * 0.42 - uTime * 3.0);
            vec3 col = mix(uColorA, uColorB, 0.35 + 0.35 * dash) * (1.25 + 0.35 * dash);
            gl_FragColor = vec4(col, core * 0.92 * vCol.a);
            #include <fog_fragment>
          }
        `,
      })
    );
    ctx.animatedShaderMaterials.push(edgeMat);
    finalizeOverlayMesh(ctx, edgeOut, edgeMat, false, 2);
  }
}

/**
 * Shimmering shallow water ribbons in `delta_fan` wet channels + crisp inlaid track
 * markers / hazard kerbs replacing aliased per-vertex stripes across newer elements.
 */
export function buildDeltaWaterAndTrackMarkers(ctx: TrackBuilder): void {
  const pal = BIOME_PALETTES[ctx.biome];

  // 1. Delta Fan wet-channel shallow water ribbons
  const deltaWaterOut = createOverlayBuilder();
  for (const [start, end] of collectFeatureSpans(ctx, (s) => s.feature === 'delta_fan')) {
    const d0 = ctx.slices[start].featSpanStart ?? ctx.slices[start].distance;
    const d1 = ctx.slices[start].featSpanEnd ?? ctx.slices[end].distance;
    const len = Math.max(1, d1 - d0);

    for (let ch = 0; ch <= DELTA_BANKS; ch++) {
      appendConformingStrip(ctx, deltaWaterOut, start, end, 4, (s) => {
        const halfW = s.canyonWidth * 0.5;
        const x = Math.min(len, Math.max(0, s.distance - d0));
        const spanFade = smooth01(Math.min(x, len - x) / 36);
        if (spanFade < 0.02) return null;
        const seg = Math.floor(x / DELTA_SURFACE_SEG_M);
        const firmA = Math.floor(hash2D(seg * 3 + 1, 5) * (DELTA_BANKS + 1));
        const firmB = (firmA + 2 + Math.floor(hash2D(seg * 5 + 2, 9) * 3)) % (DELTA_BANKS + 1);
        if (ch === firmA || ch === firmB) return null;

        const segLocal = x - seg * DELTA_SURFACE_SEG_M;
        const segFade = Math.min(smooth01(segLocal / 14), smooth01((DELTA_SURFACE_SEG_M - segLocal) / 14));
        const dLeft = ch === 0 ? -halfW * 0.92 : deltaBankPos(ch, halfW, x) + 2.2;
        const dRight = ch === DELTA_BANKS ? halfW * 0.92 : deltaBankPos(ch + 1, halfW, x) - 2.2;
        if (dRight - dLeft < 3.0) return null;
        return {
          dLeft,
          dRight,
          lift: 0.14,
          uvMode: 'normalized',
          spanAlpha: spanFade * segFade,
        };
      });
    }
  }

  if (deltaWaterOut.indices.length > 0) {
    const deepHex = ctx.biome === 'desert' ? 0x0f6e7d : 0x0e7490;
    const shallowHex = ctx.biome === 'desert' ? 0x5eead4 : 0x67e8f9;
    const deltaMat = ctx.trackMat(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: true,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -4,
        uniforms: {
          ...THREE.UniformsLib.fog,
          uTime: { value: 0 },
          uDeepColor: { value: new THREE.Color(deepHex) },
          uShallowColor: { value: new THREE.Color(shallowHex) },
        },
        vertexShader: `
          #include <fog_pars_vertex>
          attribute vec4 color;
          varying vec2 vUv;
          varying vec4 vCol;
          void main() {
            vUv = uv;
            vCol = color;
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * mvPosition;
            #include <fog_vertex>
          }
        `,
        fragmentShader: `
          #include <fog_pars_fragment>
          uniform float uTime;
          uniform vec3 uDeepColor;
          uniform vec3 uShallowColor;
          varying vec2 vUv;
          varying vec4 vCol;
          void main() {
            float edge = abs(vUv.x * 2.0 - 1.0);
            float w1 = sin(vUv.y * 0.34 - uTime * 2.6 + sin(vUv.x * 7.5 + vUv.y * 0.09) * 1.4);
            float w2 = cos(vUv.y * 0.68 - uTime * 3.7 - cos(vUv.x * 11.0 - vUv.y * 0.15) * 1.2);
            float w3 = sin((vUv.y * 1.35 + vUv.x * 9.0) - uTime * 4.9);
            float ripple = 0.5 + 0.22 * w1 + 0.18 * w2 + 0.10 * w3;
            float crest = smoothstep(0.55, 0.94, ripple);
            float bankFoam = smoothstep(0.68, 0.96, edge) * (0.52 + 0.42 * (0.5 + 0.5 * w1));
            vec3 col = mix(uDeepColor, uShallowColor, crest * 0.34 + bankFoam * 0.58);
            float alpha = mix(0.52, 0.76, bankFoam + crest * 0.16) * (1.0 - smoothstep(0.84, 1.0, edge)) * vCol.a;
            gl_FragColor = vec4(col, alpha);
            #include <fog_fragment>
          }
        `,
      })
    );
    ctx.animatedShaderMaterials.push(deltaMat);
    finalizeOverlayMesh(ctx, deltaWaterOut, deltaMat, false, 1);
  }

  // 2. Crisp hazard kerb strips for cliff_shelf / rim_road open edges
  const hazardKerbOut = createOverlayBuilder();
  for (const [start, end] of collectFeatureSpans(ctx, (s) => oneSideOpenSign(s) !== 0)) {
    const sign = oneSideOpenSign(ctx.slices[start]);
    appendConformingStrip(ctx, hazardKerbOut, start, end, 2, (s, r, rows) => {
      const halfW = s.canyonWidth * 0.5;
      const edgeC = sign * (halfW - 0.55);
      const spanFade = Math.min(smooth01(r / 1.5), smooth01((rows - 1 - r) / 1.5));
      return {
        dLeft: edgeC - 0.55,
        dRight: edgeC + 0.55,
        lift: 0.11,
        uvMode: 'normalized',
        spanAlpha: spanFade,
      };
    });
  }

  if (hazardKerbOut.indices.length > 0) {
    const warnAccent = new THREE.Color(TRACK_FEATURE_COLORS.cliffRim).getHex();
    const warnDark = new THREE.Color(pal.terra).multiplyScalar(0.55).getHex();
    finalizeOverlayMesh(ctx, hazardKerbOut, createPaintedKerbMaterial(ctx, warnAccent, warnDark, 7.0), false, 2);
  }

  // 3. Crisp transverse distance bars & takeoff-lip accent strips (replacing blurry vertex stripes)
  const accentBarMatrices: THREE.Matrix4[] = [];
  const lipBarMatrices: THREE.Matrix4[] = [];

  const pushFloorBar = (
    s: SampledSlice,
    centerD: number,
    width: number,
    length: number,
    out: THREE.Matrix4[]
  ): void => {
    const pt = ctx.groundPointOnSlice(s, centerD);
    const yaw = Math.atan2(-s.tangent.x, -s.tangent.z);
    const horizLen = Math.hypot(s.tangent.x, s.tangent.z) || 1;
    const pitch = Math.atan2(s.tangent.y, horizLen);
    ctx.dummyObj.position.set(pt.x, pt.y + 0.12, pt.z);
    ctx.dummyObj.rotation.order = 'YXZ';
    ctx.dummyObj.rotation.set(pitch, yaw, -s.bankingRad);
    ctx.dummyObj.scale.set(width, 0.1, length);
    ctx.dummyObj.updateMatrix();
    out.push(ctx.dummyObj.matrix.clone());
  };

  for (let i = 1; i < ctx.slices.length - 1; i++) {
    const s = ctx.slices[i];
    const prev = ctx.slices[i - 1];
    const halfW = s.canyonWidth * 0.5;

    if (s.feature === 'kicker_ramp') {
      const x = s.kickerX ?? 0;
      const prevX = prev.feature === 'kicker_ramp' ? (prev.kickerX ?? -1) : -1;
      if (x >= KICKER_LIP_LENGTH_M && prevX < KICKER_LIP_LENGTH_M) {
        pushFloorBar(s, 0, halfW * 1.38, 1.15, lipBarMatrices);
      }
      const landX = x - KICKER_LIP_LENGTH_M;
      const prevLandX = prevX - KICKER_LIP_LENGTH_M;
      if (landX >= 20 && Math.floor(landX / 20) !== Math.floor(Math.max(0, prevLandX) / 20)) {
        pushFloorBar(s, 0, halfW * 1.34, 0.72, accentBarMatrices);
      }
    } else if (s.feature === 'glide_valley') {
      const d0 = s.featSpanStart ?? s.distance;
      const len = Math.max(1, (s.featSpanEnd ?? s.distance) - d0);
      const x = s.distance - d0;
      const prevX = prev.feature === 'glide_valley' ? prev.distance - d0 : -1;
      if (x >= GLIDE_LIP_LEN_M && prevX < GLIDE_LIP_LEN_M) {
        pushFloorBar(s, 0, halfW * 1.38, 1.15, lipBarMatrices);
      }
      const deckX = x - glideDeckStart(len);
      const prevDeckX = prevX - glideDeckStart(len);
      if (deckX >= 0 && Math.floor(deckX / 20) !== Math.floor(Math.max(-1, prevDeckX) / 20)) {
        pushFloorBar(s, 0, halfW * 1.34, 0.72, accentBarMatrices);
      }
    } else if (s.feature === 'gap_ramp') {
      const d0 = s.featSpanStart ?? s.distance;
      const len = Math.max(1, (s.featSpanEnd ?? s.distance) - d0);
      const curH = gapRampHeight(s.distance - d0, len);
      const nextS = ctx.slices[i + 1];
      if (curH > 0.2 && nextS.feature !== 'gap_ramp') {
        pushFloorBar(s, 0, halfW * 1.38, 1.15, lipBarMatrices);
      }
    } else if (s.feature === 'cave_mouth_jump') {
      if (s.caveJumpPhase === 'ramp' && ctx.slices[i + 1].caveJumpPhase === 'gap') {
        pushFloorBar(s, 0, halfW * 1.4, 1.15, lipBarMatrices);
      }
    }
  }

  // Crater Crossing bypass-lane inner border guide lines
  const bypassOut = createOverlayBuilder();
  for (const [start, end] of collectFeatureSpans(ctx, (s) => s.feature === 'crater_crossing')) {
    const spanStart = ctx.slices[start].featSpanStart ?? ctx.slices[start].distance;
    const spanEnd = ctx.slices[start].featSpanEnd ?? ctx.slices[end].distance;
    for (const side of [-1, 1] as const) {
      appendConformingStrip(ctx, bypassOut, start, end, 2, (s, r, rows) => {
        const halfW = s.canyonWidth * 0.5;
        const radius = Math.max(12, Math.min(22, halfW * 0.62, (spanEnd - spanStart) * 0.5 - 4));
        const lineD = side * (radius + 5.8);
        if (Math.abs(lineD) > halfW - 1.5) return null;
        const spanFade = Math.min(smooth01(r / 2.5), smooth01((rows - 1 - r) / 2.5));
        return {
          dLeft: lineD - 0.32,
          dRight: lineD + 0.32,
          lift: 0.11,
          uvMode: 'normalized',
          spanAlpha: spanFade,
        };
      });
    }
  }

  if (bypassOut.indices.length > 0) {
    finalizeOverlayMesh(
      ctx,
      bypassOut,
      createPaintedKerbMaterial(ctx, pal.accentEmissive, pal.rim, 9.0),
      false,
      2
    );
  }

  if (accentBarMatrices.length > 0) {
    const barGeo = ctx.trackGeo(new THREE.BoxGeometry(1, 1, 1));
    const barMat = ctx.trackMat(
      new THREE.MeshStandardMaterial({
        color: pal.accentEmissive,
        emissive: pal.accentEmissive,
        emissiveIntensity: 0.95,
        roughness: 0.32,
        metalness: 0.35,
      })
    );
    ctx.createInstancedMesh(barGeo, barMat, accentBarMatrices);
  }

  if (lipBarMatrices.length > 0) {
    const lipGeo = ctx.trackGeo(new THREE.BoxGeometry(1, 1, 1));
    const lipMat = ctx.trackMat(
      new THREE.MeshStandardMaterial({
        color: TRACK_FEATURE_COLORS.cliffRim,
        emissive: TRACK_FEATURE_COLORS.cliffRim,
        emissiveIntensity: 1.05,
        roughness: 0.32,
        metalness: 0.3,
      })
    );
    ctx.createInstancedMesh(lipGeo, lipMat, lipBarMatrices);
  }
}
