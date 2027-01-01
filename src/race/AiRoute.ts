import { POD_CONFIG } from '../pod/PodConfig';
import { getFixedSurface } from '../pod/surfaceTable';
import type { TrackBuilder } from '../world/TrackBuilder';
import {
  getCraterCrossingRadial,
  getCrosswindAccel,
  getOpenEdge,
  getWideOpenSurface,
  isGlideValleyFloor,
  isOnOpenSide,
  isVoidSlice,
  isWideOpenFeature,
  MAGMA_WALL_HEAT_RANGE_M,
} from '../world/track/featureShapes';
import {
  ASYM_FORK_DIVIDER_X,
  getIonConduitCenter,
  getLunarCraterSample,
  getThermalStreamCenter,
  ION_CONDUIT_HALF_WIDTH,
  THERMAL_STREAM_HALF_WIDTH,
} from '../world/track/surfaceLanes';
import type { SampledSlice } from '../world/track/trackTypes';

/**
 * Track analysis for AI drivers: one AiRoute per route of a track (the main loop and each fork
 * branch). It samples the floor across the width of every slice (obstacles, missing floor,
 * ledges, surface drag / grip / heat), finds the cheapest drivable corridor through that field,
 * fits a low-curvature racing line inside it and builds a target-speed profile.
 *
 * Two lines are fitted per route: `standard` treats heat as costly, `heatproof` (cooled pods)
 * barely minds it, so cooled rivals take hot, fast lanes that other pods avoid.
 */

/** Pod collision radius used by the walls and obstacles (m). */
const POD_R = POD_CONFIG.wallCollisionRadius;
/** Extra clearance kept from obstacles on top of the pod radius (m). */
const OBSTACLE_CLEARANCE = 1.1;
/** Clearance used where the full one would close a gap completely (slits, gates). */
const OBSTACLE_CLEARANCE_TIGHT = 0.25;
/** Distance the line keeps from canyon walls, measured to the pod centre (m). */
const WALL_MARGIN = POD_R + 1.6;
/** Distance the line keeps from an open (unwalled) floor edge (m). */
const OPEN_EDGE_MARGIN = 3.2;
/** Lateral sample spacing of the lane grid (m). */
const LANE_SPACING = 1.0;
const BLOCKED = 1e5;
/** Max lateral change of the corridor search per metre travelled. */
const MAX_SHIFT_PER_M = 0.3;
/** Corridor: lanes whose cost is within this much of the chosen lane belong to it. */
const CORRIDOR_TOL = 0.12;
/** Ground steps steeper than this per metre of lateral distance count as ledges (m). */
const LEDGE_STEP_M = 1.5;

/** Speed profile limits. */
const V_MAX = 210;
const V_MIN = 22;
/** Usable differential thrust for steady cornering (1 = one engine idle, the other full). */
const TURN_DIFF = 1.2;
/** Grip-limited lateral acceleration on a 1.0-grip surface (m/s^2). */
const GRIP_LAT_ACCEL = 60;
/** Fraction of the physical lift-off + reverse deceleration the braking pass assumes. */
const BRAKE_EFF = 0.7;
/** Speed kept up over void gaps and their approach so the pod clears them (m/s). */
const GAP_MIN_SPEED = 64;
/** Speed for threading a gap with no spare width; each free metre adds 6 m/s. */
const PRECISION_SPEED = 74;

export const ROUTE_FLAG_GAP = 1;
export const ROUTE_FLAG_OPEN_EDGE = 2;
export const ROUTE_FLAG_NARROW = 8;
/** Free width (m) below which two pods cannot pass through side by side. */
const SINGLE_FILE_WIDTH = 9.5;
const NARROW_AHEAD_CAP = 500;
/** Metres before a void gap's lip where drivers commit to its take-off speed. */
const GAP_APPROACH_M = 450;
/** A stretch counts as a straight (nitro windows) while the line allows at least this speed (m/s). */
export const FAST_SPEED = 96;
/** Take-off runs aim this much (m/s) above the gap's need and start this much (m) early. */
export const GAP_SPEED_MARGIN = 2;
export const GAP_RUNWAY_MARGIN_M = 55;
/** How far ahead drivers plan their engine heat for a void gap's take-off run (m). */
export const GAP_PREP_RANGE_M = 1300;
/** Line corridor half-width (m) kept around the middle of the track on a gap jump's run-up and landing. */
const GAP_CENTER_HALF = 2.5;
/** The centred window holds this far before the lip / after the far edge, then opens up (per m). */
const GAP_CENTER_BEFORE_M = 45;
const GAP_CENTER_AFTER_M = 45;
const GAP_CENTER_OPENING = 0.075;
/** Free width (m) under which a squeeze gets a straight run-up, and that run-up's length. */
const SLIT_WIDTH_M = 7;
const SLIT_RUNUP_M = 70;
/** Decks with a drop beside them narrower than this (free width, m) are driven down the middle. */
const DECK_WIDTH_M = 11;
/** Half-width (m) of the window kept through the middle of a squeeze or narrow deck. */
const SQUEEZE_CENTER_HALF = 1.2;
/** Surface heating (%/s) above which a stretch counts as hot for heat planning. */
const HOT_SURFACE_MIN = 3;
/** Under a roof lower than this (m), cap the speed: crests launch fast pods into the ceiling. */
const ROOF_CLEARANCE_M = 18;
const ROOF_SPEED = 112;
export const ROUTE_FLAG_WIND = 64;

export type AiLineProfile = 0 | 1;
export const LINE_STANDARD: AiLineProfile = 0;
export const LINE_HEATPROOF: AiLineProfile = 1;

/** Surface properties at one point of the floor. */
interface SurfaceSample {
  drag: number;
  quad: number;
  grip: number;
  /** Engine heating from the surface (%/s, both engines). */
  heat: number;
  /** Engine cooling from the surface (%/s). */
  cool: number;
  /** Hull damage (%/s). */
  damage: number;
}

