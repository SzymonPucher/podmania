import * as THREE from 'three';
import { RIVAL_HEARING_RANGE_M, RIVAL_VOICES, type RivalEngineSound } from '../core/RivalEngineAudio';
import { getHullPerformanceScale, POD_CONFIG } from '../pod/PodConfig';
import { PodPhysics } from '../pod/PodPhysics';
import type { ForkRouteHint, PodModificationId, PodTelemetry } from '../types';
import type { TrackBuilder } from '../world/TrackBuilder';
import { AiCourse, createNav, FORK_BRANCH, FORK_MAIN, FORK_UNDECIDED, type CourseNav } from './AiCourse';
import {
  AiDriver,
  DRIVER_EVENT_COOLANT,
  DRIVER_EVENT_NITRO,
  DRIVER_EVENT_OVERHEAT,
  DRIVER_EVENT_SIGNATURE_PLAY,
  DRIVER_EVENT_TANK_LOW,
  NITRO_HULL_MIN,
  podSpeedScale,
  Rng,
} from './AiDriver';
import { GAP_PREP_RANGE_M, LINE_STANDARD, ROUTE_FLAG_GAP, type AiLine, type AiRoute } from './AiRoute';
import { addWash, clearWash, WASH_INNER_M } from './ExhaustWash';
import type { RaceFormat } from './RaceFormat';
import type { RivalModifiers, SabotageBarkTrigger } from './RivalModifiers';
import {
  AI_BASE_TUNING,
  getRival,
  resolveRivalMod,
  rivalUiColor,
  type RivalDef,
  type RivalId,
  type RivalLines,
} from './RivalRoster';
import { RivalPodModel } from './RivalPodModel';

export interface AiRaceEntry {
  id: RivalId;
  /** Pod mod for this race (required for 'adaptive' rivals, optional override otherwise). */
  mod?: PodModificationId;
  /** Optional pre-race Paddock Play sabotage / morale modifiers. */
  modifiers?: RivalModifiers;
}

export interface AiRaceSetup {
  rivals: AiRaceEntry[];
  laps: number;
  /** How the race is decided (a plain race when not given). */
  format?: RaceFormat;
  /** Rival whose start line opens the race radio. */
  featured?: RivalId;
  /** Start order from the front of the grid; rivals not listed line up behind by pace. */
  grid?: RivalId[];
  /** Optional 0-based grid slot for the player (0 = pole; omit for default last / mid-knockout). */
  playerGridSlot?: number;
  seed?: number;
  /** Record per-cause damage spots and fork logs (enabled by the dev harness). */
  diagnostics?: boolean;
  /** Routes to take at forks (by fork id) instead of letting the rivals choose. */
  forkPlan?: Readonly<Record<string, 'main' | 'branch'>>;
}

export type AiRaceEventKind = 'start' | 'pass' | 'passed' | 'wreck' | 'signature' | 'win' | 'out' | 'sabotage';

export interface AiRaceEvent {
  kind: AiRaceEventKind;
  rival: RivalDef;
  text: string;
}

export interface AiRaceStanding {
  name: string;
  tag: string;
  isPlayer: boolean;
  rivalId: RivalId | null;
  mod: PodModificationId;
  finishedMs: number | null;
  /** Estimated finish time for racers still running when the standings were taken. */
  estimatedMs: number | null;
  /** Metres left to the finish line for racers who have not finished. */
  gapM: number;
  /** Progress (m) driven since the start, for gap displays. */
  progress: number;
  wrecks: number;
  /** Lap on which the racer was put out (knockout, no-wreck run), or null while in the race. */
  outLap: number | null;
  color: string;
  bestLapMs: number | null;
}

/** Collision radius of a pod in the ground plane (m). Engines sit at +-1.35 m. */
const POD_RADIUS = 2.0;
const POD_RESTITUTION = 0.35;
/** Relative closing speed above which a pod contact damages the hull (m/s). */
const CONTACT_DAMAGE_SPEED = 7;
/**
 * Rival-on-rival contacts do half damage. The pack races much closer than any player would
 * follow, and the field should reach the final lap with enough hull to clear the big gaps.
 * Contacts with the player do full damage to both pods.
 */
const RIVAL_CONTACT_DAMAGE_SCALE = 0.5;
/** Name tags are hidden this close to the camera (m) and fade in over the next stretch. */
const TAG_HIDE_M = 11;
const TAG_FADE_M = 9;
/** Seconds a wrecked rival stays out before it respawns at its last checkpoint (like the player). */
const AI_RESPAWN_DELAY_SEC = 3.2;
/** After a respawn the pod is a ghost for this long, so it cannot be hit or hit anyone. */
const AI_GHOST_SEC = 2.0;
const AI_STUCK_SEC = 3.5;
/** Fork choices are made this far before the split, so drivers can prepare (cool down) for them. */
const FORK_DECIDE_M = GAP_PREP_RANGE_M;
/** Before a planned branch's split, pods hold their line instead of passing (m). */
const FORK_LINEUP_M = 220;
/** No exhaust wash while the grid is still bunched up after GO (ms). */
const WASH_GRACE_MS = 4000;
/** Rivals stuck behind a pod stay this far back, clear of the hot part of its exhaust (m). */
const FOLLOW_GAP_M = WASH_INNER_M + 2;
/** A knocked-out rival coasts on for this long, flickering at the end, before it leaves the track. */
const OUT_COAST_SEC = 2.6;
const OUT_FLICKER_SEC = 1;
const PLAYER_COLOR = '#38bdf8';

interface AiRacer {
  def: RivalDef;
  mod: PodModificationId;
  modifiers?: RivalModifiers;
  physics: PodPhysics;
  model: RivalPodModel | null;
  tag: THREE.Sprite | null;
  driver: AiDriver;
  nav: CourseNav;
  rng: Rng;
  firedBarks: Set<SabotageBarkTrigger>;
  pendingStartBarkSec: number;
  lapsDone: number;
  lapStartMs: number;
  bestLapMs: number | null;
  lapTimes: number[];
  /** Race clock at each completed lap. */
  lapMarks: number[];
  finishedMs: number | null;
  /** Order in which racers were put out (1 = first), or null while in the race. */
  outOrder: number | null;
  outLap: number | null;
  /** Seconds a pod that was put out stays on track; it is gone at 0. */
  outTimer: number;
  wreckTimer: number;
  ghostTimer: number;
  stuckTimer: number;
  wrecks: number;
  wreckCauses: string[];
  respawnsAt: Map<number, number>;
  /** Progress at which the last wreck happened (for the skip-ahead safety net). */
  lastWreckProgress: number;
  /** Ahead of the player last tick (for pass / passed radio). */
  aheadOfPlayer: boolean;
  lastBarkAt: number;
  defendHold: number;
  /** The current fork plan counts on nitro for its jumps: revised when the pod loses it. */
  planNeedsNitro: boolean;
  forkLog: string[];
  /** Hull damage by cause (harness diagnostics). */
  damage: Record<string, number>;
  damageSpots: string[];
  /** Seconds spent in other pods' exhaust, and in the hot part of it (harness diagnostics). */
  washSec: number;
  washHotSec: number;
  /** What the player hears of this pod (see `collectEngineSounds`). */
  sound: RivalEngineSound;
}

export interface AiRacerReport {
  id: RivalId;
  name: string;
  mod: PodModificationId;
  finishedMs: number | null;
  lapTimes: number[];
  bestLapMs: number | null;
  /** Lap on which the rival was put out (knockout, no-wreck run). */
  outLap: number | null;
  wrecks: number;
  wreckCauses: string[];
  hull: number;
  progress: number;
  forks: string[];
  stats: AiDriver['stats'];
  damage: Record<string, number>;
  damageSpots: string[];
  washSec: number;
  washHotSec: number;
}

interface CollisionBody {
  st: PodTelemetry;
  isPlayer: boolean;
  racer: AiRacer | null;
}

interface TacticBody {
  progress: number;
  route: number;
  lat: number;
  speed: number;
  racer: AiRacer | null;
}

/**
 * Owns the rivals of an AI race: their physics, models and drivers, race tactics (passing,
 * defending, fork choices, a light pace manager), respawns, pod-to-pod collisions with the
 * player, standings and radio lines. The player's pod is still driven by `main.ts`; this class
 * only reads it (and nudges it on contact).
 */
export class AiRaceManager {
  public readonly course: AiCourse;
  public readonly laps: number;
  public readonly format: RaceFormat;
  private readonly racers: AiRacer[] = [];
  private readonly finishDistance: number;
  private readonly checkpointDists: number[];
  private readonly events: AiRaceEvent[] = [];
  private readonly setup: AiRaceSetup;
  private readonly collectDiagnostics: boolean;

