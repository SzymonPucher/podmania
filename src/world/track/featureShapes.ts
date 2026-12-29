import type { TrackFeature } from '../../types';
import { POD_CONFIG } from '../../pod/PodConfig';
import type { SampledSlice } from './trackTypes';
import { hash2D, lerp, smooth01 } from './trackMath';

/**
 * Track element shape rules (heights, widths, layouts) shared by the terrain mesh, the props
 * and the pod physics, so every system reads exactly the same values.
 */

/** Split-route forks: how far (m) a canyon wall normally reaches out past the floor edge. */
export const FORK_WALL_REACH_M = 68;
/** Split-route forks: routes farther apart than this (floor edge to floor edge) keep normal walls. */
export const FORK_MAX_GAP_M = FORK_WALL_REACH_M * 2 + 40;
/** Kicker Rollers: one kicker every this many meters (flat run, then a low kicker lip). */
export const KICKER_ROLLER_UNIT_M = 210;
export const KICKER_ROLLER_LIP_LEN_M = 26;
export const KICKER_ROLLER_LIP_H_M = 1.6;
/** Glide Valley: launch lip, then a deep valley, then a landing deck. */
export const GLIDE_LIP_LEN_M = 34;
export const GLIDE_LIP_H_M = 3.4;
export const GLIDE_VALLEY_DEPTH_M = 22;
export const GLIDE_DECK_DROP_M = 6;
/** Kill zone depth below the lowest point of the track (general rule for every map). */
export const KILL_ZONE_DEPTH_M = 100;
/**
 * Canyon wall hitbox: a vertical face at the floor edge that only reaches the top of the visible
 * wall face (the first ~24m of rock outward from the floor edge, see the terrain wall profile).
 */
export const WALL_FACE_PROFILE_DEPTH_M = 26;
/** A body clears the wall once its underside (this far below its center) is above the wall top. */
export const WALL_HITBOX_UNDERSIDE_M = 1.0;
/**
 * A body this far (m) past the wall face got there over the top of the wall, so it is outside the
 * canyon (on the rim or the wall slope) and the face must not snap it back inside.
 */
export const WALL_HITBOX_SLAB_DEPTH_M = 2.5;
/** A section counts as "track below" only if it is at least this far under the one fallen off. */
export const LOWER_TRACK_MIN_DROP_M = 8;
/** `banked_corkscrew`: inward bank used when a station gives less than 5 degrees. */
export const CORKSCREW_DEFAULT_BANK_DEG = 28;
/** Meters from the start of the glide span to the landing deck (a top-speed stock jump barely makes it). */
export const GLIDE_DECK_START_M = 340;

export function glideDeckStart(len: number): number {
  return Math.min(len * 0.8, GLIDE_DECK_START_M);
}

/** Kicker Rollers floor height above the span base at `x` meters into the span. */
export function kickerRollerHeight(x: number, len: number): number {
  const units = Math.max(1, Math.round(len / KICKER_ROLLER_UNIT_M));
  const unitLen = len / units;
  const local = x - Math.min(units - 1, Math.floor(x / unitLen)) * unitLen;
  const lipStart = unitLen - KICKER_ROLLER_LIP_LEN_M - 10;
  const lipEnd = unitLen - 10;
  if (local >= lipStart && local < lipEnd) {
    const u = (local - lipStart) / KICKER_ROLLER_LIP_LEN_M;
    return u * u * KICKER_ROLLER_LIP_H_M;
  }
  if (local >= lipEnd) {
    // Short back face down to the next flat run (you fly over it)
    const u = (local - lipEnd) / 10;
    return KICKER_ROLLER_LIP_H_M * (1 - smooth01(u));
  }
  return 0;
}

/** Gap Ramp: flat run-up ending in a concave takeoff ramp (8° at the lip) before a gap. */
export const GAP_RAMP_LEN_M = 40;
export const GAP_RAMP_TAKEOFF_SLOPE = 0.14;

