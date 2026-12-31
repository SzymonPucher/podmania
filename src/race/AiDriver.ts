import { getHullPerformanceScale, POD_CONFIG } from '../pod/PodConfig';
import type { InputSnapshot, MapBiome, PodModificationId, PodTelemetry } from '../types';
import type { AiCourse, CourseNav, LinePoint } from './AiCourse';
import {
  brakingSpeed,
  FAST_SPEED,
  GAP_RUNWAY_MARGIN_M,
  GAP_SPEED_MARGIN,
  LINE_HEATPROOF,
  LINE_STANDARD,
  runwayLength,
  type AiLineProfile,
} from './AiRoute';
import { applyTraitDeltas, type RivalModifiers } from './RivalModifiers';
import { AI_BASE_TUNING, type RivalTraits } from './RivalRoster';

/** Players can only reverse an engine to -30%; AI drivers get the same range. */
const REVERSE_MIN = -0.3;
const MAX_DIFF = 1.3;
const SF_K = 80 / (1 - POD_CONFIG.highSpeedTurnScale);
/** Lateral grip multiplier of the crosswind_zone surface (see surfaceTable). */
const CROSSWIND_GRIP = 0.65;
/** How hard the nose is turned toward the crosswind crab angle (1/s per rad). */
const CRAB_GAIN = 3;
/** Steering look-ahead: base metres plus metres per m/s, capped (scaled by the rival's trait). */
const LOOK_BASE = 10;
const LOOK_PER_MS = 0.55;
const LOOK_MAX = 80;
/** Yaw-rate error feedback in the steering mix. */
const YAW_RATE_GAIN = 0.35;
/** Air control: heading correction per metre of predicted landing miss, and yaw gain. */
const AIR_LATERAL_GAIN = 0.015;
const AIR_YAW_GAIN = 3.2;
/** Engine heat to arrive at a gap's approach with: nitro take-off run / full-power run. */
const PREP_HEAT_BOOST = 34;
const PREP_HEAT_FULL = 56;
/** Fastest planned cool-down (%/s): about 70% power, so the pod keeps most of its speed. */
const PREP_MAX_COOL = -6;
/** Coolant (s) kept back for hot stretches when it is spent on the overdrive. */
const OVERDRIVE_RESERVE_SEC = 2;
/** Below this hull (%), nitro is never lit: the burn would wreck the pod. */
export const NITRO_HULL_MIN = 12;
/** Flights longer than this count as big jumps, where even a botched landing gets some flare (s). */
const BIG_JUMP_SEC = 0.9;
/** Engine heat to leave a hot stretch with (%): some margin under the overheat cut-out. */
const HOT_EXIT_HEAT = 86;
/** Coolest entry worth planning for: long hot stretches are survived by throttling inside. */
const HOT_ENTRY_MIN = 38;
/** Line points after a landing checked against the speed a full vector boost would bring (m). */
const BOOST_CHECK_M = [30, 90, 160, 240];

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function wrapAngle(a: number): number {
  if (!Number.isFinite(a)) return 0;
  return a - Math.round(a / (Math.PI * 2)) * (Math.PI * 2);
}

/** Flying Engines: speed (m/s) over the line's at the landing point that makes a rival cut its lift. */
const GLIDE_OVERSPEED = 30;

/** Splits a base throttle and a steering differential (right - left) into the two engines. */
function mixEngines(base: number, diff: number, out: { left: number; right: number }): void {
  let left = base - diff * 0.5;
  let right = base + diff * 0.5;
  const hi = Math.max(left, right);
  if (hi > 1) {
    left -= hi - 1;
    right -= hi - 1;
  }
  const lo = Math.min(left, right);
  if (lo < REVERSE_MIN) {
    left += REVERSE_MIN - lo;
    right += REVERSE_MIN - lo;
  }
  out.left = clamp(left, REVERSE_MIN, 1);
  out.right = clamp(right, REVERSE_MIN, 1);
}

function newLinePoint(): LinePoint {
  return { route: null!, idx: 0, x: 0, z: 0, rx: 1, rz: 0, offset: 0, speed: 0, heading: 0 };
}

/** Small deterministic PRNG so harness runs are reproducible. */
export class Rng {
  private s: number;
  constructor(seed: number) {
    this.s = seed >>> 0 || 1;
  }
  public next(): number {
    let x = this.s;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.s = x >>> 0;
    return this.s / 4294967296;
  }
}

/** Speed scale of a pod's mod (its weight penalty). */
export function podSpeedScale(mod: PodModificationId): number {
  return mod === 'nitro'
    ? POD_CONFIG.nitroWeightScale
    : mod === 'cooled'
      ? POD_CONFIG.cooledWeightScale
      : mod === 'flying'
        ? POD_CONFIG.flyingSpeedScale
        : 1;
}

/** Straight-line top speed (m/s) of a healthy pod with this mod at full forward thrust (no nitro). */
export function podTopSpeed(mod: PodModificationId): number {
  const scale = podSpeedScale(mod);
  const a = POD_CONFIG.maxForwardAccel * scale;
  const l = POD_CONFIG.linearDrag;
  const q = POD_CONFIG.quadDrag / scale;
  return (-l + Math.sqrt(l * l + 4 * q * a)) / (2 * q);
}

