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
  'map12_copperhead_whoops',
  'map17_reactor_gates_loop',
]);

/**
 * Biome-matched AI concept art pool used cleanly for maps awaiting their individual artwork,
 * ensuring zero 404s and cohesive AAA visuals across all 60 tracks.
 */
const BIOME_AI_BANNER_POOL: Record<MapBiome, readonly string[]> = {
  desert: ['map1_dustveil', 'map6_sunstone_arches', 'map10_amber_mesa'],
  volcanic: ['map2_crimson_rift'],
  glacier: ['map3_frostspire', 'map8_glacier_halfpipe'],
  skyway: ['map4_zenith_skyway', 'map9_cloudspan_causeway'],
  desert_geode: ['map7_emerald_oasis_loop', 'map5_dune_labyrinth'],
  badlands: ['map12_copperhead_whoops'],
  starlight: ['map17_reactor_gates_loop'],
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
