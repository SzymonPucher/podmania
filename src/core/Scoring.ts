import { getMapById } from '../maps/mapRegistry';
import type { MapRecord, MedalTier } from '../types';

const DEFAULT_MEDALS_MS = {
  gold: 39000,
  silver: 45000,
  bronze: 75000,
} as const;

const MEDAL_RANK: Record<MedalTier, number> = {
  none: 0,
  bronze: 1,
  silver: 2,
  gold: 3,
};

export function compareMedals(a: MedalTier, b: MedalTier): number {
  return MEDAL_RANK[a] - MEDAL_RANK[b];
}

export function computeMedal(mapId: string, timeMs: number | null): MedalTier {
  if (timeMs === null || !Number.isFinite(timeMs) || timeMs <= 0) {
    return 'none';
  }
  const medals = getMapById(mapId).medalsMs ?? DEFAULT_MEDALS_MS;
  if (timeMs <= medals.gold) return 'gold';
  if (timeMs <= medals.silver) return 'silver';
  if (timeMs <= medals.bronze) return 'bronze';
  return 'none';
}

export function computeScore(mapId: string, timeMs: number | null): number {
  if (timeMs === null || !Number.isFinite(timeMs) || timeMs <= 0) {
    return 0;
  }
  const medals = getMapById(mapId).medalsMs ?? DEFAULT_MEDALS_MS;
  return Math.max(
    500,
    Math.round(100000 * Math.pow(medals.bronze / Math.max(1000, timeMs), 1.6))
  );
}

export function computeMedalAndScore(
  mapId: string,
  timeMs: number | null
): { medal: MedalTier; score: number } {
  return {
    medal: computeMedal(mapId, timeMs),
    score: computeScore(mapId, timeMs),
  };
}

export function computeTotalScore(maps: Record<string, MapRecord>): number {
  let total = 0;
  for (const [mapId, record] of Object.entries(maps)) {
    if (record.bestTimeMs !== null) {
      total += computeScore(mapId, record.bestTimeMs);
    }
  }
  return total;
}