/** Inverse of PodPhysics's engine heat curve: highest power whose heat change is at most `rate` (%/s). */
function powerForHeatRate(rate: number): number {
  if (rate >= POD_CONFIG.overheatRate100) return 1;
  if (rate >= -POD_CONFIG.coolRate70) {
    return 0.7 + 0.3 * ((rate + POD_CONFIG.coolRate70) / (POD_CONFIG.overheatRate100 + POD_CONFIG.coolRate70));
  }
  if (rate >= -POD_CONFIG.coolRate30) {
    return 0.3 + 0.4 * ((rate + POD_CONFIG.coolRate30) / (POD_CONFIG.coolRate30 - POD_CONFIG.coolRate70));
  }
  if (rate >= -POD_CONFIG.coolRateIdle) {
    return 0.3 * ((rate + POD_CONFIG.coolRateIdle) / (POD_CONFIG.coolRateIdle - POD_CONFIG.coolRate30));
  }
  return 0;
}

export interface DriverStats {
  nitroSec: number;
  coolantSec: number;
  vectorBoosts: number;
  hardLandings: number;
  overheats: number;
  mistakes: number;
}

/** Things the driver wants the race manager / HUD to know about this tick. */
export const DRIVER_EVENT_NONE = 0;
export const DRIVER_EVENT_NITRO = 1;
export const DRIVER_EVENT_COOLANT = 2;
export const DRIVER_EVENT_SIGNATURE_PLAY = 3;
export const DRIVER_EVENT_OVERHEAT = 4;
export const DRIVER_EVENT_TANK_LOW = 5;

/**
 * Turns the course's racing lines into engine inputs for one rival pod, with the same input
 * range and rules as a player: differential thrust steering, reverse capped at -30%, heat,
 * hull, nitro / coolant tanks and the airborne rules (engines-off coast and flare landings).
 *
 * Each pod mod is driven to its strengths:
 * - Nitro: bursts on long straights, to pass or defend, and dumps the tank on the last lap.
 * - Cooled: follows the heat-proof racing line (hot fast lanes) and holds 100% on coolant.
 * - Flying: keeps thrusting and steering through the air (no damage), lands engines-on.
 * - Stock: cuts the engines in the air and flares every landing for a full vector boost.
 */
export class AiDriver {
  public readonly input: InputSnapshot = {
    targetLeft: 0,
    targetRight: 0,
    leftActiveCode: null,
    rightActiveCode: null,
    spaceHeld: false,
    gamepadConnected: false,
  };

  public readonly profile: AiLineProfile;
  public readonly stats: DriverStats = {
    nitroSec: 0,
    coolantSec: 0,
    vectorBoosts: 0,
    hardLandings: 0,
    overheats: 0,
    mistakes: 0,
  };

  // ---- Set by the race manager every tick ----
  /** Lateral offset from the racing line for passing / defending (m). */
  public desiredShift = 0;
  /** Extra offset from the racing line (m), for headless runs that try other lanes (GoldGhostSim). */
  public lineBias = 0;
  /** Extra multiplier on the line's speed, the same way. */
  public speedBias = 1;
  /** Speed (m/s) never aimed above, not even on the run-up to a jump. */
  public speedCap = Infinity;
  /** Pace manager multiplier (catch-up), 1 = neutral. */
  public paceScale = 1;
  /** Do not drive faster than this (following a pod that cannot be passed). */
  public speedLimit = Infinity;
  /** Heat soaking in from the exhaust of a pod just ahead (%/s). */
  public washHeat = 0;
  /** Straight-line speed this rival cruises at (m/s); Infinity at full Hard pace. */
  private readonly cruiseSpeed: number;
  public readonly traits: RivalTraits;
  public readonly paceMul: number;
  public readonly throttleCap: number;
  public readonly mistakeMul: number;
  private readonly crosswindKeep: number;
  private readonly coolantEffMul: number;
  private readonly allowOverheatPush: boolean;
  private tankLowNotified = false;
  /**
   * Next void gap on the planned route: its take-off speed (0 = none in planning range) and
   * the distance to its approach. -1 for gapOverride means "use the line's own gap data";
   * otherwise it replaces the line's gapNeed (a planned branch skips the main route's gap).
   */
  public prepNeed = 0;
  public prepDist = Infinity;
  public gapOverride = -1;
  public gapOverrideDist = Infinity;
  /** Turn into a planned branch ahead: its speed (Infinity = none) and the distance to the split. */
  public turnInSpeed = Infinity;
  public turnInDist = 0;
  /** Next hot stretch on the planned route: the heat it pours in (%) and the distance to it. */
  public hotLoad = 0;
  public hotDist = Infinity;
  /** Attacking a pod just ahead / defending against one just behind. */
  public attacking = false;
  public defending = false;
  public lastLap = false;
  /** Laps still to run after the current one. */
  public lapsAfterThis = 0;
  /** Seconds left before the driver reacts to the start signal. */
  public startDelay = 0;

  /** One-shot event for barks / HUD (DRIVER_EVENT_*). */
  public event = DRIVER_EVENT_NONE;

