import * as THREE from 'three';
import type { TrackBuilder } from '../TrackBuilder';
import { lerp, smooth01 } from './trackMath';
import {
  BOWL_RIM_LANE_M,
  bowlArenaSemiAxes,
  CAVE_JUMP_GAP_LEN_M,
  CAVE_JUMP_LIP_H_M,
  CAVE_JUMP_RAMP_LEN_M,
  CAVE_JUMP_RAMP_START_M,
  CHICANE_APRON_HALF_W,
  CHICANE_APRON_PERIOD_M,
  CHICANE_APRON_SWING_M,
  CHICANE_APRON_WALL_HEIGHT_M,
  CORKSCREW_DEFAULT_BANK_DEG,
  funnelWidth,
  gapRampHeight,
  glideValleyHeight,
  isWideOpenFeature,
  KICKER_LIP_HEIGHT_M,
  KICKER_LIP_LENGTH_M,
  kickerRollerHeight,
  OVERHANG_CREST_H_M,
  OVERHANG_CREST_MAX_LEN_M,
  PRECISION_GATE_CLOSE_LEN_M,
  PRECISION_GATE_OPEN_HALF_W,
  PRECISION_GATE_SLIM_LEN_M,
  RIM_ROAD_DEFAULT_BANK_DEG,
} from './featureShapes';

/**
 * Per-slice feature profiles: height offsets, widths and banking of each track element.
 */
