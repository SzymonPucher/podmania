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
  // Walled entry collar -> immediate 3x Right-Blowing Crosswind Ridge
  .straight(168, 2, -2, { canyonWidth: 32, wallHeight: 26, feature: 'normal' })
  .arc(25, 602, 5, -10, {
    canyonWidth: 32,
    wallHeight: 14,
    feature: 'crosswind_zone',
    extra: { windDir: 1 },
  })
  .arc(-15, 595, 4, -10, {
    canyonWidth: 32,
    wallHeight: 14,
    feature: 'crosswind_zone',
    extra: { windDir: 1 },
  })
  // Walled exit collar
  .straight(168, 2, -4, {
    canyonWidth: 30,
    wallHeight: 28,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  // Alternating 16m Canyon Pinch Chicane (NO CP inside)
  .straight(476, 3, -8, {
    canyonWidth: 30,
    wallHeight: 28,
    feature: 'pinch_chicane',
  })
  // Banked corner into Fork approach
  .arc(-50, 308, 2, -6, {
    canyonWidth: 30,
    wallHeight: 26,
    bankingDeg: 12,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  // Risk-Reward Fork: Crimson 800m Barrier Hurdle Gauntlet vs Lime Safe Water Sweep
  .fork('fork_gauntlet_bypass', { scaleFwd: 1.04, scaleLat: 1.4 })
  // Post-fork fast banked sweep (CP at 260m past merge)
  .arc(55, 364, 2, -10, {
    canyonWidth: 32,
    wallHeight: 26,
    bankingDeg: -14,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .arc(-20, 455, 3, -6, {
    canyonWidth: 34,
    wallHeight: 24,
    feature: 'finish_basin',
  })
  .build();

export const MAP46_TEMPEST_RIDGE: MapDefinition = {
  id: 'map46_tempest_ridge',
  name: 'Tempest Ridge Gauntlet',
  subtitle: '3x Crosswind & Hurdle Risk-Run',
  description:
    'Focused badlands agility sprint pitting an 855m right-blowing hurricane ridge and pinch chicane straight into a crimson blast-wall hurdle gauntlet versus safe water-ford split.',
  playable: true,
  difficulty: 'hard',
  biome: 'badlands',
  medalsMs: {
    gold: 38500,
    silver: 44500,
    bronze: 98000,
  },
  stations: built.stations,
  forks: built.forks,
};
