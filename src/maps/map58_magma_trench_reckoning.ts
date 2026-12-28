import type { MapDefinition } from '../types';
import { CourseBuilder } from './trackCourseHelper';

const built = new CourseBuilder({
  x: 0,
  y: 0,
  z: 20,
  headingDeg: 0,
  canyonWidth: 28,
  wallHeight: 28,
  bankingDeg: 0,
  feature: 'normal',
})
  // Accelerating volcanic chute into tight 140 deg Magma Wall Bend
  .arc(40, 248, 2, -8, {
    canyonWidth: 28,
    wallHeight: 28,
    bankingDeg: -10,
    feature: 'normal',
  })
  .arc(140, 448, 4, -10, {
    canyonWidth: 27,
    wallHeight: 30,
    bankingDeg: -8,
    endBankingDeg: 0,
    feature: 'magma_wall_bend',
    checkpointAtEnd: true,
  })
  // Tight 34m Expert Barrier Hurdle gauntlet cycling all 5 archetypes
  .arc(-15, 767, 7, -12, {
    canyonWidth: 34,
    wallHeight: 28,
    feature: 'barrier_hurdle',
  })
  // Banked approach turn into Fork
  .arc(-55, 260, 2, -6, {
    canyonWidth: 28,
    wallHeight: 28,
    bankingDeg: 12,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  // Risk-Reward Fork: Crimson Lava Trench Cut vs Lime Safe Cooling Water Road
  .fork('fork_hazard_cut', { scaleFwd: 0.87, scaleLat: 1.18 })
  // Post-fork sweeping basalt recovery (CP at 260m past merge)
  .arc(60, 307, 2, -10, {
    canyonWidth: 30,
    wallHeight: 28,
    bankingDeg: -14,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .arc(-45, 248, 2, -6, {
    canyonWidth: 32,
    wallHeight: 26,
    bankingDeg: 10,
    endBankingDeg: 0,
    feature: 'normal',
  })
  .straight(295, 3, -4, {
    canyonWidth: 34,
    wallHeight: 26,
    feature: 'finish_basin',
  })
  .build();

export const MAP58_MAGMA_TRENCH_RECKONING: MapDefinition = {
  id: 'map58_magma_trench_reckoning',
  name: 'Magma Trench Reckoning',
  subtitle: 'Magma Hairpin, Hurdles & Hazard Cut',
  description:
    'Blistering volcanic crucible chaining a searing 140-degree magma-wall hairpin and a tight 5-archetype blast-wall gauntlet straight into a high-stakes lava-trench risk split.',
  playable: true,
  difficulty: 'expert',
  biome: 'volcanic',
  medalsMs: {
    gold: 31500,
    silver: 36500,
    bronze: 83500,
  },
  stations: built.stations,
  forks: built.forks,
};