export function computeFeatureProfiles(ctx: TrackBuilder): void {
  let i = 0;
  let windSpanIdx = 0;
  while (i < ctx.slices.length) {
    const feat = ctx.slices[i].feature;
    if (ctx.slices[i].variant === 'rim_road' || ctx.slices[i].variant === 'rock_bridge_pair') {
      const variant = ctx.slices[i].variant;
      const start = i;
      while (
        i < ctx.slices.length &&
        ctx.slices[i].feature === feat &&
        ctx.slices[i].variant === variant
      )
        i++;
      const end = i - 1;
      const d0 = ctx.slices[start].distance;
      const d1 = ctx.slices[end].distance;
      if (variant === 'rim_road') {
        // Rim Road: the open drop is on the inside of the bend; the floor tilts toward the rock wall
        let turn = 0;
        for (let k = start; k < end; k++) {
          const a = ctx.slices[k];
          const b = ctx.slices[k + 1];
          turn += b.tangent.x * a.right.x + b.tangent.z * a.right.z;
        }
        const inside = turn >= 0 ? 1 : -1;
        const minBank = THREE.MathUtils.degToRad(3);
        const maxBank = THREE.MathUtils.degToRad(12);
        for (let k = start; k <= end; k++) {
          const sl = ctx.slices[k];
          const given = Math.abs(sl.bankingRad);
          const mag = given >= minBank ? Math.min(given, maxBank) : THREE.MathUtils.degToRad(RIM_ROAD_DEFAULT_BANK_DEG);
          sl.shelfOpenSign = inside;
          sl.bankingRad = inside * mag;
        }
      } else {
        for (let k = start; k <= end; k++) {
          ctx.slices[k].featSpanStart = d0;
          ctx.slices[k].featSpanEnd = d1;
        }
      }
    } else if (feat === 'cliff_drop') {
      const start = i;
      while (i < ctx.slices.length && ctx.slices[i].feature === 'cliff_drop') i++;
      const end = i - 1;
      const cliffTopY = ctx.slices[Math.max(0, start - 1)].center.y;
      for (let k = start; k <= end; k++) {
        ctx.slices[k].center.y = cliffTopY;
      }
    } else if (feat === 'split_terrace') {
      const start = i;
      while (i < ctx.slices.length && ctx.slices[i].feature === 'split_terrace') i++;
      const end = i - 1;
      const span = Math.max(1, end - start);
      for (let k = start; k <= end; k++) {
        const p = (k - start) / span;
        ctx.slices[k].terraceHeight = Math.pow(p, 1.35) * 24.0;
      }
    } else if (feat === 'stepped_cascade') {
      const start = i;
      while (i < ctx.slices.length && ctx.slices[i].feature === 'stepped_cascade') i++;
      const end = i - 1;
      const span = Math.max(1, end - start);
      const y0 = ctx.slices[Math.max(0, start - 1)].center.y;
      const y1 = ctx.slices[Math.min(ctx.slices.length - 1, end + 1)].center.y;
      const numSteps = 4;
      for (let k = start; k <= end; k++) {
        const p = (k - start) / span;
        const stepF = p * numSteps;
        const stepIdx = Math.min(numSteps - 1, Math.floor(stepF));
        const frac = stepF - stepIdx;
        const dropBlend = frac < 0.72 ? 0 : (frac - 0.72) / 0.28;
        const effStep = (stepIdx + dropBlend * dropBlend * (3 - 2 * dropBlend)) / numSteps;
        const targetY = lerp(y0, y1, effStep);
        ctx.slices[k].stepOffset = targetY - ctx.slices[k].center.y;
      }
    } else if (feat === 'tabletop_jump') {
      const start = i;
      while (i < ctx.slices.length && ctx.slices[i].feature === 'tabletop_jump') i++;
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
        ctx.slices[k].stepOffset = h;
      }
    } else if (feat === 'void_gap') {
      const start = i;
      while (i < ctx.slices.length && ctx.slices[i].feature === 'void_gap') i++;
      const end = i - 1;
      const targetLen = ctx.slices[start].voidGapLengthM;
      if (targetLen !== undefined && targetLen > 0) {
        const takeoffDist = ctx.slices[Math.max(0, start - 1)].distance;
        for (let k = start; k <= end; k++) {
          const nextDist = ctx.slices[Math.min(ctx.slices.length - 1, k + 1)].distance;
          if (nextDist - takeoffDist > targetLen + 0.5 && k > start) {
            ctx.slices[k].feature = 'landing_slope';
          }
        }
      }
    } else if (feat === 'banked_corkscrew') {
      // Banked Corkscrew: whatever sign the stations give, the floor always tilts toward the
      // inside of the spiral (outer edge high, inner edge low). |bankingDeg| sets the angle.
      const start = i;
      while (i < ctx.slices.length && ctx.slices[i].feature === 'banked_corkscrew') i++;
      const end = i - 1;
      let turn = 0;
      for (let k = start; k < end; k++) {
        const a = ctx.slices[k];
        const b = ctx.slices[k + 1];
        turn += b.tangent.x * a.right.x + b.tangent.z * a.right.z;
      }
      // +1 = spiral turns toward +right, so +right is the inside and must be the low side
      const inside = turn >= 0 ? 1 : -1;
      const fallback = THREE.MathUtils.degToRad(CORKSCREW_DEFAULT_BANK_DEG);
      for (let k = start; k <= end; k++) {
        const sl = ctx.slices[k];
        const mag = Math.abs(sl.bankingRad) > THREE.MathUtils.degToRad(5) ? Math.abs(sl.bankingRad) : fallback;
        sl.bankingRad = -inside * mag;
      }
    } else if (feat === 'crosswind_zone') {
      const start = i;
      while (i < ctx.slices.length && ctx.slices[i].feature === 'crosswind_zone') i++;
      const end = i - 1;
      const explicitDir = ctx.slices[start].windDir;
      const dir = explicitDir !== undefined ? Math.sign(explicitDir) || 1 : windSpanIdx % 2 === 0 ? 1 : -1;
      windSpanIdx++;
      for (let k = start; k <= end; k++) {
        ctx.slices[k].windDir = ctx.slices[k].windDir ?? dir;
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
      while (i < ctx.slices.length && ctx.slices[i].feature === feat) i++;
      const end = i - 1;
      const d0 = ctx.slices[start].distance;
      const d1 = ctx.slices[end].distance;
      const len = Math.max(1, d1 - d0);
      let turnSign = 1;
      if (feat === 'split_grip_curve' || feat === 'magma_wall_bend') {
        let turn = 0;
        for (let k = start; k < end; k++) {
          const a = ctx.slices[k];
          const b = ctx.slices[k + 1];
          turn += b.tangent.x * a.right.x + b.tangent.z * a.right.z;
        }
        turnSign = turn >= 0 ? 1 : -1;
      }
      const overhangCrestLen = Math.min(OVERHANG_CREST_MAX_LEN_M, len * 0.48);
      const precisionSlimStart = Math.max(d0 + PRECISION_GATE_CLOSE_LEN_M + 20, d1 - PRECISION_GATE_SLIM_LEN_M);
      const precisionCloseStart = precisionSlimStart - PRECISION_GATE_CLOSE_LEN_M;
      const entryOff = THREE.MathUtils.clamp(ctx.slices[start].entryOffsetFrac ?? 0, -0.85, 0.85);
      const exitOff = THREE.MathUtils.clamp(ctx.slices[start].exitOffsetFrac ?? 0, -0.85, 0.85);
      const refNarrowW = Math.min(
        36,
        start > 0 ? ctx.slices[start - 1].canyonWidth : 30,
        end + 1 < ctx.slices.length ? ctx.slices[end + 1].canyonWidth : 30
      );
      for (let k = start; k <= end; k++) {
        const sl = ctx.slices[k];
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
              const u = Math.min(1, (x - CAVE_JUMP_RAMP_START_M) / Math.max(1, CAVE_JUMP_RAMP_LEN_M - ctx.sliceStepM));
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
        for (let k = end + 1; k < ctx.slices.length && ctx.slices[k].distance - d1 <= 90; k++) {
          if (ctx.slices[k].canyonWidth < minSeen) {
            minSeen = ctx.slices[k].canyonWidth;
            minIdx = k;
          }
        }
        if (Number.isFinite(minSeen)) nextW = minSeen;
        const openSpanM = 18;
        for (let k = end + 1; k < ctx.slices.length; k++) {
          const sl = ctx.slices[k];
          const after = sl.distance - d1;
          if (k > minIdx && after > openSpanM) break;
          const tOpen = smooth01(after / openSpanM);
          const targetW = k <= minIdx ? lerp(slimW, nextW, tOpen) : lerp(slimW, sl.canyonWidth, tOpen);
          sl.canyonWidth = Math.min(sl.canyonWidth, targetW);
        }
      }
    } else if (isWideOpenFeature(feat)) {
      const start = i;
      while (i < ctx.slices.length && ctx.slices[i].feature === feat) i++;
      const end = i - 1;
      const d0 = ctx.slices[start].distance;
      const d1 = ctx.slices[end].distance;
      const len = Math.max(1, d1 - d0);
      const { rz: bowlRz } = bowlArenaSemiAxes(len);
      const entryOff = THREE.MathUtils.clamp(ctx.slices[start].entryOffsetFrac ?? 0, -0.85, 0.85);
      const exitOff = THREE.MathUtils.clamp(ctx.slices[start].exitOffsetFrac ?? 0, -0.85, 0.85);
      const refNarrowW = Math.min(
        36,
        start > 0 ? ctx.slices[start - 1].canyonWidth : 30,
        end + 1 < ctx.slices.length ? ctx.slices[end + 1].canyonWidth : 30
      );
      for (let k = start; k <= end; k++) {
        const sl = ctx.slices[k];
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
        const gateW = ctx.slices[end].canyonWidth;
        for (let k = end + 1; k < ctx.slices.length; k++) {
          const sl = ctx.slices[k];
          const t = (sl.distance - d1) / 70;
          if (t >= 1) break;
          sl.canyonWidth = Math.min(sl.canyonWidth, lerp(gateW, sl.canyonWidth, smooth01(t)));
        }
      }
    } else if (feat === 'kicker_rollers' || feat === 'glide_valley' || feat === 'gap_ramp') {
      // Split-route span profiles (heights relative to the straight line between the span ends)
      const start = i;
      while (i < ctx.slices.length && ctx.slices[i].feature === feat) i++;
      const end = i - 1;
      const d0 = ctx.slices[start].distance;
      const d1 = ctx.slices[end].distance;
      const len = Math.max(1, d1 - d0);
      const y0 = ctx.slices[Math.max(0, start - 1)].center.y;
      const y1 = ctx.slices[Math.min(ctx.slices.length - 1, end + 1)].center.y;
      for (let k = start; k <= end; k++) {
        const sl = ctx.slices[k];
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
      while (i < ctx.slices.length && ctx.slices[i].feature === 'kicker_ramp') i++;
      const end = i - 1;
      const d0 = ctx.slices[start].distance;
      for (let k = start; k <= end; k++) {
        const x = ctx.slices[k].distance - d0;
        ctx.slices[k].kickerX = x;
        if (x <= KICKER_LIP_LENGTH_M) {
          const u = x / KICKER_LIP_LENGTH_M;
          // Concave ski-jump lip: gentle entry, steepest at the takeoff edge (~19°)
          ctx.slices[k].stepOffset = u * u * KICKER_LIP_HEIGHT_M;
        } else {
          ctx.slices[k].stepOffset = 0;
        }
      }
    } else {
      i++;
    }
  }
}
