import type * as THREE from 'three';

/** True leaderboard podium medal based on rank (#1 Gold, #2 Silver, #3 Bronze). */
export type PodiumMedal = 'none' | 'bronze' | 'silver' | 'gold';

/** Track mastery star rating (0-3) based on predefined track target times. */
export type MasteryStars = 0 | 1 | 2 | 3;

export type MapDifficulty = 'easy' | 'medium' | 'hard' | 'expert';

export type PodModificationId = 'none' | 'nitro' | 'cooled' | 'flying';

export interface PodModificationDef {
  id: PodModificationId;
  name: string;
  shortName: string;
  tag: string;
  accentColor: string;
  summary: string;
  bonuses: string[];
  drawbacks: string[];
  usesSpace: boolean;
  tankSeconds: number;
}

export type RaceState =
  | 'MENU'
  | 'COUNTDOWN'
  | 'RACING'
  | 'WRECKING'
  | 'WRECKED'
  | 'FINISHED'
  | 'PAUSED';

export type TrackFeature =
  | 'normal'
  | 'cave'
  | 'jump_lip'
  | 'chasm_floor'
  | 'landing_slope'
  | 'finish_basin'
  | 'sand_dunes'
  | 'ridge_split'
  | 'bridge_deck'
  | 'rough_scree'
  | 'cliff_drop'
  | 'split_terrace'
  | 'pillar_slalom'
  | 'half_rock_left'
  | 'half_rock_right'
  | 'half_pipe'
  | 'wallride_bowl'
  | 'stepped_cascade'
  | 'void_gap'
  | 'tabletop_jump'
  | 'stalactite_corridor'
  | 'crosswind_zone'
  | 'crumbling_bridge'
  | 'hazard_pit'
  | 'debris_field'
  /** Dense wreckage slalom forcing 5 path changes across staggered turbine husks and boulders. */
  | 'debris_field_slalom'
  | 'silt_trench'
  | 'off_camber'
  | 'whoops_section'
  | 'water_ford'
  | 'asymmetric_fork'
  | 'spiral_helix'
  /** Elevated corkscrew viaduct banked inward: outer edge always higher than the inner edge. */
  | 'banked_corkscrew'
  | 'double_apex'
  | 'funnel_squeeze'
  | 'rock_arch_sequence'
  | 'cliff_shelf'
  | 'ice_sheet'
  | 'kicker_ramp'
  | 'compression_dip'
  | 'humpback_crest'
  | 'crater_crossing'
  | 'pinch_chicane'
  | 'delta_fan'
  | 'bowl_arena'
  | 'dune_sea'
  | 'island_split'
  | 'funnel_narrows'
  | 'fork_mouth'
  | 'kicker_rollers'
  | 'vent_floor'
  | 'glide_valley'
  | 'gap_ramp'
  /** Ledge road around a crater rim: rock wall outside, open drop on the inside of the bend. */
  | 'rim_road'
  /** Steep drop-in to a narrow trench, then a long climb out. */
  | 'gully_dropin'
  /** Narrow low-grip ice span with a bottomless drop on both sides. */
  | 'ice_bridge'
  /** Two parallel narrow rock spans with a void between them, linked by crossover slabs. */
  | 'rock_bridge_pair'
  /** Low horizontal barrier wall with a launch kicker ramp to jump over it and a tight side bypass. */
  | 'barrier_hurdle'
  /** Sweeping corner split lengthwise: ultra-slick black ice inside (0.10x grip), high-grip basalt outside (1.90x grip). */
  | 'split_grip_curve'
  /** Hot radiating volcanic flat bisected by a narrow weaving shallow cooling stream. */
  | 'thermal_stream'
  /** Smooth crest launching toward a low rock overhang that wrecks pods on impact. */
  | 'overhang_gate'
  /** Sweeping canyon whose glowing magma inside wall heats the closer engine faster. */
  | 'magma_wall_bend'
  /** Curved S-chicane lined with steep 20m canyon walls and striped apex kerbs. */
  | 'chicane_apron'
  /** Wide empty opening narrowing sharply into a very slim (pod width + 2m) normal canyon section (Hard/Expert). */
  | 'precision_gate'
  /** Expert precision jump across a chasm directly into a cliffside cave mouth (narrow speed window). */
  | 'cave_mouth_jump'
  /** Starlight electromagnetic conduit rail: high grip & low drag flanked by loose regolith. */
  | 'ion_conduit'
  /** Open-sky pitch-dark obsidian canyon navigated by glowing starlight edge beacons and apex veins. */
  | 'obsidian_trench'
  /** Scarred lunar-slate plain dotted with shallow dust-filled impact craters and raised ejecta lips. */
  | 'lunar_craters';

