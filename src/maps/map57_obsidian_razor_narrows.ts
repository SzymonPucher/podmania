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
  .arc(-10, 125, 1, -2, { canyonWidth: 32, wallHeight: 26, feature: 'normal' })
  .straight(278, 2, -4, {
    canyonWidth: 32,
    wallHeight: 26,
    feature: 'normal',
    checkpointAtStep: 1,
  })
  // Sector 1 Gate: Precision Narrows (opposite diagonal +0.45 -> -0.50, NO CP inside)
  .straight(556, 4, -8, {
    canyonWidth: 140,
    wallHeight: 26,
    feature: 'precision_gate',
    extra: { entryOffsetFrac: 0.45, exitOffsetFrac: -0.5 },
  })
  // 150m clean exhale -> banked right bend into Fork
  .straight(208, 2, -4, {
    canyonWidth: 28,
    wallHeight: 28,
    feature: 'normal',
  })
  .arc(55, 222, 2, -4, {
    canyonWidth: 28,
    wallHeight: 28,
    bankingDeg: -12,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  // Direct Mod-vs-Mod Fork: Cooled Superheated Vent Floor vs Flying Glide Valley
  .fork('fork_thermal_glide', { scaleFwd: 1.03, scaleLat: 1.39 })
  // Post-fork recovery bend into pitch-dark Obsidian Trench (CP at 260m past merge)
  .arc(-50, 361, 2, -8, {
    canyonWidth: 28,
    endWidth: 25,
    wallHeight: 38,
    bankingDeg: 12,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  // Tightening pitch-dark Obsidian Trench S-bends (0.78x slick grip, neon indigo veins)
  .arc(-45, 334, 3, -5, {
    canyonWidth: 25,
    wallHeight: 42,
    bankingDeg: 9,
    feature: 'obsidian_trench',
  })
  .arc(45, 334, 2, -5, {
    canyonWidth: 25,
    wallHeight: 42,
    bankingDeg: -9,
    endBankingDeg: 0,
    feature: 'obsidian_trench',
    checkpointAtEnd: true,
  })
  // Fast midnight descent to finish
  .arc(35, 250, 2, -4, {
    canyonWidth: 30,
    endWidth: 34,
    wallHeight: 28,
    bankingDeg: -8,
    endBankingDeg: 0,
    feature: 'normal',
  })
  .straight(348, 3, -4, {
    canyonWidth: 34,
    wallHeight: 26,
    feature: 'finish_basin',
  })
  .build();

export const MAP57_OBSIDIAN_RAZOR_NARROWS: MapDefinition = {
  id: 'map57_obsidian_razor_narrows',
  name: 'Obsidian Razor Narrows',
  subtitle: 'Sighted Narrows, Thermal-Glide & Trench',
  description:
    'Starlight precision sprint opening with a well-lit 6.2m diagonal canyon narrows before a Cooled-vs-Flying rift split and slick pitch-dark obsidian S-bends.',
  playable: true,
  difficulty: 'expert',
  biome: 'starlight',
  medalsMs: {
    gold: 35500,
    silver: 41000,
    bronze: 94000,
  },
  stations: built.stations,
  forks: built.forks,
};
