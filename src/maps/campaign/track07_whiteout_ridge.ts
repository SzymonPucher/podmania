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
  .straight(480, 4, 0, { canyonWidth: 34, wallHeight: 22, feature: 'normal' })
  .straight(240, 2, 0, { canyonWidth: 32, wallHeight: 22, feature: 'water_ford' })
  .arc(100, 560, 6, 0, {
    canyonWidth: 44,
    wallHeight: 22,
    bankingDeg: -6,
    endBankingDeg: 0,
    feature: 'ice_sheet',
    checkpointAtEnd: true,
  })
  .straight(150, 2, 0, { canyonWidth: 30, wallHeight: 24, feature: 'normal' })
  .fork('fork_glide_ladder', { mirror: true })
  .straight(200, 2, 0, { canyonWidth: 30, wallHeight: 24, feature: 'normal' })
  .arc(80, 210, 5, 0, {
    canyonWidth: 38,
    wallHeight: 24,
    bankingDeg: 0,
    feature: 'split_grip_curve',
    checkpointAtEnd: true,
  })
  .straight(110, 1, 0, { canyonWidth: 34, wallHeight: 26, feature: 'normal' })
  .straight(120, 1, -16, { canyonWidth: 44, wallHeight: 34, feature: 'kicker_ramp' })
  .straight(120, 1, -20, { canyonWidth: 44, wallHeight: 34, feature: 'kicker_ramp' })
  .straight(170, 2, 0, { canyonWidth: 32, wallHeight: 24, feature: 'humpback_crest' })
  .straight(485, 4, 20, { canyonWidth: 30, wallHeight: 26, feature: 'normal' })
  .arc(90, 470, 5, 0, {
    canyonWidth: 30,
    wallHeight: 26,
    bankingDeg: -10,
    endBankingDeg: -2,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .straight(300, 3, 0, { canyonWidth: 30, wallHeight: 26, feature: 'half_pipe' })
  .straight(110, 1, 0, { canyonWidth: 28, wallHeight: 24, feature: 'normal' })
  .straight(250, 3, 0, { canyonWidth: 12, wallHeight: 14, feature: 'ice_bridge' })
  .straight(110, 1, 0, { canyonWidth: 28, wallHeight: 24, feature: 'normal', checkpointAtEnd: true })
  .straight(440, 4, 20, { canyonWidth: 30, wallHeight: 26, feature: 'normal' })
  .arc(90, 450, 5, 10, {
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