export type MapBiome =
  | 'desert'
  | 'volcanic'
  | 'glacier'
  | 'skyway'
  | 'desert_geode'
  | 'badlands'
  | 'starlight';

export interface TrackStationDef {
  pos: [number, number, number];
  canyonWidth: number;
  wallHeight: number;
  bankingDeg: number;
  feature?: TrackFeature;
  checkpoint?: boolean;
  /** Optional custom name for the checkpoint (used on devmaps to name checkpoints after the upcoming terrain). */
  checkpointName?: string;
  /** Optional cap on `void_gap` span length in meters (trims trailing void slices to `landing_slope`). */
  voidGapLengthM?: number;
  /** `cliff_shelf` only: which side of the shelf is the open drop (the other side is a rock wall). Default `'right'`. */
  shelfOpenSide?: 'left' | 'right';
  /** `crosswind_zone` only: explicit wind direction (`1` = right, `-1` = left). Defaults to alternating per span. */
  windDir?: 1 | -1;
  /** Wide terrain elements: lateral entrance offset fraction (`-1..+1`, negative = left, positive = right). Default `0`. */
  entryOffsetFrac?: number;
  /** Wide terrain elements: lateral exit offset fraction (`-1..+1`, negative = left, positive = right). Default `0`. */
  exitOffsetFrac?: number;
}

export interface MedalTimesMs {
  gold: number;
  silver: number;
  bronze: number;
}

export interface MapDefinition {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  playable: boolean;
  difficulty?: MapDifficulty;
  biome?: MapBiome;
  /** Remaster: sculpted cliffs, scenery and an irregular road width. */
  sculptedWalls?: boolean;
  /** Remaster of the starlight biome: basalt, mineral seams and a dusty sky. */
  lunarDetail?: boolean;
  laps?: number;
  isLoop?: boolean;
  stations: TrackStationDef[];
  medalsMs?: MedalTimesMs;
  /** Sandstone pillar in the open basin between the first two checkpoints. */
  dustveil?: {
    sectorFraction: number;
    offset: number;
    radius: number;
    height: number;
    rotation: number;
  };
  /** Split-route elements: extra routes that leave the main track and rejoin it later. */
  forks?: TrackForkDef[];
}

/**
 * Route identity hint for a split-route fork arm:
 * - A `PodModificationId` (`'none' | 'nitro' | 'cooled' | 'flying'`) when the route promotes a specific pod mod.
 * - `'risky'` (faster, harder, wreck/damage hazard) or `'safe'` (slower, wider, forgiving) for risk-reward forks.
 */
export type ForkRouteHint = PodModificationId | 'risky' | 'safe';

/** Split-route elements (see docs/terrain-elements-catalog.md). */
export type ForkElementId =
  | 'fork_switchback_kickers'
  | 'fork_glide_ladder'
  | 'fork_twin_gaps'
  | 'fork_cavern_shelf'
  | 'fork_climb_furnace'
  | 'fork_thermal_glide'
  | 'fork_glide_switchback'
  | 'fork_abyss_shortcut'
  | 'fork_gauntlet_bypass'
  | 'fork_hazard_cut';

/**
 * A split-route element: the track forks at main station `fromStation`, the main stations
 * carry on as one route, and `stations` describe the other route, which rejoins the main
 * track at main station `toStation`. The two routes are separated by a rock island and can
 * run a couple of hundred meters apart. Never put a checkpoint between the two stations
 * (respawn uses the checkpoint center).
 */
