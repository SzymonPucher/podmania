import type { MapDefinition } from '../types';
import { CourseBuilder } from './trackCourseHelper';

const built = new CourseBuilder({
  x: 0,
  y: 0,
  z: 0,
  headingDeg: 0,
  canyonWidth: 36,
  wallHeight: 22,
  bankingDeg: 0,
  feature: 'finish_basin',
})
  .arc(20, 95, 1, -4, { canyonWidth: 40, wallHeight: 22, bankingDeg: -4, feature: 'normal' })
  .arc(115, 340, 4, -8, {
    canyonWidth: 48,
    wallHeight: 22,
    bankingDeg: -6,
    feature: 'ice_sheet',
  })
  .arc(-20, 185, 2, 16, {
    canyonWidth: 38,
    wallHeight: 24,
    bankingDeg: 6,
    endBankingDeg: 0,
    feature: 'water_ford',
    checkpointAtStart: true,
  })
  .straight(155, 2, 4, {
    canyonWidth: 38,
    wallHeight: 24,
    feature: 'humpback_crest',
  })
  .straight(165, 2, -14, {
    canyonWidth: 42,
    wallHeight: 24,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .arc(140, 350, 4, 4, {
    canyonWidth: 50,
    wallHeight: 22,
    bankingDeg: -8,
    feature: 'ice_sheet',
  })
  .arc(15, 90, 1, 2, {
    canyonWidth: 40,
    wallHeight: 22,
    bankingDeg: -6,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .closeLoopTo(0, 0, 0, 360, 4, {
    canyonWidth: 38,
    endWidth: 36,
    wallHeight: 22,
    bankingDeg: -10,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
    tangentScale: 0.78,
  })
  .build();

export const MAP30_FROSTED_TARN_LOOP: MapDefinition = {
  id: 'map30_frosted_tarn_loop',
  name: 'Frosted Tarn Circuit',
  subtitle: 'Easy • 3-Lap Black-Ice Drift Loop',
  description:
    'Clockwise glacier circuit introducing wide, forgiving 0.35x-grip black-ice drift turns linked by a climbing meltwater creek and floaty ridge crest.',
  playable: true,
  difficulty: 'easy',
  biome: 'glacier',
  isLoop: true,
  laps: 3,
  medalsMs: {
    gold: 76000,
    silver: 88000,
    bronze: 178500,
  },
  stations: built.stations,
};
