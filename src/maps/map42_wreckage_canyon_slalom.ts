import type { MapDefinition } from '../types';
import { CourseBuilder } from './trackCourseHelper';

const built = new CourseBuilder({
  x: 0,
  y: 0,
  z: 20,
  headingDeg: 0,
  canyonWidth: 34,
  wallHeight: 26,
  bankingDeg: 0,
  feature: 'normal',
})
  // Fast canyon U-trough opener straightening into Wreckage Slalom
  .arc(-50, 360, 4, -12, {
    canyonWidth: 34,
    wallHeight: 28,
    bankingDeg: 12,
    endBankingDeg: 0,
    feature: 'half_pipe',
    checkpointAtEnd: true,
  })
  // 500m Wreckage Debris Field V2 (6 staggered barriers forcing 5 weaves)
  .arc(20, 500, 5, -10, {
    canyonWidth: 36,
    wallHeight: 26,
    bankingDeg: 0,
    feature: 'debris_field_slalom',
    checkpointAtEnd: true,
  })
  // Flowing banked S-bend rhythm breather
  .arc(65, 240, 2, -6, {
    canyonWidth: 34,
    wallHeight: 26,
    bankingDeg: -14,
    feature: 'normal',
  })
  .arc(-45, 220, 2, -6, {
    canyonWidth: 36,
    wallHeight: 26,
    bankingDeg: 10,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  // Medium-tuned 600m Barrier Hurdle corridor (generous 38m width)
  .arc(-15, 600, 6, -10, {
    canyonWidth: 38,
    wallHeight: 26,
    bankingDeg: 0,
    feature: 'barrier_hurdle',
  })
  // Crisp badlands agility S-exit (Nitro exit punch!)
  .arc(70, 290, 3, -6, {
    canyonWidth: 32,
    wallHeight: 26,
    bankingDeg: -14,
    feature: 'normal',
    checkpointAtStep: 1,
  })
  .arc(-45, 240, 2, -4, {
    canyonWidth: 34,
    wallHeight: 26,
    bankingDeg: 12,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .arc(20, 330, 3, -4, {
    canyonWidth: 36,
    wallHeight: 24,
    feature: 'finish_basin',
  })
  .build();

export const MAP42_WRECKAGE_CANYON_SLALOM: MapDefinition = {
  id: 'map42_wreckage_canyon_slalom',
  name: 'Wreckage Canyon Slalom',
  subtitle: 'Medium • Debris Slalom V2 & Blast-Wall Sprint',
  description:
    'Low-air badlands agility course pairing five mandatory turbine-wreckage weaves with a fast blast-wall hurdle corridor and tight canyon exits.',
  playable: true,
  difficulty: 'medium',
  biome: 'badlands',
  medalsMs: {
    gold: 34000,
    silver: 39500,
    bronze: 83500,
  },
  stations: built.stations,
};
