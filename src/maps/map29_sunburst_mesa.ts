import type { MapDefinition } from '../types';
import { CourseBuilder } from './trackCourseHelper';

const built = new CourseBuilder({
  x: 0,
  y: 0,
  z: 20,
  headingDeg: 0,
  canyonWidth: 32,
  wallHeight: 28,
  bankingDeg: 0,
  feature: 'normal',
})
  .arc(45, 420, 4, -16, {
    canyonWidth: 30,
    wallHeight: 28,
    bankingDeg: -10,
    endBankingDeg: -4,
    feature: 'cave',
    checkpointAtEnd: true,
  })
  .arc(-35, 180, 2, -4, {
    canyonWidth: 36,
    endWidth: 72,
    wallHeight: 24,
    bankingDeg: 8,
    endBankingDeg: 0,
    feature: 'normal',
  })
  // Island Split widening 105 -> 160 -> 100m smoothly
  .arc(10, 225, 2, -5, {
    canyonWidth: 105,
    endWidth: 160,
    wallHeight: 16,
    feature: 'island_split',
    extra: { entryOffsetFrac: 0.35, exitOffsetFrac: -0.35 },
  })
  .arc(10, 225, 2, -5, {
    canyonWidth: 160,
    endWidth: 100,
    wallHeight: 18,
    feature: 'island_split',
    extra: { entryOffsetFrac: 0.35, exitOffsetFrac: -0.35 },
  })
  .arc(55, 220, 2, -6, {
    canyonWidth: 70,
    endWidth: 36,
    wallHeight: 26,
    bankingDeg: -12,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .arc(-35, 130, 2, -2, {
    canyonWidth: 36,
    endWidth: 52,
    wallHeight: 24,
    bankingDeg: 8,
    endBankingDeg: 0,
    feature: 'normal',
  })
  .straight(460, 4, -6, {
    canyonWidth: 64,
    wallHeight: 22,
    feature: 'bowl_arena',
    extra: { entryOffsetFrac: -0.35, exitOffsetFrac: 0.35 },
  })
  .arc(65, 280, 3, -8, {
    canyonWidth: 36,
    wallHeight: 26,
    bankingDeg: -12,
    feature: 'normal',
    checkpointAtStep: 1,
  })
  .arc(-45, 240, 2, -6, {
    canyonWidth: 34,
    wallHeight: 24,
    bankingDeg: 10,
    endBankingDeg: 4,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .arc(-20, 320, 3, 0, {
    canyonWidth: 36,
    wallHeight: 22,
    feature: 'finish_basin',
  })
  .build();

export const MAP29_SUNBURST_MESA: MapDefinition = {
  id: 'map29_sunburst_mesa',
  name: 'Sunburst Mesa Arena',
  subtitle: 'Crystal Mesa & Tight-Rim Bowl',
  description:
    'Choice-driven geode canyon pairing curved approaches into a spire-topped mesa island split and an off-axis tight-rim boulder bowl.',
  playable: true,
  difficulty: 'easy',
  sculptedWalls: true,
  biome: 'desert_geode',
  medalsMs: {
    gold: 27500,
    silver: 31500,
    bronze: 63000,
  },
  stations: built.stations,
};
