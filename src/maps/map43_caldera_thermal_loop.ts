import type { MapDefinition } from '../types';
import { CourseBuilder } from './trackCourseHelper';

const built = new CourseBuilder({
  x: 0,
  y: 0,
  z: 0,
  headingDeg: 0,
  canyonWidth: 32,
  wallHeight: 26,
  bankingDeg: 0,
  feature: 'finish_basin',
})
  .straight(97, 1, 2, { canyonWidth: 32, wallHeight: 28, feature: 'normal' })
  .arc(45, 228, 2, 18, {
    canyonWidth: 34,
    wallHeight: 30,
    bankingDeg: -22,
    endBankingDeg: -6,
    feature: 'wallride_bowl',
    checkpointAtEnd: true,
  })
  .arc(15, 365, 3, 4, {
    canyonWidth: 36,
    wallHeight: 26,
    bankingDeg: -4,
    feature: 'thermal_stream',
  })
  // 120 deg Magma Wall Bend turning onto +Z backstretch (total 180 deg)
  .arc(120, 353, 4, -12, {
    canyonWidth: 28,
    wallHeight: 28,
    bankingDeg: -8,
    endBankingDeg: 0,
    feature: 'magma_wall_bend',
    checkpointAtEnd: true,
  })
  // Loop Fork #2: Nitro Climbing Switchbacks vs Cooled Vent Furnace (mirrored outward to +X)
  .fork('fork_climb_furnace', { scaleFwd: 0.84, scaleLat: 1.14, mirror: true })
  .arc(90, 234, 2, -6, {
    canyonWidth: 30,
    wallHeight: 26,
    bankingDeg: -14,
    endBankingDeg: -8,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .closeLoopTo(0, 0, 0, 360, 3, {
    canyonWidth: 32,
    wallHeight: 26,
    bankingDeg: -12,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
    tangentScale: 0.78,
  })
  .build();

export const MAP43_CALDERA_THERMAL_LOOP: MapDefinition = {
  id: 'map43_caldera_thermal_loop',
  name: 'Caldera Thermal Circuit',
  subtitle: '3-Lap Volcanic Heat-Economy Loop',
  description:
    'Clockwise pure heat-economy circuit chaining a 482 km/h thermal crust, searing magma-wall hairpin, and a per-lap Nitro-vs-Cooled furnace fork with refilling 10s tanks.',
  playable: true,
  difficulty: 'hard',
  biome: 'volcanic',
  isLoop: true,
  laps: 3,
  medalsMs: {
    gold: 95000,
    silver: 110000,
    bronze: 242500,
  },
  stations: built.stations,
  forks: built.forks,
};