  private player: PodPhysics | null = null;
  private readonly playerNav: CourseNav;
  private playerFinishedMs: number | null = null;
  private playerBestLapMs: number | null = null;
  private playerLapStartMs = 0;
  private playerLapMarks: number[] = [];
  private playerWrecks = 0;
  private playerOutOrder: number | null = null;
  private playerOutLap: number | null = null;
  private outCount = 0;
  /** Knockout: the lap whose last pod goes out next (1-based). */
  private knockoutLap = 1;
  /** Seconds the player cannot collide with rivals (after a respawn). */
  private playerGhostSec = 0;
  private playerActive = false;
  private raceClockMs = 0;
  private started = false;
  private lastBarkMs = -10000;
  private readonly firedBarkTexts = new Set<string>();
  private tick = 0;

  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpForkDist: [number] = [0];
  private readonly collisionBodies: CollisionBody[] = [];
  private readonly tacticBodies: TacticBody[] = [];
  private readonly washPods: PodPhysics[] = [];

  constructor(
    private readonly scene: THREE.Scene | null,
    public readonly track: TrackBuilder,
    setup: AiRaceSetup,
    course?: AiCourse
  ) {
    this.setup = setup;
    this.collectDiagnostics = Boolean(setup.diagnostics);
    this.laps = Math.max(1, setup.laps);
    this.format = setup.format ?? 'race';
    this.course = course ?? new AiCourse(track);
    this.finishDistance = this.laps * this.course.lapLength;
    this.playerNav = createNav(this.course.forks.length);
    const L = this.course.lapLength;
    this.checkpointDists = track.checkpoints
      .filter((c) => !c.isFinish)
      .map((c) => Math.max(0, Math.min(L - 1, c.distance)))
      .sort((a, b) => a - b);

    const seed = setup.seed ?? 1337;
    setup.rivals.forEach((entry, i) => {
      const def = getRival(entry.id);
      const modifiers = entry.modifiers;
      const mod = modifiers?.forceMod ?? resolveRivalMod(def, entry.mod);
      const rng = new Rng(seed * 7919 + i * 104729 + 17);
      const physics = new PodPhysics();
      physics.setCondition(modifiers?.condition);
      physics.setModification(mod);
      let model: RivalPodModel | null = null;
      let tag: THREE.Sprite | null = null;
      if (this.scene) {
        model = new RivalPodModel(def.model, def.primary, def.accent, def.glow, mod);
        this.scene.add(model.root);
        tag = this.makeTag(def);
        this.scene.add(tag);
      }
      this.racers.push({
        def,
        mod,
        modifiers,
        physics,
        model,
        tag,
        driver: new AiDriver(def.traits, mod, track.biome, rng, modifiers),
        nav: createNav(this.course.forks.length),
        rng,
        firedBarks: new Set<SabotageBarkTrigger>(),
        pendingStartBarkSec: -1,
        lapsDone: 0,
        lapStartMs: 0,
        bestLapMs: null,
        lapTimes: [],
        lapMarks: [],
        finishedMs: null,
        outOrder: null,
        outLap: null,
        outTimer: 0,
        wreckTimer: 0,
        ghostTimer: 0,
        stuckTimer: 0,
        wrecks: 0,
        wreckCauses: [],
        respawnsAt: new Map(),
        lastWreckProgress: -1,
        aheadOfPlayer: true,
        lastBarkAt: -10000,
        defendHold: 0,
        planNeedsNitro: false,
        forkLog: [],
        damage: {},
        damageSpots: [],
        washSec: 0,
        washHotSec: 0,
        sound: { id: entry.id, dist: 0, pan: 0, front: 0, closing: 0, power: 0, speedMs: 0, mod },
      });
    });
  }

  public get totalRacers(): number {
    return this.racers.length + (this.player ? 1 : 0);
  }

  /** Racers still in the race (nobody leaves a plain race). */
  public get racersLeft(): number {
    return this.totalRacers - this.outCount;
  }

  /** The player was knocked out, or wrecked in a no-wreck run: their race is over. */
  public get playerOut(): boolean {
    return this.playerOutOrder !== null;
  }

  /** Knockout: the last pod over the line on this lap is out (none on the final lap). */
  public get lastOneOut(): boolean {
    return this.format === 'knockout' && this.racersLeft > 2 && this.knockoutLap < this.laps;
  }

  /** Live parts of one rival, for headless runs that place and time a single pod (GoldGhostSim). */
  public racerParts(index: number): { physics: PodPhysics; driver: AiDriver; nav: CourseNav } {
    const { physics, driver, nav } = this.racers[index];
    return { physics, driver, nav };
  }

  /** Remembers the player's physics so rivals can race (and collide with) it. */
  public bindPlayer(player: PodPhysics | null): void {
    this.player = player;
  }

  /**
   * Places every rival on a two-wide staggered grid ahead of the player's start position
   * (around it in a knockout). Slower rivals line up at the front so the field has to race
   * through traffic.
   */
  public resetGrid(playerStart: THREE.Vector3): void {
    const main = this.course.main;
    const startIdx = main.nearestIndexFull(playerStart.x, playerStart.y, playerStart.z);
    this.course.resetNav(this.playerNav, startIdx, this.unwrapStartDistance(startIdx));
    this.playerFinishedMs = null;
    this.playerBestLapMs = null;
    this.playerLapStartMs = 0;
    this.playerLapMarks = [];
    this.playerWrecks = 0;
    this.playerOutOrder = null;
    this.playerOutLap = null;
    this.outCount = 0;
    this.knockoutLap = 1;
    this.playerGhostSec = 0;
    this.raceClockMs = 0;
    this.started = false;
    this.lastBarkMs = -10000;
    this.firedBarkTexts.clear();
    this.tick = 0;
    this.events.length = 0;

    // Slowest at the front, so the quick rivals have to race through the field, unless the
    // event sets the order (the champion on pole in the final).
    const listed = this.setup.grid ?? [];
    const rank = (r: AiRacer): number => {
      const k = listed.indexOf(r.def.id);
      return k >= 0 ? k - listed.length : r.def.traits.pace;
    };
    const order = [...this.racers].sort((a, b) => rank(a) - rank(b));
    const rows = Math.ceil(order.length / 2);
    // A knockout judges the very first lap: the player starts mid-grid, with the quick rivals ahead
    // and the slow ones behind, so nobody goes out for being stuck in traffic at the start.
    const knockout = this.format === 'knockout';
    if (knockout && listed.length === 0) order.reverse();
    const rowsAhead = knockout ? Math.floor(rows / 2) : rows;
    const customSlotsAhead =
      this.setup.playerGridSlot !== undefined
        ? Math.max(0, Math.min(order.length, Math.floor(this.setup.playerGridSlot)))
        : null;
    order.forEach((r, k) => {
      let ahead: number;
      if (customSlotsAhead !== null) {
        if (k < customSlotsAhead) {
          const rev = customSlotsAhead - 1 - k;
          ahead = 14 + Math.floor(rev / 2) * 14 + (rev % 2 === 1 ? 6 : 0);
        } else {
          const beh = k - customSlotsAhead;
          ahead = -12 - Math.floor(beh / 2) * 14 - (beh % 2 === 1 ? 6 : 0);
        }
      } else {
        const row = Math.floor(k / 2);
        ahead =
          (row < rowsAhead ? 16 + (rowsAhead - 1 - row) * 14 : -12 - (row - rowsAhead) * 14) +
          (k % 2 === 1 ? -6 : 0);
      }
      const lateral = k % 2 === 0 ? -4.6 : 4.6;
      const idx = main.indexAtDistance(main.dist[startIdx] + ahead);
      this.placeAt(r, idx, lateral, this.unwrapStartDistance(idx));
      r.lapsDone = 0;
      r.lapStartMs = 0;
      r.bestLapMs = null;
      r.lapTimes = [];
      r.lapMarks = [];
      r.finishedMs = null;
      r.outOrder = null;
      r.outLap = null;
      r.outTimer = 0;
      r.wreckTimer = 0;
      r.ghostTimer = 0;
      r.stuckTimer = 0;
      r.wrecks = 0;
      r.wreckCauses = [];
      r.respawnsAt.clear();
      r.lastWreckProgress = -1;
      r.aheadOfPlayer = ahead > 0;
      r.lastBarkAt = -10000;
      r.defendHold = 0;
      r.planNeedsNitro = false;
      r.forkLog = [];
      r.damage = {};
      r.damageSpots = [];
      r.washSec = 0;
      r.washHotSec = 0;
      r.firedBarks.clear();
      r.pendingStartBarkSec = -1;
      r.physics.setCondition(r.modifiers?.condition);
      r.physics.setModification(r.mod);
      if (r.modifiers?.startHull !== undefined) {
        r.physics.state.hullIntegrity = r.modifiers.startHull;
      }
      if (r.modifiers?.startHeat !== undefined) {
        r.physics.state.heatLeft = r.modifiers.startHeat;
        r.physics.state.heatRight = r.modifiers.startHeat;
      }
      if (r.modifiers?.startTankFrac !== undefined && r.physics.state.modTankMaxSec > 0) {
        r.physics.state.modTankSec = r.physics.state.modTankMaxSec * r.modifiers.startTankFrac;
      }
      r.driver.reset();
      r.driver.resetStats();
      r.driver.lapsAfterThis = this.laps - 1;
      r.driver.lastLap = this.laps === 1;
      if (r.model) {
        r.model.visible = true;
        r.model.update(r.physics.state, 0);
      }
      if (r.tag) {
        r.tag.visible = false;
        r.tag.position.set(r.physics.state.pos.x, r.physics.state.pos.y + 3.4, r.physics.state.pos.z);
        (r.tag.material as THREE.SpriteMaterial).opacity = 0.95;
      }
    });
  }

