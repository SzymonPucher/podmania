import type { MapDefinition } from '../types';
import { CourseBuilder } from './trackCourseHelper';

const built = new CourseBuilder({
  x: 0,
  y: 0,
  z: 0,
  headingDeg: 0,
  canyonWidth: 30,
  wallHeight: 24,
  bankingDeg: 0,
  feature: 'finish_basin',
})
  .straight(80, 1, 0, { canyonWidth: 30, wallHeight: 24, feature: 'normal' })
  .arc(-90, 270, 3, -14, {
    canyonWidth: 46,
    wallHeight: 22,
    bankingDeg: 6,
    endBankingDeg: 0,
    feature: 'ice_sheet',
  })
  .straight(180, 2, 0, {
    canyonWidth: 28,
    wallHeight: 24,
    feature: 'normal',
    checkpointAtStart: true,
  })
  .straight(260, 3, 0, {
    canyonWidth: 13,
    wallHeight: 14,
    feature: 'ice_bridge',
  })
  .straight(180, 2, 0, {
    canyonWidth: 28,
    endWidth: 36,
    wallHeight: 24,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .arc(-110, 260, 5, 0, {
    canyonWidth: 36,
    wallHeight: 24,
    bankingDeg: 0,
    feature: 'split_grip_curve',
  })
  .straight(115, 2, 4, {
    canyonWidth: 28,
    wallHeight: 34,
    feature: 'normal',
  })
  .arc(-85, 270, 3, 20, {
    canyonWidth: 24,
    wallHeight: 44,
    bankingDeg: 7,
    feature: 'rim_road',
    checkpointAtEnd: true,
  })
  .straight(145, 2, 4, {
    canyonWidth: 32,
    wallHeight: 24,
    feature: 'humpback_crest',
  })
  .straight(140, 2, -10, {
    canyonWidth: 32,
    wallHeight: 24,
    feature: 'normal',
  })
  .closeLoopTo(0, 0, 0, -360, 3, {
    canyonWidth: 32,
    endWidth: 30,
    wallHeight: 24,
    bankingDeg: 10,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
    tangentScale: 0.78,
  })
  .build();

export const MAP52_FROSTBITE_RAZOR_LOOP: MapDefinition = {
  id: 'map52_frostbite_razor_loop',
  name: 'Frostbite Razor Loop',
  subtitle: 'Expert • 3-Lap Pure Glacier Ice Circuit',
  description:
    'Razor-sharp subzero championship circuit uniting a black-ice drift lake, collinear 13m glassy ice bridge, flat left split-grip sweeper, climbing rim road, and glacier crest.',
  playable: true,
  difficulty: 'expert',
  biome: 'glacier',
  isLoop: true,
  laps: 3,
  medalsMs: {
    gold: 79500,
    silver: 92000,
    bronze: 210500,
  },
  stations: built.stations,
};
