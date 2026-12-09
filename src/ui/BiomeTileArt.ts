import type { MapBiome } from '../types';

export interface BiomeTileMeta {
  /** Short, easily-localizable biome label. */
  label: string;
}

export const BIOME_TILE_META: Record<MapBiome, BiomeTileMeta> = {
  desert: { label: 'Desert' },
  volcanic: { label: 'Volcanic' },
  glacier: { label: 'Glacier' },
  skyway: { label: 'Skyway' },
  desert_geode: { label: 'Geode' },
  badlands: { label: 'Badlands' },
  starlight: { label: 'Starlight' },
};

/**
 * Maps that currently have their own dedicated bespoke AI banner in `public/maps/<id>.jpg`.
 * When additional banners are generated, simply add their IDs here.
 */
const DEDICATED_AI_BANNERS: ReadonlySet<string> = new Set([
  'map1_dustveil',
  'map2_crimson_rift',
  'map3_frostspire',
  'map4_zenith_skyway',
  'map5_dune_labyrinth',
  'map6_sunstone_arches',
  'map7_emerald_oasis_loop',
  'map8_glacier_halfpipe',
  'map9_cloudspan_causeway',
  'map10_amber_mesa',
  'map11_cinder_bowl_loop',
  'map12_copperhead_whoops',
  'map13_overpass_canyon',
  'map14_zephyr_ridge',
  'map15_shale_cascade',
  'map16_acid_caldera',
  'map17_reactor_gates_loop',
  'map18_widowmaker_helix',
  'map19_great_rift_odyssey',
  'map20_skyfall_ruins',
  'map21_graveyard_gauntlet',
  'map22_obsidian_vortex',
  'map23_cryo_abyss_run',
  'map24_colossus_grand_prix',
  'map25_trans_planetary_marathon',
  'map26_astral_basin_loop',
  'map27_mirage_delta',
  'map28_alpine_ski_jump',
  'map29_sunburst_mesa',
  'map30_frosted_tarn_loop',
  'map31_crater_hop_basin',
  'map32_ember_creek_run',
  'map33_cloudcrest_glide_split',
  'map34_twin_canyon_crossroads',
  'map35_redrock_apex_gp',
  'map36_scrapyard_split_loop',
  'map37_obsidian_conduit',
  'map38_sandstone_funnel',
  'map39_amethyst_dune_split',
  'map40_cinder_ridge_matchup',
  'map41_crystal_ledge_switchback',
  'map42_wreckage_canyon_slalom',
  'map43_caldera_thermal_loop',
  'map44_starlight_conduit_loop',
  'map45_black_ice_descent',
]);

/**
 * Biome-matched AI concept art pool used cleanly for maps awaiting their individual artwork,
 * ensuring zero 404s and cohesive AAA visuals across all 60 tracks.
 */
const BIOME_AI_BANNER_POOL: Record<MapBiome, readonly string[]> = {
  desert: [
    'map1_dustveil',
    'map6_sunstone_arches',
    'map10_amber_mesa',
    'map19_great_rift_odyssey',
    'map27_mirage_delta',
    'map35_redrock_apex_gp',
    'map38_sandstone_funnel',
  ],
  volcanic: [
    'map2_crimson_rift',
    'map11_cinder_bowl_loop',
    'map18_widowmaker_helix',
    'map25_trans_planetary_marathon',
    'map32_ember_creek_run',
    'map40_cinder_ridge_matchup',
    'map43_caldera_thermal_loop',
  ],
  glacier: [
    'map3_frostspire',
    'map8_glacier_halfpipe',
    'map15_shale_cascade',
    'map23_cryo_abyss_run',
    'map28_alpine_ski_jump',
    'map30_frosted_tarn_loop',
    'map45_black_ice_descent',
  ],
  skyway: [
    'map4_zenith_skyway',
    'map9_cloudspan_causeway',
    'map14_zephyr_ridge',
    'map20_skyfall_ruins',
    'map24_colossus_grand_prix',
    'map33_cloudcrest_glide_split',
  ],
  desert_geode: [
    'map5_dune_labyrinth',
    'map7_emerald_oasis_loop',
    'map13_overpass_canyon',
    'map29_sunburst_mesa',
    'map34_twin_canyon_crossroads',
    'map39_amethyst_dune_split',
    'map41_crystal_ledge_switchback',
  ],
  badlands: [
    'map12_copperhead_whoops',
    'map16_acid_caldera',
    'map21_graveyard_gauntlet',
    'map31_crater_hop_basin',
    'map36_scrapyard_split_loop',
    'map42_wreckage_canyon_slalom',
  ],
  starlight: [
    'map17_reactor_gates_loop',
    'map22_obsidian_vortex',
    'map26_astral_basin_loop',
    'map37_obsidian_conduit',
    'map44_starlight_conduit_loop',
  ],
};

