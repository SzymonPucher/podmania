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
 * Maps 1–59 have their own track-specific banner; map60 uses a biome-matched banner
 * until its art is generated. When additional banners are generated, add their IDs here.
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
  'map46_tempest_ridge',
  'map47_eclipse_precision_rift',
  'map48_nebula_corkscrew',
  'map49_geothermal_rift_split',
  'map50_cloudleap_chasm',
  'map51_acid_trench_risk_run',
  'map52_frostbite_razor_loop',
  'map53_helix_drop_sanctuary',
  'map54_crystal_abyss_loop',
  'map55_abyssal_needle',
  'map56_sunscorch_needle',
  'map57_obsidian_razor_narrows',
  'map58_magma_trench_reckoning',
  'map59_crevasse_twin_span',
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
    'map56_sunscorch_needle',
  ],
  volcanic: [
    'map2_crimson_rift',
    'map11_cinder_bowl_loop',
    'map18_widowmaker_helix',
    'map25_trans_planetary_marathon',
    'map32_ember_creek_run',
    'map40_cinder_ridge_matchup',
    'map43_caldera_thermal_loop',
    'map49_geothermal_rift_split',
    'map58_magma_trench_reckoning',
  ],
  glacier: [
    'map3_frostspire',
    'map8_glacier_halfpipe',
    'map15_shale_cascade',
    'map23_cryo_abyss_run',
    'map28_alpine_ski_jump',
    'map30_frosted_tarn_loop',
    'map45_black_ice_descent',
    'map52_frostbite_razor_loop',
    'map59_crevasse_twin_span',
  ],
  skyway: [
    'map4_zenith_skyway',
    'map9_cloudspan_causeway',
    'map14_zephyr_ridge',
    'map20_skyfall_ruins',
    'map24_colossus_grand_prix',
    'map33_cloudcrest_glide_split',
    'map50_cloudleap_chasm',
    'map53_helix_drop_sanctuary',
  ],
  desert_geode: [
    'map5_dune_labyrinth',
    'map7_emerald_oasis_loop',
    'map13_overpass_canyon',
    'map29_sunburst_mesa',
    'map34_twin_canyon_crossroads',
    'map39_amethyst_dune_split',
    'map41_crystal_ledge_switchback',
    'map54_crystal_abyss_loop',
  ],
  badlands: [
    'map12_copperhead_whoops',
    'map16_acid_caldera',
    'map21_graveyard_gauntlet',
    'map31_crater_hop_basin',
    'map36_scrapyard_split_loop',
    'map42_wreckage_canyon_slalom',
    'map46_tempest_ridge',
    'map51_acid_trench_risk_run',
    'map55_abyssal_needle',
  ],
  starlight: [
    'map17_reactor_gates_loop',
    'map22_obsidian_vortex',
    'map26_astral_basin_loop',
    'map37_obsidian_conduit',
    'map44_starlight_conduit_loop',
    'map47_eclipse_precision_rift',
    'map48_nebula_corkscrew',
    'map57_obsidian_razor_narrows',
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

