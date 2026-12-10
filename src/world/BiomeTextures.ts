import * as THREE from 'three';
import type { MapBiome, TrackFeature } from '../types';

export interface SurfaceTextures {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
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

export const SILT_RIBBON_HALF_WIDTH = 4.8;
export const THERMAL_STREAM_HALF_WIDTH = 3.6;
export const ION_CONDUIT_HALF_WIDTH = 3.2;
export const HAZARD_CORE_U = 0.42;
export const ASYM_FORK_DIVIDER_X = -3.5;

export function getSiltRibbonCenter(distance: number, halfW: number): number {
  return Math.sin(distance * 0.045) * halfW * 0.42;
}

export function getThermalStreamCenter(distance: number, halfW: number): number {
  return Math.sin(distance * 0.022) * halfW * 0.45;
}

export function getIonConduitCenter(distance: number, halfW: number): number {
  return Math.sin(distance * 0.018) * halfW * 0.36;
}

// ---- Lunar Crater Ridges layout (shared by terrain mesh, physics & VFX) ----
const LUNAR_CRATER_ROW_M = 62;
const LUNAR_CRATER_MARGIN_M = 28;

function craterHash(a: number, b: number): number {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/**
 * Samples the shallow dust-filled impact craters and raised ejecta rims of `lunar_craters`.
 * Each row places 2 off-center craters with staggered lateral shifts so a firm slate ridge
 * always weaves between them.
 */
export function getLunarCraterSample(
  distance: number,
  lateral: number,
  halfW: number,
  spanStart: number,
  spanEnd: number
): { height: number; dustFactor: number; rimFactor: number } {
  let height = 0;
  let dustFactor = 0;
  let rimFactor = 0;
  const k0 = Math.round(distance / LUNAR_CRATER_ROW_M);
  for (let k = k0 - 1; k <= k0 + 1; k++) {
    const rowDist = k * LUNAR_CRATER_ROW_M;
    if (rowDist < spanStart + LUNAR_CRATER_MARGIN_M || rowDist > spanEnd - LUNAR_CRATER_MARGIN_M) {
      continue;
    }
    const radius = Math.min(halfW * 0.38, 10.5 + craterHash(k, 5) * 3.2);
    const spread = halfW * (0.48 + craterHash(k, 7) * 0.14);
    const shift = (craterHash(k, 9) - 0.5) * halfW * 0.34;
    const lats = [shift - spread, shift + spread];
    for (let h = 0; h < lats.length; h++) {
      const da = distance - rowDist - (h === 0 ? -7 : 7);
      const dl = lateral - lats[h];
      const r = Math.hypot(da, dl) / radius;
      if (r < 1) {
        const bowl = 1 - r * r;
        height -= 3.4 * bowl * bowl;
        const dT = Math.min(1, Math.max(0, 1 - r / 0.88));
        dustFactor = Math.max(dustFactor, dT * dT * (3 - 2 * dT));
      }
      const rim = Math.exp(-Math.pow(((r - 1) * radius) / 3.4, 2));
      height += rim * 1.45;
      rimFactor = Math.max(rimFactor, rim);
    }
  }
  return { height, dustFactor, rimFactor };
}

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

function configureTileTexture(canvas: HTMLCanvasElement, isSRGB: boolean): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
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
    const rw = 1 + rand() * 3.0;
    const rh = 1 + rand() * 2.8;
    const isDark = rand() > 0.42;
    const cVal = isDark ? 138 + Math.floor(rand() * 52) : 238 + Math.floor(rand() * 17);
    const alpha = 0.16 + rand() * 0.24;

    drawWrapped(size, x, y, 4, (wx, wy) => {
      cCtx.fillStyle = `rgba(${cVal}, ${cVal}, ${cVal}, ${alpha})`;
      cCtx.fillRect(wx, wy, rw, rh);

      const rVal = isDark ? 245 : glossySpecs ? 70 : 165;
      rCtx.fillStyle = `rgba(${rVal}, ${rVal}, ${rVal}, ${alpha})`;
      rCtx.fillRect(wx, wy, rw, rh);

      const bVal = isDark ? 86 : 178;
      bCtx.fillStyle = `rgba(${bVal}, ${bVal}, ${bVal}, ${alpha})`;
      bCtx.fillRect(wx, wy, rw, rh);
    });
  }
}