  private shift = 0;
  private nitroTimer = 0;
  private nitroCooldown = 0;
  private coolantOn = false;
  private coolingDip = false;
  private lateBrakeTimer = 0;
  private wobbleTimer = 0;
  private wobblePhase = 0;
  private mistakeCooldown = 3;
  private airPlanMiss = false;
  private wasGrounded = true;
  private wasOverheated = false;
  private readonly heatMul: number;
  private readonly coolMul: number;
  private readonly tgt: LinePoint = newLinePoint();
  private readonly spd: LinePoint = newLinePoint();
  private readonly air: LinePoint = newLinePoint();
  private readonly aft: LinePoint = newLinePoint();
  private readonly mix = { left: 0, right: 0 };
  private readonly modScale: number;
  /** Flying Engines: cut thrust to shed lift for the rest of this look-ahead tick. */
  private cutLift = false;
  private landT = 1;
  private landCalcTimer = 0;
  private justTookOff = true;
  private longFlight = false;

  constructor(
    baseTraits: RivalTraits,
    public readonly mod: PodModificationId,
    biome: MapBiome,
    private readonly rng: Rng,
    modifiers?: RivalModifiers
  ) {
    this.traits = applyTraitDeltas(baseTraits, modifiers?.traitDeltas);
    this.paceMul = AI_BASE_TUNING.paceMul * (modifiers?.paceMul ?? 1);
    this.throttleCap = Math.min(AI_BASE_TUNING.throttleCap, modifiers?.throttleCap ?? 1);
    this.mistakeMul = AI_BASE_TUNING.mistakeMul * (modifiers?.mistakeMul ?? 1);
    this.crosswindKeep = 1 - clamp(modifiers?.crosswindImpairment ?? 0, 0, 0.95);
    this.coolantEffMul = modifiers?.condition?.coolantEffMult ?? 1;
    this.allowOverheatPush = Boolean(
      modifiers?.traitDeltas?.heatCeiling && modifiers.traitDeltas.heatCeiling > 0
    );
    const weightScale = modifiers?.condition?.weightScale ?? 1;
    this.profile = mod === 'cooled' ? LINE_HEATPROOF : LINE_STANDARD;
    this.modScale = podSpeedScale(mod) * weightScale;
    // Below full Hard pace the whole lap slows, straights included (corners alone barely matter)
    this.cruiseSpeed = this.paceMul < 0.999 ? podTopSpeed(mod) * weightScale * this.paceMul : Infinity;
    const glacier = biome === 'glacier';
    this.heatMul =
      (glacier ? POD_CONFIG.glacierHeatRateMult : 1) *
      (mod === 'cooled' ? POD_CONFIG.cooledPassiveHeatRateMult : 1) *
      (modifiers?.condition?.heatRateMult ?? 1);
    this.coolMul =
      (glacier ? POD_CONFIG.glacierCoolRateMult : 1) *
      (mod === 'cooled' ? POD_CONFIG.cooledPassiveCoolRateMult : 1) *
      (modifiers?.condition?.coolRateMult ?? 1);
  }

  public reset(): void {
    this.desiredShift = 0;
    this.shift = 0;
    this.paceScale = 1;
    this.speedLimit = Infinity;
    this.washHeat = 0;
    this.prepNeed = 0;
    this.prepDist = Infinity;
    this.gapOverride = -1;
    this.gapOverrideDist = Infinity;
    this.turnInSpeed = Infinity;
    this.hotLoad = 0;
    this.hotDist = Infinity;
    this.attacking = false;
    this.defending = false;
    this.startDelay = 0;
    this.nitroTimer = 0;
    this.nitroCooldown = 0;
    this.coolantOn = false;
    this.coolingDip = false;
    this.lateBrakeTimer = 0;
    this.wobbleTimer = 0;
    this.mistakeCooldown = 3;
    this.airPlanMiss = false;
    this.wasGrounded = true;
    this.wasOverheated = false;
    this.tankLowNotified = false;
    this.event = DRIVER_EVENT_NONE;
    this.landT = 1;
    this.landCalcTimer = 0;
    this.justTookOff = true;
    this.longFlight = false;
    this.idle();
  }

  public resetStats(): void {
    this.stats.nitroSec = 0;
    this.stats.coolantSec = 0;
    this.stats.vectorBoosts = 0;
    this.stats.hardLandings = 0;
    this.stats.overheats = 0;
    this.stats.mistakes = 0;
  }

  public idle(): void {
    this.input.targetLeft = 0;
    this.input.targetRight = 0;
    this.input.spaceHeld = false;
  }

