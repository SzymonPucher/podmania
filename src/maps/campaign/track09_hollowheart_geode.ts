import type { MapDefinition } from '../../types';
import { CourseBuilder } from '../trackCourseHelper';

/** Campaign 9 · Hollowheart Geode Circuit: subterranean crystal caverns. */
const built = new CourseBuilder({
  x: 0,
  y: 0,
  z: 0,
  headingDeg: 0,
  canyonWidth: 34,
  wallHeight: 22,
  bankingDeg: 0,
  feature: 'finish_basin',
})
  .straight(608, 4, 0, { canyonWidth: 34, wallHeight: 22, feature: 'normal' })
  .straight(459, 4, -6, { canyonWidth: 26, wallHeight: 22, feature: 'cave', checkpointAtEnd: true })
  .arc(90, 581, 5, 0, {
    canyonWidth: 30,
    wallHeight: 26,
    bankingDeg: -10,
    endBankingDeg: -2,
    feature: 'normal',
  })
  .fork('fork_abyss_shortcut', { scaleFwd: 1, scaleLat: 1.35, mirror: true })
  .straight(405, 3, 0, { canyonWidth: 30, wallHeight: 24, feature: 'normal' })
  .arc(90, 581, 5, 0, {
    canyonWidth: 30,
    wallHeight: 26,
    bankingDeg: -10,
    endBankingDeg: -2,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .straight(513, 4, -4, { canyonWidth: 26, wallHeight: 22, feature: 'stalactite_corridor' })
  .straight(216, 2, 0, { canyonWidth: 30, wallHeight: 24, feature: 'compression_dip' })
  .straight(405, 3, 0, { canyonWidth: 26, wallHeight: 22, feature: 'cave' })
  .straight(419, 3, 0, { canyonWidth: 30, wallHeight: 24, feature: 'normal' })
  .arc(90, 581, 5, 0, {
    canyonWidth: 30,
    wallHeight: 26,
    bankingDeg: -10,
    endBankingDeg: -2,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .straight(149, 1, 0, { canyonWidth: 70, wallHeight: 30, feature: 'normal' })
  .straight(621, 4, 0, { canyonWidth: 170, wallHeight: 34, feature: 'pillar_slalom' })
  .straight(149, 1, 0, { canyonWidth: 70, wallHeight: 30, feature: 'normal' })
  .straight(149, 1, 0, { canyonWidth: 30, wallHeight: 26, feature: 'normal', checkpointAtEnd: true })
  .straight(405, 3, 0, {
    canyonWidth: 24,
    wallHeight: 44,
    feature: 'cliff_shelf',
    extra: { shelfOpenSide: 'left' },
  })
  .straight(135, 1, 6, { canyonWidth: 30, wallHeight: 26, feature: 'normal' })
  .arc(90, 581, 5, 4, {
    canyonWidth: 30,
    wallHeight: 26,
    bankingDeg: -10,
    endBankingDeg: -2,
    feature: 'normal',
  })
  .closeLoopTo(0, 0, 0, 0, 3, { canyonWidth: 34, wallHeight: 22, feature: 'normal', checkpointAtEnd: true })
  .build();

export const CAMPAIGN_09_HOLLOWHEART_GEODE: MapDefinition = {
  id: 'campaign_09_hollowheart_geode',
  name: 'Hollowheart Geode Circuit',
  subtitle: 'Crystal Caves · Stalactites · Pillar Arena',
  description:
    'A circuit carved through the crystal caverns under the plateau: a geode cave, a stalactite corridor, a compression dip, a pillar slalom arena and an open cliff shelf. The split is the risky Razor Bridge Cut against a safe cavern loop.',
  playable: true,
  difficulty: 'expert',
  biome: 'desert_geode',
  isLoop: true,
  laps: 3,
  medalsMs: { gold: 200000, silver: 224000, bronze: 260000 },
  stations: built.stations,
  forks: built.forks,
};
