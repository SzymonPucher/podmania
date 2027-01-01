import type { ForkRouteHint, PodModificationDef, PodModificationId } from '../types';

export const POD_CONFIG = {
  // Propulsion & Drag (1.3x rocket thrust, aero-dominant drag: base 100% hits ~517 km/h = 143.7 m/s)
  maxForwardAccel: (44.2 / 0.95) * 1.3,
  linearDrag: 0.025,
  quadDrag: 0.0029 * 0.95,
  spoolUpRate: 11.0,
  spoolDownRate: 8.5,
  reverseSnapRate: 14.0,

  // Differential Steering & Dirt Drift
  baseTurnAccel: 9.5,
  highSpeedTurnScale: 0.58,
  airborneTurnScale: 1.0,
  yawDampingGrounded: 8.5,
  yawDampingAirborne: 6.2,
  dirtLateralGrip: 5.8,
  bankCarveBonus: 2.4,
  slideSpeedScrub: 0.08,

  // Motorcycle Lean Dynamics
  maxRollRad: 0.82,
  rollSpringOmega: 13.0,
  rollDampingRatio: 0.88,
  thrustLeanFactor: 0.28,

  // Repulsorlift Hover Suspension
  hoverHeight: 1.85,
  maxRepulsorReach: 3.3,
  gravity: 26.0,
  hoverSpringOmega: 14.0,
  hoverDampingRatio: 0.85,
  slopePitchAlignRate: 9.0,
  airPitchNoseDropRate: 0.7,

  // Air Coasting, Newtonian Airborne Thrust & Aerodynamic Drag
  // linearDrag / quadDrag are a grounded pod's total resistance. 60% of it is the air, which also acts
  // in flight; the other 40% is the ground and drops away once airborne. Changing the split leaves
  // ground acceleration and top speed alone and only sets how fast pods can get in the air.
  airborneLinearDragMult: 0.6,
  airborneQuadDragMult: 0.6,
  airborneLateralLinearDrag: 0.55,
  airborneLateralQuadDragMult: 1.85,
  airborneDriveScale: 1.0,

  // Mid-Air Thrust Overload & Pre-Touchdown Ignition Window
  minEnginesOffSec: 0.2,
  takeoffThrustGraceSec: 0.25,
  highAirDamageClearance: 7.5,
  highAirThrustDamageRate: 22.0,
  thrustFlareWindowSec: 0.15,
  vectoredGroundLiftAccel: 42.0,

  // Landing Impact & Boost Rewards
  minAirTimeForLandingCheck: 0.20,
  flyingMinAirTimeForLandingCheck: 0.30,
  safeImpactSpeed: 10.5,
  vectorBoostBaseAddMs: 19.0,
  vectorBoostBigJumpAddMs: 24.0,
  vectorBoostDurationSec: 2.5,
  vectorBoostExtraAccel: 38.0,
  cooledVectorBoostScale: 0.8, // Cooled Engines receive 80% of Stock's Vector Landing Boost
  nitroVectorBoostScale: 0.3, // Nitro Boosters receive 30% of Stock's Vector Landing Boost
  damagePerExcessSpeedSq: 0.24,
  // Engine Overheat & Cooldown (% per second on 0..100 scale)
  overheatRate100: 10.0,
  coolRate70: 5.0,
  coolRate30: 10.0,
  coolRateIdle: 20.0,
  overheatRecoverThreshold: 70.0,
  overheatHullDamage: 10.0,
  glacierHeatRateMult: 0.5, // 50% slower engine heat-up on ice/snow maps
  glacierCoolRateMult: 1.5, // 50% faster engine cooldown on ice/snow maps

  // Pod Modifications
  nitroWeightScale: 0.95, // -5% acceleration and max speed from base
  cooledWeightScale: 0.97, // -3% acceleration and max speed from base
  flyingSpeedScale: 0.92, // -8% acceleration and max speed from base
  flyingGroundCorneringMult: 1.1, // wings: +10% steering authority and lateral grip on the ground
  flyingUpliftAccel: 7.0, // airborne lift (m/s²) at full thrust on both engines (~27% of gravity); none when cut
  flyingAirborneTurnMult: 1.35, // +35% yaw authority in the air
  flyingAirborneLateralGripMult: 1.8, // sideways drift bleeds off faster, so the flight path follows the nose
  nitroTankSec: 10.0,
  nitroPowerMult: 2.0, // 2x applied forward engine power (e.g. 200% at 100%, 140% at 70%)
  nitroOverheatRate: 14.0, // +14% heat/s regardless of applied power
  nitroHullDamageRate: 2.5, // 2.5% hull/s (up to 25% for full 10s tank)
  coolantTankSec: 10.0,
  coolantCoolRate: 30.0, // -30% heat/s stacked on top of engine power modifiers
  coolantPowerMult: 1.2, // overdrive: +20% engine power while the coolant flows
  cooledPassiveHeatRateMult: 0.90, // -10% passive heat buildup
  cooledPassiveCoolRateMult: 1.10, // +10% passive cooling rate

  // Wall Collision
  wallCollisionRadius: 2.1,
  headOnWreckSpeedMs: 200 / 3.6, // > 200 km/h straight head-on hit wrecks pod
  headOnWreckCosThreshold: 0.78, // within ~38.7° of straight head-on normal (wall angle >= 51.3°)
  wallGlanceMaxAngleDeg: 40.0, // glancing bounce zone: impact angle relative to wall < 40°
  wallGlanceBounceAngleRatio: 0.5, // outgoing bounce angle as fraction of collision angle (50%)
  wallSlideMaxAngleDeg: 14.0, // shallow contact (< 14°) slides smoothly along wall
  wallSlideMinNormalSpeedMs: 3.0, // minimum inward normal speed for discrete bounce vs slide
  wallSlideFrictionPerSec: 0.36, // continuous tangential speed scrub per second while wall-sliding
  wallSlideAlignRate: 2.4, // exponential alignment rate toward parallel-to-wall flight
  wallSlideAlignMaxRateRadPerSec: 1.6, // realistic max yaw rotation speed (~92 deg/s) during wall-slide
  wallSlideHullDamageRate: 5.0, // 5% hull/s while sliding along canyon wall at speed
  wallSlideDamageFullSpeedMs: 35.0, // tangential speed (m/s) for full wall-slide hull damage rate
  wallHeavyDamping: 0.67, // speed multiplier after damped reflection for >= 40° hits (~-47% at 40°, ~-53% at 50°, ~-77% at 90°)
  wallHeavyRestitution: 0.35, // damped normal bounce for steep (>= 40°) wall impacts
  wallBounceCooldownSec: 0.18, // prevents multi-tick 120Hz speed/damage stacking
  wallPostBounceGripGraceSec: 0.16, // temporary lateral grip softening so bounce carries cleanly
  wallPostBounceGripScale: 0.35, // lateral grip multiplier during post-bounce grace
} as const;

