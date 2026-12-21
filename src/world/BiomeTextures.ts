import * as THREE from 'three';
import type { MapBiome, TrackFeature } from '../types';
import {
  ASYM_FORK_DIVIDER_X,
  ION_CONDUIT_HALF_WIDTH,
  SILT_RIBBON_HALF_WIDTH,
  THERMAL_STREAM_HALF_WIDTH,
  getIonConduitCenter,
  getSiltRibbonCenter,
  getThermalStreamCenter,
} from './track/surfaceLanes';

export interface SurfaceTextures {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
}

export interface BiomePalette {
  groove: number;
  dirtEdge: number;
  terra: number;
  sandstone: number;
  rim: number;
  caveDark: number;
  caveInner: number;
  crystalColors: [number, number];
  propColor: number;
  accentEmissive: number;
  wallStrataTint: number;
  roughness: number;
  metalness: number;
  bumpScale: number;
  normalScale: number;
  particleColor: number;
}

export const BIOME_PALETTES: Record<MapBiome, BiomePalette> = {
  desert: {
    groove: 0xb87c4c,
    dirtEdge: 0xd49b62,
    terra: 0xa85a3a,
    sandstone: 0xc9834f,
    rim: 0xdfad7a,
    caveDark: 0x4a3b34,
    caveInner: 0x634b3d,
    crystalColors: [0xf59e0b, 0x38bdf8],
    propColor: 0xb76f45,
    accentEmissive: 0xf59e0b,
    wallStrataTint: 0x8f4328,
    roughness: 0.92,
    metalness: 0.04,
    bumpScale: 0.42,
    normalScale: 1.05,
    particleColor: 0xf6c989,
  },
  volcanic: {
    groove: 0x2b2124,
    dirtEdge: 0x4a2c2a,
    terra: 0x3a1816,
    sandstone: 0x6e261b,
    rim: 0x8c3522,
    caveDark: 0x1c1214,
    caveInner: 0x381916,
    crystalColors: [0xff5500, 0xfbbf24],
    propColor: 0x3b1d1a,
    accentEmissive: 0xff5a1f,
    wallStrataTint: 0x1b1214,
    roughness: 0.84,
    metalness: 0.14,
    bumpScale: 0.55,
    normalScale: 1.25,
    particleColor: 0xff6b2b,
  },
  glacier: {
    groove: 0x5ba3c9,
    dirtEdge: 0x9cc5e0,
    terra: 0x2c7da0,
    sandstone: 0x629cc4,
    rim: 0xb0d3e8,
    caveDark: 0x164e63,
    caveInner: 0x0e7490,
    crystalColors: [0x22d3ee, 0x93c5fd],
    propColor: 0x4ea8c9,
    accentEmissive: 0x38bdf8,
    wallStrataTint: 0x1e5c7a,
    roughness: 0.58,
    metalness: 0.12,
    bumpScale: 0.36,
    normalScale: 0.95,
    particleColor: 0xe0f7ff,
  },
  skyway: {
    groove: 0x64748b,
    dirtEdge: 0x8fa0b5,
    terra: 0x475569,
    sandstone: 0x8f7552,
    rim: 0xb39a74,
    caveDark: 0x334155,
    caveInner: 0x475569,
    crystalColors: [0x38bdf8, 0xfbbf24],
    propColor: 0x64748b,
    accentEmissive: 0x38bdf8,
    wallStrataTint: 0x3b485b,
    roughness: 0.68,
    metalness: 0.22,
    bumpScale: 0.32,
    normalScale: 0.85,
    particleColor: 0xfde68a,
  },
  desert_geode: {
    groove: 0xb07c3e,
    dirtEdge: 0xc99c5d,
    terra: 0x7c3e24,
    sandstone: 0xab6c37,
    rim: 0xc9a56e,
    // Shadowed rust-brown rock taken from the canyon walls (terra with a hint of the plum strata),
    // so caves, stalactites and portal boulders read as the same stone instead of violet glass.
    caveDark: 0x361a16,
    caveInner: 0x5a2c24,
    crystalColors: [0xc084fc, 0x2dd4bf],
    propColor: 0x92400e,
    accentEmissive: 0xc084fc,
    wallStrataTint: 0x5c2942,
    roughness: 0.8,
    metalness: 0.1,
    bumpScale: 0.45,
    normalScale: 1.15,
    particleColor: 0xe9b8ff,
  },
  badlands: {
    groove: 0x5c6442,
    dirtEdge: 0x7c8558,
    terra: 0x3f472c,
    sandstone: 0x6b7048,
    rim: 0x9aa36f,
    caveDark: 0x1a2618,
    caveInner: 0x2d4227,
    crystalColors: [0x84cc16, 0x2dd4bf],
    propColor: 0x4a5234,
    accentEmissive: 0x84cc16,
    wallStrataTint: 0x2c331e,
    roughness: 0.9,
    metalness: 0.06,
    bumpScale: 0.48,
    normalScale: 1.2,
    particleColor: 0xbef264,
  },
  starlight: {
    groove: 0x333a56,
    dirtEdge: 0x4b5578,
    terra: 0x1e243b,
    sandstone: 0x3f496e,
    rim: 0x6c79a6,
    // Slate basalt matching the grey-blue canyon walls (was a saturated indigo that read as violet).
    caveDark: 0x171a26,
    caveInner: 0x2c3142,
    crystalColors: [0x818cf8, 0x38bdf8],
    propColor: 0x2b3352,
    accentEmissive: 0x818cf8,
    wallStrataTint: 0x14182e,
    roughness: 0.72,
    metalness: 0.18,
    bumpScale: 0.4,
    normalScale: 1.05,
    particleColor: 0xa5b4fc,
  },
};

export interface BiomeLighting {
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  sunColor: number;
  sunIntensity: number;
  envIntensity: number;
}

export const BIOME_LIGHTING: Record<MapBiome, BiomeLighting> = {
  desert: {
    hemiSky: 0x9bd0ff,
    hemiGround: 0xc98a55,
    hemiIntensity: 0.85,
    sunColor: 0xfff1d6,
    sunIntensity: 2.35,
    envIntensity: 0.9,
  },
  volcanic: {
    hemiSky: 0xff8a5b,
    hemiGround: 0x451a12,
    hemiIntensity: 0.8,
    sunColor: 0xffb380,
    sunIntensity: 2.1,
    envIntensity: 0.8,
  },
  glacier: {
    hemiSky: 0xa8d8f0,
    hemiGround: 0x4c7fa3,
    hemiIntensity: 0.36,
    sunColor: 0xd8eef8,
    sunIntensity: 0.82,
    envIntensity: 0.48,
  },
  skyway: {
    hemiSky: 0x93c5fd,
    hemiGround: 0xb8966e,
    hemiIntensity: 0.38,
    sunColor: 0xf5e6cc,
    sunIntensity: 0.88,
    envIntensity: 0.5,
  },
  desert_geode: {
    hemiSky: 0xe6c88a,
    hemiGround: 0x854d0e,
    hemiIntensity: 0.42,
    sunColor: 0xf5dcc0,
    sunIntensity: 0.98,
    envIntensity: 0.52,
  },
  badlands: {
    hemiSky: 0xbef264,
    hemiGround: 0x4b5320,
    hemiIntensity: 0.52,
    sunColor: 0xecfccb,
    sunIntensity: 1.35,
    envIntensity: 0.62,
  },
  starlight: {
    hemiSky: 0x818cf8,
    hemiGround: 0x312e81,
    hemiIntensity: 0.55,
    sunColor: 0xc7d2fe,
    sunIntensity: 1.45,
    envIntensity: 0.68,
  },
};

const _tmpSunCol = new THREE.Color();
const _tmpHemiCol = new THREE.Color();

/**
 * Approximate horizontal-surface linear irradiance (sun + hemisphere + RoomEnvironment IBL)
 * matching how TrackBuilder's MeshStandardMaterial terrain is lit in each biome.
 */
export function getBiomeSurfaceIrradiance(
  biome: MapBiome,
  target = new THREE.Color()
): THREE.Color {
  const light = BIOME_LIGHTING[biome] ?? BIOME_LIGHTING.desert;
  _tmpSunCol.setHex(light.sunColor);
  _tmpHemiCol.setHex(light.hemiSky);
  // Sun dir (65, 95, 45) normalized has N.L ~= 0.769 for a horizontal track surface
  const sunScale = (light.sunIntensity * 0.769) / Math.PI;
  const hemiScale = light.hemiIntensity / Math.PI;
  const envDiffuse = light.envIntensity * 1.45;
  target.setRGB(
    _tmpSunCol.r * sunScale + _tmpHemiCol.r * hemiScale + envDiffuse,
    _tmpSunCol.g * sunScale + _tmpHemiCol.g * hemiScale + envDiffuse,
    _tmpSunCol.b * sunScale + _tmpHemiCol.b * hemiScale + envDiffuse
  );
  return target;
}

export const BIOME_GRAVEL_COLORS: Record<MapBiome, number> = {
  desert: 0xc49562,
  volcanic: 0x5c433c,
  glacier: 0x8ab3cc,
  skyway: 0x8c8a82,
  desert_geode: 0xa67c5a,
  badlands: 0x7a7852,
  starlight: 0x555d7a,
};

export function getBiomeGravelColor(biome: MapBiome): number {
  return BIOME_GRAVEL_COLORS[biome] ?? BIOME_GRAVEL_COLORS.desert;
}

export const TRACK_FEATURE_COLORS = {
  duneCrest: 0xc99c55,
  duneTrough: 0x9e672b,
  ridgeSpine: 0x8c3b2b,
  bridgeDeck: 0x475569,
  bridgeEdge: 0xc78114,
  screeDark: 0x5c4738,
  cliffRim: 0xd97706,
  halfPipeRim: 0x38bdf8,
  hazardLava: 0xff4500,
  hazardAcid: 0x84cc16,
  hazardLedge: 0x292524,
  waterBed: 0x0e7490,
  waterEdge: 0x67e8f9,
  siltBog: 0x6b4f2c,
  shaleSlick: 0x475569,
  voidAbyss: 0x05070d,
  blackIce: 0x1c3a5c,
  blackIceSheen: 0x7fb8e6,
  kickerStripe: 0x1d4ed8,
} as const;