export function getBiomeGroundTextures(biome: MapBiome): SurfaceTextures {
  const cached = groundTextureCache.get(biome);
  if (cached) return cached;

  const size = 512;
  const { colorCanvas, cCtx, roughCanvas, rCtx, bumpCanvas, bCtx } = createCanvasTriple(size);

  if (biome === 'desert' || biome === 'desert_geode') {
    const isGeode = biome === 'desert_geode';
    const rand = createSeededRand(isGeode ? 2117 : 1337);
    paintOrganicBasePatches(size, rand, cCtx, rCtx, bCtx, {
      baseColor: 'rgb(232, 232, 232)',
      baseRough: isGeode ? 'rgb(205, 205, 205)' : 'rgb(224, 224, 224)',
      patchCount: 150,
      roughLow: isGeode ? 155 : 192,
      roughHigh: 246,
      bumpDelta: 22,
    });

    // Wind-rippled sand wave bands (periodic across 512px for seamless tile)
    for (let y = 0; y < size; y += 8) {
      const wavePhase = (y / size) * Math.PI * 2 * 16;
      const shade = 205 + Math.round(Math.sin(wavePhase) * 24);
      const bump = 128 + Math.round(Math.sin(wavePhase) * 32);
      cCtx.fillStyle = `rgba(${shade}, ${shade}, ${shade}, 0.14)`;
      cCtx.fillRect(0, y, size, 5);
      bCtx.fillStyle = `rgba(${bump}, ${bump}, ${bump}, 0.24)`;
      bCtx.fillRect(0, y, size, 5);
    }

    // Longitudinal erosion & track striations
    for (let i = 0; i < 110; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const w = 1.5 + rand() * 4.5;
      const h = 30 + rand() * 88;
      const shade = rand() > 0.5 ? 182 : 248;
      const alpha = 0.08 + rand() * 0.1;
      drawWrapped(size, x, y, h, (wx, wy) => {
        cCtx.fillStyle = `rgba(${shade}, ${shade}, ${shade}, ${alpha})`;
        cCtx.fillRect(wx, wy, w, h);
        const bShade = shade < 210 ? 102 : 152;
        bCtx.fillStyle = `rgba(${bShade}, ${bShade}, ${bShade}, ${alpha * 1.25})`;
        bCtx.fillRect(wx, wy, w, h);
      });
    }

    paintMineralGrit(size, rand, cCtx, rCtx, bCtx, isGeode ? 4200 : 3400, isGeode);

    // Geode crystalline glitter flecks
    if (isGeode) {
      for (let i = 0; i < 240; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const rad = 1.5 + rand() * 2.5;
        drawWrapped(size, x, y, rad, (wx, wy) => {
          cCtx.fillStyle = rand() > 0.5 ? 'rgba(230, 200, 255, 0.38)' : 'rgba(180, 255, 240, 0.34)';
          cCtx.fillRect(wx, wy, rad, rad);
          rCtx.fillStyle = 'rgba(35, 35, 35, 0.75)';
          rCtx.fillRect(wx, wy, rad, rad);
          bCtx.fillStyle = 'rgba(220, 220, 220, 0.6)';
          bCtx.fillRect(wx, wy, rad, rad);
        });
      }
    }

    // Hairline sandstone fractures
    cCtx.lineCap = 'round';
    bCtx.lineCap = 'round';
    for (let i = 0; i < 80; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const dx = (rand() - 0.5) * 38;
      const dy = (rand() - 0.5) * 38;
      const lw = 0.8 + rand() * 1.3;
      drawWrapped(size, x, y, 40, (wx, wy) => {
        cCtx.strokeStyle = 'rgba(145, 145, 145, 0.24)';
        cCtx.lineWidth = lw;
        cCtx.beginPath();
        cCtx.moveTo(wx, wy);
        cCtx.lineTo(wx + dx, wy + dy);
        cCtx.stroke();

        bCtx.strokeStyle = 'rgba(70, 70, 70, 0.36)';
        bCtx.lineWidth = lw;
        bCtx.beginPath();
        bCtx.moveTo(wx, wy);
        bCtx.lineTo(wx + dx, wy + dy);
        bCtx.stroke();
      });
    }
  } else if (biome === 'volcanic') {
    const rand = createSeededRand(3091);
    paintOrganicBasePatches(size, rand, cCtx, rCtx, bCtx, {
      baseColor: 'rgb(212, 212, 212)',
      baseRough: 'rgb(210, 210, 210)',
      patchCount: 160,
      roughLow: 95,
      roughHigh: 245,
      bumpDelta: 34,
    });

    // Basalt fracture network & obsidian plate highlights
    cCtx.lineCap = 'round';
    bCtx.lineCap = 'round';
    for (let i = 0; i < 190; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const ang = rand() * Math.PI * 2;
      const len = 18 + rand() * 44;
      const dx = Math.cos(ang) * len;
      const dy = Math.sin(ang) * len;
      const lw = 1.1 + rand() * 1.8;
      const obsidianEdge = rand() > 0.72;
      drawWrapped(size, x, y, len + 4, (wx, wy) => {
        cCtx.strokeStyle = obsidianEdge ? 'rgba(248, 224, 210, 0.2)' : 'rgba(110, 110, 110, 0.42)';
        cCtx.lineWidth = lw;
        cCtx.beginPath();
        cCtx.moveTo(wx, wy);
        cCtx.lineTo(wx + dx, wy + dy);
        cCtx.stroke();

        rCtx.strokeStyle = obsidianEdge ? 'rgba(55, 55, 55, 0.7)' : 'rgba(245, 245, 245, 0.6)';
        rCtx.lineWidth = lw + 1;
        rCtx.beginPath();
        rCtx.moveTo(wx, wy);
        rCtx.lineTo(wx + dx, wy + dy);
        rCtx.stroke();

        bCtx.strokeStyle = 'rgba(42, 42, 42, 0.58)';
        bCtx.lineWidth = lw + 0.8;
        bCtx.beginPath();
        bCtx.moveTo(wx, wy);
        bCtx.lineTo(wx + dx, wy + dy);
        bCtx.stroke();
      });
    }

    paintMineralGrit(size, rand, cCtx, rCtx, bCtx, 3800, true);
  } else if (biome === 'glacier') {
    const rand = createSeededRand(4411);
    paintOrganicBasePatches(size, rand, cCtx, rCtx, bCtx, {
      baseColor: 'rgb(238, 242, 246)',
      baseRough: 'rgb(132, 132, 132)',
      patchCount: 150,
      roughLow: 42,
      roughHigh: 215,
      bumpDelta: 20,
    });

    // Crystalline shear veins and specular ice plates
    cCtx.lineCap = 'round';
    bCtx.lineCap = 'round';
    for (let i = 0; i < 160; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const ang = (rand() - 0.5) * 1.3;
      const len = 24 + rand() * 68;
      const dx = Math.cos(ang) * len;
      const dy = Math.sin(ang) * len;
      const bright = rand() > 0.35;
      drawWrapped(size, x, y, len + 4, (wx, wy) => {
        cCtx.strokeStyle = bright ? 'rgba(255, 255, 255, 0.36)' : 'rgba(175, 210, 230, 0.25)';
        cCtx.lineWidth = 1.0 + rand() * 1.4;
        cCtx.beginPath();
        cCtx.moveTo(wx, wy);
        cCtx.lineTo(wx + dx, wy + dy);
        cCtx.stroke();

        rCtx.strokeStyle = 'rgba(40, 40, 40, 0.55)';
        rCtx.lineWidth = 2.0;
        rCtx.beginPath();
        rCtx.moveTo(wx, wy);
        rCtx.lineTo(wx + dx, wy + dy);
        rCtx.stroke();

        bCtx.strokeStyle = bright ? 'rgba(182, 182, 182, 0.32)' : 'rgba(72, 72, 72, 0.36)';
        bCtx.lineWidth = 1.4;
        bCtx.beginPath();
        bCtx.moveTo(wx, wy);
        bCtx.lineTo(wx + dx, wy + dy);
        bCtx.stroke();
      });
    }

    paintMineralGrit(size, rand, cCtx, rCtx, bCtx, 2400, true);
  } else if (biome === 'skyway') {
    const rand = createSeededRand(5507);
    paintOrganicBasePatches(size, rand, cCtx, rCtx, bCtx, {
      baseColor: 'rgb(228, 232, 238)',
      baseRough: 'rgb(162, 162, 162)',
      patchCount: 110,
      roughLow: 95,
      roughHigh: 210,
      bumpDelta: 14,
    });

    // Architectural stone/alloy panel grid seams
    const step = 128;
    for (let p = 0; p < size; p += step) {
      cCtx.fillStyle = 'rgba(145, 155, 170, 0.26)';
      cCtx.fillRect(p, 0, 2, size);
      cCtx.fillRect(0, p, size, 2);

      bCtx.fillStyle = 'rgba(68, 68, 68, 0.45)';
      bCtx.fillRect(p, 0, 3, size);
      bCtx.fillRect(0, p, size, 3);

      rCtx.fillStyle = 'rgba(215, 215, 215, 0.55)';
      rCtx.fillRect(p, 0, 3, size);
      rCtx.fillRect(0, p, size, 3);
    }

    // Subtle brushed longitudinal striations
    for (let i = 0; i < 180; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const h = 24 + rand() * 72;
      const shade = rand() > 0.5 ? 245 : 190;
      drawWrapped(size, x, y, h, (wx, wy) => {
        cCtx.fillStyle = `rgba(${shade}, ${shade}, ${shade}, 0.08)`;
        cCtx.fillRect(wx, wy, 1.5, h);
        bCtx.fillStyle = `rgba(${shade > 210 ? 142 : 112}, ${shade > 210 ? 142 : 112}, ${shade > 210 ? 142 : 112}, 0.14)`;
        bCtx.fillRect(wx, wy, 1.5, h);
      });
    }

    paintMineralGrit(size, rand, cCtx, rCtx, bCtx, 1800, true);
  } else if (biome === 'badlands') {
    const rand = createSeededRand(6637);
    paintOrganicBasePatches(size, rand, cCtx, rCtx, bCtx, {
      baseColor: 'rgb(220, 224, 212)',
      baseRough: 'rgb(225, 225, 225)',
      patchCount: 165,
      roughLow: 155,
      roughHigh: 250,
      bumpDelta: 28,
    });

    // Cracked alkaline mud / sulfuric mineral crust lines
    cCtx.lineCap = 'round';
    bCtx.lineCap = 'round';
    for (let i = 0; i < 155; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const dx = (rand() - 0.5) * 44;
      const dy = (rand() - 0.5) * 44;
      const lw = 1.0 + rand() * 1.6;
      const mineralRim = rand() > 0.65;
      drawWrapped(size, x, y, 48, (wx, wy) => {
        cCtx.strokeStyle = mineralRim ? 'rgba(218, 240, 175, 0.22)' : 'rgba(120, 125, 105, 0.34)';
        cCtx.lineWidth = lw;
        cCtx.beginPath();
        cCtx.moveTo(wx, wy);
        cCtx.lineTo(wx + dx, wy + dy);
        cCtx.stroke();

        bCtx.strokeStyle = 'rgba(58, 58, 58, 0.48)';
        bCtx.lineWidth = lw + 0.5;
        bCtx.beginPath();
        bCtx.moveTo(wx, wy);
        bCtx.lineTo(wx + dx, wy + dy);
        bCtx.stroke();
      });
    }

    paintMineralGrit(size, rand, cCtx, rCtx, bCtx, 3600, false);
  } else {
    // starlight: dark lunar slate + iridescent mineral veins + micro-craters
    const rand = createSeededRand(7919);
    paintOrganicBasePatches(size, rand, cCtx, rCtx, bCtx, {
      baseColor: 'rgb(218, 222, 236)',
      baseRough: 'rgb(180, 180, 180)',
      patchCount: 150,
      roughLow: 75,
      roughHigh: 235,
      bumpDelta: 24,
    });

    // Micro-craters
    for (let i = 0; i < 65; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rad = 5 + rand() * 15;
      drawWrapped(size, x, y, rad + 2, (wx, wy) => {
        cCtx.strokeStyle = 'rgba(235, 240, 255, 0.16)';
        cCtx.lineWidth = 1.5;
        cCtx.beginPath();
        cCtx.arc(wx, wy, rad, 0, Math.PI * 2);
        cCtx.stroke();

        bCtx.fillStyle = 'rgba(84, 84, 84, 0.25)';
        bCtx.beginPath();
        bCtx.arc(wx, wy, rad * 0.85, 0, Math.PI * 2);
        bCtx.fill();

        bCtx.strokeStyle = 'rgba(185, 185, 185, 0.35)';
        bCtx.lineWidth = 1.8;
        bCtx.beginPath();
        bCtx.arc(wx, wy, rad, 0, Math.PI * 2);
        bCtx.stroke();
      });
    }

    // Subtle glowing mineral veins in albedo & glossy roughness
    for (let i = 0; i < 180; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rad = 1.4 + rand() * 2.4;
      drawWrapped(size, x, y, rad, (wx, wy) => {
        cCtx.fillStyle = rand() > 0.45 ? 'rgba(190, 210, 255, 0.32)' : 'rgba(160, 240, 255, 0.3)';
        cCtx.fillRect(wx, wy, rad, rad);
        rCtx.fillStyle = 'rgba(42, 42, 42, 0.72)';
        rCtx.fillRect(wx, wy, rad, rad);
      });
    }

    paintMineralGrit(size, rand, cCtx, rCtx, bCtx, 3200, true);
  }

  const result: SurfaceTextures = {
    map: configureTileTexture(colorCanvas, true),
    roughnessMap: configureTileTexture(roughCanvas, false),
    bumpMap: configureTileTexture(bumpCanvas, false),
  };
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

    bCtx.fillStyle = 'rgb(175, 175, 175)';
    bCtx.fillRect(0, y, size, 4);
    bCtx.fillStyle = 'rgb(95, 95, 95)';
    bCtx.fillRect(0, y + 4, size, 2);

    rCtx.fillStyle = 'rgb(170, 170, 170)';
    rCtx.fillRect(0, y, size, 5);
  }

  // Forward-pointing subtle chevron guide stripes
  cCtx.strokeStyle = 'rgba(235, 245, 255, 0.18)';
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
    bCtx.fillStyle = 'rgb(70, 70, 70)';
    bCtx.fillRect(x, 0, 2, size);
  }

  const rand = createSeededRand(4242);
  for (let i = 0; i < 650; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 1 + rand() * 3;
    const h = 1 + rand() * 3;
    const shade = rand() > 0.5 ? 245 : 130;
    cCtx.fillStyle = `rgba(${shade}, ${shade}, ${shade}, 0.16)`;
    cCtx.fillRect(x, y, w, h);
  }

  cachedRampTextures = {
    map: configureTileTexture(colorCanvas, true),
    roughnessMap: configureTileTexture(roughCanvas, false),
    bumpMap: configureTileTexture(bumpCanvas, false),
  };
  return cachedRampTextures;
}

