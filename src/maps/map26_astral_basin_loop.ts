import type { MapDefinition } from '../types';
import { CourseBuilder } from './trackCourseHelper';

const built = new CourseBuilder({
  x: 0,
  y: 0,
  z: 0,
  headingDeg: 0,
  canyonWidth: 34,
  wallHeight: 24,
  bankingDeg: 0,
  feature: 'finish_basin',
})
  .straight(85, 1, 0, { canyonWidth: 34, wallHeight: 24, feature: 'normal' })
  .arc(-75, 480, 5, 18, {
    canyonWidth: 36,
    wallHeight: 26,
    bankingDeg: 6,
    feature: 'ion_conduit',
  })
  .arc(-15, 85, 1, 2, {
    canyonWidth: 34,
    wallHeight: 28,
    bankingDeg: 8,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .arc(-115, 310, 3, 2, {
    canyonWidth: 34,
    wallHeight: 28,
    bankingDeg: 14,
    feature: 'half_pipe',
  })
  .arc(20, 145, 2, -18, {
    canyonWidth: 38,
    endWidth: 58,
    wallHeight: 26,
    bankingDeg: -6,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtStart: true,
  })
  .arc(-35, 410, 4, -6, {
    canyonWidth: 62,
    wallHeight: 26,
    feature: 'lunar_craters',
  })
  .arc(-25, 100, 1, 0, {
    canyonWidth: 44,
    endWidth: 36,
    wallHeight: 26,
    bankingDeg: 8,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .closeLoopTo(0, 0, 0, -360, 4, {
    canyonWidth: 36,
    endWidth: 34,
    wallHeight: 24,
    bankingDeg: 10,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
    tangentScale: 0.78,
  })
  .build();

export const MAP26_ASTRAL_BASIN_LOOP: MapDefinition = {
  id: 'map26_astral_basin_loop',
  name: 'Astral Basin Circuit',
  subtitle: '3-Lap Starlight Ion Flow Loop',
  description:
    'Counter-clockwise midnight circuit uniting a climbing 500 km/h ion conduit rail, a sweeping starlight half-pipe, and rim-surfing lunar craters.',
  playable: true,
  difficulty: 'easy',
  sculptedWalls: true,
  biome: 'starlight',
  isLoop: true,
  laps: 3,
  medalsMs: {
    gold: 65000,
    silver: 74500,
    bronze: 149000,
  },
  stations: built.stations,
};