export const POD_MODIFICATIONS: PodModificationDef[] = [
  {
    id: 'none',
    name: 'Unmodified Pod',
    shortName: 'Stock Pod',
    tag: 'Stock Loadout',
    accentColor: '#94a3b8',
    summary: 'Factory-spec twin-turbine podracer with zero weight penalties.',
    bonuses: ['Full 100% base acceleration & top speed', 'Full Vector Landing Boost'],
    drawbacks: ['No auxiliary tank or airborne thrust mod'],
    usesSpace: false,
    tankSeconds: 0,
  },
  {
    id: 'nitro',
    name: 'Nitro Boosters',
    shortName: 'Nitro Boosters',
    tag: 'Mod 01 · Hold Space',
    accentColor: '#f97316',
    summary: '10s pressurized nitro tank multiplying active engine thrust by 2x (refills each lap).',
    bonuses: [
      'Hold Space (10s tank, multi-burst): 2x applied engine power (200% at 100%, 140% at 70%)',
      'Full tank refill when advancing to the next lap on multi-lap tracks',
      '30% Vector Landing Boost on proper landing',
    ],
    drawbacks: [
      '-5% overall acceleration & max speed (weight)',
      '+14%/s booster heat & -2.5%/s hull damage while active (25% full tank)',
    ],
    usesSpace: true,
    tankSeconds: POD_CONFIG.nitroTankSec,
  },
  {
    id: 'cooled',
    name: 'Cooled Engines',
    shortName: 'Cooled Engines',
    tag: 'Mod 02 · Hold Space',
    accentColor: '#38bdf8',
    summary: 'Passive thermal shielding plus 10s liquid cryo-coolant (refills each lap).',
    bonuses: [
      'Passive: 10% slower heat buildup & 10% faster engine cooling',
      'Hold Space (10s tank, multi-burst): -30%/s heat on both engines (refills on new lap)',
      'Overdrive: +20% engine power while the coolant flows',
      'Why it works: chilled intake air is denser, so the engines take in more oxygen, burn more fuel and make more thrust',
      '80% Vector Landing Boost on proper landing',
    ],
    drawbacks: [
      '-3% overall acceleration & max speed (weight)',
    ],
    usesSpace: true,
    tankSeconds: POD_CONFIG.coolantTankSec,
  },
  {
    id: 'flying',
    name: 'Flying Engines',
    shortName: 'Flying Engines',
    tag: 'Mod 03 · Passive',
    accentColor: '#34d399',
    summary: 'Stabilized aero-turbines built to fire safely and cleanly through big air.',
    bonuses: [
      'Aero uplift: engine thrust carries you up to 27% of gravity in the air for longer jumps (cut engines to drop faster)',
      '35% stronger steering in mid-air, with less sideways drift',
      'Wings: 10% better steering and grip when cornering on the ground',
      'Zero airborne engine damage — fire thrusters freely to steer & accelerate mid-air',
      'No ground drag in the air: fire thrusters on long jumps to push past grounded top speed',
      'No 0.2s engine cut needed before landing (keep engines on to land safely)',
    ],
    drawbacks: [
      '-8% overall acceleration & max speed (weight)',
      'No speed boost on proper landing',
    ],
    usesSpace: false,
    tankSeconds: 0,
  },
];