export interface TrackForkDef {
  id: ForkElementId;
  fromStation: number;
  toStation: number;
  /** Interior stations of the branch route (the fork/merge points are taken from the main track). */
  stations: TrackStationDef[];
  /** Pod modification or risk/reward role each route promotes; tints the pylons, guide strips & splitter chevrons. */
  mainFavors: ForkRouteHint;
  branchFavors: ForkRouteHint;
}

export interface MapRecord {
  bestTimeMs: number | null;
  achievedAt: number;
  modification: PodModificationId;
}

export interface SaveData {
  maps: Record<string, MapRecord>;
  checkpointSplits?: Record<string, number[]>;
  selectedModification?: PodModificationId;
  sfxVolume?: number;
  musicVolume?: number;
}

/** Which version of a track to race when it also has a remaster. */
export type TrackVersion = 'original' | 'remastered';

/** Race camera: behind the pod, or from the pilot's seat. */
export type CameraView = 'chase' | 'cockpit';

/** Gamepad control scheme: analog sticks (default), L2/R2 triggers, or Meta Quest 2 (Touch controllers). */
export type GamepadControlScheme = 'sticks' | 'triggers' | 'quest2';

/** Player-configurable VR lever controls. */
export interface VrControlSettings {
  /** True: left hand drives the right engine and vice versa. False: each hand drives its own side. */
  reverseHands: boolean;
  /** True: pushing a lever away drives forward. False: pulling it back drives forward. */
  pushForward: boolean;
}

export const DEFAULT_VR_CONTROLS: Readonly<VrControlSettings> = {
  reverseHands: true,
  pushForward: false,
};

export interface VrInputState {
  active: boolean;
  leftThrottle: number;
  rightThrottle: number;
  abilityHeld: boolean;
}

export type KeyBindingAction =
  | 'leftRev'
  | 'left30'
  | 'left70'
  | 'left100'
  | 'right100'
  | 'right70'
  | 'right30'
  | 'rightRev'
  | 'ability'
  | 'respawn'
  | 'restart'
  | 'mute'
  | 'toggleHud';

export type KeyBindings = Record<KeyBindingAction, string>;

/**
 * The 4 shared per-engine thrust levels in integer percent, strictly increasing
 * from slot 0 (default -30) to slot 3 (default 100), with slot 3 > 80.
 */
export type EngineThrustLevels = [number, number, number, number];

export interface KeyboardControlSettings {
  bindings: KeyBindings;
  thrustLevels: EngineThrustLevels;
  averageThrust: boolean;
}

export interface InputSnapshot {
  targetLeft: number;
  targetRight: number;
  leftActiveCode: string | null;
  rightActiveCode: string | null;
  leftActiveCodes?: readonly string[];
  rightActiveCodes?: readonly string[];
  spaceHeld: boolean;
  gamepadConnected: boolean;
}

export interface GamepadControlsState {
  connected: boolean;
  id: string | null;
  leftThrottle: number;
  rightThrottle: number;
  abilityHeld: boolean;
}

export interface TouchFingerState {
  active: boolean;
  /** Normalized horizontal screen coordinate [0..1] */
  xNorm: number;
  /** Normalized vertical screen coordinate [0..1] */
  yNorm: number;
  /** Viewport X in CSS pixels */
  clientX: number;
  /** Viewport Y in CSS pixels */
  clientY: number;
  /** Computed throttle [-0.3..1.0] */
  throttle: number;
  /** True when finger has slid into the middle activation zone for nitro/coolant */
  inMiddleZone: boolean;
}

export interface TouchControlsState {
  hasUsedTouch: boolean;
  left: TouchFingerState;
  right: TouchFingerState;
}

export type LandingEventKind =
  | 'none'
  | 'vector_boost'
  | 'damped_landing'
  | 'hard_impact'
  | 'wall_scrape'
  | 'wall_slide'
  | 'object_collision';

export interface EngineMotionOffset {
  x: number;
  y: number;
  z: number;
  pitch: number;
  yaw: number;
  roll: number;
}

