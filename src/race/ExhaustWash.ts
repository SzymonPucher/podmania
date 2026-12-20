import type { PodTelemetry } from '../types';

/**
 * Exhaust wash: the hot jet behind a racing pod. Rocket pods leave no slipstream to tuck into;
 * following one closely is a bad place to be. Two zones, the same for the player and the rivals:
 * - within 35 m the jet buffets the pod behind (the nose wanders): the warning,
 * - within 15 m it also heats its engines and starves them of thrust.
 * Both grow with the leading pod's forward power and double behind a nitro burn.
 */
export const WASH_RANGE_M = 35;
export const WASH_INNER_M = 15;
/** Right behind the nozzles: the hot zone is at full strength from here on in (m). */
const WASH_FULL_M = 5;
/** Half-width of the jet: at the nozzles, and its spread per metre. */
const WASH_HALF_WIDTH_M = 2.6;
const WASH_SPREAD = 0.11;
/** Pods flying this far above or below the jet are clear of it (m). */
const WASH_HALF_HEIGHT_M = 3.6;
/** Engine heat (%/s) and thrust loss: at the edge of the hot zone, and what is added right behind. */
const WASH_HEAT_EDGE = 8;
const WASH_HEAT_EXTRA = 7;
const WASH_LOSS_EDGE = 0.06;
const WASH_LOSS_EXTRA = 0.04;

export interface ExhaustWash {
  /** Nose wander, 0..1 (about 2 behind nitro). */
  buffet: number;
  /** Heat added to each engine, before the pod's own heat multipliers (%/s). */
  heatPerSec: number;
  /** Share of engine thrust lost, 0..1. */
  powerLoss: number;
}

export function clearWash(w: ExhaustWash): void {
  w.buffet = 0;
  w.heatPerSec = 0;
  w.powerLoss = 0;
}

/** Half-width of the jet `distance` metres behind a pod. */
export function washHalfWidth(distance: number): number {
  return WASH_HALF_WIDTH_M + WASH_SPREAD * distance;
}

/** Strength of a pod's jet: 0 with the engines off, 1 at full power, up to 2 on nitro. */
export function jetStrength(st: PodTelemetry): number {
  const power = (Math.max(0, st.pLeft) + Math.max(0, st.pRight)) * 0.5;
  return Math.min(2, power);
}

function smooth(t: number): number {
  const u = t < 0 ? 0 : t > 1 ? 1 : t;
  return u * u * (3 - 2 * u);
}

/**
 * Raises `out` to the wash pod `by` puts on pod `on`, if that is stronger than what it already
 * holds (the jets of several pods do not add up).
 */
export function addWash(out: ExhaustWash, on: PodTelemetry, by: PodTelemetry): void {
  const dx = by.pos.x - on.pos.x;
  const dz = by.pos.z - on.pos.z;
  if (dx * dx + dz * dz > (WASH_RANGE_M + 8) * (WASH_RANGE_M + 8)) return;
  const strength = jetStrength(by);
  if (strength < 0.05) return;
  // The jet leaves straight back from the pod, wherever it is heading
  const fx = -Math.sin(by.yaw);
  const fz = -Math.cos(by.yaw);
  const behind = dx * fx + dz * fz;
  if (behind <= 0 || behind >= WASH_RANGE_M) return;
  const aside = Math.abs(dx * fz - dz * fx);
  const halfWidth = washHalfWidth(behind);
  const dy = Math.abs(by.pos.y - on.pos.y);
  if (aside >= halfWidth || dy >= WASH_HALF_HEIGHT_M) return;
  // Soft edges: full strength over the middle of the jet
  const inJet =
    strength * smooth((1 - aside / halfWidth) / 0.4) * smooth((1 - dy / WASH_HALF_HEIGHT_M) / 0.4);
  const buffet = inJet * smooth((WASH_RANGE_M - behind) / (WASH_RANGE_M - WASH_INNER_M));
  if (buffet > out.buffet) out.buffet = buffet;
  if (behind >= WASH_INNER_M) return;
  const edge = Math.min(1, WASH_INNER_M - behind);
  const deep = Math.min(1, (WASH_INNER_M - behind) / (WASH_INNER_M - WASH_FULL_M));
  const heat = inJet * edge * (WASH_HEAT_EDGE + WASH_HEAT_EXTRA * deep);
  if (heat > out.heatPerSec) {
    out.heatPerSec = heat;
    out.powerLoss = inJet * edge * (WASH_LOSS_EDGE + WASH_LOSS_EXTRA * deep);
  }
}
