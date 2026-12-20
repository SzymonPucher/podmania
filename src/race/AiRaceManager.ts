import * as THREE from 'three';
import { getHullPerformanceScale, POD_CONFIG } from '../pod/PodConfig';
import { PodPhysics } from '../pod/PodPhysics';
import type { ForkRouteHint, PodModificationId, PodTelemetry } from '../types';
import type { TrackBuilder } from '../world/TrackBuilder';
import { AiCourse, createNav, FORK_BRANCH, FORK_MAIN, FORK_UNDECIDED, type CourseNav } from './AiCourse';
import {
  AiDriver,
  DRIVER_EVENT_COOLANT,
  DRIVER_EVENT_NITRO,
  DRIVER_EVENT_SIGNATURE_PLAY,
  podTopSpeed,
  Rng,
} from './AiDriver';
import { GAP_PREP_RANGE_M, LINE_STANDARD, type AiRoute } from './AiRoute';
import {
  AI_DIFFICULTIES,
  getRival,
  resolveRivalMod,
  rivalUiColor,
  type AiDifficulty,
  type AiDifficultyDef,
  type RivalDef,
  type RivalId,
} from './RivalRoster';
import { RivalPodModel } from './RivalPodModel';

export interface AiRaceEntry {
  id: RivalId;
  /** Pod mod for this race (required for 'adaptive' rivals, optional override otherwise). */
  mod?: PodModificationId;
}

export interface AiRaceSetup {
  rivals: AiRaceEntry[];
  laps: number;
  difficulty: AiDifficulty;
  /** Rival whose start line opens the race radio. */
  featured?: RivalId;
  /** Start order from the front of the grid; rivals not listed line up behind by pace. */
  grid?: RivalId[];
  seed?: number;
  /** Record per-cause damage spots and fork logs (enabled by the dev harness). */
  diagnostics?: boolean;
}

export type AiRaceEventKind = 'start' | 'pass' | 'passed' | 'wreck' | 'signature' | 'win';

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
/** Seconds a wrecked rival stays out before it respawns at its last checkpoint (like the player). */
const AI_RESPAWN_DELAY_SEC = 3.2;
/** After a respawn the pod is a ghost for this long, so it cannot be hit or hit anyone. */
const AI_GHOST_SEC = 2.0;
const AI_STUCK_SEC = 3.5;
/** Fork choices are made this far before the split, so drivers can prepare (cool down) for them. */
const FORK_DECIDE_M = GAP_PREP_RANGE_M;
/** Before a planned branch's split, pods hold their line instead of passing (m). */
const FORK_LINEUP_M = 220;
const PLAYER_COLOR = '#38bdf8';

interface AiRacer {
  def: RivalDef;
  mod: PodModificationId;
  physics: PodPhysics;
  model: RivalPodModel | null;
  tag: THREE.Sprite | null;
  driver: AiDriver;
  nav: CourseNav;
  rng: Rng;
  lapsDone: number;
  lapStartMs: number;
  bestLapMs: number | null;
  lapTimes: number[];
  finishedMs: number | null;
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
  forkLog: string[];
  /** Hull damage by cause (harness diagnostics). */
  damage: Record<string, number>;
  damageSpots: string[];
}

export interface AiRacerReport {
  id: RivalId;
  name: string;
  mod: PodModificationId;
  finishedMs: number | null;
  lapTimes: number[];
  bestLapMs: number | null;
  wrecks: number;
  wreckCauses: string[];
  hull: number;
  progress: number;
  forks: string[];
  stats: AiDriver['stats'];
  damage: Record<string, number>;
  damageSpots: string[];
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
  public readonly difficulty: AiDifficultyDef;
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
  /** Seconds the player cannot collide with rivals (after a respawn). */
  private playerGhostSec = 0;
  private playerActive = false;
  private raceClockMs = 0;
  private started = false;
  private lastBarkMs = -10000;
  private tick = 0;

  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpForkDist: [number] = [0];
  private readonly collisionBodies: CollisionBody[] = [];
  private readonly tacticBodies: TacticBody[] = [];

