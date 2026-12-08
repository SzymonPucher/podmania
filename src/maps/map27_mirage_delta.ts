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
  .arc(40, 340, 4, -14, {
    canyonWidth: 32,
    wallHeight: 24,
    bankingDeg: -10,
    endBankingDeg: -4,
    feature: 'rock_arch_sequence',
    checkpointAtEnd: true,
  })
  // Delta Fan tapering smoothly from 85 -> 165 -> 105m on last station (matches terrainCatalog!)
  .arc(-30, 360, 3, -5, {
    canyonWidth: 85,
    endWidth: 165,
    wallHeight: 16,
    feature: 'delta_fan',
    extra: { entryOffsetFrac: -0.35, exitOffsetFrac: 0.35 },
  })
  .arc(-15, 220, 2, -3, {
    canyonWidth: 165,
    endWidth: 105,
    wallHeight: 18,
    feature: 'delta_fan',
    extra: { entryOffsetFrac: -0.35, exitOffsetFrac: 0.35 },
  })
  .arc(35, 190, 2, -4, {
    canyonWidth: 85,
    endWidth: 38,
    wallHeight: 22,
    bankingDeg: -8,
    endBankingDeg: -10,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .arc(-40, 240, 3, -4, {
    canyonWidth: 36,
    wallHeight: 22,
    bankingDeg: 8,
    endBankingDeg: 2,
    feature: 'water_ford',
  })
  .arc(30, 280, 3, -6, {
    canyonWidth: 125,
    endWidth: 155,
    wallHeight: 14,
    feature: 'dune_sea',
    extra: { entryOffsetFrac: -0.3, exitOffsetFrac: 0.3 },
  })
  .arc(-30, 280, 2, -6, {
    canyonWidth: 155,
    endWidth: 110,
    wallHeight: 16,
    feature: 'dune_sea',
    extra: { entryOffsetFrac: -0.3, exitOffsetFrac: 0.3 },
  })
  .arc(45, 190, 2, -6, {
    canyonWidth: 80,
    endWidth: 36,
    wallHeight: 24,
    bankingDeg: -10,
    endBankingDeg: -12,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .arc(-50, 340, 3, -8, {
    canyonWidth: 34,
    wallHeight: 24,
    bankingDeg: 12,
    endBankingDeg: 6,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .arc(15, 280, 3, 0, {
    canyonWidth: 36,
    wallHeight: 22,
    feature: 'finish_basin',
  })
  .build();

export const MAP27_MIRAGE_DELTA: MapDefinition = {
  id: 'map27_mirage_delta',
  name: 'Mirage Delta Rally',
  subtitle: 'Easy • Wide-Open Braided Canyon Rally',
  description:
    'Winding Baja desert rally built around off-axis braided gravel channels, a cooling oasis ford, and sweeping sand-dune crest surfing.',
  playable: true,
  difficulty: 'easy',
  biome: 'desert',
  medalsMs: {
    gold: 27000,
    silver: 31500,
    bronze: 63500,
  },
  stations: built.stations,
};
