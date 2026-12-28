import type { MapDefinition } from '../types';
import { CourseBuilder } from './trackCourseHelper';

const built = new CourseBuilder({
  x: 0,
  y: 0,
  z: 0,
  headingDeg: 0,
  canyonWidth: 32,
  wallHeight: 24,
  bankingDeg: 0,
  feature: 'finish_basin',
})
  .straight(99, 1, -2, { canyonWidth: 32, wallHeight: 26, feature: 'normal' })
  .straight(302, 3, -6, { canyonWidth: 30, wallHeight: 28, feature: 'pinch_chicane' })
  .arc(180, 418, 4, 16, {
    canyonWidth: 32,
    wallHeight: 26,
    bankingDeg: -14,
    endBankingDeg: -4,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .fork('fork_gauntlet_bypass', { scaleFwd: 0.86, scaleLat: 1.16, mirror: true })
  .arc(90, 244, 2, -2, {
    canyonWidth: 32,
    wallHeight: 26,
    bankingDeg: -12,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .straight(186, 2, 2, {
    canyonWidth: 32,
    wallHeight: 24,
    feature: 'tabletop_jump',
  })
  .closeLoopTo(0, 0, 0, 360, 3, {
    canyonWidth: 32,
    wallHeight: 24,
    bankingDeg: -10,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
    tangentScale: 0.78,
  })
  .build();

export const MAP36_SCRAPYARD_SPLIT_LOOP: MapDefinition = {
  id: 'map36_scrapyard_split_loop',
  name: 'Scrapyard Split Circuit',
  subtitle: '3-Lap Risk-Reward Hurdle Loop',
  description:
    'Clockwise badlands circuit with a live per-lap split-route call: thread the crimson blast-wall hurdle gauntlet for speed or bail onto the safe lime water sweep to cool and survive.',
  playable: true,
  difficulty: 'medium',
  biome: 'badlands',
  isLoop: true,
  laps: 3,
  medalsMs: {
    gold: 96000,
    silver: 111500,
    bronze: 235000,
  },
  stations: built.stations,
  forks: built.forks,
};