function sampleSurface(s: SampledSlice, lat: number, along: number, out: SurfaceSample): void {
  out.drag = 1;
  out.quad = 1;
  out.grip = 1;
  out.heat = 0;
  out.cool = 0;
  out.damage = 0;
  const f = s.feature;
  const hw = s.canyonWidth * 0.5;
  const fixed = getFixedSurface(f, s);
  if (fixed) {
    out.drag = fixed.drag;
    out.quad = fixed.quadDrag;
    out.grip = fixed.grip;
    out.cool = fixed.coolPerSec;
    return;
  }
  switch (f) {
    case 'split_grip_curve': {
      const iceSide = s.featSign ?? 1;
      const t = Math.min(1, Math.max(0, 0.5 + (lat * iceSide) / 1.2));
      out.drag = 1.02 + (0.78 - 1.02) * t;
      out.quad = 0.98 + (0.82 - 0.98) * t;
      out.grip = 1.9 + (0.1 - 1.9) * t;
      return;
    }
    case 'thermal_stream': {
      const c = getThermalStreamCenter(s.distance, hw);
      if (Math.abs(lat - c) <= THERMAL_STREAM_HALF_WIDTH) {
        out.drag = 1.72;
        out.grip = 0.85;
        out.cool = 36;
      } else {
        out.drag = 0.68;
        out.quad = 0.72;
        out.grip = 1.1;
        out.heat = 20;
      }
      return;
    }
    case 'magma_wall_bend': {
      out.drag = 0.94;
      out.grip = 1.08;
      const side = s.featSign ?? 1;
      const distWall = hw - lat * side;
      const clear = Math.max(0, distWall - POD_R);
      if (clear < MAGMA_WALL_HEAT_RANGE_M) {
        const prox = Math.sqrt(Math.min(1, Math.max(0, 1 - clear / MAGMA_WALL_HEAT_RANGE_M)));
        // Peak single-engine heating on the wall side (matches PodPhysics's 55 * prox).
        out.heat = 55 * prox;
      }
      return;
    }
    case 'crater_crossing': {
      const rr = getCraterCrossingRadial(s, along, lat);
      if (rr < 1.05) {
        const inBowl = 1 - Math.min(1, Math.max(0, (rr - 0.85) / 0.2));
        out.drag = 1 + 0.85 * inBowl;
        out.grip = 1 - 0.25 * inBowl;
      } else {
        out.drag = 0.94;
        out.grip = 1.12;
      }
      return;
    }
    case 'ion_conduit': {
      const c = getIonConduitCenter(s.distance, hw);
      const d = Math.abs(lat - c);
      const e = Math.min(1, Math.max(0, (d - ION_CONDUIT_HALF_WIDTH) / 1.0));
      const on = 1 - e * e * (3 - 2 * e);
      out.drag = 1.45 + (0.6 - 1.45) * on;
      out.quad = 1.0 + (0.68 - 1.0) * on;
      out.grip = 0.7 + (1.65 - 0.7) * on;
      return;
    }
    case 'lunar_craters': {
      const c = getLunarCraterSample(
        s.distance + along,
        lat,
        hw,
        s.featSpanStart ?? s.distance,
        s.featSpanEnd ?? s.distance
      );
      out.drag = 0.84 + (1.65 - 0.84) * c.dustFactor;
      out.quad = 0.84 + (1.0 - 0.84) * c.dustFactor;
      out.grip = 1.15 + (0.7 - 1.15) * c.dustFactor;
      return;
    }
    case 'silt_trench': {
      const c = Math.sin(s.distance * 0.045) * s.canyonWidth * 0.21;
      if (Math.abs(lat - c) > 5.0) {
        out.drag = 1.82;
        out.grip = 0.68;
      } else {
        out.drag = 0.95;
        out.grip = 1.15;
      }
      return;
    }
    case 'vent_floor':
      out.drag = 0.8;
      out.quad = 0.84;
      out.grip = 1.08;
      out.heat = 24;
      return;
    case 'asymmetric_fork':
      if (lat < ASYM_FORK_DIVIDER_X) {
        out.drag = 0.86;
        out.grip = 1.25;
        out.cool = 26;
      } else {
        out.drag = 1.06;
      }
      return;
    case 'hazard_pit':
      if (Math.abs(lat) / Math.max(1, hw) < 0.4) {
        out.drag = 1.65;
        out.grip = 0.8;
        out.heat = 18;
        out.damage = 5.5;
      }
      return;
    case 'glide_valley':
      if (isGlideValleyFloor(s)) {
        out.drag = 3.0;
        out.grip = 0.85;
      }
      return;
    default:
      break;
  }
  if (isWideOpenFeature(f)) {
    const w = getWideOpenSurface(s, lat, along);
    out.drag = w.drag;
    out.quad = w.quadDrag ?? (w.drag < 1 ? 1 - 0.18 * Math.min(1, (1 - w.drag) / 0.08) : 1);
    out.grip = w.grip;
    out.cool = w.coolRate;
  }
}

/** Relative cost per metre of driving on a surface (0 = plain rock, negative = faster). */
function surfaceCost(m: SurfaceSample, heatWeight: number): number {
  return (
    0.9 * (m.drag - 1) +
    0.6 * (m.quad - 1) +
    Math.max(0, 0.75 - m.grip) * 1.3 +
    m.heat * heatWeight +
    m.damage * 0.6
  );
}

/** Fastest speed (m/s) through a curve of curvature `kap` (1/m) on a surface with this grip. */
export function cornerSpeed(kap: number, grip: number): number {
  // Yaw-rate limit: v * (1 + v / sfK) * kappa <= omega0
  const omega0 = (TURN_DIFF * POD_CONFIG.baseTurnAccel) / POD_CONFIG.yawDampingGrounded;
  const sfK = 80 / (1 - POD_CONFIG.highSpeedTurnScale);
  const vYaw = ((-1 + Math.sqrt(1 + (4 * omega0) / kap / sfK)) * sfK) / 2;
  const gripF = Math.pow(Math.min(1.7, Math.max(0.15, grip)), 0.75);
  return Math.min(vYaw, Math.sqrt((GRIP_LAT_ACCEL * gripF) / kap));
}

/** Highest speed (m/s) `ds` metres before a point that must be passed at `v`. */
export function brakingSpeed(v: number, ds: number): number {
  const brake =
    BRAKE_EFF * (POD_CONFIG.linearDrag * v + POD_CONFIG.quadDrag * v * v + 0.3 * POD_CONFIG.maxForwardAccel);
  return Math.sqrt(v * v + 2 * brake * ds);
}

/** Net forward acceleration (m/s^2) flat out at speed `v`; `perf` = speed scale, `power` = engine multiplier (nitro). */
function forwardAccel(v: number, perf: number, power: number): number {
  return (
    POD_CONFIG.maxForwardAccel * perf * power - POD_CONFIG.linearDrag * v - (POD_CONFIG.quadDrag / perf) * v * v
  );
}

/**
 * Take-off speed (m/s) that carries a pod coasting against air drag `x` metres out and `rise` metres
 * up, off a ramp of slope `slope` (PodPhysics launches with vy = vFwd * slope). V_MAX when out of reach.
 */
function gapTakeoffSpeed(x: number, rise: number, slope: number): number {
  const g = POD_CONFIG.gravity;
  const lin = POD_CONFIG.linearDrag * POD_CONFIG.airborneLinearDragMult;
  const quad = POD_CONFIG.quadDrag * POD_CONFIG.airborneQuadDragMult;
  const clears = (v: number): boolean => {
    const vy = v * slope;
    const disc = vy * vy - 2 * g * rise;
    if (disc < 0) return false;
    const t = (vy + Math.sqrt(disc)) / g;
    return Math.log(1 + ((quad * v) / lin) * (1 - Math.exp(-lin * t))) / quad >= x;
  };
  if (!clears(V_MAX)) return V_MAX;
  let lo = 0;
  let hi = V_MAX;
  for (let i = 0; i < 16; i++) {
    const mid = (lo + hi) / 2;
    if (clears(mid)) hi = mid;
    else lo = mid;
  }
  return hi;
}

/** Distance (m) a pod needs to wind up from `v0` to `v1` flat out (Infinity when it never gets there). */
export function runwayLength(v0: number, v1: number, perf: number, power: number): number {
  if (v0 >= v1) return 0;
  const steps = 6;
  const dv = (v1 - v0) / steps;
  let d = 0;
  for (let k = 0; k < steps; k++) {
    const v = v0 + (k + 0.5) * dv;
    const a = forwardAccel(v, perf, power);
    if (a < 1) return Infinity;
    d += (v * dv) / a;
  }
  return d;
}

function wrapAngle(a: number): number {
  if (!Number.isFinite(a)) return 0;
  return a - Math.round(a / (Math.PI * 2)) * (Math.PI * 2);
}

