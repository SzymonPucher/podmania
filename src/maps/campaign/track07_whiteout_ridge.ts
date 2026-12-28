import type { MapDefinition } from '../../types';
import { CourseBuilder } from '../trackCourseHelper';

/** Campaign 7 · Whiteout Ridge Loop: a blizzard-swept glacier. */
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
  .straight(648, 4, 0, { canyonWidth: 34, wallHeight: 22, feature: 'normal' })
  .straight(324, 2, 0, { canyonWidth: 32, wallHeight: 22, feature: 'water_ford' })
  .arc(100, 756, 6, 0, {
    canyonWidth: 44,
    wallHeight: 22,
    bankingDeg: -6,
    endBankingDeg: 0,
    feature: 'ice_sheet',
    checkpointAtEnd: true,
  })
  .straight(203, 2, 0, { canyonWidth: 30, wallHeight: 24, feature: 'normal' })
  .fork('fork_glide_ladder', { scaleFwd: 1, scaleLat: 1.35, mirror: true })
  .straight(270, 2, 0, { canyonWidth: 30, wallHeight: 24, feature: 'normal' })
  .arc(80, 284, 5, 0, {
    canyonWidth: 38,
    wallHeight: 24,
    bankingDeg: 0,
    feature: 'split_grip_curve',
    checkpointAtEnd: true,
  })
  .straight(149, 1, 0, { canyonWidth: 34, wallHeight: 26, feature: 'normal' })
  .straight(162, 1, -16, { canyonWidth: 44, wallHeight: 34, feature: 'kicker_ramp' })
  .straight(162, 1, -20, { canyonWidth: 44, wallHeight: 34, feature: 'kicker_ramp' })
  .straight(110, 1, 0, { canyonWidth: 38, wallHeight: 28, feature: 'normal' })
  .straight(230, 2, 0, { canyonWidth: 32, wallHeight: 24, feature: 'humpback_crest' })
  .straight(545, 4, 20, { canyonWidth: 30, wallHeight: 26, feature: 'normal' })
  .arc(90, 635, 5, 0, {
    canyonWidth: 30,
    wallHeight: 26,
    bankingDeg: -10,
    endBankingDeg: -2,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .straight(405, 3, 0, { canyonWidth: 30, wallHeight: 26, feature: 'half_pipe' })
  .straight(149, 1, 0, { canyonWidth: 28, wallHeight: 24, feature: 'normal' })
  .straight(338, 3, 0, { canyonWidth: 12, wallHeight: 14, feature: 'ice_bridge' })
  .straight(149, 1, 0, { canyonWidth: 28, wallHeight: 24, feature: 'normal', checkpointAtEnd: true })
  .straight(594, 4, 20, { canyonWidth: 30, wallHeight: 26, feature: 'normal' })
  .arc(90, 608, 5, 10, {
    canyonWidth: 30,
    wallHeight: 26,
    bankingDeg: -10,
    endBankingDeg: -2,
    feature: 'normal',
  })
  .closeLoopTo(0, 0, 0, 0, 3, { canyonWidth: 34, wallHeight: 22, feature: 'normal', checkpointAtEnd: true })
  .build();

export const CAMPAIGN_07_WHITEOUT_RIDGE: MapDefinition = {
  id: 'campaign_07_whiteout_ridge',
  name: 'Whiteout Ridge Loop',
  subtitle: 'Black Ice · Ski-Jump Kicker · Ice Bridge',
  description:
    'A blizzard loop over the glacier: a meltwater ford, a black-ice sweeper, a split-grip corner, a ski-jump kicker, a glacial half-pipe and a narrow ice bridge. The split is a flying glide valley against a stock cascade ladder.',
  playable: true,
  difficulty: 'hard',
  biome: 'glacier',
  isLoop: true,
  laps: 2,
  medalsMs: { gold: 136000, silver: 152500, bronze: 177000 },
  stations: built.stations,
  forks: built.forks,
};
