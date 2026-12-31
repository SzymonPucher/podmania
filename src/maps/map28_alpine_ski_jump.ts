import type { MapDefinition } from '../types';
import { CourseBuilder } from './trackCourseHelper';

const built = new CourseBuilder({
  x: 0,
  y: 0,
  z: 20,
  headingDeg: 0,
  canyonWidth: 34,
  wallHeight: 26,
  bankingDeg: 0,
  feature: 'normal',
})
  .arc(-45, 220, 2, -10, {
    canyonWidth: 34,
    wallHeight: 26,
    bankingDeg: 10,
    endBankingDeg: 4,
    feature: 'normal',
  })
  .straight(100, 1, -4, {
    canyonWidth: 40,
    wallHeight: 30,
    feature: 'normal',
  })
  // Jump #1: Olympic ski-jump matched catch slope (-18 -> -30 -> -30 -> -30 -> -24 -> -18 -> -10m)
  // Extended so even full-throttle Nitro launches land cleanly on the matched catch slope without overshooting.
  .straight(95, 1, -18, { canyonWidth: 44, wallHeight: 34, feature: 'kicker_ramp' })
  .straight(95, 1, -30, { canyonWidth: 44, wallHeight: 36, feature: 'kicker_ramp' })
  .straight(95, 1, -30, { canyonWidth: 44, wallHeight: 36, feature: 'kicker_ramp' })
  .straight(95, 1, -30, { canyonWidth: 44, wallHeight: 36, feature: 'kicker_ramp' })
  .straight(95, 1, -24, { canyonWidth: 44, wallHeight: 34, feature: 'kicker_ramp' })
  .straight(95, 1, -18, { canyonWidth: 44, wallHeight: 32, feature: 'kicker_ramp' })
  .straight(95, 1, -10, { canyonWidth: 44, wallHeight: 30, feature: 'normal' })
  .straight(120, 1, -4, {
    canyonWidth: 38,
    endWidth: 36,
    wallHeight: 28,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .arc(50, 150, 2, -2, {
    canyonWidth: 36,
    wallHeight: 26,
    bankingDeg: -10,
    endBankingDeg: -4,
    feature: 'normal',
  })
  .arc(-30, 440, 4, -4, {
    canyonWidth: 36,
    wallHeight: 26,
    bankingDeg: 4,
    feature: 'kicker_rollers',
  })
  .straight(95, 1, 0, {
    canyonWidth: 34,
    wallHeight: 26,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .arc(-65, 210, 2, -2, {
    canyonWidth: 36,
    wallHeight: 26,
    bankingDeg: 14,
    endBankingDeg: 4,
    feature: 'normal',
  })
  .straight(160, 2, 0, {
    canyonWidth: 38,
    wallHeight: 26,
    feature: 'humpback_crest',
  })
  .straight(105, 1, -2, {
    canyonWidth: 40,
    wallHeight: 28,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  // Finale Alpine Plateau Jump & Sweeping Stadium Sprint (keeps Easy 100% no-flare survivable!)
  .straight(220, 2, -6, { canyonWidth: 38, wallHeight: 28, feature: 'tabletop_jump' })
  .arc(35, 210, 2, -12, {
    canyonWidth: 38,
    endWidth: 36,
    wallHeight: 26,
    bankingDeg: -8,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .straight(260, 3, -6, {
    canyonWidth: 36,
    wallHeight: 24,
    feature: 'finish_basin',
  })
  .build();

export const MAP28_ALPINE_SKI_JUMP: MapDefinition = {
  id: 'map28_alpine_ski_jump',
  name: 'Alpine Ski Jump',
  subtitle: 'Glacial Airtime & Rhythm Descent',
  description:
    'Winding glacier mountainside descent built around progressive no-flare-safe ski jumps, snowcross kicker rollers, and a smooth compression gully.',
  playable: true,
  difficulty: 'easy',
  sculptedWalls: true,
  biome: 'glacier',
  medalsMs: {
    gold: 24000,
    silver: 27500,
    bronze: 55000,
  },
  stations: built.stations,
};