/** One fitted racing line of a route (per line profile). */
export class AiLine {
  /** Free corridor around the chosen lane (lateral m from the slice centre, + = right). */
  public readonly lo: Float32Array;
  public readonly hi: Float32Array;
  /** Racing line lateral offset from the slice centre. */
  public readonly offset: Float32Array;
  /** Racing line world position (x, z), heading (rad, pod yaw convention) and signed curvature. */
  public readonly lx: Float32Array;
  public readonly lz: Float32Array;
  public readonly heading: Float32Array;
  public readonly curvature: Float32Array;
  /** Target speed (m/s) and the surface grip / heat on the line. */
  public readonly targetSpeed: Float32Array;
  public readonly grip: Float32Array;
  public readonly heat: Float32Array;
  /** Length of clear, fast track ahead (m): nitro windows. */
  public readonly straightAhead: Float32Array;
  /** Floor height under the line (NaN over void). */
  public readonly groundY: Float32Array;
  /** Physically free width (m) around the planned lane, ignoring cost preferences. */
  public readonly freeWidth: Float32Array;
  /** Take-off speed (m/s) needed for the void gap ahead (0 = no gap within reach). */
  public readonly gapNeed: Float32Array;
  /** Distance (m) to the take-off lip of that void gap (0 on lip / over gap, Infinity if none). */
  public readonly gapDist: Float32Array;
  /** Distance (m) to the next gate too narrow for two pods side by side (capped at 500). */
  public readonly narrowAhead: Float32Array;
  /**
   * Heat planning: take-off speed of the next void gap whose approach starts within
   * GAP_PREP_RANGE_M (0 = none), and the distance to that approach (0 inside it).
   */
  public readonly prepNeed: Float32Array;
  public readonly prepDist: Float32Array;
  /**
   * Hot surface ahead (furnace floors, magma lanes): engine heat (%) soaked up crossing the next
   * hot stretch at the line's speed, and the distance to it (0 inside; the rest of it then).
   */
  public readonly hotLoad: Float32Array;
  public readonly hotDist: Float32Array;

  constructor(n: number) {
    this.lo = new Float32Array(n);
    this.hi = new Float32Array(n);
    this.offset = new Float32Array(n);
    this.lx = new Float32Array(n);
    this.lz = new Float32Array(n);
    this.heading = new Float32Array(n);
    this.curvature = new Float32Array(n);
    this.targetSpeed = new Float32Array(n);
    this.grip = new Float32Array(n);
    this.heat = new Float32Array(n);
    this.straightAhead = new Float32Array(n);
    this.groundY = new Float32Array(n);
    this.freeWidth = new Float32Array(n);
    this.gapNeed = new Float32Array(n);
    this.gapDist = new Float32Array(n).fill(Infinity);
    this.narrowAhead = new Float32Array(n);
    this.prepNeed = new Float32Array(n);
    this.prepDist = new Float32Array(n);
    this.hotLoad = new Float32Array(n);
    this.hotDist = new Float32Array(n);
  }
}

export interface AiRoutePins {
  /** World position the line must start / end at (fork branches join the main line). */
  startX?: number;
  startZ?: number;
  endX?: number;
  endZ?: number;
}

export class AiRoute {
  public readonly track: TrackBuilder;
  public readonly count: number;
  public readonly totalLength: number;
  public readonly isLoop: boolean;

  /** Slice geometry. */
  public readonly cx: Float32Array;
  public readonly cy: Float32Array;
  public readonly cz: Float32Array;
  public readonly rx: Float32Array;
  public readonly rz: Float32Array;
  public readonly halfWidth: Float32Array;
  // Progress on an open course must reach track.totalLength. Rounding the
  // last sample down to Float32 can leave every rival just short of the line.
  public readonly dist: Float64Array;
  public readonly flags: Uint8Array;
  /** Highest take-off speed any void gap on this route needs (0 = no gaps). */
  public gapNeedMax = 0;
  /** Crosswind gust along the slice right vector (m/s^2); it also turns the pod (weathervane). */
  public readonly windAccel: Float32Array;
  /** Lateral position of the best cooling lane (NaN when the slice has none). */
  public readonly coolLane: Float32Array;

  /** Lane grid: per slice a run of lanes from -halfWidth to +halfWidth. */
  private readonly laneStart: Int32Array;
  private readonly laneCount: Int32Array;
  private readonly laneStep: Float32Array;
  /** Per lane: 1 when blocked (obstacle, ledge, wall margin, open edge). */
  private readonly laneBlocked: Uint8Array;
  private readonly laneCost0: Float32Array;
  private readonly laneCost1: Float32Array;
  private readonly laneGrip: Float32Array;
  private readonly laneHeat: Float32Array;

  public readonly lines: [AiLine, AiLine];
  private readonly root: TrackBuilder;

  constructor(track: TrackBuilder, root: TrackBuilder, pins?: AiRoutePins) {
    this.track = track;
    this.root = root;
    const slices = track.slices;
    this.isLoop = track.isLoop;
    const n = this.isLoop ? slices.length - 1 : slices.length;
    this.count = n;
    this.totalLength = track.totalLength;

    this.cx = new Float32Array(n);
    this.cy = new Float32Array(n);
    this.cz = new Float32Array(n);
    this.rx = new Float32Array(n);
    this.rz = new Float32Array(n);
    this.halfWidth = new Float32Array(n);
    this.dist = new Float64Array(n);
    this.flags = new Uint8Array(n);
    this.windAccel = new Float32Array(n);
    this.coolLane = new Float32Array(n);
    this.laneStart = new Int32Array(n);
    this.laneCount = new Int32Array(n);
    this.laneStep = new Float32Array(n);

    let total = 0;
    for (let i = 0; i < n; i++) {
      const s = slices[i];
      this.cx[i] = s.center.x;
      this.cy[i] = s.center.y;
      this.cz[i] = s.center.z;
      const rl = Math.hypot(s.right.x, s.right.z) || 1;
      this.rx[i] = s.right.x / rl;
      this.rz[i] = s.right.z / rl;
      const hw = Math.max(2, s.canyonWidth * 0.5);
      this.halfWidth[i] = hw;
      this.dist[i] = s.distance;
      const cnt = Math.max(5, Math.min(401, Math.ceil((hw * 2) / LANE_SPACING) + 1));
      this.laneStart[i] = total;
      this.laneCount[i] = cnt;
      this.laneStep[i] = (hw * 2) / (cnt - 1);
      total += cnt;
    }
    this.laneBlocked = new Uint8Array(total);
    this.laneCost0 = new Float32Array(total);
    this.laneCost1 = new Float32Array(total);
    this.laneGrip = new Float32Array(total);
    this.laneHeat = new Float32Array(total);

    const laneCool = this.analyseLanes(slices, root);
    this.markObstacles();
    this.computeCoolLanes(laneCool);
    this.lines = [this.fitLine(LINE_STANDARD, pins), this.fitLine(LINE_HEATPROOF, pins)];
  }

  public wrap(i: number): number {
    const n = this.count;
    if (this.isLoop) return ((i % n) + n) % n;
    return Math.min(n - 1, Math.max(0, i));
  }