  /** Re-syncs player progress after a checkpoint respawn so standings and pace-control stay accurate. */
  public resetPlayerNav(pos: THREE.Vector3, currentLap: number): void {
    const main = this.course.main;
    const idx = main.nearestIndexFull(pos.x, pos.y, pos.z);
    const lapBase = Math.max(0, currentLap - 1) * this.course.lapLength;
    const progress = lapBase + main.dist[idx];
    this.course.resetNav(this.playerNav, idx, progress);
    for (const r of this.racers) {
      r.aheadOfPlayer = r.nav.progress > progress;
    }
  }

  /** Steps every rival by one fixed physics tick. `raceTimeMs` is the race clock (player's). */
  public step(dt: number, phase: 'COUNTDOWN' | 'RACING', raceTimeMs: number, playerActive: boolean): void {
    this.tick++;
    this.playerActive = playerActive && this.player !== null;
    if (this.playerGhostSec > 0) this.playerGhostSec = Math.max(0, this.playerGhostSec - dt);
    if (phase === 'RACING' && !this.started) {
      this.started = true;
      let startBarkSlot = 0;
      const scheduledStartTexts = new Set<string>();
      for (const r of this.racers) {
        const t = r.driver.traits;
        r.driver.startDelay =
          0.1 +
          (1 - t.consistency) * 0.35 * r.driver.mistakeMul +
          r.rng.next() * 0.12 +
          (r.modifiers?.startDelaySec ?? 0);
        const startText = r.modifiers?.barks?.start;
        if (startText && !scheduledStartTexts.has(startText)) {
          scheduledStartTexts.add(startText);
          r.pendingStartBarkSec = 0.5 + startBarkSlot * 4.6;
          startBarkSlot++;
        }
      }
      const featured = this.setup.featured
        ? this.racers.find((r) => r.def.id === this.setup.featured)
        : this.racers[this.racers.length - 1];
      if (featured && !featured.modifiers?.barks?.start && startBarkSlot === 0) {
        this.bark(featured, 'start', true);
      }
    }
    this.raceClockMs = raceTimeMs;
    const L = this.course.lapLength;
    // Judged before anyone moves, with the laps of the last tick in (the player's included)
    if (phase === 'RACING' && this.format === 'knockout') this.updateKnockout();

    if (this.player) {
      const pst = this.player.state;
      if (pst.hullIntegrity > 0) this.course.locate(this.playerNav, pst.pos.x, pst.pos.y, pst.pos.z);
    }

    this.updateExhaustWash(phase === 'RACING' && raceTimeMs >= WASH_GRACE_MS);
    if (phase === 'RACING' && this.tick % 6 === 0) this.updateTactics();

    for (const r of this.racers) {
      if (r.outOrder !== null) {
        if (r.outTimer <= 0) continue;
        r.outTimer -= dt;
      }
      const st = r.physics.state;
      if (r.ghostTimer > 0) r.ghostTimer = Math.max(0, r.ghostTimer - dt);
      if (r.defendHold > 0) r.defendHold -= dt;

      if (r.wreckTimer > 0) {
        r.wreckTimer -= dt;
        if (r.wreckTimer <= 0) this.respawnAtCheckpoint(r);
        continue;
      }

      if (phase === 'RACING') {
        if (r.pendingStartBarkSec >= 0) {
          r.pendingStartBarkSec -= dt;
          if (r.pendingStartBarkSec <= 0) {
            r.pendingStartBarkSec = -1;
            this.customBark(r, 'start', true);
          }
        }
        this.decideForks(r);
        r.driver.lastLap = r.lapsDone >= this.laps - 1;
        r.driver.lapsAfterThis = Math.max(0, this.laps - 1 - r.lapsDone);
        if (r.finishedMs !== null || r.outOrder !== null) {
          r.driver.paceScale = r.outOrder !== null ? 0.5 : 0.72;
          r.driver.desiredShift = 0;
        } else {
          r.driver.paceScale = this.paceFor(r);
        }
        const wash = r.physics.wash;
        r.driver.washHeat = wash.heatPerSec;
        if (wash.buffet > 0.1) r.washSec += dt;
        if (wash.heatPerSec > 1) r.washHotSec += dt;
        r.driver.update(st, this.course, r.nav, dt);
        if (r.driver.event === DRIVER_EVENT_OVERHEAT) {
          this.customBark(r, 'overheat', this.isNearPlayer(r, 340) || r.def.id === this.setup.featured);
        } else if (r.driver.event === DRIVER_EVENT_TANK_LOW) {
          this.customBark(r, 'tank_low', this.isNearPlayer(r, 340) || r.def.id === this.setup.featured);
        } else if (
          r.driver.event === DRIVER_EVENT_NITRO ||
          r.driver.event === DRIVER_EVENT_COOLANT ||
          r.driver.event === DRIVER_EVENT_SIGNATURE_PLAY
        ) {
          if (this.isNearPlayer(r, 160) && r.rng.next() < 0.35) this.bark(r, 'signature');
        }
      } else {
        r.driver.idle();
      }
      const hullBefore = st.hullIntegrity;
      r.physics.step(dt, r.driver.input, this.track, true, phase === 'RACING');
      const lost = hullBefore - st.hullIntegrity;
      if (this.collectDiagnostics && lost > 1e-6) this.recordDamage(r, st, lost, dt);

      if (st.hullIntegrity <= 0) {
        this.wreck(r, r.physics.lastWreckInfo?.cause ?? 'unknown');
        continue;
      }

      const prevProgress = r.nav.progress;
      this.course.locate(r.nav, st.pos.x, st.pos.y, st.pos.z);
      const stepMs = dt * 1000;
      const prevTimeMs = Math.max(0, raceTimeMs - stepMs);
      const dProg = r.nav.progress - prevProgress;

      // Laps: refill the mod tank like the player's, record sub-tick interpolated lap times.
      if (r.finishedMs === null && r.outOrder === null && phase === 'RACING' && dProg > 0) {
        while (r.lapsDone < this.laps && r.nav.progress >= (r.lapsDone + 1) * L - 1e-6) {
          const boundary = (r.lapsDone + 1) * L;
          const frac = Math.max(0, Math.min(1, (boundary - prevProgress) / dProg));
          const crossMs = prevTimeMs + frac * (raceTimeMs - prevTimeMs);
          r.lapsDone++;
          const lapMs = crossMs - r.lapStartMs;
          r.lapTimes.push(lapMs);
          r.lapMarks.push(crossMs);
          r.lapStartMs = crossMs;
          if (r.bestLapMs === null || lapMs < r.bestLapMs) r.bestLapMs = lapMs;
          if (st.modTankMaxSec > 0) st.modTankSec = st.modTankMaxSec;
        }
        if (r.nav.progress >= this.finishDistance - 1e-6) {
          const frac = Math.max(0, Math.min(1, (this.finishDistance - prevProgress) / dProg));
          r.finishedMs = prevTimeMs + frac * (raceTimeMs - prevTimeMs);
          r.ghostTimer = 1e9;
          if (this.finishedRivalCount() === 1 && this.playerFinishedMs === null) this.bark(r, 'win', true);
        }
      }

      if (
        phase === 'RACING' &&
        st.speedMs < 4 &&
        r.finishedMs === null &&
        r.outOrder === null &&
        r.driver.startDelay <= 0
      ) {
        r.stuckTimer += dt;
        if (r.stuckTimer > AI_STUCK_SEC) {
          const savedHull = st.hullIntegrity;
          const savedPlan = r.nav.plan.slice();
          const main = this.course.main;
          if (r.nav.route < 0) {
            const nextIdx = main.wrap(r.nav.idx + 3);
            const adv = Math.max(0, main.deltaDistance(r.nav.idx, nextIdx));
            const nextProg = Math.min(this.finishDistance - 2, r.nav.progress + adv);
            this.placeAt(r, nextIdx, main.lines[LINE_STANDARD].offset[nextIdx], nextProg);
          } else {
            const f = this.course.forks[r.nav.route];
            const b = f.branch;
            const oldIdx = r.nav.idx;
            const bi = Math.min(b.count - 1, oldIdx + 3);
            const scale = f.mainLength / Math.max(1, b.totalLength);
            const adv = Math.max(0, (b.dist[bi] - b.dist[oldIdx]) * scale);
            r.nav.progress = Math.min(this.finishDistance - 2, r.nav.progress + adv);
            this.placeOnRoute(r, b, bi, b.lines[LINE_STANDARD].offset[bi]);
          }
          r.nav.plan.set(savedPlan);
          st.hullIntegrity = savedHull;
          r.ghostTimer = AI_GHOST_SEC;
        }
      } else {
        r.stuckTimer = 0;
      }
    }

    if (phase === 'RACING') this.updatePassRadio();
  }