export function getStoneGateTextures(): SurfaceTextures {
  if (cachedStoneGateTextures) return cachedStoneGateTextures;

  const size = 256;
  const { colorCanvas, cCtx, roughCanvas, rCtx, bumpCanvas, bCtx } = createCanvasTriple(size);
  const rand = createSeededRand(9001);

  paintOrganicBasePatches(size, rand, cCtx, rCtx, bCtx, {
    baseColor: 'rgb(218, 218, 218)',
    baseRough: 'rgb(208, 208, 208)',
    patchCount: 75,
    roughLow: 160,
    roughHigh: 242,
    bumpDelta: 22,
  });

  // Carved bevel & masonry bands
  for (let y = 0; y < size; y += 64) {
    cCtx.fillStyle = 'rgba(95, 95, 95, 0.34)';
    cCtx.fillRect(0, y, size, 3);
    bCtx.fillStyle = 'rgb(62, 62, 62)';
    bCtx.fillRect(0, y, size, 3);
    cCtx.fillStyle = 'rgba(248, 248, 248, 0.18)';
    cCtx.fillRect(0, y + 3, size, 2);
    bCtx.fillStyle = 'rgb(185, 185, 185)';
    bCtx.fillRect(0, y + 3, size, 2);
  }

  for (let x = 0; x < size; x += 128) {
    cCtx.fillStyle = 'rgba(110, 110, 110, 0.25)';
    cCtx.fillRect(x, 0, 2, size);
    bCtx.fillStyle = 'rgb(74, 74, 74)';
    bCtx.fillRect(x, 0, 2, size);
  }

  paintMineralGrit(size, rand, cCtx, rCtx, bCtx, 1200, false);

  cachedStoneGateTextures = {
    map: configureTileTexture(colorCanvas, true),
    roughnessMap: configureTileTexture(roughCanvas, false),
    bumpMap: configureTileTexture(bumpCanvas, false),
  };
  return cachedStoneGateTextures;
}

