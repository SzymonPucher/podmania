import { getMapById } from '../maps/mapRegistry';
import type { MapRecord, MasteryStars, PodiumMedal } from '../types';

const DEFAULT_TARGET_TIMES_MS = {
  gold: 39000,
  silver: 45000,
  bronze: 75000,
} as const;

export function getPodiumMedalForRank(rank: number): PodiumMedal {
  if (rank === 1) return 'gold';
  if (rank === 2) return 'silver';
  if (rank === 3) return 'bronze';
  return 'none';
}

export function computeMasteryStars(mapId: string, timeMs: number | null): MasteryStars {
  if (timeMs === null || !Number.isFinite(timeMs) || timeMs <= 0) {
    return 0;
  }
  const targets = getMapById(mapId).medalsMs ?? DEFAULT_TARGET_TIMES_MS;
  if (timeMs <= targets.gold) return 3;
  if (timeMs <= targets.silver) return 2;
  if (timeMs <= targets.bronze) return 1;
  return 0;
}

export function computeScore(mapId: string, timeMs: number | null): number {
  if (timeMs === null || !Number.isFinite(timeMs) || timeMs <= 0) {
    return 0;
  }
  const targets = getMapById(mapId).medalsMs ?? DEFAULT_TARGET_TIMES_MS;
  return Math.max(
    500,
    Math.round(100000 * Math.pow(targets.bronze / Math.max(1000, timeMs), 1.6))
  );
}

export function computeStarsAndScore(
  mapId: string,
  timeMs: number | null
): { stars: MasteryStars; score: number } {
  return {
    stars: computeMasteryStars(mapId, timeMs),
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
