import type { PodCondition } from '../pod/PodPhysics';
import type { PodModificationId } from '../types';
import type { RivalTraits } from './RivalRoster';

/** Mid-race triggers that can fire a bespoke Paddock Play radio line once per race. */
export type SabotageBarkTrigger = 'start' | 'overheat' | 'tank_low' | 'passed' | 'wreck' | 'yield';

/**
 * Per-rival modifiers applied by pre-race Paddock Plays.
 * All changes work through honest physics (`PodCondition`) or honest AI inputs (`RivalTraits`,
 * speed profile, throttle cap, mistake rate, grid launch, yielding).
 */
export interface RivalModifiers {
  /** Additive deltas to the rival's base driving traits (clamped cleanly). */
  traitDeltas?: Partial<RivalTraits>;
  /** Multiplier on corner speeds and straight-line cruise cap (1 = full Hard pace). */
  paceMul?: number;
  /** Cap on forward throttle (0..1; gap run-ups still get full thrust). */
  throttleCap?: number;
  /** Multiplier on mistake & missed-flare rates (> 1 = rattled / distracted). */
  mistakeMul?: number;
  /** Extra reaction or cold-starter delay after GO (seconds). */
  startDelaySec?: number;
  /** Starting hull integrity (< 75 triggers Tier 1 speed penalty; < 50 Tier 2). */
  startHull?: number;
  /** Starting engine heat on both turbines (0..90). */
  startHeat?: number;
  /** Fraction of tank filled at race start (refills normally on Lap 2+). */
  startTankFrac?: number;
  /** Hardware sabotage affecting physics directly (clogged vents, leaky tank, ballast). */
  condition?: PodCondition;
  /** 0..1 impairment to crosswind crabbing and weathervane cancelling (bent trim vanes). */
  crosswindImpairment?: number;
  /** Stops blocking the player and yields racing room when the player closes in. */
  yieldToPlayer?: boolean;
  /** Optional mod swap (when a play alters a rival's paddock loadout). */
  forceMod?: PodModificationId;
  /** Custom one-shot radio barks triggered when this rival feels the play mid-race. */
  barks?: Partial<Record<SabotageBarkTrigger, string>>;
  /** Short UI status chips shown on the rival's Briefing card (e.g. "🔧 Leaky Nitro"). */
  badges?: string[];
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Clones base traits and applies additive deltas within safe, physical AI bounds. */
export function applyTraitDeltas(base: RivalTraits, deltas?: Partial<RivalTraits>): RivalTraits {
  if (!deltas) return { ...base };
  return {
    pace: clamp(base.pace + (deltas.pace ?? 0), 0.78, 1),
    aggression: clamp(base.aggression + (deltas.aggression ?? 0), 0, 1),
    defending: clamp(base.defending + (deltas.defending ?? 0), 0, 1),
    consistency: clamp(base.consistency + (deltas.consistency ?? 0), 0.15, 1),
    heatCeiling: clamp(base.heatCeiling + (deltas.heatCeiling ?? 0), 70, 100),
    landingSkill: clamp(base.landingSkill + (deltas.landingSkill ?? 0), 0.15, 1),
    risk: clamp(base.risk + (deltas.risk ?? 0), 0, 1),
    nitroEagerness: clamp(base.nitroEagerness + (deltas.nitroEagerness ?? 0), 0, 1),
    lookAhead: clamp(base.lookAhead + (deltas.lookAhead ?? 0), 0.82, 1.25),
  };
}

function mergeCondition(a?: PodCondition, b?: PodCondition): PodCondition | undefined {
  if (!a && !b) return undefined;
  const out: PodCondition = {};
  const heatRateMult = (a?.heatRateMult ?? 1) * (b?.heatRateMult ?? 1);
  if (Math.abs(heatRateMult - 1) > 1e-4) out.heatRateMult = clamp(heatRateMult, 0.7, 1.55);
  const coolRateMult = (a?.coolRateMult ?? 1) * (b?.coolRateMult ?? 1);
  if (Math.abs(coolRateMult - 1) > 1e-4) out.coolRateMult = clamp(coolRateMult, 0.55, 1.4);
  const coolantEffMult = (a?.coolantEffMult ?? 1) * (b?.coolantEffMult ?? 1);
  if (Math.abs(coolantEffMult - 1) > 1e-4) out.coolantEffMult = clamp(coolantEffMult, 0.4, 1.2);
  const tankCapFrac = (a?.tankCapFrac ?? 1) * (b?.tankCapFrac ?? 1);
  if (Math.abs(tankCapFrac - 1) > 1e-4) out.tankCapFrac = clamp(tankCapFrac, 0.25, 1);
  const weightScale = (a?.weightScale ?? 1) * (b?.weightScale ?? 1);
  if (Math.abs(weightScale - 1) > 1e-4) out.weightScale = clamp(weightScale, 0.84, 1);
  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * Combines two `RivalModifiers` when multiple Paddock Plays target the same rival.
 * Floors/ceilings ensure stacked plays feel generous (Easy-tier) without trapping rivals.
 */
export function mergeRivalModifiers(a: RivalModifiers | undefined, b: RivalModifiers | undefined): RivalModifiers {
  if (!a) return b ? cloneRivalModifiers(b) : {};
  if (!b) return cloneRivalModifiers(a);

  const traitDeltas: Partial<RivalTraits> = { ...a.traitDeltas };
  if (b.traitDeltas) {
    for (const k of Object.keys(b.traitDeltas) as (keyof RivalTraits)[]) {
      const val = b.traitDeltas[k];
      if (val !== undefined) traitDeltas[k] = (traitDeltas[k] ?? 0) + val;
    }
  }

  const paceMul = clamp((a.paceMul ?? 1) * (b.paceMul ?? 1), 0.72, 1);
  const throttleCap = clamp(Math.min(a.throttleCap ?? 1, b.throttleCap ?? 1), 0.85, 1);
  const mistakeMul = clamp((a.mistakeMul ?? 1) * (b.mistakeMul ?? 1), 0.5, 4);
  const startDelaySec = clamp((a.startDelaySec ?? 0) + (b.startDelaySec ?? 0), 0, 3.8);
  const startHull =
    a.startHull !== undefined || b.startHull !== undefined
      ? clamp(Math.min(a.startHull ?? 100, b.startHull ?? 100), 45, 100)
      : undefined;
  const startHeat =
    a.startHeat !== undefined || b.startHeat !== undefined
      ? clamp(Math.max(a.startHeat ?? 0, b.startHeat ?? 0), 0, 68)
      : undefined;
  const startTankFrac =
    a.startTankFrac !== undefined || b.startTankFrac !== undefined
      ? clamp(Math.min(a.startTankFrac ?? 1, b.startTankFrac ?? 1), 0.2, 1)
      : undefined;
  const crosswindImpairment = clamp(
    Math.max(a.crosswindImpairment ?? 0, b.crosswindImpairment ?? 0),
    0,
    0.95
  );
  const badges = Array.from(new Set([...(a.badges ?? []), ...(b.badges ?? [])]));
  const barks = a.barks || b.barks ? { ...a.barks, ...b.barks } : undefined;

  return {
    traitDeltas: Object.keys(traitDeltas).length > 0 ? traitDeltas : undefined,
    paceMul: Math.abs(paceMul - 1) > 1e-4 ? paceMul : undefined,
    throttleCap: throttleCap < 0.999 ? throttleCap : undefined,
    mistakeMul: Math.abs(mistakeMul - 1) > 1e-4 ? mistakeMul : undefined,
    startDelaySec: startDelaySec > 1e-4 ? startDelaySec : undefined,
    startHull,
    startHeat,
    startTankFrac,
    condition: mergeCondition(a.condition, b.condition),
    crosswindImpairment: crosswindImpairment > 1e-4 ? crosswindImpairment : undefined,
    yieldToPlayer: Boolean(a.yieldToPlayer || b.yieldToPlayer) || undefined,
    forceMod: b.forceMod ?? a.forceMod,
    barks,
    badges: badges.length > 0 ? badges : undefined,
  };
}

export function cloneRivalModifiers(m: RivalModifiers): RivalModifiers {
  return {
    ...m,
    traitDeltas: m.traitDeltas ? { ...m.traitDeltas } : undefined,
    condition: m.condition ? { ...m.condition } : undefined,
    barks: m.barks ? { ...m.barks } : undefined,
    badges: m.badges ? m.badges.slice() : undefined,
  };
}
