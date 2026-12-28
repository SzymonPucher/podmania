import type { MapDefinition } from '../types';
import { CourseBuilder } from './trackCourseHelper';

const built = new CourseBuilder({
  x: 0,
  y: 0,
  z: 20,
  headingDeg: 0,
  canyonWidth: 30,
  wallHeight: 28,
  bankingDeg: 0,
  feature: 'normal',
})
  // Basalt launch into introductory 105 deg Magma Wall Bend
  .arc(-35, 250, 2, -6, {
    canyonWidth: 30,
    wallHeight: 28,
    bankingDeg: 8,
    feature: 'normal',
  })
  .arc(-105, 428, 4, -8, {
    canyonWidth: 30,
    wallHeight: 28,
    bankingDeg: 6,
    feature: 'magma_wall_bend',
    checkpointAtEnd: true,
  })
  // Cooling shallow volcanic spring before Fork
  .arc(30, 262, 2, -4, {
    canyonWidth: 34,
    endWidth: 28,
    wallHeight: 24,
    bankingDeg: -6,
    endBankingDeg: 0,
    feature: 'water_ford',
    checkpointAtEnd: true,
  })
  // Direct Mod-vs-Mod Fork: Nitro Climbing Switchbacks vs Cooled Superheated Vent Furnace
  .fork('fork_climb_furnace', { scaleFwd: 0.88, scaleLat: 1.19 })
  // Post-fork settling bend (CP at 260m past merge)
  .arc(50, 309, 2, -6, {
    canyonWidth: 30,
    wallHeight: 28,
    bankingDeg: -10,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  // Level-rim 10m Gully Drop-In trench (NO CP inside)
  .straight(250, 2, 0, {
    canyonWidth: 28,
    wallHeight: 28,
    feature: 'gully_dropin',
  })
  // Fast downhill basalt finale
  .arc(-65, 309, 3, -10, {
    canyonWidth: 30,
    wallHeight: 26,
    bankingDeg: 12,
    feature: 'normal',
    checkpointAtStep: 1,
  })
  .arc(35, 190, 2, -6, {
    canyonWidth: 32,
    wallHeight: 26,
    bankingDeg: -8,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .straight(333, 3, -4, {
    canyonWidth: 34,
    wallHeight: 24,
    feature: 'finish_basin',
  })
  .build();

export const MAP40_CINDER_RIDGE_MATCHUP: MapDefinition = {
  id: 'map40_cinder_ridge_matchup',
  name: 'Cinder Ridge Matchup',
  subtitle: 'Magma Bend & Nitro-vs-Cooled Split',
  description:
    'Volcanic canyon introducing molten magma-wall heat curves, a gully drop-in trench, and a direct Nitro climbing switchback versus Cooled geothermal furnace duel.',
  playable: true,
  difficulty: 'medium',
  biome: 'volcanic',
  medalsMs: {
    gold: 32500,
    silver: 37500,
    bronze: 79500,
  },
  stations: built.stations,
  forks: built.forks,
};