export const HAZARD_CORE_U = 0.42;

export interface SurfaceSampleContext {
  feature: TrackFeature;
  lateralOffset: number;
  canyonWidth: number;
  distance: number;
}

const _tmpSurfLerp = new THREE.Color();
const _tmpSurfAccent = new THREE.Color();

export function computeSurfaceBaseColor(
  biome: MapBiome,
  ctx: SurfaceSampleContext | undefined,
  target: THREE.Color
): THREE.Color {
  const pal = BIOME_PALETTES[biome] ?? BIOME_PALETTES.desert;
  if (!ctx) {
    return target.setHex(pal.groove).lerp(_tmpSurfLerp.setHex(pal.dirtEdge), 0.32);
  }

  const halfW = Math.max(1, ctx.canyonWidth * 0.5);
  const uFloor = Math.min(1, Math.abs(ctx.lateralOffset) / halfW);

  switch (ctx.feature) {
    case 'sand_dunes':
    case 'whoops_section':
      target
        .setHex(TRACK_FEATURE_COLORS.duneTrough)
        .lerp(_tmpSurfLerp.setHex(TRACK_FEATURE_COLORS.duneCrest), 0.55);
      break;
    case 'rough_scree':
      target
        .setHex(TRACK_FEATURE_COLORS.screeDark)
        .lerp(_tmpSurfLerp.setHex(pal.dirtEdge), 0.35);
      break;
    case 'debris_field':
    case 'debris_field_slalom':
      target
        .setHex(pal.groove)
        .lerp(_tmpSurfLerp.setHex(pal.dirtEdge), 0.45)
        .lerp(_tmpSurfAccent.setHex(TRACK_FEATURE_COLORS.screeDark), 0.28);
      break;
    case 'bridge_deck':
    case 'spiral_helix':
    case 'banked_corkscrew':
    case 'crumbling_bridge':
      target.setHex(TRACK_FEATURE_COLORS.bridgeDeck);
      break;
    case 'wallride_bowl':
      target
        .setHex(TRACK_FEATURE_COLORS.bridgeDeck)
        .lerp(_tmpSurfLerp.setHex(pal.dirtEdge), uFloor);
      break;
    case 'off_camber':
      target
        .setHex(TRACK_FEATURE_COLORS.shaleSlick)
        .lerp(_tmpSurfLerp.setHex(pal.dirtEdge), uFloor * 0.45);
      break;
    case 'asymmetric_fork':
      if (ctx.lateralOffset < ASYM_FORK_DIVIDER_X) {
        target.setHex(TRACK_FEATURE_COLORS.bridgeDeck);
      } else {
        target.setHex(pal.groove).lerp(_tmpSurfLerp.setHex(pal.dirtEdge), uFloor);
      }
      break;
    case 'silt_trench': {
      const ribbonCenter = getSiltRibbonCenter(ctx.distance, halfW);
      if (Math.abs(ctx.lateralOffset - ribbonCenter) <= SILT_RIBBON_HALF_WIDTH) {
        target
          .setHex(pal.sandstone)
          .lerp(_tmpSurfLerp.setHex(TRACK_FEATURE_COLORS.cliffRim), 0.22);
      } else {
        target
          .setHex(TRACK_FEATURE_COLORS.siltBog)
          .lerp(_tmpSurfLerp.setHex(pal.dirtEdge), 0.18);
      }
      break;
    }
    case 'cliff_drop':
    case 'stepped_cascade':
    case 'tabletop_jump':
      target.setHex(pal.sandstone).lerp(_tmpSurfLerp.setHex(pal.groove), 0.35);
      break;
    case 'half_pipe':
      target
        .setHex(pal.groove)
        .lerp(_tmpSurfLerp.setHex(pal.sandstone), Math.pow(uFloor, 1.4));
      break;
    case 'hazard_pit':
      if (uFloor < HAZARD_CORE_U) {
        const coreHex =
          biome === 'badlands' || biome === 'starlight'
            ? TRACK_FEATURE_COLORS.hazardAcid
            : TRACK_FEATURE_COLORS.hazardLava;
        target
          .setHex(TRACK_FEATURE_COLORS.hazardLedge)
          .lerp(_tmpSurfLerp.setHex(coreHex), 0.26);
      } else {
        target
          .setHex(TRACK_FEATURE_COLORS.hazardLedge)
          .lerp(_tmpSurfLerp.setHex(pal.sandstone), (uFloor - HAZARD_CORE_U) / (1 - HAZARD_CORE_U));
      }
      break;
    case 'ice_sheet':
      target
        .setHex(TRACK_FEATURE_COLORS.blackIce)
        .lerp(_tmpSurfLerp.setHex(TRACK_FEATURE_COLORS.blackIceSheen), 0.3);
      break;
    case 'water_ford':
      target
        .setHex(TRACK_FEATURE_COLORS.waterBed)
        .lerp(_tmpSurfLerp.setHex(TRACK_FEATURE_COLORS.waterEdge), 0.35);
      break;
    case 'thermal_stream': {
      const streamCenter = getThermalStreamCenter(ctx.distance, halfW);
      if (Math.abs(ctx.lateralOffset - streamCenter) <= THERMAL_STREAM_HALF_WIDTH) {
        target
          .setHex(TRACK_FEATURE_COLORS.waterBed)
          .lerp(_tmpSurfLerp.setHex(TRACK_FEATURE_COLORS.waterEdge), 0.35);
      } else {
        target
          .setHex(TRACK_FEATURE_COLORS.hazardLedge)
          .lerp(_tmpSurfLerp.setHex(pal.terra), 0.22);
      }
      break;
    }
    case 'magma_wall_bend':
      target
        .setHex(TRACK_FEATURE_COLORS.hazardLedge)
        .lerp(_tmpSurfLerp.setHex(pal.groove), 0.35);
      break;
    case 'chicane_apron':
      target
        .setHex(pal.groove)
        .lerp(_tmpSurfLerp.setHex(TRACK_FEATURE_COLORS.bridgeDeck), 0.35);
      break;
    case 'precision_gate':
      target
        .setHex(pal.groove)
        .lerp(_tmpSurfLerp.setHex(pal.sandstone), 0.22);
      break;
    case 'ion_conduit': {
      const railC = getIonConduitCenter(ctx.distance, halfW);
      if (Math.abs(ctx.lateralOffset - railC) <= ION_CONDUIT_HALF_WIDTH) {
        target.setHex(TRACK_FEATURE_COLORS.bridgeDeck);
      } else {
        target.setHex(pal.groove).lerp(_tmpSurfLerp.setHex(pal.dirtEdge), 0.55);
      }
      break;
    }
    case 'obsidian_trench':
      target.setHex(pal.terra).multiplyScalar(0.35);
      break;
    case 'lunar_craters':
      target.setHex(pal.groove).lerp(_tmpSurfLerp.setHex(TRACK_FEATURE_COLORS.shaleSlick), 0.4);
      break;
    case 'ridge_split':
      target.setHex(pal.groove).lerp(_tmpSurfLerp.setHex(pal.dirtEdge), uFloor);
      if (uFloor < 0.34) {
        target.lerp(
          _tmpSurfAccent.setHex(TRACK_FEATURE_COLORS.ridgeSpine),
          (1 - uFloor / 0.34) * 0.65
        );
      }
      break;
    case 'split_terrace':
      if (ctx.lateralOffset < 0) {
        target.setHex(pal.dirtEdge);
      } else {
        target.setHex(pal.groove).lerp(_tmpSurfLerp.setHex(pal.dirtEdge), uFloor * 0.5);
      }
      break;
    default:
      target
        .setHex(pal.groove)
        .lerp(_tmpSurfLerp.setHex(pal.dirtEdge), Math.pow(uFloor, 1.3));
      break;
  }

  return target;
}

const groundTextureCache = new Map<MapBiome, SurfaceTextures>();
let cachedRampTextures: SurfaceTextures | null = null;
let cachedStoneGateTextures: SurfaceTextures | null = null;
let cachedFloatingRockTextures: SurfaceTextures | null = null;
let cachedBlackIceTextures: SurfaceTextures | null = null;
let cachedGravelTrapTextures: SurfaceTextures | null = null;
let cachedObsidianGlassTextures: SurfaceTextures | null = null;
let cachedRacingRibbonTextures: SurfaceTextures | null = null;
let cachedIonConduitTextures: SurfaceTextures | null = null;