export interface PodTelemetry {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  pitch: number;
  roll: number;
  omegaYaw: number;
  pLeft: number;
  pRight: number;
  heatLeft: number;
  heatRight: number;
  overheatedLeft: boolean;
  overheatedRight: boolean;
  speedMs: number;
  speedKmh: number;
  groundHeight: number;
  clearance: number;
  isGrounded: boolean;
  airTime: number;
  /** Seconds both engines have been off continuously (need >= 1.0s for landing boost) */
  enginesOffTime: number;
  /** True once both engines have been off for at least 1 second */
  coastReady: boolean;
  /** Active post-landing overdrive boost [0..1] */
  landingBoost: number;
  /** True when applying engine thrust high in the air (damaging hull) */
  airborneOverload: boolean;
  /** Estimated seconds until touchdown while descending (Infinity when grounded/ascending) */
  timeToImpact: number;
  hullIntegrity: number;
  cockpitYawOffset: number;
  cockpitRollOffset: number;
  cockpitVertOffset: number;
  cockpitLatOffset: number;
  cockpitPitchOffset: number;
  cockpitLongOffset: number;
  cockpitLatVel: number;
  cockpitVertVel: number;
  engineLeftOffset: EngineMotionOffset;
  engineRightOffset: EngineMotionOffset;
  lastLandingEvent: LandingEventKind;
  lastLandingDamage: number;
  lastLandingBoostKmh: number;
  lastOverheatDamage: number;
  lastImpactPan: number;
  modification: PodModificationId;
  /** Remaining active modification tank in seconds (5.0s max for nitro/cooled, 0 otherwise) */
  modTankSec: number;
  modTankMaxSec: number;
  nitroActive: boolean;
  coolantActive: boolean;
}

export interface GroundSample {
  groundY: number;
  normal: THREE.Vector3;
  found: boolean;
}

export type WreckCause =
  | 'ground_impact'
  | 'wall_impact'
  | 'cliff_impact'
  | 'overheat'
  | 'air_overload'
  | 'nitro_burn'
  | 'hazard_pit'
  | 'abyss_fall';

export interface WreckImpactInfo {
  cause: WreckCause;
  preImpactVel: THREE.Vector3;
  impactNormal: THREE.Vector3;
  impactSpeed: number;
  omegaYaw: number;
  pitchVel: number;
  rollVel: number;
  overheatedLeft: boolean;
  overheatedRight: boolean;
  pLeftAtWreck: number;
  pRightAtWreck: number;
}

export interface GoogleUserProfile {
  uid: string;
  name: string;
  picture?: string;
}

export interface CloudMapRecord {
  userId: string;
  mapId: string;
  displayName: string;
  photoURL: string | null;
  bestTimeMs: number;
  achievedAt: number;
  modification: PodModificationId;
}

export interface TrackLeaderboardEntry {
  rank: number;
  userId: string;
  displayName: string;
  photoURL: string | null;
  bestTimeMs: number;
  achievedAt: number;
  modification: PodModificationId;
  score: number;
  podiumMedal: PodiumMedal;
  stars: MasteryStars;
  deltaToFirstMs: number;
  isCurrentUser: boolean;
}

export interface PlayerTrackStanding {
  mapId: string;
  mapName: string;
  difficulty: MapDifficulty;
  rank: number | null;
  bestTimeMs: number | null;
  stars: MasteryStars;
}

export interface GlobalStandingEntry {
  rank: number;
  userId: string;
  displayName: string;
  photoURL: string | null;
  totalScore: number;
  mapsCompleted: number;
  /** Number of #1 track leaderboard positions (Gold podium medals). */
  goldCount: number;
  /** Number of #2 track leaderboard positions (Silver podium medals). */
  silverCount: number;
  /** Number of #3 track leaderboard positions (Bronze podium medals). */
  bronzeCount: number;
  /** Sum of Track Mastery Stars earned across all tracks. */
  totalStars: number;
  /** Maximum possible Track Mastery Stars across all playable tracks. */
  maxStars: number;
  isCurrentUser: boolean;
  trackDetails: PlayerTrackStanding[];
}