  /** Slice index whose distance along the route is closest to `d` (m). */
  public indexAtDistance(d: number): number {
    const L = this.totalLength;
    const dd = this.isLoop ? ((d % L) + L) % L : d;
    let lo = 0;
    let hi = this.count - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.dist[mid] < dd) lo = mid + 1;
      else hi = mid;
    }
    if (lo > 0 && Math.abs(this.dist[lo - 1] - dd) < Math.abs(this.dist[lo] - dd)) return lo - 1;
    if (this.isLoop && lo === this.count - 1 && L - dd < Math.abs(this.dist[lo] - dd)) return 0;
    return lo;
  }

  /** Nearest slice index searched in a window around `hint` (cheap per-step tracking). */
  public nearestIndex(x: number, y: number, z: number, hint: number): number {
    let best = hint;
    let bestD2 = Infinity;
    let bestHorizD2 = Infinity;
    let bestDy = Infinity;
    for (let k = -10; k <= 30; k++) {
      const i = this.isLoop ? this.wrap(hint + k) : hint + k;
      if (i < 0 || i >= this.count) continue;
      const dx = x - this.cx[i];
      const dz = z - this.cz[i];
      const dy = y - this.cy[i];
      const h2 = dx * dx + dz * dz;
      const d2 = h2 + dy * dy * 3.5;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestHorizD2 = h2;
        bestDy = Math.abs(dy);
        best = i;
      }
    }
    const hw = this.halfWidth[best] + 14;
    if (bestHorizD2 <= hw * hw && bestDy <= 45) return best;
    return this.nearestIndexFull(x, y, z);
  }

  /** Nearest slice index over the whole route. */
  public nearestIndexFull(x: number, y: number, z: number): number {
    let best = 0;
    let bestD2 = Infinity;
    for (let i = 0; i < this.count; i++) {
      const dx = x - this.cx[i];
      const dz = z - this.cz[i];
      const dy = y - this.cy[i];
      const d2 = dx * dx + dz * dz + dy * dy * 3.5;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = i;
      }
    }
    return best;
  }

  /** Signed lateral offset of a world position from the slice centre (m, + = right). */
  public lateralOf(i: number, x: number, z: number): number {
    return (x - this.cx[i]) * this.rx[i] + (z - this.cz[i]) * this.rz[i];
  }

  /** Signed distance from slice `fromIdx` to `toIdx` along the route, wrapped for loops. */
  public deltaDistance(fromIdx: number, toIdx: number): number {
    let d = this.dist[toIdx] - this.dist[fromIdx];
    if (this.isLoop) {
      const L = this.totalLength;
      if (d > L * 0.5) d -= L;
      else if (d < -L * 0.5) d += L;
    }
    return d;
  }

  /** True when a pod centred `lat` metres right of slice `i`'s centre would not hit anything. */
  public isLaneFree(i: number, lat: number): boolean {
    const k = this.laneIndex(i, lat);
    if (k < 0) return false;
    return this.laneBlocked[this.laneStart[i] + k] === 0;
  }

  /** Surface heating (%/s) at a lateral position of slice `i`. */
  public heatAt(i: number, lat: number): number {
    const k = this.laneIndex(i, lat);
    return k < 0 ? 0 : this.laneHeat[this.laneStart[i] + k];
  }

  private laneIndex(i: number, lat: number): number {
    const k = Math.round((lat + this.halfWidth[i]) / this.laneStep[i]);
    if (!(k >= 0 && k < this.laneCount[i])) return -1;
    return k;
  }

  private laneLat(i: number, k: number): number {
    return -this.halfWidth[i] + k * this.laneStep[i];
  }

  // --------------------------------------------------------------------------------------------
  // Analysis
  // --------------------------------------------------------------------------------------------

  private analyseLanes(slices: SampledSlice[], root: TrackBuilder): Float32Array {
    const n = this.count;
    const surf: SurfaceSample = { drag: 1, quad: 1, grip: 1, heat: 0, cool: 0, damage: 0 };
    const laneCool = new Float32Array(this.laneBlocked.length);
    let floorY = new Float32Array(64);
    for (let i = 0; i < n; i++) {
      const s = slices[i];
      const hw = this.halfWidth[i];
      const cnt = this.laneCount[i];
      const base = this.laneStart[i];
      const step = this.laneStep[i];
      if (floorY.length < cnt) floorY = new Float32Array(cnt * 2);
      const edge = getOpenEdge(s);
      const voidSlice = isVoidSlice(s);
      let flags = 0;
      if (voidSlice) flags |= ROUTE_FLAG_GAP;
      if (edge) flags |= ROUTE_FLAG_OPEN_EDGE;
      const wind = getCrosswindAccel(s);
      if (wind !== 0) flags |= ROUTE_FLAG_WIND;
      this.windAccel[i] = wind;

      // Floor probe: which lanes have ground under them (bridges, rock spans, ledges)
      let withFloor = 0;
      const probeY = this.cy[i] + 6;
      for (let k = 0; k < cnt; k++) {
        const lat = -hw + k * step;
        if (voidSlice) {
          floorY[k] = this.cy[i];
          continue;
        }
        const x = this.cx[i] + this.rx[i] * lat;
        const z = this.cz[i] + this.rz[i] * lat;
        const g = root.sampleGround(x, probeY, z);
        if (g.groundY < this.cy[i] - 25) {
          floorY[k] = NaN;
        } else {
          floorY[k] = g.groundY;
          withFloor++;
        }
      }
      const allVoid = withFloor === 0;
      if (allVoid) flags |= ROUTE_FLAG_GAP;

      // Narrow walled gates (e.g. precision_gate, hw = 3.41 m < WALL_MARGIN = 3.7 m) still need
      // an unblocked centre lane so Viterbi & alignSlits thread the slit instead of giving up.
      const wallMargin = Math.min(WALL_MARGIN, Math.max(POD_R + 0.25, hw - 0.5));
      const edgeSteps = Math.ceil(OPEN_EDGE_MARGIN / step);
      for (let k = 0; k < cnt; k++) {
        const lat = -hw + k * step;
        const j = base + k;
        let blocked = false;
        // Canyon walls / open edges
        const absLat = Math.abs(lat);
        if (edge && isOnOpenSide(edge, lat)) {
          if (absLat > hw - OPEN_EDGE_MARGIN) blocked = true;
        } else if (absLat > hw - wallMargin) {
          blocked = true;
        }
        if (!allVoid) {
          // No floor under (or right next to) the lane
          const fy = floorY[k];
          if (Number.isNaN(fy)) blocked = true;
          else {
            for (let dk = -edgeSteps; dk <= edgeSteps && !blocked; dk++) {
              const kk = k + dk;
              if (kk < 0 || kk >= cnt || dk === 0) continue;
              const fo = floorY[kk];
              if (Number.isNaN(fo)) {
                if (Math.abs(dk) * step < OPEN_EDGE_MARGIN) blocked = true;
              } else if (Math.abs(dk) === 1 && Math.abs(fo - fy) > LEDGE_STEP_M * step) {
                blocked = true;
              }
            }
          }
        }
        sampleSurface(s, lat, 0, surf);
        this.laneBlocked[j] = blocked ? 1 : 0;
        this.laneGrip[j] = surf.grip;
        this.laneHeat[j] = surf.heat;
        laneCool[j] = surf.cool;
        // Steep side slopes (bowl walls, banks of a channel) launch the pod into long, uncontrollable
        // flights at speed: prefer the flatter floor.
        let slopeCost = 0;
        if (!allVoid && !blocked) {
          const fa = floorY[Math.max(0, k - 1)];
          const fb = floorY[Math.min(cnt - 1, k + 1)];
          if (!Number.isNaN(fa) && !Number.isNaN(fb)) {
            const span = (Math.min(cnt - 1, k + 1) - Math.max(0, k - 1)) * step;
            const slope = span > 0 ? Math.abs(fb - fa) / span : 0;
            slopeCost = Math.max(0, slope - 0.22) * 0.45;
          }
        }
        const c0 = surfaceCost(surf, 0.03) + slopeCost;
        const c1 = surfaceCost(surf, 0.006) + slopeCost;
        // A whisper of centre preference keeps ties stable.
        const centre = (absLat / Math.max(1, hw)) * 0.004;
        this.laneCost0[j] = blocked ? BLOCKED : c0 + centre;
        this.laneCost1[j] = blocked ? BLOCKED : c1 + centre;
      }
      this.flags[i] = flags;
    }
    return laneCool;
  }

  /** Picks the centred unblocked cooling lane per slice after obstacles have been marked. */
  private computeCoolLanes(laneCool: Float32Array): void {
    const n = this.count;
    for (let i = 0; i < n; i++) {
      const base = this.laneStart[i];
      const cnt = this.laneCount[i];
      let bestCool = 0;
      for (let k = 0; k < cnt; k++) {
        const j = base + k;
        if (this.laneBlocked[j]) continue;
        if (laneCool[j] > bestCool) bestCool = laneCool[j];
      }
      if (bestCool < 15) {
        this.coolLane[i] = NaN;
        continue;
      }
      // Among unblocked lanes matching the peak cooling rate, pick the one closest to the centre.
      let bestLat = NaN;
      let bestAbs = Infinity;
      for (let k = 0; k < cnt; k++) {
        const j = base + k;
        if (this.laneBlocked[j] || laneCool[j] < bestCool - 0.5) continue;
        const lat = this.laneLat(i, k);
        const a = Math.abs(lat);
        if (a < bestAbs) {
          bestAbs = a;
          bestLat = lat;
        }
      }
      this.coolLane[i] = bestLat;
    }
  }

  private markObstacles(): void {
    const obstacles = this.track.getObstacles();
    if (obstacles.length === 0) return;
    const n = this.count;
    const step = Math.max(1, this.track.totalLength / Math.max(1, n));
    // Collect obstacle hits per slice first: a tight gap (for example an 8 m slit between
    // barrier walls) is impassable with the full clearance, so such slices are re-marked with a
    // smaller clearance instead of being blocked from wall to wall.
    const hits = new Map<number, { lat: number; along: number; r: number }[]>();
    for (let o = 0; o < obstacles.length; o++) {
      const ob = obstacles[o];
      const i0 = this.nearestIndexFull(ob.x, ob.y, ob.z);
      const reach = ob.radius + POD_R + OBSTACLE_CLEARANCE;
      const span = Math.ceil(reach / step) + 1;
      for (let d = -span; d <= span; d++) {
        const i = this.isLoop ? this.wrap(i0 + d) : i0 + d;
        if (i < 0 || i >= n) continue;
        const podY = this.cy[i] + POD_CONFIG.hoverHeight;
        if (podY > ob.y + ob.height + 1.5 || podY + POD_R < ob.y - 2.0) continue;
        const dx = ob.x - this.cx[i];
        const dz = ob.z - this.cz[i];
        const along = dx * this.rz[i] - dz * this.rx[i];
        if (Math.abs(along) >= reach) continue;
        const lat = dx * this.rx[i] + dz * this.rz[i];
        let list = hits.get(i);
        if (!list) hits.set(i, (list = []));
        list.push({ lat, along, r: ob.radius });
      }
    }
    const scratch = new Uint8Array(512);
    for (const [i, list] of hits) {
      const cnt = this.laneCount[i];
      const base = this.laneStart[i];
      const hw = this.halfWidth[i];
      const ls = this.laneStep[i];
      for (const clearance of [OBSTACLE_CLEARANCE, OBSTACLE_CLEARANCE_TIGHT]) {
        scratch.fill(0, 0, cnt);
        for (const h of list) {
          const reach = h.r + POD_R + clearance;
          if (Math.abs(h.along) >= reach) continue;
          const half = Math.sqrt(reach * reach - h.along * h.along) + 0.3;
          const k0 = Math.max(0, Math.floor((h.lat - half + hw) / ls));
          const k1 = Math.min(cnt - 1, Math.ceil((h.lat + half + hw) / ls));
          for (let k = k0; k <= k1; k++) {
            if (Math.abs(-hw + k * ls - h.lat) <= half) scratch[k] = 1;
          }
        }
        let free = false;
        for (let k = 0; k < cnt && !free; k++) free = scratch[k] === 0 && this.laneCost0[base + k] < BLOCKED;
        if (free || clearance === OBSTACLE_CLEARANCE_TIGHT) break;
      }
      for (let k = 0; k < cnt; k++) {
        if (!scratch[k]) continue;
        this.laneBlocked[base + k] = 1;
        this.laneCost0[base + k] = BLOCKED;
        this.laneCost1[base + k] = BLOCKED;
      }
    }
  }

  // --------------------------------------------------------------------------------------------
  // Corridor + racing line + speed profile
  // --------------------------------------------------------------------------------------------

  private fitLine(profile: AiLineProfile, pins?: AiRoutePins): AiLine {
    const n = this.count;
    const line = new AiLine(n);
    const cost = profile === LINE_HEATPROOF ? this.laneCost1 : this.laneCost0;
    const path = this.cheapestPath(cost, pins);

    // Corridor around the chosen lane
    for (let i = 0; i < n; i++) {
      const base = this.laneStart[i];
      const cnt = this.laneCount[i];
      const p = path[i];
      const pc = cost[base + p];
      let a = p;
      let b = p;
      if (pc < BLOCKED) {
        while (a > 0 && cost[base + a - 1] < BLOCKED && cost[base + a - 1] <= pc + CORRIDOR_TOL) a--;
        while (b < cnt - 1 && cost[base + b + 1] < BLOCKED && cost[base + b + 1] <= pc + CORRIDOR_TOL) b++;
      }
      let lo = this.laneLat(i, a);
      let hi = this.laneLat(i, b);
      // Keep a little room inside surface boundaries; blocked lanes already include clearance.
      if (b > a) {
        const inset = Math.min(0.4, (hi - lo) * 0.25);
        lo += inset;
        hi -= inset;
      }
      line.lo[i] = lo;
      line.hi[i] = hi;
      if (profile === LINE_STANDARD && hi - lo < 7.5) this.flags[i] |= ROUTE_FLAG_NARROW;
      // Free width regardless of cost: a slit between obstacles needs a slower, precise pass.
      let fa = p;
      let fb = p;
      if (pc < BLOCKED) {
        while (fa > 0 && cost[base + fa - 1] < BLOCKED) fa--;
        while (fb < cnt - 1 && cost[base + fb + 1] < BLOCKED) fb++;
        line.freeWidth[i] = this.laneLat(i, fb) - this.laneLat(i, fa);
      } else {
        line.freeWidth[i] = 0;
      }
    }
    this.alignSlits(line);
    this.centerGapCorridors(line);

    this.relax(line, pins);
    this.buildGeometry(line);
    this.buildSpeedProfile(line);
    this.sampleLineGround(line);
    this.gapSpeeds(line);
    this.gapPrep(line);
    return line;
  }

  /**
   * Hurdle slits and narrow decks over a drop (bridges, shelves): run through their middle, and
   * hold that lane for a run-up before them (the window opens slowly with distance), so pods
   * arrive straight and settled instead of swinging in late or hugging the edge of the deck.
   */
  private alignSlits(line: AiLine): void {
    const n = this.count;
    const flags = this.flags;
    const isKey = (q: number): boolean => {
      const free = line.freeWidth[q];
      if (free <= 0 || (flags[q] & ROUTE_FLAG_GAP) !== 0) return false;
      return free < SLIT_WIDTH_M || ((flags[q] & ROUTE_FLAG_OPEN_EDGE) !== 0 && free < DECK_WIDTH_M);
    };
    const prev = (q: number): number => (this.isLoop ? this.wrap(q - 1) : q - 1);
    const key = new Uint8Array(n);
    const wLo = new Float32Array(n);
    const wHi = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      if (!isKey(i)) continue;
      key[i] = 1;
      const mid = (line.lo[i] + line.hi[i]) * 0.5;
      const half = Math.min((line.hi[i] - line.lo[i]) * 0.5, SQUEEZE_CENTER_HALF);
      wLo[i] = mid - half;
      wHi[i] = mid + half;
    }
    for (let i = 0; i < n; i++) {
      if (!key[i]) continue;
      const sLo = wLo[i];
      const sHi = wHi[i];
      const lo = Math.max(line.lo[i], sLo);
      const hi = Math.min(line.hi[i], sHi);
      if (hi >= lo) {
        line.lo[i] = lo;
        line.hi[i] = hi;
      }
      // In a slalom of squeezes, each run-up only takes half the room back to the previous one.
      let runup = SLIT_RUNUP_M;
      {
        let d = 0;
        let a = i;
        let same = true;
        for (let c = 0; c < n && d < SLIT_RUNUP_M * 2; c++) {
          const b = prev(a);
          if (b < 0) break;
          d += Math.max(0.5, Math.abs(this.deltaDistance(b, a)));
          if (!key[b]) same = false;
          else if (!same) {
            runup = Math.min(runup, d * 0.45);
            break;
          }
          a = b;
        }
      }
      let d = 0;
      let a = i;
      for (let c = 0; c < n && d < runup; c++) {
        const b = prev(a);
        if (b < 0) break;
        d += Math.max(0.5, Math.abs(this.deltaDistance(b, a)));
        const lo = Math.max(line.lo[b], sLo - 0.8 - d * 0.03);
        const hi = Math.min(line.hi[b], sHi + 0.8 + d * 0.03);
        if (hi - lo >= 0.5) {
          line.lo[b] = lo;
          line.hi[b] = hi;
        }
        a = b;
      }
    }
  }

  /**
   * Gap jumps: on the last run-up to the lip, across the void and onto the landing, keep the
   * line near the middle of the corridor so a small heading error at take-off still lands on
   * the deck (racing lines like to hug one side before the next turn). The window opens slowly
   * with distance, so the line drifts to the middle in a straight run instead of a late swerve
   * that would cost take-off speed.
   */
  private centerGapCorridors(line: AiLine): void {
    const n = this.count;
    const half = new Float32Array(n).fill(Infinity);
    const step = (i: number, dir: number): number => {
      const q = i + dir;
      if (this.isLoop) return this.wrap(q);
      return q < 0 || q >= n ? -1 : q;
    };
    for (let i = 0; i < n; i++) {
      if (!(this.flags[i] & ROUTE_FLAG_GAP)) continue;
      half[i] = GAP_CENTER_HALF;
      for (const [dir, hold] of [
        [-1, GAP_CENTER_BEFORE_M],
        [1, GAP_CENTER_AFTER_M],
      ] as const) {
        let d = 0;
        let a = i;
        for (let c = 0; c < n; c++) {
          const b = step(a, dir);
          if (b < 0) break;
          d += Math.max(0.5, Math.abs(this.deltaDistance(a, b)));
          const h = GAP_CENTER_HALF + Math.max(0, d - hold) * GAP_CENTER_OPENING;
          if (h >= this.halfWidth[b]) break;
          half[b] = Math.min(half[b], h);
          a = b;
        }
      }
    }
    for (let i = 0; i < n; i++) {
      if (half[i] === Infinity) continue;
      const mid = (line.lo[i] + line.hi[i]) * 0.5;
      line.lo[i] = Math.max(line.lo[i], mid - half[i]);
      line.hi[i] = Math.min(line.hi[i], mid + half[i]);
    }
  }

  /** Distance to the next gap approach (and its take-off speed), walking the line backwards. */
  private gapPrep(line: AiLine): void {
    const n = this.count;
    const passes = this.isLoop ? 2 : 1;
    let need = 0;
    let dist = GAP_PREP_RANGE_M;
    for (let p = 0; p < passes; p++) {
      for (let t = n - 1; t >= 0; t--) {
        if (line.gapNeed[t] > 0) {
          need = line.gapNeed[t];
          dist = 0;
        } else {
          const nx = this.isLoop ? this.wrap(t + 1) : Math.min(n - 1, t + 1);
          if (nx !== t) dist += Math.max(0.5, Math.abs(this.deltaDistance(t, nx)));
          if (dist >= GAP_PREP_RANGE_M) {
            need = 0;
            dist = GAP_PREP_RANGE_M;
          }
        }
        line.prepNeed[t] = need;
        line.prepDist[t] = dist;
      }
      if (!this.isLoop) break;
    }
    // Hot stretches: walking backwards, a zone's soak builds up to its total at the entry.
    let load = 0;
    let zone = 0;
    let hd = GAP_PREP_RANGE_M;
    for (let p = 0; p < passes; p++) {
      for (let t = n - 1; t >= 0; t--) {
        const nx = this.isLoop ? this.wrap(t + 1) : Math.min(n - 1, t + 1);
        const ds = nx === t ? 0 : Math.max(0.5, Math.abs(this.deltaDistance(t, nx)));
        const h = line.heat[t];
        if (h > HOT_SURFACE_MIN) {
          zone += (h * ds) / Math.max(40, Math.min(100, line.targetSpeed[t]));
          load = zone;
          hd = 0;
        } else {
          zone = 0;
          hd += ds;
          if (hd >= GAP_PREP_RANGE_M) {
            load = 0;
            hd = GAP_PREP_RANGE_M;
          }
        }
        line.hotLoad[t] = load;
        line.hotDist[t] = hd;
      }
      if (!this.isLoop) break;
    }
  }

  /**
   * Take-off speed each void gap needs, from the line's ground just before and after it: a
   * hop from the lip (with its ramp angle) against air drag that lands 10 m past the far edge. Marks the
   * approach so drivers commit (full power, nitro, no following) and fork choices can skip a
   * gap the pod cannot clear.
   */
  private gapSpeeds(line: AiLine): void {
    const n = this.count;
    const f = this.flags;
    const gY = line.groundY;
    const next = (i: number): number => (this.isLoop ? this.wrap(i + 1) : Math.min(n - 1, i + 1));
    const prev = (i: number): number => (this.isLoop ? this.wrap(i - 1) : Math.max(0, i - 1));
    const dd = (a: number, b: number): number => Math.max(0.5, Math.abs(this.deltaDistance(a, b)));
    line.gapNeed.fill(0);
    line.gapDist.fill(Infinity);
    for (let s0 = 0; s0 < n; s0++) {
      if (!(f[s0] & ROUTE_FLAG_GAP) || f[prev(s0)] & ROUTE_FLAG_GAP || s0 === prev(s0)) continue;
      let e = s0;
      let len = 0;
      for (let c = 0; c < n && f[next(e)] & ROUTE_FLAG_GAP && next(e) !== e; c++) {
        len += dd(e, next(e));
        e = next(e);
      }
      const lip = prev(s0);
      const far = next(e);
      len += dd(lip, s0) + dd(e, far);
      // Ramp angle from the last few metres of ground before the lip
      let back = lip;
      let run = 0;
      for (let c = 0; c < 6 && run < 7; c++) {
        const b = prev(back);
        if (b === back || Number.isNaN(gY[b])) break;
        run += dd(b, back);
        back = b;
      }
      const y0 = gY[lip];
      if (Number.isNaN(y0)) continue;
      const slope = run > 0.5 && !Number.isNaN(gY[back]) ? (y0 - gY[back]) / run : 0;
      // Landing ground a little past the far edge
      let land = far;
      let lx = 0;
      for (let c = 0; c < 4 && lx < 10; c++) {
        const q = next(land);
        if (q === land || f[q] & ROUTE_FLAG_GAP) break;
        lx += dd(land, q);
        land = q;
      }
      const y1 = Number.isNaN(gY[land]) ? (Number.isNaN(gY[far]) ? y0 : gY[far]) : gY[land];
      const th = Math.atan(Math.max(-0.3, Math.min(0.6, slope)));
      const x = len + Math.max(2, lx);
      const need = Math.min(V_MAX, gapTakeoffSpeed(x, y1 - y0, Math.tan(th)) * 1.05 + 3);
      // Approach (long enough for a capped-throttle difficulty to wind up) and the gap itself
      let d = 0;
      let a = lip;
      for (let c = 0; c < n && d < GAP_APPROACH_M; c++) {
        if (need > line.gapNeed[a] || (need === line.gapNeed[a] && d < line.gapDist[a])) {
          line.gapNeed[a] = need;
          line.gapDist[a] = d;
        }
        const b = prev(a);
        if (b === a) break;
        d += dd(b, a);
        a = b;
      }
      for (let q = s0, c = 0; c < n; c++) {
        line.gapNeed[q] = Math.max(line.gapNeed[q], need);
        line.gapDist[q] = 0;
        if (q === e) break;
        q = next(q);
      }
      this.gapNeedMax = Math.max(this.gapNeedMax, need);
    }
  }

  /**
   * Speed (m/s) a pod can carry to the lip at slice `lip`: out of the approach's corners at the
   * line's speed, then flat out. `perf` is its speed scale (mod and hull), `power` the engine
   * multiplier on the final run (nitro).
   */
  public lipSpeed(line: AiLine, lip: number, perf: number, power: number): number {
    let start = lip;
    let left = 0;
    for (let c = 0; c < this.count && left < GAP_APPROACH_M; c++) {
      const b = this.isLoop ? this.wrap(start - 1) : start - 1;
      if (b < 0 || b === lip) break;
      left += Math.max(0.5, Math.abs(this.deltaDistance(b, start)));
      start = b;
    }
    const target = line.gapNeed[lip] + GAP_SPEED_MARGIN;
    let v = Math.min(line.targetSpeed[start], 100);
    for (let i = start; i !== lip; ) {
      const q = this.isLoop ? this.wrap(i + 1) : i + 1;
      const ds = Math.max(0.5, Math.abs(this.deltaDistance(i, q)));
      const boosted = power > 1 && left <= runwayLength(v, target, perf, power) + GAP_RUNWAY_MARGIN_M;
      v = Math.sqrt(Math.max(100, v * v + 2 * forwardAccel(v, perf, boosted ? power : 1) * ds));
      v = Math.min(v, line.targetSpeed[q]);
      left -= ds;
      i = q;
    }
    return v;
  }

  /** Viterbi search for the cheapest smooth lane sequence through the cost field. */
  private cheapestPath(cost: Float32Array, pins?: AiRoutePins): Int32Array {
    const n = this.count;
    const laps = this.isLoop ? 2 : 1;
    const steps = n * laps;
    const total = this.laneCost0.length;
    const back = new Int32Array(total * laps);
    let prevAcc = new Float32Array(0);
    let prevSlice = -1;
    let startPinK = -1;
    if (!this.isLoop && pins?.startX !== undefined && pins.startZ !== undefined) {
      startPinK = this.laneIndex(0, this.lateralOf(0, pins.startX, pins.startZ));
    }
    let endAcc: Float32Array = prevAcc;
    for (let t = 0; t < steps; t++) {
      const i = t % n;
      const lap = Math.floor(t / n);
      const cnt = this.laneCount[i];
      const base = this.laneStart[i];
      const acc = new Float32Array(cnt);
      if (prevSlice < 0) {
        for (let k = 0; k < cnt; k++) {
          let c = cost[base + k];
          if (startPinK >= 0) c += Math.abs(k - startPinK) * this.laneStep[i] * 0.5;
          acc[k] = c;
          back[lap * total + base + k] = -1;
        }
      } else {
        const pCnt = this.laneCount[prevSlice];
        const pStep = this.laneStep[prevSlice];
        const pHw = this.halfWidth[prevSlice];
        const ds = Math.max(1, Math.abs(this.deltaDistance(prevSlice, i)) || 4);
        const maxShift = Math.max(this.laneStep[i] * 1.01, MAX_SHIFT_PER_M * ds);
        for (let k = 0; k < cnt; k++) {
          const lat = this.laneLat(i, k);
          const c = cost[base + k];
          const kMin = Math.max(0, Math.floor((lat - maxShift + pHw) / pStep));
          const kMax = Math.min(pCnt - 1, Math.ceil((lat + maxShift + pHw) / pStep));
          let best = Infinity;
          let bestK = -1;
          for (let pk = kMin; pk <= kMax; pk++) {
            const pl = -pHw + pk * pStep;
            const sh = Math.abs(pl - lat);
            if (sh > maxShift) continue;
            const v = prevAcc[pk] + sh * 0.04;
            if (v < best) {
              best = v;
              bestK = pk;
            }
          }
          if (bestK < 0) {
            // Nothing reachable (abrupt width change): fall back to the cheapest previous lane.
            for (let pk = 0; pk < pCnt; pk++) {
              const pl = -pHw + pk * pStep;
              const v = prevAcc[pk] + Math.abs(pl - lat) * 0.5 + 50;
              if (v < best) {
                best = v;
                bestK = pk;
              }
            }
          }
          acc[k] = best + c * ds;
          back[lap * total + base + k] = bestK;
        }
      }
      prevAcc = acc;
      prevSlice = i;
      endAcc = acc;
    }

    // Backtrack from the best (or pinned) final lane
    const path = new Int32Array(n);
    const lastI = n - 1;
    let k = 0;
    let best = Infinity;
    let endPinK = -1;
    if (!this.isLoop && pins?.endX !== undefined && pins.endZ !== undefined) {
      endPinK = this.laneIndex(lastI, this.lateralOf(lastI, pins.endX, pins.endZ));
    }
    for (let q = 0; q < endAcc.length; q++) {
      const v = endAcc[q] + (endPinK >= 0 ? Math.abs(q - endPinK) * this.laneStep[lastI] * 0.5 : 0);
      if (v < best) {
        best = v;
        k = q;
      }
    }
    for (let t = steps - 1; t >= steps - n; t--) {
      const i = t % n;
      const lap = Math.floor(t / n);
      path[i] = k;
      const pk = back[lap * total + this.laneStart[i] + k];
      if (pk < 0) break;
      k = pk;
    }
    return path;
  }

  private relax(line: AiLine, pins?: AiRoutePins): void {
    const n = this.count;
    const off = line.offset;
    const px = new Float32Array(n);
    const pz = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      off[i] = (line.lo[i] + line.hi[i]) * 0.5;
      px[i] = this.cx[i] + this.rx[i] * off[i];
      pz[i] = this.cz[i] + this.rz[i] * off[i];
    }
    let pinStart = NaN;
    let pinEnd = NaN;
    if (!this.isLoop && pins) {
      if (pins.startX !== undefined && pins.startZ !== undefined) {
        pinStart = Math.min(line.hi[0], Math.max(line.lo[0], this.lateralOf(0, pins.startX, pins.startZ)));
      }
      if (pins.endX !== undefined && pins.endZ !== undefined) {
        pinEnd = Math.min(line.hi[n - 1], Math.max(line.lo[n - 1], this.lateralOf(n - 1, pins.endX, pins.endZ)));
      }
    }
    const setOff = (i: number, o: number): void => {
      off[i] = o;
      px[i] = this.cx[i] + this.rx[i] * o;
      pz[i] = this.cz[i] + this.rz[i] * o;
    };
    if (!Number.isNaN(pinStart)) setOff(0, pinStart);
    if (!Number.isNaN(pinEnd)) setOff(n - 1, pinEnd);

    const strides = [32, 16, 8, 4, 2, 1];
    for (const stride of strides) {
      if (stride * 2 >= n) continue;
      const iters = stride >= 8 ? 90 : 140;
      for (let iter = 0; iter < iters; iter++) {
        for (let i = 0; i < n; i++) {
          if (!this.isLoop && (i < stride || i >= n - stride)) continue;
          const a = this.wrap(i - stride);
          const b = this.wrap(i + stride);
          const mx = (px[a] + px[b]) * 0.5;
          const mz = (pz[a] + pz[b]) * 0.5;
          const d = (mx - px[i]) * this.rx[i] + (mz - pz[i]) * this.rz[i];
          const o = Math.max(line.lo[i], Math.min(line.hi[i], off[i] + d * 0.55));
          setOff(i, o);
        }
      }
    }
    // Final light smoothing pass for non-loop ends
    if (!this.isLoop) {
      for (let iter = 0; iter < 60; iter++) {
        for (let i = 1; i < n - 1; i++) {
          const mx = (px[i - 1] + px[i + 1]) * 0.5;
          const mz = (pz[i - 1] + pz[i + 1]) * 0.5;
          const d = (mx - px[i]) * this.rx[i] + (mz - pz[i]) * this.rz[i];
          setOff(i, Math.max(line.lo[i], Math.min(line.hi[i], off[i] + d * 0.5)));
        }
      }
    }
  }

  private buildGeometry(line: AiLine): void {
    const n = this.count;
    for (let i = 0; i < n; i++) {
      line.lx[i] = this.cx[i] + this.rx[i] * line.offset[i];
      line.lz[i] = this.cz[i] + this.rz[i] * line.offset[i];
    }
    const span = 3;
    for (let i = 0; i < n; i++) {
      const a = this.isLoop ? this.wrap(i - span) : Math.max(0, i - span);
      const b = this.isLoop ? this.wrap(i + span) : Math.min(n - 1, i + span);
      const ax = line.lx[a];
      const az = line.lz[a];
      const ix = line.lx[i];
      const iz = line.lz[i];
      const bx = line.lx[b];
      const bz = line.lz[b];
      // Pod yaw convention: forward = (-sin yaw, -cos yaw)
      line.heading[i] = Math.atan2(-(bx - ax), -(bz - az));
      if (a === i || b === i) {
        line.curvature[i] = 0;
        continue;
      }
      const h1 = Math.atan2(-(ix - ax), -(iz - az));
      const h2 = Math.atan2(-(bx - ix), -(bz - iz));
      const len = Math.hypot(ix - ax, iz - az) + Math.hypot(bx - ix, bz - iz);
      // + curvature = turning left (+yaw)
      line.curvature[i] = wrapAngle(h2 - h1) / Math.max(1, len * 0.5);
    }
    // Light smoothing of curvature (sampling noise)
    const k = line.curvature;
    const tmp = new Float32Array(n);
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < n; i++) {
        const a = this.isLoop ? this.wrap(i - 1) : Math.max(0, i - 1);
        const b = this.isLoop ? this.wrap(i + 1) : Math.min(n - 1, i + 1);
        tmp[i] = (k[a] + 2 * k[i] + k[b]) * 0.25;
      }
      k.set(tmp);
    }
  }

  /** Samples floor elevation under the fitted racing line (NaN over void gaps). */
  private sampleLineGround(line: AiLine): void {
    const n = this.count;
    const gY = line.groundY;
    for (let i = 0; i < n; i++) {
      if (this.flags[i] & ROUTE_FLAG_GAP) {
        gY[i] = NaN;
        continue;
      }
      const g = this.root.sampleGround(line.lx[i], this.cy[i] + 6, line.lz[i]);
      gY[i] = g.groundY < this.cy[i] - 25 ? NaN : g.groundY;
    }
  }

  /**
   * Caps a fitted line's speed between slices `from` and `to` of an open route (a fork branch) and
   * brakes for it on the way there: the junction turns where a branch leaves and rejoins the main
   * loop are part of neither route's own line.
   */
  public capSpeed(profile: AiLineProfile, from: number, to: number, speed: number): void {
    const line = this.lines[profile];
    const v = line.targetSpeed;
    for (let i = from; i <= to; i++) v[i] = Math.min(v[i], speed);
    for (let i = from - 1; i >= 0; i--) {
      const reach = brakingSpeed(v[i + 1], Math.max(0.5, Math.abs(this.deltaDistance(i, i + 1))));
      if (reach >= v[i]) break;
      v[i] = reach;
    }
    this.measureStraights(line);
  }

  /** Straight length ahead (nitro windows): distance until the profile asks for < 92% of top pace. */
  private measureStraights(line: AiLine): void {
    const n = this.count;
    const v = line.targetSpeed;
    const sa = line.straightAhead;
    let run = 0;
    for (let p = 0; p < (this.isLoop ? 2 : 1); p++) {
      for (let t = n - 1; t >= 0; t--) {
        const nx = this.wrap(t + 1);
        const ds = nx === t ? 0 : Math.max(0.5, Math.abs(this.deltaDistance(t, nx)));
        if (v[t] < FAST_SPEED || (this.flags[t] & ROUTE_FLAG_GAP) || line.hi[t] - line.lo[t] < 7.5) run = 0;
        else run = Math.min(1500, run + ds);
        sa[t] = run;
      }
    }
  }

  private buildSpeedProfile(line: AiLine): void {
    const n = this.count;
    const v = line.targetSpeed;
    for (let i = 0; i < n; i++) {
      const j = this.laneStart[i] + Math.max(0, this.laneIndex(i, line.offset[i]));
      const grip = this.laneGrip[j];
      line.grip[i] = grip;
      line.heat[i] = this.laneHeat[j];
      // Peak curvature over the next few metres (the pod has to be slow by then)
      let kap = 0;
      for (let d = -1; d <= 2; d++) {
        const q = this.isLoop ? this.wrap(i + d) : Math.min(n - 1, Math.max(0, i + d));
        kap = Math.max(kap, Math.abs(line.curvature[q]));
      }
      let vMax = V_MAX;
      if (kap > 1e-5) vMax = Math.min(vMax, cornerSpeed(kap, grip));
      // Wind and banking push the pod off line: carry less speed into them.
      if (this.flags[i] & ROUTE_FLAG_WIND) vMax = Math.min(vMax, 100);
      // Low cave roof: a crest at speed (or a vector boost) would throw the pod into it.
      const roof = this.root.sampleCeiling(line.lx[i], line.lz[i]);
      if (roof !== null && roof - this.cy[i] < ROOF_CLEARANCE_M) vMax = Math.min(vMax, ROOF_SPEED);
      // Threading a slit between obstacles: slow enough to hold the line within a metre or two.
      if (line.freeWidth[i] < 5) vMax = Math.min(vMax, PRECISION_SPEED + line.freeWidth[i] * 6);
      v[i] = Math.max(V_MIN, vMax);
    }
    // Braking pass (twice around for loops)
    const passes = this.isLoop ? 2 : 1;
    for (let p = 0; p < passes; p++) {
      for (let t = n - 2; t >= (this.isLoop ? -1 : 0); t--) {
        const i = this.wrap(t);
        const nx = this.wrap(t + 1);
        const ds = Math.max(0.5, Math.abs(this.deltaDistance(i, nx)));
        const reach = brakingSpeed(v[nx], ds);
        if (reach < v[i]) v[i] = reach;
      }
    }
    // Do not brake over void gaps or on their approach
    for (let i = 0; i < n; i++) {
      if (!(this.flags[i] & ROUTE_FLAG_GAP)) continue;
      for (let d = -14; d <= 2; d++) {
        const q = this.isLoop ? this.wrap(i + d) : i + d;
        if (q < 0 || q >= n) continue;
        v[q] = Math.max(v[q], GAP_MIN_SPEED);
      }
    }
    this.measureStraights(line);
    // Distance to the next single-file gate (hurdle slits, narrow bridges, squeezes)
    const na = line.narrowAhead;
    let toGate = NARROW_AHEAD_CAP;
    for (let p = 0; p < passes; p++) {
      for (let t = n - 1; t >= 0; t--) {
        const nx = this.wrap(t + 1);
        const ds = nx === t ? 0 : Math.max(0.5, Math.abs(this.deltaDistance(t, nx)));
        if (line.freeWidth[t] < SINGLE_FILE_WIDTH) toGate = 0;
        else toGate = Math.min(NARROW_AHEAD_CAP, toGate + ds);
        na[t] = toGate;
      }
      if (!this.isLoop) break;
    }
  }
}