  /**
   * Pushes overlapping pods apart and exchanges momentum along the contact normal. When the
   * player is hit, its telemetry gets an `object_collision` event so the existing sparks,
   * camera shake and impact audio play.
   */
  public resolveCollisions(playerActive: boolean): void {
    const bodies = this.collisionBodies;
    let bodyCount = 0;
    const pushBody = (st: PodTelemetry, isPlayer: boolean, racer: AiRacer | null): void => {
      if (bodyCount < bodies.length) {
        const b = bodies[bodyCount];
        b.st = st;
        b.isPlayer = isPlayer;
        b.racer = racer;
      } else {
        bodies.push({ st, isPlayer, racer });
      }
      bodyCount++;
    };
    if (
      playerActive &&
      this.player &&
      this.player.state.hullIntegrity > 0 &&
      this.playerGhostSec <= 0 &&
      this.playerOutOrder === null
    ) {
      pushBody(this.player.state, true, null);
    }
    for (const r of this.racers) {
      if (r.wreckTimer > 0 || r.ghostTimer > 0 || r.physics.state.hullIntegrity <= 0) continue;
      pushBody(r.physics.state, false, r);
    }

    const minDist = POD_RADIUS * 2;
    for (let i = 0; i < bodyCount; i++) {
      const bi = bodies[i];
      if (bi.st.hullIntegrity <= 0) continue;
      for (let j = i + 1; j < bodyCount; j++) {
        const bj = bodies[j];
        if (bi.st.hullIntegrity <= 0) break;
        if (bj.st.hullIntegrity <= 0) continue;
        const a = bi.st;
        const b = bj.st;
        if (Math.abs(a.pos.y - b.pos.y) > 2.4) continue;
        let nx = b.pos.x - a.pos.x;
        let nz = b.pos.z - a.pos.z;
        const d = Math.hypot(nx, nz);
        if (d >= minDist) continue;
        if (d < 1e-4) {
          nx = 1;
          nz = 0;
        } else {
          nx /= d;
          nz /= d;
        }
        const overlap = minDist - d;
        a.pos.x -= nx * overlap * 0.5;
        a.pos.z -= nz * overlap * 0.5;
        b.pos.x += nx * overlap * 0.5;
        b.pos.z += nz * overlap * 0.5;

        const vRel = (b.vel.x - a.vel.x) * nx + (b.vel.z - a.vel.z) * nz;
        if (vRel >= 0) continue;
        const preAx = a.vel.x, preAy = a.vel.y, preAz = a.vel.z;
        const preBx = b.vel.x, preBy = b.vel.y, preBz = b.vel.z;
        const jImp = (-(1 + POD_RESTITUTION) * vRel) * 0.5;
        a.vel.x -= nx * jImp;
        a.vel.z -= nz * jImp;
        b.vel.x += nx * jImp;
        b.vel.z += nz * jImp;
        a.speedMs = a.vel.length();
        a.speedKmh = a.speedMs * 3.6;
        b.speedMs = b.vel.length();
        b.speedKmh = b.speedMs * 3.6;

        const impact = -vRel;
        this.applyContactSpin(a, nx, nz, impact);
        this.applyContactSpin(b, -nx, -nz, impact);

        let dmg = impact > CONTACT_DAMAGE_SPEED ? Math.min(12, (impact - CONTACT_DAMAGE_SPEED) * 0.7) : 0;
        if (!bi.isPlayer && !bj.isPlayer) dmg *= RIVAL_CONTACT_DAMAGE_SCALE;
        this.applyCollisionOutcome(bi, b, -nx, -nz, preAx, preAy, preAz, impact, dmg);
        this.applyCollisionOutcome(bj, a, nx, nz, preBx, preBy, preBz, impact, dmg);
      }
    }
  }

  private applyCollisionOutcome(
    body: CollisionBody,
    other: PodTelemetry,
    normalX: number,
    normalZ: number,
    preVx: number,
    preVy: number,
    preVz: number,
    impact: number,
    dmg: number
  ): void {
    const st = body.st;
    const wasAlive = st.hullIntegrity > 0;
    if (dmg > 0) {
      const lost = Math.min(st.hullIntegrity, dmg);
      st.hullIntegrity = Math.max(0, st.hullIntegrity - dmg);
      if (this.collectDiagnostics && body.racer) {
        body.racer.damage.contact = (body.racer.damage.contact ?? 0) + lost;
      }
    }
    if (body.isPlayer && impact > 2.5 && st.lastLandingEvent === 'none') {
      const rightX = Math.cos(st.yaw);
      const rightZ = -Math.sin(st.yaw);
      const side = (other.pos.x - st.pos.x) * rightX + (other.pos.z - st.pos.z) * rightZ;
      st.lastLandingEvent = 'object_collision';
      st.lastLandingDamage = dmg;
      st.lastImpactPan = Math.max(-1, Math.min(1, side / POD_RADIUS));
    }
    if (wasAlive && st.hullIntegrity <= 0) {
      if (body.racer) {
        this.wreck(body.racer, 'contact');
      } else if (body.isPlayer && this.player) {
        const info = this.player.lastWreckInfo;
        info.cause = 'wall_impact';
        info.preImpactVel.set(preVx, preVy, preVz);
        info.impactNormal.set(normalX, 0, normalZ);
        info.impactSpeed = Math.max(impact, Math.hypot(preVx, preVy, preVz));
        info.omegaYaw = st.omegaYaw;
        info.pitchVel = 0;
        info.rollVel = 0;
        info.overheatedLeft = st.overheatedLeft;
        info.overheatedRight = st.overheatedRight;
        info.pLeftAtWreck = st.pLeft;
        info.pRightAtWreck = st.pRight;
      }
    }
  }

  /** Interpolates and draws every rival for this frame. */
  public updateVisuals(alpha: number, elapsed: number, cameraPos?: THREE.Vector3): void {
    for (const r of this.racers) {
      if (!r.model) continue;
      const visible =
        r.wreckTimer <= 0 &&
        (r.outOrder === null ||
          r.outTimer > OUT_FLICKER_SEC ||
          (r.outTimer > 0 && Math.floor(r.outTimer * 14) % 2 === 0));
      r.model.visible = visible;
      if (r.tag) r.tag.visible = false;
      if (!visible) continue;
      const rs = r.physics.updateRenderState(alpha);
      r.model.update(rs, elapsed, this.started && r.ghostTimer <= 0);
      const distSq = cameraPos ? cameraPos.distanceToSquared(rs.pos) : 0;
      r.model.setShadowsEnabled(distSq < 130 * 130);
      r.model.setViewDistanceSq(distSq);
      // Ghosting rivals (just respawned / finished) show a faded name tag
      const ghost = r.ghostTimer > 0;
      if (r.tag) {
        // Fades out up close: a pod tucked in behind the player would fill the screen with its name
        const fade = cameraPos ? Math.min(1, (Math.sqrt(distSq) - TAG_HIDE_M) / TAG_FADE_M) : 1;
        r.tag.visible = fade > 0.02 && (!cameraPos || distSq < 220 * 220);
        r.tag.position.set(rs.pos.x, rs.pos.y + 3.4, rs.pos.z);
        (r.tag.material as THREE.SpriteMaterial).opacity = (ghost ? 0.45 : 0.95) * fade;
      }
    }
  }