export function gapRampHeight(x: number, len: number): number {
  const rampStart = Math.max(0, len - GAP_RAMP_LEN_M);
  if (x <= rampStart) return 0;
  const rampLen = len - rampStart;
  const u = Math.min(1, (x - rampStart) / rampLen);
  return u * u * rampLen * GAP_RAMP_TAKEOFF_SLOPE * 0.5;
}

/**
 * Glide Valley floor height (relative to the straight line between the span ends): a launch
 * lip, a dive into a valley with a rough, draggy floor, a long gentle climb back out (so a
 * short landing never turns into a ski-jump), then the landing deck.
 */
export function glideValleyHeight(x: number, len: number): number {
  const deckStart = glideDeckStart(len);
  if (x <= GLIDE_LIP_LEN_M) {
    const u = x / GLIDE_LIP_LEN_M;
    return u * u * GLIDE_LIP_H_M;
  }
  if (x >= deckStart) {
    // Landing deck, easing back onto the straight line by the end of the span
    const u = (x - deckStart) / Math.max(1, len - deckStart);
    return -GLIDE_DECK_DROP_M * (1 - smooth01(u));
  }
  const span = deckStart - GLIDE_LIP_LEN_M;
  const diveEnd = GLIDE_LIP_LEN_M + span * 0.22;
  const climbStart = deckStart - span * 0.35;
  if (x < diveEnd) {
    const u = (x - GLIDE_LIP_LEN_M) / (diveEnd - GLIDE_LIP_LEN_M);
    return lerp(GLIDE_LIP_H_M * 0.2, -GLIDE_VALLEY_DEPTH_M, smooth01(u));
  }
  if (x < climbStart) return -GLIDE_VALLEY_DEPTH_M;
  const u = (x - climbStart) / (deckStart - climbStart);
  return lerp(-GLIDE_VALLEY_DEPTH_M, -GLIDE_DECK_DROP_M, smooth01(u));
}

/** Glide Valley: true on the rough valley floor (high drag), for PodPhysics. */
export function isGlideValleyFloor(slice: SampledSlice): boolean {
  if (slice.feature !== 'glide_valley') return false;
  const x = slice.distance - (slice.featSpanStart ?? slice.distance);
  const len = (slice.featSpanEnd ?? slice.distance) - (slice.featSpanStart ?? slice.distance);
  return glideValleyHeight(x, len) < -GLIDE_VALLEY_DEPTH_M * 0.55;
}

/**
 * Elevated helix viaducts: `spiral_helix` and the inward-banked `banked_corkscrew` share the
 * same open-edge deck, underside, pylons and fall-off rules.
 */
export function isHelixDeck(f: TrackFeature): boolean {
  return f === 'spiral_helix' || f === 'banked_corkscrew';
}

/** One-side-open features (`cliff_shelf` / `rim_road`): returns +1/-1 for the open side, 0 if none. */
export function oneSideOpenSign(s: SampledSlice): number {
  if (s.feature === 'cliff_shelf') return s.shelfOpenSign ?? 1;
  return 0;
}

/**
 * Open (unwalled) edge of a section the pod can fall off. `side` is 0 when both edges are open,
 * otherwise the open side (+1 right / -1 left). `marginM` is how far past the floor edge the
 * ground still catches the pod before it drops into the void.
 */
export interface OpenEdge {
  readonly side: -1 | 0 | 1;
  readonly marginM: number;
}

const OPEN_EDGE_BRIDGE: OpenEdge = { side: 0, marginM: 1.4 };
const OPEN_EDGE_HELIX: OpenEdge = { side: 0, marginM: 2.6 };
const OPEN_EDGE_EXPOSED: OpenEdge = { side: 0, marginM: 3.5 };
const OPEN_EDGE_SHELF_LEFT: OpenEdge = { side: -1, marginM: 3.5 };
const OPEN_EDGE_SHELF_RIGHT: OpenEdge = { side: 1, marginM: 3.5 };