function configureTileTexture(
  canvas: HTMLCanvasElement,
  isSRGB: boolean,
  anisotropy = 4
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  if (isSRGB) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function createCanvasTriple(size: number): {
  colorCanvas: HTMLCanvasElement;
  cCtx: CanvasRenderingContext2D;
  roughCanvas: HTMLCanvasElement;
  rCtx: CanvasRenderingContext2D;
  bumpCanvas: HTMLCanvasElement;
  bCtx: CanvasRenderingContext2D;
} {
  const colorCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  colorCanvas.width = roughCanvas.width = bumpCanvas.width = size;
  colorCanvas.height = roughCanvas.height = bumpCanvas.height = size;
  return {
    colorCanvas,
    cCtx: colorCanvas.getContext('2d')!,
    roughCanvas,
    rCtx: roughCanvas.getContext('2d')!,
    bumpCanvas,
    bCtx: bumpCanvas.getContext('2d')!,
  };
}

function clampByte(v: number): number {
  return v <= 0 ? 0 : v >= 255 ? 255 : v | 0;
}

function smoothstep01(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function hashInt2(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * Generates a tileable periodic value-noise field on a power-of-2 grid using precomputed axis tables.
 */
function buildPeriodicValueField(size: number, period: number, seed: number): Float32Array {
  const grid = new Float32Array(period * period);
  for (let gy = 0; gy < period; gy++) {
    for (let gx = 0; gx < period; gx++) {
      grid[gy * period + gx] = hashInt2(gx, gy, seed);
    }
  }
  const ix0 = new Int32Array(size);
  const ix1 = new Int32Array(size);
  const fx = new Float32Array(size);
  const scale = period / size;
  for (let x = 0; x < size; x++) {
    const p = x * scale;
    const i0 = Math.floor(p) % period;
    const t = p - Math.floor(p);
    ix0[x] = i0;
    ix1[x] = (i0 + 1) % period;
    fx[x] = t * t * (3 - 2 * t);
  }
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const row0 = ix0[y] * period;
    const row1 = ix1[y] * period;
    const fy = fx[y];
    const rowOff = y * size;
    for (let x = 0; x < size; x++) {
      const c0 = ix0[x];
      const c1 = ix1[x];
      const sx = fx[x];
      const a = grid[row0 + c0];
      const b = grid[row0 + c1];
      const c = grid[row1 + c0];
      const d = grid[row1 + c1];
      const ab = a + (b - a) * sx;
      const cd = c + (d - c) * sx;
      out[rowOff + x] = ab + (cd - ab) * fy;
    }
  }
  return out;
}

/** Multi-octave seamless fBm at `size` (power-of-2). */
function buildPeriodicFbm(
  size: number,
  basePeriod: number,
  octaves: number,
  seed: number,
  gain = 0.5
): Float32Array {
  const out = new Float32Array(size * size);
  let amp = 1;
  let norm = 0;
  let period = basePeriod;
  for (let o = 0; o < octaves; o++) {
    const layer = buildPeriodicValueField(size, period, seed + o * 1013);
    for (let i = 0; i < out.length; i++) {
      out[i] += layer[i] * amp;
    }
    norm += amp;
    amp *= gain;
    period = Math.min(size, period * 2);
  }
  const inv = 1 / norm;
  for (let i = 0; i < out.length; i++) out[i] *= inv;
  return out;
}

/**
 * Tileable domain-warped periodic Worley/Voronoi field:
 * returns closest distance `f1`, crack-ridge distance `edge = f2 - f1`, and per-cell random `cellId`.
 */
function buildPeriodicWorley(
  size: number,
  cells: number,
  seed: number,
  warpX?: Float32Array,
  warpY?: Float32Array,
  warpAmt = 0
): { f1: Float32Array; edge: Float32Array; cellId: Float32Array } {
  const px = new Float32Array(cells * cells);
  const py = new Float32Array(cells * cells);
  const cid = new Float32Array(cells * cells);
  for (let cy = 0; cy < cells; cy++) {
    for (let cx = 0; cx < cells; cx++) {
      const i = cy * cells + cx;
      px[i] = 0.08 + hashInt2(cx, cy, seed) * 0.84;
      py[i] = 0.08 + hashInt2(cx, cy, seed + 577) * 0.84;
      cid[i] = hashInt2(cx, cy, seed + 1291);
    }
  }

  const total = size * size;
  const f1 = new Float32Array(total);
  const edge = new Float32Array(total);
  const cellId = new Float32Array(total);
  const invSize = cells / size;

  for (let y = 0; y < size; y++) {
    const rowOff = y * size;
    const baseFy = y * invSize;
    for (let x = 0; x < size; x++) {
      const idx = rowOff + x;
      let fx = x * invSize;
      let fy = baseFy;
      if (warpX && warpY && warpAmt !== 0) {
        fx += (warpX[idx] - 0.5) * warpAmt;
        fy += (warpY[idx] - 0.5) * warpAmt;
      }
      const icx = Math.floor(fx);
      const icy = Math.floor(fy);
      let best1 = 99;
      let best2 = 99;
      let bestId = 0;

      for (let dy = -1; dy <= 1; dy++) {
        const ncy = ((icy + dy) % cells + cells) % cells;
        const ncyRow = ncy * cells;
        const baseY = icy + dy;
        for (let dx = -1; dx <= 1; dx++) {
          const ncx = ((icx + dx) % cells + cells) % cells;
          const ci = ncyRow + ncx;
          const vx = icx + dx + px[ci] - fx;
          const vy = baseY + py[ci] - fy;
          const d2 = vx * vx + vy * vy;
          if (d2 < best1) {
            best2 = best1;
            best1 = d2;
            bestId = cid[ci];
          } else if (d2 < best2) {
            best2 = d2;
          }
        }
      }
      const d1 = Math.sqrt(best1);
      const d2 = Math.sqrt(best2);
      f1[idx] = d1;
      edge[idx] = d2 - d1;
      cellId[idx] = bestId;
    }
  }
  return { f1, edge, cellId };
}

/** Bilinearly samples a power-of-2 field `src` (size `srcSize`) at coordinate `(x, y)` in `[0..dstSize)`. */
function sampleBilinearPow2(
  src: Float32Array,
  srcSize: number,
  dstSize: number,
  x: number,
  y: number
): number {
  const mask = srcSize - 1;
  const sx = (x * srcSize) / dstSize;
  const sy = (y * srcSize) / dstSize;
  const x0 = Math.floor(sx) & mask;
  const y0 = Math.floor(sy) & mask;
  const x1 = (x0 + 1) & mask;
  const y1 = (y0 + 1) & mask;
  const tx = sx - Math.floor(sx);
  const ty = sy - Math.floor(sy);
  const r0 = y0 * srcSize;
  const r1 = y1 * srcSize;
  const a = src[r0 + x0];
  const b = src[r0 + x1];
  const c = src[r1 + x0];
  const d = src[r1 + x1];
  const ab = a + (b - a) * tx;
  const cd = c + (d - c) * tx;
  return ab + (cd - ab) * ty;
}

/**
 * Converts a seamless power-of-2 float heightfield into a crisp tangent-space normal map
 * using a wrapped 3x3 Scharr gradient filter (OpenGL +Y = +v convention matching Three.js flipY=true).
 */
function buildNormalCanvasFromHeight(
  height: Float32Array,
  size: number,
  strength: number
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const mask = size - 1;
  const k = strength / 32;

  for (let y = 0; y < size; y++) {
    const ym = ((y - 1) & mask) * size;
    const yc = y * size;
    const yp = ((y + 1) & mask) * size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1) & mask;
      const xp = (x + 1) & mask;

      const tl = height[ym + xm];
      const tc = height[ym + x];
      const tr = height[ym + xp];
      const ml = height[yc + xm];
      const mr = height[yc + xp];
      const bl = height[yp + xm];
      const bc = height[yp + x];
      const br = height[yp + xp];

      const gx = (3 * tr + 10 * mr + 3 * br) - (3 * tl + 10 * ml + 3 * bl);
      const gy = (3 * bl + 10 * bc + 3 * br) - (3 * tl + 10 * tc + 3 * tr);

      // Canvas y increases downward while UV v increases upward -> ny = +gy
      const nx = -gx * k;
      const ny = gy * k;
      const nz = 1.0;
      const invLen = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);

      const o = (yc + x) * 4;
      data[o] = clampByte((nx * invLen * 0.5 + 0.5) * 255);
      data[o + 1] = clampByte((ny * invLen * 0.5 + 0.5) * 255);
      data[o + 2] = clampByte((nz * invLen * 0.5 + 0.5) * 255);
      data[o + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** Extracts normalized [0..1] grayscale height from a 2D canvas so vector detail bakes into Scharr normals. */
function buildNormalCanvasFromBumpCanvas(
  bumpCanvas: HTMLCanvasElement,
  size: number,
  strength: number
): HTMLCanvasElement {
  const bCtx = bumpCanvas.getContext('2d')!;
  const src = bCtx.getImageData(0, 0, size, size).data;
  const h = new Float32Array(size * size);
  for (let i = 0, p = 0; i < h.length; i++, p += 4) {
    h[i] = src[p] / 255;
  }
  return buildNormalCanvasFromHeight(h, size, strength);
}

function createPixelSurface(
  size: number,
  normalStrength: number,
  fill: (colorData: Uint8ClampedArray, roughData: Uint8ClampedArray, height: Float32Array) => void
): SurfaceTextures {
  const colorCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  colorCanvas.width = roughCanvas.width = size;
  colorCanvas.height = roughCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;
  const cImg = cCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const height = new Float32Array(size * size);

  fill(cImg.data, rImg.data, height);
  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const normalCanvas = buildNormalCanvasFromHeight(height, size, normalStrength);
  return {
    map: configureTileTexture(colorCanvas, true, 4),
    roughnessMap: configureTileTexture(roughCanvas, false, 1),
    normalMap: configureTileTexture(normalCanvas, false, 4),
  };
}

function drawWrapped(
  size: number,
  x: number,
  y: number,
  margin: number,
  drawFn: (wx: number, wy: number) => void
): void {
  const oxList = [0];
  if (x < margin) oxList.push(size);
  else if (x > size - margin) oxList.push(-size);

  const oyList = [0];
  if (y < margin) oyList.push(size);
  else if (y > size - margin) oyList.push(-size);

  for (const ox of oxList) {
    for (const oy of oyList) {
      drawFn(x + ox, y + oy);
    }
  }
}

function createSeededRand(seedInit: number): () => number {
  let seed = seedInit;
  return (): number => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

function paintOrganicBasePatches(
  size: number,
  rand: () => number,
  cCtx: CanvasRenderingContext2D,
  rCtx: CanvasRenderingContext2D,
  bCtx: CanvasRenderingContext2D,
  options: {
    baseColor: string;
    baseRough: string;
    patchCount: number;
    roughLow: number;
    roughHigh: number;
    bumpDelta: number;
  }
): void {
  cCtx.fillStyle = options.baseColor;
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = options.baseRough;
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = 'rgb(128, 128, 128)';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < options.patchCount; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 16 + rand() * 48;
    const dark = rand() > 0.46;
    const cVal = dark ? 185 + Math.floor(rand() * 28) : 238 + Math.floor(rand() * 17);
    const alpha = 0.08 + rand() * 0.1;

    drawWrapped(size, x, y, rad, (wx, wy) => {
      cCtx.fillStyle = `rgba(${cVal}, ${cVal}, ${cVal}, ${alpha})`;
      cCtx.beginPath();
      cCtx.arc(wx, wy, rad, 0, Math.PI * 2);
      cCtx.fill();

      const rVal = dark ? options.roughHigh : options.roughLow;
      rCtx.fillStyle = `rgba(${rVal}, ${rVal}, ${rVal}, ${alpha * 1.4})`;
      rCtx.beginPath();
      rCtx.arc(wx, wy, rad, 0, Math.PI * 2);
      rCtx.fill();

      const bVal = dark ? 128 - options.bumpDelta : 128 + options.bumpDelta;
      bCtx.fillStyle = `rgba(${bVal}, ${bVal}, ${bVal}, ${alpha * 0.9})`;
      bCtx.beginPath();
      bCtx.arc(wx, wy, rad, 0, Math.PI * 2);
      bCtx.fill();
    });
  }
}

function paintMineralGrit(
  size: number,
  rand: () => number,
  cCtx: CanvasRenderingContext2D,
  rCtx: CanvasRenderingContext2D,
  bCtx: CanvasRenderingContext2D,
  count: number,
  glossySpecs = false
): void {
  for (let i = 0; i < count; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rw = 1 + rand() * 2.6;
    const rh = 1 + rand() * 2.4;
    const isDark = rand() > 0.42;
    const cVal = isDark ? 148 + Math.floor(rand() * 48) : 236 + Math.floor(rand() * 18);
    const alpha = 0.14 + rand() * 0.2;

    drawWrapped(size, x, y, 4, (wx, wy) => {
      cCtx.fillStyle = `rgba(${cVal}, ${cVal}, ${cVal}, ${alpha})`;
      cCtx.fillRect(wx, wy, rw, rh);

      const rVal = isDark ? 242 : glossySpecs ? 65 : 168;
      rCtx.fillStyle = `rgba(${rVal}, ${rVal}, ${rVal}, ${alpha})`;
      rCtx.fillRect(wx, wy, rw, rh);

      const bVal = isDark ? 92 : 172;
      bCtx.fillStyle = `rgba(${bVal}, ${bVal}, ${bVal}, ${alpha})`;
      bCtx.fillRect(wx, wy, rw, rh);
    });
  }
}

export function getBiomeGroundTextures(biome: MapBiome): SurfaceTextures {
  const cached = groundTextureCache.get(biome);
  if (cached) return cached;

  const size = 512;
  const lowSize = 256;
  let result: SurfaceTextures;

  if (biome === 'desert' || biome === 'desert_geode') {
    const isGeode = biome === 'desert_geode';
    const seedBase = isGeode ? 2117 : 1337;
    const fbmLow = buildPeriodicFbm(lowSize, 4, 4, seedBase);
    const warpX = buildPeriodicFbm(lowSize, 6, 3, seedBase + 71);
    const warpY = buildPeriodicFbm(lowSize, 6, 3, seedBase + 193);
    const cracks = buildPeriodicWorley(lowSize, isGeode ? 9 : 7, seedBase + 311, warpX, warpY, 1.35);
    const fineA = buildPeriodicValueField(size, 64, seedBase + 433);
    const fineB = buildPeriodicValueField(size, 128, seedBase + 619);

    result = createPixelSurface(size, isGeode ? 7.8 : 7.0, (cData, rData, height) => {
      const twoPi = Math.PI * 2;
      for (let y = 0; y < size; y++) {
        const vNorm = y / size;
        const rowOff = y * size;
        for (let x = 0; x < size; x++) {
          const idx = rowOff + x;
          const uNorm = x / size;
          const macro = sampleBilinearPow2(fbmLow, lowSize, size, x, y);
          const wx = sampleBilinearPow2(warpX, lowSize, size, x, y);
          const wy = sampleBilinearPow2(warpY, lowSize, size, x, y);
          const edge = sampleBilinearPow2(cracks.edge, lowSize, size, x, y);
          const grain = fineA[idx] * 0.6 + fineB[idx] * 0.4;

          // Asymmetric wind-blown sand ripples (periodic in Y, gently undulating in X)
          const ripplePhase =
            vNorm * 14 * twoPi +
            Math.sin(uNorm * 2 * twoPi + wx * 3.2) * 1.45 +
            (wy - 0.5) * 4.4;
          const s1 = Math.sin(ripplePhase);
          const ripple = 0.5 + 0.36 * s1 + 0.14 * Math.sin(ripplePhase * 2.0 - 0.7);
          const rippleMask = smoothstep01(0.28, 0.72, macro);

          // Subtle wind-weathered sandstone fractures confined mostly to rocky patches (not sandy floor)
          const rockPatch = 1 - rippleMask;
          const crackLine = (1 - smoothstep01(0.01, isGeode ? 0.056 : 0.042, edge)) * (0.22 + 0.78 * rockPatch);
          const h =
            macro * 0.36 +
            ripple * 0.28 * (0.35 + 0.65 * rippleMask) +
            grain * 0.16 +
            rockPatch * (0.12 * fineA[idx] - crackLine * (isGeode ? 0.22 : 0.14));
          height[idx] = h;

          // Subtle tonal warmth & shadow in troughs and crevices (average ~226 for palette fidelity)
          let lum = 226 + (macro - 0.5) * 28 + (ripple - 0.5) * 22 * (0.35 + 0.65 * rippleMask) + (grain - 0.5) * 22;
          lum -= crackLine * (isGeode ? 30 : 18);

          let r = lum * 1.015;
          let g = lum * 0.992;
          let b = lum * 0.955;

          // Quartz / geode mineral sparkle flecks
          const fleck = hashInt2(x, y, seedBase + 907);
          let rough = (isGeode ? 206 : 222) + (0.5 - ripple) * 22 * rippleMask + (0.5 - grain) * 24;
          if (crackLine > 0.25) rough += crackLine * 28;
          if (fleck > 0.986) {
            r += 24;
            g += 22;
            b += 20;
            rough = 68;
          }
          if (isGeode && crackLine > 0.18 && fleck > 0.82) {
            const teal = hashInt2(x, y, seedBase + 1151) > 0.5;
            r = teal ? r * 0.82 + 32 : r * 0.88 + 38;
            g = teal ? g * 0.95 + 42 : g * 0.78 + 22;
            b = teal ? b * 0.98 + 46 : b * 0.98 + 58;
            rough = 48;
          }

          const o = idx * 4;
          cData[o] = clampByte(r);
          cData[o + 1] = clampByte(g);
          cData[o + 2] = clampByte(b);
          cData[o + 3] = 255;

          const rb = clampByte(rough);
          rData[o] = rb;
          rData[o + 1] = rb;
          rData[o + 2] = rb;
          rData[o + 3] = 255;
        }
      }
    });
  } else if (biome === 'volcanic') {
    const seedBase = 3091;
    const fbmLow = buildPeriodicFbm(lowSize, 4, 4, seedBase);
    const warpX = buildPeriodicFbm(lowSize, 8, 3, seedBase + 97);
    const warpY = buildPeriodicFbm(lowSize, 8, 3, seedBase + 211);
    const plates = buildPeriodicWorley(lowSize, 9, seedBase + 389, warpX, warpY, 1.45);
    const microPlates = buildPeriodicWorley(lowSize, 18, seedBase + 521, warpX, warpY, 0.9);
    const fineA = buildPeriodicValueField(size, 64, seedBase + 677);
    const fineB = buildPeriodicValueField(size, 128, seedBase + 823);

    result = createPixelSurface(size, 9.2, (cData, rData, height) => {
      for (let y = 0; y < size; y++) {
        const rowOff = y * size;
        for (let x = 0; x < size; x++) {
          const idx = rowOff + x;
          const macro = sampleBilinearPow2(fbmLow, lowSize, size, x, y);
          const e1 = sampleBilinearPow2(plates.edge, lowSize, size, x, y);
          const f1 = sampleBilinearPow2(plates.f1, lowSize, size, x, y);
          const cid = sampleBilinearPow2(plates.cellId, lowSize, size, x, y);
          const e2 = sampleBilinearPow2(microPlates.edge, lowSize, size, x, y);
          const grain = fineA[idx] * 0.58 + fineB[idx] * 0.42;

          // Cooled basalt plates with beveled crevices + ropy pahoehoe folds
          const crackPrimary = 1 - smoothstep01(0.015, 0.085, e1);
          const crackSecondary = (1 - smoothstep01(0.01, 0.06, e2)) * 0.45;
          const crack = Math.min(1, crackPrimary + crackSecondary);
          const plateDome = (1 - Math.min(1, f1 * 1.15)) * 0.22 + (cid - 0.5) * 0.16;
          const ropy = 0.5 + 0.5 * Math.sin((macro * 9.5 + f1 * 5.0) * Math.PI * 2);

          const h =
            0.52 +
            plateDome +
            (macro - 0.5) * 0.24 +
            (ropy - 0.5) * 0.08 +
            (grain - 0.5) * 0.14 -
            crack * 0.36;
          height[idx] = h;

          // Scorched basalt plates with glassy obsidian sheen on smooth domes vs dusty crevices
          const obsidianPlate = cid > 0.72 ? 1 : 0;
          let lum = 198 + (cid - 0.5) * 16 + (macro - 0.5) * 24 + (grain - 0.5) * 20 - crack * 58;
          if (obsidianPlate && crack < 0.2) lum += 8;

          let r = lum * 1.02;
          let g = lum * 0.975;
          let b = lum * 0.965;

          let rough = obsidianPlate ? 132 : 206;
          rough += (0.5 - grain) * 28 + crack * 58;
          const fleck = hashInt2(x, y, seedBase + 1091);
          if (fleck > 0.985 && crack < 0.25) {
            r += 26;
            g += 20;
            b += 18;
            rough = 58;
          }

          const o = idx * 4;
          cData[o] = clampByte(r);
          cData[o + 1] = clampByte(g);
          cData[o + 2] = clampByte(b);
          cData[o + 3] = 255;

          const rb = clampByte(rough);
          rData[o] = rb;
          rData[o + 1] = rb;
          rData[o + 2] = rb;
          rData[o + 3] = 255;
        }
      }
    });
  } else if (biome === 'glacier') {
    const seedBase = 4411;
    const fbmLow = buildPeriodicFbm(lowSize, 4, 4, seedBase);
    const warpX = buildPeriodicFbm(lowSize, 6, 3, seedBase + 103);
    const warpY = buildPeriodicFbm(lowSize, 6, 3, seedBase + 227);
    const facets = buildPeriodicWorley(lowSize, 7, seedBase + 353, warpX, warpY, 1.15);
    const subCracks = buildPeriodicWorley(lowSize, 15, seedBase + 499, warpX, warpY, 0.85);
    const fineA = buildPeriodicValueField(size, 64, seedBase + 641);
    const fineB = buildPeriodicValueField(size, 128, seedBase + 787);

    result = createPixelSurface(size, 7.2, (cData, rData, height) => {
      const twoPi = Math.PI * 2;
      for (let y = 0; y < size; y++) {
        const vNorm = y / size;
        const rowOff = y * size;
        for (let x = 0; x < size; x++) {
          const idx = rowOff + x;
          const uNorm = x / size;
          const macro = sampleBilinearPow2(fbmLow, lowSize, size, x, y);
          const wx = sampleBilinearPow2(warpX, lowSize, size, x, y);
          const e1 = sampleBilinearPow2(facets.edge, lowSize, size, x, y);
          const cid = sampleBilinearPow2(facets.cellId, lowSize, size, x, y);
          const e2 = sampleBilinearPow2(subCracks.edge, lowSize, size, x, y);
          const grain = fineA[idx] * 0.55 + fineB[idx] * 0.45;

          // Crystalline shear veins modulated by macro wind-drift so ice looks natural, not tiled
          const veinMask = smoothstep01(0.28, 0.76, macro);
          const mainVein = (1 - smoothstep01(0.006, 0.044, e1)) * (0.35 + 0.65 * veinMask);
          const fineVein = (1 - smoothstep01(0.005, 0.032, e2)) * 0.42 * veinMask;
          const vein = Math.min(1, mainVein + fineVein);
          const sastrugi =
            0.5 + 0.5 * Math.sin((uNorm * 8 + vNorm * 3) * twoPi + (wx - 0.5) * 4.2);
          const snowDrift = smoothstep01(0.50, 0.80, macro * 0.68 + sastrugi * 0.32);

          const h =
            0.5 +
            (cid - 0.5) * 0.12 +
            (macro - 0.5) * 0.22 +
            snowDrift * 0.18 +
            (grain - 0.5) * 0.08 -
            vein * 0.2;
          height[idx] = h;

          // Glossy blue-tinted ice plates vs bright frosty white veins & wind-packed snow
          let r = 222 + (cid - 0.5) * 18 + (macro - 0.5) * 20 + snowDrift * 22 + vein * 26;
          let g = 232 + (cid - 0.5) * 16 + (macro - 0.5) * 18 + snowDrift * 18 + vein * 22;
          let b = 242 + (cid - 0.5) * 12 + (macro - 0.5) * 14 + snowDrift * 12 + vein * 14;

          let rough = 68 + (1 - cid) * 34 + snowDrift * 118 + vein * 85 + (grain - 0.5) * 18;
          const sparkle = hashInt2(x, y, seedBase + 991);
          if (sparkle > 0.985) {
            r = 255;
            g = 255;
            b = 255;
            rough = 22;
          }

          const o = idx * 4;
          cData[o] = clampByte(r);
          cData[o + 1] = clampByte(g);
          cData[o + 2] = clampByte(b);
          cData[o + 3] = 255;

          const rb = clampByte(rough);
          rData[o] = rb;
          rData[o + 1] = rb;
          rData[o + 2] = rb;
          rData[o + 3] = 255;
        }
      }
    });
  } else if (biome === 'skyway') {
    const seedBase = 5507;
    const fbmLow = buildPeriodicFbm(lowSize, 4, 4, seedBase);
    const warpX = buildPeriodicFbm(lowSize, 8, 3, seedBase + 131);
    const fineA = buildPeriodicValueField(size, 64, seedBase + 281);
    const fineB = buildPeriodicValueField(size, 128, seedBase + 419);

    result = createPixelSurface(size, 6.6, (cData, rData, height) => {
      const tileStep = 128;
      for (let y = 0; y < size; y++) {
        const rowOff = y * size;
        const ty = y % tileStep;
        const py = Math.floor(y / tileStep);
        const edgeY = Math.min(ty, tileStep - ty);
        for (let x = 0; x < size; x++) {
          const idx = rowOff + x;
          // Staggered ashlar architectural stone/alloy blocks
          const xStag = (x + (py & 1) * 64) & (size - 1);
          const tx = xStag % tileStep;
          const px = Math.floor(xStag / tileStep);
          const edgeX = Math.min(tx, tileStep - tx);
          const blockTone = hashInt2(px, py, seedBase + 59);

          const macro = sampleBilinearPow2(fbmLow, lowSize, size, x, y);
          const wx = sampleBilinearPow2(warpX, lowSize, size, x, y);
          const grain = fineA[idx] * 0.55 + fineB[idx] * 0.45;
          // Subtle travertine veining + brushed metal micro-striation
          const vein = Math.sin((x / size) * Math.PI * 4 + (wx - 0.5) * 3.5) * 0.5 + 0.5;

          const minEdge = Math.min(edgeX, edgeY);
          const groove = 1 - smoothstep01(1.5, 4.5, minEdge);
          const bevel = smoothstep01(3.0, 7.5, minEdge) * (1 - smoothstep01(7.5, 11.0, minEdge));

          const h =
            0.58 +
            (blockTone - 0.5) * 0.08 +
            (macro - 0.5) * 0.14 +
            (grain - 0.5) * 0.08 +
            bevel * 0.05 -
            groove * 0.34;
          height[idx] = h;

          let lum =
            224 +
            (blockTone - 0.5) * 20 +
            (macro - 0.5) * 18 +
            (vein - 0.5) * 12 +
            (grain - 0.5) * 14 +
            bevel * 10 -
            groove * 52;
          const r = lum * 0.99;
          const g = lum * 1.0;
          const b = lum * 1.02;

          const rough = 132 + (1 - blockTone) * 32 + (0.5 - grain) * 24 + groove * 88;
          const o = idx * 4;
          cData[o] = clampByte(r);
          cData[o + 1] = clampByte(g);
          cData[o + 2] = clampByte(b);
          cData[o + 3] = 255;

          const rb = clampByte(rough);
          rData[o] = rb;
          rData[o + 1] = rb;
          rData[o + 2] = rb;
          rData[o + 3] = 255;
        }
      }
    });
  } else if (biome === 'badlands') {
    const seedBase = 6637;
    const fbmLow = buildPeriodicFbm(lowSize, 4, 4, seedBase);
    const warpX = buildPeriodicFbm(lowSize, 6, 3, seedBase + 89);
    const warpY = buildPeriodicFbm(lowSize, 6, 3, seedBase + 199);
    const mud = buildPeriodicWorley(lowSize, 10, seedBase + 337, warpX, warpY, 1.3);
    const fineMud = buildPeriodicWorley(lowSize, 22, seedBase + 487, warpX, warpY, 0.85);
    const fineA = buildPeriodicValueField(size, 64, seedBase + 613);
    const fineB = buildPeriodicValueField(size, 128, seedBase + 751);

    result = createPixelSurface(size, 8.8, (cData, rData, height) => {
      for (let y = 0; y < size; y++) {
        const rowOff = y * size;
        for (let x = 0; x < size; x++) {
          const idx = rowOff + x;
          const macro = sampleBilinearPow2(fbmLow, lowSize, size, x, y);
          const e1 = sampleBilinearPow2(mud.edge, lowSize, size, x, y);
          const cid = sampleBilinearPow2(mud.cellId, lowSize, size, x, y);
          const e2 = sampleBilinearPow2(fineMud.edge, lowSize, size, x, y);
          const grain = fineA[idx] * 0.55 + fineB[idx] * 0.45;

          // Polygonal sun-baked mud plates with slightly curled edges & pale sulfur-alkali crack rims
          const crack1 = 1 - smoothstep01(0.015, 0.08, e1);
          const crack2 = (1 - smoothstep01(0.01, 0.055, e2)) * 0.42;
          const crack = Math.min(1, crack1 + crack2);
          const curlRim = smoothstep01(0.055, 0.14, e1) * (1 - smoothstep01(0.14, 0.24, e1));

          const h =
            0.54 +
            (cid - 0.5) * 0.12 +
            (macro - 0.5) * 0.22 +
            curlRim * 0.12 +
            (grain - 0.5) * 0.14 -
            crack * 0.36;
          height[idx] = h;

          let lum = 216 + (cid - 0.5) * 22 + (macro - 0.5) * 26 + (grain - 0.5) * 22 - crack * 62;
          let r = lum * 0.99;
          let g = lum * 1.015;
          let b = lum * 0.94;
          // Pale alkaline-sulfur mineral efflorescence along dried mud rims
          if (curlRim > 0.1) {
            r += curlRim * 16;
            g += curlRim * 26;
            b += curlRim * 6;
          }

          const rough = 214 + (0.5 - grain) * 28 + crack * 38 - curlRim * 24;
          const o = idx * 4;
          cData[o] = clampByte(r);
          cData[o + 1] = clampByte(g);
          cData[o + 2] = clampByte(b);
          cData[o + 3] = 255;

          const rb = clampByte(rough);
          rData[o] = rb;
          rData[o + 1] = rb;
          rData[o + 2] = rb;
          rData[o + 3] = 255;
        }
      }
    });
  } else {
    // starlight: authentic lunar regolith with parabolic impact micro-craters + crystalline basalt veins
    const seedBase = 7919;
    const fbmLow = buildPeriodicFbm(lowSize, 4, 4, seedBase);
    const warpX = buildPeriodicFbm(lowSize, 6, 3, seedBase + 109);
    const warpY = buildPeriodicFbm(lowSize, 6, 3, seedBase + 233);
    const basalt = buildPeriodicWorley(lowSize, 8, seedBase + 367, warpX, warpY, 1.15);
    const fineA = buildPeriodicValueField(size, 64, seedBase + 503);
    const fineB = buildPeriodicValueField(size, 128, seedBase + 647);

    // Pre-generate seamless periodic parabolic impact craters (multi-scale)
    const rand = createSeededRand(seedBase + 17);
    const craters: Array<{ x: number; y: number; r: number; depth: number }> = [];
    for (let i = 0; i < 42; i++) {
      const big = i < 10;
      craters.push({
        x: rand() * size,
        y: rand() * size,
        r: big ? 18 + rand() * 24 : 6 + rand() * 13,
        depth: big ? 0.34 : 0.22,
      });
    }
    const craterH = new Float32Array(size * size);
    const craterRim = new Float32Array(size * size);
    for (const c of craters) {
      const outerR = c.r * 1.45;
      const span = Math.ceil(outerR);
      const cx0 = Math.round(c.x);
      const cy0 = Math.round(c.y);
      for (let dy = -span; dy <= span; dy++) {
        const py = (cy0 + dy) & (size - 1);
        const rowOff = py * size;
        for (let dx = -span; dx <= span; dx++) {
          const dist = Math.hypot(dx, dy);
          if (dist >= outerR) continue;
          const u = dist / c.r;
          const px = (cx0 + dx) & (size - 1);
          const idx = rowOff + px;
          if (u < 1.0) {
            // Parabolic bowl + raised lip approaching u=1
            const bowl = -(1 - u * u) * c.depth;
            const rim = Math.exp(-Math.pow((u - 1.0) * 4.5, 2)) * c.depth * 0.42;
            craterH[idx] += bowl + rim;
            craterRim[idx] = Math.max(craterRim[idx], rim * 3.0);
          } else {
            const ejecta = Math.exp(-Math.pow((u - 1.0) * 3.8, 2)) * c.depth * 0.42;
            craterH[idx] += ejecta;
            craterRim[idx] = Math.max(craterRim[idx], ejecta * 3.0);
          }
        }
      }
    }

    result = createPixelSurface(size, 8.2, (cData, rData, height) => {
      for (let y = 0; y < size; y++) {
        const rowOff = y * size;
        for (let x = 0; x < size; x++) {
          const idx = rowOff + x;
          const macro = sampleBilinearPow2(fbmLow, lowSize, size, x, y);
          const edge = sampleBilinearPow2(basalt.edge, lowSize, size, x, y);
          const grain = fineA[idx] * 0.55 + fineB[idx] * 0.45;
          const ch = craterH[idx];
          const rim = craterRim[idx];
          const fissure = 1 - smoothstep01(0.01, 0.048, edge);

          const h = 0.54 + (macro - 0.5) * 0.24 + ch + (grain - 0.5) * 0.14 - fissure * 0.18;
          height[idx] = h;

          let lum = 216 + (macro - 0.5) * 28 + ch * 54 + rim * 24 + (grain - 0.5) * 22 - fissure * 34;
          let r = lum * 0.96;
          let g = lum * 0.98;
          let b = lum * 1.045;

          let rough = 186 + (0.5 - grain) * 26 - rim * 35 + fissure * 36;
          const fleck = hashInt2(x, y, seedBase + 1301);
          if (fleck > 0.984) {
            const cyan = hashInt2(x, y, seedBase + 1489) > 0.5;
            r += cyan ? 14 : 26;
            g += cyan ? 36 : 24;
            b += 48;
            rough = 42;
          }

          const o = idx * 4;
          cData[o] = clampByte(r);
          cData[o + 1] = clampByte(g);
          cData[o + 2] = clampByte(b);
          cData[o + 3] = 255;

          const rb = clampByte(rough);
          rData[o] = rb;
          rData[o + 1] = rb;
          rData[o + 2] = rb;
          rData[o + 3] = 255;
        }
      }
    });
  }

  groundTextureCache.set(biome, result);
  return result;
}

export function getRampDeckTextures(): SurfaceTextures {
  if (cachedRampTextures) return cachedRampTextures;

  const size = 256;
  const { colorCanvas, cCtx, roughCanvas, rCtx, bumpCanvas, bCtx } = createCanvasTriple(size);

  cCtx.fillStyle = 'rgb(205, 215, 228)';
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(135, 135, 135)';
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = 'rgb(128, 128, 128)';
  bCtx.fillRect(0, 0, size, size);

  // Horizontal non-slip deck ribs
  for (let y = 0; y < size; y += 16) {
    cCtx.fillStyle = 'rgba(245, 250, 255, 0.24)';
    cCtx.fillRect(0, y, size, 4);
    cCtx.fillStyle = 'rgba(110, 125, 145, 0.25)';
    cCtx.fillRect(0, y + 4, size, 2);

    bCtx.fillStyle = 'rgb(185, 185, 185)';
    bCtx.fillRect(0, y, size, 4);
    bCtx.fillStyle = 'rgb(88, 88, 88)';
    bCtx.fillRect(0, y + 4, size, 2);

    rCtx.fillStyle = 'rgb(170, 170, 170)';
    rCtx.fillRect(0, y, size, 5);
  }

  // Forward-pointing subtle chevron guide stripes
  cCtx.strokeStyle = 'rgba(235, 245, 255, 0.22)';
  cCtx.lineWidth = 4;
  for (let y = 16; y < size; y += 64) {
    cCtx.beginPath();
    cCtx.moveTo(24, y + 22);
    cCtx.lineTo(size * 0.5, y);
    cCtx.lineTo(size - 24, y + 22);
    cCtx.stroke();
  }

  // Vertical panel seams
  for (let x = 0; x < size; x += 64) {
    cCtx.fillStyle = 'rgba(90, 105, 125, 0.35)';
    cCtx.fillRect(x, 0, 2, size);
    bCtx.fillStyle = 'rgb(64, 64, 64)';
    bCtx.fillRect(x, 0, 2, size);
  }

  const rand = createSeededRand(4242);
  for (let i = 0; i < 650; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 1 + rand() * 2.5;
    const h = 1 + rand() * 2.5;
    const shade = rand() > 0.5 ? 245 : 130;
    cCtx.fillStyle = `rgba(${shade}, ${shade}, ${shade}, 0.16)`;
    cCtx.fillRect(x, y, w, h);
  }

  const normalCanvas = buildNormalCanvasFromBumpCanvas(bumpCanvas, size, 6.5);
  cachedRampTextures = {
    map: configureTileTexture(colorCanvas, true, 4),
    roughnessMap: configureTileTexture(roughCanvas, false, 1),
    normalMap: configureTileTexture(normalCanvas, false, 4),
  };
  return cachedRampTextures;
}

export function getStoneGateTextures(): SurfaceTextures {
  if (cachedStoneGateTextures) return cachedStoneGateTextures;

  const size = 256;
  const fbm = buildPeriodicFbm(size, 6, 4, 9001);
  const fine = buildPeriodicValueField(size, 64, 9137);

  cachedStoneGateTextures = createPixelSurface(size, 7.6, (cData, rData, height) => {
    const courseH = 64;
    const blockW = 128;
    for (let y = 0; y < size; y++) {
      const rowOff = y * size;
      const rowIdx = Math.floor(y / courseH);
      const ly = y % courseH;
      const dyEdge = Math.min(ly, courseH - ly);
      for (let x = 0; x < size; x++) {
        const idx = rowOff + x;
        const xStag = (x + (rowIdx & 1) * 64) & (size - 1);
        const lx = xStag % blockW;
        const colIdx = Math.floor(xStag / blockW);
        const dxEdge = Math.min(lx, blockW - lx);
        const blockSeed = hashInt2(colIdx, rowIdx, 9221);

        const edgeDist = Math.min(dxEdge, dyEdge);
        const mortar = 1 - smoothstep01(1.2, 4.0, edgeDist);
        const chiselBevel = smoothstep01(2.5, 6.5, edgeDist) * (1 - smoothstep01(6.5, 10.0, edgeDist));
        const stone = fbm[idx] * 0.65 + fine[idx] * 0.35;

        const h = 0.58 + (blockSeed - 0.5) * 0.1 + (stone - 0.5) * 0.24 + chiselBevel * 0.06 - mortar * 0.42;
        height[idx] = h;

        const lum =
          216 +
          (blockSeed - 0.5) * 24 +
          (stone - 0.5) * 34 +
          chiselBevel * 14 -
          mortar * 74;
        const rough = 198 + (0.5 - stone) * 34 + mortar * 52;
        const o = idx * 4;
        cData[o] = clampByte(lum);
        cData[o + 1] = clampByte(lum);
        cData[o + 2] = clampByte(lum * 0.985);
        cData[o + 3] = 255;

        const rb = clampByte(rough);
        rData[o] = rb;
        rData[o + 1] = rb;
        rData[o + 2] = rb;
        rData[o + 3] = 255;
      }
    }
  });
  return cachedStoneGateTextures;
}

export function getFloatingRockTextures(): SurfaceTextures {
  if (cachedFloatingRockTextures) return cachedFloatingRockTextures;

  const size = 512;
  const lowSize = 256;
  const fbmLow = buildPeriodicFbm(lowSize, 4, 4, 6151);
  const warpX = buildPeriodicFbm(lowSize, 6, 3, 6263);
  const warpY = buildPeriodicFbm(lowSize, 6, 3, 6379);
  const rock = buildPeriodicWorley(lowSize, 8, 6521, warpX, warpY, 1.35);
  const fineA = buildPeriodicValueField(size, 64, 6673);
  const fineB = buildPeriodicValueField(size, 128, 6827);

  cachedFloatingRockTextures = createPixelSurface(size, 9.5, (cData, rData, height) => {
    const twoPi = Math.PI * 2;
    for (let y = 0; y < size; y++) {
      const vNorm = y / size;
      const rowOff = y * size;
      for (let x = 0; x < size; x++) {
        const idx = rowOff + x;
        const macro = sampleBilinearPow2(fbmLow, lowSize, size, x, y);
        const wx = sampleBilinearPow2(warpX, lowSize, size, x, y);
        const edge = sampleBilinearPow2(rock.edge, lowSize, size, x, y);
        const cid = sampleBilinearPow2(rock.cellId, lowSize, size, x, y);
        const grain = fineA[idx] * 0.55 + fineB[idx] * 0.45;

        const strata = 0.5 + 0.5 * Math.sin(vNorm * 8 * twoPi + (wx - 0.5) * 3.8);
        const crevice = 1 - smoothstep01(0.015, 0.088, edge);
        const h =
          0.52 +
          (cid - 0.5) * 0.16 +
          (macro - 0.5) * 0.24 +
          (strata - 0.5) * 0.16 +
          (grain - 0.5) * 0.14 -
          crevice * 0.36;
        height[idx] = h;

        const lum =
          204 +
          (cid - 0.5) * 24 +
          (macro - 0.5) * 26 +
          (strata - 0.5) * 22 +
          (grain - 0.5) * 20 -
          crevice * 66;
        const rough = 216 + (0.5 - grain) * 24 + crevice * 36;
        const o = idx * 4;
        cData[o] = clampByte(lum);
        cData[o + 1] = clampByte(lum);
        cData[o + 2] = clampByte(lum);
        cData[o + 3] = 255;

        const rb = clampByte(rough);
        rData[o] = rb;
        rData[o + 1] = rb;
        rData[o + 2] = rb;
        rData[o + 3] = 255;
      }
    }
  });
  return cachedFloatingRockTextures;
}

/**
 * Seamless glassy black-ice texture triple: deep translucent blue-slate plates,
 * crisp multi-scale crystalline fracture lines, frosted stress seams, and very low
 * specular roughness so sunlight and environment reflections glint off the ice.
 */
export function getBlackIceTextures(): SurfaceTextures {
  if (cachedBlackIceTextures) return cachedBlackIceTextures;

  const size = 512;
  const { colorCanvas, cCtx, roughCanvas, rCtx, bumpCanvas, bCtx } = createCanvasTriple(size);
  const rand = createSeededRand(8831);

  // Smooth glossy deep-ice base
  cCtx.fillStyle = 'rgb(168, 202, 228)';
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(38, 38, 38)';
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = 'rgb(128, 128, 128)';
  bCtx.fillRect(0, 0, size, size);

  // Subsurface depth mottling (deep dark blue pockets + pale frozen shelf variations)
  for (let i = 0; i < 120; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 22 + rand() * 64;
    const isDeep = rand() > 0.42;
    const alpha = 0.06 + rand() * 0.1;
    drawWrapped(size, x, y, rad, (wx, wy) => {
      cCtx.fillStyle = isDeep
        ? `rgba(65, 112, 152, ${alpha})`
        : `rgba(218, 240, 255, ${alpha * 0.85})`;
      cCtx.beginPath();
      cCtx.arc(wx, wy, rad, 0, Math.PI * 2);
      cCtx.fill();

      const rVal = isDeep ? 22 : 92;
      rCtx.fillStyle = `rgba(${rVal}, ${rVal}, ${rVal}, ${alpha * 1.5})`;
      rCtx.beginPath();
      rCtx.arc(wx, wy, rad, 0, Math.PI * 2);
      rCtx.fill();
    });
  }

  // Subtle wind-buffed specular ice streaks (periodic along tile)
  for (let i = 0; i < 95; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 36 + rand() * 90;
    const ang = -0.25 + rand() * 0.5;
    const dx = Math.cos(ang) * len;
    const dy = Math.sin(ang) * len;
    drawWrapped(size, x, y, len + 4, (wx, wy) => {
      cCtx.strokeStyle = 'rgba(232, 246, 255, 0.12)';
      cCtx.lineWidth = 2.0 + rand() * 3.5;
      cCtx.beginPath();
      cCtx.moveTo(wx, wy);
      cCtx.lineTo(wx + dx, wy + dy);
      cCtx.stroke();

      rCtx.strokeStyle = 'rgba(130, 130, 130, 0.25)';
      rCtx.lineWidth = 3.0;
      rCtx.beginPath();
      rCtx.moveTo(wx, wy);
      rCtx.lineTo(wx + dx, wy + dy);
      rCtx.stroke();
    });
  }

  // Crisp multi-segment crystalline fracture veins (jagged hairline ice cracks)
  cCtx.lineCap = 'round';
  cCtx.lineJoin = 'round';
  rCtx.lineCap = 'round';
  bCtx.lineCap = 'round';
  for (let i = 0; i < 42; i++) {
    let cx = rand() * size;
    let cy = rand() * size;
    let ang = rand() * Math.PI * 2;
    const segs = 3 + Math.floor(rand() * 4);
    const brightCrack = rand() > 0.28;
    const pts: Array<[number, number]> = [[cx, cy]];
    for (let s = 0; s < segs; s++) {
      const segLen = 18 + rand() * 38;
      ang += (rand() - 0.5) * 0.95;
      cx += Math.cos(ang) * segLen;
      cy += Math.sin(ang) * segLen;
      pts.push([cx, cy]);
    }

    const strokeCrack = (ox: number, oy: number): void => {
      cCtx.strokeStyle = brightCrack ? 'rgba(195, 232, 255, 0.14)' : 'rgba(40, 78, 118, 0.18)';
      cCtx.lineWidth = 4.5;
      cCtx.beginPath();
      cCtx.moveTo(pts[0][0] + ox, pts[0][1] + oy);
      for (let s = 1; s < pts.length; s++) cCtx.lineTo(pts[s][0] + ox, pts[s][1] + oy);
      cCtx.stroke();

      cCtx.strokeStyle = brightCrack ? 'rgba(244, 252, 255, 0.72)' : 'rgba(145, 204, 240, 0.45)';
      cCtx.lineWidth = 1.15;
      cCtx.beginPath();
      cCtx.moveTo(pts[0][0] + ox, pts[0][1] + oy);
      for (let s = 1; s < pts.length; s++) cCtx.lineTo(pts[s][0] + ox, pts[s][1] + oy);
      cCtx.stroke();

      rCtx.strokeStyle = 'rgba(185, 185, 185, 0.72)';
      rCtx.lineWidth = 2.6;
      rCtx.beginPath();
      rCtx.moveTo(pts[0][0] + ox, pts[0][1] + oy);
      for (let s = 1; s < pts.length; s++) rCtx.lineTo(pts[s][0] + ox, pts[s][1] + oy);
      rCtx.stroke();

      bCtx.strokeStyle = 'rgba(44, 44, 44, 0.85)';
      bCtx.lineWidth = 1.8;
      bCtx.beginPath();
      bCtx.moveTo(pts[0][0] + ox, pts[0][1] + oy);
      for (let s = 1; s < pts.length; s++) bCtx.lineTo(pts[s][0] + ox, pts[s][1] + oy);
      bCtx.stroke();
    };

    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        strokeCrack(ox, oy);
      }
    }
  }

  // Tiny trapped air-bubble flecks & specular frost sparkle
  for (let i = 0; i < 650; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.7 + rand() * 1.4;
    const alpha = 0.16 + rand() * 0.25;
    drawWrapped(size, x, y, r + 1, (wx, wy) => {
      cCtx.fillStyle = `rgba(238, 250, 255, ${alpha})`;
      cCtx.beginPath();
      cCtx.arc(wx, wy, r, 0, Math.PI * 2);
      cCtx.fill();
    });
  }

  const normalCanvas = buildNormalCanvasFromBumpCanvas(bumpCanvas, size, 6.0);
  cachedBlackIceTextures = {
    map: configureTileTexture(colorCanvas, true, 4),
    roughnessMap: configureTileTexture(roughCanvas, false, 1),
    normalMap: configureTileTexture(normalCanvas, false, 4),
  };
  return cachedBlackIceTextures;
}

/**
 * Seamless coarse pebbled gravel-trap texture triple (neutral luminance so material color
 * tints it cleanly into every biome's native scree/cinder/regolith palette).
 */
export function getGravelTrapTextures(): SurfaceTextures {
  if (cachedGravelTrapTextures) return cachedGravelTrapTextures;

  const size = 512;
  const lowSize = 256;
  const fbmLow = buildPeriodicFbm(lowSize, 6, 3, 5179);
  const pebbles = buildPeriodicWorley(lowSize, 28, 5309);
  const finePebbles = buildPeriodicValueField(size, 128, 5443);

  cachedGravelTrapTextures = createPixelSurface(size, 9.0, (cData, rData, height) => {
    const twoPi = Math.PI * 2;
    for (let y = 0; y < size; y++) {
      const rowOff = y * size;
      for (let x = 0; x < size; x++) {
        const idx = rowOff + x;
        const uNorm = x / size;
        const macro = sampleBilinearPow2(fbmLow, lowSize, size, x, y);
        const f1 = sampleBilinearPow2(pebbles.f1, lowSize, size, x, y);
        const cid = sampleBilinearPow2(pebbles.cellId, lowSize, size, x, y);
        const rake = 0.5 + 0.5 * Math.sin(uNorm * 14 * twoPi);
        const pebbleDome = Math.max(0, 1 - f1 * 1.45);
        const fine = finePebbles[idx];

        const h = 0.35 + macro * 0.16 + rake * 0.14 + pebbleDome * 0.28 + fine * 0.12;
        height[idx] = h;

        const lum =
          196 +
          (macro - 0.5) * 26 +
          (rake - 0.5) * 18 +
          (cid - 0.5) * 44 * pebbleDome +
          (pebbleDome - 0.4) * 32 +
          (fine - 0.5) * 20;
        const rough = 228 + (0.5 - pebbleDome) * 26;
        const o = idx * 4;
        cData[o] = clampByte(lum);
        cData[o + 1] = clampByte(lum);
        cData[o + 2] = clampByte(lum);
        cData[o + 3] = 255;

        const rb = clampByte(rough);
        rData[o] = rb;
        rData[o + 1] = rb;
        rData[o + 2] = rb;
        rData[o + 3] = 255;
      }
    }
  });
  return cachedGravelTrapTextures;
}

/**
 * Seamless polished volcanic-glass obsidian texture triple: sleek low-roughness dark glass
 * slabs broken by crisp angular conchoidal facets and subtle iridescent mineral flecks.
 */
export function getObsidianGlassTextures(): SurfaceTextures {
  if (cachedObsidianGlassTextures) return cachedObsidianGlassTextures;

  const size = 512;
  const lowSize = 256;
  const warpX = buildPeriodicFbm(lowSize, 6, 3, 9421);
  const warpY = buildPeriodicFbm(lowSize, 6, 3, 9547);
  const facets = buildPeriodicWorley(lowSize, 7, 9679, warpX, warpY, 0.85);
  const fine = buildPeriodicValueField(size, 64, 9811);

  cachedObsidianGlassTextures = createPixelSurface(size, 7.6, (cData, rData, height) => {
    for (let y = 0; y < size; y++) {
      const rowOff = y * size;
      for (let x = 0; x < size; x++) {
        const idx = rowOff + x;
        const e1 = sampleBilinearPow2(facets.edge, lowSize, size, x, y);
        const f1 = sampleBilinearPow2(facets.f1, lowSize, size, x, y);
        const cid = sampleBilinearPow2(facets.cellId, lowSize, size, x, y);
        const seam = 1 - smoothstep01(0.008, 0.044, e1);
        // Conchoidal glassy fracture ripples radiating across each facet
        const conchoidal = 0.5 + 0.5 * Math.sin(f1 * 28.0 + cid * 12.0);
        const h = 0.52 + (cid - 0.5) * 0.22 + (conchoidal - 0.5) * 0.06 + (fine[idx] - 0.5) * 0.04 - seam * 0.28;
        height[idx] = h;

        let lum = 188 + (cid - 0.5) * 44 + (conchoidal - 0.5) * 14 + seam * 24;
        let r = lum * 0.96;
        let g = lum * 0.985;
        let b = lum * 1.07;

        let rough = 44 + (1 - cid) * 34 + seam * 120;
        const fleck = hashInt2(x, y, 9949);
        if (fleck > 0.985) {
          r += 24;
          g += 28;
          b += 54;
          rough = 22;
        }

        const o = idx * 4;
        cData[o] = clampByte(r);
        cData[o + 1] = clampByte(g);
        cData[o + 2] = clampByte(b);
        cData[o + 3] = 255;

        const rb = clampByte(rough);
        rData[o] = rb;
        rData[o + 1] = rb;
        rData[o + 2] = rb;
        rData[o + 3] = 255;
      }
    }
  });
  return cachedObsidianGlassTextures;
}

/**
 * Seamless high-grip dressed stone / racing ribbon surface (used for chicane_apron's
 * firm S-chicane ribbon and split_grip_curve's outer high-grip basalt lane).
 */
export function getRacingRibbonTextures(): SurfaceTextures {
  if (cachedRacingRibbonTextures) return cachedRacingRibbonTextures;

  const size = 256;
  const fbm = buildPeriodicFbm(size, 6, 3, 7333);
  const fine = buildPeriodicValueField(size, 96, 7457);

  cachedRacingRibbonTextures = createPixelSurface(size, 6.2, (cData, rData, height) => {
    const twoPi = Math.PI * 2;
    for (let y = 0; y < size; y++) {
      const rowOff = y * size;
      const jointY = Math.min(y % 64, 64 - (y % 64));
      const seam = 1 - smoothstep01(0.8, 2.5, jointY);
      for (let x = 0; x < size; x++) {
        const idx = rowOff + x;
        const groove = 0.5 + 0.5 * Math.sin((x / size) * 32 * twoPi);
        const agg = fbm[idx] * 0.45 + fine[idx] * 0.55;

        const h = 0.52 + (groove - 0.5) * 0.14 + (agg - 0.5) * 0.18 - seam * 0.3;
        height[idx] = h;

        const lum = 208 + (groove - 0.5) * 14 + (agg - 0.5) * 26 - seam * 56;
        const rough = 158 + (0.5 - agg) * 36 + seam * 52;
        const o = idx * 4;
        cData[o] = clampByte(lum * 0.99);
        cData[o + 1] = clampByte(lum);
        cData[o + 2] = clampByte(lum * 1.02);
        cData[o + 3] = 255;

        const rb = clampByte(rough);
        rData[o] = rb;
        rData[o + 1] = rb;
        rData[o + 2] = rb;
        rData[o + 3] = 255;
      }
    }
  });
  return cachedRacingRibbonTextures;
}

/**
 * Seamless weathered conductive-slate / sintered-alloy bed texture triple for `ion_conduit`:
 * subtle longitudinal brushed conductor grain, understated expansion seams, soft lunar-dust
 * patina, and zero directional arrows or arcade boost markings.
 */
export function getIonConduitTextures(): SurfaceTextures {
  if (cachedIonConduitTextures) return cachedIonConduitTextures;

  const size = 512;
  const { colorCanvas, cCtx, roughCanvas, rCtx, bumpCanvas, bCtx } = createCanvasTriple(size);
  const rand = createSeededRand(8317);

  paintOrganicBasePatches(size, rand, cCtx, rCtx, bCtx, {
    baseColor: 'rgb(188, 194, 208)',
    baseRough: 'rgb(122, 122, 122)',
    patchCount: 135,
    roughLow: 74,
    roughHigh: 196,
    bumpDelta: 16,
  });

  // Fine longitudinal brushed metallic-mineral grain (periodic across 512px)
  for (let x = 0; x < size; x += 4) {
    const phaseA = (x / size) * Math.PI * 2 * 16;
    const phaseB = (x / size) * Math.PI * 2 * 5;
    const wave = Math.sin(phaseA) * 0.55 + Math.cos(phaseB) * 0.45;
    const shade = 186 + Math.round(wave * 18);
    const bump = 128 + Math.round(wave * 16);
    const rough = 114 - Math.round(wave * 24);
    cCtx.fillStyle = `rgba(${shade}, ${shade + 4}, ${Math.min(255, shade + 12)}, 0.16)`;
    cCtx.fillRect(x, 0, 4, size);
    bCtx.fillStyle = `rgba(${bump}, ${bump}, ${bump}, 0.22)`;
    bCtx.fillRect(x, 0, 4, size);
    rCtx.fillStyle = `rgba(${rough}, ${rough}, ${rough}, 0.2)`;
    rCtx.fillRect(x, 0, 4, size);
  }

  // Subtle recessed brushed conductor inlays running straight along the channel
  for (const bandX of [64, 192, 320, 448]) {
    cCtx.fillStyle = 'rgba(136, 144, 166, 0.22)';
    cCtx.fillRect(bandX - 6, 0, 12, size);
    rCtx.fillStyle = 'rgba(68, 68, 68, 0.42)';
    rCtx.fillRect(bandX - 5, 0, 10, size);
    bCtx.fillStyle = 'rgba(98, 98, 98, 0.32)';
    bCtx.fillRect(bandX - 6, 0, 12, size);
  }

  // Fine longitudinal brushed scratches for tactile satin sheen
  for (let i = 0; i < 220; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const h = 28 + rand() * 88;
    const light = rand() > 0.48;
    const shade = light ? 220 : 148;
    drawWrapped(size, x, y, h, (wx, wy) => {
      cCtx.fillStyle = `rgba(${shade}, ${shade + 4}, ${Math.min(255, shade + 12)}, 0.08)`;
      cCtx.fillRect(wx, wy, 1.4, h);
      rCtx.fillStyle = light ? 'rgba(66, 66, 66, 0.16)' : 'rgba(182, 182, 182, 0.14)';
      rCtx.fillRect(wx, wy, 1.4, h);
    });
  }

  // Understated transverse weathered expansion joints (non-directional)
  for (let y = 0; y < size; y += 128) {
    cCtx.fillStyle = 'rgba(96, 102, 120, 0.28)';
    cCtx.fillRect(0, y, size, 2);
    cCtx.fillStyle = 'rgba(218, 224, 240, 0.11)';
    cCtx.fillRect(0, y + 2, size, 2);

    bCtx.fillStyle = 'rgba(72, 72, 72, 0.46)';
    bCtx.fillRect(0, y, size, 2);
    bCtx.fillStyle = 'rgba(156, 156, 156, 0.24)';
    bCtx.fillRect(0, y + 2, size, 2);

    rCtx.fillStyle = 'rgba(195, 195, 195, 0.45)';
    rCtx.fillRect(0, y, size, 3);
  }

  // Soft lunar regolith dust mottling & subtle starlight mineral flecks
  paintMineralGrit(size, rand, cCtx, rCtx, bCtx, 1650, true);

  const normalCanvas = buildNormalCanvasFromBumpCanvas(bumpCanvas, size, 5.6);
  cachedIonConduitTextures = {
    map: configureTileTexture(colorCanvas, true, 4),
    roughnessMap: configureTileTexture(roughCanvas, false, 1),
    normalMap: configureTileTexture(normalCanvas, false, 4),
  };
  return cachedIonConduitTextures;
}