  /**
   * Rivals within earshot as the camera hears them, nearest first. `ear` is the camera's world
   * matrix, `earVel` how fast it travels with the player's pod. Positions are the ones drawn this
   * frame, so call it after `updateVisuals`.
   */
  public collectEngineSounds(
    ear: THREE.Matrix4,
    earVel: THREE.Vector3,
    elapsed: number,
    out: RivalEngineSound[]
  ): void {
    out.length = 0;
    const m = ear.elements;
    for (let i = 0; i < this.racers.length; i++) {
      const r = this.racers[i];
      if (r.wreckTimer > 0 || (r.outOrder !== null && r.outTimer <= 0)) continue;
      const pos = r.physics.renderState.pos;
      const dx = pos.x - m[12];
      const dy = pos.y - m[13];
      const dz = pos.z - m[14];
      const dist = Math.hypot(dx, dy, dz);
      if (dist > RIVAL_HEARING_RANGE_M) continue;
      const inv = 1 / Math.max(1, dist);
      const st = r.physics.state;
      const s = r.sound;
      s.dist = dist;
      // A pod right on top of the camera sits in the middle instead of jumping between ears
      s.pan = (dx * m[0] + dy * m[1] + dz * m[2]) / Math.max(8, dist);
      s.front = -(dx * m[8] + dy * m[9] + dz * m[10]) * inv;
      s.closing =
        ((earVel.x - st.vel.x) * dx + (earVel.y - st.vel.y) * dy + (earVel.z - st.vel.z) * dz) * inv;
      s.speedMs = st.speedMs;
      if (this.started) {
        s.power = (Math.abs(st.pLeft) + Math.abs(st.pRight)) * 0.5;
      } else {
        // On the grid: everyone blips the throttle to their own rhythm
        const blip = Math.max(0, Math.sin(elapsed * (2.1 + 0.37 * i) + i * 1.9));
        s.power = 0.06 + 0.5 * blip * blip * blip;
      }
      let k = out.length;
      while (k > 0 && out[k - 1].dist > dist) k--;
      if (k >= RIVAL_VOICES) continue;
      out.splice(k, 0, s);
      if (out.length > RIVAL_VOICES) out.length = RIVAL_VOICES;
    }
  }

  public markPlayerFinished(ms: number): void {
    this.markPlayerLap(ms);
    this.playerFinishedMs = ms;
    this.player?.clearExhaustWash();
  }

  /** Call when the player crosses the line to start a new lap (race clock in ms). */
  public markPlayerLap(raceMs: number): void {
    if (this.playerOutOrder !== null) return;
    this.playerLapMarks.push(raceMs);
    const lapMs = raceMs - this.playerLapStartMs;
    if (lapMs > 1000 && (this.playerBestLapMs === null || lapMs < this.playerBestLapMs)) {
      this.playerBestLapMs = lapMs;
    }
    this.playerLapStartMs = raceMs;
  }

  /** Call when the player's pod wrecks. In a no-wreck run that is the end of their race. */
  public markPlayerWreck(): void {
    if (this.playerFinishedMs !== null || this.playerOutOrder !== null) return;
    this.playerWrecks++;
    if (this.format === 'nowreck') this.putOut(null, this.playerLapMarks.length + 1);
  }

  /** Makes the player pass through rivals for a moment (after a respawn), like respawned rivals. */
  public setPlayerGhost(sec: number): void {
    this.playerGhostSec = Math.max(this.playerGhostSec, sec);
  }

  /** 1-based race position of the player. */
  public getPlayerPosition(): number {
    return this.getStandings().findIndex((s) => s.isPlayer) + 1;
  }

  public getStandings(): AiRaceStanding[] {
    const entries: AiRaceStanding[] = [];
    const now = this.raceClockMs;
    if (this.player) {
      const progress = this.playerFinishedMs !== null ? this.finishDistance : this.playerNav.progress;
      entries.push({
        name: 'You',
        tag: 'YOU',
        isPlayer: true,
        rivalId: null,
        mod: this.player.getModification(),
        finishedMs: this.playerFinishedMs,
        estimatedMs: null,
        gapM: Math.max(0, this.finishDistance - progress),
        progress,
        wrecks: this.playerWrecks,
        outLap: this.playerOutLap,
        color: PLAYER_COLOR,
        bestLapMs: this.playerBestLapMs,
      });
    }
    const estFloorMs = Math.max(now, this.playerFinishedMs ?? 0) + 10;
    for (const r of this.racers) {
      const progress = r.finishedMs !== null ? this.finishDistance : r.nav.progress;
      let estimatedMs: number | null = null;
      if (r.finishedMs === null && r.outOrder === null && now > 5000) {
        const avg = Math.max(25, r.nav.progress / (now / 1000));
        estimatedMs = Math.max(estFloorMs, now + ((this.finishDistance - r.nav.progress) / avg) * 1000);
      }
      entries.push({
        name: r.def.name,
        tag: r.def.tag,
        isPlayer: false,
        rivalId: r.def.id,
        mod: r.mod,
        finishedMs: r.finishedMs,
        estimatedMs,
        gapM: Math.max(0, this.finishDistance - progress),
        progress,
        wrecks: r.wrecks,
        outLap: r.outLap,
        color: rivalUiColor(r.def),
        bestLapMs: r.bestLapMs,
      });
    }
    const outOrder = (s: AiRaceStanding): number =>
      s.isPlayer
        ? (this.playerOutOrder ?? 0)
        : (this.racers.find((r) => r.def.id === s.rivalId)?.outOrder ?? 0);
    entries.sort((p, q) => {
      if (p.finishedMs !== null && q.finishedMs !== null) return p.finishedMs - q.finishedMs;
      if (p.finishedMs !== null) return -1;
      if (q.finishedMs !== null) return 1;
      // Whoever was put out sits behind everyone still racing; the longer they lasted, the higher
      if (p.outLap !== null && q.outLap !== null) return outOrder(q) - outOrder(p);
      if (p.outLap !== null) return 1;
      if (q.outLap !== null) return -1;
      return q.progress - p.progress;
    });
    return entries;
  }

  /** Radio lines and race events since the last call. */
  public popEvents(): AiRaceEvent[] {
    if (this.events.length === 0) return [];
    const out = this.events.slice();
    this.events.length = 0;
    return out;
  }

  public finishedRivalCount(): number {
    let n = 0;
    for (const r of this.racers) if (r.finishedMs !== null) n++;
    return n;
  }

  public get allRivalsFinished(): boolean {
    return this.racers.every((r) => r.finishedMs !== null || r.outOrder !== null);
  }

  /** Per-rival race report (harness / results). */
  public getReports(): AiRacerReport[] {
    return this.racers.map((r) => ({
      id: r.def.id,
      name: r.def.name,
      mod: r.mod,
      finishedMs: r.finishedMs,
      lapTimes: r.lapTimes.slice(),
      bestLapMs: r.bestLapMs,
      outLap: r.outLap,
      wrecks: r.wrecks,
      wreckCauses: r.wreckCauses.slice(),
      hull: Math.round(r.physics.state.hullIntegrity),
      progress: Math.round(r.nav.progress),
      forks: r.forkLog.slice(),
      stats: { ...r.driver.stats },
      damage: Object.fromEntries(Object.entries(r.damage).map(([k, v]) => [k, Math.round(v * 10) / 10])),
      damageSpots: r.damageSpots.slice(),
      washSec: Math.round(r.washSec * 10) / 10,
      washHotSec: Math.round(r.washHotSec * 10) / 10,
    }));
  }

  /** Diagnostics for one rival (harness traces). */
  public debugSample(i: number): Record<string, number | string | boolean> | null {
    const r = this.racers[i];
    if (!r) return null;
    const st = r.physics.state;
    const route = this.course.routeOf(r.nav);
    const line = route.lines[r.driver.profile];
    const idx = r.nav.idx;
    return {
      t: Math.round(this.raceClockMs) / 1000,
      d: Math.round(this.course.mainDistance(r.nav)),
      route: r.nav.route,
      idx,
      lat: Math.round(route.lateralOf(idx, st.pos.x, st.pos.z) * 10) / 10,
      line: Math.round(line.offset[idx] * 10) / 10,
      hw: Math.round(route.halfWidth[idx] * 10) / 10,
      v: Math.round(st.speedMs),
      vt: Math.round(line.targetSpeed[idx]),
      curv: Math.round(line.curvature[idx] * 1000) / 1000,
      gr: st.isGrounded,
      ev: st.lastLandingEvent,
      hull: Math.round(st.hullIntegrity),
      heat: Math.round(Math.max(st.heatLeft, st.heatRight)),
      L: Math.round(r.driver.input.targetLeft * 100) / 100,
      R: Math.round(r.driver.input.targetRight * 100) / 100,
      yawErr: Math.round(((Math.atan2(-st.vel.x, -st.vel.z) - st.yaw + Math.PI * 3) % (Math.PI * 2) - Math.PI) * 100) / 100,
      prep: Math.round(r.driver.prepNeed),
      prepD: Math.round(Math.min(9999, r.driver.prepDist)),
      gapO: Math.round(r.driver.gapOverride),
      gap: Math.round(line.gapNeed[idx]),
      tank: Math.round(st.modTankSec * 10) / 10,
      plan: Array.from(r.nav.plan).join(''),
    };
  }

  public dispose(): void {
    for (const r of this.racers) {
      r.model?.dispose();
      if (r.tag) {
        r.tag.removeFromParent();
        const m = r.tag.material as THREE.SpriteMaterial;
        m.map?.dispose();
        m.dispose();
      }
    }
    this.racers.length = 0;
    this.events.length = 0;
    this.washPods.length = 0;
    this.player?.clearExhaustWash();
    this.player = null;
  }

  // --------------------------------------------------------------------------------------------
  // Internals
  // --------------------------------------------------------------------------------------------