export function getFloatingRockTextures(): SurfaceTextures {
  if (cachedFloatingRockTextures) return cachedFloatingRockTextures;

  const size = 512;
  const { colorCanvas, cCtx, roughCanvas, rCtx, bumpCanvas, bCtx } = createCanvasTriple(size);
  const rand = createSeededRand(6151);

  paintOrganicBasePatches(size, rand, cCtx, rCtx, bCtx, {
    baseColor: 'rgb(206, 206, 206)',
    baseRough: 'rgb(228, 228, 228)',
    patchCount: 180,
    roughLow: 175,
    roughHigh: 250,
    bumpDelta: 34,
  });

  // Layered bedrock strata bands (periodic across 512px for seamless wrap)
  for (let y = 0; y < size; y += 16) {
    const phase = (y / size) * Math.PI * 2 * 8;
    const strataShade = 190 + Math.round(Math.sin(phase) * 28);
    const strataBump = 128 + Math.round(Math.sin(phase) * 38);
    cCtx.fillStyle = `rgba(${strataShade}, ${strataShade}, ${strataShade}, 0.16)`;
    cCtx.fillRect(0, y, size, 10);
    bCtx.fillStyle = `rgba(${strataBump}, ${strataBump}, ${strataBump}, 0.24)`;
    bCtx.fillRect(0, y, size, 10);
  }

  // Angular stone facet wedges
  for (let i = 0; i < 85; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 18 + rand() * 38;
    const h = 14 + rand() * 28;
    const dark = rand() > 0.45;
    const cVal = dark ? 156 + Math.floor(rand() * 24) : 228 + Math.floor(rand() * 18);
    const bVal = dark ? 84 : 172;
    const rVal = dark ? 245 : 185;
    const alpha = 0.14 + rand() * 0.12;
    drawWrapped(size, x, y, Math.max(w, h), (wx, wy) => {
      cCtx.fillStyle = `rgba(${cVal}, ${cVal}, ${cVal}, ${alpha})`;
      cCtx.beginPath();
      cCtx.moveTo(wx, wy);
      cCtx.lineTo(wx + w, wy + h * 0.25);
      cCtx.lineTo(wx + w * 0.72, wy + h);
      cCtx.lineTo(wx - w * 0.15, wy + h * 0.78);
      cCtx.closePath();
      cCtx.fill();

      bCtx.fillStyle = `rgba(${bVal}, ${bVal}, ${bVal}, ${alpha * 1.4})`;
      bCtx.beginPath();
      bCtx.moveTo(wx, wy);
      bCtx.lineTo(wx + w, wy + h * 0.25);
      bCtx.lineTo(wx + w * 0.72, wy + h);
      bCtx.lineTo(wx - w * 0.15, wy + h * 0.78);
      bCtx.closePath();
      bCtx.fill();

      rCtx.fillStyle = `rgba(${rVal}, ${rVal}, ${rVal}, ${alpha})`;
      rCtx.fillRect(wx, wy, w * 0.7, h * 0.7);
    });
  }

  // Deep fractured rock crevices
  cCtx.lineCap = 'round';
  bCtx.lineCap = 'round';
  for (let i = 0; i < 165; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const ang = rand() * Math.PI * 2;
    const len = 20 + rand() * 52;
    const dx = Math.cos(ang) * len;
    const dy = Math.sin(ang) * len;
    const lw = 1.2 + rand() * 1.9;
    drawWrapped(size, x, y, len + 4, (wx, wy) => {
      cCtx.strokeStyle = 'rgba(92, 92, 92, 0.38)';
      cCtx.lineWidth = lw;
      cCtx.beginPath();
      cCtx.moveTo(wx, wy);
      cCtx.lineTo(wx + dx, wy + dy);
      cCtx.stroke();

      bCtx.strokeStyle = 'rgba(38, 38, 38, 0.62)';
      bCtx.lineWidth = lw + 0.8;
      bCtx.beginPath();
      bCtx.moveTo(wx, wy);
      bCtx.lineTo(wx + dx, wy + dy);
      bCtx.stroke();
    });
  }

  paintMineralGrit(size, rand, cCtx, rCtx, bCtx, 3800, false);

  cachedFloatingRockTextures = {
    map: configureTileTexture(colorCanvas, true),
    roughnessMap: configureTileTexture(roughCanvas, false),
    bumpMap: configureTileTexture(bumpCanvas, false),
  };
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
  rCtx.fillStyle = 'rgb(42, 42, 42)';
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

      const rVal = isDeep ? 24 : 96;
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
      // Soft frozen subsurface halo under main cracks
      cCtx.strokeStyle = brightCrack ? 'rgba(195, 232, 255, 0.14)' : 'rgba(40, 78, 118, 0.18)';
      cCtx.lineWidth = 4.5;
      cCtx.beginPath();
      cCtx.moveTo(pts[0][0] + ox, pts[0][1] + oy);
      for (let s = 1; s < pts.length; s++) cCtx.lineTo(pts[s][0] + ox, pts[s][1] + oy);
      cCtx.stroke();

      // Razor-sharp hairline crack highlight
      cCtx.strokeStyle = brightCrack ? 'rgba(244, 252, 255, 0.72)' : 'rgba(145, 204, 240, 0.45)';
      cCtx.lineWidth = 1.15;
      cCtx.beginPath();
      cCtx.moveTo(pts[0][0] + ox, pts[0][1] + oy);
      for (let s = 1; s < pts.length; s++) cCtx.lineTo(pts[s][0] + ox, pts[s][1] + oy);
      cCtx.stroke();

      // Frosted roughness along the fracture
      rCtx.strokeStyle = 'rgba(185, 185, 185, 0.72)';
      rCtx.lineWidth = 2.6;
      rCtx.beginPath();
      rCtx.moveTo(pts[0][0] + ox, pts[0][1] + oy);
      for (let s = 1; s < pts.length; s++) rCtx.lineTo(pts[s][0] + ox, pts[s][1] + oy);
      rCtx.stroke();

      // Crisp incised bump crease
      bCtx.strokeStyle = 'rgba(54, 54, 54, 0.75)';
      bCtx.lineWidth = 1.6;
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

  cachedBlackIceTextures = {
    map: configureTileTexture(colorCanvas, true),
    roughnessMap: configureTileTexture(roughCanvas, false),
    bumpMap: configureTileTexture(bumpCanvas, false),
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
  const { colorCanvas, cCtx, roughCanvas, rCtx, bumpCanvas, bCtx } = createCanvasTriple(size);
  const rand = createSeededRand(5179);

  paintOrganicBasePatches(size, rand, cCtx, rCtx, bCtx, {
    baseColor: 'rgb(206, 206, 206)',
    baseRough: 'rgb(238, 238, 238)',
    patchCount: 140,
    roughLow: 210,
    roughHigh: 252,
    bumpDelta: 26,
  });

  // Subtle raked gravel-trap grooves (periodic across 512px)
  for (let x = 0; x < size; x += 4) {
    const phase = (x / size) * Math.PI * 2 * 14;
    const shade = 200 + Math.round(Math.sin(phase) * 20);
    const bump = 128 + Math.round(Math.sin(phase) * 32);
    cCtx.fillStyle = `rgba(${shade}, ${shade}, ${shade}, 0.15)`;
    cCtx.fillRect(x, 0, 4, size);
    bCtx.fillStyle = `rgba(${bump}, ${bump}, ${bump}, 0.28)`;
    bCtx.fillRect(x, 0, 4, size);
  }

  // Dense multi-scale angular pebbles with drop-shadow depth
  for (let i = 0; i < 4200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const big = rand() > 0.86;
    const rx = big ? 2.4 + rand() * 3.4 : 1.0 + rand() * 2.1;
    const ry = rx * (0.65 + rand() * 0.55);
    const tone = rand() > 0.45 ? 222 + Math.floor(rand() * 30) : 122 + Math.floor(rand() * 52);
    const alpha = big ? 0.52 + rand() * 0.28 : 0.28 + rand() * 0.28;

    drawWrapped(size, x, y, rx + 3, (wx, wy) => {
      // Tiny dark underside shadow for tactile 3D pebble relief
      cCtx.fillStyle = `rgba(65, 65, 65, ${alpha * 0.55})`;
      cCtx.fillRect(wx + 1.1, wy + 1.1, rx, ry);
      cCtx.fillStyle = `rgba(${tone}, ${tone}, ${tone}, ${alpha})`;
      cCtx.fillRect(wx, wy, rx, ry);

      bCtx.fillStyle = `rgba(56, 56, 56, ${alpha * 0.7})`;
      bCtx.fillRect(wx + 1.0, wy + 1.0, rx, ry);
      const bVal = tone > 180 ? 204 : 92;
      bCtx.fillStyle = `rgba(${bVal}, ${bVal}, ${bVal}, ${alpha})`;
      bCtx.fillRect(wx, wy, rx, ry);
    });
  }

  cachedGravelTrapTextures = {
    map: configureTileTexture(colorCanvas, true),
    roughnessMap: configureTileTexture(roughCanvas, false),
    bumpMap: configureTileTexture(bumpCanvas, false),
  };
  return cachedGravelTrapTextures;
}

/**
 * Seamless polished volcanic-glass obsidian texture triple: sleek low-roughness dark glass
 * slabs broken by crisp angular conchoidal facets and subtle iridescent mineral flecks.
 */
export function getObsidianGlassTextures(): SurfaceTextures {
  if (cachedObsidianGlassTextures) return cachedObsidianGlassTextures;

  const size = 512;
  const { colorCanvas, cCtx, roughCanvas, rCtx, bumpCanvas, bCtx } = createCanvasTriple(size);
  const rand = createSeededRand(9421);

  cCtx.fillStyle = 'rgb(192, 198, 218)';
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(56, 56, 56)';
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = 'rgb(128, 128, 128)';
  bCtx.fillRect(0, 0, size, size);

  // Angular volcanic-glass fracture planes
  for (let i = 0; i < 75; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 24 + rand() * 54;
    const h = 20 + rand() * 48;
    const bright = rand() > 0.48;
    const cVal = bright ? 222 + Math.floor(rand() * 26) : 142 + Math.floor(rand() * 28);
    const rVal = bright ? 34 : 96;
    const bVal = bright ? 158 : 100;
    const alpha = 0.14 + rand() * 0.14;
    drawWrapped(size, x, y, Math.max(w, h) + 4, (wx, wy) => {
      cCtx.fillStyle = `rgba(${cVal}, ${cVal}, ${Math.min(255, cVal + 14)}, ${alpha})`;
      cCtx.beginPath();
      cCtx.moveTo(wx, wy);
      cCtx.lineTo(wx + w, wy + h * 0.22);
      cCtx.lineTo(wx + w * 0.68, wy + h);
      cCtx.lineTo(wx - w * 0.12, wy + h * 0.72);
      cCtx.closePath();
      cCtx.fill();

      rCtx.fillStyle = `rgba(${rVal}, ${rVal}, ${rVal}, ${alpha * 1.8})`;
      rCtx.beginPath();
      rCtx.moveTo(wx, wy);
      rCtx.lineTo(wx + w, wy + h * 0.22);
      rCtx.lineTo(wx + w * 0.68, wy + h);
      rCtx.lineTo(wx - w * 0.12, wy + h * 0.72);
      rCtx.closePath();
      rCtx.fill();

      bCtx.fillStyle = `rgba(${bVal}, ${bVal}, ${bVal}, ${alpha * 1.4})`;
      bCtx.beginPath();
      bCtx.moveTo(wx, wy);
      bCtx.lineTo(wx + w, wy + h * 0.22);
      bCtx.lineTo(wx + w * 0.68, wy + h);
      bCtx.lineTo(wx - w * 0.12, wy + h * 0.72);
      bCtx.closePath();
      bCtx.fill();
    });
  }

  // Crisp glassy hairline seams
  cCtx.lineCap = 'round';
  bCtx.lineCap = 'round';
  for (let i = 0; i < 95; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const ang = rand() * Math.PI * 2;
    const len = 20 + rand() * 48;
    const dx = Math.cos(ang) * len;
    const dy = Math.sin(ang) * len;
    drawWrapped(size, x, y, len + 4, (wx, wy) => {
      cCtx.strokeStyle = 'rgba(220, 228, 255, 0.22)';
      cCtx.lineWidth = 1.0;
      cCtx.beginPath();
      cCtx.moveTo(wx, wy);
      cCtx.lineTo(wx + dx, wy + dy);
      cCtx.stroke();

      rCtx.strokeStyle = 'rgba(185, 185, 185, 0.6)';
      rCtx.lineWidth = 1.6;
      rCtx.beginPath();
      rCtx.moveTo(wx, wy);
      rCtx.lineTo(wx + dx, wy + dy);
      rCtx.stroke();

      bCtx.strokeStyle = 'rgba(66, 66, 66, 0.65)';
      bCtx.lineWidth = 1.3;
      bCtx.beginPath();
      bCtx.moveTo(wx, wy);
      bCtx.lineTo(wx + dx, wy + dy);
      bCtx.stroke();
    });
  }

  // Faint starlight crystalline flecks
  for (let i = 0; i < 220; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 1.0 + rand() * 1.8;
    drawWrapped(size, x, y, rad + 1, (wx, wy) => {
      cCtx.fillStyle = rand() > 0.5 ? 'rgba(165, 180, 252, 0.34)' : 'rgba(125, 211, 252, 0.3)';
      cCtx.fillRect(wx, wy, rad, rad);
      rCtx.fillStyle = 'rgba(26, 26, 26, 0.8)';
      rCtx.fillRect(wx, wy, rad, rad);
    });
  }

  cachedObsidianGlassTextures = {
    map: configureTileTexture(colorCanvas, true),
    roughnessMap: configureTileTexture(roughCanvas, false),
    bumpMap: configureTileTexture(bumpCanvas, false),
  };
  return cachedObsidianGlassTextures;
}

/**
 * Seamless high-grip dressed stone / racing ribbon surface (used for chicane_apron's
 * firm S-chicane ribbon and split_grip_curve's outer high-grip basalt lane).
 */
export function getRacingRibbonTextures(): SurfaceTextures {
  if (cachedRacingRibbonTextures) return cachedRacingRibbonTextures;

  const size = 256;
  const { colorCanvas, cCtx, roughCanvas, rCtx, bumpCanvas, bCtx } = createCanvasTriple(size);
  const rand = createSeededRand(7333);

  cCtx.fillStyle = 'rgb(208, 210, 214)';
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(158, 158, 158)';
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = 'rgb(128, 128, 128)';
  bCtx.fillRect(0, 0, size, size);

  // Subtle longitudinal traction grooves & racing-line polish
  for (let x = 0; x < size; x += 8) {
    const shade = x % 16 === 0 ? 196 : 216;
    cCtx.fillStyle = `rgba(${shade}, ${shade}, ${shade}, 0.2)`;
    cCtx.fillRect(x, 0, 3, size);
    bCtx.fillStyle = x % 16 === 0 ? 'rgba(104, 104, 104, 0.28)' : 'rgba(148, 148, 148, 0.22)';
    bCtx.fillRect(x, 0, 3, size);
  }

  // Subtle transverse dressed-stone expansion seams
  for (let y = 0; y < size; y += 64) {
    cCtx.fillStyle = 'rgba(115, 118, 126, 0.28)';
    cCtx.fillRect(0, y, size, 2);
    bCtx.fillStyle = 'rgba(72, 72, 72, 0.45)';
    bCtx.fillRect(0, y, size, 2);
  }

  // Fine high-grip aggregate micro-grit
  paintMineralGrit(size, rand, cCtx, rCtx, bCtx, 1500, false);

  cachedRacingRibbonTextures = {
    map: configureTileTexture(colorCanvas, true),
    roughnessMap: configureTileTexture(roughCanvas, false),
    bumpMap: configureTileTexture(bumpCanvas, false),
  };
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

  cachedIonConduitTextures = {
    map: configureTileTexture(colorCanvas, true),
    roughnessMap: configureTileTexture(roughCanvas, false),
    bumpMap: configureTileTexture(bumpCanvas, false),
  };
  return cachedIonConduitTextures;
}