  public update(st: PodTelemetry, course: AiCourse, nav: CourseNav, dt: number): void {
    this.event = DRIVER_EVENT_NONE;
    if (this.startDelay > 0) {
      this.startDelay -= dt;
      this.idle();
      return;
    }
    const route = course.routeOf(nav);
    const line = route.lines[this.profile];
    const idx = nav.idx;
    const vx = st.vel.x;
    const vz = st.vel.z;
    const v = Math.hypot(vx, vz);
    const heat = Math.max(st.heatLeft, st.heatRight);
    const overheated = st.overheatedLeft || st.overheatedRight;
    if (overheated && !this.wasOverheated) {
      this.stats.overheats++;
      this.event = DRIVER_EVENT_OVERHEAT;
    }
    this.wasOverheated = overheated;

    // ---------------- Landing bookkeeping ----------------
    if (st.lastLandingEvent === 'vector_boost') {
      this.stats.vectorBoosts++;
      if (this.mod === 'none') this.event = DRIVER_EVENT_SIGNATURE_PLAY;
    } else if (st.lastLandingEvent === 'hard_impact') {
      this.stats.hardLandings++;
    }
    if (st.isGrounded && !this.wasGrounded && this.mod === 'flying' && this.longFlight) {
      this.event = DRIVER_EVENT_SIGNATURE_PLAY;
    }
    if (!st.isGrounded && this.wasGrounded) {
      // Took off: decide now whether this landing will be flared cleanly.
      const miss = (1 - this.traits.landingSkill) * this.mistakeMul * 0.6;
      this.airPlanMiss = this.rng.next() < miss;
      if (this.airPlanMiss) this.stats.mistakes++;
    }
    this.wasGrounded = st.isGrounded;

    // ---------------- Mistakes (honest, occasional) ----------------
    this.mistakeCooldown -= dt;
    if (this.lateBrakeTimer > 0) this.lateBrakeTimer -= dt;
    if (this.wobbleTimer > 0) this.wobbleTimer -= dt;
    if (this.mistakeCooldown <= 0 && st.isGrounded && v > 40) {
      this.mistakeCooldown = 2.5;
      const p = (1 - this.traits.consistency) * this.mistakeMul * 0.22;
      const roll = this.rng.next();
      if (roll < p * 0.5) {
        this.lateBrakeTimer = 2.2;
        this.stats.mistakes++;
      } else if (roll < p) {
        this.wobbleTimer = 1.2;
        this.wobblePhase = this.rng.next() * 6.28;
        this.stats.mistakes++;
      }
    }

    // ---------------- Cooling dips (thermal streams, wet channels) ----------------
    let dip = NaN;
    if (this.mod !== 'cooled') {
      const coolLat = route.coolLane[idx];
      if (!Number.isNaN(coolLat)) {
        if (!this.coolingDip && heat > Math.min(84, this.traits.heatCeiling - 6)) this.coolingDip = true;
      }
      if (this.coolingDip) {
        if (heat < 40 || Number.isNaN(coolLat)) this.coolingDip = false;
        else dip = coolLat - line.offset[idx];
      }
    }

    // ---------------- Lateral shift (passing, defending, dipping) ----------------
    const want = !Number.isNaN(dip) ? dip : this.desiredShift;
    const shiftRate = (2.5 + this.traits.aggression * 3) * dt;
    this.shift += clamp(want - this.shift, -shiftRate, shiftRate);

    // ---------------- Steering: pure pursuit on the planned racing line ----------------
    const look = clamp((LOOK_BASE + LOOK_PER_MS * v) * this.traits.lookAhead, 9, LOOK_MAX);
    course.lineAhead(nav, look, this.profile, this.tgt);
    const tRoute = this.tgt.route;
    const sh = this.clampShift(tRoute, this.tgt.idx, this.tgt.offset, this.shift);
    const tx = this.tgt.x + this.tgt.rx * (sh + this.lineBias);
    const tz = this.tgt.z + this.tgt.rz * (sh + this.lineBias);
    const dx = tx - st.pos.x;
    const dz = tz - st.pos.z;
    const dist = Math.max(6, Math.hypot(dx, dz));
    const heading = v > 12 ? Math.atan2(-vx, -vz) : st.yaw;
    const alpha = wrapAngle(Math.atan2(-dx, -dz) - heading);
    // Avoid zero-torque equilibrium when spun near 180 deg: saturate steering past 90 deg.
    const sinA = Math.abs(alpha) > Math.PI * 0.5 ? (alpha >= 0 ? 1 : -1) : Math.sin(alpha);
    const cornerMult = this.mod === 'flying' ? POD_CONFIG.flyingGroundCorneringMult : 1;
    let omegaDes = (2 * Math.max(v, 8) * sinA) / dist;
    if (this.wobbleTimer > 0) {
      omegaDes += Math.sin(this.wobblePhase + this.wobbleTimer * 9) * 0.35;
    }
    // Crosswind: crab into the gale. Pure pursuit alone only finds the crab angle after the pod
    // has drifted metres downwind, which on an open ridge means falling off. Point the nose
    // upwind by the angle at which grip and thrust cancel the gust, read slightly ahead.
    if (st.isGrounded && v > 15) {
      let wi = idx;
      let walked = 0;
      const lookWind = v * 0.25;
      for (let s = 0; s < 12 && walked < lookWind; s++) {
        const next = route.wrap(wi + 1);
        if (next === wi) break;
        walked += Math.max(0.5, Math.abs(route.deltaDistance(wi, next)));
        wi = next;
      }
      const gust = route.windAccel[wi];
      if (gust !== 0) {
        const push = gust * (0.35 + 0.65 * clamp(v / 28, 0, 1));
        const grip = POD_CONFIG.dirtLateralGrip * CROSSWIND_GRIP * cornerMult;
        const crab = clamp(push / (POD_CONFIG.maxForwardAccel * 0.8 + grip * v), -0.45, 0.45) * this.crosswindKeep;
        const slip = wrapAngle(st.yaw - heading);
        omegaDes += (crab - slip) * CRAB_GAIN * this.crosswindKeep;
        if (this.crosswindKeep < 0.99) {
          omegaDes += Math.sin(this.wobblePhase + st.pos.x * 0.04 + st.pos.z * 0.04) * (1 - this.crosswindKeep) * 0.28;
        }
      }
    }
    omegaDes = clamp(omegaDes, -2.4, 2.4);

    const sf = 1 / (1 + v / SF_K);
    const airAuth = POD_CONFIG.airborneTurnScale * (this.mod === 'flying' ? POD_CONFIG.flyingAirborneTurnMult : 1);
    const auth = st.isGrounded ? cornerMult : airAuth;
    const damp = st.isGrounded ? POD_CONFIG.yawDampingGrounded : POD_CONFIG.yawDampingAirborne;
    const k = POD_CONFIG.baseTurnAccel * sf * auth;
    let diff = (omegaDes * damp) / k + (omegaDes - st.omegaYaw) * YAW_RATE_GAIN;
    // Crosswind turns the pod (weathervane): cancel it (impaired when trim vanes are sabotaged).
    const wind = route.windAccel[idx];
    if (wind !== 0) {
      const ramp = 0.35 + 0.65 * clamp(v / 28, 0, 1);
      diff += (((wind / 72) * 1.25 * ramp) / k) * this.crosswindKeep;
    }
    diff = clamp(diff, -MAX_DIFF, MAX_DIFF);

    // ---------------- Throttle: track the speed profile ----------------
    const speedLook = 3 + v * 0.16;
    course.lineAhead(nav, speedLook, this.profile, this.spd);
    let lineSpeed = this.spd.speed;
    if (this.turnInSpeed < Infinity) {
      lineSpeed = Math.min(lineSpeed, brakingSpeed(this.turnInSpeed, Math.max(0, this.turnInDist - speedLook)));
    }
    let vt = lineSpeed * this.traits.pace * this.paceMul * this.paceScale * this.speedBias;
    if (this.lateBrakeTimer > 0) vt *= 1.07;
    const cruise = this.cruiseSpeed * this.paceScale;
    const cruising = vt > cruise;
    if (cruising) vt = cruise;
    vt = Math.min(vt, this.speedLimit);
    // Committed to a void gap once the runway left to the lip is just long enough for the take-off
    // speed, unless the line still asks to brake for a corner or slit before it.
    const perfMult = Math.max(0.4, this.modScale * getHullPerformanceScale(st.hullIntegrity));
    const rawGapNeed = this.gapOverride >= 0 ? this.gapOverride : line.gapNeed[idx];
    const gapDist = this.gapOverride >= 0 ? this.gapOverrideDist : line.gapDist[idx];
    const targetGapSpeed = rawGapNeed + GAP_SPEED_MARGIN;
    let gapNeed = 0;
    if (rawGapNeed > 0 && (gapDist <= 0 || lineSpeed > v - 3)) {
      const power = this.mod === 'nitro' && st.modTankSec > 0.5 ? POD_CONFIG.nitroPowerMult : 1;
      if (gapDist <= runwayLength(v, targetGapSpeed, perfMult, power) + GAP_RUNWAY_MARGIN_M) gapNeed = rawGapNeed;
    }
    if (gapNeed > 0) vt = Math.max(vt, targetGapSpeed);
    vt = Math.min(vt, this.speedCap);
    // Gap ahead: arrive cool enough to afford a full-power (or nitro) take-off run.
    let prepRate = Infinity;
    let prepBoost = false;
    if (this.prepNeed > 0 && gapNeed <= 0) {
      const stockReach = podTopSpeed(this.mod) * getHullPerformanceScale(st.hullIntegrity) - 3;
      prepBoost = this.mod === 'nitro' && this.prepNeed > stockReach - 2;
      const target = prepBoost ? PREP_HEAT_BOOST : this.prepNeed > stockReach - 16 ? PREP_HEAT_FULL : 101;
      if (heat > target - 3) {
        const time = this.prepDist / Math.max(v, 40);
        prepRate = clamp((target - heat) / Math.max(0.6, time), PREP_MAX_COOL, 10);
      }
    }
    // Hot surface ahead: arrive with room to soak it up (inside it the heat governor throttles
    // back as usual). Coolant pods with a full enough tank handle it with coolant instead.
    if (this.hotLoad > 0 && this.hotDist > 0 && !(this.mod === 'cooled' && st.modTankSec > 1.5)) {
      const target = clamp(HOT_EXIT_HEAT - this.hotLoad * this.heatMul * 0.5, HOT_ENTRY_MIN, 90);
      if (heat > target - 3) {
        const time = this.hotDist / Math.max(v, 40);
        prepRate = Math.min(prepRate, clamp((target - heat) / Math.max(0.6, time), PREP_MAX_COOL, 10));
      }
    }
    // Not on a windy ridge: holding the pod against the gale takes full power from both engines.
    if (wind !== 0) prepRate = Infinity;
    const err = vt - v;
    const drag =
      (POD_CONFIG.linearDrag * v + (POD_CONFIG.quadDrag / perfMult) * v * v) /
      (POD_CONFIG.maxForwardAccel * perfMult);
    let base = clamp(drag, 0, 1) + err * 0.1;
    if (err < -7) base = REVERSE_MIN;
    // Above cruise speed only (after a boost or downhill): coast down instead of braking
    if (cruising && err < 0 && vt >= cruise - 0.01) base = Math.max(base, 0);
    if (Math.abs(alpha) > 1.2) base = Math.min(base, Math.abs(alpha) > 1.6 && v > 12 ? REVERSE_MIN : 0);
    else if (Math.abs(alpha) > 0.6 && v > 30) base = Math.min(base, 0.25);
    // A committed gap jump gets full power even when throttle-limited
    base = clamp(base, REVERSE_MIN, gapNeed > 0 ? 1 : this.throttleCap);

    // ---------------- Pod mod tactics ----------------
    let space = false;
    const lat = route.lateralOf(idx, st.pos.x, st.pos.z);
    const surfHeat = route.heatAt(idx, lat) + this.washHeat;
    let coolant = 0;
    if (this.mod === 'nitro') {
      const straight = line.straightAhead[idx];
      space = this.nitroTactics(
        st,
        this.turnInSpeed < FAST_SPEED ? Math.min(straight, this.turnInDist) : straight,
        v,
        vt,
        heat,
        dt,
        gapNeed,
        prepBoost
      );
      if (space) base = 1;
    } else if (this.mod === 'cooled') {
      const wasCoolant = this.coolantOn;
      const hot = heat > 74 && (base > 0.75 || surfHeat > 0);
      const veryHot = heat > 62 && surfHeat > 8;
      // Cooling down for a gap's take-off run: coolant instead of lifting.
      const prepping = prepRate < 0 && heat > PREP_HEAT_FULL - 4;
      // Flat out with coolant to spare: spend it on the overdrive.
      const overdrive = base > (this.coolantOn ? 0.75 : 0.9) && st.modTankSec > OVERDRIVE_RESERVE_SEC;
      this.coolantOn =
        st.isGrounded &&
        st.modTankSec > 0.05 &&
        (hot || veryHot || prepping || overdrive || (this.coolantOn && heat > 55));
      if (this.coolantOn) {
        space = true;
        coolant = POD_CONFIG.coolantCoolRate * this.coolantEffMul;
        this.stats.coolantSec += dt;
        if (!wasCoolant && this.event === DRIVER_EVENT_NONE) this.event = DRIVER_EVENT_COOLANT;
      }
    }
    if (
      !this.tankLowNotified &&
      st.modTankMaxSec > 0 &&
      st.modTankSec < st.modTankMaxSec - 0.1 &&
      st.modTankSec <= Math.max(1.2, st.modTankMaxSec * 0.35)
    ) {
      this.tankLowNotified = true;
      if (this.event === DRIVER_EVENT_NONE) this.event = DRIVER_EVENT_TANK_LOW;
    }

    // ---------------- Heat governor ----------------
    let capL = 1;
    let capR = 1;
    if (!space || this.mod !== 'nitro') {
      capL = this.heatCap(st.heatLeft, surfHeat, coolant, prepRate);
      capR = this.heatCap(st.heatRight, surfHeat, coolant, prepRate);
      const cap = Math.min(capL, capR);
      if (base > cap) base = cap;
    }

    // ---------------- Mix into the two engines ----------------
    const steerDiff = space && this.mod === 'nitro' ? diff / POD_CONFIG.nitroPowerMult : diff;
    mixEngines(base, steerDiff, this.mix);
    let left = this.mix.left;
    let right = this.mix.right;
    if (space && this.mod === 'nitro') {
      // Nitro needs both engines pushing forward; keep a little differential for steering.
      left = clamp(left, 0.35, 1);
      right = clamp(right, 0.35, 1);
    } else {
      // Enforce per-engine heat caps after differential mixing so cornering never overheats one side.
      if (left > capL) left = capL;
      if (right > capR) right = capR;
    }

    // ---------------- Airborne ----------------
    if (!st.isGrounded) {
      space = false;
      this.landCalcTimer -= dt;
      if (this.landCalcTimer <= 0 || this.justTookOff) {
        this.landCalcTimer = 0.05;
        const uplift =
          this.mod === 'flying'
            ? POD_CONFIG.flyingUpliftAccel * (Math.max(0, st.pLeft) + Math.max(0, st.pRight)) * 0.5
            : 0;
        this.landT = this.estimateLanding(st, course, uplift);
        this.cutLift = this.mod === 'flying' && line.gapNeed[idx] <= 0 && this.glideOvershoots(st, course, nav, v);
      } else {
        this.landT = Math.max(0, this.landT - dt);
      }
      const tti = st.timeToImpact;
      const tl = Number.isFinite(tti) && tti < 1 ? Math.min(tti, this.landT) : this.landT;
      if (this.justTookOff) this.longFlight = tl > 0.7;
      this.justTookOff = false;

      // Heading to land with: along the line at the predicted landing point, nudged back toward
      // the line; earlier in the flight point at the landing target so the arc bends toward it
      // (in the air the pod's velocity slowly follows its heading).
      course.lineAhead(nav, Math.max(8, v * tl) + 8, this.profile, this.air);
      const ar = this.air.route;
      const px = st.pos.x + vx * tl;
      const pz = st.pos.z + vz * tl;
      const latErr = ar.lateralOf(this.air.idx, px, pz) - this.air.offset;
      const hLand = this.air.heading + clamp(latErr * AIR_LATERAL_GAIN, -0.3, 0.3);
      const chord = Math.atan2(-(this.air.x - st.pos.x), -(this.air.z - st.pos.z));
      const wChord = clamp((tl - 0.5) / 0.8, 0, 1);
      const hDes = hLand + wrapAngle(chord - hLand) * wChord;
      const yawErr = wrapAngle(hDes - st.yaw);
      const kA = POD_CONFIG.baseTurnAccel * sf * airAuth;
      const wDes = clamp(yawErr * AIR_YAW_GAIN, -1.6, 1.6);
      const dAir = clamp((wDes * POD_CONFIG.yawDampingAirborne) / kA + (wDes - st.omegaYaw) * 0.3, -MAX_DIFF, MAX_DIFF);

      if (this.mod === 'flying') {
        // Flying engines: thrust and steer freely through the air, land engines-on (damped).
        // Lift that would carry the pod past a corner is dumped by cutting the engines.
        mixEngines(this.cutLift ? 0 : Math.max(base, 0.2), dAir, this.mix);
        left = this.mix.left;
        right = this.mix.right;
        if (tl < 0.35) {
          left = Math.max(left, 0.4);
          right = Math.max(right, 0.4);
        }
      } else {
        // Flare inside the physics' own ignition window (its time-to-impact estimate).
        // When `airPlanMiss` rolled true on take-off, the rival skips the flare on a hop and gets
        // only a soft one out of a big jump: it loses the boost, not half the pod.
        const flareAt = POD_CONFIG.thrustFlareWindowSec * 0.93;
        const skipFlare = this.airPlanMiss && st.airTime < BIG_JUMP_SEC;
        const inGrace = st.airTime < POD_CONFIG.takeoffThrustGraceSec;
        left = 0;
        right = 0;
        if (!skipFlare && st.coastReady && Number.isFinite(tti) && tti <= flareAt) {
          // Fire both engines right before touchdown: vector boost landing. Where the line has
          // to be slower within the boost's reach (a corner, a cave roof), only feather them: a
          // soft flare still lands cleanly but adds less than half the boost.
          const flare = !this.airPlanMiss && this.boostFits(st, course, nav, v, tl) ? 1 : 0.05;
          left = flare;
          right = flare;
        } else if (
          (Math.abs(yawErr) > 0.03 || Math.abs(st.omegaYaw) > 0.2) &&
          ((inGrace && this.longFlight) || tl > 0.42)
        ) {
          if (st.clearance > POD_CONFIG.highAirDamageClearance - 0.6 && !inGrace) {
            // Reverse-only differential turns the pod without forward thrust (no hull damage).
            const kk = clamp(dAir / 0.6, -1, 1);
            if (kk > 0) left = REVERSE_MIN * kk;
            else right = REVERSE_MIN * -kk;
          } else {
            left = clamp(-dAir * 0.5, REVERSE_MIN, 1);
            right = clamp(dAir * 0.5, REVERSE_MIN, 1);
          }
        }
      }
    } else {
      this.justTookOff = true;
    }

    this.input.targetLeft = left;
    this.input.targetRight = right;
    this.input.spaceHeld = space;
  }