  private makeTag(def: RivalDef): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const color = rivalUiColor(def);
      ctx.fillStyle = 'rgba(8, 12, 20, 0.72)';
      ctx.beginPath();
      ctx.roundRect(8, 10, 240, 44, 12);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.fillRect(18, 20, 8, 24);
      ctx.font = 'bold 28px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = '#f8fafc';
      ctx.textBaseline = 'middle';
      ctx.fillText(def.name.toUpperCase(), 36, 33, 200);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(5.2, 1.3, 1);
    sprite.renderOrder = 5;
    return sprite;
  }

  /** Progress at the start: slice distance, or negative if the grid sits behind the line. */
  private unwrapStartDistance(idx: number): number {
    const d = this.course.main.dist[idx];
    return d > this.course.lapLength * 0.5 ? d - this.course.lapLength : d;
  }

  private placeAt(r: AiRacer, idx: number, lateral: number, progress: number): void {
    this.course.resetNav(r.nav, idx, progress);
    this.placeOnRoute(r, this.course.main, idx, lateral);
    r.nav.route = -1;
    r.nav.idx = idx;
    r.nav.progress = progress;
  }

  private placeOnRoute(r: AiRacer, route: AiCourse['main'], idx: number, lateral: number): void {
    const hw = Math.max(0, route.halfWidth[idx] - 3.5);
    let lat = Math.max(-hw, Math.min(hw, lateral));
    if (!route.isLaneFree(idx, lat)) lat = route.lines[LINE_STANDARD].offset[idx];
    const next = route.wrap(idx + 2);
    const prev = route.wrap(idx - 1);
    const yaw = Math.atan2(-(route.cx[next] - route.cx[prev]), -(route.cz[next] - route.cz[prev]));
    const x = route.cx[idx] + route.rx[idx] * lat;
    const z = route.cz[idx] + route.rz[idx] * lat;
    const ground = this.track.sampleGround(x, route.cy[idx] + 12, z);
    const groundY = ground.found && Number.isFinite(ground.groundY) ? ground.groundY : route.cy[idx];
    this.tmpPos.set(x, groundY + POD_CONFIG.hoverHeight, z);
    const tank = r.physics.state.modTankSec;
    r.physics.resetToPose(this.tmpPos, yaw, 0, tank);
    r.physics.updateRenderState(1);
    r.nav.idx = idx;
    r.stuckTimer = 0;
    r.driver.reset();
  }

  private wreck(r: AiRacer, cause: string): void {
    if (r.model) r.model.visible = false;
    if (r.outOrder !== null) {
      // Already out of the race: it just does not come back
      r.outTimer = 0;
      return;
    }
    r.lastWreckProgress = r.nav.progress;
    r.wreckTimer = AI_RESPAWN_DELAY_SEC;
    // A crash on the cool-down lap after the flag is not part of the race: no count, no radio.
    if (r.finishedMs !== null) return;
    r.wrecks++;
    if (this.collectDiagnostics) r.wreckCauses.push(`${cause}@${Math.round(this.course.mainDistance(r.nav))}`);
    if (this.format === 'nowreck') {
      this.putOut(r, r.lapsDone + 1);
      return;
    }
    if (this.isNearPlayer(r, 400) || r.def.id === this.setup.featured) {
      if (!this.customBark(r, 'wreck', true)) this.bark(r, 'wreck');
    }
  }

  /**
   * Knockout: once everyone else has finished a lap, the pod still on it is out. When the last
   * two cross together, the later one is.
   */
  private updateKnockout(): void {
    while (this.lastOneOut) {
      const lap = this.knockoutLap;
      let waiting = 0;
      let loser: AiRacer | null = null;
      let worst = -1;
      const judge = (marks: number[], racer: AiRacer | null): void => {
        const crossed = marks.length >= lap ? marks[lap - 1] : Infinity;
        if (crossed === Infinity) waiting++;
        if (crossed > worst) {
          worst = crossed;
          loser = racer;
        }
      };
      if (this.player && this.playerOutOrder === null) judge(this.playerLapMarks, null);
      for (const r of this.racers) if (r.outOrder === null) judge(r.lapMarks, r);
      if (waiting > 1) return;
      this.knockoutLap++;
      this.putOut(loser, lap);
    }
  }

  /** Ends a racer's race (`null` = the player); a rival says its goodbye on the radio. */
  private putOut(r: AiRacer | null, lap: number): void {
    this.outCount++;
    const outLap = Math.min(this.laps, lap);
    if (!r) {
      this.playerOutOrder = this.outCount;
      this.playerOutLap = outLap;
      this.player?.clearExhaustWash();
      return;
    }
    r.outOrder = this.outCount;
    r.outLap = outLap;
    r.ghostTimer = 1e9;
    r.wreckTimer = 0;
    // A wrecked pod is already gone; a knocked-out one slows down and leaves the track
    r.outTimer = r.physics.state.hullIntegrity > 0 ? OUT_COAST_SEC : 0;
    this.bark(r, 'out', true);
  }

  /** Respawns at the last checkpoint passed, exactly like the player (or past a repeat trap). */
  private respawnAtCheckpoint(r: AiRacer): void {
    const L = this.course.lapLength;
    const p = Math.max(0, r.lastWreckProgress >= 0 ? r.lastWreckProgress : r.nav.progress);
    const lapBase = Math.floor(p / L) * L;
    const into = p - lapBase;
    let cp = 0;
    for (const d of this.checkpointDists) if (d <= into) cp = d;
    let target = lapBase + cp;
    const count = (r.respawnsAt.get(target) ?? 0) + 1;
    r.respawnsAt.set(target, count);
    const main = this.course.main;
    if (count >= 3) {
      // Safety net: the same section wrecked this rival twice already; drop it past the trouble,
      // never teleporting across the finish line.
      target = Math.min(this.finishDistance - 5, Math.max(target, p + 45));
    }
    const idx = main.indexAtDistance(target);
    const line = main.lines[r.driver.profile];
    this.course.resetNav(r.nav, idx, target);
    this.placeOnRoute(r, main, idx, line.offset[idx]);
    r.ghostTimer = r.finishedMs !== null ? 1e9 : AI_GHOST_SEC;
    r.lastWreckProgress = -1;
    if (r.model) r.model.visible = true;
  }

  /** Catch-up pace multiplier (honest on the final lap). */
  private paceFor(r: AiRacer): number {
    if (!this.player || !this.playerActive || this.playerFinishedMs !== null) return 1;
    const finalLap = r.lapsDone >= this.laps - 1 || this.playerNav.progress >= this.finishDistance - this.course.lapLength;
    const gap = r.nav.progress - this.playerNav.progress;
    if (finalLap) {
      // Bosses dig deep on the last lap (unless sabotaged); nobody eases off.
      return r.def.traits.pace >= 0.985 && r.driver.paceMul >= 0.99 && gap < 0 ? 1.01 : 1;
    }
    const maxPush = r.modifiers?.yieldToPlayer ? 0 : AI_BASE_TUNING.maxPush;
    if (gap > 60) return 1 - AI_BASE_TUNING.maxEase * Math.min(1, (gap - 60) / 600);
    if (gap < -80) return 1 + maxPush * Math.min(1, (-gap - 80) / 600);
    return 1;
  }

  private decideForks(r: AiRacer): void {
    if (this.course.forks.length === 0 || r.nav.route >= 0) return;
    // Forget choices for forks already passed (beyond the merge): decisions are taken well
    // before the split, so the next lap's choice is made fresh even on shorter loop tracks.
    const out = this.tmpForkDist;
    const L = this.course.main.totalLength;
    for (const f of this.course.forks) {
      if (r.nav.plan[f.index] === FORK_UNDECIDED) continue;
      const ahead = this.course.forkDistance(r.nav, f.index);
      const past = L - ahead;
      if (past > f.mainLength + 60 && (ahead > FORK_DECIDE_M + 50 || past < f.mainLength + 300)) {
        r.nav.plan[f.index] = FORK_UNDECIDED;
      }
    }
    const fi = this.course.nextFork(r.nav, FORK_DECIDE_M, out);
    if (fi < 0) return;
    const hull = r.physics.state.hullIntegrity;
    if (r.nav.plan[fi] !== FORK_UNDECIDED) {
      // Too battered or too low on fuel to boost any more: look at the routes again while there
      // is still room to line up for the other one.
      const noNitro = hull <= NITRO_HULL_MIN + 2 || r.physics.state.modTankSec < 1;
      if (!r.planNeedsNitro || !noNitro || out[0] < FORK_LINEUP_M + 40) return;
    }
    const f = this.course.forks[fi];
    const forced = this.setup.forkPlan?.[f.id];
    if (forced) {
      r.planNeedsNitro = false;
      r.nav.plan[fi] = forced === 'branch' ? FORK_BRANCH : FORK_MAIN;
      return;
    }
    const t = r.driver.traits;
    const score = (favor: ForkRouteHint, len: number, otherLen: number): number => {
      // A shorter route is worth a little on its own.
      const lengthBonus = (otherLen - len) / 500;
      if (favor === r.mod) return 1.1 + lengthBonus;
      switch (favor) {
        case 'risky':
          return t.risk * 1.2 - 0.3 - (hull < 55 ? 0.9 : 0) - (1 - r.driver.paceMul) * 2 + lengthBonus;
        case 'safe':
          return (1 - t.risk) * 0.85 + lengthBonus;
        case 'none':
          return lengthBonus;
        case 'cooled':
          // Furnace and thermal routes cook a pod without coolant.
          return -0.8 + lengthBonus;
        case 'flying':
          // Glides are slow without fins.
          return -0.6 + lengthBonus;
        case 'nitro':
          return -0.35 + lengthBonus;
        default:
          return -0.25 + lengthBonus;
      }
    };
    const mainLen = f.mainLength;
    const branchLen = f.branch.totalLength;
    const main = this.course.main;
    const mainLine = main.lines[r.driver.profile];
    let mainHot = 0;
    for (let i = f.fromIdx, c = 0; i !== f.toIdx && c < main.count; i = main.wrap(i + 1), c++) {
      mainHot = Math.max(mainHot, mainLine.hotLoad[i] * (mainLine.hotDist[i] === 0 ? 1 : 0));
    }
    const branchLine = f.branch.lines[r.driver.profile];
    let branchHot = 0;
    for (let i = 0; i < f.branch.count; i++) {
      if (branchLine.hotDist[i] === 0) branchHot = Math.max(branchHot, branchLine.hotLoad[i]);
    }
    // Furnace floors cook a pod without coolant: worse the more heat the stretch would pour in.
    const coolantOk = r.mod === 'cooled' && r.physics.state.modTankSec > 3;
    const hotPenalty = (load: number): number => (coolantOk || load < 25 ? 0 : -load / 40);
    // Void gaps this pod cannot reliably clear rule a route out. The take-off speed it can count
    // on comes from the approach itself. It cools down on the way (about 5%/s at 70% power): a
    // nitro run needs fuel and about 34% heat at the approach, a stock full-power run about 56%;
    // a pod that cannot get there loses about 8 m/s to its own heat.
    const st = r.physics.state;
    const heat = Math.max(st.heatLeft, st.heatRight);
    const heatAtApproach = heat - 5 * (out[0] / 90);
    const perf = podSpeedScale(r.mod) * getHullPerformanceScale(hull);
    const canBoost = r.mod === 'nitro' && st.modTankSec >= 2.5 && heatAtApproach < 40 && hull > 22;
    r.planNeedsNitro = canBoost;
    const gapPenalty = (route: AiRoute, line: AiLine, from: number, to: number): number => {
      let worst = 0;
      for (let i = from, c = 0; c < route.count; c++) {
        const next = route.isLoop ? route.wrap(i + 1) : i + 1;
        if (i === to || next >= route.count) break;
        // Last slice before the void: its lip
        if (line.gapNeed[i] > 0 && line.gapDist[i] === 0 && !(route.flags[i] & ROUTE_FLAG_GAP)) {
          const reach = route.lipSpeed(line, i, perf, canBoost ? POD_CONFIG.nitroPowerMult : 1) - (canBoost || heatAtApproach < 62 ? 0 : 8);
          const short = line.gapNeed[i] - reach;
          // Out of reach is a likely wreck: worth more than any route preference.
          worst = Math.min(worst, short > 0 ? -3 - short * 0.12 : short > -4 ? -0.6 : 0);
        }
        i = next;
      }
      return worst;
    };
    const sm =
      score(f.mainFavors, mainLen, branchLen) +
      gapPenalty(main, mainLine, f.fromIdx, f.toIdx) +
      hotPenalty(mainHot) +
      r.rng.next() * 0.35;
    const sb =
      score(f.branchFavors, branchLen, mainLen) +
      gapPenalty(f.branch, branchLine, 0, f.branch.count - 1) +
      hotPenalty(branchHot) +
      r.rng.next() * 0.35;
    r.nav.plan[fi] = sb > sm ? FORK_BRANCH : FORK_MAIN;
    if (this.collectDiagnostics) r.forkLog.push(`${f.id}:${sb > sm ? 'branch' : 'main'}`);
  }

  /**
   * Next void gap and hot stretch on the racer's planned route, for its heat planning: on the
   * main loop a planned branch replaces what the main route has past the split with its own.
   */
  private planAhead(r: AiRacer, route: AiRoute, idx: number): void {
    const drv = r.driver;
    const line = route.lines[drv.profile];
    let need = line.prepNeed[idx];
    let dist = line.prepDist[idx];
    let override = -1;
    let overrideDist = Infinity;
    let hotLoad = line.hotLoad[idx];
    let hotDist = line.hotDist[idx];
    drv.turnInSpeed = Infinity;
    if (r.nav.route < 0) {
      const out = this.tmpForkDist;
      const fi = this.course.nextFork(r.nav, GAP_PREP_RANGE_M, out);
      if (fi >= 0 && r.nav.plan[fi] === FORK_BRANCH) {
        const f = this.course.forks[fi];
        const dF = out[0];
        const bl = f.branch.lines[drv.profile];
        drv.turnInSpeed = f.entrySpeed[drv.profile];
        drv.turnInDist = dF;
        // The main approach running into the split belongs to a gap past it: not ours.
        if (line.gapNeed[idx] > 0 && line.gapNeed[f.fromIdx] > 0) {
          override = bl.gapNeed[0];
          overrideDist = dF + bl.gapDist[0];
        }
        if (need <= 0 || dist >= dF || override >= 0) {
          need = bl.gapNeed[0] > 0 ? bl.gapNeed[0] : bl.prepNeed[0];
          dist = bl.gapNeed[0] > 0 ? dF : dF + bl.prepDist[0];
        }
        if (hotLoad > 0 && hotDist >= dF) {
          hotLoad = bl.hotLoad[0];
          hotDist = dF + bl.hotDist[0];
        }
      }
    }
    drv.prepNeed = dist < GAP_PREP_RANGE_M ? need : 0;
    drv.prepDist = dist;
    drv.gapOverride = override;
    drv.gapOverrideDist = overrideDist;
    drv.hotLoad = hotLoad;
    drv.hotDist = hotDist;
  }

  /**
   * Puts every racing pod in the strongest exhaust that reaches it: rivals suffer behind the
   * player and behind each other exactly like the player does behind them. Pods that pass
   * through others (just respawned, finished) neither give nor take it.
   */
  private updateExhaustWash(active: boolean): void {
    const pods = this.washPods;
    pods.length = 0;
    if (this.player) {
      clearWash(this.player.washTarget);
      if (
        active &&
        this.playerActive &&
        this.playerGhostSec <= 0 &&
        this.playerFinishedMs === null &&
        this.playerOutOrder === null &&
        this.player.state.hullIntegrity > 0
      ) {
        pods.push(this.player);
      }
    }
    for (const r of this.racers) {
      clearWash(r.physics.washTarget);
      if (active && r.wreckTimer <= 0 && r.ghostTimer <= 0 && r.physics.state.hullIntegrity > 0) pods.push(r.physics);
    }
    for (const on of pods) {
      for (const by of pods) if (by !== on) addWash(on.washTarget, on.state, by.state);
    }
  }

  /** Passing, defending and following, evaluated a few times per second. */
  private updateTactics(): void {
    const bodies = this.tacticBodies;
    let bodyCount = 0;
    const pushBody = (progress: number, route: number, lat: number, speed: number, racer: AiRacer | null): void => {
      if (bodyCount < bodies.length) {
        const b = bodies[bodyCount];
        b.progress = progress;
        b.route = route;
        b.lat = lat;
        b.speed = speed;
        b.racer = racer;
      } else {
        bodies.push({ progress, route, lat, speed, racer });
      }
      bodyCount++;
    };
    if (this.player && this.playerActive && this.player.state.hullIntegrity > 0) {
      const st = this.player.state;
      const r = this.course.routeOf(this.playerNav);
      pushBody(this.playerNav.progress, this.playerNav.route, r.lateralOf(this.playerNav.idx, st.pos.x, st.pos.z), st.speedMs, null);
    }
    for (const r of this.racers) {
      if (r.wreckTimer > 0 || r.ghostTimer > 0) continue;
      const st = r.physics.state;
      const route = this.course.routeOf(r.nav);
      pushBody(r.nav.progress, r.nav.route, route.lateralOf(r.nav.idx, st.pos.x, st.pos.z), st.speedMs, r);
    }

    for (const r of this.racers) {
      const drv = r.driver;
      if (r.wreckTimer > 0 || r.finishedMs !== null || r.outOrder !== null) {
        drv.desiredShift = 0;
        drv.speedLimit = Infinity;
        continue;
      }
      const st = r.physics.state;
      const route = this.course.routeOf(r.nav);
      const line = route.lines[drv.profile];
      const idx = r.nav.idx;
      const myLat = route.lateralOf(idx, st.pos.x, st.pos.z);
      const t = r.driver.traits;
      const yields = Boolean(r.modifiers?.yieldToPlayer);
      let ahead: TacticBody | null = null;
      let behind: TacticBody | null = null;
      let gapAhead = Infinity;
      let gapBehind = Infinity;
      for (let bi = 0; bi < bodyCount; bi++) {
        const b = bodies[bi];
        if (b.racer === r || b.route !== r.nav.route) continue;
        const gap = b.progress - r.nav.progress;
        if (gap > 0.5 && gap < 45 && gap < gapAhead) {
          gapAhead = gap;
          ahead = b;
        } else if (gap < -0.5 && gap > -32 && -gap < gapBehind) {
          gapBehind = -gap;
          behind = b;
        }
      }

      this.planAhead(r, route, idx);

      drv.speedLimit = Infinity;
      drv.attacking = false;
      drv.defending = false;
      let shift = 0;
      if (ahead) {
        const closing = st.speedMs - ahead.speed;
        const latGap = ahead.lat - myLat;
        const inTheWay = Math.abs(latGap) < 4.8;
        drv.attacking = ahead.racer === null || t.aggression > 0.5;
        // Attack a slower pod; and whatever its speed, get out of the hot part of its exhaust.
        const passing = gapAhead < 22 + t.aggression * 10 && closing > -3;
        if (inTheWay && (passing || gapAhead < FOLLOW_GAP_M)) {
          // Pick a side to pass: free lanes for the next ~30 m, preferring the inside of the next turn.
          const look = route.wrap(idx + 6);
          const curv = line.curvature[look];
          const insideSign = curv > 0.002 ? -1 : curv < -0.002 ? 1 : 0;
          const base = line.offset[idx];
          let best = NaN;
          let bestScore = -Infinity;
          for (let side = -1; side <= 1; side += 2) {
            const targetLat = ahead.lat + side * (4.8 + (1 - t.aggression) * 1.2);
            let free = true;
            for (let k = 0; k <= 8 && free; k += 2) {
              const q = route.isLoop ? route.wrap(idx + k) : Math.min(route.count - 1, idx + k);
              if (!route.isLaneFree(q, targetLat)) free = false;
            }
            if (!free) continue;
            const score = (side === insideSign ? 1.5 : 0) - Math.abs(targetLat - base) * 0.12;
            if (score > bestScore) {
              bestScore = score;
              best = targetLat - base;
            }
          }
          if (!Number.isNaN(best)) {
            shift = best;
          } else {
            // No room: drop back out of the hot exhaust instead of ramming.
            drv.speedLimit = Math.max(10, ahead.speed - Math.max(0, FOLLOW_GAP_M - gapAhead) * 0.4);
          }
        }
        if (gapAhead < 8 && closing > 5 && inTheWay) drv.speedLimit = Math.min(drv.speedLimit, ahead.speed);
      }
      if (!ahead && behind && yields && behind.racer === null && gapBehind < 28) {
        // Friendly / flipped rival politely opens a clean passing lane for the player.
        const awaySide = behind.lat <= myLat ? 1 : -1;
        const targetLat = myLat + awaySide * 4.5;
        if (route.isLaneFree(idx, targetLat)) {
          shift = targetLat - line.offset[idx];
        }
        this.customBark(r, 'yield', true);
      } else if (!ahead && behind && !(yields && behind.racer === null) && t.defending > 0.45 && r.defendHold <= 0) {
        const closing = behind.speed - st.speedMs;
        if (closing > 1.5 && gapBehind < 24 && line.straightAhead[idx] > 120 && r.rng.next() < t.defending * 0.5) {
          // One defensive move toward the attacker's line (expressed relative to line.offset), then hold it.
          const towards = Math.max(-3.5, Math.min(3.5, behind.lat - myLat));
          const targetLat = myLat + towards;
          if (route.isLaneFree(idx, targetLat)) {
            shift = targetLat - line.offset[idx];
            drv.defending = true;
            r.defendHold = 2.5;
          }
        }
      } else if (r.defendHold > 0 && !ahead) {
        drv.defending = true;
        shift = drv.desiredShift;
      }
      // Single-file gate ahead (hurdle slit, narrow bridge): no passing or blocking into it. A pod
      // alongside or just ahead goes through first; this one tucks in behind.
      if (line.narrowAhead[idx] < 60 + st.speedMs * 0.6) {
        shift = 0;
        drv.defending = false;
        for (let bi = 0; bi < bodyCount; bi++) {
          const b = bodies[bi];
          if (b.racer === r || b.route !== r.nav.route) continue;
          const gap = b.progress - r.nav.progress;
          if (gap <= 0 || gap > 20) continue;
          const follow = Math.max(10, b.speed - (gap < 9 ? 4 : gap < FOLLOW_GAP_M ? 2.5 : 1));
          drv.speedLimit = Math.min(drv.speedLimit, follow);
        }
      }
      // Lining up for a planned branch: no side-by-side moves that would miss the split.
      if (r.nav.route < 0 && shift !== 0) {
        const fi = this.course.nextFork(r.nav, FORK_LINEUP_M, this.tmpForkDist);
        if (fi >= 0 && r.nav.plan[fi] === FORK_BRANCH) shift = 0;
      }
      drv.desiredShift = shift;
    }
  }

  private recordDamage(r: AiRacer, st: PodTelemetry, lost: number, dt: number): void {
    let rest = lost;
    const add = (k: string, v: number): void => {
      r.damage[k] = (r.damage[k] ?? 0) + v;
    };
    if (st.nitroActive) {
      const n = Math.min(rest, POD_CONFIG.nitroHullDamageRate * dt + 1e-9);
      add('nitro', n);
      rest -= n;
    }
    if (rest <= 1e-6) return;
    let cause = 'slide';
    if (st.lastOverheatDamage > 0) cause = 'overheat';
    else if (st.lastLandingEvent === 'hard_impact') cause = 'landing';
    else if (st.lastLandingEvent === 'object_collision') cause = 'object';
    else if (st.lastLandingEvent === 'wall_scrape') cause = 'wall';
    else if (st.airborneOverload) cause = 'air';
    add(cause, rest);
    if (rest > 1.5 && r.damageSpots.length < 24) {
      r.damageSpots.push(`${cause}${Math.round(rest)}@${Math.round(this.course.mainDistance(r.nav))}`);
    }
  }

  private isNearPlayer(r: AiRacer, within: number): boolean {
    if (!this.player) return false;
    return Math.abs(r.nav.progress - this.playerNav.progress) < within;
  }

  private updatePassRadio(): void {
    if (!this.player || !this.playerActive) return;
    const pp = this.playerNav.progress;
    for (const r of this.racers) {
      if (r.wreckTimer > 0 || r.finishedMs !== null || r.outOrder !== null) continue;
      const ahead = r.nav.progress > pp;
      if (ahead !== r.aheadOfPlayer && Math.abs(r.nav.progress - pp) < 40) {
        if (ahead) {
          this.bark(r, 'pass');
        } else if (!this.customBark(r, 'passed', true)) {
          this.bark(r, 'passed');
        }
      }
      r.aheadOfPlayer = ahead;
    }
  }

  /** Fires a bespoke Paddock Play radio line once per race (deduplicating shared field lines). */
  private customBark(r: AiRacer, trigger: SabotageBarkTrigger, allow: boolean): boolean {
    if (!allow || r.firedBarks.has(trigger)) return false;
    const text = r.modifiers?.barks?.[trigger];
    if (!text || this.firedBarkTexts.has(text)) return false;
    r.firedBarks.add(trigger);
    this.firedBarkTexts.add(text);
    this.lastBarkMs = this.raceClockMs;
    r.lastBarkAt = this.raceClockMs;
    this.events.push({ kind: 'sabotage', rival: r.def, text });
    return true;
  }

  private bark(r: AiRacer, kind: keyof RivalLines, force = false): void {
    const now = this.raceClockMs;
    if (!force && (now - this.lastBarkMs < 4500 || now - r.lastBarkAt < 14000)) return;
    // Out of a no-wreck run means wrecked: that is what they talk about
    const pool = r.def.lines[kind === 'out' && this.format === 'nowreck' ? 'wreck' : kind];
    if (!pool || pool.length === 0) return;
    const text = pool[Math.floor(r.rng.next() * pool.length) % pool.length];
    this.lastBarkMs = now;
    r.lastBarkAt = now;
    this.events.push({ kind, rival: r.def, text });
  }

  private applyContactSpin(st: PodTelemetry, nx: number, nz: number, impact: number): void {
    // Hit on the right side (+right) spins the pod left (+yaw) and vice versa.
    const rightX = Math.cos(st.yaw);
    const rightZ = -Math.sin(st.yaw);
    const side = nx * rightX + nz * rightZ;
    st.omegaYaw += side * Math.min(1.6, impact * 0.09);
  }
}
