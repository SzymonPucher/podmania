import type { MapDefinition } from '../types';
import { CourseBuilder } from './trackCourseHelper';

const built = new CourseBuilder({
  x: 0,
  y: 0,
  z: 20,
  headingDeg: 0,
  canyonWidth: 32,
  wallHeight: 24,
  bankingDeg: 0,
  feature: 'normal',
})
  .arc(45, 240, 2, -8, {
    canyonWidth: 32,
    endWidth: 70,
    wallHeight: 22,
    bankingDeg: -10,
    endBankingDeg: 0,
    feature: 'normal',
  })
  // Delta Fan widening 85 -> 165 -> 105m smoothly (prevents exit step pinch with offset!)
  .arc(-30, 340, 3, -5, {
    canyonWidth: 85,
    endWidth: 165,
    wallHeight: 16,
    feature: 'delta_fan',
    extra: { entryOffsetFrac: -0.45, exitOffsetFrac: 0.45 },
  })
  .arc(-20, 220, 2, -3, {
    canyonWidth: 165,
    endWidth: 105,
    wallHeight: 18,
    feature: 'delta_fan',
    extra: { entryOffsetFrac: -0.45, exitOffsetFrac: 0.45 },
  })
  .arc(45, 220, 2, -6, {
    canyonWidth: 85,
    endWidth: 38,
    wallHeight: 24,
    bankingDeg: -12,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  // Island Split widening 105 -> 160 -> 100m smoothly
  .arc(-12, 225, 2, -4, {
    canyonWidth: 105,
    endWidth: 160,
    wallHeight: 16,
    feature: 'island_split',
    extra: { entryOffsetFrac: 0.45, exitOffsetFrac: -0.45 },
  })
  .arc(-13, 225, 2, -4, {
    canyonWidth: 160,
    endWidth: 100,
    wallHeight: 18,
    feature: 'island_split',
    extra: { entryOffsetFrac: 0.45, exitOffsetFrac: -0.45 },
  })
  .arc(60, 210, 2, -4, {
    canyonWidth: 68,
    endWidth: 34,
    wallHeight: 24,
    bankingDeg: -12,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .arc(-40, 140, 2, -4, {
    canyonWidth: 34,
    endWidth: 80,
    wallHeight: 22,
    bankingDeg: 10,
    endBankingDeg: 0,
    feature: 'normal',
  })
  .straight(460, 4, -8, {
    canyonWidth: 165,
    wallHeight: 18,
    endWallHeight: 22,
    feature: 'funnel_narrows',
    extra: { entryOffsetFrac: -0.5, exitOffsetFrac: 0.55 },
  })
  .straight(105, 1, -2, {
    canyonWidth: 24,
    wallHeight: 26,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .arc(55, 270, 3, -6, {
    canyonWidth: 28,
    endWidth: 34,
    wallHeight: 26,
    bankingDeg: -12,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .arc(-20, 300, 3, -4, {
    canyonWidth: 36,
    wallHeight: 22,
    feature: 'finish_basin',
  })
  .build();

export const MAP38_SANDSTONE_FUNNEL: MapDefinition = {
  id: 'map38_sandstone_funnel',
  name: 'Sandstone Funnel Rally',
  subtitle: 'Medium • Off-Axis Wide Arenas & Stone Gate',
  description:
    'High-speed desert rally stepping up wide-track line commitment across off-center delta channels, a spire-topped island mesa, and a boulder-guarded funnel gate.',
  playable: true,
  difficulty: 'medium',
  biome: 'desert',
  medalsMs: {
    gold: 32500,
    silver: 37500,
    bronze: 79500,
  },
  stations: built.stations,
};