  /** Lateral shift kept inside the corridor and out of blocked lanes at a line point. */
  private clampShift(route: AiCourse['main'], i: number, base: number, shift: number): number {
    if (shift === 0) return 0;
    const hw = route.halfWidth[i];
    const lim = Math.max(0, hw - 3.2);
    let lat = clamp(base + shift, -lim, lim);
    if (!route.isLaneFree(i, lat)) {
      lat = clamp(base + shift * 0.5, -lim, lim);
      if (!route.isLaneFree(i, lat)) lat = base;
    }
    return lat - base;
  }

  /** Whether gliding on at full lift would land too fast for the line there, or off the track. */
  private glideOvershoots(st: PodTelemetry, course: AiCourse, nav: CourseNav, v: number): boolean {
    const t = this.estimateLanding(st, course, POD_CONFIG.flyingUpliftAccel);
    course.lineAhead(nav, Math.max(8, v * t), this.profile, this.aft);
    if (v > this.aft.speed + GLIDE_OVERSPEED) return true;
    const r = this.aft.route;
    const i = this.aft.idx;
    return Math.abs(r.lateralOf(i, st.pos.x + st.vel.x * t, st.pos.z + st.vel.z * t)) > r.halfWidth[i] - 3;
  }

  /** Seconds until the pod comes down on the floor below its flight path, given its lift (m/s²). */
  private estimateLanding(st: PodTelemetry, course: AiCourse, uplift: number): number {
    const g = POD_CONFIG.gravity - uplift;
    const touch = POD_CONFIG.hoverHeight * 1.22;
    const track = course.track;
    const dtStep = 0.05;
    let px = st.pos.x;
    let py = st.pos.y;
    let pz = st.pos.z;
    let vx = st.vel.x;
    let vy = st.vel.y;
    let vz = st.vel.z;
    const linAir = POD_CONFIG.linearDrag * POD_CONFIG.airborneLinearDragMult;
    const quadAir = POD_CONFIG.quadDrag * POD_CONFIG.airborneQuadDragMult;
    for (let t = dtStep; t <= 3; t += dtStep) {
      const spd = Math.hypot(vx, vz);
      const damp = Math.max(0, 1 - (linAir + quadAir * spd) * dtStep);
      vx *= damp;
      vz *= damp;
      vy -= g * dtStep;
      px += vx * dtStep;
      py += vy * dtStep;
      pz += vz * dtStep;
      const gy = track.sampleGroundY(px, py, pz);
      if (gy !== null && py - gy <= touch) return t;
    }
    return 3;
  }

