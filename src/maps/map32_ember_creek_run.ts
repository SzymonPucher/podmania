import type { MapDefinition } from '../types';
import { CourseBuilder } from './trackCourseHelper';

const built = new CourseBuilder({
  x: 0,
  y: 0,
  z: 20,
  headingDeg: 0,
  canyonWidth: 34,
  wallHeight: 26,
  bankingDeg: 0,
  feature: 'normal',
})
  // Quick caldera launch into Thermal Stream #1
  .arc(30, 210, 2, -8, {
    canyonWidth: 34,
    wallHeight: 26,
    bankingDeg: -8,
    endBankingDeg: 0,
    feature: 'normal',
  })
  .arc(-35, 440, 4, -8, {
    canyonWidth: 38,
    wallHeight: 24,
    bankingDeg: 4,
    feature: 'thermal_stream',
  })
  // Banked basalt corner + cooling shallow water breather
  .arc(75, 220, 2, -4, {
    canyonWidth: 36,
    wallHeight: 26,
    bankingDeg: -14,
    feature: 'normal',
    checkpointAtStart: true,
  })
  .arc(20, 190, 2, -4, {
    canyonWidth: 36,
    wallHeight: 24,
    bankingDeg: -4,
    feature: 'water_ford',
  })
  // Thermal Stream #2 on sweeping S-bend
  .arc(-25, 230, 2, -5, {
    canyonWidth: 38,
    wallHeight: 24,
    bankingDeg: 6,
    feature: 'thermal_stream',
  })
  .arc(25, 230, 2, -5, {
    canyonWidth: 38,
    wallHeight: 24,
    bankingDeg: -6,
    feature: 'thermal_stream',
  })
  // Immediate post-thermal cooling payoff: Asymmetric Fork (-26%/s blue left groove!)
  .arc(-45, 380, 4, -6, {
    canyonWidth: 44,
    wallHeight: 26,
    bankingDeg: 8,
    feature: 'asymmetric_fork',
    checkpointAtStart: true,
  })
  // Fast banked volcanic sweepers to finish
  .arc(60, 270, 3, -4, {
    canyonWidth: 36,
    wallHeight: 26,
    bankingDeg: -12,
    feature: 'normal',
    checkpointAtStart: true,
  })
  .arc(-40, 240, 2, -4, {
    canyonWidth: 34,
    wallHeight: 26,
    bankingDeg: 10,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .arc(15, 320, 3, 0, {
    canyonWidth: 36,
    wallHeight: 24,
    bankingDeg: 0,
    feature: 'finish_basin',
  })
  .build();

export const MAP32_EMBER_CREEK_RUN: MapDefinition = {
  id: 'map32_ember_creek_run',
  name: 'Ember Creek Run',
  subtitle: 'Volcanic Thermal Crust & Cooling Groove',
  description:
    'Welcoming volcanic speed run introducing 482 km/h thermal crust surfing, meandering cooling creeks, and a rapid-cooling asymmetric blue groove.',
  playable: true,
  difficulty: 'easy',
  sculptedWalls: true,
  biome: 'volcanic',
  medalsMs: {
    gold: 25000,
    silver: 28500,
    bronze: 57000,
  },
  stations: built.stations,
};