  constructor(
    private readonly scene: THREE.Scene | null,
    public readonly track: TrackBuilder,
    setup: AiRaceSetup,
    course?: AiCourse
  ) {
    this.setup = setup;
    this.collectDiagnostics = Boolean(setup.diagnostics);
    this.laps = Math.max(1, setup.laps);
    this.difficulty = AI_DIFFICULTIES[setup.difficulty] ?? AI_DIFFICULTIES.pro;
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
      const mod = resolveRivalMod(def, entry.mod);
      const rng = new Rng(seed * 7919 + i * 104729 + 17);
      const physics = new PodPhysics();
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
        physics,
        model,
        tag,
        driver: new AiDriver(def.traits, mod, this.difficulty, track.biome, rng),
        nav: createNav(this.course.forks.length),
        rng,
        lapsDone: 0,
        lapStartMs: 0,
        bestLapMs: null,
        lapTimes: [],
        finishedMs: null,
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
        forkLog: [],
        damage: {},
        damageSpots: [],
      });
    });
  }

  public get totalRacers(): number {
    return this.racers.length + (this.player ? 1 : 0);
  }

  /** Remembers the player's physics so rivals can race (and collide with) it. */
  public bindPlayer(player: PodPhysics | null): void {
    this.player = player;
  }

  /**
   * Places every rival on a two-wide staggered grid ahead of the player's start position.
   * Slower rivals line up at the front so the field has to race through traffic.
   */
  public resetGrid(playerStart: THREE.Vector3): void {
    const main = this.course.main;
    const startIdx = main.nearestIndexFull(playerStart.x, playerStart.y, playerStart.z);
    this.course.resetNav(this.playerNav, startIdx, this.unwrapStartDistance(startIdx));
    this.playerFinishedMs = null;
    this.playerBestLapMs = null;
    this.playerLapStartMs = 0;
    this.playerGhostSec = 0;
    this.raceClockMs = 0;
    this.started = false;
    this.lastBarkMs = -10000;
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
    order.forEach((r, k) => {
      const row = Math.floor(k / 2);
      const ahead = 16 + (rows - 1 - row) * 14 + (k % 2 === 1 ? -6 : 0);
      const lateral = k % 2 === 0 ? -4.6 : 4.6;
      const idx = main.indexAtDistance(main.dist[startIdx] + ahead);
      this.placeAt(r, idx, lateral, this.unwrapStartDistance(idx));
      r.lapsDone = 0;
      r.lapStartMs = 0;
      r.bestLapMs = null;
      r.lapTimes = [];
      r.finishedMs = null;
      r.wreckTimer = 0;
      r.ghostTimer = 0;
      r.stuckTimer = 0;
      r.wrecks = 0;
      r.wreckCauses = [];
      r.respawnsAt.clear();
      r.lastWreckProgress = -1;
      r.aheadOfPlayer = true;
      r.lastBarkAt = -10000;
      r.defendHold = 0;
      r.forkLog = [];
      r.damage = {};
      r.damageSpots = [];
      r.physics.setModification(r.mod);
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
      for (const r of this.racers) {
        const t = r.def.traits;
        r.driver.startDelay = 0.1 + (1 - t.consistency) * 0.35 * this.difficulty.mistakeMul + r.rng.next() * 0.12;
      }
      const featured = this.setup.featured ? this.racers.find((r) => r.def.id === this.setup.featured) : this.racers[this.racers.length - 1];
      if (featured) this.bark(featured, 'start', true);
    }
    this.raceClockMs = raceTimeMs;
    const L = this.course.lapLength;

    if (this.player) {
      const pst = this.player.state;
      if (pst.hullIntegrity > 0) this.course.locate(this.playerNav, pst.pos.x, pst.pos.y, pst.pos.z);
    }

    if (phase === 'RACING' && this.tick % 6 === 0) this.updateTactics();

    for (const r of this.racers) {
      const st = r.physics.state;
      if (r.ghostTimer > 0) r.ghostTimer = Math.max(0, r.ghostTimer - dt);
      if (r.defendHold > 0) r.defendHold -= dt;

      if (r.wreckTimer > 0) {
        r.wreckTimer -= dt;
        if (r.wreckTimer <= 0) this.respawnAtCheckpoint(r);
        continue;
      }

      if (phase === 'RACING') {
        this.decideForks(r);
        r.driver.lastLap = r.lapsDone >= this.laps - 1;
        r.driver.lapsAfterThis = Math.max(0, this.laps - 1 - r.lapsDone);
        if (r.finishedMs !== null) {
          r.driver.paceScale = 0.72;
          r.driver.desiredShift = 0;
        } else {
          r.driver.paceScale = this.paceFor(r);
        }
        r.driver.update(st, this.course, r.nav, dt);
        if (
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
      if (r.finishedMs === null && phase === 'RACING' && dProg > 0) {
        while (r.lapsDone < this.laps && r.nav.progress >= (r.lapsDone + 1) * L - 1e-6) {
          const boundary = (r.lapsDone + 1) * L;
          const frac = Math.max(0, Math.min(1, (boundary - prevProgress) / dProg));
          const crossMs = prevTimeMs + frac * (raceTimeMs - prevTimeMs);
          r.lapsDone++;
          const lapMs = crossMs - r.lapStartMs;
          r.lapTimes.push(lapMs);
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

      if (phase === 'RACING' && st.speedMs < 4 && r.finishedMs === null && r.driver.startDelay <= 0) {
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
    if (playerActive && this.player && this.player.state.hullIntegrity > 0 && this.playerGhostSec <= 0) {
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
      const visible = r.wreckTimer <= 0;
      r.model.visible = visible;
      if (r.tag) r.tag.visible = false;
      if (!visible) continue;
      const rs = r.physics.updateRenderState(alpha);
      r.model.update(rs, elapsed);
      const distSq = cameraPos ? cameraPos.distanceToSquared(rs.pos) : 0;
      r.model.setShadowsEnabled(distSq < 130 * 130);
      // Ghosting rivals (just respawned / finished) show a faded name tag
      const ghost = r.ghostTimer > 0;
      if (r.tag) {
        const near = !cameraPos || distSq < 220 * 220;
        r.tag.visible = near;
        r.tag.position.set(rs.pos.x, rs.pos.y + 3.4, rs.pos.z);
        (r.tag.material as THREE.SpriteMaterial).opacity = ghost ? 0.45 : 0.95;
      }
    }
  }

  public markPlayerFinished(ms: number): void {
    this.markPlayerLap(ms);
    this.playerFinishedMs = ms;
  }

  /** Call when the player crosses the line to start a new lap (race clock in ms). */
  public markPlayerLap(raceMs: number): void {
    const lapMs = raceMs - this.playerLapStartMs;
    if (lapMs > 1000 && (this.playerBestLapMs === null || lapMs < this.playerBestLapMs)) {
      this.playerBestLapMs = lapMs;
    }
    this.playerLapStartMs = raceMs;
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
        wrecks: 0,
        color: PLAYER_COLOR,
        bestLapMs: this.playerBestLapMs,
      });
    }
    const estFloorMs = Math.max(now, this.playerFinishedMs ?? 0) + 10;
    for (const r of this.racers) {
      const progress = r.finishedMs !== null ? this.finishDistance : r.nav.progress;
      let estimatedMs: number | null = null;
      if (r.finishedMs === null && now > 5000) {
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
        color: rivalUiColor(r.def),
        bestLapMs: r.bestLapMs,
      });
    }
    entries.sort((p, q) => {
      if (p.finishedMs !== null && q.finishedMs !== null) return p.finishedMs - q.finishedMs;
      if (p.finishedMs !== null) return -1;
      if (q.finishedMs !== null) return 1;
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
    return this.racers.every((r) => r.finishedMs !== null);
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
      wrecks: r.wrecks,
      wreckCauses: r.wreckCauses.slice(),
      hull: Math.round(r.physics.state.hullIntegrity),
      progress: Math.round(r.nav.progress),
      forks: r.forkLog.slice(),
      stats: { ...r.driver.stats },
      damage: Object.fromEntries(Object.entries(r.damage).map(([k, v]) => [k, Math.round(v * 10) / 10])),
      damageSpots: r.damageSpots.slice(),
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
    r.lastWreckProgress = r.nav.progress;
    r.wreckTimer = AI_RESPAWN_DELAY_SEC;
    if (r.model) r.model.visible = false;
    // A crash on the cool-down lap after the flag is not part of the race: no count, no radio.
    if (r.finishedMs !== null) return;
    r.wrecks++;
    if (this.collectDiagnostics) r.wreckCauses.push(`${cause}@${Math.round(this.course.mainDistance(r.nav))}`);
    if (this.isNearPlayer(r, 400) || r.def.id === this.setup.featured) this.bark(r, 'wreck');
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
      // Bosses dig deep on the last lap; nobody eases off.
      return r.def.traits.pace >= 0.985 && gap < 0 ? 1.01 : 1;
    }
    const d = this.difficulty;
    if (gap > 60) return 1 - d.maxEase * Math.min(1, (gap - 60) / 600);
    if (gap < -80) return 1 + d.maxPush * Math.min(1, (-gap - 80) / 600);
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
    if (fi < 0 || r.nav.plan[fi] !== FORK_UNDECIDED) return;
    const f = this.course.forks[fi];
    const t = r.def.traits;
    const hull = r.physics.state.hullIntegrity;
    const score = (favor: ForkRouteHint, len: number, otherLen: number): number => {
      // A shorter route is worth a little on its own.
      const lengthBonus = (otherLen - len) / 500;
      if (favor === r.mod) return 1.1 + lengthBonus;
      switch (favor) {
        case 'risky':
          return t.risk * 1.2 - 0.3 - (hull < 55 ? 0.9 : 0) - (1 - this.difficulty.paceMul) * 2 + lengthBonus;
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
    // Void gaps this pod cannot reliably clear rule a route out.
    const main = this.course.main;
    const mainLine = main.lines[r.driver.profile];
    let mainNeed = 0;
    let mainHot = 0;
    for (let i = f.fromIdx, c = 0; i !== f.toIdx && c < main.count; i = main.wrap(i + 1), c++) {
      mainNeed = Math.max(mainNeed, mainLine.gapNeed[i]);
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
    // Take-off speed this pod can count on at the lip. It cools down on the way (about 5%/s at
    // 70% power): a nitro run needs fuel and about 34% heat at the approach, a stock full-power
    // run about 56%; a pod that cannot get there loses about 8 m/s to its own heat.
    const st = r.physics.state;
    const heat = Math.max(st.heatLeft, st.heatRight);
    const heatAtApproach = heat - 5 * (out[0] / 90);
    const stockReach = podTopSpeed(r.mod) * getHullPerformanceScale(hull) - 3;
    const canBoost = r.mod === 'nitro' && st.modTankSec >= 2.5 && heatAtApproach < 40 && hull > 22;
    const reach = canBoost ? 132 : heatAtApproach < 62 ? stockReach : stockReach - 8;
    // A gap out of reach is a likely wreck: worth more than any route preference.
    const gapPenalty = (need: number): number =>
      need > reach ? -3 - (need - reach) * 0.12 : need > reach - 6 ? -0.6 : 0;
    const sm =
      score(f.mainFavors, mainLen, branchLen) + gapPenalty(mainNeed) + hotPenalty(mainHot) + r.rng.next() * 0.35;
    const sb =
      score(f.branchFavors, branchLen, mainLen) +
      gapPenalty(f.branch.gapNeedMax) +
      hotPenalty(branchHot) +
      r.rng.next() * 0.35;
    r.nav.plan[fi] = sb > sm ? FORK_BRANCH : FORK_MAIN;
    if (this.collectDiagnostics) r.forkLog.push(`${f.id}:${sb > sm ? 'branch' : 'main'}`);
  }

  /**
   * Next void gap on the racer's planned route, for its heat planning: on the main loop a
   * planned branch replaces the main route's gap inside the fork section with the branch's own.
   */
  private planGap(r: AiRacer, route: AiRoute, idx: number): void {
    const drv = r.driver;
    const line = route.lines[drv.profile];
    let need = line.prepNeed[idx];
    let dist = line.prepDist[idx];
    let override = -1;
    if (r.nav.route < 0) {
      const out = this.tmpForkDist;
      const fi = this.course.nextFork(r.nav, GAP_PREP_RANGE_M, out);
      if (fi >= 0 && r.nav.plan[fi] === FORK_BRANCH) {
        const f = this.course.forks[fi];
        const dF = out[0];
        const bl = f.branch.lines[drv.profile];
        // The main approach running into the split belongs to a gap past it: not ours.
        if (line.gapNeed[idx] > 0 && line.gapNeed[f.fromIdx] > 0) override = bl.gapNeed[0];
        if (need <= 0 || dist >= dF || override >= 0) {
          need = bl.gapNeed[0] > 0 ? bl.gapNeed[0] : bl.prepNeed[0];
          dist = bl.gapNeed[0] > 0 ? dF : dF + bl.prepDist[0];
        }
      }
    }
    drv.prepNeed = dist < GAP_PREP_RANGE_M ? need : 0;
    drv.prepDist = dist;
    drv.gapOverride = override;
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
      if (r.wreckTimer > 0 || r.finishedMs !== null) {
        drv.desiredShift = 0;
        drv.speedLimit = Infinity;
        continue;
      }
      const st = r.physics.state;
      const route = this.course.routeOf(r.nav);
      const line = route.lines[drv.profile];
      const idx = r.nav.idx;
      const myLat = route.lateralOf(idx, st.pos.x, st.pos.z);
      const t = r.def.traits;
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

      this.planGap(r, route, idx);

      drv.speedLimit = Infinity;
      drv.attacking = false;
      drv.defending = false;
      let shift = 0;
      if (ahead) {
        const closing = st.speedMs - ahead.speed;
        const latGap = ahead.lat - myLat;
        const inTheWay = Math.abs(latGap) < 4.8;
        drv.attacking = ahead.racer === null || t.aggression > 0.5;
        if (inTheWay && gapAhead < 22 + t.aggression * 10 && closing > -3) {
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
            // No room: sit behind instead of ramming.
            drv.speedLimit = Math.max(10, ahead.speed - (gapAhead < 9 ? 3 : 0));
          }
        }
        if (gapAhead < 8 && closing > 5 && inTheWay) drv.speedLimit = Math.min(drv.speedLimit, ahead.speed);
      }
      if (!ahead && behind && t.defending > 0.45 && r.defendHold <= 0) {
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
          const follow = Math.max(10, b.speed - (gap < 9 ? 4 : 1));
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
      if (r.wreckTimer > 0 || r.finishedMs !== null) continue;
      const ahead = r.nav.progress > pp;
      if (ahead !== r.aheadOfPlayer && Math.abs(r.nav.progress - pp) < 40) {
        this.bark(r, ahead ? 'pass' : 'passed');
      }
      r.aheadOfPlayer = ahead;
    }
  }

  private bark(r: AiRacer, kind: AiRaceEventKind, force = false): void {
    const now = this.raceClockMs;
    if (!force && (now - this.lastBarkMs < 4500 || now - r.lastBarkAt < 14000)) return;
    const pool = r.def.lines[kind];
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