/**
 * The open edge of a slice, or null when the slice is walled on both sides. Shared by the ground
 * fallback and the wall collision so both agree on where a pod can fall off.
 */
export function getOpenEdge(s: SampledSlice): OpenEdge | null {
  if (s.feature === 'bridge_deck') return OPEN_EDGE_BRIDGE;
  if (isHelixDeck(s.feature)) return OPEN_EDGE_HELIX;
  if (s.feature === 'crumbling_bridge' || s.feature === 'crosswind_zone') return OPEN_EDGE_EXPOSED;
  const shelfSign = oneSideOpenSign(s);
  if (shelfSign !== 0) return shelfSign < 0 ? OPEN_EDGE_SHELF_LEFT : OPEN_EDGE_SHELF_RIGHT;
  return null;
}

/** True when `signedLat` (meters right of the centreline) is on an open side of `edge`. */
export function isOnOpenSide(edge: OpenEdge, signedLat: number): boolean {
  return edge.side === 0 || Math.sign(signedLat) === edge.side;
}

/** Ski-Jump Kicker lip geometry (meters). */
export const KICKER_LIP_LENGTH_M = 24;
export const KICKER_LIP_HEIGHT_M = 4.2;

/** Barrier Hurdle: low horizontal obstacle wall height (jumpable via kicker ramp). */
export const BARRIER_HURDLE_HEIGHT_M = 4.6;

/** Magma Wall Bend: heat radiation reach inward from the glowing inside canyon wall. */
export const MAGMA_WALL_HEAT_RANGE_M = 13.5;

/** Crater Crossing: shared crater bowl radius & normalized radial distance helper for mesh + physics. */
export function getCraterCrossingRadial(slice: SampledSlice, along: number, lateral: number): number {
  const spanStart = slice.featSpanStart ?? slice.distance;
  const spanEnd = slice.featSpanEnd ?? slice.distance;
  const halfW = slice.canyonWidth * 0.5;
  const mid = (spanStart + spanEnd) * 0.5;
  const radius = Math.max(12, Math.min(22, halfW * 0.62, (spanEnd - spanStart) * 0.5 - 4));
  const a = slice.distance + along - mid;
  return Math.hypot(a, lateral) / radius;
}

/**
 * Fierce lateral crosswind gust acceleration (m/s^2 along `slice.right`) inside `crosswind_zone`.
 * Scaled 1.3x to match the 1.3x rocket engine thrust (67.6..119.6 m/s^2, avg 93.6 m/s^2) so
 * players must crab decisively into the gale even at higher speeds.
 */
export function getCrosswindAccel(slice: SampledSlice): number {
  if (slice.feature !== 'crosswind_zone') return 0;
  const dir = slice.windDir ?? 1;
  return dir * (72.0 + 20.0 * Math.sin(slice.distance * 0.028)) * 1.3;
}

/** True on bottomless void-gap slices (original `void_gap` or the chasm of `cave_mouth_jump`). */
export function isVoidSlice(s: SampledSlice): boolean {
  return s.feature === 'void_gap' || s.caveJumpPhase === 'gap';
}

/**
 * Expert Cave-Mouth Jump: approach + concave takeoff ramp -> bottomless chasm -> enclosed cave
 * punched into a sheer cliff face. Tuned so pods must hit the lip in a precise ~230-270 km/h
 * window: too slow slams into the cliff below the mouth, too fast slams into the cliff brow above.
 */
export const CAVE_JUMP_RAMP_START_M = 34;
export const CAVE_JUMP_RAMP_LEN_M = 32;
export const CAVE_JUMP_LIP_H_M = 4.5;
export const CAVE_JUMP_GAP_LEN_M = 90;
export const CAVE_JUMP_MOUTH_H_M = 8.4;

/** Low-Overhang Gate: crest length, peak height, and tight ceiling clearance (wrecks on impact). */
export const OVERHANG_CREST_MAX_LEN_M = 84;
export const OVERHANG_CREST_H_M = 3.9;
export const OVERHANG_CEILING_CLEARANCE_M = 7.9;

