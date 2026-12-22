import * as THREE from 'three';
import { getCampaignEvent } from '../campaign/CampaignData';
import { getEventPaddock, resolveEventPaddock } from '../campaign/PaddockPlays';
import { FIXED_DT } from '../pod/PodConfig';
import type { MapDefinition } from '../types';
import { TrackBuilder } from '../world/TrackBuilder';
import { AiCourse } from './AiCourse';
import { AiRaceManager, type AiRaceEntry, type AiRacerReport, type AiRaceSetup } from './AiRaceManager';
import { ROUTE_FLAG_GAP, ROUTE_FLAG_NARROW } from './AiRoute';
import type { RaceFormat } from './RaceFormat';
import { RIVAL_IDS, type RivalId } from './RivalRoster';

export interface AiHarnessOptions {
  mapId: string;
  rivals?: (RivalId | AiRaceEntry)[];
  laps?: number;
  format?: RaceFormat;
  seed?: number;
  /** Stop after this much race time (s). */
  maxSeconds?: number;
  /** Record a trace of one rival (index `traceRacer`, default 0) every N ticks. */
  traceEvery?: number;
  traceRacer?: number;
  /** Start order from the front (see AiRaceSetup.grid). */
  grid?: RivalId[];
  /** Optional 0-based player grid slot. */
  playerGridSlot?: number;
}

export interface AiHarnessResult {
  mapId: string;
  lapLength: number;
  forks: { id: string; mainLength: number; branchLength: number }[];
  gapSlices: number;
  narrowSlices: number;
  raceSeconds: number;
  wallMs: number;
  racers: AiRacerReport[];
  /** Places swapped between rivals over the race (sampled twice a second): how much racing there was. */
  placeSwaps: number;
  trace?: Record<string, number | string | boolean>[];
}

/**
 * Dev-only headless race simulator: runs a field of rivals on a track (no player, no rendering)
 * and reports lap times, wrecks and their causes, fork choices and mod usage. Exposed as
 * `window.__aiHarness.run({ mapId, rivals, laps, difficulty })` in dev builds.
 */
export async function runAiHarness(
  opts: AiHarnessOptions,
  resolveMap: (id: string) => MapDefinition | null
): Promise<AiHarnessResult> {
  const map = resolveMap(opts.mapId);
  if (!map) throw new Error(`Unknown map ${opts.mapId}`);
  const t0 = performance.now();
  const track = new TrackBuilder(map);
  const course = new AiCourse(track);
  const entries = (opts.rivals ?? RIVAL_IDS.slice(0, 7)).map((r) => (typeof r === 'string' ? { id: r } : r));
  const setup: AiRaceSetup = {
    rivals: entries,
    laps: opts.laps ?? map.laps ?? 1,
    format: opts.format,
    grid: opts.grid,
    playerGridSlot: opts.playerGridSlot,
    seed: opts.seed ?? 7,
    diagnostics: true,
  };
  const race = new AiRaceManager(null, track, setup, course);
  try {
    const start = track.startSlice.center.clone();
    start.y += 2;
    race.resetGrid(new THREE.Vector3(start.x, start.y, start.z));

    let ms = 0;
    // One second of countdown so the pods settle on their hover springs.
    for (let i = 0; i < 120; i++) race.step(FIXED_DT, 'COUNTDOWN', 0, false);
    const maxMs = (opts.maxSeconds ?? 60 * 12) * 1000;
    let steps = 0;
    const trace: Record<string, number | string | boolean>[] = [];
    let order: (RivalId | null)[] = [];
    let placeSwaps = 0;
    while (ms < maxMs && !race.allRivalsFinished) {
      ms += FIXED_DT * 1000;
      race.step(FIXED_DT, 'RACING', ms, false);
      race.resolveCollisions(false);
      steps++;
      if (opts.traceEvery && steps % opts.traceEvery === 0) {
        const smp = race.debugSample(opts.traceRacer ?? 0);
        if (smp) trace.push(smp);
      }
      if (steps % 60 === 0) {
        const now = race.getStandings().map((s) => s.rivalId);
        for (let i = 0; i < now.length; i++) {
          for (let j = i + 1; j < now.length; j++) {
            if (order.indexOf(now[i]) > order.indexOf(now[j])) placeSwaps++;
          }
        }
        order = now;
      }
      if (steps % 2400 === 0) await new Promise((r) => setTimeout(r, 0));
    }

    let gapSlices = 0;
    let narrowSlices = 0;
    for (let i = 0; i < course.main.count; i++) {
      if (course.main.flags[i] & ROUTE_FLAG_GAP) gapSlices++;
      if (course.main.flags[i] & ROUTE_FLAG_NARROW) narrowSlices++;
    }
    return {
      mapId: opts.mapId,
      lapLength: Math.round(course.lapLength),
      forks: course.forks.map((f) => ({
        id: f.id,
        mainLength: Math.round(f.mainLength),
        branchLength: Math.round(f.branch.totalLength),
      })),
      gapSlices,
      narrowSlices,
      raceSeconds: Math.round(ms) / 1000,
      wallMs: Math.round(performance.now() - t0),
      racers: race.getReports(),
      placeSwaps,
      trace: opts.traceEvery ? trace : undefined,
    };
  } finally {
    race.dispose();
    track.dispose();
  }
}

