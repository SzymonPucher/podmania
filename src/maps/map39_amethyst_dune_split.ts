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
  .arc(-45, 414, 4, -12, {
    canyonWidth: 28,
    wallHeight: 28,
    bankingDeg: 10,
    endBankingDeg: 0,
    feature: 'cave',
    checkpointAtEnd: true,
  })
  // Dune Sea widening 120 -> 155 -> 115m smoothly into wide canyon taper
  .arc(30, 345, 3, -6, {
    canyonWidth: 120,
    endWidth: 155,
    wallHeight: 14,
    feature: 'dune_sea',
    extra: { entryOffsetFrac: -0.35, exitOffsetFrac: 0.3 },
  })
  .arc(25, 276, 2, -4, {
    canyonWidth: 155,
    endWidth: 115,
    wallHeight: 16,
    feature: 'dune_sea',
    extra: { entryOffsetFrac: -0.35, exitOffsetFrac: 0.3 },
  })
  .straight(184, 2, -2, {
    canyonWidth: 115,
    endWidth: 38,
    wallHeight: 24,
    feature: 'normal',
  })
  .arc(-30, 253, 2, -2, {
    canyonWidth: 36,
    endWidth: 28,
    wallHeight: 26,
    bankingDeg: 12,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .fork('fork_switchback_kickers', { scaleFwd: 0.85, scaleLat: 1.15 })
  .arc(55, 288, 2, -12, {
    canyonWidth: 32,
    wallHeight: 26,
    bankingDeg: -14,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  // Level-rim 12m V-gully Compression Dip before sweeping finish
  .straight(178, 2, 0, {
    canyonWidth: 32,
    wallHeight: 26,
    feature: 'compression_dip',
  })
  .arc(-50, 322, 3, -10, {
    canyonWidth: 32,
    wallHeight: 24,
    bankingDeg: 12,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .straight(311, 3, -4, {
    canyonWidth: 36,
    wallHeight: 22,
    feature: 'finish_basin',
  })
  .build();

export const MAP39_AMETHYST_DUNE_SPLIT: MapDefinition = {
  id: 'map39_amethyst_dune_split',
  name: 'Amethyst Dune Split',
  subtitle: 'Crest Dunes & Switchback-Kicker Duel',
  description:
    'Crystal-geode canyon pairing sharp off-axis dune-crest surfing with a high-stakes Nitro climbing switchback versus Stock kicker-roller split.',
  playable: true,
  difficulty: 'medium',
  biome: 'desert_geode',
  medalsMs: {
    gold: 34500,
    silver: 40000,
    bronze: 84500,
  },
  stations: built.stations,
  forks: built.forks,
};