/** Walled Chicane: curved S-chicane wave period, corridor half-width, lateral swing, and steep 20m walls. */
export const CHICANE_APRON_PERIOD_M = 170;
export const CHICANE_APRON_HALF_W = 7.0;
export const CHICANE_APRON_SWING_M = 16.0;
export const CHICANE_APRON_WALL_HEIGHT_M = 20.0;

/**
 * Precision Narrows (Hard/Expert): wide empty canyon opening closing sharply into a very slim
 * normal track section of (pod width 4.2m + 2.0m) * 1.1 = 6.82m (±3.41m), followed immediately
 * by the next normal canyon section.
 */
export const PRECISION_GATE_OPEN_HALF_W = (POD_CONFIG.wallCollisionRadius + 1.0) * 1.1;
export const PRECISION_GATE_SLIM_LEN_M = 40.0;
export const PRECISION_GATE_CLOSE_LEN_M = 12.0;

/**
 * Tabletop Plateau Jump: raised plateau occupies the left 70% of the road width while the right
 * 30% stays flat. Returns 1 on the left plateau, smoothly drops across a steep inner edge inside
 * the 70% band, and returns 0 across the entire right 30% flat lane.
 */
export const TABLETOP_LEFT_WIDTH_FRAC = 0.7;

export function tabletopLateralBlend(d: number, halfW: number): number {
  const splitD = halfW * (TABLETOP_LEFT_WIDTH_FRAC * 2 - 1); // +0.4 * halfW (70% from left, 30% from right)
  const faceW = Math.min(2.2, halfW * 0.16);
  return smooth01((splitD - d) / Math.max(0.5, faceW));
}

/**
 * Newer elements that ride on an existing element's geometry and rules. The slice keeps the base
 * `feature` (so wall, fall-off and prop logic stays the same) and records the element's own id in
 * `variant` for the places where it differs (surface, banking, colours).
 */
export const FEATURE_ALIASES: Partial<Record<TrackFeature, TrackFeature>> = {
  rim_road: 'cliff_shelf',
  ice_bridge: 'bridge_deck',
  rock_bridge_pair: 'crumbling_bridge',
};

/** Rim Road: tilt (away from the open drop) used when a station gives less than 3 degrees. */
export const RIM_ROAD_DEFAULT_BANK_DEG = 7;

/**
 * Rock Bridge Pair ("Twin Void Spans"): the canyon floor falls away into a bottomless chasm and
 * two natural rock spans carry the track across it. The spans leave the chasm cliff as one deck,
 * peel apart around an open void, and rejoin on rock saddles that sit on pillars rising out of the
 * abyss. In every split run one span has collapsed (a long, unjumpable break), so the driver has
 * to pick the intact span on the saddle before each split. Saddles get shorter and the intact span
 * crumbles narrower run by run, so the weave tightens towards the far cliff. The collapse switches
 * sides every run (seeded first side, deterministic layout per span), so every saddle is a lane change.
 */
export const ROCK_SPAN_ABUT_M = 30;
export const ROCK_SPAN_RAMP_M = 20;
export const ROCK_SPAN_MIN_BREAK_M = 72;
export const ROCK_SPAN_CHASM_MARGIN_M = 7;
export const ROCK_SPAN_CHASM_DEPTH_M = 150;

export interface RockSpanRun {
  /** Split run (track distance from the span start); the spans peel apart / rejoin over the ramps. */
  start: number;
  end: number;
  /** Span (-1 left, 1 right) that has collapsed in this run. */
  doomed: -1 | 1;
  breakStart: number;
  breakEnd: number;
  /** Half width of the open void between the two spans. */
  gapHalf: number;
  /** How far (m) the intact span's outer edge has crumbled in around the break. */
  erode: number;
}

export interface RockSpanLayout {
  len: number;
  runs: RockSpanRun[];
  /** Merged saddles between runs: [startX, endX]. */
  saddles: Array<[number, number]>;
}

