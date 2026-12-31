import type { MapDefinition } from '../types';
import { MAP1_DUSTVEIL_REMASTERED } from './map1_dustveil_remastered';

/** Tracks rebuilt with sculpted cliffs, new scenery and an irregular road width. */
const SCULPTED = new Set([
  'map6_sunstone_arches',
  'map9_cloudspan_causeway',
  'map26_astral_basin_loop',
  'map28_alpine_ski_jump',
  'map29_sunburst_mesa',
  'map31_crater_hop_basin',
  'map32_ember_creek_run',
]);

const built = new Map<string, MapDefinition>();

/**
 * The remastered version of a track, or null when it has none. It keeps the id of the original,
 * so both versions share times and rankings. The same object is returned every time: compare maps
 * by identity to tell the versions apart.
 */
export function getRemaster(map: MapDefinition): MapDefinition | null {
  if (map.id === 'map1_dustveil') return MAP1_DUSTVEIL_REMASTERED;
  const sculptedWalls = SCULPTED.has(map.id);
  const lunarDetail = map.biome === 'starlight';
  if (!sculptedWalls && !lunarDetail) return null;
  let remaster = built.get(map.id);
  if (!remaster) {
    remaster = { ...map, sculptedWalls, lunarDetail };
    built.set(map.id, remaster);
  }
  return remaster;
}
