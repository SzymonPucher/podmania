import type { MapDefinition } from '../types';
import { getCampaignMap } from './campaign/campaignMaps';
import { getDevTestMap } from './dev/devTestMaps';
import { MAP_REGISTRY } from './mapRegistry';

/** Any map by id: time-trial registry, AI campaign tracks or dev test maps (null if unknown). */
export function findMapById(id: string | null | undefined): MapDefinition | null {
  if (!id) return null;
  return MAP_REGISTRY.find((m) => m.id === id) ?? getCampaignMap(id) ?? getDevTestMap(id);
}