  /**
   * Whether a full vector boost on this landing stays within the line's speed over the next
   * stretch (the boost adds up to 43 m/s at once, then pushes on for about 2.5 s).
   */
  private boostFits(st: PodTelemetry, course: AiCourse, nav: CourseNav, v: number, tl: number): boolean {
    const scale = this.mod === 'nitro' ? POD_CONFIG.nitroVectorBoostScale : this.mod === 'cooled' ? POD_CONFIG.cooledVectorBoostScale : 1;
    const jump = clamp((st.airTime + tl - POD_CONFIG.minAirTimeForLandingCheck) / 1.8, 0.25, 1);
    const boosted = Math.max(v, 36) + (POD_CONFIG.vectorBoostBaseAddMs + jump * POD_CONFIG.vectorBoostBigJumpAddMs) * scale;
    const land = Math.max(8, v * tl);
    for (const ahead of BOOST_CHECK_M) {
      course.lineAhead(nav, land + ahead, this.profile, this.aft);
      if (this.aft.speed < boosted - 4) return false;
    }
    return true;
  }

  /** Highest throttle that keeps engine heat under the driver's ceiling. */
  private heatCap(heat: number, surfHeat: number, coolant: number, prepRate: number): number {
    const ceiling = Math.min(this.allowOverheatPush ? 100 : 96, this.traits.heatCeiling);
    // Desired heat change: approach the ceiling, never above +10%/s
    let desired = heat < ceiling - 14 && surfHeat <= 0 ? Infinity : clamp((ceiling - heat) * 1.3, -25, 10);
    if (prepRate < desired) desired = prepRate;
    if (desired === Infinity) return 1;
    const surf = surfHeat * this.heatMul;
    const need = desired - surf;
    const raw = need >= 0 ? need / this.heatMul : need / this.coolMul;
    return powerForHeatRate(raw + coolant);
  }

