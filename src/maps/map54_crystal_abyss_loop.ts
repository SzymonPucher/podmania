import type { MapDefinition } from '../types';
import { CourseBuilder } from './trackCourseHelper';

const built = new CourseBuilder({
  x: 0,
  y: 0,
  z: 0,
  headingDeg: 0,
  canyonWidth: 32,
  wallHeight: 24,
  bankingDeg: 0,
  feature: 'finish_basin',
})
  .straight(97, 1, -2, { canyonWidth: 32, wallHeight: 24, feature: 'normal' })
  .straight(319, 3, -6, { canyonWidth: 32, wallHeight: 20, feature: 'chicane_apron' })
  .arc(-180, 410, 4, 18, {
    canyonWidth: 30,
    wallHeight: 26,
    bankingDeg: 14,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  // Not mirrored: on this counter-clockwise loop the wide safe arc must swing to the outside
  // (driver's right), while the straight razor bridge cuts along the inside of the loop.
  .fork('fork_abyss_shortcut', { scaleFwd: 0.84, scaleLat: 1.14 })
  .arc(-90, 245, 2, -16, {
    canyonWidth: 30,
    wallHeight: 26,
    bankingDeg: 16,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .straight(182, 2, 4, {
    canyonWidth: 32,
    wallHeight: 24,
    feature: 'tabletop_jump',
  })
  .closeLoopTo(0, 0, 0, -360, 3, {
    canyonWidth: 32,
    wallHeight: 24,
    bankingDeg: 12,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
    tangentScale: 0.78,
  })
  .build();

export const MAP54_CRYSTAL_ABYSS_LOOP: MapDefinition = {
  id: 'map54_crystal_abyss_loop',
  name: 'Crystal Abyss Circuit',
  subtitle: '3-Lap Razor Bridge Risk-Reward Loop',
  description:
    'Counter-clockwise amethyst chasm circuit pitting a steep-walled S-chicane and a narrow crumbling-bridge abyss shortcut against a safe cooling canyon arc on every lap.',
  playable: true,
  difficulty: 'expert',
  biome: 'desert_geode',
  isLoop: true,
  laps: 3,
  medalsMs: {
    gold: 89000,
    silver: 103000,
    bronze: 236000,
  },
  stations: built.stations,
  forks: built.forks,
};
