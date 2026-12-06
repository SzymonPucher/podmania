import type { MapDefinition } from '../../types';
import { BIOME_DEV_MAPS } from './terrainCatalog';

/**
 * Developer-only biome test maps. They are NOT part of MAP_REGISTRY, so they never appear in
 * the regular track menu, leaderboards, star totals or saved records.
 * Open via the Devmaps section in Difficulty choosing or with `?devmap=<id|biome>`.
 */
export const DEV_TEST_MAPS: MapDefinition[] = [...BIOME_DEV_MAPS];

export function getDevTestMap(id: string | null | undefined): MapDefinition | null {
  if (!id) return null;
  const norm = id.trim().toLowerCase();
  return (
    DEV_TEST_MAPS.find(
      (m) => m.id.toLowerCase() === norm || m.biome?.toLowerCase() === norm
    ) ?? null
  );
}