export interface MapBannerAsset {
  url: string;
  /** Slight horizontal mirror on fallback variants so neighboring same-biome cards feel distinct. */
  mirrorX: boolean;
  /** Subtle vertical focal shift (percentage) for visual variety. */
  posY: string;
}

export function getMapBannerAsset(
  mapId: string,
  biome: MapBiome,
  trackNumber: number
): MapBannerAsset {
  if (DEDICATED_AI_BANNERS.has(mapId)) {
    return {
      url: `./maps/${mapId}.jpg`,
      mirrorX: false,
      posY: '50%',
    };
  }

  const pool = BIOME_AI_BANNER_POOL[biome] ?? BIOME_AI_BANNER_POOL.desert;
  const idx = ((trackNumber - 1) % pool.length + pool.length) % pool.length;
  const chosenId = pool[idx];
  const mirrorX = trackNumber % 2 === 0;
  const posYOptions = ['44%', '50%', '56%'];
  const posY = posYOptions[(trackNumber - 1) % posYOptions.length];

  return {
    url: `./maps/${chosenId}.jpg`,
    mirrorX,
    posY,
  };
}

/* ============================================================================
 * Seamless Procedural Elemental Textures & Bespoke SVG FX for Race Buttons
 * ============================================================================ */

let buttonTexturesInjected = false;

