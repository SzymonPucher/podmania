import type { MapDefinition } from '../../types';
import { CAMPAIGN_01_SALTGLASS_FLATS } from './track01_saltglass_flats';
import { CAMPAIGN_02_HOODOO_WASH } from './track02_hoodoo_wash';
import { CAMPAIGN_03_PRISM_BOWL } from './track03_prism_bowl';
import { CAMPAIGN_04_ASHFALL_FOUNDRY } from './track04_ashfall_foundry';
import { CAMPAIGN_05_DEADWIND_MESA } from './track05_deadwind_mesa';
import { CAMPAIGN_06_BRIMSTONE_CALDERA } from './track06_brimstone_caldera';
import { CAMPAIGN_07_WHITEOUT_RIDGE } from './track07_whiteout_ridge';
import { CAMPAIGN_08_STORMCREST_SKY } from './track08_stormcrest_sky';
import { CAMPAIGN_09_HOLLOWHEART_GEODE } from './track09_hollowheart_geode';
import { CAMPAIGN_10_CROWNFALL_MERIDIAN } from './track10_crownfall_meridian';

/**
 * Tracks built for AI races (the Canyon Crown campaign and Free Race). They are not part of
 * MAP_REGISTRY, so they never appear in Time Trial, leaderboards or the stars total.
 */
export const CAMPAIGN_MAPS: MapDefinition[] = [
  CAMPAIGN_01_SALTGLASS_FLATS,
  CAMPAIGN_02_HOODOO_WASH,
  CAMPAIGN_03_PRISM_BOWL,
  CAMPAIGN_04_ASHFALL_FOUNDRY,
  CAMPAIGN_05_DEADWIND_MESA,
  CAMPAIGN_06_BRIMSTONE_CALDERA,
  CAMPAIGN_07_WHITEOUT_RIDGE,
  CAMPAIGN_08_STORMCREST_SKY,
  CAMPAIGN_09_HOLLOWHEART_GEODE,
  CAMPAIGN_10_CROWNFALL_MERIDIAN,
];

export function getCampaignMap(id: string | null | undefined): MapDefinition | null {
  if (!id) return null;
  return CAMPAIGN_MAPS.find((m) => m.id === id) ?? null;
}

export function isCampaignMap(id: string): boolean {
  return CAMPAIGN_MAPS.some((m) => m.id === id);
}
