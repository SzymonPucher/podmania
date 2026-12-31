import type { TrackBuilder } from '../TrackBuilder';
import { smooth01 } from './trackMath';

/** Long openings at scenic overlooks, shorter irregular pinches in between.
 * Width changes are symmetric so the authored racing line never moves. */
const openings = {
  desert: [.19, .54, .83],
  volcanic: [.16, .37, .88],
  glacier: [.35, .59, .87],
  desert_geode: [.21, .46, .78],
  badlands: [.13, .43, .73],
  skyway: [.23, .42, .83],
  starlight: [.12, .45, .87],
};

export function shapeCorridor(ctx: TrackBuilder): void {
  const { slices, biome, totalLength } = ctx;
  const last = slices.length - 1;
  // Protect obstacles, forks, bowls, half pipes and jump takeoffs whose
  // geometry uses normalized lateral position. Ease in well before each.
  let funnelExit = false;
  const clearance = slices.map((s, i) => {
    // Preserve the line from a squeeze onto an open takeoff deck. Moving
    // either edge here changes the run-up to the next jump.
    if (s.feature !== 'bridge_deck') funnelExit = s.feature === 'funnel_squeeze';
    if (funnelExit) return 0;
    const feature = s.variant ?? s.feature;
    const free = ['normal', 'bridge_deck', 'rock_arch_sequence', 'double_apex',
      'water_ford', 'cave', 'finish_basin',
      'sand_dunes', 'compression_dip', 'humpback_crest'].includes(feature)
      || (feature === 'kicker_ramp' && (s.kickerX ?? 0) > 85);
    return free ? Math.min(i, last - i) * ctx.sliceStepM : 0;
  });
  for (let i = 1; i <= last; i++) clearance[i] = Math.min(clearance[i], clearance[i-1] + ctx.sliceStepM);
  for (let i = last - 1; i >= 0; i--) clearance[i] = Math.min(clearance[i], clearance[i+1] + ctx.sliceStepM);

  let landing = -Infinity;
  for (let i = 1; i < last; i++) {
    const s = slices[i];
    const t = s.distance;
    const a = slices[Math.max(0, i - 6)].tangent;
    const b = slices[Math.min(last, i + 6)].tangent;
    const bend = smooth01(Math.hypot(a.x - b.x, a.z - b.z) / .24);
    const opening = Math.max(...openings[biome].map(f => smooth01(1 - Math.abs(t - f * totalLength) / 135)));
    const drift = .048 * Math.sin(t / 37) + .032 * Math.sin(t / 15 + 1.7) + .016 * Math.cos(t / 8);
    const scale = .745 + .14 * bend + .37 * opening + drift;
    // A pod can still be airborne well beyond the tabletop. Leave the full
    // catch area on open bridges before easing into the next pinch.
    if (s.feature === 'tabletop_jump') landing = t;
    const catchWidth = s.feature === 'bridge_deck'
      ? s.canyonWidth * (1 - smooth01((t - landing - 165) / 85)) : 0;
    const target = Math.max(21, catchWidth, s.canyonWidth * scale);
    s.canyonWidth += (target - s.canyonWidth) * smooth01((clearance[i] - 8) / 70);
  }
  for (const cp of ctx.checkpoints) {
    const row = slices[Math.round(cp.distance / ctx.sliceStepM)];
    cp.canyonWidth = row.canyonWidth;
  }
}