function hash3D(ix: number, iy: number, iz: number, seed: number): number {
  let n =
    Math.imul(ix, 374761393) +
    Math.imul(iy, 668265263) +
    Math.imul(iz, 1274126177) +
    Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function smoothstep(t: number): number {
  const c = t < 0 ? 0 : t > 1 ? 1 : t;
  return c * c * (3 - 2 * c);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function valueNoise3D(x: number, y: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = smoothstep(x - ix);
  const fy = smoothstep(y - iy);
  const fz = smoothstep(z - iz);

  const c000 = hash3D(ix, iy, iz, seed);
  const c100 = hash3D(ix + 1, iy, iz, seed);
  const c010 = hash3D(ix, iy + 1, iz, seed);
  const c110 = hash3D(ix + 1, iy + 1, iz, seed);
  const c001 = hash3D(ix, iy, iz + 1, seed);
  const c101 = hash3D(ix + 1, iy, iz + 1, seed);
  const c011 = hash3D(ix, iy + 1, iz + 1, seed);
  const c111 = hash3D(ix + 1, iy + 1, iz + 1, seed);

  const x00 = lerp(c000, c100, fx);
  const x10 = lerp(c010, c110, fx);
  const x01 = lerp(c001, c101, fx);
  const x11 = lerp(c011, c111, fx);

  return lerp(lerp(x00, x10, fy), lerp(x01, x11, fy), fz);
}

/**
 * Horizontally seamless noise using cylindrical projection (cos/sin on U)
 * so scrolling `background-position-x` loops infinitely with zero seam jump!
 */
function seamlessFbmX(u: number, v: number, radius: number, vScale: number, seed: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let rad = radius;
  let vs = vScale;
  const ang = u * Math.PI * 2;
  const cu = Math.cos(ang);
  const su = Math.sin(ang);

  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise3D(cu * rad + 10, su * rad + 10, v * vs, seed + i * 97);
    norm += amp;
    rad *= 2.0;
    vs *= 2.0;
    amp *= 0.5;
  }
  return sum / norm;
}

function buildSeamlessTexture(
  w: number,
  h: number,
  paintPixel: (u: number, v: number) => [number, number, number, number]
): string {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const img = ctx.createImageData(w, h);
  const data = img.data;
  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const [r, g, b, a] = paintPixel(u, v);
      const idx = (y * w + x) * 4;
      data[idx] = Math.min(255, Math.max(0, r));
      data[idx + 1] = Math.min(255, Math.max(0, g));
      data[idx + 2] = Math.min(255, Math.max(0, b));
      data[idx + 3] = Math.min(255, Math.max(0, a));
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL('image/png');
}

/**
 * Lazily generates seamless looping textures (molten lava, floating volcanic basalt crust,
 * desert blowing sand ripples, badlands bubbling acid veins) and binds them to CSS custom
 * properties on `:root` once per session.
 */
export function ensureRaceButtonTextures(): void {
  if (buttonTexturesInjected || typeof document === 'undefined') return;
  buttonTexturesInjected = true;

  const root = document.documentElement.style;

  // 1. Volcanic Layer A: Seamless incandescent flowing molten magma rivers
  const lavaFlowUrl = buildSeamlessTexture(240, 56, (u, v) => {
    const warp = seamlessFbmX(u, v, 1.4, 2.2, 17, 3) * 0.42;
    const n1 = seamlessFbmX((u + warp * 0.35) % 1, v + warp * 0.65, 2.2, 3.2, 41, 4);
    const n2 = seamlessFbmX((u - warp * 0.25 + 1) % 1, v * 1.4 - warp * 0.4, 3.4, 4.4, 83, 3);

    // Ridge-like incandescent lava veins flowing horizontally
    const ridge = 1 - Math.abs(n1 * 2 - 1);
    const heat = clamp01(Math.pow(ridge, 1.65) * 0.8 + n2 * 0.42);
    const core = clamp01((heat - 0.68) * 3.1);

    // Deep charred volcanic crimson -> glowing magma orange -> white-hot yellow core
    let r = lerp(52, 248, clamp01(heat * 1.35));
    let g = lerp(10, 128, Math.pow(heat, 1.5));
    let b = lerp(8, 22, Math.pow(heat, 2.2));

    r = lerp(r, 255, core);
    g = lerp(g, 238, core * 0.92);
    b = lerp(b, 130, core * 0.78);

    return [r, g, b, 255];
  });

  // 2. Volcanic Layer B: Semi-transparent drifting charred basalt crust plates over lava
  const lavaCrustUrl = buildSeamlessTexture(240, 56, (u, v) => {
    const n = seamlessFbmX(u, v, 2.8, 3.8, 211, 4);
    const crust = smoothstep((n - 0.46) / 0.22);
    const edgeGlow = clamp01(1 - Math.abs(n - 0.5) * 10);
    const r = lerp(255, 24, crust) * (1 - edgeGlow * 0.2) + edgeGlow * 90;
    const g = lerp(90, 11, crust) + edgeGlow * 26;
    const b = lerp(12, 12, crust);
    const a = crust * 208 + edgeGlow * 64;
    return [r, g, b, a];
  });

  // 3. Desert: Seamless wind-rippled sandstone & blowing golden sand gusts
  const desertSandUrl = buildSeamlessTexture(240, 56, (u, v) => {
    const warp = seamlessFbmX(u, v, 1.5, 2.2, 307, 3) * 0.5;
    const dune = Math.sin((v * 5.5 + u * 4 + warp * 3.2) * Math.PI) * 0.5 + 0.5;
    const grain = seamlessFbmX(u, v, 7.0, 9.0, 419, 3);
    const shade = clamp01(dune * 0.62 + grain * 0.38);
    const r = lerp(122, 238, shade);
    const g = lerp(58, 158, shade);
    const b = lerp(22, 74, shade);
    return [r, g, b, 255];
  });

  // 4. Badlands: Seamless cracked weathered shale with glowing acid-lime sulfur rivers
  const badlandsAcidUrl = buildSeamlessTexture(240, 56, (u, v) => {
    const warp = seamlessFbmX(u, v, 1.6, 2.4, 521, 3) * 0.4;
    const n = seamlessFbmX((u + warp * 0.3) % 1, v + warp * 0.5, 2.6, 3.6, 613, 4);
    const fissure = clamp01(Math.pow(1 - Math.abs(n * 2 - 1), 2.4));
    const core = clamp01((fissure - 0.55) * 2.5);
    const r = lerp(34, 168, fissure) + core * 52;
    const g = lerp(48, 224, fissure) + core * 31;
    const b = lerp(22, 42, fissure) + core * 48;
    return [r, g, b, 255];
  });

  if (lavaFlowUrl) root.setProperty('--race-tex-lava', `url("${lavaFlowUrl}")`);
  if (lavaCrustUrl) root.setProperty('--race-tex-lava-crust', `url("${lavaCrustUrl}")`);
  if (desertSandUrl) root.setProperty('--race-tex-desert', `url("${desertSandUrl}")`);
  if (badlandsAcidUrl) root.setProperty('--race-tex-badlands', `url("${badlandsAcidUrl}")`);
}

/**
 * Returns biome-specific inner FX HTML (inline SVG ice crystals/icicles/cracks, rising embers,
 * amethyst crystal shards, drifting clouds, rising acid bubbles, or warp star-streaks)
 * embedded cleanly inside each `.btn-race` button.
 */
export function renderRaceButtonFxHtml(biome: MapBiome): string {
  switch (biome) {
    case 'glacier':
      return `
        <span class="btn-race-fx btn-fx-glacier-sheen" aria-hidden="true"></span>
        <svg class="btn-race-svg btn-svg-glacier" viewBox="0 0 220 44" preserveAspectRatio="none" aria-hidden="true">
          <!-- Hanging icicles crystallizing along top rim on hover -->
          <path class="ice-icicles" d="M0,0 L220,0 L220,7 L212,16 L205,6 L195,19 L188,6 L176,14 L169,5 L156,18 L149,6 L136,12 L129,5 L116,17 L109,5 L95,14 L88,6 L74,20 L66,6 L52,13 L45,5 L31,18 L24,6 L12,15 L5,5 L0,10 Z" />
          <!-- Jagged ice cracks snapping outward on freeze -->
          <g class="ice-cracks" fill="none" stroke-linecap="round" stroke-linejoin="round">
            <path class="ice-crack-path" d="M0,26 L22,20 L38,29 L58,19 L74,25" />
            <path class="ice-crack-path" d="M22,20 L31,8" />
            <path class="ice-crack-path" d="M220,16 L196,24 L178,15 L158,27 L142,21" />
            <path class="ice-crack-path" d="M196,24 L188,37" />
            <path class="ice-crack-path" d="M64,44 L80,34 L98,39" />
            <path class="ice-crack-path" d="M164,44 L148,35 L134,40" />
          </g>
          <!-- Corner frost fern crystals -->
          <g class="ice-ferns" fill="none" stroke-linecap="round">
            <path d="M2,42 L18,28 M9,36 L8,29 M13,32 L20,33 M14,31 L14,24" />
            <path d="M218,42 L202,28 M211,36 L212,29 M207,32 L200,33 M206,31 L206,24" />
            <path d="M2,2 L16,14 M8,7 L15,6 M11,10 L10,16" />
            <path d="M218,2 L204,14 M212,7 L205,6 M209,10 L210,16" />
          </g>
        </svg>
      `;

    case 'volcanic':
      return `
        <span class="btn-race-fx btn-fx-lava-flow" aria-hidden="true"></span>
        <span class="btn-race-fx btn-fx-lava-crust" aria-hidden="true"></span>
        <svg class="btn-race-svg btn-svg-volcanic" viewBox="0 0 220 44" preserveAspectRatio="none" aria-hidden="true">
          <g class="lava-sparks">
            <circle class="ember e1" cx="24" cy="40" r="1.9" />
            <circle class="ember e2" cx="58" cy="42" r="1.4" />
            <circle class="ember e3" cx="96" cy="41" r="2.1" />
            <circle class="ember e4" cx="138" cy="43" r="1.5" />
            <circle class="ember e5" cx="174" cy="40" r="2.0" />
            <circle class="ember e6" cx="202" cy="42" r="1.4" />
          </g>
        </svg>
      `;

    case 'desert':
      return `
        <span class="btn-race-fx btn-fx-desert-sand" aria-hidden="true"></span>
        <span class="btn-race-fx btn-fx-desert-gust" aria-hidden="true"></span>
      `;

    case 'skyway':
      return `
        <span class="btn-race-fx btn-fx-skyway-wind" aria-hidden="true"></span>
        <svg class="btn-race-svg btn-svg-skyway" viewBox="0 0 220 44" preserveAspectRatio="none" aria-hidden="true">
          <g class="sky-clouds-track">
            <path d="M-20,44 Q-5,30 14,35 Q30,24 52,33 Q72,27 92,36 Q114,25 138,34 Q158,28 178,35 Q198,25 222,35 Q236,30 245,44 Z" />
          </g>
        </svg>
      `;

    case 'desert_geode':
      return `
        <span class="btn-race-fx btn-fx-geode-prism" aria-hidden="true"></span>
        <svg class="btn-race-svg btn-svg-geode" viewBox="0 0 220 44" preserveAspectRatio="none" aria-hidden="true">
          <!-- Left crystal cluster sprouting inward on hover -->
          <g class="geode-cluster-left">
            <polygon class="crys-amethyst" points="0,44 0,10 22,22 14,44" />
            <polygon class="crys-highlight" points="0,10 12,24 6,44 0,44" />
            <polygon class="crys-teal" points="10,44 26,18 36,28 24,44" />
          </g>
          <!-- Right crystal cluster sprouting inward on hover -->
          <g class="geode-cluster-right">
            <polygon class="crys-amethyst" points="220,44 220,8 196,22 204,44" />
            <polygon class="crys-highlight" points="220,8 206,24 212,44 220,44" />
            <polygon class="crys-teal" points="210,44 194,18 184,28 196,44" />
          </g>
          <!-- Sparkling 4-point crystal glints -->
          <g class="geode-sparkles">
            <path class="sparkle s1" d="M26,13 L27.3,16.7 L31,18 L27.3,19.3 L26,23 L24.7,19.3 L21,18 L24.7,16.7 Z" />
            <path class="sparkle s2" d="M194,12 L195.2,15.2 L198.5,16.4 L195.2,17.6 L194,20.8 L192.8,17.6 L189.5,16.4 L192.8,15.2 Z" />
            <path class="sparkle s3" d="M110,6 L110.9,8.6 L113.5,9.5 L110.9,10.4 L110,13 L109.1,10.4 L106.5,9.5 L109.1,8.6 Z" />
          </g>
        </svg>
      `;

    case 'badlands':
      return `
        <span class="btn-race-fx btn-fx-badlands-acid" aria-hidden="true"></span>
        <svg class="btn-race-svg btn-svg-badlands" viewBox="0 0 220 44" preserveAspectRatio="none" aria-hidden="true">
          <g class="acid-bubbles">
            <circle class="bubble b1" cx="22" cy="40" r="3.2" />
            <circle class="bubble b2" cx="62" cy="42" r="2.2" />
            <circle class="bubble b3" cx="104" cy="41" r="3.6" />
            <circle class="bubble b4" cx="152" cy="42" r="2.6" />
            <circle class="bubble b5" cx="192" cy="40" r="3.0" />
          </g>
        </svg>
      `;

    case 'starlight':
      return `
        <span class="btn-race-fx btn-fx-starlight-rails" aria-hidden="true"></span>
        <svg class="btn-race-svg btn-svg-starlight" viewBox="0 0 220 44" preserveAspectRatio="none" aria-hidden="true">
          <g class="warp-streaks" stroke-linecap="round">
            <line class="warp-line w1" x1="-30" y1="9" x2="22" y2="9" />
            <line class="warp-line w2" x1="-50" y1="18" x2="18" y2="18" />
            <line class="warp-line w3" x1="-25" y1="29" x2="36" y2="29" />
            <line class="warp-line w4" x1="-60" y1="36" x2="14" y2="36" />
            <line class="warp-line w5" x1="-40" y1="14" x2="8" y2="14" />
          </g>
        </svg>
      `;
  }
}
