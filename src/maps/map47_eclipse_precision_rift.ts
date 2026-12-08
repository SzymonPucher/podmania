import type { MapDefinition } from '../types';
import { CourseBuilder } from './trackCourseHelper';

const built = new CourseBuilder({
  x: 0,
  y: 0,
  z: 20,
  headingDeg: 0,
  canyonWidth: 32,
  wallHeight: 26,
  bankingDeg: 0,
  feature: 'normal',
})
  // Well-lit 200m straight sighting approach into Sector 1 Precision Narrows (~1.8s read!)
  .arc(12, 90, 1, -2, { canyonWidth: 32, wallHeight: 26, feature: 'normal' })
  .straight(200, 2, -4, {
    canyonWidth: 32,
    wallHeight: 26,
    feature: 'normal',
    checkpointAtStep: 1,
  })
  // Sector 1 Gate: Precision Narrows (140m -> 6.2m slim throat, NO CP inside)
  .straight(400, 4, -8, {
    canyonWidth: 140,
    wallHeight: 26,
    feature: 'precision_gate',
    extra: { entryOffsetFrac: -0.45, exitOffsetFrac: 0.45 },
  })
  // 140m clean normal exhale + sweeping bend into Lunar Craters breather
  .straight(140, 2, -4, {
    canyonWidth: 30,
    wallHeight: 26,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .arc(-60, 180, 2, -6, {
    canyonWidth: 36,
    endWidth: 58,
    wallHeight: 26,
    bankingDeg: 14,
    endBankingDeg: 0,
    feature: 'normal',
  })
  .arc(65, 480, 4, -10, {
    canyonWidth: 62,
    wallHeight: 26,
    feature: 'lunar_craters',
  })
  // Taper + 115m straight sighting approach into Rock Bridge Pair
  .arc(-40, 120, 1, -2, {
    canyonWidth: 44,
    endWidth: 28,
    wallHeight: 24,
    bankingDeg: 8,
    endBankingDeg: 0,
    feature: 'normal',
  })
  .straight(115, 1, -2, {
    canyonWidth: 28,
    wallHeight: 24,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  // 1,000m Twin Void Spans (5 deterministic randomized broken/intact segments, NO CP inside)
  .arc(20, 1000, 10, -14, {
    canyonWidth: 28,
    wallHeight: 22,
    feature: 'rock_bridge_pair',
  })
  // Banked starlit sweeper to finish
  .arc(50, 220, 2, -6, {
    canyonWidth: 32,
    wallHeight: 24,
    bankingDeg: -12,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtStart: true,
  })
  .straight(260, 3, -6, {
    canyonWidth: 36,
    wallHeight: 24,
    feature: 'finish_basin',
  })
  .build();

export const MAP47_ECLIPSE_PRECISION_RIFT: MapDefinition = {
  id: 'map47_eclipse_precision_rift',
  name: 'Eclipse Precision Rift',
  subtitle: 'Hard • Precision Narrows & Twin Void Spans',
  description:
    'Midnight Starlight precision challenge opening with a well-lit 6.2m canyon narrows, flowing through lunar crater ridges into a 1km twin rock-bridge abyss crossing.',
  playable: true,
  difficulty: 'hard',
  biome: 'starlight',
  medalsMs: {
    gold: 38000,
    silver: 44000,
    bronze: 97000,
  },
  stations: built.stations,
};