export function buildRockSpanLayout(d0: number, len: number): RockSpanLayout {
  const seed = Math.round(d0 * 0.13) + 17;
  const inner = Math.max(60, len - 2 * ROCK_SPAN_ABUT_M);
  const nRuns = Math.max(1, Math.round((inner + 46) / 196));
  const merges: number[] = [];
  for (let k = 0; k < nRuns - 1; k++) {
    const p = nRuns > 2 ? k / (nRuns - 2) : 0;
    merges.push(lerp(56, 40, p) * (0.94 + hash2D(seed + k * 5, 61) * 0.12));
  }
  const mergeSum = merges.reduce((a, b) => a + b, 0);
  const weights: number[] = [];
  for (let k = 0; k < nRuns; k++) weights.push(0.9 + hash2D(seed * 3 + k, 67) * 0.2);
  const wSum = weights.reduce((a, b) => a + b, 0);
  const runTotal = inner - mergeSum;

  const runs: RockSpanRun[] = [];
  const saddles: Array<[number, number]> = [];
  let x = ROCK_SPAN_ABUT_M;
  // Seeded first side, then the collapse swaps sides every run (a forced lane change on each saddle)
  let side: -1 | 1 = hash2D(seed, 31) < 0.5 ? -1 : 1;
  for (let k = 0; k < nRuns; k++) {
    const runLen = (runTotal * weights[k]) / wSum;
    if (k > 0) side = side === 1 ? -1 : 1;
    const p = nRuns > 1 ? k / (nRuns - 1) : 0;
    const usable = runLen - 2 * ROCK_SPAN_RAMP_M;
    const breakLen = Math.min(
      usable - 4,
      Math.max(ROCK_SPAN_MIN_BREAK_M, usable * (0.62 + hash2D(seed * 7 + k, 71) * 0.14))
    );
    const pre = Math.max(0, usable - breakLen) * (0.25 + hash2D(seed * 11 + k, 73) * 0.6);
    const breakStart = x + ROCK_SPAN_RAMP_M + pre;
    runs.push({
      start: x,
      end: x + runLen,
      doomed: side,
      breakStart,
      breakEnd: breakStart + breakLen,
      gapHalf: 3.9 + 0.7 * p,
      erode: 1.8 * p * p,
    });
    x += runLen;
    if (k < nRuns - 1) {
      saddles.push([x, x + merges[k]]);
      x += merges[k];
    }
  }
  return { len, runs, saddles };
}

export function rockSpanRunAt(layout: RockSpanLayout, x: number): RockSpanRun | null {
  for (const run of layout.runs) {
    if (x > run.start && x < run.end) return run;
  }
  return null;
}

/** Half width of the void between the spans at x (0 where they are merged). */
export function rockSpanGapHalf(layout: RockSpanLayout, x: number): number {
  const run = rockSpanRunAt(layout, x);
  if (!run) return 0;
  return (
    run.gapHalf *
    smooth01((x - run.start) / ROCK_SPAN_RAMP_M) *
    smooth01((run.end - x) / ROCK_SPAN_RAMP_M)
  );
}

export function rockSpanPresent(layout: RockSpanLayout, x: number, side: -1 | 1): boolean {
  const run = rockSpanRunAt(layout, x);
  return !(run && side === run.doomed && x >= run.breakStart && x < run.breakEnd);
}

/** Inward crumble (m) of a span's outer edge at x. */
export function rockSpanErode(layout: RockSpanLayout, x: number, side: -1 | 1): number {
  const run = rockSpanRunAt(layout, x);
  if (!run || side === run.doomed || run.erode <= 0) return 0;
  return (
    run.erode *
    smooth01((x - (run.breakStart - 26)) / 26) *
    smooth01((run.breakEnd + 26 - x) / 26)
  );
}


