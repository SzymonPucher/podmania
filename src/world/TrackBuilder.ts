import * as THREE from 'three';
import type {
  GroundSample,
  MapBiome,
  MapDefinition,
  TrackFeature,
  TrackForkDef,
  TrackStationDef,
} from '../types';
import { getForkRouteColor, POD_CONFIG } from '../pod/PodConfig';
import { getTerrainLabel } from '../maps/dev/terrainCatalog';
import {
  ASYM_FORK_DIVIDER_X,
  BIOME_PALETTES,
  getBiomeGravelColor,
  getBiomeGroundTextures,
  getBlackIceTextures,
  getFloatingRockTextures,
  getIonConduitCenter,
  getIonConduitTextures,
  getLunarCraterSample,
  getObsidianGlassTextures,
  getRacingRibbonTextures,
  getSiltRibbonCenter,
  getStoneGateTextures,
  getThermalStreamCenter,
  HAZARD_CORE_U,
  ION_CONDUIT_HALF_WIDTH,
  SILT_RIBBON_HALF_WIDTH,
  THERMAL_STREAM_HALF_WIDTH,
  TRACK_FEATURE_COLORS,
} from './BiomeTextures';

export interface SampledSlice {
  distance: number;
  center: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  canyonWidth: number;
  wallHeight: number;
  bankingRad: number;
  feature: TrackFeature;
  voidGapLengthM?: number;
  terraceHeight?: number;
  stepOffset?: number;
  windDir?: number;
  /** `cliff_shelf` / `rim_road`: +1 = open drop on the right (+right) side, -1 = on the left. */
  shelfOpenSign?: number;
  /** `kicker_ramp`: meters from the start of the contiguous kicker span. */
  kickerX?: number;
  /** Generic contiguous-span extent (track distance) for newer span-based features. */
  featSpanStart?: number;
  featSpanEnd?: number;
  /** `+1/-1` side indicator (inside of bend for `split_grip_curve`, `magma_wall_bend`). */
  featSign?: number;
  /** Wide terrain elements: configurable entrance/exit lateral offset fractions (`-1..+1`). */
  entryOffsetFrac?: number;
  exitOffsetFrac?: number;
  /** `cave_mouth_jump`: phase along the jump (`ramp` | `gap` | `cave`) and track distance of the cave portal. */
  caveJumpPhase?: 'ramp' | 'gap' | 'cave';
  caveJumpMouthDist?: number;
  /**
   * Split-route forks: side (+1 = +right, -1 = -right) facing the other route, and the gap in
   * meters between the two routes' floor edges (<= 0 where the floors still overlap).
   * Only set on slices of maps that have `forks`.
   */
  forkInnerSign?: number;
  forkGap?: number;
  /** How far (m) this route's island-side wall reaches out past the floor edge. */
  forkReach?: number;
  /** The other route of the fork this slice runs alongside. */
  forkPartner?: TrackBuilder;
  /** Set when `feature` is the base feature a newer element reuses (see FEATURE_ALIASES): the element's own id. */
  variant?: TrackFeature;
  /**
   * World Y of the top of the visible canyon wall face on the left (-right) / right side, taken
   * from the built terrain mesh. The wall hitbox only reaches this high.
   */
  wallTopL?: number;
  wallTopR?: number;
}

/** Split-route forks: how far (m) a canyon wall normally reaches out past the floor edge. */
const FORK_WALL_REACH_M = 68;
/** Split-route forks: routes farther apart than this (floor edge to floor edge) keep normal walls. */
const FORK_MAX_GAP_M = FORK_WALL_REACH_M * 2 + 40;
/** Kicker Rollers: one kicker every this many meters (flat run, then a low kicker lip). */
const KICKER_ROLLER_UNIT_M = 210;
const KICKER_ROLLER_LIP_LEN_M = 26;
const KICKER_ROLLER_LIP_H_M = 1.6;
/** Glide Valley: launch lip, then a deep valley, then a landing deck. */
const GLIDE_LIP_LEN_M = 34;
const GLIDE_LIP_H_M = 3.4;
const GLIDE_VALLEY_DEPTH_M = 22;
const GLIDE_DECK_DROP_M = 6;
/** Kill zone depth below the lowest point of the track (general rule for every map). */
export const KILL_ZONE_DEPTH_M = 100;
/**
 * Canyon wall hitbox: a vertical face at the floor edge that only reaches the top of the visible
 * wall face (the first ~24m of rock outward from the floor edge, see the terrain wall profile).
 */
const WALL_FACE_PROFILE_DEPTH_M = 26;
/** A body clears the wall once its underside (this far below its center) is above the wall top. */
const WALL_HITBOX_UNDERSIDE_M = 1.0;
/**
 * A body this far (m) past the wall face got there over the top of the wall, so it is outside the
 * canyon (on the rim or the wall slope) and the face must not snap it back inside.
 */
const WALL_HITBOX_SLAB_DEPTH_M = 2.5;
/** A section counts as "track below" only if it is at least this far under the one fallen off. */
const LOWER_TRACK_MIN_DROP_M = 8;
/** `banked_corkscrew`: inward bank used when a station gives less than 5 degrees. */
const CORKSCREW_DEFAULT_BANK_DEG = 28;
/** Meters from the start of the glide span to the landing deck (a top-speed stock jump barely makes it). */
const GLIDE_DECK_START_M = 340;

function glideDeckStart(len: number): number {
  return Math.min(len * 0.8, GLIDE_DECK_START_M);
}

/** Kicker Rollers floor height above the span base at `x` meters into the span. */
function kickerRollerHeight(x: number, len: number): number {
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
const GAP_RAMP_LEN_M = 40;
const GAP_RAMP_TAKEOFF_SLOPE = 0.14;

function gapRampHeight(x: number, len: number): number {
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
function glideValleyHeight(x: number, len: number): number {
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
function oneSideOpenSign(s: SampledSlice): number {
  if (s.feature === 'cliff_shelf') return s.shelfOpenSign ?? 1;
  return 0;
}

/** Ski-Jump Kicker lip geometry (meters). */
const KICKER_LIP_LENGTH_M = 24;
const KICKER_LIP_HEIGHT_M = 4.2;

/** Barrier Hurdle: low horizontal obstacle wall height (jumpable via kicker ramp). */
const BARRIER_HURDLE_HEIGHT_M = 4.6;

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
 * Surges deterministically by track distance (52..92 m/s^2, avg 72 m/s^2) so players must crab into the gale.
 */
export function getCrosswindAccel(slice: SampledSlice): number {
  if (slice.feature !== 'crosswind_zone') return 0;
  const dir = slice.windDir ?? 1;
  return dir * (72.0 + 20.0 * Math.sin(slice.distance * 0.028));
}

/** True on bottomless void-gap slices (original `void_gap` or the chasm of `cave_mouth_jump`). */
function isVoidSlice(s: SampledSlice): boolean {
  return s.feature === 'void_gap' || s.caveJumpPhase === 'gap';
}

/**
 * Expert Cave-Mouth Jump: approach + concave takeoff ramp -> bottomless chasm -> enclosed cave
 * punched into a sheer cliff face. Tuned so pods must hit the lip in a precise ~230-270 km/h
 * window: too slow slams into the cliff below the mouth, too fast slams into the cliff brow above.
 */
const CAVE_JUMP_RAMP_START_M = 34;
const CAVE_JUMP_RAMP_LEN_M = 32;
const CAVE_JUMP_LIP_H_M = 4.5;
const CAVE_JUMP_GAP_LEN_M = 90;
const CAVE_JUMP_MOUTH_H_M = 8.4;

/** Low-Overhang Gate: crest length, peak height, and tight ceiling clearance (wrecks on impact). */
const OVERHANG_CREST_MAX_LEN_M = 84;
const OVERHANG_CREST_H_M = 3.9;
const OVERHANG_CEILING_CLEARANCE_M = 7.9;

/** Walled Chicane: curved S-chicane wave period, corridor half-width, lateral swing, and steep 20m walls. */
const CHICANE_APRON_PERIOD_M = 170;
const CHICANE_APRON_HALF_W = 7.0;
const CHICANE_APRON_SWING_M = 16.0;
const CHICANE_APRON_WALL_HEIGHT_M = 20.0;

/**
 * Precision Narrows (Hard/Expert): wide empty canyon opening closing sharply into a very slim
 * normal track section of exactly pod width (4.2m) + 2.0m = 6.2m (±3.1m), followed immediately
 * by the next normal canyon section.
 */
export const PRECISION_GATE_OPEN_HALF_W = POD_CONFIG.wallCollisionRadius + 1.0;
const PRECISION_GATE_SLIM_LEN_M = 40.0;
const PRECISION_GATE_CLOSE_LEN_M = 12.0;

/**
 * Newer elements that ride on an existing element's geometry and rules. The slice keeps the base
 * `feature` (so wall, fall-off and prop logic stays the same) and records the element's own id in
 * `variant` for the places where it differs (surface, banking, colours).
 */
const FEATURE_ALIASES: Partial<Record<TrackFeature, TrackFeature>> = {
  rim_road: 'cliff_shelf',
  ice_bridge: 'bridge_deck',
  rock_bridge_pair: 'crumbling_bridge',
};

/** Rim Road: tilt (away from the open drop) used when a station gives less than 3 degrees. */
const RIM_ROAD_DEFAULT_BANK_DEG = 7;

/**
 * Rock Bridge Pair ("Twin Void Spans"): the canyon floor falls away into a bottomless chasm and
 * two natural rock spans carry the track across it. The spans leave the chasm cliff as one deck,
 * peel apart around an open void, and rejoin on rock saddles that sit on pillars rising out of the
 * abyss. In every split run one span has collapsed (a long, unjumpable break), so the driver has
 * to pick the intact span on the saddle before each split. Saddles get shorter and the intact span
 * crumbles narrower run by run, so the weave tightens towards the far cliff. The collapse switches
 * sides every run (seeded first side, deterministic layout per span), so every saddle is a lane change.
 */
const ROCK_SPAN_ABUT_M = 30;
const ROCK_SPAN_RAMP_M = 20;
const ROCK_SPAN_MIN_BREAK_M = 72;
const ROCK_SPAN_CHASM_MARGIN_M = 7;
const ROCK_SPAN_CHASM_DEPTH_M = 150;

interface RockSpanRun {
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

interface RockSpanLayout {
  len: number;
  runs: RockSpanRun[];
  /** Merged saddles between runs: [startX, endX]. */
  saddles: Array<[number, number]>;
}

function buildRockSpanLayout(d0: number, len: number): RockSpanLayout {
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

function rockSpanRunAt(layout: RockSpanLayout, x: number): RockSpanRun | null {
  for (const run of layout.runs) {
    if (x > run.start && x < run.end) return run;
  }
  return null;
}

/** Half width of the void between the spans at x (0 where they are merged). */
function rockSpanGapHalf(layout: RockSpanLayout, x: number): number {
  const run = rockSpanRunAt(layout, x);
  if (!run) return 0;
  return (
    run.gapHalf *
    smooth01((x - run.start) / ROCK_SPAN_RAMP_M) *
    smooth01((run.end - x) / ROCK_SPAN_RAMP_M)
  );
}

function rockSpanPresent(layout: RockSpanLayout, x: number, side: -1 | 1): boolean {
  const run = rockSpanRunAt(layout, x);
  return !(run && side === run.doomed && x >= run.breakStart && x < run.breakEnd);
}

/** Inward crumble (m) of a span's outer edge at x. */
function rockSpanErode(layout: RockSpanLayout, x: number, side: -1 | 1): number {
  const run = rockSpanRunAt(layout, x);
  if (!run || side === run.doomed || run.erode <= 0) return 0;
  return (
    run.erode *
    smooth01((x - (run.breakStart - 26)) / 26) *
    smooth01((run.breakEnd + 26 - x) / 26)
  );
}

function smooth01(t: number): number {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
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
const BOWL_RIM_LANE_M = 11.5;
const BOWL_DEPTH_M = 10;
export function bowlArenaRadius(spanLen: number): number {
  return Math.max(42, Math.min(130, spanLen * 0.44));
}
function bowlArenaSemiAxes(spanLen: number): { rx: number; rz: number } {
  const r = bowlArenaRadius(spanLen);
  return { rx: Math.min(spanLen * 0.36, r * 0.96), rz: Math.min(64, Math.max(42, spanLen * 0.18)) };
}

/** Delta Fan: 5 low banks split the floor into 6 channels; firm/wet channels swap every segment. */
const DELTA_BANKS = 5;
const DELTA_BANK_H = 1.7;
const DELTA_GAP_PERIOD_M = 95;
const DELTA_SURFACE_SEG_M = 190;

/** Island Split: central mesa height; it fills this fraction of the local half-width. */
export const ISLAND_HEIGHT_M = 9;
const ISLAND_HALF_WIDTH_FRAC = 0.36;
const ISLAND_LEN_FRAC = 0.4;

/** Funnel Narrows: gate width and where the squeeze starts / ends along the span. */
const FUNNEL_GATE_WIDTH_M = 22;
const FUNNEL_SQUEEZE_START = 0.5;
const FUNNEL_SQUEEZE_END = 0.86;

const WideTone = {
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
type WideTone = (typeof WideTone)[keyof typeof WideTone];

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

function deltaBankPos(k: number, halfW: number, x: number): number {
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
function islandTopHeight(a: number, spanLen: number): number {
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
function funnelWidth(baseWidth: number, p: number): number {
  const t = smooth01((p - FUNNEL_SQUEEZE_START) / (FUNNEL_SQUEEZE_END - FUNNEL_SQUEEZE_START));
  return lerp(baseWidth, Math.min(baseWidth, FUNNEL_GATE_WIDTH_M), t);
}

export interface CheckpointMarkerData {
  index: number;
  position: THREE.Vector3;
  tangent: THREE.Vector3;
  canyonWidth: number;
  distance: number;
  isFinish: boolean;
  name?: string;
  feature?: TrackFeature;
}

export type WallCollisionMode =
  | 'none'
  | 'slide'
  | 'glance_bounce'
  | 'heavy_bounce'
  | 'ceiling';

export interface WallCollisionOptions {
  dt?: number;
  usePodPhysics?: boolean;
  bounceCooldownActive?: boolean;
  glanceMaxAngleDeg?: number;
  glanceBounceAngleRatio?: number;
  slideMaxAngleDeg?: number;
  slideMinNormalSpeedMs?: number;
  slideFrictionPerSec?: number;
  heavyDamping?: number;
  heavyRestitution?: number;
  /**
   * How far (m) past the wall face a point still counts as touching it; deeper points are treated
   * as outside the canyon. Defaults to `WALL_HITBOX_SLAB_DEPTH_M`; the chase camera passes
   * `Infinity` so it is always kept out of the rock below the wall top.
   */
  wallSlabDepthM?: number;
}

export interface WallCollisionResult {
  hitWall: boolean;
  hitKind: 'none' | 'wall' | 'object';
  hitMode: WallCollisionMode;
  hitPan: number;
  impactSpeed: number;
  impactAngleRad: number;
  tangentialSpeed: number;
  wallNormalX: number;
  wallNormalZ: number;
  wallSign: number;
  headOnWreck: boolean;
}

interface Tri2D {
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
  cx: number;
  cy: number;
  cz: number;
  nx: number;
  ny: number;
  nz: number;
}

interface Obstacle {
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
}

interface CrystalAnchor {
  pos: THREE.Vector3;
  color: THREE.Color;
}

const CELL_SIZE = 8;
const SLICE_CELL_SIZE = 48;
const SLICE_GRID_PAD = 64;
const OBSTACLE_CELL_SIZE = 16;
const CHUNK_SLICES = 48;
const MAX_CAVE_LIGHTS = 4;

function packCellKey(cx: number, cz: number): number {
  return (cx + 32768) * 65536 + (cz + 32768);
}

function hash2D(x: number, z: number): number {
  const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

function valueNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  const a = hash2D(ix, iz);
  const b = hash2D(ix + 1, iz);
  const c = hash2D(ix, iz + 1);
  const d = hash2D(ix + 1, iz + 1);

  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm2D(x: number, z: number): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 3; i++) {
    sum += amp * (valueNoise2D(x * freq, z * freq) * 2 - 1);
    freq *= 2.07;
    amp *= 0.5;
  }
  return sum;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export class TrackBuilder {
  public readonly group = new THREE.Group();
  public readonly slices: SampledSlice[] = [];
  public readonly checkpoints: CheckpointMarkerData[] = [];
  public readonly startSlice!: SampledSlice;
  public readonly totalLength: number;
  public readonly biome: MapBiome;
  public readonly isLoop: boolean;
  private readonly sliceStepM: number;
  /** Split-route forks: the other route of each fork (empty for maps without forks). */
  public readonly branches: TrackBuilder[] = [];
  /** Set on a branch route: the fork it belongs to. */
  public forkDef: TrackForkDef | null = null;
  /**
   * Kill zone: a flat, invisible plane KILL_ZONE_DEPTH_M below the lowest point of the track
   * (all routes). Any pod below it is wrecked. Set on the main track once every route exists.
   */
  public killPlaneY = -Infinity;
  /** Squared distance metric of the last findNearestSliceIndex() call. */
  private lastNearestD2 = 0;
  /** Parent main track when this TrackBuilder represents a split-route fork branch. */
  private readonly parentTrack: TrackBuilder | null = null;
  /** Temporary reference to built terrain vertex positions for fork prow height queries. */
  private terrainMeshPositions: Float32Array | null = null;

  private readonly groundGrid = new Map<number, Tri2D[]>();
  private readonly ceilingGrid = new Map<number, Tri2D[]>();
  private readonly rampGrid = new Map<number, Tri2D[]>();
  private readonly sliceGrid = new Map<number, number[]>();
  private readonly obstacleGrid = new Map<number, number[]>();
  private readonly obstacles: Obstacle[] = [];
  /** Rock Bridge Pair layouts, keyed by the span's start distance. */
  private readonly rockSpanLayouts = new Map<number, RockSpanLayout>();

  private readonly caveAnchors: CrystalAnchor[] = [];
  private readonly caveLights: THREE.PointLight[] = [];
  private readonly animatedShaderMaterials: THREE.ShaderMaterial[] = [];
  private readonly disposableGeometries: THREE.BufferGeometry[] = [];
  private readonly disposableMaterials: THREE.Material[] = [];

  private readonly dummyObj = new THREE.Object3D();
  private readonly tmpCol = new THREE.Color();

  // Reusable scratch arrays for finding nearest cave lights without per-frame allocations
  private readonly nearestLightIdx = new Int32Array(MAX_CAVE_LIGHTS);
  private readonly nearestLightDistSq = new Float64Array(MAX_CAVE_LIGHTS);

  /**
   * @param branchOf set only when building the second route of a split-route fork: the slices
   *   are built here, and the parent track finishes the meshes once both routes exist.
   * @param branchGuides optional prev/next main-track positions so a branch's Catmull-Rom tangents
   *   leave and rejoin the main track smoothly without corner kinks at the fork mouth/merge.
   */
  constructor(
    map: MapDefinition,
    branchOf?: TrackBuilder,
    branchGuides?: {
      prevPos?: [number, number, number];
      nextPos?: [number, number, number];
    }
  ) {
    this.biome = map.biome ?? 'desert';
    this.isLoop = Boolean(map.isLoop);
    this.parentTrack = branchOf ?? null;

    const hasPrevGuide = !this.isLoop && Boolean(branchGuides?.prevPos);
    const hasNextGuide = !this.isLoop && Boolean(branchGuides?.nextPos);
    const curvePoints: THREE.Vector3[] = [];
    if (hasPrevGuide && branchGuides?.prevPos) {
      curvePoints.push(new THREE.Vector3(...branchGuides.prevPos));
    }
    for (const s of map.stations) {
      curvePoints.push(new THREE.Vector3(...s.pos));
    }
    if (hasNextGuide && branchGuides?.nextPos) {
      curvePoints.push(new THREE.Vector3(...branchGuides.nextPos));
    }

    const curve = new THREE.CatmullRomCurve3(curvePoints, this.isLoop, 'catmullrom', 0.35);
    // High arc-length LUT resolution so feature & checkpoint alignment stays sub-meter accurate on long tracks
    curve.arcLengthDivisions = Math.max(400, curvePoints.length * 12);

    let approxLen: number;
    let numSlices: number;

    if (hasPrevGuide || hasNextGuide) {
      // Sample strictly over [tStart, tEnd] (from `fromStation` to `toStation`) while inheriting
      // smooth incoming/outgoing tangents from the guide points.
      const totalSegs = curvePoints.length - 1;
      const tStart = hasPrevGuide ? 1 / totalSegs : 0;
      const tEnd = hasNextGuide ? (totalSegs - 1) / totalSegs : 1;
      const lutSteps = Math.max(400, map.stations.length * 40);
      const cumLen = new Float64Array(lutSteps + 1);
      const prevPt = curve.getPoint(tStart);
      const curPt = new THREE.Vector3();
      for (let k = 1; k <= lutSteps; k++) {
        const t = tStart + ((tEnd - tStart) * k) / lutSteps;
        curve.getPoint(t, curPt);
        cumLen[k] = cumLen[k - 1] + curPt.distanceTo(prevPt);
        prevPt.copy(curPt);
      }
      approxLen = Math.max(1, cumLen[lutSteps]);
      const stepM = approxLen > 6000 ? 4.8 : 4.0;
      numSlices = Math.max(120, Math.round(approxLen / stepM));
      this.totalLength = approxLen;
      this.sliceStepM = approxLen / numSlices;

      let lutCursor = 0;
      for (let i = 0; i <= numSlices; i++) {
        const u = i / numSlices;
        const targetDist = u * approxLen;
        while (lutCursor < lutSteps - 1 && cumLen[lutCursor + 1] < targetDist) {
          lutCursor++;
        }
        const segD = Math.max(1e-6, cumLen[lutCursor + 1] - cumLen[lutCursor]);
        const frac = THREE.MathUtils.clamp((targetDist - cumLen[lutCursor]) / segD, 0, 1);
        const tLocal = (lutCursor + frac) / lutSteps;
        const tCurve = tStart + (tEnd - tStart) * tLocal;
        const center = curve.getPoint(tCurve);
        const tangent = curve.getTangent(tCurve).normalize();
        const horizTan = new THREE.Vector3(tangent.x, 0, tangent.z).normalize();
        const right = new THREE.Vector3(-horizTan.z, 0, horizTan.x).normalize();
        const stationProps = this.interpolateStationProps(map.stations, tLocal);

        this.slices.push({
          distance: targetDist,
          center,
          tangent,
          right,
          canyonWidth: stationProps.canyonWidth,
          wallHeight: stationProps.wallHeight,
          bankingRad: THREE.MathUtils.degToRad(stationProps.bankingDeg),
          feature: FEATURE_ALIASES[stationProps.feature] ?? stationProps.feature,
          ...(FEATURE_ALIASES[stationProps.feature] ? { variant: stationProps.feature } : {}),
          voidGapLengthM: stationProps.voidGapLengthM,
          ...(stationProps.windDir !== undefined ? { windDir: stationProps.windDir } : {}),
          ...(stationProps.entryOffsetFrac !== undefined ? { entryOffsetFrac: stationProps.entryOffsetFrac } : {}),
          ...(stationProps.exitOffsetFrac !== undefined ? { exitOffsetFrac: stationProps.exitOffsetFrac } : {}),
          ...(stationProps.feature === 'cliff_shelf'
            ? { shelfOpenSign: stationProps.shelfOpenSide === 'left' ? -1 : 1 }
            : {}),
        });
      }
    } else {
      approxLen = curve.getLength();
      const stepM = approxLen > 6000 ? 4.8 : 4.0;
      numSlices = Math.max(120, Math.round(approxLen / stepM));
      this.totalLength = approxLen;
      this.sliceStepM = approxLen / numSlices;

      // Sample spline slices
      for (let i = 0; i <= numSlices; i++) {
        const u = i / numSlices;
        const uSample = this.isLoop && i === numSlices ? 0 : u;
        const center = curve.getPointAt(uSample);
        const tangent = curve.getTangentAt(uSample).normalize();
        const horizTan = new THREE.Vector3(tangent.x, 0, tangent.z).normalize();
        const right = new THREE.Vector3(-horizTan.z, 0, horizTan.x).normalize();

        // Map arc-length fraction uSample back to uniform spline parameter tCurve so station features
        // never drift off their intended geometry on tracks with variable station spacing (e.g. Starlight).
        const tCurve = curve.getUtoTmapping(uSample, uSample * approxLen);
        const stationProps = this.interpolateStationProps(map.stations, tCurve);

        this.slices.push({
          distance: u * approxLen,
          center,
          tangent,
          right,
          canyonWidth: stationProps.canyonWidth,
          wallHeight: stationProps.wallHeight,
          bankingRad: THREE.MathUtils.degToRad(stationProps.bankingDeg),
          feature: FEATURE_ALIASES[stationProps.feature] ?? stationProps.feature,
          ...(FEATURE_ALIASES[stationProps.feature] ? { variant: stationProps.feature } : {}),
          voidGapLengthM: stationProps.voidGapLengthM,
          ...(stationProps.windDir !== undefined ? { windDir: stationProps.windDir } : {}),
          ...(stationProps.entryOffsetFrac !== undefined ? { entryOffsetFrac: stationProps.entryOffsetFrac } : {}),
          ...(stationProps.exitOffsetFrac !== undefined ? { exitOffsetFrac: stationProps.exitOffsetFrac } : {}),
          ...(stationProps.feature === 'cliff_shelf'
            ? { shelfOpenSign: stationProps.shelfOpenSide === 'left' ? -1 : 1 }
            : {}),
        });
      }
    }

    this.computeFeatureProfiles();
    this.buildSliceSpatialGrid();
    this.startSlice = this.slices[2];
    if (branchOf) return;
    this.buildCheckpointList(map.stations, curve, approxLen);
    if (map.forks && map.forks.length > 0) {
      this.buildForkBranches(map, map.forks);
    }
    this.killPlaneY = this.computeKillPlaneY();
    this.finishBuild();
    if (this.branches.length > 0) {
      this.buildForkPylons();
      this.buildForkChasmFloor();
      this.terrainMeshPositions = null;
      for (const b of this.branches) b.terrainMeshPositions = null;
    }
  }

  private finishBuild(): void {
    this.buildTerrainMesh();
    this.buildCaveCeilings();
    this.initCaveLightPool();
    this.buildFeatureProps();
    this.buildDecorativeProps();
  }

  /** Split-route forks: builds the second route of each fork and marks where the routes meet. */
  private buildForkBranches(map: MapDefinition, forks: TrackForkDef[]): void {
    for (const fork of forks) {
      const from = map.stations[fork.fromStation];
      const to = map.stations[fork.toStation];
      const prevStation = fork.fromStation > 0 ? map.stations[fork.fromStation - 1] : undefined;
      const nextStation =
        fork.toStation + 1 < map.stations.length ? map.stations[fork.toStation + 1] : undefined;
      const stations: TrackStationDef[] = [
        { ...from, feature: 'fork_mouth', checkpoint: false },
        ...fork.stations.map((st) => ({ ...st, checkpoint: false })),
        { ...to, feature: 'fork_mouth', checkpoint: false },
      ];
      const branch = new TrackBuilder(
        { ...map, isLoop: false, laps: undefined, forks: undefined, stations },
        this,
        { prevPos: prevStation?.pos, nextPos: nextStation?.pos }
      );
      branch.forkDef = fork;
      this.branches.push(branch);

      // Which side of the main track the branch runs on (seen from the main track)
      const mid = branch.slices[Math.floor(branch.slices.length / 2)];
      const mainNear = this.slices[this.findNearestSliceIndex(mid.center.x, mid.center.z, mid.center.y)];
      const branchSide =
        Math.sign(
          (mid.center.x - mainNear.center.x) * mainNear.right.x +
            (mid.center.z - mainNear.center.z) * mainNear.right.z
        ) || 1;
      const fromSlice = this.slices[this.findNearestSliceIndex(from.pos[0], from.pos[2], from.pos[1])];
      const toSlice = this.slices[this.findNearestSliceIndex(to.pos[0], to.pos[2], to.pos[1])];
      this.markForkPartner(branch, branchSide, fromSlice.distance - 55, toSlice.distance + 55);
      branch.markForkPartner(this, -branchSide);
    }
    this.computeForkReach();
    for (const branch of this.branches) branch.computeForkReach();
    for (const branch of this.branches) {
      branch.finishBuild();
      this.group.add(branch.group);
    }
  }

  /**
   * Marks every slice that runs alongside `other` with the side facing it and the gap between
   * the two floors, so the walls between the routes form one rock island instead of two
   * canyon walls cutting through each other's floor.
   */
  private markForkPartner(
    other: TrackBuilder,
    defaultSign: number,
    distMin?: number,
    distMax?: number
  ): void {
    const os = other.slices;
    const isBranch = this.parentTrack !== null;
    for (const s of this.slices) {
      if (distMin !== undefined && (s.distance < distMin || s.distance > distMax!)) continue;
      let best = 0;
      let bestD2 = Infinity;
      for (let k = 0; k < os.length; k++) {
        const dx = os[k].center.x - s.center.x;
        const dz = os[k].center.z - s.center.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2) {
          bestD2 = d2;
          best = k;
        }
      }
      const o = os[best];
      const along = (s.center.x - o.center.x) * o.tangent.x + (s.center.z - o.center.z) * o.tangent.z;
      // On main track, allow a generous 35m buffer before the split and after the merge so
      // approaching/departing walls open smoothly into the Y-junction without overhanging the branch.
      if (!isBranch && ((best === 0 && along < -35) || (best === os.length - 1 && along > 35))) {
        continue;
      }
      const lat = (o.center.x - s.center.x) * s.right.x + (o.center.z - s.center.z) * s.right.z;
      const dist = Math.sqrt(bestD2);
      const gap = dist - (s.canyonWidth + o.canyonWidth) * 0.5;
      if (gap > FORK_MAX_GAP_M) continue;
      if (s.forkGap === undefined || gap < s.forkGap) {
        s.forkGap = gap;
        s.forkInnerSign = Math.abs(lat) > 3.0 ? Math.sign(lat) : defaultSign;
        s.forkPartner = other;
      }
    }
  }

  /**
   * How far each island-side wall reaches: to the middle of the island so the two routes'
   * rock tops meet, but never over the partner route's drivable floor or another stretch of
   * the same route (e.g. switchbacks).
   */
  private computeForkReach(): void {
    const rawReach = new Float32Array(this.slices.length);
    for (let i = 0; i < this.slices.length; i++) {
      const s = this.slices[i];
      if (s.forkInnerSign === undefined || !s.forkPartner) continue;
      const partner = s.forkPartner;
      const halfW = s.canyonWidth * 0.5;
      if ((s.forkGap ?? 0) <= 0.5) {
        s.forkReach = 0;
        rawReach[i] = 0;
        continue;
      }
      let reach = 0;
      for (let r = 1; r <= FORK_MAX_GAP_M; r += 1) {
        const px = s.center.x + s.right.x * s.forkInnerSign * (halfW + r);
        const pz = s.center.z + s.right.z * s.forkInnerSign * (halfW + r);
        const pj = partner.findNearestSliceIndex(px, pz, s.center.y);
        const ps = partner.slices[pj];
        const dx = px - ps.center.x;
        const dz = pz - ps.center.z;
        const alongP = dx * ps.tangent.x + dz * ps.tangent.z;
        const latP = Math.abs(dx * ps.right.x + dz * ps.right.z);
        const distP = Math.hypot(dx, dz);
        const clearP = Math.abs(alongP) <= 10 ? latP - ps.canyonWidth * 0.5 : distP - ps.canyonWidth * 0.5;
        if (clearP < 4.0) break;
        if (r > FORK_WALL_REACH_M) {
          const j = this.findNearestSliceIndex(px, pz, s.center.y);
          if (Math.abs(j - i) > 12) {
            const o = this.slices[j];
            if (Math.hypot(o.center.x - px, o.center.z - pz) - o.canyonWidth * 0.5 < 40) break;
          }
        }
        reach = r;
      }
      rawReach[i] = reach;
      s.forkReach = reach;
    }

    // Smooth island-side wall reach over neighboring separated slices so the rock wedge prow tapers cleanly
    for (let i = 0; i < this.slices.length; i++) {
      const s = this.slices[i];
      if (s.forkInnerSign === undefined || (s.forkGap ?? 0) <= 0.5) continue;
      let sum = 0;
      let cnt = 0;
      for (let k = Math.max(0, i - 2); k <= Math.min(this.slices.length - 1, i + 2); k++) {
        if (this.slices[k].forkInnerSign !== undefined) {
          sum += rawReach[k];
          cnt++;
        }
      }
      if (cnt > 0) {
        s.forkReach = Math.min(rawReach[i], sum / cnt);
      }
    }
  }

  /**
   * Computes lateral clearance from a world-space point (wx, wy, wz) to a partner route's drivable
   * floor corridor, or null if the point is longitudinally past the partner's open endpoints.
   */
  private getPartnerFloorClearance(
    wx: number,
    wy: number,
    wz: number,
    partner: TrackBuilder
  ): { clearance: number; floorY: number; halfW: number; lat: number } | null {
    const pj = partner.findNearestSliceIndex(wx, wz, wy);
    const ps = partner.slices[pj];
    const dx = wx - ps.center.x;
    const dz = wz - ps.center.z;
    const along = dx * ps.tangent.x + dz * ps.tangent.z;
    if (Math.abs(along) > Math.max(9, this.sliceStepM * 2.2)) return null;
    const dLat = dx * ps.right.x + dz * ps.right.z;
    const lat = Math.abs(dLat);
    const halfW = ps.canyonWidth * 0.5;
    const floorY = ps.center.y + dLat * Math.tan(ps.bankingRad) + (ps.stepOffset ?? 0);
    return { clearance: lat - halfW, floorY, halfW, lat };
  }

  /** True if (x, y, z) sits inside (or within `margin` meters of) any fork partner's drivable floor. */
  private isPointInsidePartnerFloor(x: number, y: number, z: number, margin: number): boolean {
    if (this.parentTrack) {
      const info = this.getPartnerFloorClearance(x, y, z, this.parentTrack);
      return Boolean(info && info.clearance < margin);
    }
    for (let i = 0; i < this.branches.length; i++) {
      const info = this.getPartnerFloorClearance(x, y, z, this.branches[i]);
      if (info && info.clearance < margin) return true;
    }
    return false;
  }

  /**
   * Visual-only floor deep inside the island between two routes, so looking across the island
   * shows a deep chasm instead of open sky. Not part of the ground collision.
   */
  private buildForkChasmFloor(): void {
    const positions: number[] = [];
    const uvs: number[] = [];
    for (const branch of this.branches) {
      const pts: { a: THREE.Vector3; b: THREE.Vector3 }[] = [];
      let minY = Infinity;
      for (const s of this.slices) {
        if (s.forkInnerSign === undefined || (s.forkGap ?? 0) < 4) continue;
        const bi = branch.findNearestSliceIndex(s.center.x, s.center.z);
        const o = branch.slices[bi];
        if (o.forkInnerSign === undefined) continue;
        const sideA = s.canyonWidth * 0.5 + (s.forkReach ?? 0) * 0.7;
        const sideB = o.canyonWidth * 0.5 + (o.forkReach ?? 0) * 0.7;
        pts.push({
          a: new THREE.Vector3(
            s.center.x + s.right.x * s.forkInnerSign * sideA,
            0,
            s.center.z + s.right.z * s.forkInnerSign * sideA
          ),
          b: new THREE.Vector3(
            o.center.x + o.right.x * o.forkInnerSign * sideB,
            0,
            o.center.z + o.right.z * o.forkInnerSign * sideB
          ),
        });
        minY = Math.min(minY, s.center.y, o.center.y);
      }
      if (pts.length < 2) continue;
      const y = minY - 46;
      const pushV = (p: THREE.Vector3): void => {
        positions.push(p.x, y, p.z);
        uvs.push(p.x / 20, p.z / 20);
      };
      for (let k = 0; k < pts.length - 1; k += 1) {
        const p0 = pts[k];
        const p1 = pts[k + 1];
        pushV(p0.a);
        pushV(p1.a);
        pushV(p0.b);
        pushV(p0.b);
        pushV(p1.a);
        pushV(p1.b);
      }
    }
    if (positions.length === 0) return;
    const geo = this.trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.computeVertexNormals();
    const pal = BIOME_PALETTES[this.biome];
    const rockTex = getFloatingRockTextures();
    const mat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(pal.caveDark).lerp(new THREE.Color(pal.terra), 0.35),
        map: rockTex.map,
        roughnessMap: rockTex.roughnessMap,
        bumpMap: rockTex.bumpMap,
        bumpScale: 0.55,
        roughness: 0.95,
        metalness: 0.05,
        side: THREE.DoubleSide,
      })
    );
    this.group.add(new THREE.Mesh(geo, mat));
  }

  /** Returns the highest built terrain vertex Y within `radius` meters of (x, z), or `fallbackY`. */
  private sampleTerrainMaxY(x: number, z: number, radius: number, fallbackY: number): number {
    const pos = this.terrainMeshPositions;
    if (!pos) return fallbackY;
    const r2 = radius * radius;
    let maxY = fallbackY;
    for (let i = 0; i < pos.length; i += 3) {
      const dx = pos[i] - x;
      const dz = pos[i + 2] - z;
      if (dx * dx + dz * dz <= r2 && pos[i + 1] > maxY) {
        maxY = pos[i + 1];
      }
    }
    return maxY;
  }

  /**
   * Custom visual framing for split-route fork entrances and exits:
   * - Color-tinted outer-wall approach & divergence pylons (tinted in each route's pod-mod color)
   *   that NEVER enter the partner route's drivable track.
   * - Inner rock-island prow pylons placed ONLY once the routes have cleanly separated (walking
   *   forward along the island wedge, never backward through the fork mouth).
   * - Hero glowing splitter totem on the leading rock prow between the two diverging lanes.
   * - Painted glowing outer-edge route guide strips along each fork entrance mouth.
   * - Clean outer-wall merge-guide pylons framing every fork exit.
   */
  private buildForkPylons(): void {
    const groups = new Map<string, THREE.Matrix4[]>();
    const caps = new Map<string, THREE.Matrix4[]>();
    const splitterBaseMats: THREE.Matrix4[] = [];
    const splitterChevronGroups = new Map<string, THREE.Matrix4[]>();

    const pushSplitterChevron = (color: string, mat: THREE.Matrix4): void => {
      let arr = splitterChevronGroups.get(color);
      if (!arr) {
        arr = [];
        splitterChevronGroups.set(color, arr);
      }
      arr.push(mat);
    };

    const ensureColorGroup = (color: string): { baseOut: THREE.Matrix4[]; capOut: THREE.Matrix4[] } => {
      if (!groups.has(color)) {
        groups.set(color, []);
        caps.set(color, []);
      }
      return { baseOut: groups.get(color)!, capOut: caps.get(color)! };
    };

    const isClearOfTrack = (
      route: TrackBuilder,
      x: number,
      y: number,
      z: number,
      margin: number
    ): boolean => {
      const info = this.getPartnerFloorClearance(x, y, z, route);
      return !(info && info.clearance < margin);
    };

    const tryPushForkPylon = (
      x: number,
      y: number,
      z: number,
      height: number,
      yaw: number,
      color: string,
      partner: TrackBuilder,
      partnerMargin: number
    ): void => {
      if (!isClearOfTrack(partner, x, y, z, partnerMargin)) return;
      const { baseOut, capOut } = ensureColorGroup(color);
      const g = this.sampleGround(x, y + 8, z);
      this.pushPylonInstance(x, g.groundY, z, height, yaw, baseOut, capOut);
    };

    const buildMouthGuideStrip = (
      route: TrackBuilder,
      startIdx: number,
      endIdx: number,
      outerSide: number,
      colorHex: string,
      partner: TrackBuilder
    ): void => {
      const a = Math.max(1, startIdx);
      const b = Math.min(route.slices.length - 2, endIdx);
      if (b - a < 2) return;
      const stripPos: number[] = [];
      const stripCol: number[] = [];
      const stripIdx: number[] = [];
      const c = new THREE.Color(colorHex);
      const stripW = 1.45;
      let vCount = 0;
      for (let i = a; i <= b; i++) {
        const s = route.slices[i];
        const halfW = s.canyonWidth * 0.5;
        const dOuter = outerSide * (halfW - 0.55);
        const dInner = outerSide * (halfW - 0.55 - stripW);
        const cx = s.center.x + s.right.x * ((dOuter + dInner) * 0.5);
        const cz = s.center.z + s.right.z * ((dOuter + dInner) * 0.5);
        // Never draw guide strips across the partner's drivable track
        if (!isClearOfTrack(partner, cx, s.center.y, cz, 0.2)) continue;
        const tFade = Math.min(smooth01((i - a) / 3), smooth01((b - i) / 3));
        const d0 = Math.min(dInner, dOuter);
        const d1 = Math.max(dInner, dOuter);
        for (const d of [d0, d1]) {
          const x = s.center.x + s.right.x * d;
          const z = s.center.z + s.right.z * d;
          const g = this.sampleGround(x, s.center.y + 6, z);
          stripPos.push(x, g.groundY + 0.14, z);
          stripCol.push(c.r * tFade, c.g * tFade, c.b * tFade);
        }
        if (vCount >= 2) {
          stripIdx.push(vCount - 2, vCount - 1, vCount, vCount - 1, vCount + 1, vCount);
        }
        vCount += 2;
      }
      if (stripIdx.length === 0) return;
      const geo = this.trackGeo(new THREE.BufferGeometry());
      geo.setAttribute('position', new THREE.Float32BufferAttribute(stripPos, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(stripCol, 3));
      geo.setIndex(stripIdx);
      geo.computeVertexNormals();
      const mat = this.trackMat(
        new THREE.MeshBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: 0.78,
          depthWrite: false,
          side: THREE.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          polygonOffsetUnits: -6,
        })
      );
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = 2;
      this.group.add(mesh);
    };

    const mergeColor = '#f8fafc';

    for (const branch of this.branches) {
      const fork = branch.forkDef!;
      const mainColor = getForkRouteColor(fork.mainFavors);
      const branchColor = getForkRouteColor(fork.branchFavors);
      const mainPylonH = fork.mainFavors === 'risky' ? 4.8 : 4.2;
      const branchPylonH = fork.branchFavors === 'risky' ? 4.8 : 4.2;

      // Identify the main-track slice range belonging to this specific branch
      const mainIndices: number[] = [];
      for (let i = 0; i < this.slices.length; i++) {
        if (this.slices[i].forkPartner === branch) {
          mainIndices.push(i);
        }
      }
      if (mainIndices.length < 4 || branch.slices.length < 4) continue;

      const mainStart = mainIndices[0];
      const mainEnd = mainIndices[mainIndices.length - 1];

      // Find first & last separated slices on both routes
      let mainSplitIdx = -1;
      let mainMergeIdx = -1;
      for (let i = mainStart; i <= mainEnd; i++) {
        if ((this.slices[i].forkGap ?? -1) > 3.5) {
          if (mainSplitIdx < 0) mainSplitIdx = i;
          mainMergeIdx = i;
        }
      }
      let brSplitIdx = -1;
      let brMergeIdx = -1;
      for (let i = 0; i < branch.slices.length; i++) {
        if ((branch.slices[i].forkGap ?? -1) > 3.5) {
          if (brSplitIdx < 0) brSplitIdx = i;
          brMergeIdx = i;
        }
      }

      const mainInnerSign = this.slices[Math.floor((mainStart + mainEnd) * 0.5)].forkInnerSign ?? 1;
      const brInnerSign = branch.slices[Math.floor(branch.slices.length * 0.5)].forkInnerSign ?? -mainInnerSign;
      const mainOuterSign = -mainInnerSign;
      const brOuterSign = -brInnerSign;

      // 1. ENTRANCE — Outer-wall approach & route-colored pylons + floor guide strips
      // Place approach pylons & guide strips on BOTH outer walls of the main approach straight
      // before the split (mainColor on mainOuterSign, branchColor on brOuterSign) so both routes
      // are equally visible from afar before the branch curves behind the canyon wall.
      if (mainSplitIdx >= 0) {
        const mFrom = Math.max(2, mainSplitIdx - 12);
        const mTo = Math.min(this.slices.length - 3, mainSplitIdx + 18);
        buildMouthGuideStrip(this, mFrom, mTo, mainOuterSign, mainColor, branch);
        buildMouthGuideStrip(this, mFrom, Math.min(this.slices.length - 3, mainSplitIdx + 2), brOuterSign, branchColor, branch);
        for (let idx = mFrom; idx <= mTo; idx += 4) {
          const s = this.slices[idx];
          const yaw = Math.atan2(s.tangent.x, s.tangent.z);
          const off = mainOuterSign * (s.canyonWidth * 0.5 - 0.9);
          tryPushForkPylon(
            s.center.x + s.right.x * off,
            s.center.y,
            s.center.z + s.right.z * off,
            mainPylonH,
            yaw,
            mainColor,
            branch,
            1.8
          );
          // On the pre-split approach straight, also place branch-colored pylons along the opposite outer wall
          if (idx <= mainSplitIdx && (s.forkGap ?? 0) < 3.5) {
            const brAppOff = brOuterSign * (s.canyonWidth * 0.5 - 0.9);
            const bx = s.center.x + s.right.x * brAppOff;
            const bz = s.center.z + s.right.z * brAppOff;
            const { baseOut, capOut } = ensureColorGroup(branchColor);
            const g = this.sampleGround(bx, s.center.y + 8, bz);
            this.pushPylonInstance(bx, g.groundY, bz, branchPylonH, yaw, baseOut, capOut);
          }
        }
        // Inner rock-prow pylons ONLY once cleanly separated (walking FORWARD into main route)
        for (let step = 0; step < 4; step++) {
          const idx = mainSplitIdx + 2 + step * 4;
          if (idx > mainEnd) break;
          const s = this.slices[idx];
          if ((s.forkGap ?? 0) < 5.5) continue;
          const yaw = Math.atan2(s.tangent.x, s.tangent.z);
          const off = mainInnerSign * (s.canyonWidth * 0.5 - 0.9);
          tryPushForkPylon(
            s.center.x + s.right.x * off,
            s.center.y,
            s.center.z + s.right.z * off,
            3.8,
            yaw,
            mainColor,
            branch,
            2.2
          );
        }
      }

      if (brSplitIdx >= 0) {
        const bFrom = Math.max(1, brSplitIdx - 8);
        const bTo = Math.min(branch.slices.length - 3, brSplitIdx + 18);
        buildMouthGuideStrip(branch, bFrom, bTo, brOuterSign, branchColor, this);
        for (let idx = bFrom; idx <= bTo; idx += 4) {
          const s = branch.slices[idx];
          const yaw = Math.atan2(s.tangent.x, s.tangent.z);
          const off = brOuterSign * (s.canyonWidth * 0.5 - 0.9);
          tryPushForkPylon(
            s.center.x + s.right.x * off,
            s.center.y,
            s.center.z + s.right.z * off,
            branchPylonH,
            yaw,
            branchColor,
            this,
            1.8
          );
        }
        // Inner rock-prow pylons ONLY once cleanly separated (walking FORWARD into branch route)
        for (let step = 0; step < 4; step++) {
          const idx = brSplitIdx + 2 + step * 4;
          if (idx >= branch.slices.length - 2) break;
          const s = branch.slices[idx];
          if ((s.forkGap ?? 0) < 5.5) continue;
          const yaw = Math.atan2(s.tangent.x, s.tangent.z);
          const off = brInnerSign * (s.canyonWidth * 0.5 - 0.9);
          tryPushForkPylon(
            s.center.x + s.right.x * off,
            s.center.y,
            s.center.z + s.right.z * off,
            3.8,
            yaw,
            branchColor,
            this,
            2.2
          );
        }

        // Hero bifurcation splitter beacon standing proudly on the leading rock island prow:
        // scan forward until the midpoint between both inner floor edges has clean >=2.2m clearance from both lanes
        for (let idx = brSplitIdx; idx < Math.min(branch.slices.length - 2, brSplitIdx + 36); idx++) {
          if ((branch.slices[idx].forkGap ?? 0) < 6.0) continue;
          const bs = branch.slices[idx];
          const ms = this.slices[this.findNearestSliceIndex(bs.center.x, bs.center.z, bs.center.y)];
          const bEdgeX = bs.center.x + bs.right.x * brInnerSign * (bs.canyonWidth * 0.5);
          const bEdgeZ = bs.center.z + bs.right.z * brInnerSign * (bs.canyonWidth * 0.5);
          const mEdgeX = ms.center.x + ms.right.x * mainInnerSign * (ms.canyonWidth * 0.5);
          const mEdgeZ = ms.center.z + ms.right.z * mainInnerSign * (ms.canyonWidth * 0.5);
          const px = (bEdgeX + mEdgeX) * 0.5;
          const pz = (bEdgeZ + mEdgeZ) * 0.5;
          const py = (bs.center.y + ms.center.y) * 0.5;
          if (!isClearOfTrack(this, px, py, pz, 2.2) || !isClearOfTrack(branch, px, py, pz, 2.2)) {
            continue;
          }
          const avgTanX = bs.tangent.x + ms.tangent.x;
          const avgTanZ = bs.tangent.z + ms.tangent.z;
          const yaw = Math.atan2(avgTanX, avgTanZ);
          // Measure the exact built rock-prow peak Y from both main & branch terrain meshes
          // so the splitter beacon always towers cleanly above the dividing rock ridge!
          const rockPeakY = Math.max(
            this.sampleTerrainMaxY(px, pz, 6.0, py),
            branch.sampleTerrainMaxY(px, pz, 6.0, py)
          );
          const topY = Math.max(py + 10.5, rockPeakY + 5.2);
          const baseH = Math.max(8.0, topY - py);
          this.dummyObj.position.set(px, py + baseH * 0.5, pz);
          this.dummyObj.rotation.set(0, yaw, 0);
          this.dummyObj.scale.set(1.3, baseH, 1.3);
          this.dummyObj.updateMatrix();
          splitterBaseMats.push(this.dummyObj.matrix.clone());

          // Twin angled luminous chevron arms pointing toward each route, tinted in its route color
          const avgRightX = bs.right.x + ms.right.x;
          const avgRightZ = bs.right.z + ms.right.z;
          const avgRightLen = Math.hypot(avgRightX, avgRightZ) || 1;
          const rx = avgRightX / avgRightLen;
          const rz = avgRightZ / avgRightLen;
          const armPairs: { dirSign: number; color: string }[] = [
            { dirSign: mainOuterSign, color: mainColor },
            { dirSign: brOuterSign, color: branchColor },
          ];
          for (const arm of armPairs) {
            this.dummyObj.position.set(
              px + rx * arm.dirSign * 2.4,
              topY - 0.9,
              pz + rz * arm.dirSign * 2.4
            );
            this.dummyObj.rotation.set(0, yaw - arm.dirSign * 0.35, arm.dirSign * 0.14);
            this.dummyObj.scale.set(3.8, 1.25, 0.65);
            this.dummyObj.updateMatrix();
            pushSplitterChevron(arm.color, this.dummyObj.matrix.clone());
          }
          break;
        }
      }

      // 2. EXIT (MERGE) — Clean outer-wall merge-guide pylons framing both merging routes
      if (mainMergeIdx >= 0) {
        const mFrom = Math.max(mainStart, mainMergeIdx - 12);
        const mTo = Math.min(this.slices.length - 3, mainMergeIdx + 10);
        for (let idx = mFrom; idx <= mTo; idx += 4) {
          const s = this.slices[idx];
          const yaw = Math.atan2(s.tangent.x, s.tangent.z);
          const off = mainOuterSign * (s.canyonWidth * 0.5 - 0.9);
          tryPushForkPylon(
            s.center.x + s.right.x * off,
            s.center.y,
            s.center.z + s.right.z * off,
            3.6,
            yaw,
            mergeColor,
            branch,
            1.8
          );
        }
        // Inner rock-tail pylons ONLY while cleanly separated before merge
        for (let step = 0; step < 3; step++) {
          const idx = mainMergeIdx - 2 - step * 4;
          if (idx < mainStart) break;
          const s = this.slices[idx];
          if ((s.forkGap ?? 0) < 5.5) continue;
          const yaw = Math.atan2(s.tangent.x, s.tangent.z);
          const off = mainInnerSign * (s.canyonWidth * 0.5 - 0.9);
          tryPushForkPylon(
            s.center.x + s.right.x * off,
            s.center.y,
            s.center.z + s.right.z * off,
            3.4,
            yaw,
            mergeColor,
            branch,
            2.2
          );
        }
      }

      if (brMergeIdx >= 0) {
        const bFrom = Math.max(2, brMergeIdx - 12);
        const bTo = Math.min(branch.slices.length - 2, brMergeIdx + 8);
        for (let idx = bFrom; idx <= bTo; idx += 4) {
          const s = branch.slices[idx];
          const yaw = Math.atan2(s.tangent.x, s.tangent.z);
          const off = brOuterSign * (s.canyonWidth * 0.5 - 0.9);
          tryPushForkPylon(
            s.center.x + s.right.x * off,
            s.center.y,
            s.center.z + s.right.z * off,
            3.6,
            yaw,
            mergeColor,
            this,
            1.8
          );
        }
        for (let step = 0; step < 3; step++) {
          const idx = brMergeIdx - 2 - step * 4;
          if (idx < 2) break;
          const s = branch.slices[idx];
          if ((s.forkGap ?? 0) < 5.5) continue;
          const yaw = Math.atan2(s.tangent.x, s.tangent.z);
          const off = brInnerSign * (s.canyonWidth * 0.5 - 0.9);
          tryPushForkPylon(
            s.center.x + s.right.x * off,
            s.center.y,
            s.center.z + s.right.z * off,
            3.4,
            yaw,
            mergeColor,
            this,
            2.2
          );
        }
      }
    }

    if (groups.size > 0) {
      const baseGeo = this.trackGeo(new THREE.CylinderGeometry(0.28, 0.44, 1, 6));
      const capGeo = this.trackGeo(new THREE.BoxGeometry(0.85, 0.85, 0.85));
      const baseMat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.65 })
      );
      for (const [color, mats] of groups) {
        this.createInstancedMesh(baseGeo, baseMat, mats);
        const capMat = this.trackMat(
          new THREE.MeshStandardMaterial({
            color,
            emissive: color,
            emissiveIntensity: 1.85,
            roughness: 0.25,
          })
        );
        this.createInstancedMesh(capGeo, capMat, caps.get(color)!);
      }
    }

    if (splitterBaseMats.length > 0) {
      const totemGeo = this.trackGeo(new THREE.CylinderGeometry(0.42, 0.72, 1, 6));
      const totemMat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.72 })
      );
      this.createInstancedMesh(totemGeo, totemMat, splitterBaseMats);

      const chevGeo = this.trackGeo(new THREE.BoxGeometry(1, 1, 1));
      for (const [color, mats] of splitterChevronGroups) {
        const chevMat = this.trackMat(
          new THREE.MeshStandardMaterial({
            color,
            emissive: color,
            emissiveIntensity: 1.9,
            roughness: 0.2,
          })
        );
        this.createInstancedMesh(chevGeo, chevMat, mats);
      }
    }
  }

  /** Lowest track surface point over every route, minus KILL_ZONE_DEPTH_M. */
  private computeKillPlaneY(): number {
    let lowest = Infinity;
    for (const t of [this as TrackBuilder, ...this.branches]) {
      for (const s of t.slices) {
        lowest = Math.min(lowest, s.center.y + Math.min(0, s.stepOffset ?? 0));
      }
    }
    return lowest - KILL_ZONE_DEPTH_M;
  }

  /**
   * True when another, lower part of the track (any route) lies directly under (x, z), below
   * the pod and clearly below `from` (the section the pod fell off). A pod falling there can
   * land on that lower section, so the "fell off this section" wreck must not fire yet.
   */
  public isAboveLowerTrack(x: number, y: number, z: number, from: SampledSlice): boolean {
    if (this.isAboveLowerTrackLocal(x, y, z, from)) return true;
    for (let i = 0; i < this.branches.length; i++) {
      if (this.branches[i].isAboveLowerTrackLocal(x, y, z, from)) return true;
    }
    return false;
  }

  private isAboveLowerTrackLocal(x: number, y: number, z: number, from: SampledSlice): boolean {
    const candidates = this.sliceGrid.get(
      packCellKey(Math.floor(x / SLICE_CELL_SIZE), Math.floor(z / SLICE_CELL_SIZE))
    );
    if (!candidates) return false;
    const maxAlong = this.sliceStepM * 0.75;
    for (let i = 0; i < candidates.length; i++) {
      const s = this.slices[candidates[i]];
      if (s.center.y > from.center.y - LOWER_TRACK_MIN_DROP_M) continue;
      if (y < s.center.y - 3) continue;
      const rx = x - s.center.x;
      const rz = z - s.center.z;
      const lat = Math.abs(rx * s.right.x + rz * s.right.z);
      if (lat > s.canyonWidth * 0.5 + 4) continue;
      // Horizontal tangent is the right vector turned 90 degrees
      const along = Math.abs(rx * s.right.z - rz * s.right.x);
      if (along <= maxAlong) return true;
    }
    return false;
  }

  /** Returns the active TrackFeature (or variant) at the given world position. */
  public getTerrainAt(x: number, y: number, z: number): TrackFeature {
    let bestBuilder: TrackBuilder = this;
    let bestIdx = this.findNearestSliceIndex(x, z, y);
    let bestD2 = this.lastNearestD2;
    for (let i = 0; i < this.branches.length; i++) {
      const b = this.branches[i];
      const idx = b.findNearestSliceIndex(x, z, y);
      if (b.lastNearestD2 < bestD2) {
        bestD2 = b.lastNearestD2;
        bestBuilder = b;
        bestIdx = idx;
      }
    }
    const s = bestBuilder.slices[bestIdx];
    return s ? (s.variant ?? s.feature) : 'normal';
  }

  public sampleGround(x: number, y: number, z: number): GroundSample {
    if (this.branches.length === 0) return this.sampleGroundLocal(x, y, z);
    // Split-route fork: union of all routes' ground
    const maxSnapUp = y + 4.8;
    let best: GroundSample | null = null;
    let lowest: GroundSample | null = null;
    let fallback: GroundSample | null = null;
    let fallbackD2 = Infinity;
    const consider = (b: TrackBuilder): void => {
      const g = b.sampleGroundLocal(x, y, z);
      if (g.found) {
        if (g.groundY <= maxSnapUp) {
          if (!best || g.groundY > best.groundY) best = g;
        } else if (!lowest || g.groundY < lowest.groundY) {
          lowest = g;
        }
      } else if (b.lastNearestD2 < fallbackD2) {
        fallbackD2 = b.lastNearestD2;
        fallback = g;
      }
    };
    consider(this);
    for (let i = 0; i < this.branches.length; i++) consider(this.branches[i]);
    return best ?? lowest ?? fallback!;
  }

  private sampleGroundLocal(x: number, y: number, z: number): GroundSample {
    const cx = Math.floor(x / CELL_SIZE);
    const cz = Math.floor(z / CELL_SIZE);
    const key = packCellKey(cx, cz);
    const maxSnapUp = y + 4.8;

    let bestBelow: GroundSample | null = null;
    let lowestFallback: GroundSample | null = null;

    const considerList = (tris: Tri2D[] | undefined): void => {
      if (!tris) return;
      for (let i = 0; i < tris.length; i++) {
        const t = tris[i];
        const yHit = this.barycentricY(x, z, t);
        if (yHit === null) continue;
        if (yHit <= maxSnapUp) {
          if (!bestBelow || yHit > bestBelow.groundY) {
            bestBelow = {
              groundY: yHit,
              normal: new THREE.Vector3(t.nx, t.ny, t.nz),
              found: true,
            };
          }
        } else if (!lowestFallback || yHit < lowestFallback.groundY) {
          lowestFallback = {
            groundY: yHit,
            normal: new THREE.Vector3(t.nx, t.ny, t.nz),
            found: true,
          };
        }
      }
    };

    considerList(this.groundGrid.get(key));
    considerList(this.rampGrid.get(key));

    if (bestBelow) return bestBelow;
    if (lowestFallback) return lowestFallback;

    // Fallback: nearest slice center (or deep abyss if off the edge of an open-edge section / void_gap)
    const nearest = this.slices[this.findNearestSliceIndex(x, z, y)];
    const relX = x - nearest.center.x;
    const relZ = z - nearest.center.z;
    const latDist = Math.abs(relX * nearest.right.x + relZ * nearest.right.z);
    const openEdgeDrop =
      isVoidSlice(nearest) ||
      // Off the outer edge of the canyon rim (only reachable by flying over a wall): open sky below
      latDist > nearest.canyonWidth * 0.5 + 6.0 ||
      (nearest.feature === 'bridge_deck' && latDist > nearest.canyonWidth * 0.5 + 1.4) ||
      // Rock Bridge Pair: everything off the spans' own rock is the open chasm
      nearest.variant === 'rock_bridge_pair' ||
      (isHelixDeck(nearest.feature) && latDist > nearest.canyonWidth * 0.5 + 2.6) ||
      ((nearest.feature === 'crumbling_bridge' || nearest.feature === 'crosswind_zone') &&
        latDist > nearest.canyonWidth * 0.5 + 3.5) ||
      (oneSideOpenSign(nearest) !== 0 &&
        latDist > nearest.canyonWidth * 0.5 + 3.5 &&
        Math.sign(relX * nearest.right.x + relZ * nearest.right.z) === oneSideOpenSign(nearest));
    if (openEdgeDrop) {
      return {
        groundY: nearest.center.y - 90,
        normal: new THREE.Vector3(0, 1, 0),
        found: false,
      };
    }
    return {
      groundY: nearest.center.y,
      normal: new THREE.Vector3(0, 1, 0),
      found: false,
    };
  }

  public sampleCeiling(x: number, z: number): number | null {
    let lowest = this.sampleCeilingLocal(x, z);
    for (let i = 0; i < this.branches.length; i++) {
      const c = this.branches[i].sampleCeilingLocal(x, z);
      if (c !== null && (lowest === null || c < lowest)) lowest = c;
    }
    return lowest;
  }

  private sampleCeilingLocal(x: number, z: number): number | null {
    const cx = Math.floor(x / CELL_SIZE);
    const cz = Math.floor(z / CELL_SIZE);
    const tris = this.ceilingGrid.get(packCellKey(cx, cz));
    if (!tris) return null;
    let lowestY: number | null = null;
    for (let i = 0; i < tris.length; i++) {
      const yHit = this.barycentricY(x, z, tris[i]);
      if (yHit !== null && (lowestY === null || yHit < lowestY)) {
        lowestY = yHit;
      }
    }
    return lowestY;
  }

  public resolveWallAndCeilingCollision(
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    radius: number,
    headOnSpeedMs = 200 / 3.6,
    headOnCosThreshold = 0.78,
    options?: WallCollisionOptions
  ): WallCollisionResult {
    if (this.branches.length === 0) {
      return this.resolveWallAndCeilingCollisionLocal(
        pos, vel, radius, headOnSpeedMs, headOnCosThreshold, options
      );
    }
    // Split-route fork: the pod only hits a wall when it is outside every route's corridor,
    // so collide against the route it is most inside of.
    let chosen: TrackBuilder = this;
    let bestOver = this.corridorOverflow(pos, radius);
    for (let i = 0; i < this.branches.length; i++) {
      const over = this.branches[i].corridorOverflow(pos, radius);
      if (over < bestOver) {
        bestOver = over;
        chosen = this.branches[i];
      }
    }
    return chosen.resolveWallAndCeilingCollisionLocal(
      pos, vel, radius, headOnSpeedMs, headOnCosThreshold, options
    );
  }

  /** How far (m) the point is outside this route's corridor (negative = inside). */
  private corridorOverflow(pos: THREE.Vector3, radius: number): number {
    const c = this.sampleContinuousCorridor(pos.x, pos.z, pos.y);
    const relX = pos.x - c.centerX;
    const relZ = pos.z - c.centerZ;
    let over = Math.abs(relX * c.rightX + relZ * c.rightZ) - (c.canyonWidth * 0.5 - radius);
    // Past either end of a branch route (or of a non-loop track)
    const n = this.slices.length;
    const s = c.slice;
    if (!this.isLoop && (s === this.slices[0] || s === this.slices[n - 1])) {
      const along = relX * s.tangent.x + relZ * s.tangent.z;
      const beyond = s === this.slices[0] ? -along : along;
      if (beyond > this.sliceStepM) over += beyond;
    }
    // Routes stacked at different heights
    const dy = pos.y - c.centerY;
    if (dy < -30) over += -30 - dy;
    else if (dy > 70) over += dy - 70;
    return over;
  }

  private resolveWallAndCeilingCollisionLocal(
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    radius: number,
    headOnSpeedMs = 200 / 3.6,
    headOnCosThreshold = 0.78,
    options?: WallCollisionOptions
  ): WallCollisionResult {
    const corridor = this.sampleContinuousCorridor(pos.x, pos.z, pos.y);
    const slice = corridor.slice;
    const relX = pos.x - corridor.centerX;
    const relZ = pos.z - corridor.centerZ;
    const lateralDist = relX * corridor.rightX + relZ * corridor.rightZ;
    const maxOffset = corridor.canyonWidth * 0.5 - radius;

    let hitWall = false;
    let hitKind: 'none' | 'wall' | 'object' = 'none';
    let hitMode: WallCollisionMode = 'none';
    let hitPan = 0;
    let impactSpeed = 0;
    let impactAngleRad = 0;
    let tangentialSpeed = 0;
    let wallNormalX = 0;
    let wallNormalZ = 0;
    let wallSign = 0;
    let headOnWreck = false;

    const usePodPhysics = options?.usePodPhysics ?? false;

    // Allow falling off the open edges of elevated / open-edge sections (and don't snap back once already fallen off)
    const openDropEdge =
      slice.feature === 'bridge_deck' ||
      isHelixDeck(slice.feature) ||
      slice.feature === 'crumbling_bridge' ||
      slice.feature === 'crosswind_zone' ||
      isVoidSlice(slice) ||
      (oneSideOpenSign(slice) !== 0 && Math.sign(lateralDist) === oneSideOpenSign(slice)) ||
      (Math.abs(lateralDist) > corridor.canyonWidth * 0.5 && pos.y < corridor.centerY - 6.0);

    if (!openDropEdge && Math.abs(lateralDist) > maxOffset) {
      const sign = Math.sign(lateralDist) || 1;
      const excess = Math.abs(lateralDist) - maxOffset;

      // Compute outward wall normal (pointing into wall), including width tapers & curved-centerline shifts
      const fwdX = corridor.rightZ;
      const fwdZ = -corridor.rightX;
      const edgeSlope = corridor.halfWidthSlope + sign * corridor.centerShiftSlope;
      let outX = corridor.rightX * sign - fwdX * edgeSlope;
      let outZ = corridor.rightZ * sign - fwdZ * edgeSlope;
      const outLen = Math.hypot(outX, outZ);
      if (outLen > 1e-5) {
        outX /= outLen;
        outZ /= outLen;
      } else {
        outX = corridor.rightX * sign;
        outZ = corridor.rightZ * sign;
      }

      // Push pod smoothly out along the true inward wall normal (prevents sideways squeezing on steep closing cliffs)
      const pushDist = excess * Math.abs(outX * corridor.rightX + outZ * corridor.rightZ);

      // The hitbox is only as tall as the visible wall face: a body above the wall top flies over
      // it, and one already well past the face (it came over the top) is outside the canyon.
      const wallTopY = sign < 0 ? slice.wallTopL : slice.wallTopR;
      const overWallTop = wallTopY !== undefined && pos.y - WALL_HITBOX_UNDERSIDE_M > wallTopY;
      const outsideCanyon = pushDist > (options?.wallSlabDepthM ?? WALL_HITBOX_SLAB_DEPTH_M);
      const touchesWall = !overWallTop && !outsideCanyon;
      if (touchesWall) {
        pos.x -= outX * pushDist;
        pos.z -= outZ * pushDist;
      }

      const preHorizSpeed = Math.hypot(vel.x, vel.z);
      const vIntoWall = touchesWall ? vel.x * outX + vel.z * outZ : 0;

      if (vIntoWall > 0) {
        impactSpeed = vIntoWall;
        const sinAngle =
          preHorizSpeed > 1e-4
            ? THREE.MathUtils.clamp(vIntoWall / preHorizSpeed, 0, 1)
            : 1;
        impactAngleRad = Math.asin(sinAngle);
        const impactAngleDeg = THREE.MathUtils.radToDeg(impactAngleRad);

        const vTanX = vel.x - outX * vIntoWall;
        const vTanZ = vel.z - outZ * vIntoWall;
        tangentialSpeed = Math.hypot(vTanX, vTanZ);

        if (preHorizSpeed > headOnSpeedMs && sinAngle >= headOnCosThreshold) {
          headOnWreck = true;
        }

        wallNormalX = -outX;
        wallNormalZ = -outZ;
        wallSign = sign;
        hitWall = true;
        hitKind = 'wall';
        hitPan = sign * 0.72;

        if (!usePodPhysics || headOnWreck) {
          // Legacy debris / wreck deflection
          vel.x -= outX * vIntoWall * 1.25;
          vel.z -= outZ * vIntoWall * 1.25;
          vel.x *= 0.88;
          vel.z *= 0.88;
          hitMode = 'heavy_bounce';
        } else {
          const dt = options?.dt ?? 1 / 120;
          const bounceCooldownActive = options?.bounceCooldownActive ?? false;
          const glanceMaxAngleDeg = options?.glanceMaxAngleDeg ?? 40.0;
          const glanceBounceAngleRatio = THREE.MathUtils.clamp(
            options?.glanceBounceAngleRatio ?? 0.5,
            0,
            1
          );
          const slideMaxAngleDeg = options?.slideMaxAngleDeg ?? 8.0;
          const slideMinNormalSpeedMs = options?.slideMinNormalSpeedMs ?? 3.0;
          const slideFrictionPerSec = options?.slideFrictionPerSec ?? 0.14;
          const heavyDamping = options?.heavyDamping ?? 0.67;
          const heavyRestitution = options?.heavyRestitution ?? 0.35;

          if (
            bounceCooldownActive ||
            impactAngleDeg < slideMaxAngleDeg ||
            vIntoWall < slideMinNormalSpeedMs
          ) {
            // Smooth wall-slide along tangent with continuous dt-scaled friction
            const slideDrag = Math.exp(-slideFrictionPerSec * dt);
            vel.x = vTanX * slideDrag;
            vel.z = vTanZ * slideDrag;
            hitMode = 'slide';
          } else if (impactAngleDeg < glanceMaxAngleDeg) {
            // Reduced-angle bounce: outgoing angle is a fraction of collision angle with speed loss equal to impact angle %
            const speedLossFrac = THREE.MathUtils.clamp(
              impactAngleDeg / 100,
              0,
              glanceMaxAngleDeg / 100
            );
            const outSpeed = preHorizSpeed * (1 - speedLossFrac);
            const bounceAngleRad = impactAngleRad * glanceBounceAngleRatio;
            const tanLen = Math.hypot(vTanX, vTanZ);
            const tanDirX = tanLen > 1e-5 ? vTanX / tanLen : 0;
            const tanDirZ = tanLen > 1e-5 ? vTanZ / tanLen : 0;
            const cosOut = Math.cos(bounceAngleRad);
            const sinOut = Math.sin(bounceAngleRad);
            vel.x = (tanDirX * cosOut - outX * sinOut) * outSpeed;
            vel.z = (tanDirZ * cosOut - outZ * sinOut) * outSpeed;
            hitMode = 'glance_bounce';
          } else {
            // Steep non-fatal impact (>= 40°): damped rebound & stronger speed loss
            const reflX = vTanX - outX * vIntoWall * heavyRestitution;
            const reflZ = vTanZ - outZ * vIntoWall * heavyRestitution;
            vel.x = reflX * heavyDamping;
            vel.z = reflZ * heavyDamping;
            hitMode = 'heavy_bounce';
          }
        }
      }
    }

    const ceilingY = this.sampleCeiling(pos.x, pos.z);
    if (ceilingY !== null && pos.y + radius > ceilingY) {
      pos.y = ceilingY - radius;
      if (vel.y > 0) {
        impactSpeed = Math.max(impactSpeed, vel.y);
        vel.y = -vel.y * 0.25;
        hitWall = true;
        if (hitKind === 'none') {
          hitKind = 'wall';
          hitMode = 'ceiling';
        }
      }
    }

    // Interior pillar / obstacle collisions via O(1) spatial cell lookup (unchanged)
    const ox = Math.floor(pos.x / OBSTACLE_CELL_SIZE);
    const oz = Math.floor(pos.z / OBSTACLE_CELL_SIZE);
    const obsIndices = this.obstacleGrid.get(packCellKey(ox, oz));
    if (obsIndices) {
      for (let i = 0; i < obsIndices.length; i++) {
        const obs = this.obstacles[obsIndices[i]];
        if (pos.y > obs.y + obs.height || pos.y + radius < obs.y - 2.0) continue;
        const dx = pos.x - obs.x;
        const dz = pos.z - obs.z;
        const minDist = obs.radius + radius;
        const d2 = dx * dx + dz * dz;
        if (d2 < minDist * minDist && d2 > 1e-6) {
          const dist = Math.sqrt(d2);
          const nx = dx / dist;
          const nz = dz / dist;
          const push = minDist - dist;
          pos.x += nx * push;
          pos.z += nz * push;

          const preHorizSpeed = Math.hypot(vel.x, vel.z);
          const vInto = vel.x * nx + vel.z * nz;
          if (vInto < 0) {
            const normalImpact = -vInto;
            impactSpeed = Math.max(impactSpeed, normalImpact);
            if (
              preHorizSpeed > headOnSpeedMs &&
              normalImpact / preHorizSpeed >= headOnCosThreshold
            ) {
              headOnWreck = true;
            }
            vel.x -= nx * vInto * 1.3;
            vel.z -= nz * vInto * 1.3;
            vel.x *= 0.82;
            vel.z *= 0.82;
            hitWall = true;
            hitKind = 'object';
            const latProj = -(nx * corridor.rightX + nz * corridor.rightZ);
            hitPan = Math.max(-0.75, Math.min(0.75, latProj * 0.75));
          }
        }
      }
    }

    return {
      hitWall,
      hitKind,
      hitMode,
      hitPan,
      impactSpeed,
      impactAngleRad,
      tangentialSpeed,
      wallNormalX,
      wallNormalZ,
      wallSign,
      headOnWreck,
    };
  }

  public findNearestSlice(x: number, z: number, y?: number): SampledSlice {
    const idx = this.findNearestSliceIndex(x, z, y);
    if (this.branches.length === 0) return this.slices[idx];
    let best = this.slices[idx];
    let bestD2 = this.lastNearestD2;
    for (let i = 0; i < this.branches.length; i++) {
      const b = this.branches[i];
      const bi = b.findNearestSliceIndex(x, z, y);
      if (b.lastNearestD2 < bestD2) {
        bestD2 = b.lastNearestD2;
        best = b.slices[bi];
      }
    }
    return best;
  }

  private findNearestSliceIndex(x: number, z: number, y?: number): number {
    const cx = Math.floor(x / SLICE_CELL_SIZE);
    const cz = Math.floor(z / SLICE_CELL_SIZE);
    const candidates = this.sliceGrid.get(packCellKey(cx, cz));

    if (candidates && candidates.length > 0) {
      let bestIdx = candidates[0];
      let bestD2 = Infinity;
      for (let i = 0; i < candidates.length; i++) {
        const idx = candidates[i];
        const s = this.slices[idx];
        const dx = x - s.center.x;
        const dz = z - s.center.z;
        const dy = y !== undefined ? y - s.center.y : 0;
        const d2 = dx * dx + dz * dz + dy * dy * 3.5;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestIdx = idx;
        }
      }
      // Only accept the local grid hit when guaranteed closer than any slice omitted outside SLICE_GRID_PAD
      if (bestD2 <= SLICE_GRID_PAD * SLICE_GRID_PAD) {
        this.lastNearestD2 = bestD2;
        return bestIdx;
      }
    }

    let bestIdx = 0;
    let bestD2 = Infinity;
    const limit = this.isLoop ? this.slices.length - 1 : this.slices.length;
    for (let i = 0; i < limit; i++) {
      const s = this.slices[i];
      const dx = x - s.center.x;
      const dz = z - s.center.z;
      const dy = y !== undefined ? y - s.center.y : 0;
      const d2 = dx * dx + dz * dz + dy * dy * 3.5;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestIdx = i;
      }
    }
    this.lastNearestD2 = bestD2;
    return bestIdx;
  }

  private sampleContinuousCorridor(
    x: number,
    z: number,
    y?: number
  ): {
    slice: SampledSlice;
    centerX: number;
    centerY: number;
    centerZ: number;
    rightX: number;
    rightZ: number;
    canyonWidth: number;
    halfWidthSlope: number;
    centerShiftSlope: number;
    alongDist: number;
  } {
    const limit = this.isLoop ? this.slices.length - 1 : this.slices.length;
    const idx = this.findNearestSliceIndex(x, z, y);
    const s = this.slices[idx];

    if (limit < 2) {
      return {
        slice: s,
        centerX: s.center.x,
        centerY: s.center.y,
        centerZ: s.center.z,
        rightX: s.right.x,
        rightZ: s.right.z,
        canyonWidth: s.canyonWidth,
        halfWidthSlope: 0,
        centerShiftSlope: 0,
        alongDist: s.distance,
      };
    }

    const prevIdx = idx > 0 ? idx - 1 : this.isLoop ? limit - 1 : -1;
    const nextIdx = idx < limit - 1 ? idx + 1 : this.isLoop ? 0 : -1;

    const dx = x - s.center.x;
    const dz = z - s.center.z;
    const fwdDot = dx * s.tangent.x + dz * s.tangent.z;

    let i0 = idx;
    let i1 = idx;
    if (fwdDot >= 0 && nextIdx >= 0) {
      i0 = idx;
      i1 = nextIdx;
    } else if (prevIdx >= 0) {
      i0 = prevIdx;
      i1 = idx;
    } else if (nextIdx >= 0) {
      i0 = idx;
      i1 = nextIdx;
    }

    const s0 = this.slices[i0];
    const s1 = this.slices[i1];
    const segX = s1.center.x - s0.center.x;
    const segZ = s1.center.z - s0.center.z;
    const segLenSq = segX * segX + segZ * segZ;
    const t =
      segLenSq > 1e-6
        ? THREE.MathUtils.clamp(
            ((x - s0.center.x) * segX + (z - s0.center.z) * segZ) / segLenSq,
            0,
            1
          )
        : 0;

    const centerX = lerp(s0.center.x, s1.center.x, t);
    const centerY = lerp(s0.center.y, s1.center.y, t);
    const centerZ = lerp(s0.center.z, s1.center.z, t);

    let rightX = lerp(s0.right.x, s1.right.x, t);
    let rightZ = lerp(s0.right.z, s1.right.z, t);
    const rightLen = Math.hypot(rightX, rightZ);
    if (rightLen > 1e-5) {
      rightX /= rightLen;
      rightZ /= rightLen;
    } else {
      rightX = s.right.x;
      rightZ = s.right.z;
    }

    const canyonWidth = lerp(s0.canyonWidth, s1.canyonWidth, t);
    const segLen = Math.sqrt(segLenSq);
    const maxSlope =
      s0.feature === 'precision_gate' || s1.feature === 'precision_gate' ? 8.0 : 0.5;
    const halfWidthSlope =
      segLen > 1e-3
        ? THREE.MathUtils.clamp(
            ((s1.canyonWidth - s0.canyonWidth) * 0.5) / segLen,
            -maxSlope,
            maxSlope
          )
        : 0;
    const centerShiftSlope =
      segLen > 1e-3
        ? THREE.MathUtils.clamp((segX * rightX + segZ * rightZ) / segLen, -0.65, 0.65)
        : 0;
    const alongDist = lerp(s0.distance, s1.distance, t);

    return {
      slice: t < 0.5 ? s0 : s1,
      centerX,
      centerY,
      centerZ,
      rightX,
      rightZ,
      canyonWidth,
      halfWidthSlope,
      centerShiftSlope,
      alongDist,
    };
  }

  public update(podPos: THREE.Vector3, elapsedTime: number, _dt: number): void {
    for (let i = 0; i < this.branches.length; i++) {
      this.branches[i].update(podPos, elapsedTime, _dt);
    }
    for (let i = 0; i < this.animatedShaderMaterials.length; i++) {
      this.animatedShaderMaterials[i].uniforms.uTime.value = elapsedTime;
    }

    if (this.caveAnchors.length === 0 || this.caveLights.length === 0) return;

    const lightCount = this.caveLights.length;
    const maxDistSq = 120 * 120;
    for (let k = 0; k < lightCount; k++) {
      this.nearestLightIdx[k] = -1;
      this.nearestLightDistSq[k] = maxDistSq;
    }

    for (let i = 0; i < this.caveAnchors.length; i++) {
      const a = this.caveAnchors[i].pos;
      const dx = a.x - podPos.x;
      const dy = a.y - podPos.y;
      const dz = a.z - podPos.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= this.nearestLightDistSq[lightCount - 1]) continue;

      // Insert sorted into active pool
      let slot = lightCount - 1;
      while (slot > 0 && d2 < this.nearestLightDistSq[slot - 1]) {
        this.nearestLightDistSq[slot] = this.nearestLightDistSq[slot - 1];
        this.nearestLightIdx[slot] = this.nearestLightIdx[slot - 1];
        slot--;
      }
      this.nearestLightDistSq[slot] = d2;
      this.nearestLightIdx[slot] = i;
    }

    for (let k = 0; k < lightCount; k++) {
      const idx = this.nearestLightIdx[k];
      const light = this.caveLights[k];
      if (idx < 0) {
        light.intensity = 0;
        continue;
      }
      const anchor = this.caveAnchors[idx];
      const dist = Math.sqrt(this.nearestLightDistSq[k]);
      const fade = THREE.MathUtils.clamp(1 - dist / 120, 0, 1);
      const pulse = 1 + 0.16 * Math.sin(elapsedTime * 2.6 + idx * 1.7);
      light.position.copy(anchor.pos);
      light.color.copy(anchor.color);
      light.intensity = 15 * fade * fade * pulse;
    }
  }

  public dispose(): void {
    for (let i = 0; i < this.branches.length; i++) {
      this.branches[i].dispose();
    }
    // Shared cached textures from BiomeTextures.ts are intentionally kept alive across map switches.
    for (let i = 0; i < this.disposableGeometries.length; i++) {
      this.disposableGeometries[i].dispose();
    }
    this.disposableGeometries.length = 0;

    for (let i = 0; i < this.disposableMaterials.length; i++) {
      this.disposableMaterials[i].dispose();
    }
    this.disposableMaterials.length = 0;

    for (let i = 0; i < this.caveLights.length; i++) {
      this.caveLights[i].dispose();
    }
    this.caveLights.length = 0;
    this.animatedShaderMaterials.length = 0;
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.disposableGeometries.push(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.disposableMaterials.push(mat);
    return mat;
  }

  private registerObstacle(obs: Obstacle): void {
    const idx = this.obstacles.length;
    this.obstacles.push(obs);
    const pad = obs.radius + 6.0;
    const minX = Math.floor((obs.x - pad) / OBSTACLE_CELL_SIZE);
    const maxX = Math.floor((obs.x + pad) / OBSTACLE_CELL_SIZE);
    const minZ = Math.floor((obs.z - pad) / OBSTACLE_CELL_SIZE);
    const maxZ = Math.floor((obs.z + pad) / OBSTACLE_CELL_SIZE);
    for (let gx = minX; gx <= maxX; gx++) {
      for (let gz = minZ; gz <= maxZ; gz++) {
        const key = packCellKey(gx, gz);
        let list = this.obstacleGrid.get(key);
        if (!list) {
          list = [];
          this.obstacleGrid.set(key, list);
        }
        list.push(idx);
      }
    }
  }

  private buildSliceSpatialGrid(): void {
    const limit = this.isLoop ? this.slices.length - 1 : this.slices.length;
    for (let i = 0; i < limit; i++) {
      const s = this.slices[i];
      const pad = s.canyonWidth * 0.5 + SLICE_GRID_PAD;
      const minX = Math.floor((s.center.x - pad) / SLICE_CELL_SIZE);
      const maxX = Math.floor((s.center.x + pad) / SLICE_CELL_SIZE);
      const minZ = Math.floor((s.center.z - pad) / SLICE_CELL_SIZE);
      const maxZ = Math.floor((s.center.z + pad) / SLICE_CELL_SIZE);
      for (let gx = minX; gx <= maxX; gx++) {
        for (let gz = minZ; gz <= maxZ; gz++) {
          const key = packCellKey(gx, gz);
          let list = this.sliceGrid.get(key);
          if (!list) {
            list = [];
            this.sliceGrid.set(key, list);
          }
          list.push(i);
        }
      }
    }
  }

  private initCaveLightPool(): void {
    if (this.caveAnchors.length === 0) return;
    const poolCount = Math.min(MAX_CAVE_LIGHTS, this.caveAnchors.length);
    for (let i = 0; i < poolCount; i++) {
      const pt = new THREE.PointLight(0xffffff, 0, 38, 1.4);
      pt.matrixAutoUpdate = true;
      this.caveLights.push(pt);
      this.group.add(pt);
    }
  }

  private createInstancedMesh(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    matrices: THREE.Matrix4[],
    colors?: THREE.Color[],
    castShadow = false,
    receiveShadow = false
  ): THREE.InstancedMesh | null {
    if (matrices.length === 0) return null;
    const im = new THREE.InstancedMesh(geo, mat, matrices.length);
    for (let i = 0; i < matrices.length; i++) {
      im.setMatrixAt(i, matrices[i]);
      if (colors) {
        im.setColorAt(i, colors[i]);
      }
    }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) {
      im.instanceColor.needsUpdate = true;
    }
    im.frustumCulled = false;
    im.matrixAutoUpdate = false;
    im.castShadow = castShadow;
    im.receiveShadow = receiveShadow;
    this.group.add(im);
    return im;
  }

  private computeFeatureProfiles(): void {
    let i = 0;
    let windSpanIdx = 0;
    while (i < this.slices.length) {
      const feat = this.slices[i].feature;
      if (this.slices[i].variant === 'rim_road' || this.slices[i].variant === 'rock_bridge_pair') {
        const variant = this.slices[i].variant;
        const start = i;
        while (
          i < this.slices.length &&
          this.slices[i].feature === feat &&
          this.slices[i].variant === variant
        )
          i++;
        const end = i - 1;
        const d0 = this.slices[start].distance;
        const d1 = this.slices[end].distance;
        if (variant === 'rim_road') {
          // Rim Road: the open drop is on the inside of the bend; the floor tilts toward the rock wall
          let turn = 0;
          for (let k = start; k < end; k++) {
            const a = this.slices[k];
            const b = this.slices[k + 1];
            turn += b.tangent.x * a.right.x + b.tangent.z * a.right.z;
          }
          const inside = turn >= 0 ? 1 : -1;
          const minBank = THREE.MathUtils.degToRad(3);
          const maxBank = THREE.MathUtils.degToRad(12);
          for (let k = start; k <= end; k++) {
            const sl = this.slices[k];
            const given = Math.abs(sl.bankingRad);
            const mag = given >= minBank ? Math.min(given, maxBank) : THREE.MathUtils.degToRad(RIM_ROAD_DEFAULT_BANK_DEG);
            sl.shelfOpenSign = inside;
            sl.bankingRad = inside * mag;
          }
        } else {
          for (let k = start; k <= end; k++) {
            this.slices[k].featSpanStart = d0;
            this.slices[k].featSpanEnd = d1;
          }
        }
      } else if (feat === 'cliff_drop') {
        const start = i;
        while (i < this.slices.length && this.slices[i].feature === 'cliff_drop') i++;
        const end = i - 1;
        const cliffTopY = this.slices[Math.max(0, start - 1)].center.y;
        for (let k = start; k <= end; k++) {
          this.slices[k].center.y = cliffTopY;
        }
      } else if (feat === 'split_terrace') {
        const start = i;
        while (i < this.slices.length && this.slices[i].feature === 'split_terrace') i++;
        const end = i - 1;
        const span = Math.max(1, end - start);
        for (let k = start; k <= end; k++) {
          const p = (k - start) / span;
          this.slices[k].terraceHeight = Math.pow(p, 1.35) * 24.0;
        }
      } else if (feat === 'stepped_cascade') {
        const start = i;
        while (i < this.slices.length && this.slices[i].feature === 'stepped_cascade') i++;
        const end = i - 1;
        const span = Math.max(1, end - start);
        const y0 = this.slices[Math.max(0, start - 1)].center.y;
        const y1 = this.slices[Math.min(this.slices.length - 1, end + 1)].center.y;
        const numSteps = 4;
        for (let k = start; k <= end; k++) {
          const p = (k - start) / span;
          const stepF = p * numSteps;
          const stepIdx = Math.min(numSteps - 1, Math.floor(stepF));
          const frac = stepF - stepIdx;
          const dropBlend = frac < 0.72 ? 0 : (frac - 0.72) / 0.28;
          const effStep = (stepIdx + dropBlend * dropBlend * (3 - 2 * dropBlend)) / numSteps;
          const targetY = lerp(y0, y1, effStep);
          this.slices[k].stepOffset = targetY - this.slices[k].center.y;
        }
      } else if (feat === 'tabletop_jump') {
        const start = i;
        while (i < this.slices.length && this.slices[i].feature === 'tabletop_jump') i++;
        const end = i - 1;
        const span = Math.max(1, end - start);
        for (let k = start; k <= end; k++) {
          const p = (k - start) / span;
          let h = 0;
          if (p < 0.24) {
            const u = p / 0.24;
            h = u * u * (3 - 2 * u) * 8.5;
          } else if (p <= 0.74) {
            h = 8.5;
          } else {
            const u = 1 - (p - 0.74) / 0.26;
            h = u * u * (3 - 2 * u) * 8.5;
          }
          this.slices[k].stepOffset = h;
        }
      } else if (feat === 'void_gap') {
        const start = i;
        while (i < this.slices.length && this.slices[i].feature === 'void_gap') i++;
        const end = i - 1;
        const targetLen = this.slices[start].voidGapLengthM;
        if (targetLen !== undefined && targetLen > 0) {
          const takeoffDist = this.slices[Math.max(0, start - 1)].distance;
          for (let k = start; k <= end; k++) {
            const nextDist = this.slices[Math.min(this.slices.length - 1, k + 1)].distance;
            if (nextDist - takeoffDist > targetLen + 0.5 && k > start) {
              this.slices[k].feature = 'landing_slope';
            }
          }
        }
      } else if (feat === 'banked_corkscrew') {
        // Banked Corkscrew: whatever sign the stations give, the floor always tilts toward the
        // inside of the spiral (outer edge high, inner edge low). |bankingDeg| sets the angle.
        const start = i;
        while (i < this.slices.length && this.slices[i].feature === 'banked_corkscrew') i++;
        const end = i - 1;
        let turn = 0;
        for (let k = start; k < end; k++) {
          const a = this.slices[k];
          const b = this.slices[k + 1];
          turn += b.tangent.x * a.right.x + b.tangent.z * a.right.z;
        }
        // +1 = spiral turns toward +right, so +right is the inside and must be the low side
        const inside = turn >= 0 ? 1 : -1;
        const fallback = THREE.MathUtils.degToRad(CORKSCREW_DEFAULT_BANK_DEG);
        for (let k = start; k <= end; k++) {
          const sl = this.slices[k];
          const mag = Math.abs(sl.bankingRad) > THREE.MathUtils.degToRad(5) ? Math.abs(sl.bankingRad) : fallback;
          sl.bankingRad = -inside * mag;
        }
      } else if (feat === 'crosswind_zone') {
        const start = i;
        while (i < this.slices.length && this.slices[i].feature === 'crosswind_zone') i++;
        const end = i - 1;
        const explicitDir = this.slices[start].windDir;
        const dir = explicitDir !== undefined ? Math.sign(explicitDir) || 1 : windSpanIdx % 2 === 0 ? 1 : -1;
        windSpanIdx++;
        for (let k = start; k <= end; k++) {
          this.slices[k].windDir = this.slices[k].windDir ?? dir;
        }
      } else if (
        feat === 'compression_dip' ||
        feat === 'humpback_crest' ||
        feat === 'crater_crossing' ||
        feat === 'pinch_chicane' ||
        feat === 'gully_dropin' ||
        feat === 'overhang_gate' ||
        feat === 'barrier_hurdle' ||
        feat === 'split_grip_curve' ||
        feat === 'thermal_stream' ||
        feat === 'magma_wall_bend' ||
        feat === 'chicane_apron' ||
        feat === 'precision_gate' ||
        feat === 'pillar_slalom' ||
        feat === 'cave_mouth_jump' ||
        feat === 'ion_conduit' ||
        feat === 'obsidian_trench' ||
        feat === 'lunar_craters'
      ) {
        const start = i;
        while (i < this.slices.length && this.slices[i].feature === feat) i++;
        const end = i - 1;
        const d0 = this.slices[start].distance;
        const d1 = this.slices[end].distance;
        const len = Math.max(1, d1 - d0);
        let turnSign = 1;
        if (feat === 'split_grip_curve' || feat === 'magma_wall_bend') {
          let turn = 0;
          for (let k = start; k < end; k++) {
            const a = this.slices[k];
            const b = this.slices[k + 1];
            turn += b.tangent.x * a.right.x + b.tangent.z * a.right.z;
          }
          turnSign = turn >= 0 ? 1 : -1;
        }
        const overhangCrestLen = Math.min(OVERHANG_CREST_MAX_LEN_M, len * 0.48);
        const precisionSlimStart = Math.max(d0 + PRECISION_GATE_CLOSE_LEN_M + 20, d1 - PRECISION_GATE_SLIM_LEN_M);
        const precisionCloseStart = precisionSlimStart - PRECISION_GATE_CLOSE_LEN_M;
        const entryOff = THREE.MathUtils.clamp(this.slices[start].entryOffsetFrac ?? 0, -0.85, 0.85);
        const exitOff = THREE.MathUtils.clamp(this.slices[start].exitOffsetFrac ?? 0, -0.85, 0.85);
        const refNarrowW = Math.min(
          36,
          start > 0 ? this.slices[start - 1].canyonWidth : 30,
          end + 1 < this.slices.length ? this.slices[end + 1].canyonWidth : 30
        );
        for (let k = start; k <= end; k++) {
          const sl = this.slices[k];
          const x = sl.distance - d0;
          const p = x / len;
          sl.featSpanStart = d0;
          sl.featSpanEnd = d1;
          if (feat === 'compression_dip') {
            // Smooth V-gully: zero slope at both rims, tight curved bottom 12m down
            sl.stepOffset = -12 * Math.pow(Math.sin(Math.PI * p), 3);
          } else if (feat === 'humpback_crest') {
            // Compact rounded blind crest (5.6m high over <= 110m) so fast pods genuinely break light
            const crestSpan = Math.min(110, len);
            const crestStart = (len - crestSpan) * 0.5;
            if (x >= crestStart && x <= crestStart + crestSpan) {
              const u = (x - crestStart) / crestSpan;
              sl.stepOffset = 2.8 * (1 - Math.cos(2 * Math.PI * u));
            } else {
              sl.stepOffset = 0;
            }
          } else if (feat === 'pinch_chicane') {
            // Walls bulge in from alternate sides every 110m down to a 16m gap (crisp left-right flick)
            const period = 110;
            const local = x % period;
            const bump = Math.pow(Math.max(0, Math.sin((Math.PI * local) / period)), 2);
            const edgeFade = smooth01(Math.min(x, len - x) / 14);
            const maxBulge = Math.max(0, sl.canyonWidth - 16);
            const bulge = maxBulge * bump * edgeFade;
            const side = Math.floor(x / period) % 2 === 0 ? 1 : -1;
            // Narrow the corridor and shift its center away from the bulging wall,
            // so the opposite wall stays where it was.
            sl.canyonWidth -= bulge;
            sl.center.addScaledVector(sl.right, -side * bulge * 0.5);
          } else if (feat === 'chicane_apron') {
            // Curved walled S-chicane with steep 20m walls hugging both edges of the curved track
            const edgeFade = smooth01(Math.min(x, len - x) / 35);
            const shift =
              edgeFade * CHICANE_APRON_SWING_M * Math.sin((2 * Math.PI * x) / CHICANE_APRON_PERIOD_M);
            sl.canyonWidth = lerp(sl.canyonWidth, Math.min(sl.canyonWidth, CHICANE_APRON_HALF_W * 2), edgeFade);
            sl.wallHeight = lerp(sl.wallHeight, CHICANE_APRON_WALL_HEIGHT_M, edgeFade);
            sl.center.addScaledVector(sl.right, shift);
          } else if (feat === 'precision_gate') {
            // Wide empty opening closing sharply into a very slim (pod width + 2m) normal track section
            const slimW = PRECISION_GATE_OPEN_HALF_W * 2;
            if (sl.distance >= precisionSlimStart) {
              sl.canyonWidth = Math.min(sl.canyonWidth, slimW);
            } else if (sl.distance > precisionCloseStart) {
              const t = smooth01((sl.distance - precisionCloseStart) / PRECISION_GATE_CLOSE_LEN_M);
              sl.canyonWidth = lerp(sl.canyonWidth, Math.min(sl.canyonWidth, slimW), t);
            }
            if (entryOff !== 0 || exitOff !== 0) {
              const offFrac = lerp(entryOff, exitOff, smooth01(p));
              const extraHalf = Math.max(0, (sl.canyonWidth - slimW) * 0.5);
              sl.center.addScaledVector(sl.right, -offFrac * extraHalf);
            }
          } else if (feat === 'pillar_slalom') {
            if (entryOff !== 0 || exitOff !== 0) {
              const offFrac = lerp(entryOff, exitOff, smooth01(p));
              const extraHalf = Math.max(0, (sl.canyonWidth - refNarrowW) * 0.5);
              sl.center.addScaledVector(sl.right, -offFrac * extraHalf);
            }
          } else if (feat === 'gully_dropin') {
            // Sharp 10m drop-in, flat narrow 18m trench floor, then a long smooth climb out
            const depth = 10;
            const dropEnd = 0.22;
            const floorEnd = 0.56;
            let off: number;
            if (p < dropEnd) off = -depth * smooth01(p / dropEnd);
            else if (p < floorEnd) off = -depth;
            else off = -depth * (1 - smooth01((p - floorEnd) / (1 - floorEnd)));
            sl.stepOffset = off;
            const trench = -off / depth;
            sl.canyonWidth = lerp(sl.canyonWidth, Math.min(sl.canyonWidth, 18), smooth01(trench));
          } else if (feat === 'overhang_gate') {
            if (x <= overhangCrestLen) {
              sl.stepOffset = OVERHANG_CREST_H_M * 0.5 * (1 - Math.cos((2 * Math.PI * x) / overhangCrestLen));
            } else {
              sl.stepOffset = 0;
            }
          } else if (feat === 'split_grip_curve' || feat === 'magma_wall_bend') {
            sl.featSign = turnSign;
          } else if (feat === 'cave_mouth_jump') {
            const rampEnd = CAVE_JUMP_RAMP_START_M + CAVE_JUMP_RAMP_LEN_M;
            const mouthX = rampEnd + CAVE_JUMP_GAP_LEN_M;
            sl.caveJumpMouthDist = d0 + mouthX;
            if (x <= rampEnd) {
              sl.caveJumpPhase = 'ramp';
              if (x >= CAVE_JUMP_RAMP_START_M) {
                const u = Math.min(1, (x - CAVE_JUMP_RAMP_START_M) / Math.max(1, CAVE_JUMP_RAMP_LEN_M - this.sliceStepM));
                sl.stepOffset = u * u * CAVE_JUMP_LIP_H_M;
              } else {
                sl.stepOffset = 0;
              }
            } else if (x < mouthX) {
              sl.caveJumpPhase = 'gap';
              sl.stepOffset = 0;
            } else {
              sl.caveJumpPhase = 'cave';
              sl.stepOffset = 0;
            }
          }
        }
        if (feat === 'precision_gate') {
          // Right after the slim section ends, open smoothly straight into the next section's width
          // without ever clamping sections further down the track.
          const slimW = PRECISION_GATE_OPEN_HALF_W * 2;
          let minIdx = end + 1;
          let nextW = 30;
          let minSeen = Infinity;
          for (let k = end + 1; k < this.slices.length && this.slices[k].distance - d1 <= 90; k++) {
            if (this.slices[k].canyonWidth < minSeen) {
              minSeen = this.slices[k].canyonWidth;
              minIdx = k;
            }
          }
          if (Number.isFinite(minSeen)) nextW = minSeen;
          const openSpanM = 18;
          for (let k = end + 1; k < this.slices.length; k++) {
            const sl = this.slices[k];
            const after = sl.distance - d1;
            if (k > minIdx && after > openSpanM) break;
            const tOpen = smooth01(after / openSpanM);
            const targetW = k <= minIdx ? lerp(slimW, nextW, tOpen) : lerp(slimW, sl.canyonWidth, tOpen);
            sl.canyonWidth = Math.min(sl.canyonWidth, targetW);
          }
        }
      } else if (isWideOpenFeature(feat)) {
        const start = i;
        while (i < this.slices.length && this.slices[i].feature === feat) i++;
        const end = i - 1;
        const d0 = this.slices[start].distance;
        const d1 = this.slices[end].distance;
        const len = Math.max(1, d1 - d0);
        const { rz: bowlRz } = bowlArenaSemiAxes(len);
        const entryOff = THREE.MathUtils.clamp(this.slices[start].entryOffsetFrac ?? 0, -0.85, 0.85);
        const exitOff = THREE.MathUtils.clamp(this.slices[start].exitOffsetFrac ?? 0, -0.85, 0.85);
        const refNarrowW = Math.min(
          36,
          start > 0 ? this.slices[start - 1].canyonWidth : 30,
          end + 1 < this.slices.length ? this.slices[end + 1].canyonWidth : 30
        );
        for (let k = start; k <= end; k++) {
          const sl = this.slices[k];
          const x = sl.distance - d0;
          const p = x / len;
          sl.featSpanStart = d0;
          sl.featSpanEnd = d1;
          if (feat === 'bowl_arena') {
            // Smoothly flared oval arena around the expanded sunken bowl with tight outer rim lanes
            const a = x - len * 0.5;
            const uBell = Math.min(1, Math.abs(a) / Math.max(1, len * 0.5));
            const flare = 0.5 * (1 + Math.cos(Math.PI * uBell));
            const baseHalf = Math.min(sl.canyonWidth * 0.5, refNarrowW * 0.5 + 8);
            const peakHalf = Math.max(baseHalf, bowlRz + BOWL_RIM_LANE_M);
            sl.canyonWidth = lerp(baseHalf, peakHalf, flare) * 2;
          } else if (feat === 'funnel_narrows') {
            sl.canyonWidth = funnelWidth(sl.canyonWidth, p);
          }
          if (entryOff !== 0 || exitOff !== 0) {
            const offFrac = lerp(entryOff, exitOff, smooth01(p));
            const extraHalf = Math.max(0, (sl.canyonWidth - refNarrowW) * 0.5);
            sl.center.addScaledVector(sl.right, -offFrac * extraHalf);
          }
        }
        if (feat === 'funnel_narrows') {
          // Keep the gate tight for a while after the span, then let it open back up gently
          const gateW = this.slices[end].canyonWidth;
          for (let k = end + 1; k < this.slices.length; k++) {
            const sl = this.slices[k];
            const t = (sl.distance - d1) / 70;
            if (t >= 1) break;
            sl.canyonWidth = Math.min(sl.canyonWidth, lerp(gateW, sl.canyonWidth, smooth01(t)));
          }
        }
      } else if (feat === 'kicker_rollers' || feat === 'glide_valley' || feat === 'gap_ramp') {
        // Split-route span profiles (heights relative to the straight line between the span ends)
        const start = i;
        while (i < this.slices.length && this.slices[i].feature === feat) i++;
        const end = i - 1;
        const d0 = this.slices[start].distance;
        const d1 = this.slices[end].distance;
        const len = Math.max(1, d1 - d0);
        const y0 = this.slices[Math.max(0, start - 1)].center.y;
        const y1 = this.slices[Math.min(this.slices.length - 1, end + 1)].center.y;
        for (let k = start; k <= end; k++) {
          const sl = this.slices[k];
          const x = sl.distance - d0;
          sl.featSpanStart = d0;
          sl.featSpanEnd = d1;
          const base = lerp(y0, y1, x / len);
          if (feat === 'gap_ramp') {
            // Flat run-up at the span's start height (the gap that follows takes the drop)
            sl.stepOffset = y0 + gapRampHeight(x, len) - sl.center.y;
            continue;
          }
          const h = feat === 'kicker_rollers' ? kickerRollerHeight(x, len) : glideValleyHeight(x, len);
          sl.stepOffset = base + h - sl.center.y;
        }
      } else if (feat === 'kicker_ramp') {
        const start = i;
        while (i < this.slices.length && this.slices[i].feature === 'kicker_ramp') i++;
        const end = i - 1;
        const d0 = this.slices[start].distance;
        for (let k = start; k <= end; k++) {
          const x = this.slices[k].distance - d0;
          this.slices[k].kickerX = x;
          if (x <= KICKER_LIP_LENGTH_M) {
            const u = x / KICKER_LIP_LENGTH_M;
            // Concave ski-jump lip: gentle entry, steepest at the takeoff edge (~19°)
            this.slices[k].stepOffset = u * u * KICKER_LIP_HEIGHT_M;
          } else {
            this.slices[k].stepOffset = 0;
          }
        }
      } else {
        i++;
      }
    }
  }

  private interpolateStationProps(
    stations: TrackStationDef[],
    u: number
  ): {
    canyonWidth: number;
    wallHeight: number;
    bankingDeg: number;
    feature: TrackFeature;
    voidGapLengthM?: number;
    shelfOpenSide?: 'left' | 'right';
    windDir?: 1 | -1;
    entryOffsetFrac?: number;
    exitOffsetFrac?: number;
  } {
    if (this.isLoop) {
      const n = stations.length;
      const wrappedU = ((u % 1) + 1) % 1;
      const fIdx = wrappedU * n;
      const i0 = Math.floor(fIdx) % n;
      const i1 = (i0 + 1) % n;
      const t = fIdx - Math.floor(fIdx);
      const s0 = stations[i0];
      const s1 = stations[i1];
      const active = t < 0.5 ? s0 : s1;
      return {
        canyonWidth: lerp(s0.canyonWidth, s1.canyonWidth, t),
        wallHeight: lerp(s0.wallHeight, s1.wallHeight, t),
        bankingDeg: lerp(s0.bankingDeg, s1.bankingDeg, t),
        feature: active.feature ?? 'normal',
        voidGapLengthM: active.voidGapLengthM,
        shelfOpenSide: active.shelfOpenSide,
        windDir: active.windDir,
        entryOffsetFrac: active.entryOffsetFrac,
        exitOffsetFrac: active.exitOffsetFrac,
      };
    }

    const fIdx = u * (stations.length - 1);
    const i0 = Math.min(stations.length - 1, Math.floor(fIdx));
    const i1 = Math.min(stations.length - 1, i0 + 1);
    const t = fIdx - i0;
    const s0 = stations[i0];
    const s1 = stations[i1];
    const active = t < 0.5 ? s0 : s1;

    return {
      canyonWidth: lerp(s0.canyonWidth, s1.canyonWidth, t),
      wallHeight: lerp(s0.wallHeight, s1.wallHeight, t),
      bankingDeg: lerp(s0.bankingDeg, s1.bankingDeg, t),
      feature: active.feature ?? 'normal',
      voidGapLengthM: active.voidGapLengthM,
      shelfOpenSide: active.shelfOpenSide,
      windDir: active.windDir,
      entryOffsetFrac: active.entryOffsetFrac,
      exitOffsetFrac: active.exitOffsetFrac,
    };
  }

  private buildCheckpointList(
    stations: TrackStationDef[],
    curve: THREE.CatmullRomCurve3,
    totalLen: number
  ): void {
    let cpIdx = 1;
    if (this.isLoop) {
      stations.forEach((st, idx) => {
        if (idx === 0 || !st.checkpoint) return;
        const tStation = idx / stations.length;
        const pos = curve.getPoint(tStation);
        const tangent = curve.getTangent(tStation).normalize();
        const nearSlice = this.slices[this.findNearestSliceIndex(pos.x, pos.z, pos.y)];
        this.checkpoints.push({
          index: cpIdx++,
          position: pos,
          tangent,
          canyonWidth: st.canyonWidth,
          distance: nearSlice.distance,
          isFinish: false,
        });
      });

      const fPos = curve.getPoint(0);
      const fTan = curve.getTangent(0).normalize();
      this.checkpoints.push({
        index: cpIdx,
        position: fPos,
        tangent: fTan,
        canyonWidth: stations[0].canyonWidth,
        distance: totalLen,
        isFinish: true,
      });
      return;
    }

    stations.forEach((st, idx) => {
      if (!st.checkpoint) return;
      const tStation = idx / (stations.length - 1);
      const pos = curve.getPoint(tStation);
      const tangent = curve.getTangent(tStation).normalize();
      const nearSlice = this.slices[this.findNearestSliceIndex(pos.x, pos.z, pos.y)];
      let cpName = st.checkpointName;
      let cpFeature: TrackFeature | undefined;
      for (let k = idx + 1; k < stations.length; k++) {
        const f = stations[k].feature;
        if (f && f !== 'normal') {
          cpFeature = f;
          if (!cpName) {
            cpName = getTerrainLabel(f);
          }
          break;
        }
      }
      this.checkpoints.push({
        index: cpIdx++,
        position: pos,
        tangent,
        canyonWidth: st.canyonWidth,
        distance: nearSlice.distance,
        isFinish: false,
        name: cpName,
        feature: cpFeature,
      });
    });

    // Finish gate near last station
    const finishT = (stations.length - 1.5) / (stations.length - 1);
    const fPos = curve.getPoint(finishT);
    const fTan = curve.getTangent(finishT).normalize();
    const nearFinish = this.slices[this.findNearestSliceIndex(fPos.x, fPos.z, fPos.y)];
    this.checkpoints.push({
      index: cpIdx,
      position: fPos,
      tangent: fTan,
      canyonWidth: stations[stations.length - 1].canyonWidth,
      distance: nearFinish.distance,
      isFinish: true,
    });
  }

  private buildTerrainMesh(): void {
    // Wide-open and fine-detail starlight elements need a finer lateral grid; every other map keeps 32 steps
    const lateralSteps = this.slices.some(
      (sl) =>
        isWideOpenFeature(sl.feature) ||
        sl.feature === 'lunar_craters' ||
        sl.feature === 'ion_conduit'
    )
      ? 96
      : 32;
    const cols = lateralSteps + 1;
    const rows = this.slices.length;

    const positions = new Float32Array(rows * cols * 3);
    const normals = new Float32Array(rows * cols * 3);
    const colors = new Float32Array(rows * cols * 3);
    const uvs = new Float32Array(rows * cols * 2);

    const pal = BIOME_PALETTES[this.biome];
    const colGroove = new THREE.Color(pal.groove);
    const colDirtEdge = new THREE.Color(pal.dirtEdge);
    const colTerra = new THREE.Color(pal.terra);
    const colWallStrata = new THREE.Color(pal.wallStrataTint);
    const colSandstone = new THREE.Color(pal.sandstone);
    const colRim = new THREE.Color(pal.rim);

    const colDuneCrest = new THREE.Color(TRACK_FEATURE_COLORS.duneCrest);
    const colDuneTrough = new THREE.Color(TRACK_FEATURE_COLORS.duneTrough);
    const colRidgeSpine = new THREE.Color(TRACK_FEATURE_COLORS.ridgeSpine);
    const colBridgeDeck = new THREE.Color(TRACK_FEATURE_COLORS.bridgeDeck);
    const colBridgeEdge = new THREE.Color(TRACK_FEATURE_COLORS.bridgeEdge);
    const colScreeDark = new THREE.Color(TRACK_FEATURE_COLORS.screeDark);
    const colCliffRim = new THREE.Color(TRACK_FEATURE_COLORS.cliffRim);
    const colHalfPipeRim = new THREE.Color(TRACK_FEATURE_COLORS.halfPipeRim);
    const colHazardCore = new THREE.Color(
      this.biome === 'badlands' || this.biome === 'starlight'
        ? TRACK_FEATURE_COLORS.hazardAcid
        : TRACK_FEATURE_COLORS.hazardLava
    );
    const colHazardLedge = new THREE.Color(TRACK_FEATURE_COLORS.hazardLedge);
    const colWaterBed = new THREE.Color(TRACK_FEATURE_COLORS.waterBed);
    const colWaterEdge = new THREE.Color(TRACK_FEATURE_COLORS.waterEdge);
    const colSiltBog = new THREE.Color(TRACK_FEATURE_COLORS.siltBog);
    const colShaleSlick = new THREE.Color(TRACK_FEATURE_COLORS.shaleSlick);
    const colVoidAbyss = new THREE.Color(TRACK_FEATURE_COLORS.voidAbyss);
    const colBlackIce = new THREE.Color(TRACK_FEATURE_COLORS.blackIce);
    const colBlackIceSheen = new THREE.Color(TRACK_FEATURE_COLORS.blackIceSheen);
    const colBiomeGravel = new THREE.Color(getBiomeGravelColor(this.biome));
    const colIceCurb = new THREE.Color(0x6da6cc);
    const colIonBed = new THREE.Color(TRACK_FEATURE_COLORS.bridgeDeck).multiplyScalar(0.56);
    const tmpCol = new THREE.Color();

    const viaductBlend = new Float32Array(rows);
    const blendRadius = 6;
    for (let r = 0; r < rows; r++) {
      const f = this.slices[r].feature;
      if (f === 'bridge_deck' || isHelixDeck(f)) {
        viaductBlend[r] = 1;
      } else {
        let minDist = blendRadius + 1;
        for (let k = Math.max(0, r - blendRadius); k <= Math.min(rows - 1, r + blendRadius); k++) {
          const fk = this.slices[k].feature;
          if (fk === 'bridge_deck' || isHelixDeck(fk)) {
            minDist = Math.min(minDist, Math.abs(k - r));
          }
        }
        viaductBlend[r] = minDist <= blendRadius ? 1 - minDist / (blendRadius + 1) : 0;
      }
    }

    // Open-flank blend (cliff_shelf / rim_road): neighbouring rows fade their canyon walls
    // into the open drop so the wall doesn't start/stop as a thin blade.
    // Index 0 = left (-right) side, 1 = right side. Stays all-zero for maps without these features.
    const openBlendL = new Float32Array(rows);
    const openBlendR = new Float32Array(rows);
    const openSlopeL = new Float32Array(rows);
    const openSlopeR = new Float32Array(rows);
    const openBlendRadius = 14;
    for (let r = 0; r < rows; r++) {
      const sign = oneSideOpenSign(this.slices[r]);
      if (sign === 0) continue;
      const slope = 2.4;
      for (let k = Math.max(0, r - openBlendRadius); k <= Math.min(rows - 1, r + openBlendRadius); k++) {
        const w = smooth01(1 - Math.abs(k - r) / (openBlendRadius + 1));
        if (sign < 0 && w > openBlendL[k]) {
          openBlendL[k] = w;
          openSlopeL[k] = slope;
        }
        if (sign > 0 && w > openBlendR[k]) {
          openBlendR[k] = w;
          openSlopeR[k] = slope;
        }
      }
    }

    const bankKerbThreshold = THREE.MathUtils.degToRad(10);

    for (let r = 0; r < rows; r++) {
      const s = this.slices[r];
      const halfW = s.canyonWidth * 0.5;
      const vBlend = viaductBlend[r];
      const flatRamp =
        s.feature === 'jump_lip' ||
        s.feature === 'landing_slope' ||
        s.feature === 'bridge_deck' ||
        s.feature === 'cliff_drop' ||
        s.feature === 'tabletop_jump' ||
        s.feature === 'stepped_cascade' ||
        s.feature === 'crumbling_bridge';
      const openEdge =
        s.feature === 'bridge_deck' ||
        s.feature === 'crumbling_bridge' ||
        isVoidSlice(s) ||
        s.feature === 'crosswind_zone' ||
        isHelixDeck(s.feature);
      const isChasm = s.feature === 'chasm_floor';

      const isViaductDeck =
        s.feature === 'bridge_deck' || isHelixDeck(s.feature);
      const isRockSpanRow = s.variant === 'rock_bridge_pair';
      const isCompactOpenEdge =
        (s.feature === 'crumbling_bridge' && !isRockSpanRow) ||
        s.feature === 'crosswind_zone' ||
        isVoidSlice(s);
      const isBankedTurn = Math.abs(s.bankingRad) >= bankKerbThreshold;

      for (let c = 0; c < cols; c++) {
        const latNorm = (c / lateralSteps) * 2 - 1;
        const absN = Math.abs(latNorm);
        const sideOpenSign = oneSideOpenSign(s);
        const shelfOpenCol = sideOpenSign !== 0 && Math.sign(latNorm) === sideOpenSign;
        const forkInnerCol =
          s.forkInnerSign !== undefined && absN > 0.55 && Math.sign(latNorm) === s.forkInnerSign;
        // Fade toward an open flank on rows next to an open-flank span (0 for all other rows)
        const flankBlend =
          shelfOpenCol || absN <= 0.55
            ? 0
            : latNorm < 0
              ? openBlendL[r]
              : openBlendR[r];
        const flankSlope = latNorm < 0 ? openSlopeL[r] : openSlopeR[r];
        let d = 0;
        let wallFrac = 0;
        if (absN <= 0.55) {
          d = (latNorm / 0.55) * halfW;
        } else {
          wallFrac = (absN - 0.55) / 0.45;
          const curbW = s.feature === 'bridge_deck' ? 1.4 : 2.6;
          let viaductD = 0;
          if (wallFrac <= 0.45) {
            viaductD = Math.sign(latNorm) * (halfW + (wallFrac / 0.45) * curbW);
          } else {
            const wrapT = (wallFrac - 0.45) / 0.55;
            viaductD = Math.sign(latNorm) * (halfW + curbW - wrapT * (curbW + 1.4));
          }
          if (isViaductDeck) {
            d = viaductD;
          } else if (isRockSpanRow) {
            // Rock Bridge Pair: the canyon walls stand back from the spans across the open chasm
            d = Math.sign(latNorm) * (halfW + ROCK_SPAN_CHASM_MARGIN_M + wallFrac * wallFrac * 62);
          } else {
            let baseOuter = shelfOpenCol ? 46 : isCompactOpenEdge ? 18 : 68;
            if (forkInnerCol) {
              // Split-route fork: never extend past the middle of the island between the two routes
              baseOuter = Math.min(baseOuter, s.forkReach ?? 0);
            }
            const canyonD = Math.sign(latNorm) * (halfW + wallFrac * wallFrac * baseOuter);
            d = lerp(canyonD, viaductD, vBlend);
            if (flankBlend > 0) {
              d = lerp(d, Math.sign(latNorm) * (halfW + wallFrac * wallFrac * 46), flankBlend);
            }
          }
        }

        const wx = s.center.x + s.right.x * d;
        const wz = s.center.z + s.right.z * d;
        const absD = Math.abs(d);
        const noise = (hash2D(wx * 0.08, wz * 0.08) - 0.5) * 2;
        const macroFbm = fbm2D(wx * 0.022, wz * 0.022);

        let wy = s.center.y;
        let aoFactor = 1.0;

        if (absD <= halfW) {
          const uFloor = absD / halfW;
          const bank = d * Math.tan(s.bankingRad);

          if (s.feature === 'sand_dunes') {
            const duneWave = Math.sin(s.distance * 0.11 + d * 0.08) * 1.15;
            const trough = uFloor * uFloor * 1.2;
            wy += trough + bank + duneWave + noise * 0.15;
            const crestT = duneWave * 0.5 + 0.5;
            tmpCol.copy(colDuneTrough).lerp(colDuneCrest, crestT);
          } else if (s.feature === 'ridge_split') {
            const spine = Math.max(0, 1 - uFloor / 0.34);
            const spineH = Math.pow(spine, 1.6) * 3.6;
            const trough = uFloor * uFloor * 1.3;
            wy += trough + spineH + bank + noise * 0.22;
            tmpCol.copy(colGroove).lerp(colDirtEdge, uFloor);
            if (spine > 0.05) {
              tmpCol.lerp(colRidgeSpine, spine * 0.85);
            }
          } else if (s.feature === 'bridge_deck') {
            wy += bank;
            if (s.variant === 'ice_bridge') {
              // Underlying deck color beneath the glossy black-ice overlay
              tmpCol.copy(colBlackIce).lerp(colIceCurb, Math.pow(uFloor, 2.2) * 0.45);
            } else {
              tmpCol.copy(uFloor > 0.84 ? colBridgeEdge : colBridgeDeck);
            }
          } else if (s.feature === 'rough_scree') {
            const trough = uFloor * uFloor * 1.5;
            const boulders = Math.sin(wx * 0.35) * Math.cos(wz * 0.35) * 0.55;
            wy += trough + bank + noise * 0.7 + boulders;
            tmpCol.copy(colScreeDark).lerp(colDirtEdge, 0.35 + noise * 0.25);
          } else if (s.feature === 'split_terrace') {
            const tStep = THREE.MathUtils.clamp((2.2 - d) / 4.4, 0, 1);
            const terraceH = tStep * tStep * (3 - 2 * tStep) * (s.terraceHeight ?? 0);
            const subU = Math.abs(Math.abs(d) - halfW * 0.5) / (halfW * 0.5);
            const subTrough = subU * subU * 0.65;
            wy += terraceH + subTrough + bank * 0.4;
            if (tStep > 0.08 && tStep < 0.92 && (s.terraceHeight ?? 0) > 1.0) {
              tmpCol.copy(colTerra).lerp(colCliffRim, 0.45);
            } else if (d < 0) {
              tmpCol.copy(colDirtEdge).lerp(colCliffRim, uFloor > 0.85 ? 0.6 : 0.15);
            } else {
              tmpCol.copy(colGroove).lerp(colDirtEdge, uFloor * 0.5);
            }
          } else if (s.feature === 'cliff_drop') {
            wy += bank;
            tmpCol.copy(uFloor > 0.78 ? colCliffRim : colSandstone);
          } else if (s.feature === 'pillar_slalom') {
            const trough = uFloor * uFloor * 1.1;
            wy += trough + bank + noise * 0.25;
            tmpCol.copy(colGroove).lerp(colDirtEdge, Math.pow(uFloor, 1.4));
          } else if (s.feature === 'half_pipe') {
            const pipeH = Math.pow(uFloor, 2.2) * 7.2;
            wy += pipeH + bank * 0.6;
            tmpCol.copy(colGroove).lerp(uFloor > 0.84 ? colHalfPipeRim : colSandstone, Math.pow(uFloor, 1.4));
          } else if (s.feature === 'wallride_bowl') {
            const bowlH = Math.pow(uFloor, 2.0) * 8.4;
            wy += bowlH + bank * 1.3;
            tmpCol.copy(colBridgeDeck).lerp(uFloor > 0.8 ? colCliffRim : colDirtEdge, uFloor);
          } else if (s.feature === 'stepped_cascade' || s.feature === 'tabletop_jump') {
            const trough = uFloor * uFloor * 0.45;
            wy += (s.stepOffset ?? 0) + trough + bank;
            tmpCol.copy(uFloor > 0.82 ? colCliffRim : colSandstone).lerp(colGroove, 0.35);
          } else if (s.feature === 'void_gap') {
            wy -= 4.0;
            tmpCol.copy(colVoidAbyss);
          } else if (isRockSpanRow) {
            // Rock Bridge Pair: no canyon floor here (open chasm); the spans are built separately
            wy += bank;
            tmpCol.copy(colGroove);
          } else if (s.feature === 'crumbling_bridge') {
            const chunkIdx = Math.floor(s.distance / 14);
            const sideSeed = d >= 0 ? 11 : 29;
            const slabMissing = uFloor > 0.54 && hash2D(chunkIdx, sideSeed) > 0.44;
            if (slabMissing) {
              wy -= 48;
              tmpCol.copy(colVoidAbyss);
            } else {
              wy += bank + noise * 0.08;
              tmpCol.copy(uFloor > 0.48 ? colCliffRim : colBridgeDeck);
            }
          } else if (s.feature === 'hazard_pit') {
            if (uFloor < HAZARD_CORE_U) {
              wy -= 0.65 * (1 - uFloor / HAZARD_CORE_U);
              tmpCol.copy(colHazardCore).lerp(colHazardLedge, (uFloor / HAZARD_CORE_U) * 0.35);
            } else {
              wy += 1.35 + (uFloor - HAZARD_CORE_U) * 0.8 + bank * 0.5;
              tmpCol.copy(colHazardLedge).lerp(colSandstone, (uFloor - HAZARD_CORE_U) / (1 - HAZARD_CORE_U));
            }
          } else if (s.feature === 'silt_trench') {
            const ribbonCenter = getSiltRibbonCenter(s.distance, halfW);
            const distRibbon = Math.abs(d - ribbonCenter);
            if (distRibbon <= SILT_RIBBON_HALF_WIDTH) {
              wy += 0.65 + bank;
              tmpCol.copy(colSandstone).lerp(colCliffRim, 0.25);
            } else {
              wy -= 0.35 + noise * 0.14 - bank;
              tmpCol.copy(colSiltBog).lerp(colDirtEdge, 0.18);
            }
          } else if (s.feature === 'off_camber') {
            const crown = (1 - uFloor * uFloor) * 1.85;
            wy += crown + bank;
            tmpCol.copy(colShaleSlick).lerp(colDirtEdge, uFloor * 0.45);
          } else if (s.feature === 'whoops_section') {
            const ripple = Math.sin(s.distance * 0.42) * 0.72;
            const trough = uFloor * uFloor * 1.1;
            wy += trough + bank + ripple;
            tmpCol.copy(colDuneTrough).lerp(colDuneCrest, ripple * 0.5 + 0.5);
          } else if (s.feature === 'water_ford') {
            wy += -0.3 + uFloor * uFloor * 0.85 + bank * 0.5;
            tmpCol.copy(colWaterBed).lerp(colWaterEdge, Math.pow(uFloor, 1.6) * 0.65);
          } else if (s.feature === 'asymmetric_fork') {
            const divDist = Math.abs(d - ASYM_FORK_DIVIDER_X);
            if (divDist < 3.8) {
              const ridge = Math.pow(1 - divDist / 3.8, 1.4) * 5.2;
              wy += ridge + bank;
              tmpCol.copy(colRidgeSpine).lerp(colTerra, 0.5);
            } else if (d < ASYM_FORK_DIVIDER_X) {
              wy += bank + 0.2;
              tmpCol.copy(colBridgeDeck).lerp(colHalfPipeRim, 0.22);
            } else {
              wy += uFloor * uFloor * 1.3 + bank + noise * 0.32;
              tmpCol.copy(colGroove).lerp(colDirtEdge, uFloor);
            }
          } else if (s.feature === 'double_apex') {
            const trough = uFloor * uFloor * 1.25;
            wy += trough + bank;
            const kerbStripe = uFloor > 0.78 && Math.floor(s.distance / 6) % 2 === 0;
            tmpCol.copy(kerbStripe ? colCliffRim : colGroove).lerp(colDirtEdge, uFloor * 0.6);
          } else if (s.feature === 'funnel_squeeze') {
            const trough = uFloor * uFloor * 1.1;
            wy += trough + bank;
            const chevron = uFloor > 0.72 && Math.floor((s.distance - absD * 1.5) / 8) % 2 === 0;
            tmpCol.copy(chevron ? colCliffRim : colGroove).lerp(colSandstone, uFloor * 0.5);
          } else if (isHelixDeck(s.feature)) {
            wy += bank + uFloor * uFloor * 0.5;
            tmpCol.copy(uFloor > 0.82 ? colHalfPipeRim : colBridgeDeck);
          } else if (s.feature === 'cliff_shelf') {
            wy += uFloor * uFloor * 0.6 + bank + noise * 0.12;
            tmpCol.copy(colGroove).lerp(colSandstone, Math.pow(uFloor, 1.2) * 0.58);
          } else if (s.feature === 'ice_sheet') {
            wy += uFloor * uFloor * 0.5 + bank;
            tmpCol.copy(colBlackIce).lerp(colBlackIceSheen, 0.12);
            if (uFloor > 0.84) tmpCol.lerp(colDirtEdge, smooth01((uFloor - 0.84) / 0.16));
          } else if (s.feature === 'split_grip_curve') {
            // Inside half of bend: ultra-slick glassy black ice; outside half: high-grip dark basalt
            const iceSide = s.featSign ?? 1;
            const onIce = d * iceSide > 0;
            wy += uFloor * uFloor * 0.45 + bank + (onIce ? 0 : noise * 0.16);
            if (onIce) {
              tmpCol.copy(colBlackIce).lerp(colBlackIceSheen, 0.12);
              if (uFloor > 0.86) tmpCol.lerp(colDirtEdge, smooth01((uFloor - 0.86) / 0.14));
            } else {
              tmpCol.copy(colGroove).lerp(colHazardLedge, 0.38).lerp(colTerra, uFloor * 0.28);
            }
          } else if (s.feature === 'thermal_stream') {
            // Scorched dark volcanic basalt bisected by a smooth wet riverbed (animated water & magma overlays sit on top)
            const streamC = getThermalStreamCenter(s.distance, halfW);
            const distStream = Math.abs(d - streamC);
            const bankBlend = smooth01((distStream - THERMAL_STREAM_HALF_WIDTH) / 2.2);
            if (distStream <= THERMAL_STREAM_HALF_WIDTH) {
              const edgeT = distStream / THERMAL_STREAM_HALF_WIDTH;
              wy += -0.35 * (1 - edgeT * edgeT) + bank;
              tmpCol.copy(colWaterBed).multiplyScalar(0.55).lerp(colHazardLedge, Math.pow(edgeT, 1.5) * 0.65);
            } else {
              wy += uFloor * uFloor * 0.55 + bank + noise * 0.09;
              tmpCol.copy(colHazardLedge).lerp(colTerra, 0.18 + bankBlend * 0.1);
            }
          } else if (s.feature === 'magma_wall_bend') {
            // Sweeping dark basalt bend (animated glowing magma fissure overlay hugs the inside floor & cliff wall)
            const magmaSide = s.featSign ?? 1;
            const distWall = halfW - d * magmaSide;
            const charT = smooth01(1 - distWall / 7.0);
            wy += uFloor * uFloor * 0.45 + bank + noise * 0.08;
            tmpCol.copy(colGroove).lerp(colHazardLedge, 0.42 + charT * 0.45);
          } else if (s.feature === 'chicane_apron') {
            // Smooth high-grip curved chicane track floor framed by steep 20m walls (no gravel)
            wy += uFloor * uFloor * 0.28 + bank + noise * 0.04;
            tmpCol.copy(colGroove).lerp(colBridgeDeck, 0.22).lerp(colDirtEdge, uFloor * 0.2);
          } else if (s.feature === 'precision_gate') {
            // Natural biome canyon floor (wide empty opening closing into a very slim normal track section)
            wy += uFloor * uFloor * 1.1 + bank + noise * 0.14;
            tmpCol.copy(colGroove).lerp(colDirtEdge, Math.pow(uFloor, 1.3));
          } else if (s.feature === 'barrier_hurdle') {
            wy += uFloor * uFloor * 0.6 + bank + noise * 0.12;
            tmpCol.copy(colGroove).lerp(colSandstone, uFloor * 0.5);
          } else if (s.feature === 'ion_conduit') {
            // Gently recessed weathered induction channel embedded in powdery lunar regolith
            const railCenter = getIonConduitCenter(s.distance, halfW);
            const distRail = Math.abs(d - railCenter);
            const channelT = 1 - smooth01((distRail - (ION_CONDUIT_HALF_WIDTH - 0.6)) / 2.2);
            const regolithY = uFloor * uFloor * 0.65 + noise * 0.16;
            const channelY = -0.14 + noise * 0.03;
            wy += lerp(regolithY, channelY, channelT) + bank;
            tmpCol.copy(colGroove).lerp(colBiomeGravel, 0.52).lerp(colDirtEdge, uFloor * 0.35);
            if (channelT > 0.001) {
              tmpCol.lerp(colIonBed, channelT * 0.85);
            }
          } else if (s.feature === 'obsidian_trench') {
            // Sleek dark volcanic-glass canyon floor (glossy obsidian surface & glowing edge strips sit on top)
            wy += uFloor * uFloor * 0.55 + bank + noise * 0.06;
            tmpCol.copy(colTerra).lerp(colBlackIce, 0.35);
          } else if (s.feature === 'debris_field_slalom') {
            // Scorched wreckage slalom bed
            wy += uFloor * uFloor * 1.15 + bank + noise * 0.24;
            tmpCol.copy(colGroove).lerp(colDirtEdge, 0.45).lerp(colScreeDark, 0.28);
          } else if (s.feature === 'lunar_craters') {
            // Impact-scarred plain: shallow powdery bowls, hard-packed ejecta rims, smooth slate ridges
            const crater = getLunarCraterSample(
              s.distance,
              d,
              halfW,
              s.featSpanStart ?? s.distance,
              s.featSpanEnd ?? s.distance
            );
            wy += crater.height + uFloor * uFloor * 0.45 + bank + noise * (0.06 + crater.dustFactor * 0.14);
            tmpCol.copy(colGroove).lerp(colShaleSlick, 0.32);
            if (crater.dustFactor > 0.01) {
              tmpCol.lerp(colTerra, crater.dustFactor * 0.55).lerp(colBiomeGravel, crater.dustFactor * 0.38);
            }
            if (crater.rimFactor > 0.01) {
              tmpCol.lerp(colRim, crater.rimFactor * 0.62);
            }
          } else if (s.feature === 'cave_mouth_jump') {
            if (s.caveJumpPhase === 'gap') {
              wy -= 4.0;
              tmpCol.copy(colVoidAbyss);
            } else if (s.caveJumpPhase === 'ramp') {
              const x = s.distance - (s.featSpanStart ?? s.distance);
              const onRamp = x >= CAVE_JUMP_RAMP_START_M;
              wy += (s.stepOffset ?? 0) + uFloor * uFloor * 0.4 + bank;
              tmpCol
                .copy(onRamp ? colSandstone : colGroove)
                .lerp(colDirtEdge, uFloor * 0.42);
            } else {
              // Inside landing cavern: clean flat cavern floor
              wy += uFloor * uFloor * 0.45 + bank + noise * 0.08;
              tmpCol.copy(colGroove).lerp(colDirtEdge, uFloor * 0.45);
            }
          } else if (s.feature === 'crater_crossing') {
            // Central impact crater with punishing exit kicker rim, flanked by clean flat bypass lanes
            const spanStart = s.featSpanStart ?? s.distance;
            const spanEnd = s.featSpanEnd ?? s.distance;
            const mid = (spanStart + spanEnd) * 0.5;
            const radius = Math.max(12, Math.min(22, halfW * 0.62, (spanEnd - spanStart) * 0.5 - 4));
            const a = s.distance - mid;
            const rr = Math.hypot(a, d) / radius;
            let craterY = 0;
            if (rr < 1) {
              craterY = -8 * (1 - rr * rr) * (1 - rr * rr * 0.35);
            }
            // Raised rim ring, much taller on the exit (far) side to punish reckless center driving,
            // fading cleanly to 0 before the outer bypass lanes (|d| > radius + 6)
            const rimBand = Math.exp(-Math.pow(((rr - 1) * radius) / 5.5, 2));
            const exitBias = smooth01((a / radius + 0.2) / 0.9);
            const laneFade = 1 - smooth01((Math.abs(d) - (radius + 2.5)) / 4.5);
            craterY += rimBand * (0.6 + exitBias * 1.4) * laneFade;
            wy += craterY + bank + noise * (0.06 + laneFade * 0.1);
            if (Math.abs(d) > radius + 5.5) {
              // Clean outer bypass lane: smooth firm biome slate
              tmpCol.copy(colGroove).lerp(colSandstone, 0.28);
            } else {
              tmpCol
                .copy(colGroove)
                .lerp(colScreeDark, rr < 1 ? (1 - rr) * 0.65 : 0)
                .lerp(colRim, rimBand * 0.42);
            }
          } else if (s.feature === 'pinch_chicane') {
            // Flat floor right up to the bulging walls, so the bulge never acts as a ramp
            wy += uFloor * uFloor * 0.3 + bank + noise * 0.1;
            tmpCol.copy(colGroove).lerp(colDirtEdge, Math.pow(uFloor, 1.3));
          } else if (
            s.feature === 'compression_dip' ||
            s.feature === 'humpback_crest' ||
            s.feature === 'gully_dropin' ||
            s.feature === 'overhang_gate'
          ) {
            wy += (s.stepOffset ?? 0) + uFloor * uFloor * 0.45 + bank;
            if (s.feature === 'gully_dropin') {
              const depthT = Math.min(1, -(s.stepOffset ?? 0) / 10);
              tmpCol.copy(colDirtEdge).lerp(colScreeDark, depthT * 0.55).lerp(colGroove, 0.3 * (1 - depthT));
            } else if (s.feature === 'overhang_gate') {
              const x = s.distance - (s.featSpanStart ?? s.distance);
              const len = Math.max(1, (s.featSpanEnd ?? s.distance) - (s.featSpanStart ?? s.distance));
              const crestLen = Math.min(OVERHANG_CREST_MAX_LEN_M, len * 0.48);
              if (x <= crestLen) {
                tmpCol.copy(colSandstone).lerp(colGroove, 0.32);
              } else {
                tmpCol.copy(colGroove).lerp(colScreeDark, 0.35).lerp(colDirtEdge, uFloor * 0.35);
              }
            } else {
              tmpCol.copy(colGroove).lerp(colDirtEdge, Math.pow(uFloor, 1.3));
            }
          } else if (isWideOpenFeature(s.feature)) {
            const wf = sampleWideFloor(s, s.distance, d, halfW);
            wy += wf.h + bank + noise * 0.08;
            switch (wf.tone) {
              case WideTone.Bank:
                tmpCol.copy(colDirtEdge).lerp(colRim, wf.shade * 0.35);
                break;
              case WideTone.WetChannel:
                tmpCol.copy(colSiltBog).multiplyScalar(0.72).lerp(colWaterBed, 0.28 * (1 - wf.shade));
                break;
              case WideTone.FirmChannel:
                tmpCol.copy(colSandstone).lerp(colRim, 0.38 * (1 - wf.shade));
                break;
              case WideTone.Dune:
                tmpCol.copy(colDuneTrough).lerp(colDuneCrest, smooth01((wf.shade - 0.25) / 0.6));
                break;
              case WideTone.Bowl:
                tmpCol.copy(colScreeDark).lerp(colGroove, 0.35 + wf.shade * 0.45);
                break;
              case WideTone.Rim:
                tmpCol.copy(colSandstone).lerp(colRim, 0.28 * wf.shade);
                break;
              case WideTone.IslandTop:
                tmpCol.copy(colSandstone).lerp(colTerra, 0.25);
                break;
              case WideTone.IslandCliff:
                tmpCol.copy(colTerra).lerp(colWallStrata, 0.4);
                break;
              case WideTone.Chevron:
                tmpCol.copy(colRim).lerp(colSandstone, 0.35);
                break;
              default:
                tmpCol.copy(colGroove).lerp(colDirtEdge, Math.pow(uFloor, 1.3));
            }
          } else if (s.feature === 'fork_mouth') {
            // Flat floor so the two routes' floors meet cleanly where they overlap
            wy += bank;
            tmpCol.copy(colGroove).lerp(colSandstone, 0.25 + uFloor * 0.25);
          } else if (s.feature === 'gap_ramp') {
            wy += (s.stepOffset ?? 0) + bank;
            const x = s.distance - (s.featSpanStart ?? s.distance);
            const len = (s.featSpanEnd ?? s.distance) - (s.featSpanStart ?? s.distance);
            const isRamp = gapRampHeight(x, len) > 0.02;
            tmpCol.copy(isRamp ? colSandstone : colGroove).lerp(colDirtEdge, uFloor * 0.4);
          } else if (s.feature === 'kicker_rollers' || s.feature === 'glide_valley') {
            wy += (s.stepOffset ?? 0) + uFloor * uFloor * 0.45 + bank;
            const x = s.distance - (s.featSpanStart ?? s.distance);
            const len = (s.featSpanEnd ?? s.distance) - (s.featSpanStart ?? s.distance);
            const isLip =
              s.feature === 'kicker_rollers'
                ? kickerRollerHeight(x, len) > 0.05
                : x <= GLIDE_LIP_LEN_M;
            if (isLip) {
              tmpCol.copy(colSandstone).lerp(colRim, 0.2).lerp(colGroove, uFloor * 0.25);
            } else if (isGlideValleyFloor(s)) {
              // Rough boulder-strewn valley floor
              wy += noise * 0.5;
              tmpCol.copy(colScreeDark).lerp(colDirtEdge, 0.3 + noise * 0.2);
            } else {
              tmpCol.copy(colGroove).lerp(colDirtEdge, uFloor * 0.45);
            }
          } else if (s.feature === 'vent_floor') {
            // Volcanic vent flats: dark scorched basalt (animated glowing magma fissure overlay sits on top)
            wy += uFloor * uFloor * 0.6 + bank + noise * 0.08;
            tmpCol.copy(colHazardLedge).lerp(colTerra, 0.24 + (macroFbm * 0.5 + 0.5) * 0.14);
          } else if (s.feature === 'kicker_ramp') {
            wy += (s.stepOffset ?? 0) + uFloor * uFloor * 0.45 + bank;
            const x = s.kickerX ?? 0;
            if (x <= KICKER_LIP_LENGTH_M) {
              tmpCol.copy(colSandstone).lerp(colRim, 0.22).lerp(colGroove, uFloor * 0.22);
            } else {
              tmpCol.copy(colGroove).lerp(colDirtEdge, uFloor * 0.45);
            }
          } else {
            const trough = uFloor * uFloor * 1.4;
            const floorJitter = flatRamp || isChasm ? 0 : noise * 0.2;
            wy += trough + bank + floorJitter;
            tmpCol.copy(colGroove).lerp(colDirtEdge, Math.pow(uFloor, 1.3));
            // Subtle racing groove wear down the centerline
            if (!flatRamp && uFloor < 0.35) {
              aoFactor *= lerp(0.9, 1.0, uFloor / 0.35);
            }
          }

          // Banked-turn outer kerb rumble accent
          if (isBankedTurn && uFloor > 0.85 && Math.sign(d) !== Math.sign(s.bankingRad)) {
            if (Math.floor(s.distance / 8) % 2 === 0) {
              tmpCol.lerp(colCliffRim, 0.38);
            }
          }

          // Subtle AO darkening right against canyon walls
          if (!openEdge && uFloor > 0.82) {
            aoFactor *= lerp(1.0, 0.78, (uFloor - 0.82) / 0.18);
          }
        } else {
          // Fork island walls are squeezed sideways; keep the normal wall profile shape
          const wallD =
            forkInnerCol && (s.forkReach ?? 0) < FORK_WALL_REACH_M
              ? wallFrac * wallFrac * FORK_WALL_REACH_M
              : absD - halfW;
          const bank = Math.sign(d) * halfW * Math.tan(s.bankingRad);
          if (shelfOpenCol) {
            // Cliffside Shelf open side: thin lip, then a sheer plunge down the cliff face
            if (wallD <= 1.6) {
              wy += bank + (wallD / 1.6) * 0.6;
              tmpCol.copy(colCliffRim);
            } else {
              wy += bank + 0.6 - (wallD - 1.6) * 2.4 + noise * 1.2 + macroFbm * 3.0;
              const band = 0.5 + 0.5 * Math.sin(wy * 0.42 + macroFbm * 2.6);
              tmpCol.copy(colTerra).lerp(colWallStrata, band * 0.55).lerp(colRim, 0.25);
            }
          } else if (isRockSpanRow) {
            // Rock Bridge Pair chasm: sheer slot face down into the abyss, then the canyon wall and rim
            const q = Math.max(0, wallD - ROCK_SPAN_CHASM_MARGIN_M);
            if (q <= 7) {
              const t = q / 7;
              wy += bank - ROCK_SPAN_CHASM_DEPTH_M + (ROCK_SPAN_CHASM_DEPTH_M - 5) * (1 - Math.pow(1 - t, 3)) + noise * 1.4;
              const band = 0.5 + 0.5 * Math.sin(wy * 0.42 + macroFbm * 2.6);
              const depthFrac = THREE.MathUtils.clamp((s.center.y - wy) / 110, 0, 0.88);
              tmpCol.copy(colTerra).lerp(colWallStrata, band * 0.55).lerp(colVoidAbyss, depthFrac);
              aoFactor *= 0.82;
            } else if (q <= 31) {
              const wFrac = (q - 7) / 24;
              const wallProfile = Math.floor(wFrac * 4.5) * 0.11 + wFrac * 0.89;
              const cliffSculpt = macroFbm * (3.8 * wFrac) + noise * 1.6;
              wy += bank - 5 + wallProfile * (6.4 + s.wallHeight) + cliffSculpt;
              const band = 0.5 + 0.5 * Math.sin(wy * 0.42 + macroFbm * 2.6);
              tmpCol
                .copy(colTerra)
                .lerp(colWallStrata, band * 0.55)
                .lerp(colSandstone, Math.min(1, wFrac * 1.35));
            } else {
              const rimFrac = Math.min(1, (q - 31) / 44);
              const rimSculpt = macroFbm * 7.5 + noise * 2.6;
              wy += 1.4 + bank + s.wallHeight + rimFrac * 6.5 + rimSculpt;
              const band = 0.5 + 0.5 * Math.sin(wy * 0.35 + macroFbm * 2.1);
              tmpCol.copy(colSandstone).lerp(colWallStrata, band * 0.25).lerp(colRim, rimFrac);
            }
          } else if (openEdge) {
            if (isVoidSlice(s)) {
              wy -= 4.0;
              tmpCol.copy(colVoidAbyss);
            } else if (isViaductDeck) {
              const curbH = s.feature === 'bridge_deck' ? 0.45 : 1.8;
              const isIceBridge = s.variant === 'ice_bridge';
              if (wallFrac <= 0.45) {
                wy += bank + (wallFrac / 0.45) * curbH;
                tmpCol.copy(isIceBridge ? colIceCurb : colBridgeEdge);
              } else {
                const wrapT = (wallFrac - 0.45) / 0.55;
                wy += bank + curbH - wrapT * 4.0;
                tmpCol.copy(isIceBridge ? colBlackIce : colBridgeDeck).multiplyScalar(0.55);
              }
            } else if (wallD <= 3.5) {
              wy += bank + (wallD / 3.5) * 1.8;
              tmpCol.copy(colBridgeEdge);
            } else {
              wy += bank + 1.8 - (wallD - 3.5) * 1.15 + noise * 0.8 + macroFbm * 2.2;
              tmpCol.copy(colTerra).lerp(colRim, 0.5);
            }
          } else if (wallD <= 24) {
            const wFrac = wallD / 24;
            const isMagmaWallSide =
              s.feature === 'magma_wall_bend' && Math.sign(d) === (s.featSign ?? 1);
            // Pinch chicane, walled chicane, and precision narrows rise steeply right at the track edges;
            // magma wall uses a smooth continuous slope so the molten lava face drapes with zero clipping.
            const wallProfile =
              s.feature === 'chicane_apron'
                ? Math.min(1, wallD / 3.2)
                : s.feature === 'precision_gate'
                  ? Math.min(1, wallD / 4.5)
                  : s.feature === 'pinch_chicane'
                    ? Math.min(1, Math.pow(wFrac, 0.28))
                    : isMagmaWallSide
                      ? wFrac
                      : Math.floor(wFrac * 4.5) * 0.11 + wFrac * 0.89;
            const cliffSculpt =
              s.feature === 'pinch_chicane' || s.feature === 'chicane_apron'
                ? noise * 0.45
                : isMagmaWallSide
                  ? macroFbm * (1.8 * wFrac) + noise * 0.45
                  : macroFbm * (3.8 * wFrac) + noise * 1.6;
            const canyonY = 1.4 + bank + wallProfile * s.wallHeight + cliffSculpt;
            const curbY =
              bank +
              (wallFrac <= 0.45
                ? (wallFrac / 0.45) * 1.4
                : 1.4 - ((wallFrac - 0.45) / 0.55) * 3.8);
            wy += lerp(canyonY, curbY, vBlend);

            // Geological strata banding along wall height
            const band = 0.5 + 0.5 * Math.sin(wy * 0.42 + macroFbm * 2.6);
            tmpCol
              .copy(colTerra)
              .lerp(colWallStrata, band * 0.55)
              .lerp(colSandstone, Math.min(1, wFrac * 1.35));

            // Crease AO near wall base
            aoFactor *= lerp(0.76, 1.0, Math.min(1, wFrac * 3.2)) * lerp(1.0, 0.84, vBlend);
          } else {
            const rimFrac = Math.min(1, (wallD - 24) / 44);
            const rimSculpt = macroFbm * 7.5 + noise * 2.6;
            const canyonY = 1.4 + bank + s.wallHeight + rimFrac * 6.5 + rimSculpt;
            const curbY =
              bank +
              (wallFrac <= 0.45
                ? (wallFrac / 0.45) * 1.4
                : 1.4 - ((wallFrac - 0.45) / 0.55) * 3.8);
            wy += lerp(canyonY, curbY, vBlend);
            const band = 0.5 + 0.5 * Math.sin(wy * 0.35 + macroFbm * 2.1);
            tmpCol.copy(colSandstone).lerp(colWallStrata, band * 0.25).lerp(colRim, rimFrac);
          }
          if (s.feature === 'magma_wall_bend' && Math.sign(d) === (s.featSign ?? 1) && wallD <= 18) {
            // Dark scorched basalt lower cliff face (animated molten fissure overlay drapes over this face)
            const hGlow = smooth01(1 - wallD / 16);
            tmpCol.lerp(colHazardLedge, hGlow * 0.72);
          }
          if (forkInnerCol && !isViaductDeck && !openEdge && !shelfOpenCol) {
            // The dividing rock island prow rises smoothly only once the two routes have real
            // separation AND wall width (preventing paper-thin vertical rock fins at the mouth)
            const gapRise = smooth01(Math.max(0, (s.forkGap ?? 0) - 2) / 28);
            const reachRise = smooth01((s.forkReach ?? 0) / 8);
            const rise = gapRise * reachRise;
            const edgeY = s.center.y + bank;
            wy = edgeY + (wy - edgeY) * rise;
          }
          if (flankBlend > 0) {
            const flankWallD = Math.abs(d) - halfW;
            const openY =
              s.center.y +
              bank +
              (flankWallD <= 1.4
                ? (flankWallD / 1.4) * 0.4
                : 0.4 - Math.min((flankWallD - 1.4) * flankSlope, 100) + noise * 1.0);
            wy = lerp(wy, openY, flankBlend);
          }
        }

        // World-space fork junction clearance guard:
        // 1) Never allow ANY wall vertex of one route to cover or overhang the partner route's drivable floor.
        // 2) Slightly recess overlapping branch mouth floors below the main floor to eliminate Z-fighting.
        if (this.parentTrack !== null || this.branches.length > 0) {
          if (absN > 0.55) {
            const partners = this.parentTrack
              ? [this.parentTrack]
              : s.forkPartner
                ? [s.forkPartner]
                : s.feature === 'fork_mouth'
                  ? this.branches
                  : null;
            if (partners) {
              for (let pi = 0; pi < partners.length; pi++) {
                const info = this.getPartnerFloorClearance(wx, wy, wz, partners[pi]);
                if (info && info.clearance < 14.0) {
                  const tuckedY = info.floorY - 0.24;
                  if (info.clearance <= 1.5) {
                    wy = Math.min(wy, tuckedY);
                  } else {
                    const rampT = smooth01((info.clearance - 1.5) / 12.5);
                    wy = Math.min(wy, lerp(tuckedY, wy, rampT * rampT));
                  }
                }
              }
            }
          } else if (this.parentTrack !== null) {
            const info = this.getPartnerFloorClearance(wx, wy, wz, this.parentTrack);
            if (info && info.clearance < 2.0) {
              const overlapT = smooth01((2.0 - info.clearance) / 4.5);
              wy = lerp(wy, Math.min(wy, info.floorY - 0.08), overlapT);
            }
          }
        }

        const idx = (r * cols + c) * 3;
        positions[idx] = wx;
        positions[idx + 1] = wy;
        positions[idx + 2] = wz;

        const uvIdx = (r * cols + c) * 2;
        // Rock Bridge Pair chasm walls drop ~150m: let the texture keep tiling down the face
        const uvD = isRockSpanRow && absN > 0.55 ? d + Math.sign(d) * Math.max(0, s.center.y - wy) : d;
        uvs[uvIdx] = uvD / 16;
        uvs[uvIdx + 1] = s.distance / 16;

        if (s.feature === 'obsidian_trench') {
          tmpCol.multiplyScalar(0.32 * aoFactor);
        } else if (
          s.feature === 'cave' ||
          s.feature === 'stalactite_corridor' ||
          s.caveJumpPhase === 'cave'
        ) {
          tmpCol.multiplyScalar(0.62 * aoFactor);
        } else if (!isVoidSlice(s)) {
          const colJitter = (hash2D(wx * 0.23, wz * 0.23) - 0.5) * 0.065;
          tmpCol.offsetHSL(0, 0, colJitter);
          tmpCol.multiplyScalar(aoFactor);
        }

        colors[idx] = tmpCol.r;
        colors[idx + 1] = tmpCol.g;
        colors[idx + 2] = tmpCol.b;
      }
    }

    this.computeWallTops(positions, cols, lateralSteps);

    // Rock Bridge Pair: the floor strip of these rows is an open chasm (the spans are built
    // separately), so its quads are neither drawn nor collidable.
    const rockRow = this.slices.map((sl) => sl.variant === 'rock_bridge_pair');
    const floorCol: boolean[] = [];
    for (let c = 0; c < cols; c++) floorCol.push(Math.abs((c / lateralSteps) * 2 - 1) <= 0.55);
    const isChasmQuad = (r: number, c: number): boolean =>
      (rockRow[r] || rockRow[r + 1]) && (floorCol[c] || floorCol[c + 1]);

    // Build global face-normal accumulation & collision spatial grid across ALL slices
    // so vertex normals across chunk boundaries are 100% seamless.
    for (let r = 0; r < rows - 1; r++) {
      const s0 = this.slices[r];
      const s1 = this.slices[r + 1];
      const f0 = s0.feature;
      const f1 = s1.feature;
      const v0 = isVoidSlice(s0);
      const v1 = isVoidSlice(s1);
      if (v0 && v1) continue;
      const isVoidBoundary = v0 || v1;
      const viaductRow =
        f0 === 'bridge_deck' ||
        isHelixDeck(f0) ||
        f1 === 'bridge_deck' ||
        isHelixDeck(f1);

      for (let c = 0; c < cols - 1; c++) {
        if (isChasmQuad(r, c)) continue;
        const a = r * cols + c;
        const b = a + 1;
        const d = (r + 1) * cols + c;
        const e = d + 1;

        this.accumulateFaceNormal(positions, normals, a, b, d);
        this.accumulateFaceNormal(positions, normals, b, e, d);

        const n0 = Math.abs((c / lateralSteps) * 2 - 1);
        const n1 = Math.abs(((c + 1) / lateralSteps) * 2 - 1);
        const inViaductWrap = viaductRow && (n0 > 0.7525 || n1 > 0.7525);
        if (!inViaductWrap && !isVoidBoundary) {
          this.insertTriIntoGrid(this.groundGrid, positions, a, d, b);
          this.insertTriIntoGrid(this.groundGrid, positions, b, d, e);
        }
      }
    }

    // Normalize accumulated vertex normals
    for (let v = 0; v < rows * cols; v++) {
      const i3 = v * 3;
      const nx = normals[i3];
      const ny = normals[i3 + 1];
      const nz = normals[i3 + 2];
      const len = Math.hypot(nx, ny, nz);
      if (len > 1e-6) {
        const inv = 1 / len;
        normals[i3] *= inv;
        normals[i3 + 1] *= inv;
        normals[i3 + 2] *= inv;
      } else {
        normals[i3 + 1] = 1;
      }
    }

    // Blend loop start/end normals for seamless loop transition
    if (this.isLoop && rows > 1) {
      const lastRowOffset = (rows - 1) * cols * 3;
      for (let c = 0; c < cols; c++) {
        const i0 = c * 3;
        const i1 = lastRowOffset + i0;
        const nx = normals[i0] + normals[i1];
        const ny = normals[i0 + 1] + normals[i1 + 1];
        const nz = normals[i0 + 2] + normals[i1 + 2];
        const len = Math.hypot(nx, ny, nz) || 1;
        normals[i0] = normals[i1] = nx / len;
        normals[i0 + 1] = normals[i1 + 1] = ny / len;
        normals[i0 + 2] = normals[i1 + 2] = nz / len;
      }
    }

    const groundTex = getBiomeGroundTextures(this.biome);
    const mat = this.trackMat(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: groundTex.map,
        roughnessMap: groundTex.roughnessMap,
        bumpMap: groundTex.bumpMap,
        bumpScale: pal.bumpScale,
        flatShading: false,
        roughness: pal.roughness,
        metalness: pal.metalness,
      })
    );

    // Split terrain into spatial chunks of CHUNK_SLICES for frustum culling & Uint16 indices
    for (let startR = 0; startR < rows - 1; startR += CHUNK_SLICES) {
      const endR = Math.min(rows - 1, startR + CHUNK_SLICES);
      const chunkRows = endR - startR + 1;
      const vStart = startR * cols;
      const vEnd = (endR + 1) * cols;

      const chunkPos = positions.subarray(vStart * 3, vEnd * 3);
      const chunkNrm = normals.subarray(vStart * 3, vEnd * 3);
      const chunkCol = colors.subarray(vStart * 3, vEnd * 3);
      const chunkUv = uvs.subarray(vStart * 2, vEnd * 2);

      const chunkIndices: number[] = [];
      for (let lr = 0; lr < chunkRows - 1; lr++) {
        const globalR = startR + lr;
        if (isVoidSlice(this.slices[globalR]) && isVoidSlice(this.slices[globalR + 1])) continue;

        for (let c = 0; c < cols - 1; c++) {
          if (isChasmQuad(globalR, c)) continue;
          const a = lr * cols + c;
          const b = a + 1;
          const d = (lr + 1) * cols + c;
          const e = d + 1;
          chunkIndices.push(a, b, d, b, e, d);
        }
      }

      if (chunkIndices.length === 0) continue;

      const geo = this.trackGeo(new THREE.BufferGeometry());
      geo.setAttribute('position', new THREE.BufferAttribute(chunkPos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(chunkNrm, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(chunkCol, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(chunkUv, 2));
      geo.setIndex(new THREE.BufferAttribute(new Uint16Array(chunkIndices), 1));
      geo.computeBoundingBox();
      geo.computeBoundingSphere();

      const mesh = new THREE.Mesh(geo, mat);
      mesh.receiveShadow = true;
      mesh.castShadow = false;
      mesh.matrixAutoUpdate = false;
      this.group.add(mesh);
    }

    if (this.parentTrack !== null || this.branches.length > 0) {
      this.terrainMeshPositions = positions;
    }
    this.buildUndersideTerrain(positions, cols, viaductBlend);
    this.buildRockTwinSpans(positions, cols, lateralSteps);
  }

  /**
   * Records the top of the visible wall face on each side of every slice (the highest terrain
   * vertex of the face, i.e. the first ~24m of the wall profile, before the rim plateau), lightly
   * smoothed along the track. The wall hitbox stops at this height.
   */
  private computeWallTops(positions: Float32Array, cols: number, lateralSteps: number): void {
    const rows = this.slices.length;
    const rawL = new Float32Array(rows);
    const rawR = new Float32Array(rows);
    for (let r = 0; r < rows; r++) {
      let topL = -Infinity;
      let topR = -Infinity;
      for (let c = 0; c < cols; c++) {
        const latNorm = (c / lateralSteps) * 2 - 1;
        const absN = Math.abs(latNorm);
        if (absN <= 0.55) continue;
        const wallFrac = (absN - 0.55) / 0.45;
        if (wallFrac * wallFrac * FORK_WALL_REACH_M > WALL_FACE_PROFILE_DEPTH_M) continue;
        const y = positions[(r * cols + c) * 3 + 1];
        if (latNorm < 0) topL = Math.max(topL, y);
        else topR = Math.max(topR, y);
      }
      const s = this.slices[r];
      const floorY = s.center.y;
      rawL[r] = Number.isFinite(topL) ? topL : floorY;
      rawR[r] = Number.isFinite(topR) ? topR : floorY;
      // Split-route forks: the rock island between the routes is tucked down next to the other
      // route's floor, so its visible top is a poor hitbox (a pod could slip over the tucked part
      // onto the rising island). Keep the island side (and both sides of a fork mouth) at least
      // a full wall high.
      const forkSides =
        s.feature === 'fork_mouth' ? [-1, 1] : s.forkInnerSign !== undefined ? [s.forkInnerSign] : [];
      for (const side of forkSides) {
        const edgeY = floorY + side * s.canyonWidth * 0.5 * Math.tan(s.bankingRad);
        const fullWallY = edgeY + 1.4 + s.wallHeight;
        if (side < 0) rawL[r] = Math.max(rawL[r], fullWallY);
        else rawR[r] = Math.max(rawR[r], fullWallY);
      }
    }
    for (let r = 0; r < rows; r++) {
      const a = Math.max(0, r - 1);
      const b = Math.min(rows - 1, r + 1);
      this.slices[r].wallTopL = (rawL[a] + rawL[r] * 2 + rawL[b]) * 0.25;
      this.slices[r].wallTopR = (rawR[a] + rawR[r] * 2 + rawR[b]) * 0.25;
    }
  }

  private buildUndersideTerrain(
    topPositions: Float32Array,
    topCols: number,
    viaductBlend: Float32Array
  ): void {
    const rows = this.slices.length;
    if (rows < 2) return;

    const lateralSteps = topCols - 1;
    const underSteps = 6;
    const underCols = underSteps + 1;

    // Sample every slice so underside outer edges weld 1-to-1 with top terrain (zero T-junction slits)
    const positions = new Float32Array(rows * underCols * 3);
    const normals = new Float32Array(rows * underCols * 3);
    const colors = new Float32Array(rows * underCols * 3);
    const uvs = new Float32Array(rows * underCols * 2);

    const pal = BIOME_PALETTES[this.biome];
    const colEdge = new THREE.Color(pal.wallStrataTint).lerp(new THREE.Color(pal.terra), 0.35);
    const colKeel = new THREE.Color(pal.caveDark).multiplyScalar(0.85);
    const tmpCol = new THREE.Color();
    const topDScratch = new Float32Array(topCols);

    for (let r = 0; r < rows; r++) {
      const s = this.slices[r];
      const halfW = s.canyonWidth * 0.5;
      const vBlend = viaductBlend[r];
      const isCrumbling = s.feature === 'crumbling_bridge';
      const isCompact =
        s.feature === 'bridge_deck' ||
        isHelixDeck(s.feature) ||
        s.feature === 'crosswind_zone' ||
        isVoidSlice(s) ||
        isCrumbling;

      // Precompute top-surface lateral offsets for row r so underside stays strictly below top floor
      for (let c = 0; c < topCols; c++) {
        const idx3 = (r * topCols + c) * 3;
        topDScratch[c] =
          (topPositions[idx3] - s.center.x) * s.right.x +
          (topPositions[idx3 + 2] - s.center.z) * s.right.z;
      }

      let lx: number;
      let ly: number;
      let lz: number;
      let rx: number;
      let ry: number;
      let rz: number;

      if (isCrumbling) {
        const deckHW = halfW * 0.52;
        const bankEdge = deckHW * Math.tan(s.bankingRad);
        lx = s.center.x - s.right.x * deckHW;
        ly = s.center.y - bankEdge - 0.8;
        lz = s.center.z - s.right.z * deckHW;
        rx = s.center.x + s.right.x * deckHW;
        ry = s.center.y + bankEdge - 0.8;
        rz = s.center.z + s.right.z * deckHW;
      } else {
        const lIdx = (r * topCols) * 3;
        const rIdx = (r * topCols + lateralSteps) * 3;
        lx = topPositions[lIdx];
        ly = topPositions[lIdx + 1];
        lz = topPositions[lIdx + 2];
        rx = topPositions[rIdx];
        ry = topPositions[rIdx + 1];
        rz = topPositions[rIdx + 2];
      }

      const spanHalfW = Math.hypot(rx - lx, rz - lz) * 0.5 || halfW;
      const halfBin = Math.max(4.0, spanHalfW / underSteps);

      for (let u = 0; u < underCols; u++) {
        const frac = u / underSteps;
        const latNorm = frac * 2 - 1;
        const absT = Math.abs(latNorm);

        let wx: number;
        let wy: number;
        let wz: number;

        if (u === 0) {
          wx = lx;
          wy = ly;
          wz = lz;
        } else if (u === underSteps) {
          wx = rx;
          wy = ry;
          wz = rz;
        } else {
          wx = lerp(lx, rx, frac);
          wz = lerp(lz, rz, frac);
          const dU = (wx - s.center.x) * s.right.x + (wz - s.center.z) * s.right.z;

          let localMinTopY = Infinity;
          for (let c = 0; c < topCols; c++) {
            if (Math.abs(topDScratch[c] - dU) <= halfBin) {
              const ty = topPositions[(r * topCols + c) * 3 + 1];
              if (ty < localMinTopY) localMinTopY = ty;
            }
          }
          const bankFloorY = s.center.y + THREE.MathUtils.clamp(dU, -halfW, halfW) * Math.tan(s.bankingRad);
          if (!Number.isFinite(localMinTopY) || isCrumbling) {
            localMinTopY = bankFloorY;
          }

          const safeRoofY = Math.min(localMinTopY, bankFloorY) - 1.6;
          const keelShape = Math.pow(Math.max(0, 1 - absT * absT), 0.85);
          const crag = Math.max(-0.4, fbm2D(wx * 0.045, wz * 0.045));

          const canyonDepth = lerp(5.0, 23.0, keelShape) + crag * 6.5 * keelShape;
          const compactDepth = lerp(2.2, 9.2, keelShape) + crag * 2.6 * keelShape;
          const dip = isCompact ? compactDepth : lerp(canyonDepth, compactDepth, vBlend);
          wy = safeRoofY - dip;
        }

        const vIdx = (r * underCols + u) * 3;
        positions[vIdx] = wx;
        positions[vIdx + 1] = wy;
        positions[vIdx + 2] = wz;

        const uvIdx = (r * underCols + u) * 2;
        uvs[uvIdx] = (latNorm * spanHalfW) / 18;
        uvs[uvIdx + 1] = s.distance / 18;

        const keelShade = 1 - Math.abs(latNorm);
        const jitter = (hash2D(wx * 0.17, wz * 0.17) - 0.5) * 0.07;
        tmpCol.copy(colEdge).lerp(colKeel, keelShade * 0.78);
        tmpCol.offsetHSL(0, 0, jitter);
        colors[vIdx] = tmpCol.r;
        colors[vIdx + 1] = tmpCol.g;
        colors[vIdx + 2] = tmpCol.b;
      }
    }

    // Accumulate downward-oriented normals globally across all slices
    for (let r = 0; r < rows - 1; r++) {
      if (isVoidSlice(this.slices[r]) && isVoidSlice(this.slices[r + 1])) continue;

      for (let u = 0; u < underCols - 1; u++) {
        const a = r * underCols + u;
        const b = a + 1;
        const d = (r + 1) * underCols + u;
        const e = d + 1;

        this.accumulateFaceNormal(positions, normals, a, d, b);
        this.accumulateFaceNormal(positions, normals, b, d, e);
      }
    }

    for (let v = 0; v < rows * underCols; v++) {
      const i3 = v * 3;
      const nx = normals[i3];
      const ny = normals[i3 + 1];
      const nz = normals[i3 + 2];
      const len = Math.hypot(nx, ny, nz);
      if (len > 1e-6) {
        const inv = 1 / len;
        normals[i3] *= inv;
        normals[i3 + 1] *= inv;
        normals[i3 + 2] *= inv;
      } else {
        normals[i3 + 1] = -1;
      }
    }

    if (this.isLoop && rows > 1) {
      const lastRowOffset = (rows - 1) * underCols * 3;
      for (let u = 0; u < underCols; u++) {
        const i0 = u * 3;
        const i1 = lastRowOffset + i0;
        const nx = normals[i0] + normals[i1];
        const ny = normals[i0 + 1] + normals[i1 + 1];
        const nz = normals[i0 + 2] + normals[i1 + 2];
        const len = Math.hypot(nx, ny, nz) || 1;
        normals[i0] = normals[i1] = nx / len;
        normals[i0 + 1] = normals[i1 + 1] = ny / len;
        normals[i0 + 2] = normals[i1 + 2] = nz / len;
      }
    }

    const rockTex = getFloatingRockTextures();
    const underMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: rockTex.map,
        roughnessMap: rockTex.roughnessMap,
        bumpMap: rockTex.bumpMap,
        bumpScale: 0.6,
        flatShading: false,
        roughness: 0.94,
        metalness: 0.06,
        side: THREE.DoubleSide,
      })
    );

    // Split underside into frustum-culled chunks aligned with top terrain CHUNK_SLICES
    for (let startR = 0; startR < rows - 1; startR += CHUNK_SLICES) {
      const endR = Math.min(rows - 1, startR + CHUNK_SLICES);
      const chunkRows = endR - startR + 1;
      const vStart = startR * underCols;
      const vEnd = (endR + 1) * underCols;

      const chunkPos = positions.subarray(vStart * 3, vEnd * 3);
      const chunkNrm = normals.subarray(vStart * 3, vEnd * 3);
      const chunkCol = colors.subarray(vStart * 3, vEnd * 3);
      const chunkUv = uvs.subarray(vStart * 2, vEnd * 2);

      const chunkIndices: number[] = [];
      for (let lr = 0; lr < chunkRows - 1; lr++) {
        const globalR = startR + lr;
        if (isVoidSlice(this.slices[globalR]) && isVoidSlice(this.slices[globalR + 1])) continue;
        // Rock Bridge Pair rows: open chasm (the spans carry their own rock underside)
        if (
          this.slices[globalR].variant === 'rock_bridge_pair' ||
          this.slices[globalR + 1].variant === 'rock_bridge_pair'
        ) {
          continue;
        }

        for (let u = 0; u < underCols - 1; u++) {
          const a = lr * underCols + u;
          const b = a + 1;
          const d = (lr + 1) * underCols + u;
          const e = d + 1;
          chunkIndices.push(a, d, b, b, d, e);
        }
      }

      if (chunkIndices.length === 0) continue;

      const geo = this.trackGeo(new THREE.BufferGeometry());
      geo.setAttribute('position', new THREE.BufferAttribute(chunkPos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(chunkNrm, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(chunkCol, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(chunkUv, 2));
      geo.setIndex(new THREE.BufferAttribute(new Uint16Array(chunkIndices), 1));
      geo.computeBoundingBox();
      geo.computeBoundingSphere();

      const mesh = new THREE.Mesh(geo, underMat);
      mesh.receiveShadow = false;
      mesh.castShadow = false;
      mesh.matrixAutoUpdate = false;
      this.group.add(mesh);
    }

    this.buildUndersideEndCaps(
      topPositions,
      topCols,
      positions,
      underCols,
      colEdge,
      colKeel,
      underMat
    );
  }

  private buildUndersideEndCaps(
    topPositions: Float32Array,
    topCols: number,
    underPositions: Float32Array,
    underCols: number,
    colEdge: THREE.Color,
    colKeel: THREE.Color,
    underMat: THREE.Material
  ): void {
    const rows = this.slices.length;
    const lateralSteps = topCols - 1;
    const underSteps = underCols - 1;

    const capSlices = new Set<number>();
    if (!this.isLoop) {
      capSlices.add(0);
      capSlices.add(rows - 1);
    }

    for (let r = 0; r < rows; r++) {
      const s = this.slices[r];
      const f = s.feature;
      if (f === 'void_gap') {
        const prevVoid = r > 0 && this.slices[r - 1].feature === 'void_gap';
        const nextVoid = r < rows - 1 && this.slices[r + 1].feature === 'void_gap';
        // Takeoff cap: slice r is start of void_gap (prev was non-void, next is void)
        if (!prevVoid && nextVoid) {
          capSlices.add(r);
        }
        // Landing cap: slice r is end of void_gap (prev was void, next is non-void)
        if (prevVoid && !nextVoid) {
          capSlices.add(r);
        }
      } else if (s.caveJumpPhase === 'gap') {
        const prevGap = r > 0 && this.slices[r - 1].caveJumpPhase === 'gap';
        const nextGap = r < rows - 1 && this.slices[r + 1].caveJumpPhase === 'gap';
        if (!prevGap && r > 0) capSlices.add(r - 1);
        if (!nextGap && r < rows - 1) capSlices.add(r + 1);
      } else if (f === 'crumbling_bridge' && s.variant !== 'rock_bridge_pair') {
        if (r > 0 && this.slices[r - 1].feature !== 'crumbling_bridge') {
          capSlices.add(r - 1);
        }
        if (r < rows - 1 && this.slices[r + 1].feature !== 'crumbling_bridge') {
          capSlices.add(r + 1);
        }
      }
    }

    if (capSlices.size === 0) return;

    const capPositions: number[] = [];
    const capColors: number[] = [];
    const capUvs: number[] = [];
    const capIndices: number[] = [];
    const tmpCol = new THREE.Color();
    // A fork branch's first/last row sits in the fork mouth, where its outer wall can stand clear
    // of the main canyon: shade that cross-section as layered canyon rock, not as a dark keel.
    const pal = BIOME_PALETTES[this.biome];
    const colRockA = new THREE.Color(pal.terra).lerp(new THREE.Color(pal.sandstone), 0.25);
    const colRockB = new THREE.Color(pal.wallStrataTint);
    const rockFaceColor = (x: number, y: number, z: number, depth: number): THREE.Color => {
      const band = 0.5 + 0.5 * Math.sin(y * 0.42 + fbm2D(x * 0.03, z * 0.03) * 2.6);
      return tmpCol
        .copy(colRockA)
        .lerp(colRockB, band * 0.5)
        .multiplyScalar(1 - Math.min(0.35, Math.max(0, depth) * 0.012));
    };

    for (const r of capSlices) {
      const s = this.slices[r];
      const topBase = capPositions.length / 3;
      const isForkMouthCap = this.parentTrack !== null && (r === 0 || r === rows - 1);

      for (let c = 0; c < topCols; c++) {
        const idx3 = (r * topCols + c) * 3;
        const x = topPositions[idx3];
        const y = topPositions[idx3 + 1];
        const z = topPositions[idx3 + 2];
        const d = (x - s.center.x) * s.right.x + (z - s.center.z) * s.right.z;
        capPositions.push(x, y, z);
        capUvs.push(d / 18, y / 18);
        if (isForkMouthCap) rockFaceColor(x, y, z, 0);
        else tmpCol.copy(colEdge);
        capColors.push(tmpCol.r, tmpCol.g, tmpCol.b);
      }

      const underBase = capPositions.length / 3;
      for (let u = 0; u < underCols; u++) {
        const idx3 = (r * underCols + u) * 3;
        const x = underPositions[idx3];
        const y = underPositions[idx3 + 1];
        const z = underPositions[idx3 + 2];
        const d = (x - s.center.x) * s.right.x + (z - s.center.z) * s.right.z;
        const latNorm = (u / underSteps) * 2 - 1;
        capPositions.push(x, y, z);
        capUvs.push(d / 18, y / 18);
        if (isForkMouthCap) rockFaceColor(x, y, z, s.center.y - y);
        else tmpCol.copy(colEdge).lerp(colKeel, (1 - Math.abs(latNorm)) * 0.78);
        capColors.push(tmpCol.r, tmpCol.g, tmpCol.b);
      }

      let ci = 0;
      let ui = 0;
      while (ci < lateralSteps || ui < underSteps) {
        const nextTopT = ci < lateralSteps ? (ci + 1) / lateralSteps : Infinity;
        const nextUnderT = ui < underSteps ? (ui + 1) / underSteps : Infinity;
        const tIdx = topBase + ci;
        const uIdx = underBase + ui;
        if (nextTopT <= nextUnderT) {
          capIndices.push(tIdx, uIdx, tIdx + 1);
          ci++;
        } else {
          capIndices.push(tIdx, uIdx, uIdx + 1);
          ui++;
        }
      }

      if (isForkMouthCap) {
        // Rock talus sloping away from the fork mouth, so the branch's outer wall does not end in
        // a sheer cut where it stands clear of the main canyon's opened wall.
        const dir = r === 0 ? -1 : 1;
        const tanB = Math.tan(s.bankingRad);
        const levelBase: number[] = [];
        for (const t of [0.45, 1]) {
          levelBase.push(capPositions.length / 3);
          for (let c = 0; c < topCols; c++) {
            const idx3 = (r * topCols + c) * 3;
            const x = topPositions[idx3];
            const y = topPositions[idx3 + 1];
            const z = topPositions[idx3 + 2];
            const d = (x - s.center.x) * s.right.x + (z - s.center.z) * s.right.z;
            const floorY = s.center.y + d * tanB;
            const h = Math.max(0, y - floorY);
            const noise = fbm2D(x * 0.07 + r, z * 0.07);
            const reach = (h * 1.35 + Math.min(h, 2) * 1.5) * (0.85 + noise * 0.35) * t;
            const sag = t < 1 ? h * (0.5 + noise * 0.12) : h + 1.5;
            const sx = x + s.tangent.x * dir * reach;
            const sz = z + s.tangent.z * dir * reach;
            const sy = y - sag;
            capPositions.push(sx, sy, sz);
            capUvs.push(d / 18, (sy - reach) / 18);
            rockFaceColor(sx, sy, sz, (y - sy) * 0.8);
            capColors.push(tmpCol.r, tmpCol.g, tmpCol.b);
          }
        }
        const rowsOf = [topBase, levelBase[0], levelBase[1]];
        for (let l = 0; l < 2; l++) {
          for (let c = 0; c < topCols - 1; c++) {
            const a = rowsOf[l] + c;
            const b = rowsOf[l + 1] + c;
            capIndices.push(a, b, a + 1, a + 1, b, b + 1);
          }
        }
      }
    }

    if (capIndices.length === 0) return;

    const geo = this.trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(capPositions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(capColors, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(capUvs, 2));
    geo.setIndex(capIndices);
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();

    const capMesh = new THREE.Mesh(geo, underMat);
    capMesh.receiveShadow = false;
    capMesh.castShadow = false;
    capMesh.matrixAutoUpdate = false;
    this.group.add(capMesh);
  }

  private accumulateFaceNormal(
    positions: Float32Array,
    normals: Float32Array,
    ia: number,
    ib: number,
    ic: number
  ): void {
    const ia3 = ia * 3;
    const ib3 = ib * 3;
    const ic3 = ic * 3;
    const ax = positions[ia3], ay = positions[ia3 + 1], az = positions[ia3 + 2];
    const ux = positions[ib3] - ax, uy = positions[ib3 + 1] - ay, uz = positions[ib3 + 2] - az;
    const vx = positions[ic3] - ax, vy = positions[ic3 + 1] - ay, vz = positions[ic3 + 2] - az;

    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;

    normals[ia3] += nx;
    normals[ia3 + 1] += ny;
    normals[ia3 + 2] += nz;
    normals[ib3] += nx;
    normals[ib3 + 1] += ny;
    normals[ib3 + 2] += nz;
    normals[ic3] += nx;
    normals[ic3 + 1] += ny;
    normals[ic3 + 2] += nz;
  }

  private buildCaveCeilings(): void {
    const stalactiteMatrices: THREE.Matrix4[] = [];
    const crystalMatrices0: THREE.Matrix4[] = [];
    const crystalMatrices1: THREE.Matrix4[] = [];
    const portalMatrices: THREE.Matrix4[] = [];

    let start = -1;
    let currentKind: 'cave' | 'stalactite_corridor' | null = null;
    for (let i = 0; i <= this.slices.length; i++) {
      const feat = i < this.slices.length ? this.slices[i].feature : 'normal';
      const kind = feat === 'cave' || feat === 'stalactite_corridor' ? feat : null;
      if (kind && start === -1) {
        start = i;
        currentKind = kind;
      } else if (kind !== currentKind && start !== -1 && currentKind) {
        this.buildSingleCaveSpan(
          start,
          i - 1,
          currentKind === 'stalactite_corridor',
          stalactiteMatrices,
          crystalMatrices0,
          crystalMatrices1,
          portalMatrices
        );
        start = kind ? i : -1;
        currentKind = kind;
      }
    }

    const pal = BIOME_PALETTES[this.biome];
    if (stalactiteMatrices.length > 0) {
      const coneGeo = this.trackGeo(new THREE.ConeGeometry(1, 1, 6));
      const coneMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: pal.caveInner,
          flatShading: true,
          roughness: 0.9,
        })
      );
      this.createInstancedMesh(coneGeo, coneMat, stalactiteMatrices, undefined, true, false);
    }

    if (crystalMatrices0.length > 0 || crystalMatrices1.length > 0) {
      const crystalGeo = this.trackGeo(new THREE.OctahedronGeometry(1.1, 0));
      crystalGeo.scale(0.6, 1.8, 0.6);

      if (crystalMatrices0.length > 0) {
        const c0 = pal.crystalColors[0];
        const mat0 = this.trackMat(
          new THREE.MeshStandardMaterial({
            color: c0,
            emissive: c0,
            emissiveIntensity: 1.4,
            flatShading: true,
          })
        );
        this.createInstancedMesh(crystalGeo, mat0, crystalMatrices0);
      }
      if (crystalMatrices1.length > 0) {
        const c1 = pal.crystalColors[1];
        const mat1 = this.trackMat(
          new THREE.MeshStandardMaterial({
            color: c1,
            emissive: c1,
            emissiveIntensity: 1.4,
            flatShading: true,
          })
        );
        this.createInstancedMesh(crystalGeo, mat1, crystalMatrices1);
      }
    }

    if (portalMatrices.length > 0) {
      const portalGeo = this.createRockVariants()[0];
      const portalMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: pal.caveDark,
          flatShading: true,
          roughness: 0.95,
        })
      );
      this.createInstancedMesh(portalGeo, portalMat, portalMatrices, undefined, true, true);
    }

    this.buildOverhangGates();
    this.buildCaveMouthJumps();
  }

  /**
   * Expert Cave-Mouth Jump: builds the landing cavern ceiling (inserted into `ceilingGrid`),
   * a towering sheer rock cliff wall rising above the cave portal, glowing portal framing beacons,
   * and interior cave crystals so the target slot reads clearly from across the chasm.
   */
  private buildCaveMouthJumps(): void {
    const pal = BIOME_PALETTES[this.biome];
    const beaconMatrices: THREE.Matrix4[] = [];
    const crystalMatrices0: THREE.Matrix4[] = [];
    const crystalMatrices1: THREE.Matrix4[] = [];

    let i = 0;
    while (i < this.slices.length) {
      if (this.slices[i].feature !== 'cave_mouth_jump') {
        i++;
        continue;
      }
      const start = i;
      while (i < this.slices.length && this.slices[i].feature === 'cave_mouth_jump') i++;
      const end = i - 1;

      let cStart = -1;
      for (let k = start; k <= end; k++) {
        if (this.slices[k].caveJumpPhase === 'cave') {
          cStart = k;
          break;
        }
      }
      if (cStart < 0 || end - cStart < 2) continue;

      const archSteps = 10;
      const cols = archSteps + 1;
      const rows = end - cStart + 1;
      const positions = new Float32Array(rows * cols * 3);
      const colors = new Float32Array(rows * cols * 3);
      const colDark = new THREE.Color(pal.caveDark);
      const colInner = new THREE.Color(pal.caveInner);
      const colRimWarn = new THREE.Color(TRACK_FEATURE_COLORS.cliffRim);
      const tmp = new THREE.Color();

      for (let r = 0; r < rows; r++) {
        const s = this.slices[cStart + r];
        const halfSpan = s.canyonWidth * 0.5 + 8;
        // Mouth opens at exact CAVE_JUMP_MOUTH_H_M, easing +2.5m taller deeper inside the cave
        const mouthBlend = smooth01(r / 5);
        const peakH = CAVE_JUMP_MOUTH_H_M + mouthBlend * 2.5;
        for (let c = 0; c < cols; c++) {
          const t = c / archSteps;
          const angle = t * Math.PI;
          const d = Math.cos(angle) * halfSpan;
          const sinA = Math.sin(angle);
          // Broad arch near mouth so clearance stays consistent across the lane width
          const archH = Math.pow(sinA, 0.55) * peakH + 1.0;
          const wx = s.center.x + s.right.x * d;
          const wz = s.center.z + s.right.z * d;
          const jag = (hash2D(wx * 0.14, wz * 0.14) - 0.5) * (r < 3 ? 0.6 : 1.8);
          const wy = s.center.y + archH + jag;

          const idx = (r * cols + c) * 3;
          positions[idx] = wx;
          positions[idx + 1] = wy;
          positions[idx + 2] = wz;

          tmp.copy(colDark).lerp(colInner, sinA);
          if (r === 0) tmp.lerp(colRimWarn, 0.35);
          colors[idx] = tmp.r;
          colors[idx + 1] = tmp.g;
          colors[idx + 2] = tmp.b;
        }

        // Interior glowing crystals + pooled cave light anchors
        if (r > 1 && r % 6 === 0) {
          const side = (r / 6) % 2 === 0 ? 1 : -1;
          const crystalPos = new THREE.Vector3(
            s.center.x + s.right.x * side * (s.canyonWidth * 0.47),
            s.center.y + 4.2,
            s.center.z + s.right.z * side * (s.canyonWidth * 0.47)
          );
          const useSecond = (r / 6) % 3 === 0;
          this.dummyObj.position.copy(crystalPos);
          this.dummyObj.rotation.set(0, 0, side * 0.45);
          this.dummyObj.scale.set(1, 1, 1);
          this.dummyObj.updateMatrix();
          if (useSecond) crystalMatrices1.push(this.dummyObj.matrix.clone());
          else crystalMatrices0.push(this.dummyObj.matrix.clone());
          this.caveAnchors.push({
            pos: crystalPos.clone().add(new THREE.Vector3(-s.right.x * side * 2, 0, -s.right.z * side * 2)),
            color: new THREE.Color(useSecond ? pal.crystalColors[1] : pal.crystalColors[0]),
          });
        }
      }

      const indices: number[] = [];
      for (let r = 0; r < rows - 1; r++) {
        for (let c = 0; c < cols - 1; c++) {
          const a = r * cols + c;
          const b = a + 1;
          const dIdx = (r + 1) * cols + c;
          const e = dIdx + 1;
          indices.push(a, b, dIdx, b, e, dIdx);
          this.insertTriIntoGrid(this.ceilingGrid, positions, a, b, dIdx);
          this.insertTriIntoGrid(this.ceilingGrid, positions, b, e, dIdx);
        }
      }

      const roofGeo = this.trackGeo(new THREE.BufferGeometry());
      roofGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      roofGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      roofGeo.setIndex(indices);
      roofGeo.computeVertexNormals();
      const roofMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.92,
          metalness: 0.05,
          flatShading: true,
          side: THREE.DoubleSide,
        })
      );
      const roofMesh = new THREE.Mesh(roofGeo, roofMat);
      roofMesh.matrixAutoUpdate = false;
      this.group.add(roofMesh);

      // Towering sculpted stratified cliff brow rising +36m ABOVE the cave portal arch,
      // embedded wide into both canyon walls so it reads as natural mountain rock.
      const frontSlice = this.slices[cStart];
      const groundTex = getBiomeGroundTextures(this.biome);
      const colTerra = new THREE.Color(pal.terra);
      const colWallStrata = new THREE.Color(pal.wallStrataTint);
      const colSandstone = new THREE.Color(pal.sandstone);
      const colRim = new THREE.Color(pal.rim);
      const strataCol = new THREE.Color();

      const browStepsH = 14;
      const browStepsV = 6;
      const browHalfW = frontSlice.canyonWidth * 0.5 + 28;
      const mouthHalfSpan = frontSlice.canyonWidth * 0.5 + 8;
      const browTopBaseY = frontSlice.center.y + CAVE_JUMP_MOUTH_H_M + 36;
      const browDepth = 26;
      const fwdX = frontSlice.tangent.x;
      const fwdZ = frontSlice.tangent.z;
      const cliffPos: number[] = [];
      const cliffUvs: number[] = [];
      const cliffCols: number[] = [];
      const cliffIdx: number[] = [];

      const browGridCols = browStepsH + 1;
      const browGridRows = browStepsV + 2; // 0..browStepsV = vertical cliff face, last row = top plateau back edge
      for (let vr = 0; vr < browGridRows; vr++) {
        const isTopBack = vr === browGridRows - 1;
        const vFrac = isTopBack ? 1 : vr / browStepsV;
        for (let hc = 0; hc < browGridCols; hc++) {
          const u = (hc / browStepsH) * 2 - 1; // -1..+1
          const d = u * browHalfW;
          // Arch underside profile where |d| <= mouthHalfSpan, dropping down to bury cleanly in canyon walls outside
          let baseY: number;
          if (Math.abs(d) <= mouthHalfSpan) {
            const cosA = THREE.MathUtils.clamp(d / mouthHalfSpan, -1, 1);
            const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
            baseY = frontSlice.center.y + Math.pow(sinA, 0.55) * CAVE_JUMP_MOUTH_H_M + 0.9;
          } else {
            const wallOut = Math.min(1, (Math.abs(d) - mouthHalfSpan) / 20);
            baseY = frontSlice.center.y + lerp(0.9, -4.0, wallOut);
          }
          const wx0 = frontSlice.center.x + frontSlice.right.x * d;
          const wz0 = frontSlice.center.z + frontSlice.right.z * d;
          const macro = fbm2D(wx0 * 0.028, wz0 * 0.028);
          const ridgeDrop = Math.pow(Math.abs(u), 2.4) * 6.5;
          const topY = browTopBaseY - ridgeDrop + macro * 6.5 + (hash2D(wx0 * 0.09, wz0 * 0.09) - 0.5) * 4.0;
          const wy = lerp(baseY, topY, vFrac) + (isTopBack ? 2.5 : 0);

          // Sculpted rock relief along cliff face (0 at portal lip so beacons sit flush)
          const reliefFade = smooth01(vFrac / 0.25) * (isTopBack ? 0 : 1);
          const cragFwd =
            (isTopBack ? browDepth : 0) +
            reliefFade * (fbm2D(d * 0.06, wy * 0.06) * 4.5 + (hash2D(d * 0.15, wy * 0.15) - 0.5) * 1.8);
          const wx = wx0 + fwdX * cragFwd;
          const wz = wz0 + fwdZ * cragFwd;

          cliffPos.push(wx, wy, wz);
          cliffUvs.push(d / 16, (isTopBack ? wy + browDepth : wy) / 16);

          const band = 0.5 + 0.5 * Math.sin(wy * 0.42 + macro * 2.6);
          strataCol
            .copy(colTerra)
            .lerp(colWallStrata, band * 0.55)
            .lerp(colSandstone, Math.min(1, vFrac * 1.25))
            .lerp(colRim, Math.max(0, vFrac - 0.65) * 1.4);
          if (vr === 0 && Math.abs(d) <= mouthHalfSpan) {
            strataCol.lerp(colDark, 0.55);
          }
          cliffCols.push(strataCol.r, strataCol.g, strataCol.b);
        }
      }

      for (let vr = 0; vr < browGridRows - 1; vr++) {
        for (let hc = 0; hc < browGridCols - 1; hc++) {
          const a = vr * browGridCols + hc;
          const b = a + 1;
          const dIdx = (vr + 1) * browGridCols + hc;
          const e = dIdx + 1;
          cliffIdx.push(a, b, dIdx, b, e, dIdx);
        }
      }

      const cliffGeo = this.trackGeo(new THREE.BufferGeometry());
      cliffGeo.setAttribute('position', new THREE.Float32BufferAttribute(cliffPos, 3));
      cliffGeo.setAttribute('uv', new THREE.Float32BufferAttribute(cliffUvs, 2));
      cliffGeo.setAttribute('color', new THREE.Float32BufferAttribute(cliffCols, 3));
      cliffGeo.setIndex(cliffIdx);
      cliffGeo.computeVertexNormals();
      const cliffMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          vertexColors: true,
          map: groundTex.map,
          roughnessMap: groundTex.roughnessMap,
          bumpMap: groundTex.bumpMap,
          bumpScale: pal.bumpScale,
          roughness: pal.roughness,
          metalness: pal.metalness,
          flatShading: false,
          side: THREE.DoubleSide,
        })
      );
      const cliffMesh = new THREE.Mesh(cliffGeo, cliffMat);
      cliffMesh.receiveShadow = true;
      cliffMesh.matrixAutoUpdate = false;
      this.group.add(cliffMesh);

      // Rugged framing rock boulders flanking the cave mouth (consistent with regular caves)
      const yaw = Math.atan2(-frontSlice.tangent.x, -frontSlice.tangent.z);
      for (const side of [-1, 1]) {
        const dB = side * (frontSlice.canyonWidth * 0.5 + 4.8);
        this.pushRockInstance(
          side > 0 ? 0 : 1,
          new THREE.Vector3(
            frontSlice.center.x + frontSlice.right.x * dB,
            frontSlice.center.y + 4.8,
            frontSlice.center.z + frontSlice.right.z * dB
          ),
          new THREE.Euler(0.12, yaw + side * 0.45, -side * 0.22),
          new THREE.Vector3(5.2, 7.6, 4.6),
          pal.caveDark,
          0.03
        );
      }

      // Glowing amber warning beacons framing the top arch of the cave mouth
      const halfSpan = frontSlice.canyonWidth * 0.5 + 8;
      for (const t of [0.22, 0.36, 0.5, 0.64, 0.78]) {
        const angle = t * Math.PI;
        const d = Math.cos(angle) * halfSpan;
        const archH = Math.pow(Math.sin(angle), 0.55) * CAVE_JUMP_MOUTH_H_M + 1.0;
        this.dummyObj.position.set(
          frontSlice.center.x + frontSlice.right.x * d,
          frontSlice.center.y + archH + 0.3,
          frontSlice.center.z + frontSlice.right.z * d
        );
        this.dummyObj.rotation.order = 'YXZ';
        this.dummyObj.rotation.set(0, yaw, (t - 0.5) * 0.5);
        this.dummyObj.scale.set(2.6, 0.65, 0.85);
        this.dummyObj.updateMatrix();
        beaconMatrices.push(this.dummyObj.matrix.clone());
      }
    }

    if (beaconMatrices.length > 0) {
      const geo = this.trackGeo(new THREE.BoxGeometry(1, 1, 1));
      const mat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xf97316,
          emissive: 0xf97316,
          emissiveIntensity: 2.3,
          roughness: 0.25,
        })
      );
      this.createInstancedMesh(geo, mat, beaconMatrices);
    }

    if (crystalMatrices0.length > 0 || crystalMatrices1.length > 0) {
      const crystalGeo = this.trackGeo(new THREE.OctahedronGeometry(1.1, 0));
      crystalGeo.scale(0.6, 1.8, 0.6);
      if (crystalMatrices0.length > 0) {
        const c0 = pal.crystalColors[0];
        this.createInstancedMesh(
          crystalGeo,
          this.trackMat(new THREE.MeshStandardMaterial({ color: c0, emissive: c0, emissiveIntensity: 1.4, flatShading: true })),
          crystalMatrices0
        );
      }
      if (crystalMatrices1.length > 0) {
        const c1 = pal.crystalColors[1];
        this.createInstancedMesh(
          crystalGeo,
          this.trackMat(new THREE.MeshStandardMaterial({ color: c1, emissive: c1, emissiveIntensity: 1.4, flatShading: true })),
          crystalMatrices1
        );
      }
    }
  }

  /**
   * Low-Overhang Gate: builds a thick sculpted dark-rock overhang spanning wall-to-wall past the
   * entry crest, inserts its underside into `ceilingGrid`, and mounts glowing warning beacons
   * along the front lip so players read the low vertical clearance early.
   */
  private buildOverhangGates(): void {
    const pal = BIOME_PALETTES[this.biome];
    const beaconMatrices: THREE.Matrix4[] = [];
    let i = 0;
    while (i < this.slices.length) {
      if (this.slices[i].feature !== 'overhang_gate') {
        i++;
        continue;
      }
      const start = i;
      while (i < this.slices.length && this.slices[i].feature === 'overhang_gate') i++;
      const end = i - 1;
      const d0 = this.slices[start].distance;
      const len = Math.max(1, this.slices[end].distance - d0);
      const crestLen = Math.min(OVERHANG_CREST_MAX_LEN_M, len * 0.48);
      const gateStartDist = d0 + Math.max(8, crestLen - 8);
      const gateEndDist = d0 + Math.min(len - 8, crestLen + 42);
      const gStart = this.sliceIndexAtDistance(gateStartDist, start);
      const gEnd = Math.min(end, this.sliceIndexAtDistance(gateEndDist, gStart));
      if (gEnd - gStart < 2) continue;

      const archSteps = 8;
      const cols = archSteps + 1;
      const rows = gEnd - gStart + 1;
      const bottomPos = new Float32Array(rows * cols * 3);
      const topPos = new Float32Array(rows * cols * 3);
      const bottomCol = new Float32Array(rows * cols * 3);
      const colDark = new THREE.Color(pal.caveDark);
      const colInner = new THREE.Color(pal.caveInner);
      const colRimWarn = new THREE.Color(TRACK_FEATURE_COLORS.cliffRim);
      const tmp = new THREE.Color();

      for (let r = 0; r < rows; r++) {
        const s = this.slices[gStart + r];
        const halfSpan = s.canyonWidth * 0.5 + 10;
        for (let c = 0; c < cols; c++) {
          const t = c / archSteps;
          const u = t * 2 - 1; // -1..+1
          const d = u * halfSpan;
          const wx = s.center.x + s.right.x * d;
          const wz = s.center.z + s.right.z * d;
          const jag = (hash2D(wx * 0.16, wz * 0.16) - 0.5) * 0.9;
          // Tight low underside (~6.2m edges, ~6.5m center) so grounded pods glide cleanly while >300 km/h launches slam
          const archLift = (1 - u * u) * 0.35;
          const botY = s.center.y + OVERHANG_CEILING_CLEARANCE_M + archLift + jag * 0.25;
          const topY = s.center.y + OVERHANG_CEILING_CLEARANCE_M + 8.5 + (1 - u * u) * 2.5 + jag * 1.4;

          const idx = (r * cols + c) * 3;
          bottomPos[idx] = wx;
          bottomPos[idx + 1] = botY;
          bottomPos[idx + 2] = wz;
          topPos[idx] = wx;
          topPos[idx + 1] = topY;
          topPos[idx + 2] = wz;

          tmp.copy(colDark).lerp(colInner, 0.35 + (1 - Math.abs(u)) * 0.35);
          if (r === 0) tmp.lerp(colRimWarn, 0.45);
          bottomCol[idx] = tmp.r;
          bottomCol[idx + 1] = tmp.g;
          bottomCol[idx + 2] = tmp.b;
        }
      }

      // Build underside mesh + insert into ceilingGrid
      const botIndices: number[] = [];
      for (let r = 0; r < rows - 1; r++) {
        for (let c = 0; c < cols - 1; c++) {
          const a = r * cols + c;
          const b = a + 1;
          const dIdx = (r + 1) * cols + c;
          const e = dIdx + 1;
          botIndices.push(a, b, dIdx, b, e, dIdx);
          this.insertTriIntoGrid(this.ceilingGrid, bottomPos, a, b, dIdx);
          this.insertTriIntoGrid(this.ceilingGrid, bottomPos, b, e, dIdx);
        }
      }

      const botGeo = this.trackGeo(new THREE.BufferGeometry());
      botGeo.setAttribute('position', new THREE.BufferAttribute(bottomPos, 3));
      botGeo.setAttribute('color', new THREE.BufferAttribute(bottomCol, 3));
      botGeo.setIndex(botIndices);
      botGeo.computeVertexNormals();
      const rockMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.94,
          metalness: 0.04,
          flatShading: true,
          side: THREE.DoubleSide,
        })
      );
      const botMesh = new THREE.Mesh(botGeo, rockMat);
      botMesh.matrixAutoUpdate = false;
      this.group.add(botMesh);

      // Build sculpted stratified rock arch shell (front/back craggy faces + top ridge)
      // extending wide into both canyon walls so it looks naturally carved into the gorge.
      const groundTex = getBiomeGroundTextures(this.biome);
      const colTerra = new THREE.Color(pal.terra);
      const colWallStrata = new THREE.Color(pal.wallStrataTint);
      const colSandstone = new THREE.Color(pal.sandstone);
      const colRim = new THREE.Color(pal.rim);
      const strataCol = new THREE.Color();

      const shellHSteps = 12;
      const shellVSteps = 4;
      const shellCols = shellHSteps + 1;
      const shellPos: number[] = [];
      const shellUvs: number[] = [];
      const shellCol: number[] = [];
      const shellIdx: number[] = [];

      const pushStrataVert = (
        wx: number,
        wy: number,
        wz: number,
        uCoord: number,
        vCoord: number,
        heightFrac: number,
        edgeDarken = 0
      ): void => {
        shellPos.push(wx, wy, wz);
        shellUvs.push(uCoord, vCoord);
        const macro = fbm2D(wx * 0.03, wz * 0.03);
        const band = 0.5 + 0.5 * Math.sin(wy * 0.42 + macro * 2.6);
        strataCol
          .copy(colTerra)
          .lerp(colWallStrata, band * 0.55)
          .lerp(colSandstone, Math.min(1, heightFrac * 1.15))
          .lerp(colRim, Math.max(0, heightFrac - 0.55) * 1.1);
        if (edgeDarken > 0) strataCol.lerp(colDark, edgeDarken);
        shellCol.push(strataCol.r, strataCol.g, strataCol.b);
      };

      // Top sculpted rock bridge surface across [gStart..gEnd]
      const topBase = shellPos.length / 3;
      const frontSlice = this.slices[gStart];
      const backSlice = this.slices[gEnd];
      for (let r = 0; r < rows; r++) {
        const s = this.slices[gStart + r];
        const wideHalfSpan = s.canyonWidth * 0.5 + 24;
        for (let c = 0; c < shellCols; c++) {
          const u = (c / shellHSteps) * 2 - 1;
          const d = u * wideHalfSpan;
          const wx = s.center.x + s.right.x * d;
          const wz = s.center.z + s.right.z * d;
          const macro = fbm2D(wx * 0.035, wz * 0.035);
          const jag = (hash2D(wx * 0.14, wz * 0.14) - 0.5) * 1.6;
          // Higher natural rock shoulders merging into canyon walls, rugged dome over span
          const shoulderLift = Math.pow(Math.abs(u), 1.8) * 6.5;
          const archDome = (1 - u * u) * 2.4;
          const wy = s.center.y + OVERHANG_CEILING_CLEARANCE_M + 8.5 + archDome + shoulderLift + macro * 3.8 + jag;
          pushStrataVert(wx, wy, wz, d / 16, s.distance / 16, 0.78 + Math.abs(u) * 0.22);
        }
      }
      for (let r = 0; r < rows - 1; r++) {
        for (let c = 0; c < shellHSteps; c++) {
          const a = topBase + r * shellCols + c;
          const b = a + 1;
          const dIdx = topBase + (r + 1) * shellCols + c;
          const e = dIdx + 1;
          shellIdx.push(a, dIdx, b, b, dIdx, e);
        }
      }

      // Sculpted stratified front & back vertical rock faces
      const appendFace = (slice: SampledSlice, isFront: boolean): void => {
        const faceBase = shellPos.length / 3;
        const wideHalfSpan = slice.canyonWidth * 0.5 + 24;
        const innerSpan = slice.canyonWidth * 0.5 + 8;
        const dirSign = isFront ? -1 : 1;
        for (let v = 0; v <= shellVSteps; v++) {
          const vf = v / shellVSteps;
          for (let c = 0; c < shellCols; c++) {
            const u = (c / shellHSteps) * 2 - 1;
            const d = u * wideHalfSpan;
            const wx0 = slice.center.x + slice.right.x * d;
            const wz0 = slice.center.z + slice.right.z * d;
            const macro = fbm2D(wx0 * 0.035, wz0 * 0.035);
            const uClamped = THREE.MathUtils.clamp(d / innerSpan, -1, 1);
            const botArch =
              Math.abs(d) <= innerSpan
                ? (1 - uClamped * uClamped) * 0.35
                : -Math.min(7.5, (Math.abs(d) - innerSpan) * 0.55);
            const botY = slice.center.y + OVERHANG_CEILING_CLEARANCE_M + botArch;
            const shoulderLift = Math.pow(Math.abs(u), 1.8) * 6.5;
            const archDome = (1 - u * u) * 2.4;
            const topY =
              slice.center.y +
              OVERHANG_CEILING_CLEARANCE_M +
              8.5 +
              archDome +
              shoulderLift +
              macro * 3.8 +
              (hash2D(wx0 * 0.14, wz0 * 0.14) - 0.5) * 1.6;
            const wy = lerp(botY, topY, vf);
            const relief =
              smooth01(vf / 0.3) *
              (1 - smooth01((vf - 0.78) / 0.22)) *
              (fbm2D(d * 0.08, wy * 0.08) * 3.2 + (hash2D(d * 0.19, wy * 0.19) - 0.5) * 1.2);
            const wx = wx0 + slice.tangent.x * dirSign * relief;
            const wz = wz0 + slice.tangent.z * dirSign * relief;
            pushStrataVert(wx, wy, wz, d / 16, wy / 16, vf, v === 0 ? 0.55 : 0);
          }
        }
        for (let v = 0; v < shellVSteps; v++) {
          for (let c = 0; c < shellHSteps; c++) {
            const a = faceBase + v * shellCols + c;
            const b = a + 1;
            const dIdx = faceBase + (v + 1) * shellCols + c;
            const e = dIdx + 1;
            if (isFront) {
              shellIdx.push(a, dIdx, b, b, dIdx, e);
            } else {
              shellIdx.push(a, b, dIdx, b, e, dIdx);
            }
          }
        }
      };
      appendFace(frontSlice, true);
      appendFace(backSlice, false);

      const shellGeo = this.trackGeo(new THREE.BufferGeometry());
      shellGeo.setAttribute('position', new THREE.Float32BufferAttribute(shellPos, 3));
      shellGeo.setAttribute('uv', new THREE.Float32BufferAttribute(shellUvs, 2));
      shellGeo.setAttribute('color', new THREE.Float32BufferAttribute(shellCol, 3));
      shellGeo.setIndex(shellIdx);
      shellGeo.computeVertexNormals();
      const shellMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          vertexColors: true,
          map: groundTex.map,
          roughnessMap: groundTex.roughnessMap,
          bumpMap: groundTex.bumpMap,
          bumpScale: pal.bumpScale,
          roughness: pal.roughness,
          metalness: pal.metalness,
          flatShading: false,
          side: THREE.DoubleSide,
        })
      );
      const shellMesh = new THREE.Mesh(shellGeo, shellMat);
      shellMesh.receiveShadow = true;
      shellMesh.matrixAutoUpdate = false;
      this.group.add(shellMesh);

      // Dark steel clearance gantry housing + glowing amber warning lamps along the front lip
      const yaw = Math.atan2(-frontSlice.tangent.x, -frontSlice.tangent.z);
      const halfW = frontSlice.canyonWidth * 0.46;
      const gantryGeo = this.trackGeo(new THREE.BoxGeometry(halfW * 2.05, 0.85, 1.05));
      const gantryMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x334155,
          roughness: 0.45,
          metalness: 0.65,
        })
      );
      const gantry = new THREE.Mesh(gantryGeo, gantryMat);
      gantry.position.set(
        frontSlice.center.x,
        frontSlice.center.y + OVERHANG_CEILING_CLEARANCE_M + 0.55,
        frontSlice.center.z
      );
      gantry.rotation.y = yaw;
      gantry.matrixAutoUpdate = false;
      gantry.updateMatrix();
      this.group.add(gantry);

      for (const latFrac of [-0.75, -0.25, 0.25, 0.75]) {
        const d = latFrac * halfW;
        this.dummyObj.position.set(
          frontSlice.center.x + frontSlice.right.x * d - frontSlice.tangent.x * 0.22,
          frontSlice.center.y + OVERHANG_CEILING_CLEARANCE_M + 0.52,
          frontSlice.center.z + frontSlice.right.z * d - frontSlice.tangent.z * 0.22
        );
        this.dummyObj.rotation.set(0, yaw, 0);
        this.dummyObj.scale.set(2.8, 0.46, 0.78);
        this.dummyObj.updateMatrix();
        beaconMatrices.push(this.dummyObj.matrix.clone());
      }
    }

    if (beaconMatrices.length > 0) {
      const geo = this.trackGeo(new THREE.BoxGeometry(1, 1, 1));
      const mat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xf97316,
          emissive: 0xf97316,
          emissiveIntensity: 2.2,
          roughness: 0.25,
        })
      );
      this.createInstancedMesh(geo, mat, beaconMatrices);
    }
  }

  private buildSingleCaveSpan(
    startIdx: number,
    endIdx: number,
    isStalactite: boolean,
    stalactiteMatrices: THREE.Matrix4[],
    crystalMatrices0: THREE.Matrix4[],
    crystalMatrices1: THREE.Matrix4[],
    portalMatrices: THREE.Matrix4[]
  ): void {
    const archSteps = 10;
    const cols = archSteps + 1;
    const rows = endIdx - startIdx + 1;
    if (rows < 2) return;

    const pal = BIOME_PALETTES[this.biome];
    const positions = new Float32Array(rows * cols * 3);
    const colors = new Float32Array(rows * cols * 3);
    const colDarkRock = new THREE.Color(pal.caveDark);
    const colInnerRock = new THREE.Color(pal.caveInner);
    const tmp = new THREE.Color();
    const peakHeight = isStalactite ? 9.8 : 14.5;

    for (let r = 0; r < rows; r++) {
      const s = this.slices[startIdx + r];
      const halfSpan = s.canyonWidth * 0.5 + 8;

      for (let c = 0; c < cols; c++) {
        const t = c / archSteps;
        const angle = t * Math.PI;
        const d = Math.cos(angle) * halfSpan;
        const archH = Math.sin(angle) * peakHeight + 1.4;

        const wx = s.center.x + s.right.x * d;
        const wz = s.center.z + s.right.z * d;
        const jag = (hash2D(wx * 0.14, wz * 0.14) - 0.5) * (isStalactite ? 2.6 : 2.1);
        const wy = s.center.y + archH + jag;

        const idx = (r * cols + c) * 3;
        positions[idx] = wx;
        positions[idx + 1] = wy;
        positions[idx + 2] = wz;

        tmp.copy(colDarkRock).lerp(colInnerRock, Math.sin(angle));
        colors[idx] = tmp.r;
        colors[idx + 1] = tmp.g;
        colors[idx + 2] = tmp.b;
      }

      if (isStalactite && r % 4 === 2) {
        for (const latFrac of [-0.52, 0.0, 0.52]) {
          if (hash2D(startIdx + r, latFrac * 19 + 7) < 0.32) continue;
          const d = latFrac * s.canyonWidth * 0.45;
          const coneLen = 4.2 + hash2D(r * 5, latFrac * 13) * 2.4;
          const roofY = s.center.y + peakHeight * Math.cos(latFrac * 0.9);
          this.dummyObj.position.set(
            s.center.x + s.right.x * d,
            roofY - coneLen * 0.42,
            s.center.z + s.right.z * d
          );
          this.dummyObj.rotation.set(Math.PI, hash2D(r, latFrac) * Math.PI, 0);
          this.dummyObj.scale.set(1.15, coneLen, 1.15);
          this.dummyObj.updateMatrix();
          stalactiteMatrices.push(this.dummyObj.matrix.clone());
        }
      }

      // Cave crystals every ~28m (instanced + pooled light anchor)
      if (r % 7 === 0) {
        const side = (r / 7) % 2 === 0 ? 1 : -1;
        const crystalPos = new THREE.Vector3(
          s.center.x + s.right.x * side * (s.canyonWidth * 0.48),
          s.center.y + 4.5,
          s.center.z + s.right.z * side * (s.canyonWidth * 0.48)
        );
        const useSecondColor = (r / 7) % 3 === 0;
        const crystalColorHex = useSecondColor ? pal.crystalColors[1] : pal.crystalColors[0];

        this.dummyObj.position.copy(crystalPos);
        this.dummyObj.rotation.set(0, 0, side * 0.45);
        this.dummyObj.scale.set(1, 1, 1);
        this.dummyObj.updateMatrix();
        if (useSecondColor) {
          crystalMatrices1.push(this.dummyObj.matrix.clone());
        } else {
          crystalMatrices0.push(this.dummyObj.matrix.clone());
        }

        this.caveAnchors.push({
          pos: crystalPos.clone().add(
            new THREE.Vector3(-s.right.x * side * 2, 0, -s.right.z * side * 2)
          ),
          color: new THREE.Color(crystalColorHex),
        });
      }
    }

    // Cave portal framing boulders at entry & exit (placed outside rideable width)
    for (const edgeIdx of [startIdx, endIdx]) {
      const es = this.slices[edgeIdx];
      const yaw = Math.atan2(-es.tangent.x, -es.tangent.z);
      for (const side of [-1, 1]) {
        const d = side * (es.canyonWidth * 0.5 + 5.2);
        this.dummyObj.position.set(
          es.center.x + es.right.x * d,
          es.center.y + 5.5,
          es.center.z + es.right.z * d
        );
        this.dummyObj.rotation.set(0.15, yaw + side * 0.4, -side * 0.25);
        this.dummyObj.scale.set(4.8, 7.2, 4.4);
        this.dummyObj.updateMatrix();
        portalMatrices.push(this.dummyObj.matrix.clone());
      }
    }

    const indices: number[] = [];
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = r * cols + c;
        const b = a + 1;
        const d = (r + 1) * cols + c;
        const e = d + 1;
        indices.push(a, b, d);
        indices.push(b, e, d);

        this.insertTriIntoGrid(this.ceilingGrid, positions, a, b, d);
        this.insertTriIntoGrid(this.ceilingGrid, positions, b, e, d);
      }
    }

    const geo = this.trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();

    const mat = this.trackMat(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        flatShading: true,
        roughness: 0.95,
        side: THREE.DoubleSide,
      })
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    this.group.add(mesh);

    this.buildCavePortalRock(startIdx, endIdx, peakHeight, positions, cols);
  }

  /**
   * Cave portals: a sculpted, stratified rock face above the entry and exit arches (same
   * textured strata look as the Low-Overhang Gate face) and a rock cap over the whole cave, so
   * the cave reads as a tunnel cut through solid rock rather than a thin shell in the canyon.
   * The face's lower edge follows the arch rows exactly (no gaps) and its sides are buried in
   * the canyon walls. Visual only: the arch keeps providing the ceiling collision.
   */
  private buildCavePortalRock(
    startIdx: number,
    endIdx: number,
    peakHeight: number,
    archPos: Float32Array,
    archCols: number
  ): void {
    const pal = BIOME_PALETTES[this.biome];
    const rows = endIdx - startIdx + 1;
    const outerSteps = 5;
    const faceVSteps = 6;
    const colTerra = new THREE.Color(pal.terra);
    const colWallStrata = new THREE.Color(pal.wallStrataTint);
    const colSandstone = new THREE.Color(pal.sandstone);
    const colRim = new THREE.Color(pal.rim);
    const colDark = new THREE.Color(pal.caveDark).lerp(colTerra, 0.35);
    const strataCol = new THREE.Color();

    const pos: number[] = [];
    const uvs: number[] = [];
    const cols: number[] = [];
    const idx: number[] = [];

    const pushVert = (wx: number, wy: number, wz: number, u: number, v: number, heightFrac: number, edgeDark: number): void => {
      pos.push(wx, wy, wz);
      uvs.push(u, v);
      const macro = fbm2D(wx * 0.03, wz * 0.03);
      const band = 0.5 + 0.5 * Math.sin(wy * 0.42 + macro * 2.6);
      strataCol
        .copy(colTerra)
        .lerp(colWallStrata, band * 0.55)
        .lerp(colSandstone, Math.min(1, heightFrac * 1.15))
        .lerp(colRim, Math.max(0, heightFrac - 0.6) * 1.2);
      if (edgeDark > 0) strataCol.lerp(colDark, edgeDark);
      cols.push(strataCol.r, strataCol.g, strataCol.b);
    };

    /** Lateral sample offsets for one slice: buried outer wall columns, the arch columns, outer again. */
    const lateralSamples = (s: SampledSlice): number[] => {
      const halfW = s.canyonWidth * 0.5;
      const halfSpan = halfW + 8;
      const reachL = s.forkInnerSign === -1 ? Math.min(26, s.forkReach ?? 26) : 26;
      const reachR = s.forkInnerSign === 1 ? Math.min(26, s.forkReach ?? 26) : 26;
      const wl = Math.max(halfSpan + 2, halfW + reachL);
      const wr = Math.max(halfSpan + 2, halfW + reachR);
      const ds: number[] = [];
      for (let k = 0; k < outerSteps; k++) ds.push(-wl + ((wl - halfSpan) * k) / outerSteps);
      for (let c = archCols - 1; c >= 0; c--) ds.push(Math.cos((c / (archCols - 1)) * Math.PI) * halfSpan);
      for (let k = outerSteps - 1; k >= 0; k--) ds.push(wr - ((wr - halfSpan) * k) / outerSteps);
      return ds;
    };

    /** Rugged top of the rock mass: level with the canyon rim, sinking into the rim at the sides. */
    const capTopY = (s: SampledSlice, d: number, halfOuter: number): number => {
      const wx = s.center.x + s.right.x * d;
      const wz = s.center.z + s.right.z * d;
      const au = Math.min(1, Math.abs(d) / halfOuter);
      const hCenter = Math.max(peakHeight + 9, s.wallHeight + 3);
      const hEdge = Math.min(hCenter, s.wallHeight - 2);
      const macro = fbm2D(wx * 0.035, wz * 0.035);
      const jag = (hash2D(wx * 0.14, wz * 0.14) - 0.5) * 1.6;
      return s.center.y + lerp(hCenter, hEdge, Math.pow(au, 2.2)) + macro * 3.0 * (1 - au * 0.5) + jag;
    };

    const colsPerRow = outerSteps * 2 + archCols;

    // Rock cap over the whole cave (rows x colsPerRow)
    const capBase = 0;
    for (let r = 0; r < rows; r++) {
      const s = this.slices[startIdx + r];
      const ds = lateralSamples(s);
      const halfOuter = Math.max(Math.abs(ds[0]), Math.abs(ds[ds.length - 1]));
      for (const d of ds) {
        const wy = capTopY(s, d, halfOuter);
        pushVert(
          s.center.x + s.right.x * d,
          wy,
          s.center.z + s.right.z * d,
          d / 16,
          s.distance / 16,
          0.85,
          0
        );
      }
    }
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < colsPerRow - 1; c++) {
        const a = capBase + r * colsPerRow + c;
        const b = a + 1;
        const dI = a + colsPerRow;
        const e = dI + 1;
        idx.push(a, dI, b, b, dI, e);
      }
    }

    // Entry and exit faces: arch edge (exact arch vertices) up to the cap's front/back row
    const appendFace = (r: number, isEntry: boolean): void => {
      const s = this.slices[startIdx + r];
      const ds = lateralSamples(s);
      const halfOuter = Math.max(Math.abs(ds[0]), Math.abs(ds[ds.length - 1]));
      const dirSign = isEntry ? -1 : 1;
      const faceBase = pos.length / 3;
      for (let v = 0; v <= faceVSteps; v++) {
        const vf = v / faceVSteps;
        for (let k = 0; k < ds.length; k++) {
          const d = ds[k];
          let bx: number;
          let by: number;
          let bz: number;
          const archC = k - outerSteps;
          if (archC >= 0 && archC < archCols) {
            // Arch columns were pushed in reverse order (c = archCols-1 .. 0)
            const c = archCols - 1 - archC;
            const ai = (r * archCols + c) * 3;
            bx = archPos[ai];
            by = archPos[ai + 1];
            bz = archPos[ai + 2];
          } else {
            bx = s.center.x + s.right.x * d;
            by = s.center.y + 0.5;
            bz = s.center.z + s.right.z * d;
          }
          const tx = s.center.x + s.right.x * d;
          const tz = s.center.z + s.right.z * d;
          const ty = capTopY(s, d, halfOuter);
          const wy = lerp(by, ty, vf);
          const relief =
            smooth01(vf / 0.3) *
            (1 - smooth01((vf - 0.72) / 0.28)) *
            (fbm2D(d * 0.08, wy * 0.08) * 3.4 + (hash2D(d * 0.19, wy * 0.19) - 0.5) * 1.3);
          const wx = lerp(bx, tx, vf) + s.tangent.x * dirSign * relief;
          const wz = lerp(bz, tz, vf) + s.tangent.z * dirSign * relief;
          pushVert(wx, wy, wz, d / 16, wy / 16, vf, v === 0 ? 0.5 : v === 1 ? 0.2 : 0);
        }
      }
      for (let v = 0; v < faceVSteps; v++) {
        for (let k = 0; k < colsPerRow - 1; k++) {
          const a = faceBase + v * colsPerRow + k;
          const b = a + 1;
          const dI = a + colsPerRow;
          const e = dI + 1;
          if (isEntry) idx.push(a, dI, b, b, dI, e);
          else idx.push(a, b, dI, b, e, dI);
        }
      }
    };
    appendFace(0, true);
    appendFace(rows - 1, false);

    const groundTex = getBiomeGroundTextures(this.biome);
    const geo = this.trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    const mat = this.trackMat(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: groundTex.map,
        roughnessMap: groundTex.roughnessMap,
        bumpMap: groundTex.bumpMap,
        bumpScale: pal.bumpScale,
        roughness: pal.roughness,
        metalness: pal.metalness,
        flatShading: false,
        side: THREE.DoubleSide,
      })
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    this.group.add(mesh);
  }

  /** Layout of the Rock Bridge Pair span that slice `s` belongs to (cached per span). */
  private rockSpanLayoutFor(s: SampledSlice): RockSpanLayout {
    const d0 = s.featSpanStart ?? s.distance;
    let layout = this.rockSpanLayouts.get(d0);
    if (!layout) {
      layout = buildRockSpanLayout(d0, Math.max(1, (s.featSpanEnd ?? s.distance) - d0));
      this.rockSpanLayouts.set(d0, layout);
    }
    return layout;
  }

  /**
   * Rock Bridge Pair ("Twin Void Spans"): two natural rock spans across the open chasm, from the
   * cliff where the canyon floor ends to the cliff on the far side. Each span is a solid rock
   * ribbon (biome ground texture on the deck, stratified rock flanks and an arched keel that
   * thickens into the saddle pillars). Collapsed stretches leave jagged broken ends with rubble and
   * fallen chunks; the span about to collapse shows glowing amber fissures and the intact span is marked
   * by emerald crystals at each decision saddle. The deck tops are the only ground there.
   */
  private buildRockTwinSpans(terrainPos: Float32Array, cols: number, lateralSteps: number): void {
    const spans = this.collectFeatureSpans((s) => s.variant === 'rock_bridge_pair');
    if (spans.length === 0) return;
    const n = this.slices.length;
    const pal = BIOME_PALETTES[this.biome];
    const colGroove = new THREE.Color(pal.groove);
    const colDirtEdge = new THREE.Color(pal.dirtEdge);
    const colTerra = new THREE.Color(pal.terra);
    const colStrata = new THREE.Color(pal.wallStrataTint);
    const colSandstone = new THREE.Color(pal.sandstone);
    const colDark = new THREE.Color(pal.caveDark).lerp(colTerra, 0.3);
    const colAbyss = new THREE.Color(TRACK_FEATURE_COLORS.voidAbyss);
    const colScorch = new THREE.Color(0x9a3412);
    const tmp = new THREE.Color();

    const pos: number[] = [];
    const uvs: number[] = [];
    const vcols: number[] = [];
    const idx: number[] = [];
    const groundTris: number[] = [];
    const deckNormals: number[] = [];
    const abyssPos: number[] = [];
    const abyssIdx: number[] = [];
    const crackPos: number[] = [];
    const crackCol: number[] = [];
    const crackIdx: number[] = [];
    const crystalMatrices: THREE.Matrix4[] = [];

    const pushV = (x: number, y: number, z: number, u: number, v: number, c: THREE.Color): number => {
      pos.push(x, y, z);
      uvs.push(u, v);
      vcols.push(c.r, c.g, c.b);
      return pos.length / 3 - 1;
    };
    const strataColor = (wx: number, wy: number, wz: number, dark: number): THREE.Color => {
      const macro = fbm2D(wx * 0.03, wz * 0.03);
      const band = 0.5 + 0.5 * Math.sin(wy * 0.42 + macro * 2.6);
      return tmp
        .copy(colTerra)
        .lerp(colStrata, band * 0.55)
        .lerp(colSandstone, 0.22)
        .lerp(colDark, THREE.MathUtils.clamp(dark, 0, 0.8));
    };
    // Glowing fissure strip: hot core fading to black at the sides (drawn additively)
    const crackOffs = [-2.8, -0.9, 0, 0.9, 2.8];
    const crackShade = [
      new THREE.Color(0x000000),
      new THREE.Color(0xd9480f),
      new THREE.Color(0xffc46b),
      new THREE.Color(0xd9480f),
      new THREE.Color(0x000000),
    ];
    const pushCrack = (
      pA: THREE.Vector3,
      pB: THREE.Vector3,
      sideA: THREE.Vector3,
      sideB: THREE.Vector3,
      wA: number,
      wB: number
    ): void => {
      const b = crackPos.length / 3;
      for (const [p, sd, w] of [
        [pA, sideA, wA],
        [pB, sideB, wB],
      ] as const) {
        for (let k = 0; k < crackOffs.length; k++) {
          const o = crackOffs[k] * w;
          crackPos.push(p.x + sd.x * o, p.y + sd.y * o, p.z + sd.z * o);
          crackCol.push(crackShade[k].r, crackShade[k].g, crackShade[k].b);
        }
      }
      const L = crackOffs.length;
      for (let k = 0; k < L - 1; k++) {
        const a = b + k;
        crackIdx.push(a, a + L, a + 1, a + 1, a + L, a + L + 1);
      }
    };
    /** Triangle wound so that its face normal points along (fx, fy, fz). */
    const pushTriFacing = (a: number, b: number, c: number, fx: number, fy: number, fz: number): void => {
      const ax = pos[a * 3], ay = pos[a * 3 + 1], az = pos[a * 3 + 2];
      const ux = pos[b * 3] - ax, uy = pos[b * 3 + 1] - ay, uz = pos[b * 3 + 2] - az;
      const vx = pos[c * 3] - ax, vy = pos[c * 3 + 1] - ay, vz = pos[c * 3 + 2] - az;
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      if (nx * fx + ny * fy + nz * fz >= 0) idx.push(a, b, c);
      else idx.push(a, c, b);
    };

    // Top samples per span: with merged spans they land exactly on the terrain floor columns, so
    // the decks weld seamlessly onto the canyon floor at both cliffs.
    const cMid = lateralSteps / 2;
    let cWallR = cMid + 1;
    while (cWallR < lateralSteps && Math.abs((cWallR / lateralSteps) * 2 - 1) <= 0.55) cWallR++;
    const cWallL = lateralSteps - cWallR;
    const topN = cWallR - cMid + 1;
    const topU: number[] = [];
    for (let k = 0; k < topN; k++) topU.push(k === topN - 1 ? 1 : (k / lateralSteps) * 2 / 0.55);

    const keelDepth = (layout: RockSpanLayout, x: number): number => {
      const run = rockSpanRunAt(layout, x);
      if (!run) return 15;
      const u = (x - run.start) / Math.max(1, run.end - run.start);
      return 3.4 + 11.6 * Math.pow(1 - Math.sin(Math.PI * u), 1.6);
    };

    for (const [start, end] of spans) {
      const layout = this.rockSpanLayoutFor(this.slices[start]);
      const d0 = this.slices[start].featSpanStart ?? this.slices[start].distance;
      const rA = Math.max(0, start - 1);
      const rB = Math.min(n - 1, end + 1);
      const xOf = (r: number): number => this.slices[r].distance - d0;

      // ---- The two spans ----
      const buildRing = (r: number, side: -1 | 1, weld: boolean, jagDir: number): number[] => {
        const s = this.slices[r];
        const x = xOf(r);
        const halfW = s.canyonWidth * 0.5;
        const tanB = Math.tan(s.bankingRad);
        const gapHalf = weld ? 0 : rockSpanGapHalf(layout, x);
        // Heat-scorched deck on the doomed span around its collapse (readable from the saddle)
        const run = weld ? null : rockSpanRunAt(layout, x);
        const scorch =
          run && side === run.doomed
            ? 0.42 *
              Math.max(
                smooth01((x - (run.breakStart - 34)) / 30) * (x < run.breakStart ? 1 : 0),
                smooth01((run.breakEnd + 14 - x) / 12) * (x >= run.breakEnd ? 1 : 0)
              )
            : 0;
        const outer = halfW - (weld ? 0 : rockSpanErode(layout, x, side));
        const ring: number[] = [];
        let dMin = Infinity;
        let dMax = -Infinity;
        let yAtMin = s.center.y;
        let yAtMax = s.center.y;
        for (let k = 0; k < topN; k++) {
          const kk = side > 0 ? k : topN - 1 - k;
          let d = side * (gapHalf + topU[kk] * (outer - gapHalf));
          let wx: number;
          let wy: number;
          let wz: number;
          if (weld) {
            const ti = (r * cols + cMid + side * kk) * 3;
            wx = terrainPos[ti];
            wy = terrainPos[ti + 1];
            wz = terrainPos[ti + 2];
            d = (wx - s.center.x) * s.right.x + (wz - s.center.z) * s.right.z;
          } else {
            wx = s.center.x + s.right.x * d;
            wy = s.center.y + d * tanB;
            wz = s.center.z + s.right.z * d;
          }
          if (jagDir !== 0) {
            // Ragged broken edge of a collapsed stretch
            const j = (hash2D(r * 7.3 + kk * 1.7, side * 3.1) - 0.3) * 3.2 * jagDir;
            wx += s.tangent.x * j;
            wz += s.tangent.z * j;
          }
          if (d < dMin) {
            dMin = d;
            yAtMin = wy;
          }
          if (d > dMax) {
            dMax = d;
            yAtMax = wy;
          }
          const uTop = Math.abs(d) / halfW;
          tmp.copy(colGroove).lerp(colDirtEdge, 0.2 + uTop * 0.35);
          if (topU[kk] > 0.9 || (kk === 0 && gapHalf > 0.4)) tmp.lerp(colSandstone, 0.3);
          if (scorch > 0) tmp.lerp(colScorch, scorch);
          tmp.offsetHSL(0, 0, (hash2D(wx * 0.23, wz * 0.23) - 0.5) * 0.065);
          const vi = pushV(wx, wy, wz, d / 16, s.distance / 16, tmp);
          ring.push(vi);
          // Deck tops keep the flat deck normal (no dark seam where the two spans meet)
          const isInnerEdge = k === (side > 0 ? 0 : topN - 1);
          if ((k > 0 && k < topN - 1) || (isInnerEdge && gapHalf < 0.5)) {
            deckNormals.push(vi, -tanB * s.right.x, 1, -tanB * s.right.z);
          }
        }
        // Flanks and arched keel (ring continues down the right flank, along the keel, up the left)
        const K = weld ? 16 : keelDepth(layout, x);
        const lower: Array<[number, number, number]> = [
          [dMax + 0.45, -1.3, 0],
          [dMax + 0.9, -3.2, 0],
          [lerp(dMax, dMin, 0.22), -K * 0.7, 1],
          [lerp(dMax, dMin, 0.5), -K, 1],
          [lerp(dMax, dMin, 0.78), -K * 0.7, 1],
          [dMin - 0.9, -3.2, 0],
          [dMin - 0.45, -1.3, 0],
        ];
        for (let li = 0; li < lower.length; li++) {
          const [dl, yOff, isKeel] = lower[li];
          const bx = s.center.x + s.right.x * dl;
          const bz = s.center.z + s.right.z * dl;
          const nA = fbm2D(bx * 0.09 + side * 7, bz * 0.09);
          const nB = hash2D(bx * 0.31, bz * 0.31) - 0.5;
          const flankSign = li < 2 ? 1 : li > 4 ? -1 : 0;
          const dd = dl + flankSign * (nA * 1.1 + nB * 0.4);
          let wx = s.center.x + s.right.x * dd;
          let wz = s.center.z + s.right.z * dd;
          const deckRef = li < 2 ? yAtMax : li > 4 ? yAtMin : lerp(yAtMax, yAtMin, (dl - dMax) / (dMin - dMax || 1));
          const wy = deckRef + yOff + (isKeel ? nA * K * 0.28 + nB * 1.2 : nB * 0.9);
          if (jagDir !== 0) {
            const j = (hash2D(r * 3.7 + li * 2.3, side * 5.9) - 0.5) * 3.0 * jagDir;
            wx += s.tangent.x * j;
            wz += s.tangent.z * j;
          }
          const c = strataColor(wx, wy, wz, isKeel ? 0.5 : 0.12);
          ring.push(pushV(wx, wy, wz, s.distance / 16, (wy + Math.abs(dd)) / 16, c));
        }
        return ring;
      };

      const stripRings = (A: number[], B: number[]): void => {
        const L = A.length;
        for (let i = 0; i < L; i++) {
          const j = (i + 1) % L;
          idx.push(A[i], A[j], B[i], A[j], B[j], B[i]);
          if (i < topN - 1) groundTris.push(A[i], B[i], A[j], A[j], B[i], B[j]);
        }
      };

      const capRing = (ring: number[], r: number, jagDir: number): void => {
        const s = this.slices[r];
        let cx = 0;
        let cy = 0;
        let cz = 0;
        for (const v of ring) {
          cx += pos[v * 3];
          cy += pos[v * 3 + 1];
          cz += pos[v * 3 + 2];
        }
        cx = cx / ring.length - s.tangent.x * jagDir * 1.6;
        cy = cy / ring.length;
        cz = cz / ring.length - s.tangent.z * jagDir * 1.6;
        const centre = pushV(cx, cy, cz, s.distance / 16, cy / 16, strataColor(cx, cy, cz, 0.05).lerp(colSandstone, 0.35));
        for (let i = 0; i < ring.length; i++) {
          const j = (i + 1) % ring.length;
          pushTriFacing(centre, ring[i], ring[j], s.tangent.x * jagDir, 0, s.tangent.z * jagDir);
        }
      };

      for (const side of [-1, 1] as const) {
        const present = (r: number): boolean =>
          r === rA || r === rB || rockSpanPresent(layout, xOf(r), side);
        let r = rA;
        while (r <= rB) {
          if (!present(r)) {
            r++;
            continue;
          }
          const p0 = r;
          while (r <= rB && present(r)) r++;
          const p1 = r - 1;
          if (p1 <= p0) continue;
          let prev: number[] | null = null;
          for (let q = p0; q <= p1; q++) {
            const weld = q === rA || q === rB;
            const jagDir = q === p1 && p1 < rB ? 1 : q === p0 && p0 > rA ? -1 : 0;
            const ring = buildRing(q, side, weld, jagDir);
            if (prev) stripRings(prev, ring);
            if (jagDir !== 0) capRing(ring, q, jagDir);
            prev = ring;
          }
        }
      }

      // ---- Saddle pillars rising out of the abyss ----
      for (const [sx0, sx1] of layout.saddles) {
        const xm = (sx0 + sx1) * 0.5;
        let rm = start;
        while (rm < end && xOf(rm + 1) <= xm) rm++;
        const s = this.slices[rm];
        const halfW = s.canyonWidth * 0.5;
        const axisA = halfW * 0.86;
        const axisB = Math.max(10, Math.min(15, (sx1 - sx0) * 0.3));
        const levels: Array<[number, number]> = [
          [-3, 1.0],
          [-12, 0.9],
          [-26, 0.74],
          [-46, 0.63],
          [-72, 0.66],
          [-104, 0.76],
          [-ROCK_SPAN_CHASM_DEPTH_M - 4, 0.92],
        ];
        const segs = 18;
        const base = pos.length / 3;
        for (const [yOff, f] of levels) {
          for (let k = 0; k <= segs; k++) {
            const th = ((k % segs) / segs) * Math.PI * 2;
            const ca = Math.cos(th);
            const sa = Math.sin(th);
            const noise = fbm2D(Math.cos(th) * 1.6 + rm, Math.sin(th) * 1.6 + yOff * 0.05) * 0.24;
            const lx = ca * axisA * f * (1 + noise);
            const lz = sa * axisB * f * (1 + noise);
            const wx = s.center.x + s.right.x * lx + s.tangent.x * lz;
            const wz = s.center.z + s.right.z * lx + s.tangent.z * lz;
            const wy = s.center.y + yOff + (hash2D(k * 3.1 + rm, yOff) - 0.5) * 2.0;
            const c = strataColor(wx, wy, wz, 0.15 + (-yOff / ROCK_SPAN_CHASM_DEPTH_M) * 0.55);
            pushV(wx, wy, wz, ((k / segs) * (axisA + axisB) * 3.2) / 16, wy / 16, c);
          }
        }
        const ringLen = segs + 1;
        for (let l = 0; l < levels.length - 1; l++) {
          for (let k = 0; k < segs; k++) {
            const a = base + l * ringLen + k;
            const b = a + 1;
            const c2 = a + ringLen;
            const e = c2 + 1;
            idx.push(a, c2, b, b, c2, e);
          }
        }
      }

      // ---- Cliffs where the canyon floor ends (entry and far side) ----
      for (const [r, faceDir, nextR] of [
        [rA, 1, Math.min(n - 1, rA + 1)],
        [rB, -1, Math.max(0, rB - 1)],
      ] as const) {
        const s = this.slices[r];
        const bottomY = s.center.y - ROCK_SPAN_CHASM_DEPTH_M - 2;
        const vLevels = [0, 0.03, 0.09, 0.2, 0.36, 0.56, 0.78, 1];
        const width = cWallR - cWallL + 1;
        const base = pos.length / 3;
        for (const vf of vLevels) {
          for (let c = cWallL; c <= cWallR; c++) {
            const ti = (r * cols + c) * 3;
            const tx = terrainPos[ti];
            const ty = terrainPos[ti + 1];
            const tz = terrainPos[ti + 2];
            const d = (tx - s.center.x) * s.right.x + (tz - s.center.z) * s.right.z;
            const edge = c === cWallL || c === cWallR;
            // The outer edges flare out to meet the chasm walls at depth
            const flare = edge ? Math.sign(d) * ROCK_SPAN_CHASM_MARGIN_M * smooth01(vf / 0.25) : 0;
            const wy = lerp(ty, bottomY, vf);
            const relief =
              smooth01(vf / 0.06) *
              (fbm2D(d * 0.07 + r, wy * 0.05) * 5.0 + (hash2D(d * 0.21, wy * 0.21) - 0.5) * 1.6);
            const wx = tx + s.right.x * flare + s.tangent.x * faceDir * relief;
            const wz = tz + s.right.z * flare + s.tangent.z * faceDir * relief;
            const col = strataColor(wx, wy, wz, vf * 0.85);
            if (vf > 0.5) col.lerp(colAbyss, (vf - 0.5) * 1.2);
            pushV(wx, wy, wz, d / 16, wy / 16, col);
          }
        }
        for (let l = 0; l < vLevels.length - 1; l++) {
          for (let k = 0; k < width - 1; k++) {
            const a = base + l * width + k;
            const b = a + 1;
            const c2 = a + width;
            const e = c2 + 1;
            pushTriFacing(a, b, c2, s.tangent.x * faceDir, 0, s.tangent.z * faceDir);
            pushTriFacing(b, e, c2, s.tangent.x * faceDir, 0, s.tangent.z * faceDir);
          }
        }
        // Close the corners between the cliff and the first chasm-wall row
        const ns = this.slices[nextR];
        for (const [cEdge, k] of [
          [cWallL, 0],
          [cWallR, width - 1],
        ] as const) {
          const top = base + k;
          const bottom = base + (vLevels.length - 1) * width + k;
          const ti = (nextR * cols + cEdge) * 3;
          const wall = pushV(
            terrainPos[ti],
            terrainPos[ti + 1],
            terrainPos[ti + 2],
            0,
            terrainPos[ti + 1] / 16,
            strataColor(terrainPos[ti], terrainPos[ti + 1], terrainPos[ti + 2], 0.8)
          );
          const side = cEdge === cWallL ? -1 : 1;
          pushTriFacing(top, bottom, wall, -ns.right.x * side, 0, -ns.right.z * side);
        }
      }

      // ---- Dark abyss floor far below ----
      {
        const aBase = abyssPos.length / 3;
        let rowsOut = 0;
        for (let r = rA; r <= rB; r++) {
          const s = this.slices[r];
          const w = s.canyonWidth * 0.5 + ROCK_SPAN_CHASM_MARGIN_M + 3;
          const y = s.center.y - ROCK_SPAN_CHASM_DEPTH_M + 1;
          abyssPos.push(s.center.x - s.right.x * w, y, s.center.z - s.right.z * w);
          abyssPos.push(s.center.x + s.right.x * w, y, s.center.z + s.right.z * w);
          rowsOut++;
        }
        for (let k = 0; k < rowsOut - 1; k++) {
          const a = aBase + k * 2;
          abyssIdx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        }
      }

      // ---- Readability cues: emerald crystals on the intact span, amber fissures on the doomed one ----
      const rowAt = (x: number): number => {
        let r = start;
        while (r < end && xOf(r + 1) <= x) r++;
        return r;
      };
      const deckPoint = (s: SampledSlice, d: number, lift: number): THREE.Vector3 =>
        new THREE.Vector3(
          s.center.x + s.right.x * d,
          s.center.y + d * Math.tan(s.bankingRad) + lift,
          s.center.z + s.right.z * d
        );

      for (let ri = 0; ri < layout.runs.length; ri++) {
        const run = layout.runs[ri];
        const safe = (run.doomed === 1 ? -1 : 1) as -1 | 1;

        // Emerald crystal clusters on the intact span's outer edge: on the saddle before the split
        // and just after the split
        for (const cx of [run.start - 14, run.start + 10, run.start + 28]) {
          if (cx < 4) continue;
          const s = this.slices[rowAt(cx)];
          const halfW = s.canyonWidth * 0.5;
          const outer = halfW - rockSpanErode(layout, cx, safe) - 0.45;
          const yaw = Math.atan2(-s.tangent.x, -s.tangent.z);
          for (let k = 0; k < 3; k++) {
            const seed = ri * 31 + cx * 0.7 + k * 5;
            const along = (k - 1) * 1.3 + (hash2D(seed, 3) - 0.5) * 0.6;
            const inward = k === 1 ? 0 : 0.5 + hash2D(seed, 5) * 0.4;
            const p = deckPoint(s, safe * (outer - inward), 0.35);
            p.x += s.tangent.x * along;
            p.z += s.tangent.z * along;
            const h = k === 1 ? 3.1 : 1.8 + hash2D(seed, 7) * 0.8;
            this.dummyObj.position.copy(p);
            this.dummyObj.rotation.set((hash2D(seed, 9) - 0.5) * 0.3, yaw + hash2D(seed, 11) * Math.PI, safe * (0.25 + hash2D(seed, 13) * 0.25));
            this.dummyObj.scale.set(0.7, h, 0.7);
            this.dummyObj.updateMatrix();
            crystalMatrices.push(this.dummyObj.matrix.clone());
          }
        }

        // Amber fissures spreading along the doomed span up to the break: zig-zag glowing seams
        // that widen and branch as they approach the collapse
        const fx0 = run.start + 6;
        const fx1 = run.breakStart;
        const r0 = rowAt(fx0);
        const r1 = rowAt(fx1);
        const laneD = (s: SampledSlice, x: number): number => {
          const halfW = s.canyonWidth * 0.5;
          const g = rockSpanGapHalf(layout, x);
          return run.doomed * (g + (halfW - g) * 0.5);
        };
        const across = (s: SampledSlice): THREE.Vector3 =>
          new THREE.Vector3(s.right.x, Math.tan(s.bankingRad), s.right.z);
        const along = (s: SampledSlice): THREE.Vector3 => new THREE.Vector3(s.tangent.x, 0, s.tangent.z);
        let prevP: THREE.Vector3 | null = null;
        let prevW = 0;
        let prevS: SampledSlice | null = null;
        for (let r = r0; r <= r1; r++) {
          const s = this.slices[r];
          const x = xOf(r);
          const t = THREE.MathUtils.clamp((x - fx0) / Math.max(1, fx1 - fx0), 0, 1);
          const wander = Math.sin(x * 0.05 + ri * 2.3) * 1.3 + (hash2D(r * 1.3, ri) - 0.5) * 2.4;
          const p = deckPoint(s, laneD(s, x) + wander, 0.05);
          const w = 0.05 + 0.2 * Math.pow(t, 1.2);
          if (prevP && prevS) {
            // Extra kink between rows so the seam reads as a fracture, not a painted line
            const mid = prevP.clone().lerp(p, 0.5).addScaledVector(across(s), (hash2D(r * 4.7, ri * 1.9) - 0.5) * 1.6);
            pushCrack(prevP, mid, across(prevS), across(s), prevW, (prevW + w) * 0.5);
            pushCrack(mid, p, across(s), across(s), (prevW + w) * 0.5, w);
          }
          if ((r - r0) % 2 === 1 && t > 0.1) {
            // Side branch toward one edge of the span, kinked once
            const dir = hash2D(r * 2.1, ri * 3.3) < 0.5 ? -1 : 1;
            const len = 1.5 + hash2D(r, ri * 7) * 3.0 * (0.4 + t);
            const q1 = p.clone().addScaledVector(across(s), dir * len * 0.5).addScaledVector(along(s), 1.4);
            const q2 = q1.clone().addScaledVector(across(s), dir * len * 0.5).addScaledVector(along(s), 0.2 + hash2D(r, 3) * 1.6);
            pushCrack(p, q1, along(s), along(s), w * 0.65, w * 0.35);
            pushCrack(q1, q2, along(s), along(s), w * 0.35, 0.02);
          }
          prevP = p;
          prevW = w;
          prevS = s;
        }
        // Transverse cracks across the span right before the break
        for (const back of [4, 10, 17]) {
          const s = this.slices[rowAt(run.breakStart - back)];
          const halfW = s.canyonWidth * 0.5;
          const g = rockSpanGapHalf(layout, run.breakStart - back);
          const inner = run.doomed * (g + 0.5);
          const outerD = run.doomed * (halfW - 0.5);
          const steps = 6;
          const wT = back < 12 ? 0.16 : 0.09;
          let last: THREE.Vector3 | null = null;
          for (let k = 0; k <= steps; k++) {
            const d = lerp(inner, outerD, k / steps);
            const p = deckPoint(s, d, 0.05);
            p.addScaledVector(along(s), (hash2D(k * 3.3 + back, ri * 5.1) - 0.5) * 1.8);
            if (last) pushCrack(last, p, along(s), along(s), wT, wT);
            last = p;
          }
        }

        // Rubble on both broken edges
        for (const [bx, dir] of [
          [run.breakStart, -1],
          [run.breakEnd, 1],
        ] as const) {
          const s = this.slices[rowAt(bx)];
          for (let k = 0; k < 3; k++) {
            const seed = ri * 17 + bx * 0.3 + k * 11;
            const d = laneD(s, bx) + (hash2D(seed, 3) - 0.5) * 6;
            const p = deckPoint(s, d, 0.2);
            p.x += s.tangent.x * dir * (1 + hash2D(seed, 5) * 2.5);
            p.z += s.tangent.z * dir * (1 + hash2D(seed, 5) * 2.5);
            const sc = 0.7 + hash2D(seed, 7) * 0.8;
            this.pushRockInstance(
              k % 3,
              p,
              new THREE.Euler(hash2D(seed, 9) * 3, hash2D(seed, 11) * 6, hash2D(seed, 13) * 3),
              new THREE.Vector3(sc * 1.2, sc, sc),
              pal.terra,
              (hash2D(seed, 15) - 0.5) * 0.1
            );
          }
        }
        // Fallen chunks wedged against the chasm wall below the collapse
        for (let k = 0; k < 6; k++) {
          const seed = ri * 23 + k * 13 + run.breakStart * 0.1;
          const bx = lerp(run.breakStart + 4, run.breakEnd - 4, hash2D(seed, 3));
          const s = this.slices[rowAt(bx)];
          const sc = 1.6 + hash2D(seed, 9) * 2.6;
          const d = run.doomed * (s.canyonWidth * 0.5 + ROCK_SPAN_CHASM_MARGIN_M - sc * 0.35);
          const p = deckPoint(s, d, -(16 + Math.pow(hash2D(seed, 7), 1.3) * 70));
          this.pushRockInstance(
            (k + 1) % 3,
            p,
            new THREE.Euler(hash2D(seed, 11) * 6, hash2D(seed, 13) * 6, hash2D(seed, 15) * 6),
            new THREE.Vector3(sc * (0.9 + hash2D(seed, 17) * 0.5), sc * 0.8, sc),
            pal.terra,
            (hash2D(seed, 19) - 0.5) * 0.12
          );
        }
      }
    }

    // ---- Meshes ----
    const posArr = new Float32Array(pos);
    for (let t = 0; t < groundTris.length; t += 3) {
      this.insertTriIntoGrid(this.groundGrid, posArr, groundTris[t], groundTris[t + 1], groundTris[t + 2]);
    }
    const groundTex = getBiomeGroundTextures(this.biome);
    const geo = this.trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(vcols, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const nrm = geo.getAttribute('normal') as THREE.BufferAttribute;
    for (let t = 0; t < deckNormals.length; t += 4) {
      const nx = deckNormals[t + 1];
      const ny = deckNormals[t + 2];
      const nz = deckNormals[t + 3];
      const inv = 1 / Math.hypot(nx, ny, nz);
      nrm.setXYZ(deckNormals[t], nx * inv, ny * inv, nz * inv);
    }
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    const mat = this.trackMat(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: groundTex.map,
        roughnessMap: groundTex.roughnessMap,
        bumpMap: groundTex.bumpMap,
        bumpScale: pal.bumpScale,
        roughness: pal.roughness,
        metalness: pal.metalness,
        side: THREE.DoubleSide,
      })
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    this.group.add(mesh);

    if (abyssIdx.length > 0) {
      const aGeo = this.trackGeo(new THREE.BufferGeometry());
      aGeo.setAttribute('position', new THREE.Float32BufferAttribute(abyssPos, 3));
      aGeo.setIndex(abyssIdx);
      aGeo.computeBoundingBox();
      aGeo.computeBoundingSphere();
      const aMat = this.trackMat(
        new THREE.MeshBasicMaterial({ color: colAbyss.clone().multiplyScalar(0.45), side: THREE.DoubleSide })
      );
      const aMesh = new THREE.Mesh(aGeo, aMat);
      aMesh.matrixAutoUpdate = false;
      this.group.add(aMesh);
    }

    if (crackIdx.length > 0) {
      const cGeo = this.trackGeo(new THREE.BufferGeometry());
      cGeo.setAttribute('position', new THREE.Float32BufferAttribute(crackPos, 3));
      cGeo.setAttribute('color', new THREE.Float32BufferAttribute(crackCol, 3));
      cGeo.setIndex(crackIdx);
      cGeo.computeBoundingBox();
      cGeo.computeBoundingSphere();
      const cMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          vertexColors: true,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -4,
        })
      );
      const cMesh = new THREE.Mesh(cGeo, cMat);
      cMesh.matrixAutoUpdate = false;
      this.group.add(cMesh);
    }

    if (crystalMatrices.length > 0) {
      const crystalGeo = this.trackGeo(new THREE.OctahedronGeometry(1, 0));
      crystalGeo.scale(1, 0.5, 1);
      const crystalMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x34d399,
          emissive: 0x10b981,
          emissiveIntensity: 1.6,
          roughness: 0.25,
          flatShading: true,
        })
      );
      this.createInstancedMesh(crystalGeo, crystalMat, crystalMatrices);
    }
  }

  private buildFeatureProps(): void {
    const pal = BIOME_PALETTES[this.biome];

    const pylonBaseMatrices: THREE.Matrix4[] = [];
    const pylonCapMatrices: THREE.Matrix4[] = [];
    const archMatrices: THREE.Matrix4[] = [];
    const windDustOrigins: number[] = [];
    const windDustDirs: number[] = [];
    const windDustParams: number[] = [];

    for (let i = 4; i < this.slices.length - 4; i++) {
      const s = this.slices[i];
      const yaw = Math.atan2(-s.tangent.x, -s.tangent.z);

      if (s.feature === 'bridge_deck' && i % 5 === 0) {
        const halfW = s.canyonWidth * 0.5 + 0.6;
        const tanBank = Math.tan(s.bankingRad);
        for (const side of [-1, 1]) {
          this.pushPylonInstance(
            s.center.x + s.right.x * side * halfW,
            s.center.y + side * halfW * tanBank,
            s.center.z + s.right.z * side * halfW,
            2.8,
            yaw,
            pylonBaseMatrices,
            pylonCapMatrices
          );
        }
      } else if (s.feature === 'cliff_drop' && i % 4 === 0) {
        const halfW = s.canyonWidth * 0.5 - 0.8;
        const tanBank = Math.tan(s.bankingRad);
        for (const side of [-1, 1]) {
          this.pushPylonInstance(
            s.center.x + s.right.x * side * halfW,
            s.center.y + side * halfW * tanBank,
            s.center.z + s.right.z * side * halfW,
            3.2,
            yaw,
            pylonBaseMatrices,
            pylonCapMatrices
          );
        }
      } else if (s.feature === 'split_terrace' && i % 5 === 0) {
        this.pushPylonInstance(
          s.center.x - s.right.x * 2.4,
          s.center.y + (s.terraceHeight ?? 0),
          s.center.z - s.right.z * 2.4,
          2.0,
          yaw,
          pylonBaseMatrices,
          pylonCapMatrices
        );
      } else if (
        ((s.feature === 'crumbling_bridge' && s.variant !== 'rock_bridge_pair') ||
          s.feature === 'void_gap' ||
          s.feature === 'funnel_squeeze' ||
          isHelixDeck(s.feature)) &&
        i % 5 === 0
      ) {
        const halfW = s.canyonWidth * 0.5 - 0.4;
        const tanBank = Math.tan(s.bankingRad);
        for (const side of [-1, 1]) {
          this.pushPylonInstance(
            s.center.x + s.right.x * side * halfW,
            s.center.y + side * halfW * tanBank,
            s.center.z + s.right.z * side * halfW,
            2.6,
            yaw,
            pylonBaseMatrices,
            pylonCapMatrices
          );
        }
      } else if (s.feature === 'crosswind_zone') {
        // Subtle low-altitude biome dust puffs blowing cleanly in one direction (like engine dust)
        const windDir = s.windDir ?? 1;
        const wxDir = s.right.x * windDir + s.tangent.x * 0.05;
        const wzDir = s.right.z * windDir + s.tangent.z * 0.05;
        const dirLen = Math.hypot(wxDir, wzDir) || 1;
        const ndx = wxDir / dirLen;
        const ndz = wzDir / dirLen;
        const travelSpan = s.canyonWidth * 1.18 + 6.0;
        const tanBank = Math.tan(s.bankingRad);

        for (let p = 0; p < 3; p++) {
          const seedA = hash2D(i * 3 + p, 41);
          const seedB = hash2D(i * 5 + p * 7, 73);
          const seedC = hash2D(i * 11 + p * 3, 19);
          const alongJit = (seedA - 0.5) * this.sliceStepM;
          const latJit = (seedB - 0.5) * 5.0;
          const hOff = 0.65 + seedC * 2.85;
          windDustOrigins.push(
            s.center.x + s.tangent.x * alongJit + s.right.x * latJit,
            s.center.y + latJit * tanBank + hOff,
            s.center.z + s.tangent.z * alongJit + s.right.z * latJit
          );
          windDustDirs.push(ndx, 0.03 + seedA * 0.05, ndz);
          // x: cycle speed (Hz), y: phase offset [0..1], z: travel span (m), w: base puff radius (m)
          windDustParams.push(
            0.72 + seedB * 0.42,
            hash2D(i * 17 + p * 29, 97),
            travelSpan * (0.85 + seedC * 0.3),
            1.05 + seedA * 1.3
          );
        }
      } else if (s.feature === 'rock_arch_sequence' && i % 9 === 0) {
        const archScale = (s.canyonWidth * 0.5 + 9.0) / 14;
        // Seat arch bases into canyon walls and follow banking tilt
        this.dummyObj.position.set(s.center.x, s.center.y - 2.0, s.center.z);
        this.dummyObj.rotation.set(0, yaw, s.bankingRad);
        this.dummyObj.scale.set(archScale, archScale * 1.15, 1.15 + hash2D(i, 7) * 0.35);
        this.dummyObj.updateMatrix();
        archMatrices.push(this.dummyObj.matrix.clone());
      } else if (oneSideOpenSign(s) !== 0 && i % 4 === 0) {
        const sign = oneSideOpenSign(s);
        const halfW = s.canyonWidth * 0.5 + 0.8;
        this.pushPylonInstance(
          s.center.x + s.right.x * sign * halfW,
          s.center.y + sign * halfW * Math.tan(s.bankingRad),
          s.center.z + s.right.z * sign * halfW,
          2.6,
          yaw,
          pylonBaseMatrices,
          pylonCapMatrices
        );
      } else if (s.feature === 'kicker_ramp') {
        // Takeoff-edge pylons + landing distance marker pylons every 20m
        const x = s.kickerX ?? 0;
        const prevX = this.slices[i - 1].kickerX ?? -1;
        const landX = x - KICKER_LIP_LENGTH_M;
        const prevLandX = prevX - KICKER_LIP_LENGTH_M;
        const atLip = x >= KICKER_LIP_LENGTH_M && prevX < KICKER_LIP_LENGTH_M;
        const atMarker =
          landX >= 20 && Math.floor(landX / 20) !== Math.floor(Math.max(0, prevLandX) / 20);
        if (atLip || atMarker) {
          const halfW = s.canyonWidth * 0.5 - 0.6;
          const tanBank = Math.tan(s.bankingRad);
          const lipY = atLip ? KICKER_LIP_HEIGHT_M : 0;
          for (const side of [-1, 1]) {
            this.pushPylonInstance(
              s.center.x + s.right.x * side * halfW,
              s.center.y + lipY + side * halfW * tanBank,
              s.center.z + s.right.z * side * halfW,
              atLip ? 3.4 : 2.2,
              yaw,
              pylonBaseMatrices,
              pylonCapMatrices
            );
          }
        }
      } else if (
        s.feature === 'cave_mouth_jump' &&
        s.caveJumpPhase === 'ramp' &&
        i + 1 < this.slices.length &&
        this.slices[i + 1].caveJumpPhase === 'gap'
      ) {
        // Tall takeoff pylons right on the chasm launch lip
        const halfW = s.canyonWidth * 0.5 - 0.6;
        const lipY = s.stepOffset ?? 0;
        for (const side of [-1, 1]) {
          this.pushPylonInstance(
            s.center.x + s.right.x * side * halfW,
            s.center.y + lipY,
            s.center.z + s.right.z * side * halfW,
            3.8,
            yaw,
            pylonBaseMatrices,
            pylonCapMatrices
          );
        }
      } else if (s.feature === 'obsidian_trench' && i % 5 === 0) {
        // Luminous starlight edge beacons guiding sightlines through pitch-black obsidian bends
        const halfW = s.canyonWidth * 0.5 - 0.5;
        const tanBank = Math.tan(s.bankingRad);
        for (const side of [-1, 1]) {
          this.pushPylonInstance(
            s.center.x + s.right.x * side * halfW,
            s.center.y + side * halfW * tanBank,
            s.center.z + s.right.z * side * halfW,
            3.0,
            yaw,
            pylonBaseMatrices,
            pylonCapMatrices
          );
        }
      } else if (s.feature === 'asymmetric_fork' && i % 3 === 0) {
        const d = -3.5;
        const wx = s.center.x + s.right.x * d;
        const wz = s.center.z + s.right.z * d;
        this.registerObstacle({ x: wx, y: s.center.y, z: wz, radius: 3.1, height: 12 });
      }
    }

    // Crater Crossing: central meteoric rebound spire inside each crater bowl so reckless 380+ km/h
    // straight-lining can't cheese over the bowl, while marked outer bypass lanes stay 100% clear.
    for (let k = 0; k < this.slices.length; ) {
      if (this.slices[k].feature !== 'crater_crossing') {
        k++;
        continue;
      }
      const start = k;
      while (k < this.slices.length && this.slices[k].feature === 'crater_crossing') k++;
      const end = k - 1;
      const midDist = (this.slices[start].distance + this.slices[end].distance) * 0.5;
      const midSlice = this.slices[this.sliceIndexAtDistance(midDist, start)];
      const basePt = this.groundPointOnSlice(midSlice, 0);
      const spireH = 14.5;
      const spireR = 5.5;
      this.pushBoulder(basePt, spireR, spireH, start * 13 + 7, pal.terra);
      this.registerObstacle({
        x: basePt.x,
        y: basePt.y,
        z: basePt.z,
        radius: spireR,
        height: spireH,
      });
    }

    if (pylonBaseMatrices.length > 0) {
      const baseGeo = this.trackGeo(new THREE.CylinderGeometry(0.24, 0.38, 1, 6));
      const baseMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x334155,
          roughness: 0.4,
          metalness: 0.65,
        })
      );
      this.createInstancedMesh(baseGeo, baseMat, pylonBaseMatrices);

      const capGeo = this.trackGeo(new THREE.BoxGeometry(0.46, 0.55, 0.46));
      const capMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: pal.accentEmissive,
          emissive: pal.accentEmissive,
          emissiveIntensity: 1.5,
          roughness: 0.25,
        })
      );
      this.createInstancedMesh(capGeo, capMat, pylonCapMatrices);
    }

    if (archMatrices.length > 0) {
      const archGeo = this.createSculptedArchGeometry(14, 2.4);
      const archTex = getBiomeGroundTextures(this.biome);
      const archMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: pal.sandstone,
          map: archTex.map,
          roughnessMap: archTex.roughnessMap,
          bumpMap: archTex.bumpMap,
          bumpScale: pal.bumpScale,
          flatShading: true,
          roughness: pal.roughness,
          metalness: pal.metalness,
        })
      );
      this.createInstancedMesh(archGeo, archMat, archMatrices, undefined, true, true);
    }

    if (windDustOrigins.length > 0) {
      const count = windDustOrigins.length / 3;
      const basePlane = new THREE.PlaneGeometry(2, 2);
      const dustGeo = this.trackGeo(new THREE.InstancedBufferGeometry());
      dustGeo.index = basePlane.index;
      dustGeo.attributes.position = basePlane.attributes.position;
      dustGeo.instanceCount = count;
      basePlane.dispose();

      dustGeo.setAttribute('aOrigin', new THREE.InstancedBufferAttribute(new Float32Array(windDustOrigins), 3));
      dustGeo.setAttribute('aWindDir', new THREE.InstancedBufferAttribute(new Float32Array(windDustDirs), 3));
      dustGeo.setAttribute('aParams', new THREE.InstancedBufferAttribute(new Float32Array(windDustParams), 4));

      const dustColor = new THREE.Color(pal.sandstone).lerp(new THREE.Color(pal.rim), 0.45);
      if (this.biome === 'glacier' || this.biome === 'skyway') {
        dustColor.lerp(new THREE.Color(0xe2e8f0), 0.55);
      }

      const dustMat = this.trackMat(
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          fog: true,
          blending: THREE.NormalBlending,
          uniforms: {
            ...THREE.UniformsLib.fog,
            uTime: { value: 0 },
            uColor: { value: dustColor },
            uOpacity: { value: 0.22 },
          },
          vertexShader: `
            #include <fog_pars_vertex>
            attribute vec3 aOrigin;
            attribute vec3 aWindDir;
            attribute vec4 aParams;
            uniform float uTime;
            varying vec2 vLocal;
            varying float vScreenY;
            varying float vAlpha;

            void main() {
              float phase = fract(uTime * aParams.x + aParams.y);
              float travel = (phase - 0.5) * aParams.z;
              float lift = sin(phase * 3.14159265) * 0.4 + phase * 0.35;
              vec3 worldCenter = aOrigin + aWindDir * travel + vec3(0.0, lift, 0.0);

              float radius = aParams.w * mix(0.65, 1.38, phase);
              float rotDir = aParams.y > 0.5 ? 1.0 : -1.0;
              float angle = aParams.y * 6.2831853 + phase * 1.45 * rotDir;
              float c = cos(angle);
              float s = sin(angle);
              vec2 rotPos = vec2(
                position.x * c - position.y * s,
                position.x * s + position.y * c
              );

              vec4 mvPosition = modelViewMatrix * vec4(worldCenter, 1.0);
              float camDist = max(0.0, -mvPosition.z);
              mvPosition.xy += rotPos * radius;

              float lifeFade = pow(max(0.0, sin(phase * 3.14159265)), 1.3);
              float nearFade = smoothstep(2.8, 9.5, camDist);
              float farFade = 1.0 - smoothstep(140.0, 260.0, camDist);

              vLocal = position.xy;
              vScreenY = rotPos.y;
              vAlpha = lifeFade * nearFade * farFade;
              gl_Position = projectionMatrix * mvPosition;
              #include <fog_vertex>
            }
          `,
          fragmentShader: `
            #include <fog_pars_fragment>
            uniform vec3 uColor;
            uniform float uOpacity;
            varying vec2 vLocal;
            varying float vScreenY;
            varying float vAlpha;

            void main() {
              vec2 p = vLocal;
              float lobe = 0.13 * sin(p.x * 3.8 + p.y * 2.9) * cos(p.y * 4.1 - p.x * 3.3)
                         + 0.06 * sin(p.x * 7.8 - p.y * 6.4);
              float dist = length(p) + lobe;
              if (dist >= 0.98) discard;
              float softCloud = smoothstep(0.98, 0.30, dist);
              softCloud = pow(softCloud, 1.35);
              float wisp = 0.80 + 0.20 * (0.5 + 0.5 * sin(p.x * 5.2 + p.y * 3.6) * cos(p.y * 5.5 - p.x * 3.9));
              float alpha = softCloud * wisp * vAlpha * uOpacity;
              if (alpha <= 0.002) discard;
              float shade = mix(0.90, 1.12, vScreenY * 0.5 + 0.5);
              gl_FragColor = vec4(uColor * shade, alpha);
              #include <fog_fragment>
            }
          `,
        })
      );
      this.animatedShaderMaterials.push(dustMat);
      const dustMesh = new THREE.Mesh(dustGeo, dustMat);
      dustMesh.frustumCulled = false;
      dustMesh.matrixAutoUpdate = false;
      this.group.add(dustMesh);
    }

    this.buildAnimatedWaterAndHazardRibbons();
    this.buildMaterialSurfaceOverlays();
    this.buildPillarSlalomProps();
    this.buildHalfRockBarriers();
    this.buildWideOpenProps();
    this.buildBarrierHurdles();
    this.buildDebrisFields();
  }

  private pushPylonInstance(
    x: number,
    baseY: number,
    z: number,
    height: number,
    yaw: number,
    baseOut: THREE.Matrix4[],
    capOut: THREE.Matrix4[]
  ): void {
    if (this.isPointInsidePartnerFloor(x, baseY, z, 1.5)) return;
    this.dummyObj.position.set(x, baseY + height * 0.42, z);
    this.dummyObj.rotation.set(0, yaw, 0);
    this.dummyObj.scale.set(1, height * 0.84, 1);
    this.dummyObj.updateMatrix();
    baseOut.push(this.dummyObj.matrix.clone());

    this.dummyObj.position.set(x, baseY + height * 0.9, z);
    this.dummyObj.rotation.set(0, yaw, 0);
    this.dummyObj.scale.set(1, 1, 1);
    this.dummyObj.updateMatrix();
    capOut.push(this.dummyObj.matrix.clone());
  }

  private buildAnimatedWaterAndHazardRibbons(): void {
    this.buildSingleFeatureRibbon('water_ford', 0.88, -0.02, () =>
      this.trackMat(
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          uniforms: {
            uTime: { value: 0 },
            uDeepColor: { value: new THREE.Color(0x0284c7) },
            uShallowColor: { value: new THREE.Color(0x67e8f9) },
          },
          vertexShader: `
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: `
            uniform float uTime;
            uniform vec3 uDeepColor;
            uniform vec3 uShallowColor;
            varying vec2 vUv;
            void main() {
              float edge = abs(vUv.x * 2.0 - 1.0);
              float waveA = sin(vUv.y * 0.55 - uTime * 3.8 + sin(vUv.x * 8.0) * 1.2);
              float waveB = cos(vUv.y * 0.92 - uTime * 5.2 - vUv.x * 6.0);
              float crest = smoothstep(0.45, 0.95, 0.5 + 0.25 * (waveA + waveB));
              float foam = smoothstep(0.76, 0.98, edge) * (0.65 + 0.35 * waveA);
              vec3 col = mix(uDeepColor, uShallowColor, crest * 0.55 + foam * 0.85);
              float alpha = mix(0.62, 0.88, foam + crest * 0.25) * (1.0 - smoothstep(0.92, 1.0, edge));
              gl_FragColor = vec4(col, alpha);
            }
          `,
        })
      )
    );

    const isAcid = this.biome === 'badlands' || this.biome === 'starlight';
    this.buildSingleFeatureRibbon('hazard_pit', 0.4, -0.32, () =>
      this.trackMat(
        new THREE.ShaderMaterial({
          uniforms: {
            uTime: { value: 0 },
            uCoreColor: { value: new THREE.Color(isAcid ? 0xa3e635 : 0xff5a1f) },
            uCrustColor: { value: new THREE.Color(isAcid ? 0x1a2e05 : 0x2a0f0a) },
          },
          vertexShader: `
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: `
            uniform float uTime;
            uniform vec3 uCoreColor;
            uniform vec3 uCrustColor;
            varying vec2 vUv;
            void main() {
              float edge = abs(vUv.x * 2.0 - 1.0);
              float swirl = sin(vUv.y * 0.35 - uTime * 1.8 + sin(vUv.x * 7.0 + uTime * 0.9));
              float veins = smoothstep(-0.15, 0.55, swirl + 0.45 * cos(vUv.y * 0.68 + vUv.x * 9.0 + uTime * 1.4));
              vec3 col = mix(uCrustColor, uCoreColor * 1.55, veins * (1.0 - edge * 0.45));
              gl_FragColor = vec4(col, 1.0);
            }
          `,
        })
      )
    );
  }

  private buildSingleFeatureRibbon(
    feature: TrackFeature,
    widthFrac: number,
    yOffset: number,
    createMat: () => THREE.ShaderMaterial
  ): void {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    let i = 0;
    while (i < this.slices.length) {
      if (this.slices[i].feature !== feature) {
        i++;
        continue;
      }
      const start = Math.max(0, i - 1);
      while (i < this.slices.length && this.slices[i].feature === feature) i++;
      const end = Math.min(this.slices.length - 1, i);
      if (end - start < 1) continue;

      const baseVert = positions.length / 3;
      const spanRows = end - start + 1;
      for (let r = 0; r < spanRows; r++) {
        const s = this.slices[start + r];
        const hw = s.canyonWidth * 0.5 * widthFrac;
        positions.push(
          s.center.x - s.right.x * hw,
          s.center.y + yOffset,
          s.center.z - s.right.z * hw,
          s.center.x + s.right.x * hw,
          s.center.y + yOffset,
          s.center.z + s.right.z * hw
        );
        uvs.push(0, s.distance, 1, s.distance);
      }
      for (let r = 0; r < spanRows - 1; r++) {
        const a = baseVert + r * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, c, b, b, c, d);
      }
    }

    if (indices.length === 0) return;

    const geo = this.trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();

    const mat = createMat();
    this.animatedShaderMaterials.push(mat);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.matrixAutoUpdate = false;
    this.group.add(mesh);
  }

  /**
   * Builds high-fidelity conforming PBR surface overlays, animated shaders, and crisp
   * lane/kerb markers for material-distinct terrain features so they never rely on coarse
   * per-vertex coloring on the base canyon grid.
   */
  private buildMaterialSurfaceOverlays(): void {
    this.buildBlackIceOverlays();
    this.buildThermalAndMagmaOverlays();
    this.buildIonConduitOverlays();
    this.buildChicaneRibbonOverlays();
    this.buildObsidianTrenchOverlays();
    this.buildDeltaWaterAndTrackMarkers();
  }

  private createOverlayBuilder(): {
    positions: number[];
    uvs: number[];
    colors: number[];
    indices: number[];
  } {
    return { positions: [], uvs: [], colors: [], indices: [] };
  }

  /**
   * Appends a terrain-conforming quad strip across slices `[startIdx..endIdx]` into `out`,
   * sampling exact ground height via `sampleGround` and encoding per-vertex RGBA colors
   * (alpha used for seamless edge/span feathering via Three.js `USE_COLOR_ALPHA`).
   */
  private appendConformingStrip(
    out: { positions: number[]; uvs: number[]; colors: number[]; indices: number[] },
    startIdx: number,
    endIdx: number,
    latSteps: number,
    sampleRow: (
      s: SampledSlice,
      rowIdx: number,
      rowCount: number
    ) => {
      dLeft: number;
      dRight: number;
      lift?: number;
      uvMode?: 'world' | 'normalized';
      uvScale?: number;
      spanAlpha?: number;
      edgeFeatherLeft?: number;
      edgeFeatherRight?: number;
    } | null,
    sampleVert?: (
      s: SampledSlice,
      d: number,
      u: number,
      rowIdx: number,
      baseAlpha: number,
      colOut: THREE.Color
    ) => number
  ): void {
    const rowCount = endIdx - startIdx + 1;
    if (rowCount < 2) return;
    const cols = latSteps + 1;
    const colScratch = new THREE.Color(1, 1, 1);

    let prevRowBase = -1;
    for (let r = 0; r < rowCount; r++) {
      const s = this.slices[startIdx + r];
      const spec = sampleRow(s, r, rowCount);
      if (!spec || Math.abs(spec.dRight - spec.dLeft) < 0.05) {
        prevRowBase = -1;
        continue;
      }

      const lift = spec.lift ?? 0.07;
      const uvMode = spec.uvMode ?? 'world';
      const uvScale = spec.uvScale ?? 14;
      const spanAlpha = spec.spanAlpha ?? 1;
      const featherL = spec.edgeFeatherLeft ?? 0;
      const featherR = spec.edgeFeatherRight ?? 0;
      const dMin = Math.min(spec.dLeft, spec.dRight);
      const dMax = Math.max(spec.dLeft, spec.dRight);

      const curRowBase = out.positions.length / 3;
      for (let c = 0; c < cols; c++) {
        const u = c / latSteps;
        const d = lerp(dMin, dMax, u);
        const wx = s.center.x + s.right.x * d;
        const wz = s.center.z + s.right.z * d;
        const ground = this.sampleGround(wx, s.center.y + 20, wz);
        const fallbackY = s.center.y + d * Math.tan(s.bankingRad);
        const wy = (Number.isFinite(ground.groundY) ? ground.groundY : fallbackY) + lift;

        out.positions.push(wx, wy, wz);
        if (uvMode === 'normalized') {
          out.uvs.push(u, s.distance);
        } else {
          out.uvs.push(d / uvScale, s.distance / uvScale);
        }

        let alpha = spanAlpha;
        if (featherL > 0 && u < featherL) {
          alpha *= smooth01(u / featherL);
        }
        if (featherR > 0 && 1 - u < featherR) {
          alpha *= smooth01((1 - u) / featherR);
        }

        colScratch.setRGB(1, 1, 1);
        if (sampleVert) {
          alpha = sampleVert(s, d, u, r, alpha, colScratch);
        }
        out.colors.push(colScratch.r, colScratch.g, colScratch.b, alpha);
      }

      if (prevRowBase >= 0) {
        for (let c = 0; c < latSteps; c++) {
          const a = prevRowBase + c;
          const b = a + 1;
          const dIdx = curRowBase + c;
          const e = dIdx + 1;
          out.indices.push(a, b, dIdx, b, e, dIdx);
        }
      }
      prevRowBase = curRowBase;
    }
  }

  private finalizeOverlayMesh(
    out: { positions: number[]; uvs: number[]; colors: number[]; indices: number[] },
    mat: THREE.Material,
    receiveShadow = true,
    renderOrder = 1
  ): THREE.Mesh | null {
    if (out.indices.length === 0) return null;
    const geo = this.trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(out.positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(out.uvs, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(out.colors, 4));
    geo.setIndex(out.indices);
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();

    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = receiveShadow;
    mesh.castShadow = false;
    mesh.renderOrder = renderOrder;
    mesh.matrixAutoUpdate = false;
    this.group.add(mesh);
    return mesh;
  }

  /** Collects contiguous slice spans matching `predicate`. */
  private collectFeatureSpans(predicate: (s: SampledSlice) => boolean): Array<[number, number]> {
    const spans: Array<[number, number]> = [];
    let i = 0;
    while (i < this.slices.length) {
      if (!predicate(this.slices[i])) {
        i++;
        continue;
      }
      const start = i;
      while (i < this.slices.length && predicate(this.slices[i])) i++;
      const end = i - 1;
      if (end > start) spans.push([start, end]);
    }
    return spans;
  }

  /** Crisp repeating motorsport kerb shader (alternating weathered biome-accent & light stone blocks). */
  private createPaintedKerbMaterial(accentHex: number, lightHex: number, periodM = 6.0): THREE.ShaderMaterial {
    return this.trackMat(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: true,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -6,
        uniforms: {
          ...THREE.UniformsLib.fog,
          uAccent: { value: new THREE.Color(accentHex) },
          uLight: { value: new THREE.Color(lightHex) },
          uPeriod: { value: periodM },
        },
        vertexShader: `
          #include <fog_pars_vertex>
          attribute vec4 color;
          varying vec2 vUv;
          varying vec4 vCol;
          void main() {
            vUv = uv;
            vCol = color;
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * mvPosition;
            #include <fog_vertex>
          }
        `,
        fragmentShader: `
          #include <fog_pars_fragment>
          uniform vec3 uAccent;
          uniform vec3 uLight;
          uniform float uPeriod;
          varying vec2 vUv;
          varying vec4 vCol;
          void main() {
            float phase = fract(vUv.y / uPeriod);
            float stripe = smoothstep(0.47, 0.50, phase) * (1.0 - smoothstep(0.97, 1.0, phase));
            vec3 base = mix(uAccent, uLight, stripe);
            // Subtle beveled kerb ribs and edge shading
            float across = abs(vUv.x * 2.0 - 1.0);
            float bevel = 1.0 - 0.18 * smoothstep(0.55, 1.0, across);
            float grit = 0.94 + 0.06 * sin(vUv.y * 5.2 + vUv.x * 19.0);
            float edgeAlpha = (1.0 - smoothstep(0.84, 1.0, across)) * vCol.a;
            gl_FragColor = vec4(base * bevel * grit * vCol.rgb * 0.86, edgeAlpha * 0.88);
            #include <fog_fragment>
          }
        `,
      })
    );
  }

  /** Animated glowing volcanic magma fissure shader (matches older hazard_pit aesthetic, with fog). */
  private createMagmaFissureMaterial(isWall = false): THREE.ShaderMaterial {
    const isAcid = this.biome === 'badlands' || this.biome === 'starlight';
    const coreColor = isAcid ? 0xa3e635 : 0xff5a1f;
    const hotColor = isAcid ? 0xd9f99d : 0xfbbf24;
    const crustColor = isAcid ? 0x1a2e05 : 0x1c0b08;
    const mat = this.trackMat(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: true,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -4,
        uniforms: {
          ...THREE.UniformsLib.fog,
          uTime: { value: 0 },
          uCoreColor: { value: new THREE.Color(coreColor) },
          uHotColor: { value: new THREE.Color(hotColor) },
          uCrustColor: { value: new THREE.Color(crustColor) },
          uWallMode: { value: isWall ? 1.0 : 0.0 },
        },
        vertexShader: `
          #include <fog_pars_vertex>
          attribute vec4 color;
          varying vec2 vUv;
          varying vec4 vCol;
          void main() {
            vUv = uv;
            vCol = color;
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * mvPosition;
            #include <fog_vertex>
          }
        `,
        fragmentShader: `
          #include <fog_pars_fragment>
          uniform float uTime;
          uniform vec3 uCoreColor;
          uniform vec3 uHotColor;
          uniform vec3 uCrustColor;
          uniform float uWallMode;
          varying vec2 vUv;
          varying vec4 vCol;

          float hash21(vec2 p) {
            p = fract(p * vec2(123.34, 456.21));
            p += dot(p, p + 45.32);
            return fract(p.x * p.y);
          }

          float noise2(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
              mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
              f.y
            );
          }

          void main() {
            vec2 p = vUv * (uWallMode > 0.5 ? vec2(2.8, 1.9) : vec2(2.2, 2.2));
            float warp = noise2(p * 1.4 + vec2(0.0, uTime * 0.06)) * 1.85;
            float ridgeA = 1.0 - abs(sin(p.x * 2.4 + warp * 2.4 + sin(p.y * 1.7)));
            float ridgeB = 1.0 - abs(sin(p.y * 2.1 - warp * 2.2 + cos(p.x * 1.9)));
            float crackA = pow(max(0.0, ridgeA), 7.5);
            float crackB = pow(max(0.0, ridgeB), 8.5);
            float cracks = clamp(max(crackA, crackB) + crackA * crackB * 0.75, 0.0, 1.0);
            float pulse = 0.84 + 0.16 * sin(uTime * 2.1 + p.y * 1.3 + warp * 3.0);

            float halo = smoothstep(0.10, 0.52, cracks);
            float hotCore = smoothstep(0.58, 0.94, cracks);
            vec3 col = mix(uCrustColor, uCoreColor * 1.45 * pulse, halo);
            col = mix(col, uHotColor * 1.85 * pulse, hotCore);

            // Subtle dark charred rock crust around glowing magma fissures
            float alpha = clamp(halo * 0.95 + 0.22 * smoothstep(0.03, 0.25, cracks), 0.0, 0.96) * vCol.a;
            gl_FragColor = vec4(col, alpha);
            #include <fog_fragment>
          }
        `,
      })
    );
    this.animatedShaderMaterials.push(mat);
    return mat;
  }

  /**
   * Glassy Black Ice overlays (`ice_sheet`, `split_grip_curve` inside half, `ice_bridge`),
   * plus high-grip dressed outer basalt & crisp center seam on `split_grip_curve`.
   */
  private buildBlackIceOverlays(): void {
    const iceOut = this.createOverlayBuilder();
    const basaltOut = this.createOverlayBuilder();
    const seamOut = this.createOverlayBuilder();
    const pal = BIOME_PALETTES[this.biome];

    // 1. Full Black Ice Sheets
    for (const [start, end] of this.collectFeatureSpans((s) => s.feature === 'ice_sheet')) {
      this.appendConformingStrip(iceOut, start, end, 10, (s, r, rows) => {
        const halfW = s.canyonWidth * 0.5;
        const spanFade = Math.min(smooth01(r / 2.5), smooth01((rows - 1 - r) / 2.5));
        return {
          dLeft: -halfW * 0.95,
          dRight: halfW * 0.95,
          lift: 0.07,
          uvScale: 13,
          spanAlpha: spanFade,
          edgeFeatherLeft: 0.12,
          edgeFeatherRight: 0.12,
        };
      });
    }

    // 2. Ice Bridge spans (crisp full-deck glassy ice)
    for (const [start, end] of this.collectFeatureSpans((s) => s.variant === 'ice_bridge')) {
      this.appendConformingStrip(iceOut, start, end, 6, (s, r, rows) => {
        const halfW = s.canyonWidth * 0.5;
        const spanFade = Math.min(smooth01(r / 1.5), smooth01((rows - 1 - r) / 1.5));
        return {
          dLeft: -halfW * 0.96,
          dRight: halfW * 0.96,
          lift: 0.07,
          uvScale: 11,
          spanAlpha: spanFade,
          edgeFeatherLeft: 0.04,
          edgeFeatherRight: 0.04,
        };
      });
    }

    // 3. Split-Grip Curve: glassy black ice inside half + dark high-grip basalt outside half + crisp divider
    for (const [start, end] of this.collectFeatureSpans((s) => s.feature === 'split_grip_curve')) {
      const iceSide = this.slices[start].featSign ?? 1;
      this.appendConformingStrip(iceOut, start, end, 6, (s, r, rows) => {
        const halfW = s.canyonWidth * 0.5;
        const spanFade = Math.min(smooth01(r / 2.5), smooth01((rows - 1 - r) / 2.5));
        return {
          dLeft: iceSide > 0 ? 0.1 : -halfW * 0.95,
          dRight: iceSide > 0 ? halfW * 0.95 : -0.1,
          lift: 0.08,
          uvScale: 12,
          spanAlpha: spanFade,
          edgeFeatherLeft: iceSide > 0 ? 0.02 : 0.14,
          edgeFeatherRight: iceSide > 0 ? 0.14 : 0.02,
        };
      });

      this.appendConformingStrip(basaltOut, start, end, 6, (s, r, rows) => {
        const halfW = s.canyonWidth * 0.5;
        const spanFade = Math.min(smooth01(r / 2.5), smooth01((rows - 1 - r) / 2.5));
        return {
          dLeft: iceSide > 0 ? -halfW * 0.95 : 0.1,
          dRight: iceSide > 0 ? -0.1 : halfW * 0.95,
          lift: 0.07,
          uvScale: 9,
          spanAlpha: spanFade,
          edgeFeatherLeft: iceSide > 0 ? 0.14 : 0.02,
          edgeFeatherRight: iceSide > 0 ? 0.02 : 0.14,
        };
      });

      this.appendConformingStrip(seamOut, start, end, 2, (_s, r, rows) => {
        const spanFade = Math.min(smooth01(r / 2.0), smooth01((rows - 1 - r) / 2.0));
        return {
          dLeft: -0.42,
          dRight: 0.42,
          lift: 0.12,
          uvMode: 'normalized',
          spanAlpha: spanFade,
        };
      });
    }

    if (iceOut.indices.length > 0) {
      const iceTex = getBlackIceTextures();
      const iceMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x3b7aa8,
          vertexColors: true,
          map: iceTex.map,
          roughnessMap: iceTex.roughnessMap,
          bumpMap: iceTex.bumpMap,
          bumpScale: 0.2,
          roughness: 0.34,
          metalness: 0.28,
          envMapIntensity: 1.55,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -4,
        })
      );
      this.finalizeOverlayMesh(iceOut, iceMat, true, 1);
    }

    if (basaltOut.indices.length > 0) {
      const ribTex = getRacingRibbonTextures();
      const basaltColor = new THREE.Color(pal.groove).lerp(new THREE.Color(TRACK_FEATURE_COLORS.hazardLedge), 0.45);
      const basaltMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: basaltColor,
          vertexColors: true,
          map: ribTex.map,
          roughnessMap: ribTex.roughnessMap,
          bumpMap: ribTex.bumpMap,
          bumpScale: 0.36,
          roughness: 0.72,
          metalness: 0.1,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -4,
        })
      );
      this.finalizeOverlayMesh(basaltOut, basaltMat, true, 1);
    }

    if (seamOut.indices.length > 0) {
      const seamLight = new THREE.Color(pal.rim).lerp(new THREE.Color(0xcbd5e1), 0.45);
      const seamMat = this.createPaintedKerbMaterial(pal.accentEmissive, seamLight.getHex(), 8.0);
      this.finalizeOverlayMesh(seamOut, seamMat, false, 2);
    }
  }

  /**
   * Animated cooling stream ribbon & glowing volcanic magma fissure overlays for
   * `thermal_stream`, `vent_floor`, and `magma_wall_bend`.
   */
  private buildThermalAndMagmaOverlays(): void {
    const streamOut = this.createOverlayBuilder();
    const magmaFloorOut = this.createOverlayBuilder();

    // 1. Thermal Stream: meandering animated water ribbon + flanking glowing magma crust
    for (const [start, end] of this.collectFeatureSpans((s) => s.feature === 'thermal_stream')) {
      this.appendConformingStrip(streamOut, start, end, 6, (s, r, rows) => {
        const halfW = s.canyonWidth * 0.5;
        const streamC = getThermalStreamCenter(s.distance, halfW);
        const spanFade = Math.min(smooth01(r / 2.5), smooth01((rows - 1 - r) / 2.5));
        return {
          dLeft: streamC - THERMAL_STREAM_HALF_WIDTH - 0.35,
          dRight: streamC + THERMAL_STREAM_HALF_WIDTH + 0.35,
          lift: 0.14,
          uvMode: 'normalized',
          spanAlpha: spanFade,
        };
      });

      for (const side of [-1, 1] as const) {
        this.appendConformingStrip(magmaFloorOut, start, end, 5, (s, r, rows) => {
          const halfW = s.canyonWidth * 0.5;
          const streamC = getThermalStreamCenter(s.distance, halfW);
          const spanFade = Math.min(smooth01(r / 3.0), smooth01((rows - 1 - r) / 3.0));
          const dLeft = side < 0 ? -halfW * 0.94 : streamC + THERMAL_STREAM_HALF_WIDTH + 0.8;
          const dRight = side < 0 ? streamC - THERMAL_STREAM_HALF_WIDTH - 0.8 : halfW * 0.94;
          if (dRight - dLeft < 1.5) return null;
          return {
            dLeft,
            dRight,
            lift: 0.08,
            uvScale: 12,
            spanAlpha: spanFade,
            edgeFeatherLeft: 0.18,
            edgeFeatherRight: 0.18,
          };
        });
      }
    }

    // 2. Vent Floor: glowing magma fissure flats
    for (const [start, end] of this.collectFeatureSpans((s) => s.feature === 'vent_floor')) {
      this.appendConformingStrip(magmaFloorOut, start, end, 8, (s, r, rows) => {
        const halfW = s.canyonWidth * 0.5;
        const spanFade = Math.min(smooth01(r / 3.0), smooth01((rows - 1 - r) / 3.0));
        return {
          dLeft: -halfW * 0.92,
          dRight: halfW * 0.92,
          lift: 0.08,
          uvScale: 12,
          spanAlpha: spanFade,
          edgeFeatherLeft: 0.14,
          edgeFeatherRight: 0.14,
        };
      });
    }

    if (streamOut.indices.length > 0) {
      const streamMat = this.trackMat(
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          fog: true,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          polygonOffsetUnits: -6,
          uniforms: {
            ...THREE.UniformsLib.fog,
            uTime: { value: 0 },
            uDeepColor: { value: new THREE.Color(0x0284c7) },
            uShallowColor: { value: new THREE.Color(0x67e8f9) },
          },
          vertexShader: `
            #include <fog_pars_vertex>
            attribute vec4 color;
            varying vec2 vUv;
            varying vec4 vCol;
            void main() {
              vUv = uv;
              vCol = color;
              vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
              gl_Position = projectionMatrix * mvPosition;
              #include <fog_vertex>
            }
          `,
          fragmentShader: `
            #include <fog_pars_fragment>
            uniform float uTime;
            uniform vec3 uDeepColor;
            uniform vec3 uShallowColor;
            varying vec2 vUv;
            varying vec4 vCol;
            void main() {
              float edge = abs(vUv.x * 2.0 - 1.0);
              float w1 = sin(vUv.y * 0.42 - uTime * 3.8 + sin(vUv.x * 9.0 + vUv.y * 0.14) * 1.4);
              float w2 = cos(vUv.y * 0.86 - uTime * 5.1 - cos(vUv.x * 13.0 - vUv.y * 0.22) * 1.1);
              float w3 = sin((vUv.y * 1.65 + vUv.x * 11.0) - uTime * 6.4);
              float ripple = 0.5 + 0.22 * w1 + 0.18 * w2 + 0.10 * w3;
              float crest = smoothstep(0.54, 0.94, ripple);
              float foam = smoothstep(0.70, 0.96, edge) * (0.58 + 0.42 * (0.5 + 0.5 * w1));
              vec3 col = mix(uDeepColor, uShallowColor, crest * 0.36 + foam * 0.78);
              float alpha = mix(0.62, 0.88, foam + crest * 0.18) * (1.0 - smoothstep(0.86, 1.0, edge)) * vCol.a;
              gl_FragColor = vec4(col, alpha);
              #include <fog_fragment>
            }
          `,
        })
      );
      this.animatedShaderMaterials.push(streamMat);
      this.finalizeOverlayMesh(streamOut, streamMat, false, 2);
    }

    if (magmaFloorOut.indices.length > 0) {
      this.finalizeOverlayMesh(magmaFloorOut, this.createMagmaFissureMaterial(false), false, 1);
    }

    // 3. Magma Wall Bend: rich, clip-free molten lava cliff face matching hazard_pit's swirling magma
    //    plus soft warm molten bounce-glow along the adjacent basalt floor edge.
    const magmaWallOut = this.createOverlayBuilder();
    const magmaFloorGlowOut = this.createOverlayBuilder();
    for (const [start, end] of this.collectFeatureSpans((s) => s.feature === 'magma_wall_bend')) {
      const magmaSide = this.slices[start].featSign ?? 1;
      const latSteps = 22;
      const cols = latSteps + 1;
      const rows = end - start + 1;
      const baseVert = magmaWallOut.positions.length / 3;

      for (let r = 0; r < rows; r++) {
        const s = this.slices[start + r];
        const halfW = s.canyonWidth * 0.5;
        const spanFade = Math.min(smooth01(r / 2.5), smooth01((rows - 1 - r) / 2.5));
        for (let c = 0; c < cols; c++) {
          const u = c / latSteps; // 0 = wall base crease, 1.0 = upper cliff rim
          const wallOff = lerp(-0.35, 22.5, u);
          const d = magmaSide * (halfW + wallOff);
          const wx = s.center.x + s.right.x * d;
          const wz = s.center.z + s.right.z * d;
          const g = this.sampleGround(wx, s.center.y + 44, wz);
          const baseY = Number.isFinite(g.groundY) ? g.groundY : s.center.y;
          // Push cleanly outward along the true terrain surface normal so cliff triangles never clip through
          const liftScale = 0.44;
          const pushIn = -magmaSide * 0.16 * smooth01((wallOff + 0.35) / 2.5);
          const px = wx + g.normal.x * liftScale + s.right.x * pushIn;
          const py = baseY + g.normal.y * liftScale;
          const pz = wz + g.normal.z * liftScale + s.right.z * pushIn;

          magmaWallOut.positions.push(px, py, pz);
          // Same UV convention as hazard_pit (0..1 across width/height, s.distance along track)
          magmaWallOut.uvs.push(u, s.distance);
          const edgeFade = smooth01(u / 0.06) * (1 - smooth01((u - 0.88) / 0.12));
          magmaWallOut.colors.push(1, 1, 1, spanFade * edgeFade);
        }
      }

      for (let r = 0; r < rows - 1; r++) {
        for (let c = 0; c < latSteps; c++) {
          const a = baseVert + r * cols + c;
          const b = a + 1;
          const dIdx = baseVert + (r + 1) * cols + c;
          const e = dIdx + 1;
          if (magmaSide > 0) {
            magmaWallOut.indices.push(a, b, dIdx, b, e, dIdx);
          } else {
            magmaWallOut.indices.push(a, dIdx, b, b, dIdx, e);
          }
        }
      }

      // Soft warm bounce-light glow along the floor beside the blazing magma wall
      this.appendConformingStrip(magmaFloorGlowOut, start, end, 4, (s, r, totalRows) => {
        const halfW = s.canyonWidth * 0.5;
        const spanFade = Math.min(smooth01(r / 3.0), smooth01((totalRows - 1 - r) / 3.0));
        return {
          dLeft: magmaSide > 0 ? halfW - 4.2 : -halfW - 0.3,
          dRight: magmaSide > 0 ? halfW + 0.3 : -halfW + 4.2,
          lift: 0.12,
          uvMode: 'normalized',
          spanAlpha: spanFade,
          edgeFeatherLeft: magmaSide > 0 ? 0.92 : 0.05,
          edgeFeatherRight: magmaSide > 0 ? 0.05 : 0.92,
        };
      });
    }

    if (magmaWallOut.indices.length > 0) {
      const wallMat = this.trackMat(
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          fog: true,
          side: THREE.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: -4,
          polygonOffsetUnits: -8,
          uniforms: {
            ...THREE.UniformsLib.fog,
            uTime: { value: 0 },
            uCrustColor: { value: new THREE.Color(0x1f0a07) },
            uCrimsonColor: { value: new THREE.Color(0xc2270f) },
            uCoreColor: { value: new THREE.Color(0xff5a1f) },
            uHotColor: { value: new THREE.Color(0xfde047) },
          },
          vertexShader: `
            #include <fog_pars_vertex>
            attribute vec4 color;
            varying vec2 vUv;
            varying vec4 vCol;
            void main() {
              vUv = uv;
              vCol = color;
              vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
              gl_Position = projectionMatrix * mvPosition;
              #include <fog_vertex>
            }
          `,
          fragmentShader: `
            #include <fog_pars_fragment>
            uniform float uTime;
            uniform vec3 uCrustColor;
            uniform vec3 uCrimsonColor;
            uniform vec3 uCoreColor;
            uniform vec3 uHotColor;
            varying vec2 vUv;
            varying vec4 vCol;

            float hash21(vec2 p) {
              p = fract(p * vec2(127.1, 311.7));
              p += dot(p, p + 34.5);
              return fract(p.x * p.y);
            }

            float noise2(vec2 p) {
              vec2 i = floor(p);
              vec2 f = fract(p);
              f = f * f * (3.0 - 2.0 * f);
              return mix(
                mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
                mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
                f.y
              );
            }

            void main() {
              float edge = abs(vUv.x * 2.0 - 1.0);
              // Core swirling magma pattern matching hazard_pit, plus downward gravity cascades along cliff height (vUv.x)
              float flowX = vUv.x + uTime * 0.055;
              float swirl = sin(vUv.y * 0.35 - uTime * 1.65 + sin(flowX * 7.0 + uTime * 0.85));
              float veins = smoothstep(-0.18, 0.56, swirl + 0.46 * cos(vUv.y * 0.68 + flowX * 9.0 + uTime * 1.35));

              // Secondary downward-dripping lava streams & rocky volcanic crust grain
              float grain = noise2(vec2(vUv.x * 11.0 + uTime * 0.25, vUv.y * 0.55));
              float fineGrain = noise2(vec2(vUv.x * 24.0 + uTime * 0.45, vUv.y * 1.35));
              float drip = sin(vUv.y * 0.95 + grain * 3.2) * 0.5 + 0.5;
              float cascade = smoothstep(0.62, 0.94, drip) * (0.45 + 0.55 * sin(vUv.x * 12.0 + uTime * 2.8 + vUv.y * 0.25) * 0.5 + 0.25);

              float heat = clamp(veins * (1.0 - edge * 0.35) + cascade * 0.32 + (grain - 0.5) * 0.18, 0.0, 1.0);
              float pulse = 0.92 + 0.10 * sin(uTime * 2.4 + vUv.y * 0.4 + grain * 4.0);

              // Rich 4-stage thermal palette: textured basalt crust -> crimson -> hazard_pit molten orange -> incandescent yellow core
              vec3 crust = uCrustColor * (0.72 + 0.55 * fineGrain);
              vec3 col = mix(crust, uCrimsonColor * 1.15, smoothstep(0.14, 0.42, heat));
              col = mix(col, uCoreColor * 1.55 * pulse, smoothstep(0.38, 0.72, heat));
              col = mix(col, uHotColor * 1.80 * pulse, smoothstep(0.76, 0.97, heat));

              gl_FragColor = vec4(col, vCol.a);
              #include <fog_fragment>
            }
          `,
        })
      );
      this.animatedShaderMaterials.push(wallMat);
      this.finalizeOverlayMesh(magmaWallOut, wallMat, false, 2);
    }

    if (magmaFloorGlowOut.indices.length > 0) {
      const glowMat = this.trackMat(
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          fog: true,
          blending: THREE.AdditiveBlending,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          polygonOffsetUnits: -6,
          uniforms: {
            ...THREE.UniformsLib.fog,
            uTime: { value: 0 },
            uGlowColor: { value: new THREE.Color(0xff5a1f) },
          },
          vertexShader: `
            #include <fog_pars_vertex>
            attribute vec4 color;
            varying vec2 vUv;
            varying vec4 vCol;
            void main() {
              vUv = uv;
              vCol = color;
              vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
              gl_Position = projectionMatrix * mvPosition;
              #include <fog_vertex>
            }
          `,
          fragmentShader: `
            #include <fog_pars_fragment>
            uniform float uTime;
            uniform vec3 uGlowColor;
            varying vec2 vUv;
            varying vec4 vCol;
            void main() {
              float flicker = 0.82 + 0.18 * sin(uTime * 2.6 + vUv.y * 0.45);
              gl_FragColor = vec4(uGlowColor * flicker, vCol.a * 0.36);
              #include <fog_fragment>
            }
          `,
        })
      );
      this.animatedShaderMaterials.push(glowMat);
      this.finalizeOverlayMesh(magmaFloorGlowOut, glowMat, false, 3);
    }
  }

  /**
   * Weathered conductive-slate induction bed for `ion_conduit`:
   * softly feathered satin-metallic mineral strip blended into the surrounding lunar regolith
   * with a restrained, gently forward-flowing ionized shimmer (no arrows or sharp side rails).
   */
  private buildIonConduitOverlays(): void {
    const deckOut = this.createOverlayBuilder();
    const shimmerOut = this.createOverlayBuilder();
    const deckHalfW = ION_CONDUIT_HALF_WIDTH + 1.15;
    const shimmerHalfW = ION_CONDUIT_HALF_WIDTH + 0.5;

    for (const [start, end] of this.collectFeatureSpans((s) => s.feature === 'ion_conduit')) {
      this.appendConformingStrip(
        deckOut,
        start,
        end,
        12,
        (s, r, rows) => {
          const halfW = s.canyonWidth * 0.5;
          const railC = getIonConduitCenter(s.distance, halfW);
          const spanFade = Math.min(smooth01(r / 3.5), smooth01((rows - 1 - r) / 3.5));
          return {
            dLeft: railC - deckHalfW,
            dRight: railC + deckHalfW,
            lift: 0.07,
            uvScale: 8.5,
            spanAlpha: spanFade,
          };
        },
        (s, _d, u, _rowIdx, baseAlpha) => {
          const edgeDist = Math.min(u, 1 - u);
          // Organic lunar-dust drift along the strip shoulders so the border never looks razor-cut
          const sidePhase = u < 0.5 ? 0.0 : 2.35;
          const drift =
            0.03 * Math.sin(s.distance * 0.085 + sidePhase) +
            0.02 * Math.cos(s.distance * 0.21 - sidePhase * 0.7);
          const softShoulder = smooth01((edgeDist - 0.02 + drift) / 0.24);
          const outerClamp = smooth01(edgeDist / 0.06);
          return baseAlpha * softShoulder * outerClamp;
        }
      );

      this.appendConformingStrip(shimmerOut, start, end, 8, (s, r, rows) => {
        const halfW = s.canyonWidth * 0.5;
        const railC = getIonConduitCenter(s.distance, halfW);
        const spanFade = Math.min(smooth01(r / 3.5), smooth01((rows - 1 - r) / 3.5));
        return {
          dLeft: railC - shimmerHalfW,
          dRight: railC + shimmerHalfW,
          lift: 0.11,
          uvMode: 'normalized',
          spanAlpha: spanFade,
        };
      });
    }

    if (deckOut.indices.length > 0) {
      const conduitTex = getIonConduitTextures();
      const deckMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x323b54,
          vertexColors: true,
          map: conduitTex.map,
          roughnessMap: conduitTex.roughnessMap,
          bumpMap: conduitTex.bumpMap,
          bumpScale: 0.22,
          emissive: 0x1a2238,
          emissiveIntensity: 0.07,
          roughness: 0.42,
          metalness: 0.54,
          envMapIntensity: 1.25,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -4,
        })
      );
      this.finalizeOverlayMesh(deckOut, deckMat, true, 1);
    }

    if (shimmerOut.indices.length > 0) {
      const shimmerMat = this.trackMat(
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          fog: true,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          polygonOffsetUnits: -6,
          uniforms: {
            ...THREE.UniformsLib.fog,
            uTime: { value: 0 },
            uBaseTint: { value: new THREE.Color(0x4b587c) },
            uSheenTint: { value: new THREE.Color(0x8fa3c9) },
          },
          vertexShader: `
            #include <fog_pars_vertex>
            attribute vec4 color;
            varying vec2 vUv;
            varying vec4 vCol;
            void main() {
              vUv = uv;
              vCol = color;
              vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
              gl_Position = projectionMatrix * mvPosition;
              #include <fog_vertex>
            }
          `,
          fragmentShader: `
            #include <fog_pars_fragment>
            uniform float uTime;
            uniform vec3 uBaseTint;
            uniform vec3 uSheenTint;
            varying vec2 vUv;
            varying vec4 vCol;

            float hash21(vec2 p) {
              p = fract(p * vec2(127.1, 311.7));
              p += dot(p, p + 34.23);
              return fract(p.x * p.y);
            }

            float noise2(vec2 p) {
              vec2 i = floor(p);
              vec2 f = fract(p);
              f = f * f * (3.0 - 2.0 * f);
              return mix(
                mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
                mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
                f.y
              );
            }

            void main() {
              float x = abs(vUv.x * 2.0 - 1.0);
              float edgeNoise = (noise2(vec2(vUv.x * 3.5, vUv.y * 0.16)) - 0.5) * 0.22;
              float lateralMask = 1.0 - smoothstep(0.26, 0.86, x + edgeNoise);

              // Subtle forward-flowing mineral/ion shimmer (zero arrows, ~7.5-8.5 m/s like water current)
              float n1 = noise2(vec2(vUv.x * 5.2, vUv.y * 0.14 - uTime * 1.15));
              float n2 = noise2(vec2(vUv.x * 9.5 + 4.1, vUv.y * 0.22 - uTime * 1.65));
              float warp = (n1 - 0.5) * 0.26 + (n2 - 0.5) * 0.14;

              // Soft undulating longitudinal ion-flux veins flowing gently forward along the recessed bed
              float veins = 0.5 + 0.5 * cos((vUv.x * 2.0 - 1.0 + warp) * 9.424778);
              veins = smoothstep(0.52, 0.96, veins);

              // Gentle forward-drifting shimmer modulation
              float flow = 0.65 + 0.35 * sin(vUv.y * 0.20 - uTime * 1.65 + n1 * 1.2)
                * (0.75 + 0.25 * cos(vUv.y * 0.11 - uTime * 0.85));
              float coreVeil = exp(-x * x * 3.2) * (0.45 + 0.55 * n1);

              float highlight = clamp(veins * flow * 0.55 + coreVeil * 0.45, 0.0, 1.0);
              vec3 col = mix(uBaseTint, uSheenTint, highlight);
              float alpha = (0.14 * coreVeil + 0.24 * veins * flow) * lateralMask * vCol.a;
              gl_FragColor = vec4(col, alpha);
              #include <fog_fragment>
            }
          `,
        })
      );
      this.animatedShaderMaterials.push(shimmerMat);
      this.finalizeOverlayMesh(shimmerOut, shimmerMat, false, 2);
    }
  }

  /**
   * Smooth firm S-chicane racing ribbon and crisp repeating rumble kerbs along the steep 20m walls
   * of `chicane_apron` (no gravel).
   */
  private buildChicaneRibbonOverlays(): void {
    const ribbonOut = this.createOverlayBuilder();
    const kerbOut = this.createOverlayBuilder();
    const pal = BIOME_PALETTES[this.biome];

    for (const [start, end] of this.collectFeatureSpans((s) => s.feature === 'chicane_apron')) {
      this.appendConformingStrip(ribbonOut, start, end, 8, (s, r, rows) => {
        const halfW = s.canyonWidth * 0.5;
        const spanFade = Math.min(smooth01(r / 2.5), smooth01((rows - 1 - r) / 2.5));
        return {
          dLeft: -halfW + 0.25,
          dRight: halfW - 0.25,
          lift: 0.14,
          uvScale: 9,
          spanAlpha: spanFade,
          edgeFeatherLeft: 0.04,
          edgeFeatherRight: 0.04,
        };
      });

      for (const side of [-1, 1] as const) {
        this.appendConformingStrip(kerbOut, start, end, 2, (s, r, rows) => {
          const halfW = s.canyonWidth * 0.5;
          const kerbC = side * (halfW - 0.55);
          const spanFade = Math.min(smooth01(r / 2.0), smooth01((rows - 1 - r) / 2.0));
          return {
            dLeft: kerbC - 0.55,
            dRight: kerbC + 0.55,
            lift: 0.18,
            uvMode: 'normalized',
            spanAlpha: spanFade,
          };
        });
      }
    }

    if (ribbonOut.indices.length > 0) {
      const ribTex = getRacingRibbonTextures();
      const ribColor = new THREE.Color(pal.groove).lerp(new THREE.Color(TRACK_FEATURE_COLORS.bridgeDeck), 0.38);
      const ribMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: ribColor,
          vertexColors: true,
          map: ribTex.map,
          roughnessMap: ribTex.roughnessMap,
          bumpMap: ribTex.bumpMap,
          bumpScale: 0.32,
          roughness: 0.66,
          metalness: 0.14,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -4,
        })
      );
      this.finalizeOverlayMesh(ribbonOut, ribMat, true, 2);
    }

    if (kerbOut.indices.length > 0) {
      const kerbAccent = new THREE.Color(TRACK_FEATURE_COLORS.cliffRim).lerp(new THREE.Color(pal.sandstone), 0.22);
      const kerbLight = new THREE.Color(pal.rim).lerp(new THREE.Color(0xe2e8f0), 0.55);
      const kerbMat = this.createPaintedKerbMaterial(kerbAccent.getHex(), kerbLight.getHex(), 6.5);
      this.finalizeOverlayMesh(kerbOut, kerbMat, false, 3);
    }
  }

  /**
   * Glossy volcanic-glass obsidian floor & crisp continuous luminous starlight edge strips
   * for `obsidian_trench`.
   */
  private buildObsidianTrenchOverlays(): void {
    const floorOut = this.createOverlayBuilder();
    const edgeOut = this.createOverlayBuilder();

    for (const [start, end] of this.collectFeatureSpans((s) => s.feature === 'obsidian_trench')) {
      this.appendConformingStrip(floorOut, start, end, 8, (s, r, rows) => {
        const halfW = s.canyonWidth * 0.5;
        const spanFade = Math.min(smooth01(r / 2.5), smooth01((rows - 1 - r) / 2.5));
        return {
          dLeft: -halfW * 0.94,
          dRight: halfW * 0.94,
          lift: 0.07,
          uvScale: 13,
          spanAlpha: spanFade,
          edgeFeatherLeft: 0.1,
          edgeFeatherRight: 0.1,
        };
      });

      for (const side of [-1, 1] as const) {
        this.appendConformingStrip(edgeOut, start, end, 2, (s, r, rows) => {
          const halfW = s.canyonWidth * 0.5;
          const edgeC = side * (halfW - 0.65);
          const spanFade = Math.min(smooth01(r / 2.0), smooth01((rows - 1 - r) / 2.0));
          return {
            dLeft: edgeC - 0.34,
            dRight: edgeC + 0.34,
            lift: 0.12,
            uvMode: 'normalized',
            spanAlpha: spanFade,
          };
        });
      }
    }

    if (floorOut.indices.length > 0) {
      const obsTex = getObsidianGlassTextures();
      const obsMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x161c32,
          vertexColors: true,
          map: obsTex.map,
          roughnessMap: obsTex.roughnessMap,
          bumpMap: obsTex.bumpMap,
          bumpScale: 0.25,
          roughness: 0.28,
          metalness: 0.38,
          envMapIntensity: 1.6,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -4,
        })
      );
      this.finalizeOverlayMesh(floorOut, obsMat, true, 1);
    }

    if (edgeOut.indices.length > 0) {
      const edgeMat = this.trackMat(
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          fog: true,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          polygonOffsetUnits: -6,
          uniforms: {
            ...THREE.UniformsLib.fog,
            uTime: { value: 0 },
            uColorA: { value: new THREE.Color(0x818cf8) },
            uColorB: { value: new THREE.Color(0x38bdf8) },
          },
          vertexShader: `
            #include <fog_pars_vertex>
            attribute vec4 color;
            varying vec2 vUv;
            varying vec4 vCol;
            void main() {
              vUv = uv;
              vCol = color;
              vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
              gl_Position = projectionMatrix * mvPosition;
              #include <fog_vertex>
            }
          `,
          fragmentShader: `
            #include <fog_pars_fragment>
            uniform float uTime;
            uniform vec3 uColorA;
            uniform vec3 uColorB;
            varying vec2 vUv;
            varying vec4 vCol;
            void main() {
              float across = abs(vUv.x * 2.0 - 1.0);
              float core = exp(-across * across * 4.5);
              float dash = 0.55 + 0.45 * sin(vUv.y * 0.42 - uTime * 3.0);
              vec3 col = mix(uColorA, uColorB, 0.35 + 0.35 * dash) * (1.25 + 0.35 * dash);
              gl_FragColor = vec4(col, core * 0.92 * vCol.a);
              #include <fog_fragment>
            }
          `,
        })
      );
      this.animatedShaderMaterials.push(edgeMat);
      this.finalizeOverlayMesh(edgeOut, edgeMat, false, 2);
    }
  }

  /**
   * Shimmering shallow water ribbons in `delta_fan` wet channels + crisp inlaid track
   * markers / hazard kerbs replacing aliased per-vertex stripes across newer elements.
   */
  private buildDeltaWaterAndTrackMarkers(): void {
    const pal = BIOME_PALETTES[this.biome];

    // 1. Delta Fan wet-channel shallow water ribbons
    const deltaWaterOut = this.createOverlayBuilder();
    for (const [start, end] of this.collectFeatureSpans((s) => s.feature === 'delta_fan')) {
      const d0 = this.slices[start].featSpanStart ?? this.slices[start].distance;
      const d1 = this.slices[start].featSpanEnd ?? this.slices[end].distance;
      const len = Math.max(1, d1 - d0);

      for (let ch = 0; ch <= DELTA_BANKS; ch++) {
        this.appendConformingStrip(deltaWaterOut, start, end, 4, (s) => {
          const halfW = s.canyonWidth * 0.5;
          const x = Math.min(len, Math.max(0, s.distance - d0));
          const spanFade = smooth01(Math.min(x, len - x) / 36);
          if (spanFade < 0.02) return null;
          const seg = Math.floor(x / DELTA_SURFACE_SEG_M);
          const firmA = Math.floor(hash2D(seg * 3 + 1, 5) * (DELTA_BANKS + 1));
          const firmB = (firmA + 2 + Math.floor(hash2D(seg * 5 + 2, 9) * 3)) % (DELTA_BANKS + 1);
          if (ch === firmA || ch === firmB) return null;

          const segLocal = x - seg * DELTA_SURFACE_SEG_M;
          const segFade = Math.min(smooth01(segLocal / 14), smooth01((DELTA_SURFACE_SEG_M - segLocal) / 14));
          const dLeft = ch === 0 ? -halfW * 0.92 : deltaBankPos(ch, halfW, x) + 2.2;
          const dRight = ch === DELTA_BANKS ? halfW * 0.92 : deltaBankPos(ch + 1, halfW, x) - 2.2;
          if (dRight - dLeft < 3.0) return null;
          return {
            dLeft,
            dRight,
            lift: 0.14,
            uvMode: 'normalized',
            spanAlpha: spanFade * segFade,
          };
        });
      }
    }

    if (deltaWaterOut.indices.length > 0) {
      const deepHex = this.biome === 'desert' ? 0x0f6e7d : 0x0e7490;
      const shallowHex = this.biome === 'desert' ? 0x5eead4 : 0x67e8f9;
      const deltaMat = this.trackMat(
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          fog: true,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -4,
          uniforms: {
            ...THREE.UniformsLib.fog,
            uTime: { value: 0 },
            uDeepColor: { value: new THREE.Color(deepHex) },
            uShallowColor: { value: new THREE.Color(shallowHex) },
          },
          vertexShader: `
            #include <fog_pars_vertex>
            attribute vec4 color;
            varying vec2 vUv;
            varying vec4 vCol;
            void main() {
              vUv = uv;
              vCol = color;
              vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
              gl_Position = projectionMatrix * mvPosition;
              #include <fog_vertex>
            }
          `,
          fragmentShader: `
            #include <fog_pars_fragment>
            uniform float uTime;
            uniform vec3 uDeepColor;
            uniform vec3 uShallowColor;
            varying vec2 vUv;
            varying vec4 vCol;
            void main() {
              float edge = abs(vUv.x * 2.0 - 1.0);
              float w1 = sin(vUv.y * 0.34 - uTime * 2.6 + sin(vUv.x * 7.5 + vUv.y * 0.09) * 1.4);
              float w2 = cos(vUv.y * 0.68 - uTime * 3.7 - cos(vUv.x * 11.0 - vUv.y * 0.15) * 1.2);
              float w3 = sin((vUv.y * 1.35 + vUv.x * 9.0) - uTime * 4.9);
              float ripple = 0.5 + 0.22 * w1 + 0.18 * w2 + 0.10 * w3;
              float crest = smoothstep(0.55, 0.94, ripple);
              float bankFoam = smoothstep(0.68, 0.96, edge) * (0.52 + 0.42 * (0.5 + 0.5 * w1));
              vec3 col = mix(uDeepColor, uShallowColor, crest * 0.34 + bankFoam * 0.58);
              float alpha = mix(0.52, 0.76, bankFoam + crest * 0.16) * (1.0 - smoothstep(0.84, 1.0, edge)) * vCol.a;
              gl_FragColor = vec4(col, alpha);
              #include <fog_fragment>
            }
          `,
        })
      );
      this.animatedShaderMaterials.push(deltaMat);
      this.finalizeOverlayMesh(deltaWaterOut, deltaMat, false, 1);
    }

    // 2. Crisp hazard kerb strips for cliff_shelf / rim_road open edges
    const hazardKerbOut = this.createOverlayBuilder();
    for (const [start, end] of this.collectFeatureSpans((s) => oneSideOpenSign(s) !== 0)) {
      const sign = oneSideOpenSign(this.slices[start]);
      this.appendConformingStrip(hazardKerbOut, start, end, 2, (s, r, rows) => {
        const halfW = s.canyonWidth * 0.5;
        const edgeC = sign * (halfW - 0.55);
        const spanFade = Math.min(smooth01(r / 1.5), smooth01((rows - 1 - r) / 1.5));
        return {
          dLeft: edgeC - 0.55,
          dRight: edgeC + 0.55,
          lift: 0.11,
          uvMode: 'normalized',
          spanAlpha: spanFade,
        };
      });
    }

    if (hazardKerbOut.indices.length > 0) {
      const warnAccent = new THREE.Color(TRACK_FEATURE_COLORS.cliffRim).getHex();
      const warnDark = new THREE.Color(pal.terra).multiplyScalar(0.55).getHex();
      this.finalizeOverlayMesh(hazardKerbOut, this.createPaintedKerbMaterial(warnAccent, warnDark, 7.0), false, 2);
    }

    // 3. Crisp transverse distance bars & takeoff-lip accent strips (replacing blurry vertex stripes)
    const accentBarMatrices: THREE.Matrix4[] = [];
    const lipBarMatrices: THREE.Matrix4[] = [];

    const pushFloorBar = (
      s: SampledSlice,
      centerD: number,
      width: number,
      length: number,
      out: THREE.Matrix4[]
    ): void => {
      const pt = this.groundPointOnSlice(s, centerD);
      const yaw = Math.atan2(-s.tangent.x, -s.tangent.z);
      const horizLen = Math.hypot(s.tangent.x, s.tangent.z) || 1;
      const pitch = Math.atan2(s.tangent.y, horizLen);
      this.dummyObj.position.set(pt.x, pt.y + 0.12, pt.z);
      this.dummyObj.rotation.order = 'YXZ';
      this.dummyObj.rotation.set(pitch, yaw, -s.bankingRad);
      this.dummyObj.scale.set(width, 0.1, length);
      this.dummyObj.updateMatrix();
      out.push(this.dummyObj.matrix.clone());
    };

    for (let i = 1; i < this.slices.length - 1; i++) {
      const s = this.slices[i];
      const prev = this.slices[i - 1];
      const halfW = s.canyonWidth * 0.5;

      if (s.feature === 'kicker_ramp') {
        const x = s.kickerX ?? 0;
        const prevX = prev.feature === 'kicker_ramp' ? (prev.kickerX ?? -1) : -1;
        if (x >= KICKER_LIP_LENGTH_M && prevX < KICKER_LIP_LENGTH_M) {
          pushFloorBar(s, 0, halfW * 1.38, 1.15, lipBarMatrices);
        }
        const landX = x - KICKER_LIP_LENGTH_M;
        const prevLandX = prevX - KICKER_LIP_LENGTH_M;
        if (landX >= 20 && Math.floor(landX / 20) !== Math.floor(Math.max(0, prevLandX) / 20)) {
          pushFloorBar(s, 0, halfW * 1.34, 0.72, accentBarMatrices);
        }
      } else if (s.feature === 'glide_valley') {
        const d0 = s.featSpanStart ?? s.distance;
        const len = Math.max(1, (s.featSpanEnd ?? s.distance) - d0);
        const x = s.distance - d0;
        const prevX = prev.feature === 'glide_valley' ? prev.distance - d0 : -1;
        if (x >= GLIDE_LIP_LEN_M && prevX < GLIDE_LIP_LEN_M) {
          pushFloorBar(s, 0, halfW * 1.38, 1.15, lipBarMatrices);
        }
        const deckX = x - glideDeckStart(len);
        const prevDeckX = prevX - glideDeckStart(len);
        if (deckX >= 0 && Math.floor(deckX / 20) !== Math.floor(Math.max(-1, prevDeckX) / 20)) {
          pushFloorBar(s, 0, halfW * 1.34, 0.72, accentBarMatrices);
        }
      } else if (s.feature === 'gap_ramp') {
        const d0 = s.featSpanStart ?? s.distance;
        const len = Math.max(1, (s.featSpanEnd ?? s.distance) - d0);
        const curH = gapRampHeight(s.distance - d0, len);
        const nextS = this.slices[i + 1];
        if (curH > 0.2 && nextS.feature !== 'gap_ramp') {
          pushFloorBar(s, 0, halfW * 1.38, 1.15, lipBarMatrices);
        }
      } else if (s.feature === 'cave_mouth_jump') {
        if (s.caveJumpPhase === 'ramp' && this.slices[i + 1].caveJumpPhase === 'gap') {
          pushFloorBar(s, 0, halfW * 1.4, 1.15, lipBarMatrices);
        }
      }
    }

    // Crater Crossing bypass-lane inner border guide lines
    const bypassOut = this.createOverlayBuilder();
    for (const [start, end] of this.collectFeatureSpans((s) => s.feature === 'crater_crossing')) {
      const spanStart = this.slices[start].featSpanStart ?? this.slices[start].distance;
      const spanEnd = this.slices[start].featSpanEnd ?? this.slices[end].distance;
      for (const side of [-1, 1] as const) {
        this.appendConformingStrip(bypassOut, start, end, 2, (s, r, rows) => {
          const halfW = s.canyonWidth * 0.5;
          const radius = Math.max(12, Math.min(22, halfW * 0.62, (spanEnd - spanStart) * 0.5 - 4));
          const lineD = side * (radius + 5.8);
          if (Math.abs(lineD) > halfW - 1.5) return null;
          const spanFade = Math.min(smooth01(r / 2.5), smooth01((rows - 1 - r) / 2.5));
          return {
            dLeft: lineD - 0.32,
            dRight: lineD + 0.32,
            lift: 0.11,
            uvMode: 'normalized',
            spanAlpha: spanFade,
          };
        });
      }
    }

    if (bypassOut.indices.length > 0) {
      this.finalizeOverlayMesh(
        bypassOut,
        this.createPaintedKerbMaterial(pal.accentEmissive, pal.rim, 9.0),
        false,
        2
      );
    }

    if (accentBarMatrices.length > 0) {
      const barGeo = this.trackGeo(new THREE.BoxGeometry(1, 1, 1));
      const barMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: pal.accentEmissive,
          emissive: pal.accentEmissive,
          emissiveIntensity: 0.95,
          roughness: 0.32,
          metalness: 0.35,
        })
      );
      this.createInstancedMesh(barGeo, barMat, accentBarMatrices);
    }

    if (lipBarMatrices.length > 0) {
      const lipGeo = this.trackGeo(new THREE.BoxGeometry(1, 1, 1));
      const lipMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: TRACK_FEATURE_COLORS.cliffRim,
          emissive: TRACK_FEATURE_COLORS.cliffRim,
          emissiveIntensity: 1.05,
          roughness: 0.32,
          metalness: 0.3,
        })
      );
      this.createInstancedMesh(lipGeo, lipMat, lipBarMatrices);
    }
  }

  private createSculptedArchGeometry(radius: number, tube: number): THREE.BufferGeometry {
    const geo = this.trackGeo(new THREE.TorusGeometry(radius, tube, 7, 16, Math.PI));
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    for (let v = 0; v < pos.count; v++) {
      const vx = pos.getX(v);
      const vy = pos.getY(v);
      const vz = pos.getZ(v);
      const n = 0.96 + hash2D(vx * 0.45, vy * 0.45 + vz * 0.7) * 0.28;
      pos.setXYZ(v, vx * n, vy * (0.94 + (n - 0.96) * 0.4), vz * n);
    }
    geo.computeVertexNormals();
    return geo;
  }

  private createRockVariants(): THREE.BufferGeometry[] {
    return [0, 1, 2].map((variant) => {
      const geo = this.trackGeo(new THREE.DodecahedronGeometry(1, 1));
      const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
      for (let v = 0; v < posAttr.count; v++) {
        const vx = posAttr.getX(v);
        const vy = posAttr.getY(v);
        const vz = posAttr.getZ(v);
        const n = 0.72 + hash2D(vx * 3.1 + variant * 17, vz * 3.1 + vy * 2.3) * 0.52;
        posAttr.setXYZ(v, vx * n, vy * (vy > 0 ? n * 1.15 : 0.85), vz * n);
      }
      geo.computeVertexNormals();
      return geo;
    });
  }

  private createRockBatchCollector(): {
    rockGeos: THREE.BufferGeometry[];
    batches: [THREE.Matrix4[], THREE.Matrix4[], THREE.Matrix4[]];
    colors: [THREE.Color[], THREE.Color[], THREE.Color[]];
  } {
    return {
      rockGeos: this.createRockVariants(),
      batches: [[], [], []],
      colors: [[], [], []],
    };
  }

  private sharedRockCollector: ReturnType<TrackBuilder['createRockBatchCollector']> | null = null;

  private getRockCollector(): ReturnType<TrackBuilder['createRockBatchCollector']> {
    if (!this.sharedRockCollector) {
      this.sharedRockCollector = this.createRockBatchCollector();
    }
    return this.sharedRockCollector;
  }

  private flushRockCollector(): void {
    if (!this.sharedRockCollector) return;
    const rockMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        flatShading: true,
        roughness: 0.93,
      })
    );
    const { rockGeos, batches, colors } = this.sharedRockCollector;
    for (let v = 0; v < 3; v++) {
      if (batches[v].length > 0) {
        this.createInstancedMesh(rockGeos[v], rockMat, batches[v], colors[v], true, true);
      }
    }
    this.sharedRockCollector = null;
  }

  private pushRockInstance(
    variant: number,
    pos: THREE.Vector3,
    rot: THREE.Euler,
    scale: THREE.Vector3,
    colorHex: number,
    shadeJitter = 0
  ): void {
    const collector = this.getRockCollector();
    this.dummyObj.position.copy(pos);
    this.dummyObj.rotation.copy(rot);
    this.dummyObj.scale.copy(scale);
    this.dummyObj.updateMatrix();
    collector.batches[variant].push(this.dummyObj.matrix.clone());

    const col = new THREE.Color(colorHex);
    if (shadeJitter !== 0) {
      col.offsetHSL(0, 0, shadeJitter);
    }
    collector.colors[variant].push(col);
  }

  /** Index of the first slice at or after track distance `dist` (searching from `from`). */
  private sliceIndexAtDistance(dist: number, from: number): number {
    let k = Math.max(0, from);
    while (k < this.slices.length - 1 && this.slices[k + 1].distance <= dist) k++;
    return k;
  }

  /** World position on a slice at lateral offset `d`, with y snapped to the built terrain. */
  private groundPointOnSlice(s: SampledSlice, d: number): THREE.Vector3 {
    const wx = s.center.x + s.right.x * d;
    const wz = s.center.z + s.right.z * d;
    const wy = this.sampleGround(wx, s.center.y + 20, wz).groundY;
    return new THREE.Vector3(wx, wy, wz);
  }

  private pushBoulder(p: THREE.Vector3, radius: number, height: number, seed: number, colorHex: number): void {
    this.pushRockInstance(
      Math.floor(hash2D(seed, 3) * 3) % 3,
      new THREE.Vector3(p.x, p.y + height * 0.36 - 0.8, p.z),
      new THREE.Euler((hash2D(seed, 5) - 0.5) * 0.3, hash2D(seed, 7) * Math.PI * 2, (hash2D(seed, 11) - 0.5) * 0.3),
      new THREE.Vector3(
        radius * (1.0 + hash2D(seed, 13) * 0.25),
        height * 0.65,
        radius * (1.0 + hash2D(seed, 17) * 0.25)
      ),
      colorHex,
      (hash2D(seed, 19) - 0.5) * 0.1
    );
  }

  /**
   * Staggered boulder rows for forced slaloms. Each row is a wall of touching boulders broken by
   * ~15m gates; neighbouring rows put their gates half a period apart (plus jitter and a varying
   * period), so there is no straight line through the field — the pod has to weave.
   */
  private buildSlalomField(
    start: number,
    end: number,
    opts: {
      seed: number;
      rowSpacing: number;
      periodMin: number;
      periodMax: number;
      gap: number;
      boulderR: number;
      edgeMargin: number;
      firstRow: number;
      lastRowFromEnd: number;
      accept: (a: number, d: number, len: number) => boolean;
      bigBoulderChance: number;
    }
  ): void {
    const pal = BIOME_PALETTES[this.biome];
    const d0 = this.slices[start].distance;
    const len = Math.max(1, this.slices[end].distance - d0);
    let k = start;
    let row = 0;
    for (let x = opts.firstRow; x <= len - opts.lastRowFromEnd; x += opts.rowSpacing, row++) {
      k = this.sliceIndexAtDistance(d0 + x, k);
      const s = this.slices[k];
      const halfW = s.canyonWidth * 0.5 - opts.edgeMargin;
      const a = x - len * 0.5;
      const period = lerp(opts.periodMin, opts.periodMax, hash2D(row, opts.seed));
      const offset = (row % 2) * period * 0.5 + (hash2D(row * 7 + 3, opts.seed) - 0.5) * period * 0.3;
      const jMin = Math.floor((-halfW - offset) / period) - 1;
      const jMax = Math.ceil((halfW - offset) / period) + 1;
      for (let j = jMin; j < jMax; j++) {
        const segA = offset + j * period + opts.gap * 0.5;
        const segB = offset + (j + 1) * period - opts.gap * 0.5;
        const segLen = segB - segA;
        const n = Math.max(1, Math.round(segLen / (opts.boulderR * 2)));
        const spacing = segLen / n;
        const seedBase = row * 131 + j * 17 + opts.seed * 1000;
        const big = hash2D(seedBase, 23) < opts.bigBoulderChance;
        if (big) {
          // One house-sized boulder fills the whole segment
          const d = (segA + segB) * 0.5;
          if (Math.abs(d) > halfW || !opts.accept(a, d, len)) continue;
          const radius = segLen * 0.5 + 0.8;
          const height = 13 + hash2D(seedBase, 29) * 6;
          const pt = this.groundPointOnSlice(s, d);
          this.pushBoulder(pt, radius * 0.95, height, seedBase, pal.terra);
          this.registerObstacle({ x: pt.x, y: pt.y, z: pt.z, radius, height });
          continue;
        }
        for (let m = 0; m < n; m++) {
          const d = segA + spacing * (m + 0.5);
          if (Math.abs(d) > halfW || !opts.accept(a, d, len)) continue;
          // Overlapping collision circles so a pod can never squeeze between two boulders
          const radius = spacing * 0.5 + 0.9;
          const height = 7.5 + hash2D(seedBase + m, 31) * 5;
          const pt = this.groundPointOnSlice(s, d);
          this.pushBoulder(pt, radius * 0.92, height, seedBase + m * 3, pal.terra);
          this.registerObstacle({ x: pt.x, y: pt.y, z: pt.z, radius, height });
        }
      }
    }
  }

  private buildWideOpenProps(): void {
    const pal = BIOME_PALETTES[this.biome];
    let i = 0;
    while (i < this.slices.length) {
      const feat = this.slices[i].feature;
      if (!isWideOpenFeature(feat)) {
        i++;
        continue;
      }
      const start = i;
      while (i < this.slices.length && this.slices[i].feature === feat) i++;
      const end = i - 1;
      const d0 = this.slices[start].distance;
      const len = Math.max(1, this.slices[end].distance - d0);

      if (feat === 'bowl_arena') {
        const { rx, rz } = bowlArenaSemiAxes(len);
        this.buildSlalomField(start, end, {
          seed: 7,
          rowSpacing: 34,
          periodMin: 44,
          periodMax: 52,
          gap: 15,
          boulderR: 5.5,
          edgeMargin: 4,
          firstRow: len * 0.5 - rx * 0.86,
          lastRowFromEnd: len * 0.5 - rx * 0.86,
          accept: (a, d) => Math.hypot(a / rx, d / rz) < 0.88,
          bigBoulderChance: 0.14,
        });
      } else if (feat === 'island_split') {
        // Rock skirt along both cliff sides of the mesa (solid to pods in the side lanes,
        // but low enough that pods up on the mesa top pass over it)
        const la = len * 0.4;
        let k = start;
        for (let a = -la; a <= la; a += 4.5) {
          k = this.sliceIndexAtDistance(d0 + len * 0.5 + a, k);
          const s = this.slices[k];
          const halfW = s.canyonWidth * 0.5;
          const iw = islandHalfWidth(a, len, halfW);
          const top = islandHeightAt(a, 0, len, halfW);
          if (iw < 6 || top < 2.0) continue;
          for (const side of [-1, 1]) {
            const laneP = this.groundPointOnSlice(s, side * (iw + 4));
            const d = side * (iw - 1.2);
            const wx = s.center.x + s.right.x * d;
            const wz = s.center.z + s.right.z * d;
            // Tall enough to stop a pod in the lane, low enough that a pod on the mesa top passes over
            const height = top + 0.3;
            const seed = Math.round(a * 3) * 7 + (side > 0 ? 1 : 0);
            this.pushBoulder(new THREE.Vector3(wx, laneP.y, wz), 3.6, height, seed, pal.terra);
            this.registerObstacle({ x: wx, y: laneP.y, z: wz, radius: 3.0, height });
          }
        }

        // Staggered rock spires on top of the mesa plateau so taking the high route demands crisp slalom dodging
        const topRocks: Array<[number, number, number]> = [
          [-0.22, -0.34, 4.4],
          [0.02, 0.32, 4.6],
          [0.28, -0.28, 4.3],
          [0.54, 0.18, 4.0],
        ];
        for (let idx = 0; idx < topRocks.length; idx++) {
          const [aFrac, dFrac, rad] = topRocks[idx];
          const a = aFrac * la;
          const tk = this.sliceIndexAtDistance(d0 + len * 0.5 + a, start);
          const s = this.slices[tk];
          const halfW = s.canyonWidth * 0.5;
          const iw = islandHalfWidth(a, len, halfW);
          const topH = islandTopHeight(a, len);
          if (iw < 11 || topH < ISLAND_HEIGHT_M * 0.65) continue;
          const d = THREE.MathUtils.clamp(dFrac * (iw - 4.5), -(iw - 6.0), iw - 6.0);
          const pt = this.groundPointOnSlice(s, d);
          const height = 8.5 + hash2D(idx * 17, tk) * 3.5;
          this.pushBoulder(pt, rad, height, 401 + idx * 31, pal.terra);
          this.registerObstacle({ x: pt.x, y: pt.y, z: pt.z, radius: rad * 0.92, height });
        }
      } else if (feat === 'funnel_narrows') {
        // Stone gate where the funnel closes, plus boulders that punish a late, central approach
        const gateK = this.sliceIndexAtDistance(d0 + len * FUNNEL_SQUEEZE_END, start);
        const g = this.slices[gateK];
        const gHalf = g.canyonWidth * 0.5;
        const yaw = Math.atan2(-g.tangent.x, -g.tangent.z);
        for (const side of [-1, 1]) {
          const pt = this.groundPointOnSlice(g, side * (gHalf + 2.5));
          this.pushRockInstance(
            side > 0 ? 1 : 2,
            new THREE.Vector3(pt.x, pt.y + 12, pt.z),
            new THREE.Euler(0, yaw + side * 0.4, 0),
            new THREE.Vector3(5.5, 20, 5.5),
            pal.terra,
            -0.05
          );
          this.registerObstacle({ x: pt.x, y: pt.y, z: pt.z, radius: 4.2, height: 32 });
        }
        const lintel = this.groundPointOnSlice(g, 0);
        this.pushRockInstance(
          0,
          new THREE.Vector3(lintel.x, g.center.y + 28, lintel.z),
          new THREE.Euler(0, yaw + Math.PI * 0.5, 0.06),
          new THREE.Vector3(4.5, 3.2, gHalf + 9),
          pal.terra,
          -0.08
        );
        const blockers: Array<[number, number, number]> = [
          [0.6, 0, 6.5],
          [0.7, -15, 5.5],
          [0.7, 15, 5.5],
        ];
        for (const [fp, dd, r] of blockers) {
          const k = this.sliceIndexAtDistance(d0 + len * fp, start);
          const pt = this.groundPointOnSlice(this.slices[k], dd);
          const height = 11;
          this.pushBoulder(pt, r, height, Math.round(fp * 100 + dd), pal.terra);
          this.registerObstacle({ x: pt.x, y: pt.y, z: pt.z, radius: r, height });
        }
      }
    }
  }

  /**
   * Barrier Hurdle: extended multi-archetype gauntlet pairing jumpable fortified walls (with
   * terrain-formed launch ramps) and tight skill bypass slits across 5 distinct patterns:
   * left bypass, twin-wing center slit, right bypass, tall center-island wall (dual outer slits),
   * and staggered chicane-guarded bypass.
   */
  private buildBarrierHurdles(): void {
    const pal = BIOME_PALETTES[this.biome];
    const wallBodyMatrices: THREE.Matrix4[] = [];
    const wallSteelMatrices: THREE.Matrix4[] = [];
    const wallCapMatrices: THREE.Matrix4[] = [];

    const placeWallSegment = (
      hSlice: SampledSlice,
      dStart: number,
      dEnd: number,
      wallH: number,
      pilasterSides: Array<'start' | 'end'>
    ): void => {
      const barrierLen = dEnd - dStart;
      if (barrierLen < 3.0) return;
      const barrierMid = (dStart + dEnd) * 0.5;
      const yaw = Math.atan2(-hSlice.tangent.x, -hSlice.tangent.z);

      const blockCount = Math.max(2, Math.round(barrierLen / 6.0));
      const blockW = barrierLen / blockCount;
      for (let b = 0; b < blockCount; b++) {
        const bd = dStart + (b + 0.5) * blockW;
        const bPt = this.groundPointOnSlice(hSlice, bd);
        this.dummyObj.position.set(bPt.x, bPt.y + wallH * 0.44, bPt.z);
        this.dummyObj.rotation.order = 'YXZ';
        this.dummyObj.rotation.set(0, yaw, 0);
        this.dummyObj.scale.set(blockW - 0.14, wallH * 0.88, 2.95);
        this.dummyObj.updateMatrix();
        wallBodyMatrices.push(this.dummyObj.matrix.clone());
      }

      const midPt = this.groundPointOnSlice(hSlice, barrierMid);
      this.dummyObj.position.set(midPt.x, midPt.y + wallH - 0.42, midPt.z);
      this.dummyObj.rotation.order = 'YXZ';
      this.dummyObj.rotation.set(0, yaw, 0);
      this.dummyObj.scale.set(barrierLen + 0.35, 0.5, 3.25);
      this.dummyObj.updateMatrix();
      wallSteelMatrices.push(this.dummyObj.matrix.clone());

      for (const pSide of pilasterSides) {
        const openEndD = pSide === 'start' ? dStart : dEnd;
        const pilPt = this.groundPointOnSlice(hSlice, openEndD);
        this.dummyObj.position.set(pilPt.x, pilPt.y + wallH * 0.52, pilPt.z);
        this.dummyObj.rotation.set(0, yaw, 0);
        this.dummyObj.scale.set(1.15, wallH * 1.04, 3.55);
        this.dummyObj.updateMatrix();
        wallSteelMatrices.push(this.dummyObj.matrix.clone());
      }

      this.dummyObj.position.set(midPt.x, midPt.y + wallH - 0.14, midPt.z);
      this.dummyObj.rotation.set(0, yaw, 0);
      this.dummyObj.scale.set(barrierLen - 0.4, 0.24, 3.36);
      this.dummyObj.updateMatrix();
      wallCapMatrices.push(this.dummyObj.matrix.clone());

      const step = 2.8;
      const count = Math.max(2, Math.ceil(barrierLen / step));
      for (let m = 0; m < count; m++) {
        const dd = dStart + ((m + 0.5) / count) * barrierLen;
        const pt = this.groundPointOnSlice(hSlice, dd);
        this.registerObstacle({
          x: pt.x,
          y: pt.y,
          z: pt.z,
          radius: 2.0,
          height: wallH,
        });
      }
    };

    let i = 0;
    while (i < this.slices.length) {
      if (this.slices[i].feature !== 'barrier_hurdle') {
        i++;
        continue;
      }
      const start = i;
      while (i < this.slices.length && this.slices[i].feature === 'barrier_hurdle') i++;
      const end = i - 1;
      const d0 = this.slices[start].distance;
      const len = this.slices[end].distance - d0;
      if (len < 110) continue;

      const hurdleOffsets: number[] = [];
      if (len < 220) {
        hurdleOffsets.push(len * 0.62);
      } else {
        for (let x = 95; x <= len - 55; x += 138) {
          hurdleOffsets.push(x);
        }
      }

      for (let hIdx = 0; hIdx < hurdleOffsets.length; hIdx++) {
        const hd = d0 + hurdleOffsets[hIdx];
        const hSliceIdx = this.sliceIndexAtDistance(hd, start);
        const hSlice = this.slices[hSliceIdx];
        const halfW = hSlice.canyonWidth * 0.5;
        const rampSliceIdx = this.sliceIndexAtDistance(Math.max(d0 + 20, hd - 32), start);
        const rampSlice = this.slices[rampSliceIdx];
        const archetype = hIdx % 5;

        if (archetype === 0 || archetype === 2) {
          // Single-bypass hurdle (alternating left/right tight slit + wide terrain jump ramp)
          const bypassSide = archetype === 0 ? -1 : 1;
          const bypassWidth = Math.min(9.5, Math.max(8.0, hSlice.canyonWidth * 0.26));
          const dStart = bypassSide < 0 ? -halfW + bypassWidth : -halfW;
          const dEnd = bypassSide < 0 ? halfW : halfW - bypassWidth;
          placeWallSegment(hSlice, dStart, dEnd, BARRIER_HURDLE_HEIGHT_M, [bypassSide < 0 ? 'start' : 'end']);
          const barrierMid = (dStart + dEnd) * 0.5;
          const rampW = Math.min(14, (dEnd - dStart) * 0.58);
          this.addLaunchRamp(rampSlice, barrierMid, rampW, 24, 3.6);
        } else if (archetype === 1) {
          // Twin-wing barrier with a tight 8.2m center needle-slit and dual outer launch ramps
          const slitHalf = 4.1;
          placeWallSegment(hSlice, -halfW, -slitHalf, BARRIER_HURDLE_HEIGHT_M, ['end']);
          placeWallSegment(hSlice, slitHalf, halfW, BARRIER_HURDLE_HEIGHT_M, ['start']);
          const leftMid = (-halfW - slitHalf) * 0.5;
          const rightMid = (slitHalf + halfW) * 0.5;
          const wingRampW = Math.min(9.5, (halfW - slitHalf) * 0.65);
          this.addLaunchRamp(rampSlice, leftMid, wingRampW, 24, 3.6);
          this.addLaunchRamp(rampSlice, rightMid, wingRampW, 24, 3.6);
        } else if (archetype === 3) {
          // Tall central island barrier (5.6m) with high center ramp flanked by two narrow outer wall bypasses
          const outerGap = Math.min(8.6, Math.max(7.6, hSlice.canyonWidth * 0.23));
          const dStart = -halfW + outerGap;
          const dEnd = halfW - outerGap;
          placeWallSegment(hSlice, dStart, dEnd, BARRIER_HURDLE_HEIGHT_M + 1.0, ['start', 'end']);
          const rampW = Math.min(13, (dEnd - dStart) * 0.62);
          this.addLaunchRamp(rampSlice, 0, rampW, 26, 4.3);
        } else {
          // Staggered chicane hurdle: wide barrier + jump ramp, while the low bypass is guarded by a
          // staggered rock outcrop 24m behind it forcing a quick weave if you skip the jump
          const bypassSide = hIdx % 2 === 0 ? 1 : -1;
          const bypassWidth = Math.min(9.8, Math.max(8.4, hSlice.canyonWidth * 0.27));
          const dStart = bypassSide < 0 ? -halfW + bypassWidth : -halfW;
          const dEnd = bypassSide < 0 ? halfW : halfW - bypassWidth;
          placeWallSegment(hSlice, dStart, dEnd, BARRIER_HURDLE_HEIGHT_M + 0.4, [bypassSide < 0 ? 'start' : 'end']);
          const barrierMid = (dStart + dEnd) * 0.5;
          this.addLaunchRamp(rampSlice, barrierMid, Math.min(13.5, (dEnd - dStart) * 0.58), 24, 3.8);

          const guardIdx = this.sliceIndexAtDistance(Math.min(d0 + len - 18, hd + 24), hSliceIdx);
          const guardSlice = this.slices[guardIdx];
          const guardD = bypassSide * (halfW - bypassWidth * 0.42);
          const guardPt = this.groundPointOnSlice(guardSlice, guardD);
          this.pushBoulder(guardPt, 3.2, 8.5, 913 + hIdx * 19, pal.terra);
          this.registerObstacle({ x: guardPt.x, y: guardPt.y, z: guardPt.z, radius: 2.9, height: 8.5 });
        }
      }
    }

    if (wallBodyMatrices.length > 0) {
      const boxGeo = this.trackGeo(new THREE.BoxGeometry(1, 1, 1));
      const stoneTex = getStoneGateTextures();
      const bodyColor = new THREE.Color(pal.sandstone).lerp(new THREE.Color(pal.terra), 0.45);
      const bodyMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: bodyColor,
          map: stoneTex.map,
          roughnessMap: stoneTex.roughnessMap,
          bumpMap: stoneTex.bumpMap,
          bumpScale: 0.4,
          roughness: 0.9,
          metalness: 0.08,
        })
      );
      this.createInstancedMesh(boxGeo, bodyMat, wallBodyMatrices, undefined, true, true);

      const steelMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x334155,
          roughness: 0.44,
          metalness: 0.65,
        })
      );
      this.createInstancedMesh(boxGeo, steelMat, wallSteelMatrices, undefined, true, true);

      const capMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: TRACK_FEATURE_COLORS.cliffRim,
          emissive: TRACK_FEATURE_COLORS.cliffRim,
          emissiveIntensity: 1.35,
          roughness: 0.25,
        })
      );
      this.createInstancedMesh(boxGeo, capMat, wallCapMatrices);
    }
  }

  private buildDebrisFields(): void {
    const pal = BIOME_PALETTES[this.biome];
    const wreckMatrices: THREE.Matrix4[] = [];
    const emberMatrices: THREE.Matrix4[] = [];

    // Version 1: original scattered wreckage & boulders (`debris_field`)
    for (let i = 6; i < this.slices.length - 6; i += 7) {
      const s = this.slices[i];
      if (s.feature !== 'debris_field') continue;
      const halfUsable = s.canyonWidth * 0.42;

      for (let k = 0; k < 2; k++) {
        const slot = ((i / 7 + k) % 3) - 1;
        const jitter = (hash2D(i * 3 + k, 19) - 0.5) * 5.0;
        const d = THREE.MathUtils.clamp(slot * halfUsable * 0.72 + jitter, -halfUsable, halfUsable);
        const wx = s.center.x + s.right.x * d;
        const wz = s.center.z + s.right.z * d;
        const wy = this.sampleGround(wx, s.center.y + 3, wz).groundY;
        const radius = 2.0 + hash2D(i, k * 7 + 3) * 0.9;
        const height = 2.6 + hash2D(i * 2, k * 11 + 5) * 1.6;

        const isWreck = (i + k) % 2 === 0;
        if (isWreck) {
          this.dummyObj.position.set(wx, wy + height * 0.35, wz);
          this.dummyObj.rotation.set(0.45, hash2D(i, k) * Math.PI * 2, 1.15);
          this.dummyObj.scale.set(radius * 0.65, height * 1.4, radius * 0.65);
          this.dummyObj.updateMatrix();
          wreckMatrices.push(this.dummyObj.matrix.clone());
        } else {
          this.pushRockInstance(
            (i + k) % 3,
            new THREE.Vector3(wx, wy + height * 0.35 - 0.4, wz),
            new THREE.Euler(0, hash2D(i, k * 5) * Math.PI * 2, 0),
            new THREE.Vector3(radius, height * 0.65, radius),
            pal.terra,
            (hash2D(i, k) - 0.5) * 0.08
          );
        }

        this.registerObstacle({ x: wx, y: wy, z: wz, radius: radius * 0.85, height });
      }
    }

    // Version 2: dense wreckage slalom (`debris_field_slalom`) with 6 staggered wreckage barriers
    // forcing 5 mandatory lateral path changes across the canyon (no straight-line bypass).
    const slalomLaneFracs = [-0.62, 0.58, -0.15, 0.62, -0.58, 0.22];
    for (const [start, end] of this.collectFeatureSpans((s) => s.feature === 'debris_field_slalom')) {
      const d0 = this.slices[start].distance;
      const len = Math.max(1, this.slices[end].distance - d0);
      if (len < 120) continue;

      const gateCount = Math.max(6, Math.round(len / 76));
      const margin = Math.min(48, len * 0.1);
      const usableLen = Math.max(1, len - margin * 2);

      for (let g = 0; g < gateCount; g++) {
        const gd = d0 + margin + (gateCount > 1 ? (g / (gateCount - 1)) * usableLen : usableLen * 0.5);
        const sIdx = this.sliceIndexAtDistance(gd, start);
        const s = this.slices[sIdx];
        const halfW = s.canyonWidth * 0.5;
        const laneHalfW = Math.min(5.5, Math.max(4.6, s.canyonWidth * 0.155)); // ~10.5m clean passage
        const laneFrac = slalomLaneFracs[g % slalomLaneFracs.length];
        const maxCenter = Math.max(0, halfW - laneHalfW - 1.2);
        const laneCenter = THREE.MathUtils.clamp(laneFrac * maxCenter, -maxCenter, maxCenter);
        const openLeft = laneCenter - laneHalfW;
        const openRight = laneCenter + laneHalfW;

        const blockedIntervals: Array<[number, number]> = [];
        if (openLeft > -halfW + 1.8) blockedIntervals.push([-halfW + 0.8, openLeft]);
        if (openRight < halfW - 1.8) blockedIntervals.push([openRight, halfW - 0.8]);

        for (const [segA, segB] of blockedIntervals) {
          const segW = segB - segA;
          const count = Math.max(1, Math.ceil(segW / 3.8));
          const spacing = segW / count;
          for (let m = 0; m < count; m++) {
            const jitterAlong = (hash2D(g * 19 + m, 23) - 0.5) * 4.5;
            const dd = segA + spacing * (m + 0.5);
            const wx = s.center.x + s.right.x * dd + s.tangent.x * jitterAlong;
            const wz = s.center.z + s.right.z * dd + s.tangent.z * jitterAlong;
            const wy = this.sampleGround(wx, s.center.y + 4, wz).groundY;
            const radius = Math.max(2.2, spacing * 0.54 + 0.45);
            const height = 3.8 + hash2D(g * 7 + m, 41) * 3.2;
            const isWreck = (g + m) % 2 === 0;

            if (isWreck) {
              this.dummyObj.position.set(wx, wy + height * 0.38, wz);
              this.dummyObj.rotation.set(
                0.35 + hash2D(g, m) * 0.4,
                hash2D(g * 3, m * 5) * Math.PI * 2,
                0.95 + hash2D(m, g) * 0.4
              );
              this.dummyObj.scale.set(radius * 0.82, height * 1.35, radius * 0.82);
              this.dummyObj.updateMatrix();
              wreckMatrices.push(this.dummyObj.matrix.clone());

              // Glowing scorched turbine core ember on wreckage framing the open weave edge
              if (m === 0 || m === count - 1) {
                this.dummyObj.position.set(wx, wy + height * 0.52, wz);
                this.dummyObj.rotation.set(0, hash2D(g, m * 7) * Math.PI, 0);
                this.dummyObj.scale.set(0.85, 0.85, 0.85);
                this.dummyObj.updateMatrix();
                emberMatrices.push(this.dummyObj.matrix.clone());
              }
            } else {
              this.pushRockInstance(
                (g + m) % 3,
                new THREE.Vector3(wx, wy + height * 0.38 - 0.4, wz),
                new THREE.Euler(0.1, hash2D(g * 5, m * 11) * Math.PI * 2, 0.1),
                new THREE.Vector3(radius * 1.05, height * 0.72, radius * 1.05),
                pal.terra,
                (hash2D(g, m) - 0.5) * 0.1
              );
            }

            this.registerObstacle({ x: wx, y: wy, z: wz, radius: radius * 0.92, height });
          }
        }
      }
    }

    if (wreckMatrices.length > 0) {
      const wreckGeo = this.trackGeo(new THREE.CylinderGeometry(0.85, 1.05, 1, 7));
      const wreckMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x334155,
          metalness: 0.65,
          roughness: 0.5,
          flatShading: true,
        })
      );
      this.createInstancedMesh(wreckGeo, wreckMat, wreckMatrices, undefined, true, true);
    }

    if (emberMatrices.length > 0) {
      const emberGeo = this.trackGeo(new THREE.OctahedronGeometry(0.9, 0));
      const emberMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xf97316,
          emissive: 0xff5a1f,
          emissiveIntensity: 2.0,
          roughness: 0.3,
        })
      );
      this.createInstancedMesh(emberGeo, emberMat, emberMatrices);
    }

    // Flush all collected rocks from PillarSlalom + HalfRockBarriers + DebrisFields in 3 InstancedMeshes
    this.flushRockCollector();
  }

  private buildHalfRockBarriers(): void {
    const pal = BIOME_PALETTES[this.biome];

    let i = 0;
    while (i < this.slices.length) {
      const feat = this.slices[i].feature;
      if (feat === 'half_rock_left' || feat === 'half_rock_right') {
        const start = i;
        while (i < this.slices.length && this.slices[i].feature === feat) i++;
        const end = i - 1;
        const mid = Math.floor((start + end) * 0.5);
        const s = this.slices[mid];
        const side = feat === 'half_rock_left' ? -1 : 1;
        const halfW = s.canyonWidth * 0.5;
        const radius = halfW * 0.34;
        const height = 18;

        for (const frac of [0.32, 0.72]) {
          const d = side * halfW * frac;
          const wx = s.center.x + s.right.x * d;
          const wz = s.center.z + s.right.z * d;
          const wy = this.sampleGround(wx, s.center.y, wz).groundY;

          this.pushRockInstance(
            (mid + (frac > 0.5 ? 1 : 0)) % 3,
            new THREE.Vector3(wx, wy + height * 0.36 - 0.6, wz),
            new THREE.Euler(0.08, hash2D(mid, frac * 10) * Math.PI * 2, -0.08 * side),
            new THREE.Vector3(radius * 1.05, height * 0.65, radius * 1.05),
            pal.terra,
            (hash2D(mid, frac * 3) - 0.5) * 0.06
          );

          this.registerObstacle({ x: wx, y: wy, z: wz, radius, height });
        }
      } else {
        i++;
      }
    }
  }

  private buildPillarSlalomProps(): void {
    const pal = BIOME_PALETTES[this.biome];

    let i = 0;
    while (i < this.slices.length) {
      if (this.slices[i].feature === 'pillar_slalom' && this.slices[i].canyonWidth >= 120) {
        const start = i;
        while (
          i < this.slices.length &&
          this.slices[i].feature === 'pillar_slalom' &&
          this.slices[i].canyonWidth >= 120
        ) {
          i++;
        }
        const end = i - 1;
        const span = end - start;
        if (span < 12) continue;

        const rampSpecs = [
          { idx: start + Math.floor(span * 0.22), latOffset: -24 },
          { idx: start + Math.floor(span * 0.58), latOffset: 26 },
        ];
        for (const spec of rampSpecs) {
          this.addLaunchRamp(this.slices[spec.idx], spec.latOffset, 22, 46, 18.0);
        }

        for (let r = start + 3; r <= end - 3; r += 8) {
          const s = this.slices[r];
          const halfUsable = Math.min(82, s.canyonWidth * 0.5 - 12);
          const cols = 4;
          for (let c = 0; c < cols; c++) {
            const baseFrac = (c / (cols - 1)) * 2 - 1;
            const jitter = (hash2D(r * 7 + c, 13) - 0.5) * 28;
            const d = THREE.MathUtils.clamp(baseFrac * halfUsable + jitter, -halfUsable, halfUsable);

            const nearRamp = rampSpecs.some(
              (rs) => Math.abs(d - rs.latOffset) < 17 && r >= rs.idx - 8 && r <= rs.idx + 16
            );
            if (nearRamp) continue;

            const radius = 4.2 + hash2D(r, c * 11) * 3.0;
            const height = 9.0 + hash2D(r * 3, c * 17) * 7.0;
            const wx = s.center.x + s.right.x * d;
            const wz = s.center.z + s.right.z * d;
            const wy = this.sampleGround(wx, s.center.y, wz).groundY;

            this.pushRockInstance(
              (r + c) % 3,
              new THREE.Vector3(wx, wy + height * 0.38 - 0.6, wz),
              new THREE.Euler(
                (hash2D(r, c * 5) - 0.5) * 0.25,
                hash2D(r, c * 23) * Math.PI * 2,
                (hash2D(c, r * 7) - 0.5) * 0.25
              ),
              new THREE.Vector3(
                radius * (0.9 + hash2D(r, c + 1) * 0.3),
                height * 0.65,
                radius * (0.9 + hash2D(c, r + 2) * 0.3)
              ),
              pal.terra,
              (hash2D(r, c) - 0.5) * 0.08
            );

            this.registerObstacle({ x: wx, y: wy, z: wz, radius, height });
          }
        }
      } else {
        i++;
      }
    }
  }

  /**
   * Sculpted biome-native terrain launch ramp formed organically from the surrounding ground:
   * smooth drivable incline matched to biome ground textures & palette, flanked by stratified
   * natural rock/earth embankments and a rugged back escarpment embedded into the floor.
   */
  private addLaunchRamp(
    s: SampledSlice,
    lateralOffset: number,
    width: number,
    length: number,
    height: number
  ): void {
    const pal = BIOME_PALETTES[this.biome];
    const cx = s.center.x + s.right.x * lateralOffset;
    const cz = s.center.z + s.right.z * lateralOffset;

    const hw = width * 0.5;
    const hl = length * 0.5;
    const fwd = new THREE.Vector3(s.tangent.x, 0, s.tangent.z).normalize();
    const rgt = s.right;

    const maxSideFlare = Math.min(6.5, height * 0.42 + 2.2);
    const backDropRun = Math.min(5.2, height * 0.34 + 1.8);

    const lenSteps = 10;
    const backSteps = 3;
    const totalRows = lenSteps + backSteps + 1; // 0..lenSteps = ramp incline, lenSteps+1.. = back cliff drop
    const skirtCols = 3;
    const deckCols = 6;
    const totalCols = skirtCols * 2 + deckCols + 1;

    const positions = new Float32Array(totalRows * totalCols * 3);
    const colors = new Float32Array(totalRows * totalCols * 3);
    const uvs = new Float32Array(totalRows * totalCols * 2);

    const colGroove = new THREE.Color(pal.groove);
    const colDirtEdge = new THREE.Color(pal.dirtEdge);
    const colSandstone = new THREE.Color(pal.sandstone);
    const colTerra = new THREE.Color(pal.terra);
    const colWallStrata = new THREE.Color(pal.wallStrataTint);
    const colRim = new THREE.Color(pal.rim);
    const tmpCol = new THREE.Color();

    for (let r = 0; r < totalRows; r++) {
      const isBack = r > lenSteps;
      const v = isBack ? 1.0 : r / lenSteps;
      const backT = isBack ? (r - lenSteps) / backSteps : 0;
      const along = isBack ? hl + backT * backDropRun : -hl + v * length;
      const sideFlare = maxSideFlare * (0.3 + 0.7 * v);

      // Vertical profile: linear incline up to launch lip, then steep stratified escarpment down into ground
      const deckH = isBack ? lerp(height, -0.75, Math.pow(backT, 0.72)) : v * height;

      for (let c = 0; c < totalCols; c++) {
        let lat: number;
        let skirtT = 0; // 0 on drivable deck, 0..1 on side embankment
        if (c < skirtCols) {
          skirtT = 1 - c / skirtCols;
          lat = -hw - skirtT * sideFlare;
        } else if (c > skirtCols + deckCols) {
          skirtT = (c - (skirtCols + deckCols)) / skirtCols;
          lat = hw + skirtT * sideFlare;
        } else {
          const deckU = (c - skirtCols) / deckCols; // 0..1 across drivable width
          lat = -hw + deckU * width;
          skirtT = 0;
        }

        const wx = cx + rgt.x * lat + fwd.x * along;
        const wz = cz + rgt.z * lat + fwd.z * along;
        const localGroundY = this.sampleGround(wx, s.center.y, wz).groundY;
        const noise = (hash2D(wx * 0.09, wz * 0.09) - 0.5) * 2;
        const macroFbm = fbm2D(wx * 0.028, wz * 0.028);

        let hOff: number;
        if (skirtT > 0) {
          const skirtCurve = smooth01(skirtT);
          const sculpt =
            (macroFbm * 0.65 + noise * 0.35) *
            Math.sin(Math.PI * skirtT) *
            Math.min(1.5, Math.max(0.25, deckH * 0.22));
          hOff = lerp(deckH, -0.55, skirtCurve) + sculpt;
        } else if (isBack) {
          const backSculpt =
            (macroFbm * 0.7 + noise * 0.35) *
            Math.sin(Math.PI * backT) *
            Math.min(1.4, height * 0.2);
          hOff = deckH + backSculpt;
        } else {
          // Clean smooth drivable incline, welded cleanly at the front base (r === 0)
          hOff = r === 0 ? -0.12 : deckH;
        }

        const wy = localGroundY + hOff;
        const idx = (r * totalCols + c) * 3;
        positions[idx] = wx;
        positions[idx + 1] = wy;
        positions[idx + 2] = wz;

        const uvIdx = (r * totalCols + c) * 2;
        uvs[uvIdx] = (lateralOffset + lat) / 16;
        uvs[uvIdx + 1] = (s.distance + along) / 16;

        // Biome-matched vertex coloring with geological strata on embankments & back face
        const band = 0.5 + 0.5 * Math.sin(wy * 0.42 + macroFbm * 2.6);
        let ao = 1.0;
        if (isBack && backT > 0.05) {
          tmpCol
            .copy(colTerra)
            .lerp(colWallStrata, band * 0.55)
            .lerp(colSandstone, (1 - backT) * 0.35)
            .lerp(colDirtEdge, Math.pow(backT, 1.5) * 0.5);
          ao = lerp(0.95, 0.78, backT);
        } else if (skirtT > 0) {
          tmpCol
            .copy(colTerra)
            .lerp(colWallStrata, band * 0.52)
            .lerp(colSandstone, (1 - skirtT) * 0.45)
            .lerp(colDirtEdge, Math.pow(skirtT, 1.2) * 0.68);
          ao = lerp(0.96, 0.82, skirtT);
        } else {
          const edgeU = Math.min(1, Math.abs(lat) / Math.max(1, hw));
          tmpCol
            .copy(colGroove)
            .lerp(colSandstone, 0.22 + v * 0.62)
            .lerp(colDirtEdge, edgeU * edgeU * 0.36);
          if (v > 0.78) {
            tmpCol.lerp(colRim, smooth01((v - 0.78) / 0.22) * 0.32);
          }
        }

        const colJitter = (hash2D(wx * 0.23, wz * 0.23) - 0.5) * 0.06;
        tmpCol.offsetHSL(0, 0, colJitter);
        tmpCol.multiplyScalar(ao);

        colors[idx] = tmpCol.r;
        colors[idx + 1] = tmpCol.g;
        colors[idx + 2] = tmpCol.b;
      }
    }

    const indices: number[] = [];
    for (let r = 0; r < totalRows - 1; r++) {
      for (let c = 0; c < totalCols - 1; c++) {
        const a = r * totalCols + c;
        const b = a + 1;
        const d = (r + 1) * totalCols + c;
        const e = d + 1;
        indices.push(a, b, d, b, e, d);

        // Insert drivable deck & side embankment triangles into rampGrid (exclude sheer back cliff face)
        if (r < lenSteps) {
          this.insertTriIntoGrid(this.rampGrid, positions, a, b, d);
          this.insertTriIntoGrid(this.rampGrid, positions, b, e, d);
        }
      }
    }

    const geo = this.trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const groundTex = getBiomeGroundTextures(this.biome);
    const rampMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: groundTex.map,
        roughnessMap: groundTex.roughnessMap,
        bumpMap: groundTex.bumpMap,
        bumpScale: pal.bumpScale,
        flatShading: false,
        roughness: pal.roughness,
        metalness: pal.metalness,
      })
    );
    const rampMesh = new THREE.Mesh(geo, rampMat);
    rampMesh.receiveShadow = true;
    rampMesh.castShadow = true;
    rampMesh.matrixAutoUpdate = false;
    this.group.add(rampMesh);
  }

  private buildDecorativeProps(): void {
    const pal = BIOME_PALETTES[this.biome];
    const primaryMatrices: THREE.Matrix4[] = [];
    const primaryColors: THREE.Color[] = [];
    const secondaryMatrices: THREE.Matrix4[] = [];
    const secondaryColors: THREE.Color[] = [];
    const accentMatrices: THREE.Matrix4[] = [];

    for (let i = 12; i < this.slices.length - 8; i += 14) {
      const s = this.slices[i];
      if (s.feature === 'cave' || s.feature === 'stalactite_corridor' || s.feature === 'cave_mouth_jump') continue;
      if (s.feature === 'bridge_deck' || isHelixDeck(s.feature)) continue;

      const side = (Math.floor(i / 14) % 2 === 0 ? 1 : -1);
      if (oneSideOpenSign(s) !== 0 && side === oneSideOpenSign(s)) continue;
      const offset = s.canyonWidth * 0.5 + 24 + hash2D(i, 3) * 24;
      // Split-route fork: keep landmarks off the island unless it is wide enough
      if (s.forkInnerSign === side && (s.forkGap ?? 0) < (offset - s.canyonWidth * 0.5) * 2 + 30) {
        continue;
      }
      const px = s.center.x + s.right.x * side * offset;
      const pz = s.center.z + s.right.z * side * offset;
      const py = s.center.y + s.wallHeight * 0.72;
      if (this.isPointInsidePartnerFloor(px, s.center.y, pz, 22)) continue;
      const yaw = hash2D(i, 19) * Math.PI * 2;
      const scaleXZ = 1 + hash2D(i, 7) * 0.85;
      const scaleY = 1 + hash2D(i, 11) * 0.95;

      const isPrimary = hash2D(i, 29) > 0.42;
      this.dummyObj.position.set(px, py, pz);
      this.dummyObj.rotation.set(
        (hash2D(i, 31) - 0.5) * 0.14,
        yaw,
        (hash2D(i, 37) - 0.5) * 0.14
      );
      this.dummyObj.scale.set(scaleXZ, scaleY, scaleXZ);
      this.dummyObj.updateMatrix();

      this.tmpCol.setHex(isPrimary ? pal.propColor : pal.sandstone);
      this.tmpCol.offsetHSL(0, 0, (hash2D(i, 43) - 0.5) * 0.1);

      if (isPrimary) {
        primaryMatrices.push(this.dummyObj.matrix.clone());
        primaryColors.push(this.tmpCol.clone());
      } else {
        secondaryMatrices.push(this.dummyObj.matrix.clone());
        secondaryColors.push(this.tmpCol.clone());
      }

      // Optional glowing beacon / geode crystal / fumarole rim crown on selected landmarks
      if (
        (this.biome === 'desert_geode' ||
          this.biome === 'skyway' ||
          this.biome === 'starlight' ||
          this.biome === 'badlands' ||
          this.biome === 'volcanic') &&
        i % 28 === 12
      ) {
        this.dummyObj.position.set(px, py + 15 * scaleY, pz);
        this.dummyObj.rotation.set(0, yaw, 0);
        this.dummyObj.scale.set(scaleXZ * 0.85, scaleY * 0.85, scaleXZ * 0.85);
        this.dummyObj.updateMatrix();
        accentMatrices.push(this.dummyObj.matrix.clone());
      }
    }

    const { primaryGeo, secondaryGeo, accentGeo, primaryRough, primaryMetal } =
      this.createBiomeLandmarkGeometries();

    const matBase = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        flatShading: true,
        roughness: primaryRough,
        metalness: primaryMetal,
      })
    );

    this.createInstancedMesh(primaryGeo, matBase, primaryMatrices, primaryColors);
    this.createInstancedMesh(secondaryGeo, matBase, secondaryMatrices, secondaryColors);

    if (accentGeo && accentMatrices.length > 0) {
      const accentMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: pal.accentEmissive,
          emissive: pal.accentEmissive,
          emissiveIntensity: 1.45,
          flatShading: true,
          roughness: 0.25,
        })
      );
      this.createInstancedMesh(accentGeo, accentMat, accentMatrices);
    }
  }

  private createBiomeLandmarkGeometries(): {
    primaryGeo: THREE.BufferGeometry;
    secondaryGeo: THREE.BufferGeometry;
    accentGeo: THREE.BufferGeometry | null;
    primaryRough: number;
    primaryMetal: number;
  } {
    if (this.biome === 'desert') {
      // Stepped flat-top sandstone mesa + wind-carved monolith spire
      const mesa = this.trackGeo(new THREE.CylinderGeometry(7.5, 13.5, 26, 7));
      const spire = this.trackGeo(new THREE.ConeGeometry(6.5, 34, 6));
      return { primaryGeo: mesa, secondaryGeo: spire, accentGeo: null, primaryRough: 0.92, primaryMetal: 0.04 };
    }
    if (this.biome === 'volcanic') {
      // Hexagonal basalt columns + obsidian shard + glowing magma vent cap
      const basalt = this.trackGeo(new THREE.CylinderGeometry(5.5, 6.2, 32, 6));
      const shard = this.trackGeo(new THREE.OctahedronGeometry(8.5, 0));
      shard.scale(0.65, 2.2, 0.55);
      const magmaTip = this.trackGeo(new THREE.CylinderGeometry(2.8, 3.8, 2.2, 6));
      return { primaryGeo: basalt, secondaryGeo: shard, accentGeo: magmaTip, primaryRough: 0.78, primaryMetal: 0.16 };
    }
    if (this.biome === 'glacier') {
      // Crystalline ice needles + faceted serac blocks
      const needle = this.trackGeo(new THREE.ConeGeometry(5.5, 38, 5));
      const serac = this.trackGeo(new THREE.DodecahedronGeometry(9.0, 0));
      serac.scale(0.85, 1.55, 0.75);
      return { primaryGeo: needle, secondaryGeo: serac, accentGeo: null, primaryRough: 0.32, primaryMetal: 0.14 };
    }
    if (this.biome === 'skyway') {
      // Tapered architectural sky-towers + cantilevered monolith + glowing crown
      const tower = this.trackGeo(new THREE.CylinderGeometry(2.8, 6.0, 38, 8));
      const pylon = this.trackGeo(new THREE.BoxGeometry(7.0, 32, 7.0));
      const beacon = this.trackGeo(new THREE.OctahedronGeometry(2.6, 0));
      return { primaryGeo: tower, secondaryGeo: pylon, accentGeo: beacon, primaryRough: 0.48, primaryMetal: 0.42 };
    }
    if (this.biome === 'desert_geode') {
      // Stratified canyon mesa + giant crystalline geode spire + glowing crystal crown
      const mesa = this.trackGeo(new THREE.CylinderGeometry(7.0, 12.5, 24, 7));
      const crystal = this.trackGeo(new THREE.OctahedronGeometry(7.5, 0));
      crystal.scale(0.55, 2.3, 0.55);
      const crown = this.trackGeo(new THREE.OctahedronGeometry(3.2, 0));
      crown.scale(0.6, 1.8, 0.6);
      return { primaryGeo: mesa, secondaryGeo: crystal, accentGeo: crown, primaryRough: 0.74, primaryMetal: 0.14 };
    }
    if (this.biome === 'badlands') {
      // Hoodoo rock spire + fumarole stack + glowing sulfur vent rim
      const hoodoo = this.trackGeo(new THREE.CylinderGeometry(5.8, 3.6, 30, 7));
      const fumarole = this.trackGeo(new THREE.CylinderGeometry(4.2, 10.0, 26, 7));
      const vent = this.trackGeo(new THREE.TorusGeometry(3.2, 0.85, 6, 10));
      vent.rotateX(Math.PI / 2);
      return { primaryGeo: hoodoo, secondaryGeo: fumarole, accentGeo: vent, primaryRough: 0.9, primaryMetal: 0.06 };
    }
    // starlight: astral monoliths + ring obelisk + glowing starlight core
    const monolith = this.trackGeo(new THREE.BoxGeometry(5.5, 36, 5.5));
    const obelisk = this.trackGeo(new THREE.CylinderGeometry(2.2, 6.2, 38, 4));
    const core = this.trackGeo(new THREE.TorusGeometry(4.2, 0.7, 6, 14));
    return { primaryGeo: monolith, secondaryGeo: obelisk, accentGeo: core, primaryRough: 0.55, primaryMetal: 0.32 };
  }

  private insertTriIntoGrid(
    grid: Map<number, Tri2D[]>,
    positions: Float32Array,
    ia: number,
    ib: number,
    ic: number
  ): void {
    const ax = positions[ia * 3];
    const ay = positions[ia * 3 + 1];
    const az = positions[ia * 3 + 2];
    const bx = positions[ib * 3];
    const by = positions[ib * 3 + 1];
    const bz = positions[ib * 3 + 2];
    const cx = positions[ic * 3];
    const cy = positions[ic * 3 + 1];
    const cz = positions[ic * 3 + 2];

    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;
    if (ny < 0) {
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }

    const tri: Tri2D = { ax, ay, az, bx, by, bz, cx, cy, cz, nx, ny, nz };
    const minX = Math.floor(Math.min(ax, bx, cx) / CELL_SIZE);
    const maxX = Math.floor(Math.max(ax, bx, cx) / CELL_SIZE);
    const minZ = Math.floor(Math.min(az, bz, cz) / CELL_SIZE);
    const maxZ = Math.floor(Math.max(az, bz, cz) / CELL_SIZE);

    for (let gx = minX; gx <= maxX; gx++) {
      for (let gz = minZ; gz <= maxZ; gz++) {
        const key = packCellKey(gx, gz);
        let list = grid.get(key);
        if (!list) {
          list = [];
          grid.set(key, list);
        }
        list.push(tri);
      }
    }
  }

  private barycentricY(x: number, z: number, t: Tri2D): number | null {
    const v0x = t.cx - t.ax;
    const v0z = t.cz - t.az;
    const v1x = t.bx - t.ax;
    const v1z = t.bz - t.az;
    const v2x = x - t.ax;
    const v2z = z - t.az;

    const dot00 = v0x * v0x + v0z * v0z;
    const dot01 = v0x * v1x + v0z * v1z;
    const dot02 = v0x * v2x + v0z * v2z;
    const dot11 = v1x * v1x + v1z * v1z;
    const dot12 = v1x * v2x + v1z * v2z;

    const denom = dot00 * dot11 - dot01 * dot01;
    if (Math.abs(denom) < 1e-8) return null;
    const inv = 1 / denom;
    const u = (dot11 * dot02 - dot01 * dot12) * inv;
    const v = (dot00 * dot12 - dot01 * dot02) * inv;

    if (u >= -0.002 && v >= -0.002 && u + v <= 1.004) {
      return t.ay + u * (t.cy - t.ay) + v * (t.by - t.ay);
    }
    return null;
  }
}