/** Builds the AI course of a map for inspection in the console (dev only). */
export function buildAiCourse(mapId: string, resolveMap: (id: string) => MapDefinition | null): AiCourse {
  const map = resolveMap(mapId);
  if (!map) throw new Error(`Unknown map ${mapId}`);
  const track = new TrackBuilder(map);
  try {
    return new AiCourse(track);
  } finally {
    // Free GPU meshes/materials immediately while keeping slice/collision data intact for inspection.
    track.dispose();
  }
}

/** Runs a campaign event headless with 0..N Paddock Plays armed (dev only). */
export async function runCampaignEventHarness(
  eventId: string,
  resolveMap: (id: string) => MapDefinition | null,
  playCountOrIds: number | string[] = 0,
  seed = 7
): Promise<AiHarnessResult> {
  const ev = getCampaignEvent(eventId);
  if (!ev) throw new Error(`Unknown campaign event ${eventId}`);
  const cfg = getEventPaddock(ev.id);
  const armed = new Map<string, string>();
  if (cfg) {
    if (typeof playCountOrIds === 'number') {
      for (const p of cfg.plays.slice(0, Math.max(0, playCountOrIds))) {
        if (p.approaches[0]) armed.set(p.id, p.approaches[0].id);
      }
    } else {
      for (const spec of playCountOrIds) {
        const [playId, appId] = spec.split(':');
        const p = cfg.plays.find((x) => x.id === playId);
        if (p) armed.set(p.id, appId || p.approaches[0].id);
      }
    }
  }
  const resolved = resolveEventPaddock(ev, armed);
  return runAiHarness(
    {
      mapId: ev.mapId,
      rivals: resolved.rivals,
      laps: ev.laps,
      format: ev.format,
      grid: resolved.grid,
      playerGridSlot: resolved.playerGridSlot,
      seed,
    },
    resolveMap
  );
}

/** Compact one-line-per-rival summary of a harness result. */
export function formatHarnessResult(r: AiHarnessResult): string {
  const lines = [
    `${r.mapId}: lap ${r.lapLength} m, forks ${r.forks.map((f) => `${f.id}(${f.mainLength}/${f.branchLength})`).join(' ') || 'none'}, gaps ${r.gapSlices}, narrow ${r.narrowSlices}, sim ${r.raceSeconds}s in ${r.wallMs}ms`,
  ];
  for (const x of r.racers) {
    const laps = x.lapTimes.map((t) => (t / 1000).toFixed(1)).join('/');
    lines.push(
      `${x.name.padEnd(15)} ${x.mod.padEnd(6)} fin ${x.finishedMs !== null ? (x.finishedMs / 1000).toFixed(1) : x.outLap !== null ? `out lap ${x.outLap}` : 'DNF'} laps ${laps} wrecks ${x.wrecks} ${x.wreckCauses.join(',')} hull ${x.hull} prog ${x.progress} nitro ${x.stats.nitroSec.toFixed(1)} cool ${x.stats.coolantSec.toFixed(1)} vb ${x.stats.vectorBoosts} hard ${x.stats.hardLandings} oh ${x.stats.overheats} mis ${x.stats.mistakes} forks ${x.forks.join(',')} dmg ${JSON.stringify(x.damage)} spots ${x.damageSpots.join(' ')}`
    );
  }
  return lines.join('\n');
}
