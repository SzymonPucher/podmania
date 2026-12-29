import * as THREE from 'three';
import type { TrackFeature } from '../../types';
import type { TrackBuilder } from '../TrackBuilder';

/**
 * Shared data types of the track: sampled slices, checkpoints, collision results.
 */
export interface SampledSlice {
  distance: number;
  center: THREE.Vector3;
  /** Unshifted spline center X/Z before lateral feature offsets (keeps slice lookup aligned to cross-sections). */
  spineX: number;
  spineZ: number;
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

export interface Tri2D {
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

export interface Obstacle {
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
}

export interface CrystalAnchor {
  pos: THREE.Vector3;
  color: THREE.Color;
}
