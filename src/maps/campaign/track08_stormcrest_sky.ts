import type { MapDefinition } from '../../types';
import { CourseBuilder } from '../trackCourseHelper';

/** Campaign 8 · Stormcrest Sky Loop: floating causeways between storm towers. */
const built = new CourseBuilder({
  x: 0,
  y: 0,
  z: 0,
  headingDeg: 0,
  canyonWidth: 34,
  wallHeight: 22,
  bankingDeg: 0,
  feature: 'finish_basin',
})
  .straight(675, 4, 0, { canyonWidth: 34, wallHeight: 18, feature: 'normal', checkpointAtEnd: true })
  .straight(756, 5, -8, { canyonWidth: 30, wallHeight: 14, feature: 'bridge_deck' })
  .arc(180, 1688, 12, -30, {
    canyonWidth: 28,
    wallHeight: 16,
    bankingDeg: -10,
    feature: 'spiral_helix',
  })
  .straight(324, 2, 0, { canyonWidth: 30, wallHeight: 16, feature: 'bridge_deck' })
  .fork('fork_glide_switchback', { scaleFwd: 1, scaleLat: 1.35 })
  .straight(128, 1, 0, { canyonWidth: 40, wallHeight: 22, feature: 'normal', checkpointAtEnd: true })
  .straight(527, 3, 0, { canyonWidth: 56, wallHeight: 24, feature: 'split_terrace' })
  .straight(128, 1, 0, { canyonWidth: 34, wallHeight: 18, feature: 'normal', checkpointAtEnd: true })
  .straight(277, 2, 16, { canyonWidth: 30, wallHeight: 16, feature: 'bridge_deck' })
  .arc(90, 338, 4, 6, {
    canyonWidth: 30,
    wallHeight: 18,
    bankingDeg: -10,
    endBankingDeg: -2,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .straight(162, 1, -6, { canyonWidth: 30, wallHeight: 16, feature: 'bridge_deck' })
  .straight(95, 1, 0, { canyonWidth: 28, wallHeight: 14, feature: 'jump_lip' })
  .straight(61, 1, 6, { canyonWidth: 28, wallHeight: 12, feature: 'void_gap', extra: { voidGapLengthM: 49 } })
  .straight(81, 1, -16, { canyonWidth: 32, wallHeight: 18, feature: 'landing_slope' })
  .straight(243, 2, 10, { canyonWidth: 30, wallHeight: 16, feature: 'bridge_deck' })
  .arc(90, 338, 4, 10, {
    canyonWidth: 30,
    wallHeight: 18,
    bankingDeg: -10,
    endBankingDeg: -2,
    feature: 'normal',
  })
  .straight(810, 6, 30, { canyonWidth: 28, wallHeight: 14, feature: 'crosswind_zone' })
  .closeLoopTo(0, 0, 0, 0, 3, { canyonWidth: 34, wallHeight: 18, feature: 'normal', checkpointAtEnd: true })
  .build();

export const CAMPAIGN_08_STORMCREST_SKY: MapDefinition = {
  id: 'campaign_08_stormcrest_sky',
  name: 'Stormcrest Sky Loop',
  subtitle: 'Sky Causeways · Storm Helix · Void Gap',
  description:
    'A causeway loop strung between storm towers: open bridge decks, a descending storm helix, a split terrace, a void-gap leap and a crosswind return. The split is a flying glide against a nitro switchback.',
  playable: true,
  difficulty: 'hard',
  biome: 'skyway',
  isLoop: true,
  laps: 2,
  medalsMs: { gold: 134000, silver: 150000, bronze: 174000 },
  stations: built.stations,
  forks: built.forks,
};
