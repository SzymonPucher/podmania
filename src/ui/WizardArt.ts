import type { MapDifficulty } from '../types';

export interface TierDivisionMeta {
  num: string;
  rankTitle: string;
  description: string;
  /** Single iconic showcase map from this difficulty for a full-bleed cinematic panorama strip. */
  heroMapId: string;
  /** Focal vertical position for the hero panorama banner. */
  focalY: string;
}

export const TIER_DIVISION_META: Record<MapDifficulty, TierDivisionMeta> = {
  easy: {
    num: '01',
    rankTitle: 'Canyon Initiate',
    description: 'Forgiving canyon widths, sweeping banked turns & foundational terrain.',
    heroMapId: 'map1_dustveil',
    focalY: '52%',
  },
  medium: {
    num: '02',
    rankTitle: 'Skilled Runner',
    description: 'Multi-tier split routes, banked wallrides, crosswinds & elemental hazards.',
    heroMapId: 'map4_zenith_skyway',
    focalY: '48%',
  },
  hard: {
    num: '03',
    rankTitle: 'Rift Veteran',
    description: 'High-risk cliff ledges, barrier chicanes, ion rails & continental marathons.',
    heroMapId: 'map2_crimson_rift',
    focalY: '50%',
  },
  expert: {
    num: '04',
    rankTitle: 'Apex Legend',
    description: 'True void leaps, crumbling spans, razor narrows & championship gauntlets.',
    heroMapId: 'map22_obsidian_vortex',
    focalY: '50%',
  },
};
