import * as THREE from 'three';
import { FIXED_DT, POD_CONFIG } from '../../pod/PodConfig';
import type { MapDefinition, PodModificationId, PodTelemetry } from '../../types';
import { CheckpointSystem } from '../../world/CheckpointSystem';
import { TrackBuilder } from '../../world/TrackBuilder';
import { AiCourse } from '../AiCourse';
import { AiRaceManager } from '../AiRaceManager';
import { RIVALS } from '../RivalRoster';

/** Everything that decides how a ghost drives. The same recipe always gives the same run. */
export interface GhostRecipe {
  mod: PodModificationId;
  /** Corner and cruise speed multiplier: the knob that sets the finish time. */
  pace: number;
  /** Steering look-ahead multiplier. */
  look: number;
  /** Engine heat (%) the driver runs up to. */
  heat: number;
  /** How readily nitro is lit (0..1). */
  nitro: number;
  /** Route per fork id. */
  forks: Record<string, 'main' | 'branch'>;
  /** Physics ticks between GO and the first throttle input (reaction time). */
  reactionTicks: number;
  /** Local corrections per CELL_M of the lap: [cell, speed multiplier, metres off the racing line, speed cap in m/s]. */
  cells: [cell: number, speed: number, shift: number, cap?: number][];
  /** How fast the driver moves over to a cell's lane (m/s), SHIFT_RATE by default. */
  shiftRate?: number;
}

export interface GhostRun {
  /** Finish time on the player's own clock and gates, or null when the run is not clean. */
  finishMs: number | null;
  /** Why the run was thrown out. */
  fail: string | null;
  hull: number;
  /** Metres driven (over all laps). */
  progress: number;
  /** Metres into the lap where the run ended. */
  lapDist: number;
}

/** The player's countdown, spent settling on the hover springs. */
const COUNTDOWN_TICKS = Math.round(2.4 / FIXED_DT);
const DRIVER = 'sable' as const;
/** The race manager plans every this many ticks. */
const PLAN_TICKS = 6;
export const CELL_M = 60;
const SHIFT_RATE = 16;

/** One map, built once and driven many times. */
export class GoldGhostSim {
  private readonly track: TrackBuilder;
  private readonly course: AiCourse;
  private readonly checkpoints: CheckpointSystem;
  private readonly laps: number;

  constructor(public readonly map: MapDefinition) {
    this.laps = map.laps ?? 1;
    this.track = new TrackBuilder(map);
    this.course = new AiCourse(this.track);
    this.checkpoints = new CheckpointSystem(this.track, this.laps, Boolean(map.isLoop), map.biome ?? 'desert');
  }

  public get lapLength(): number {
    return this.course.lapLength;
  }

  public get forkIds(): string[] {
    return this.course.forks.map((f) => f.id);
  }

  /**
   * Drives a time trial alone on the track: the player's start pose, the player's physics, and
   * nothing but engine and mod inputs. A wreck, a respawn or a missed gate fails the run.
   */
  public run(recipe: GhostRecipe, opts: { onTick?: (tick: number, st: PodTelemetry) => void; maxMs?: number; tailMs?: number } = {}): GhostRun {
    const { onTick, maxMs = Infinity, tailMs = 0 } = opts;
    const base = RIVALS[DRIVER].traits;
    const race = new AiRaceManager(
      null,
      this.track,
      {
        rivals: [
          {
            id: DRIVER,
            mod: recipe.mod,
            modifiers: {
              forceMod: recipe.mod,
              paceMul: recipe.pace,
              mistakeMul: 0,
              traitDeltas: {
                pace: 1 - base.pace,
                consistency: 1 - base.consistency,
                landingSkill: 1 - base.landingSkill,
                heatCeiling: recipe.heat - base.heatCeiling,
                nitroEagerness: recipe.nitro - base.nitroEagerness,
                lookAhead: recipe.look - base.lookAhead,
              },
            },
          },
        ],
        laps: this.laps,
        forkPlan: recipe.forks,
        seed: 7,
      },
      this.course
    );
    const start = this.track.startSlice;
    const yaw = Math.atan2(-start.tangent.x, -start.tangent.z);
    const pos = new THREE.Vector3(start.center.x, start.center.y + POD_CONFIG.hoverHeight, start.center.z);
    race.resetGrid(pos);
    const { physics, driver, nav } = race.racerParts(0);
    const st = physics.state;
    const idx = this.course.main.nearestIndexFull(pos.x, pos.y, pos.z);
    const d = this.course.main.dist[idx];
    this.course.resetNav(nav, idx, d > this.course.lapLength * 0.5 ? d - this.course.lapLength : d);
    physics.resetToPose(pos, yaw, 0);
    this.checkpoints.reset(pos, yaw, st.modTankSec);

    // Keeps the planning rhythm in step with the launch, so a later start only shifts the run in time
    const settle = COUNTDOWN_TICKS - (recipe.reactionTicks % PLAN_TICKS);
    for (let i = 0; i < settle; i++) race.step(FIXED_DT, 'COUNTDOWN', 0, false);
    this.checkpoints.syncPrevPos(st.pos);
    onTick?.(0, st);

    const cells = new Map(recipe.cells.map(([cell, speed, shift, cap]) => [cell, { speed, shift, cap }]));
    const maxShift = (recipe.shiftRate ?? SHIFT_RATE) * FIXED_DT;
    const lapDist = (): number => this.course.mainDistance(nav);
    const result = (finishMs: number | null, why: string | null): GhostRun => ({
      finishMs,
      fail: why,
      hull: st.hullIntegrity,
      progress: nav.progress,
      lapDist: lapDist(),
    });
    let finished: GhostRun | null = null;
    const limit = Math.min(maxMs, 10 * 60 * 1000);
    const prev = st.pos.clone();
    let ms = 0;
    for (let tick = 1; ms < limit; tick++) {
      const cell = cells.get(Math.floor(lapDist() / CELL_M));
      driver.speedBias = cell?.speed ?? 1;
      driver.speedCap = cell?.cap ?? Infinity;
      const over = (cell?.shift ?? 0) - driver.lineBias;
      driver.lineBias += Math.max(-maxShift, Math.min(maxShift, over));
      const prevMs = ms;
      ms += FIXED_DT * 1000;
      prev.copy(st.pos);
      race.step(FIXED_DT, 'RACING', ms, false);
      // The manager draws its own reaction time on the first racing tick
      if (tick === 1) driver.startDelay = (recipe.reactionTicks - 0.5) * FIXED_DT;
      const wrecked = st.hullIntegrity <= 0;
      // A stuck pod is put back on the line by the race manager: not a run the physics gave us
      const moved = prev.distanceTo(st.pos) > 3 || (st.speedMs === 0 && prev.distanceTo(st.pos) > 0.5);
      if (finished) {
        // Rolling on past the line, for the end of the recording
        if (wrecked || moved || ms > finished.finishMs! + tailMs) return finished;
        onTick?.(tick, st);
        continue;
      }
      if (wrecked) return result(null, 'wreck');
      if (moved) return result(null, 'stuck');
      onTick?.(tick, st);
      const res = this.checkpoints.update(st.pos, ms, st.modTankSec, prevMs);
      if (res.finished) {
        finished = result(res.splitTimeMs!, null);
        if (tailMs <= 0) return finished;
      }
    }
    // Every gate has to be passed: a run that missed one never finishes
    return finished ?? result(null, 'timeout');
  }
}
