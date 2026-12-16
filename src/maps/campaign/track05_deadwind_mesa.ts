import type { MapDefinition } from '../../types';
import { CourseBuilder } from '../trackCourseHelper';

/** Campaign 5 · Deadwind Mesa Loop: wind-blasted mesa tops. */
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
  .straight(480, 4, 0, { canyonWidth: 34, wallHeight: 22, feature: 'normal' })
  .straight(560, 5, 6, { canyonWidth: 28, wallHeight: 14, feature: 'crosswind_zone', checkpointAtEnd: true })
  .arc(90, 230, 5, 0, {
    canyonWidth: 24,
    wallHeight: 44,
    bankingDeg: 7,
    feature: 'rim_road',
    checkpointAtEnd: true,
  })
  .fork('fork_cavern_shelf', { mirror: true })
  .straight(250, 2, 0, { canyonWidth: 30, wallHeight: 26, feature: 'normal' })
  .arc(90, 420, 4, 0, {
    canyonWidth: 30,
    wallHeight: 26,
    bankingDeg: -10,
    endBankingDeg: -2,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .straight(120, 1, -16, { canyonWidth: 40, wallHeight: 30, feature: 'kicker_ramp' })
  .straight(120, 1, -20, { canyonWidth: 40, wallHeight: 30, feature: 'kicker_ramp' })
  .straight(400, 4, 6, { canyonWidth: 28, wallHeight: 14, feature: 'crosswind_zone', extra: { windDir: -1 } })
  .straight(640, 6, 6, { canyonWidth: 30, wallHeight: 26, feature: 'normal' })
  .arc(90, 420, 4, 0, {
    canyonWidth: 30,
    wallHeight: 26,
    bankingDeg: -10,
    endBankingDeg: -2,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .straight(360, 4, 0, {
    canyonWidth: 24,
    wallHeight: 44,
    feature: 'cliff_shelf',
    extra: { shelfOpenSide: 'left' },
  })
  .straight(170, 2, 0, { canyonWidth: 32, wallHeight: 24, feature: 'humpback_crest' })
  .straight(560, 5, 12, { canyonWidth: 30, wallHeight: 26, feature: 'normal' })
  .arc(90, 420, 4, 0, {
    canyonWidth: 30,
    wallHeight: 26,
    bankingDeg: -10,
    endBankingDeg: -2,
    feature: 'normal',
  })
  .closeLoopTo(0, 0, 0, 0, 3, { canyonWidth: 34, wallHeight: 22, feature: 'normal', checkpointAtEnd: true })
  .build();

export const CAMPAIGN_05_DEADWIND_MESA: MapDefinition = {
  id: 'campaign_05_deadwind_mesa',
  name: 'Deadwind Mesa Loop',
  subtitle: 'Crosswind Ridge · Rim Road · Cliff Shelf',
  description:
    'A wind-blasted loop across the mesa tops: a long crosswind ridge, a tight rim road, a kicker drop, an open cliff shelf and a humpback crest. The split is a coolant cavern against a stock cliffside shelf.',
  playable: true,
  difficulty: 'hard',
  biome: 'badlands',
  isLoop: true,
  laps: 2,
  medalsMs: { gold: 132000, silver: 148000, bronze: 171500 },
  stations: built.stations,
  forks: built.forks,
};