// ---------------------------------------------------------------------------------------------
// Wide-open elements (delta_fan, bowl_arena, dune_sea, island_split, funnel_narrows).
// All of their shape and surface rules live here so the terrain mesh, the props and the pod
// physics read exactly the same values.
// ---------------------------------------------------------------------------------------------

export type WideOpenFeature =
  | 'delta_fan'
  | 'bowl_arena'
  | 'dune_sea'
  | 'island_split'
  | 'funnel_narrows';

export function isWideOpenFeature(f: TrackFeature): f is WideOpenFeature {
  return (
    f === 'delta_fan' ||
    f === 'bowl_arena' ||
    f === 'dune_sea' ||
    f === 'island_split' ||
    f === 'funnel_narrows'
  );
}

/** Bowl Arena: massive sunken oval slalom bowl flanked by tight banked rim bypass lanes. */
export const BOWL_RIM_LANE_M = 11.5;
export const BOWL_DEPTH_M = 10;
export function bowlArenaRadius(spanLen: number): number {
  return Math.max(42, Math.min(130, spanLen * 0.44));
}
export function bowlArenaSemiAxes(spanLen: number): { rx: number; rz: number } {
  const r = bowlArenaRadius(spanLen);
  return { rx: Math.min(spanLen * 0.36, r * 0.96), rz: Math.min(64, Math.max(42, spanLen * 0.18)) };
}

/** Delta Fan: 5 low banks split the floor into 6 channels; firm/wet channels swap every segment. */
export const DELTA_BANKS = 5;
export const DELTA_BANK_H = 1.7;
export const DELTA_GAP_PERIOD_M = 95;
export const DELTA_SURFACE_SEG_M = 190;

/** Island Split: central mesa height; it fills this fraction of the local half-width. */
export const ISLAND_HEIGHT_M = 9;
export const ISLAND_HALF_WIDTH_FRAC = 0.36;
export const ISLAND_LEN_FRAC = 0.4;

/** Funnel Narrows: gate width and where the squeeze starts / ends along the span. */
export const FUNNEL_GATE_WIDTH_M = 22;
export const FUNNEL_SQUEEZE_START = 0.5;
export const FUNNEL_SQUEEZE_END = 0.86;

export const WideTone = {
  Plain: 0,
  Bank: 1,
  WetChannel: 2,
  FirmChannel: 3,
  Dune: 4,
  Bowl: 5,
  Rim: 6,
  IslandTop: 7,
  IslandCliff: 8,
  Chevron: 9,
} as const;
export type WideTone = (typeof WideTone)[keyof typeof WideTone];

export interface WideFloorSample {
  /** Height offset above the slice center (before banking). */
  h: number;
  tone: WideTone;
  /** 0..1 shade within the tone (dune crest, bank height, crack line...). */
  shade: number;
  drag: number;
  /** Optional quadratic drag multiplier override (defaults to fast-lane scaling when drag < 1). */
  quadDrag?: number;
  grip: number;
  /** Optional passive engine cooling rate in %/s. */
  coolRate?: number;
}

export function deltaBankPos(k: number, halfW: number, x: number): number {
  return halfW * ((k / (DELTA_BANKS + 1)) * 2 - 1) * 0.92 + Math.sin(x * 0.017 + k * 1.9) * halfW * 0.05;
}

/** Island Split mesa half-width at `a` meters from the span midpoint (0 outside the mesa). */
export function islandHalfWidth(a: number, spanLen: number, halfW: number): number {
  const la = spanLen * ISLAND_LEN_FRAC;
  const t = a / (la * 1.06);
  const k = 1 - t * t * t * t;
  return k <= 0 ? 0 : halfW * ISLAND_HALF_WIDTH_FRAC * Math.sqrt(k);
}

/** Island Split mesa top height at `a` (front ramp, flat top, sharp back lip). */
export function islandTopHeight(a: number, spanLen: number): number {
  const la = spanLen * ISLAND_LEN_FRAC;
  if (a < -la || a > la) return 0;
  const rampLen = la * 0.62;
  const front = smooth01((a + la) / rampLen);
  const back = 1 - smooth01((a - (la - 8)) / 5);
  return ISLAND_HEIGHT_M * Math.min(front, back);
}