  /** Decides nitro bursts; returns true while the nitro should be held. */
  private nitroTactics(
    st: PodTelemetry,
    straight: number,
    v: number,
    vt: number,
    heat: number,
    dt: number,
    gapNeed: number,
    prepBoost: boolean
  ): boolean {
    if (this.nitroCooldown > 0) this.nitroCooldown -= dt;
    const tank = st.modTankSec;
    const hull = st.hullIntegrity;
    const eager = this.traits.nitroEagerness;
    // Hull budget: keep enough hull for the laps still to come.
    const hullFloor = this.lastLap ? 28 : 40 + 12 * this.lapsAfterThis;
    const heatStop = Math.min(this.allowOverheatPush ? 99 : 94, this.traits.heatCeiling - (this.allowOverheatPush ? 1 : 3));
    // A void gap ahead that needs more speed than we carry: boost for it whatever the budget,
    // unless the hull is too far gone to survive the burn (nitro wears the hull).
    const gapBoost = gapNeed > 0 && v < gapNeed + 4 && heat < heatStop + 4 && hull > NITRO_HULL_MIN;
    if (this.nitroTimer > 0) {
      this.nitroTimer -= dt;
      const stop =
        this.nitroTimer <= 0 ||
        tank <= 0.02 ||
        (!gapBoost &&
          (prepBoost || heat > heatStop || hull < hullFloor - 6 || straight < 70 + v * 0.6 || vt < v - 2)) ||
        !st.isGrounded;
      if (stop) {
        this.nitroTimer = 0;
        this.nitroCooldown = 1.2;
        return false;
      }
      this.stats.nitroSec += dt;
      return true;
    }
    if (gapBoost && tank > 0.2 && st.isGrounded) {
      this.nitroTimer = Math.min(tank, 1.5);
      this.event = DRIVER_EVENT_NITRO;
      this.stats.nitroSec += dt;
      return true;
    }
    // Saving heat and fuel for a gap's take-off run
    if (prepBoost) return false;
    if (this.nitroCooldown > 0 || tank < 0.4 || !st.isGrounded || hull < hullFloor) return false;
    const minStraight = (this.attacking || this.defending ? 150 : 300 - 110 * eager) + v * 0.8;
    if (straight < minStraight || vt < v + 6 || v < 35) return false;
    const heatRoom = heatStop - 2 - heat;
    const burst = Math.min(tank, heatRoom / (POD_CONFIG.nitroOverheatRate * this.heatMul), 1.6 + 2.4 * eager);
    if (burst < 0.8) return false;
    this.nitroTimer = burst;
    this.event = DRIVER_EVENT_NITRO;
    this.stats.nitroSec += dt;
    return true;
  }
}
