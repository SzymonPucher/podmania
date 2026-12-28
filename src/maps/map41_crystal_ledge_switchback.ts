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
  // Walled entry collar before 3x Right Crosswind Ridge
  .arc(-15, 210, 2, -4, {
    canyonWidth: 32,
    wallHeight: 26,
    bankingDeg: 0,
    feature: 'normal',
  })
  // 3x-Length Right-Blowing Crosswind Ridge (generous 34m Medium width)
  .arc(25, 574, 4, -8, {
    canyonWidth: 34,
    wallHeight: 14,
    bankingDeg: 0,
    feature: 'crosswind_zone',
    extra: { windDir: 1 },
  })
  .arc(-15, 560, 4, -6, {
    canyonWidth: 34,
    wallHeight: 14,
    bankingDeg: 0,
    feature: 'crosswind_zone',
    extra: { windDir: 1 },
  })
  // Walled exit collar transitioning cleanly onto Cliffside Shelf
  .straight(182, 2, -2, {
    canyonWidth: 30,
    endWidth: 26,
    wallHeight: 34,
    bankingDeg: 4,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  // Generous 26m Medium Cliffside Shelf (open right drop, tilted 6 deg toward left rock wall)
  .arc(-65, 588, 4, -10, {
    canyonWidth: 26,
    wallHeight: 44,
    bankingDeg: 6,
    feature: 'cliff_shelf',
    extra: { shelfOpenSide: 'right' },
  })
  .straight(147, 1, 0, {
    canyonWidth: 28,
    wallHeight: 28,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  // Direct Mod-vs-Mod Fork: Flying Glide Valley vs Nitro Climbing Switchback
  .fork('fork_glide_switchback', { scaleFwd: 1.04, scaleLat: 1.4 })
  // Post-fork recovery bend (CP at 240m past merge)
  .arc(45, 336, 2, -10, {
    canyonWidth: 32,
    wallHeight: 26,
    bankingDeg: -12,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .arc(-20, 406, 3, -8, {
    canyonWidth: 34,
    wallHeight: 24,
    feature: 'finish_basin',
  })
  .build();

export const MAP41_CRYSTAL_LEDGE_SWITCHBACK: MapDefinition = {
  id: 'map41_crystal_ledge_switchback',
  name: 'Crystal Ledge Switchback',
  subtitle: 'Crosswind Shelf & Flying-vs-Nitro Split',
  description:
    'Exposed crystal-geode ridge combining a 3x-length right-blowing crosswind gale and a sweeping cliffside shelf with a direct Flying glide-valley versus Nitro switchback fork.',
  playable: true,
  difficulty: 'medium',
  biome: 'desert_geode',
  medalsMs: {
    gold: 35500,
    silver: 41000,
    bronze: 87000,
  },
  stations: built.stations,
  forks: built.forks,
};