/** Island Split mesa height at a point, including the steep side faces. */
export function islandHeightAt(a: number, d: number, spanLen: number, halfW: number): number {
  const iw = islandHalfWidth(a, spanLen, halfW);
  if (iw <= 0) return 0;
  const top = islandTopHeight(a, spanLen);
  // Steep cliff faces only where the rock skirt (obstacles) guards them; the low front part of
  // the ramp gets gentle side slopes so crossing it at an angle never acts as a kicker.
  const faceW = lerp(9, 3.5, smooth01((top - 1.6) / 0.8));
  const lat = 1 - smooth01((Math.abs(d) - (iw - faceW)) / faceW);
  return top * lat;
}

/**
 * Floor height and surface of a wide-open element at track distance `dist` and lateral offset `d`.
 * `halfW` is the local floor half-width; span extent comes from the slice.
 */
export function sampleWideFloor(slice: SampledSlice, dist: number, d: number, halfW: number): WideFloorSample {
  const d0 = slice.featSpanStart ?? slice.distance;
  const d1 = slice.featSpanEnd ?? slice.distance;
  const len = Math.max(1, d1 - d0);
  const x = Math.min(len, Math.max(0, dist - d0));
  const p = x / len;
  const fade = smooth01(Math.min(x, len - x) / 24);
  const u = Math.min(1, Math.abs(d) / Math.max(1, halfW));
  const out: WideFloorSample = { h: u * u * 0.6, tone: WideTone.Plain as WideTone, shade: 0, drag: 1, grip: 1 };

  switch (slice.feature) {
    case 'delta_fan': {
      let nearest = Infinity;
      let nearestK = 0;
      let channel = 0;
      for (let k = 1; k <= DELTA_BANKS; k++) {
        const bp = deltaBankPos(k, halfW, x);
        if (d > bp) channel = k;
        const dd = Math.abs(d - bp);
        if (dd < nearest) {
          nearest = dd;
          nearestK = k;
        }
      }
      // Each bank is broken by a ~20m gap every 95m (staggered per bank) to switch channels
      const gl = (((x + nearestK * 37) % DELTA_GAP_PERIOD_M) + DELTA_GAP_PERIOD_M) % DELTA_GAP_PERIOD_M;
      const gapDist = Math.min(gl, DELTA_GAP_PERIOD_M - gl);
      const bankOn = smooth01((gapDist - 8) / 6);
      const bankH = DELTA_BANK_H * fade * bankOn * Math.exp(-Math.pow(nearest / 3.0, 2));
      const dip = -0.75 * fade * smooth01(nearest / 7);
      out.h = u * u * 0.5 + bankH + dip;
      // Two firm channels per segment, the rest are wet silt; the fast pair changes each segment
      const seg = Math.floor(x / DELTA_SURFACE_SEG_M);
      const firmA = Math.floor(hash2D(seg * 3 + 1, 5) * (DELTA_BANKS + 1));
      const firmB = (firmA + 2 + Math.floor(hash2D(seg * 5 + 2, 9) * 3)) % (DELTA_BANKS + 1);
      const firm = fade < 0.5 || channel === firmA || channel === firmB;
      if (bankH > 0.5) {
        out.tone = WideTone.Bank;
        out.shade = bankH / DELTA_BANK_H;
      } else {
        out.tone = firm ? WideTone.FirmChannel : WideTone.WetChannel;
        out.shade = smooth01(nearest / 7);
        out.drag = firm ? 0.8 : 1.75;
        if (firm) out.quadDrag = 0.78;
        out.grip = firm ? 1.05 : 0.78;
        out.coolRate = firm ? 0 : 5.0;
      }
      break;
    }
    case 'dune_sea': {
      // Snaking longitudinal dune crests (firm, wind-packed) with soft sand valleys between them
      const snake = 1.6 * Math.sin(x * 0.012) + 0.8 * Math.sin(x * 0.031 + 1.0);
      const phi = (d * 2 * Math.PI) / 46 + snake;
      const crestT = 0.5 + 0.5 * Math.cos(phi);
      const ridge = 4.2 * Math.pow(crestT, 1.5);
      const swell = 0.9 * Math.sin(x * 0.05 + d * 0.02);
      out.h = u * u * 0.6 + fade * (ridge + swell);
      out.tone = WideTone.Dune;
      out.shade = crestT;
      const firm = smooth01((crestT - 0.55) / 0.3);
      out.drag = lerp(1.68, 0.92, firm * fade + (1 - fade));
      out.grip = lerp(0.75, 1.0, firm * fade + (1 - fade));
      break;
    }
    case 'bowl_arena': {
      const { rx, rz } = bowlArenaSemiAxes(len);
      const a = x - len * 0.5;
      const rr = Math.hypot(a / rx, d / rz);
      const avgR = (rx + rz) * 0.5;
      let h = u * u * 1.0;
      if (rr < 1) {
        const k = 1 - rr * rr;
        h -= BOWL_DEPTH_M * k * k;
      } else {
        // Gentle inward banking along the outer rim lane so pods hold it flat-out at 380+ km/h
        const rimT = smooth01((rr - 1.0) / 0.65);
        h += rimT * 1.4 * fade;
      }
      const lip = Math.exp(-Math.pow(((rr - 1) * avgR) / 5, 2));
      h += lip * 0.45;
      out.h = h;
      if (rr < 0.97) {
        out.tone = WideTone.Bowl;
        out.shade = rr;
        out.drag = 1.04;
      } else {
        out.tone = WideTone.Rim;
        out.shade = lip;
        out.drag = 0.94;
        out.grip = 1.48;
      }
      break;
    }
    case 'island_split': {
      const a = x - len * 0.5;
      const ih = islandHeightAt(a, d, len, halfW);
      out.h = u * u * 0.6 + ih;
      if (ih > 0.4) {
        const top = islandTopHeight(a, len);
        const onFace = ih < top - 0.6;
        out.tone = onFace ? WideTone.IslandCliff : WideTone.IslandTop;
        out.shade = top / ISLAND_HEIGHT_M;
      }
      break;
    }
    case 'funnel_narrows': {
      // Shallow V in the wide part so pods drift to the middle; chevrons point at the gate
      const wide = 1 - smooth01((p - FUNNEL_SQUEEZE_START) / (FUNNEL_SQUEEZE_END - FUNNEL_SQUEEZE_START));
      out.h = u * u * (0.5 + 2.4 * wide * fade);
      const chev = Math.floor((x + Math.abs(d) * 0.8) / 12) % 2 === 0;
      if (u > 0.7 && chev) out.tone = WideTone.Chevron;
      break;
    }
  }
  return out;
}

/** Surface drag/grip/cooling multipliers for a pod on a wide-open element (1/1/0 elsewhere). */
export function getWideOpenSurface(
  slice: SampledSlice,
  lateral: number,
  along: number
): { drag: number; quadDrag?: number; grip: number; coolRate: number } {
  if (!isWideOpenFeature(slice.feature)) return { drag: 1, grip: 1, coolRate: 0 };
  const s = sampleWideFloor(slice, slice.distance + along, lateral, slice.canyonWidth * 0.5);
  return { drag: s.drag, quadDrag: s.quadDrag, grip: s.grip, coolRate: s.coolRate ?? 0 };
}

/** Funnel Narrows corridor width at fraction `p` of the span. */
export function funnelWidth(baseWidth: number, p: number): number {
  const t = smooth01((p - FUNNEL_SQUEEZE_START) / (FUNNEL_SQUEEZE_END - FUNNEL_SQUEEZE_START));
  return lerp(baseWidth, Math.min(baseWidth, FUNNEL_GATE_WIDTH_M), t);
}
