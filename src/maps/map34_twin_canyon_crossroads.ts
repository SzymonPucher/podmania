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
  // Sunlit rock arches curving into color-coded Fork 1
  .arc(-40, 390, 3, -10, {
    canyonWidth: 32,
    wallHeight: 26,
    bankingDeg: 8,
    endBankingDeg: 0,
    feature: 'rock_arch_sequence',
  })
  .straight(122, 1, -2, {
    canyonWidth: 30,
    wallHeight: 26,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  // Friendly zero-hazard fork: Nitro Climbing Switchbacks vs Stock Kicker Rollers
  .fork('fork_switchback_kickers', { scaleFwd: 0.9, scaleLat: 1.22 })
  // Post-fork recovery buffer (CP at 250m past merge)
  .arc(50, 305, 2, -10, {
    canyonWidth: 34,
    wallHeight: 26,
    bankingDeg: -12,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  // Tabletop plateau jump & banked geode sweeper
  .straight(256, 2, -4, {
    canyonWidth: 34,
    wallHeight: 26,
    feature: 'tabletop_jump',
  })
  .arc(-65, 329, 3, -8, {
    canyonWidth: 34,
    wallHeight: 26,
    bankingDeg: 14,
    endBankingDeg: 4,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  // Rolling geode dunes to finish
  .arc(45, 464, 4, -10, {
    canyonWidth: 36,
    wallHeight: 24,
    bankingDeg: -6,
    endBankingDeg: 0,
    feature: 'sand_dunes',
    checkpointAtEnd: true,
  })
  .arc(-20, 366, 3, -6, {
    canyonWidth: 36,
    wallHeight: 22,
    bankingDeg: 0,
    feature: 'finish_basin',
  })
  .build();

export const MAP34_TWIN_CANYON_CROSSROADS: MapDefinition = {
  id: 'map34_twin_canyon_crossroads',
  name: 'Twin-Canyon Crossroads',
  subtitle: 'Switchback vs. Kicker-Roller Split',
  description:
    'Welcoming crystal canyon showcasing Podmania’s split-route forks with climbing Nitro switchbacks versus a wide sweeping Stock kicker-roller valley.',
  playable: true,
  difficulty: 'easy',
  biome: 'desert_geode',
  medalsMs: {
    gold: 31000,
    silver: 36000,
    bronze: 73000,
  },
  stations: built.stations,
  forks: built.forks,
};