export function getModificationById(id: PodModificationId): PodModificationDef {
  return POD_MODIFICATIONS.find((m) => m.id === id) ?? POD_MODIFICATIONS[0];
}

/** Accent color for split-route fork pylons, guide strips, and splitter chevrons. */
export function getForkRouteColor(hint: ForkRouteHint): string {
  if (hint === 'risky') return '#ef4444';
  if (hint === 'safe') return '#a3e635';
  return getModificationById(hint).accentColor;
}

/**
 * Hull damage malfunction tier:
 * - 0: >= 75% hull (nominal, 0% penalty)
 * - 1: < 75% hull (-5% accel & max speed)
 * - 2: < 50% hull (-10% accel & max speed)
 * - 3: < 25% hull (-20% accel & max speed)
 */
export function getHullMalfunctionTier(hullIntegrity: number): 0 | 1 | 2 | 3 {
  if (hullIntegrity < 25) return 3;
  if (hullIntegrity < 50) return 2;
  if (hullIntegrity < 75) return 1;
  return 0;
}

export function getHullPerformanceScale(hullIntegrity: number): number {
  if (hullIntegrity < 25) return 0.8;
  if (hullIntegrity < 50) return 0.9;
  if (hullIntegrity < 75) return 0.95;
  return 1.0;
}

export const FIXED_DT = 1 / 120;
export const WRECK_ANIM_DURATION_SEC = 3.0;
