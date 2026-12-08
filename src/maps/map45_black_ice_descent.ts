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
  // Curved blue-ice cavern opener into collinear straight level Ice Bridge entry collar (190m, 0.0 deg bend!)
  .arc(25, 190, 2, -16, {
    canyonWidth: 28,
    wallHeight: 28,
    bankingDeg: -6,
    endBankingDeg: 0,
    feature: 'cave',
  })
  .straight(190, 2, 0, {
    canyonWidth: 28,
    wallHeight: 24,
    feature: 'normal',
    checkpointAtStart: true,
  })
  // Sector 1 Gate: Dead-straight level 13m glassy Ice Bridge (0.0 deg spline curvature)
  .straight(300, 3, 0, {
    canyonWidth: 13,
    wallHeight: 14,
    feature: 'ice_bridge',
  })
  // 190m collinear straight level exit runway (zero Catmull-Rom pre-bend on ice deck!)
  .straight(190, 2, 0, {
    canyonWidth: 28,
    endWidth: 38,
    wallHeight: 24,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  // Glacier-Only Sharp Flat 105 deg Left Split-Grip Sweeper (R ~ 140m, bankingDeg: 0)
  // Staying on 0.10x icy inside washes into outer right wall; must ride 1.90x outer basalt!
  .arc(-105, 260, 5, 0, {
    canyonWidth: 38,
    wallHeight: 24,
    bankingDeg: 0,
    feature: 'split_grip_curve',
  })
  // 160m walled exit chute safely channeling icy exit burst
  .straight(160, 2, -8, {
    canyonWidth: 32,
    endWidth: 42,
    wallHeight: 28,
    feature: 'normal',
  })
  // High-speed 441 km/h Black-Ice Lake drift
  .arc(95, 480, 5, -24, {
    canyonWidth: 46,
    wallHeight: 24,
    bankingDeg: -6,
    feature: 'ice_sheet',
    checkpointAtEnd: true,
  })
  // Crowned Off-Camber Curve -> banked alpine berm -> meltwater finish
  .arc(-65, 280, 3, -14, {
    canyonWidth: 30,
    wallHeight: 26,
    bankingDeg: -10,
    feature: 'off_camber',
    checkpointAtEnd: true,
  })
  .arc(55, 300, 3, -14, {
    canyonWidth: 32,
    wallHeight: 26,
    bankingDeg: -14,
    endBankingDeg: -4,
    feature: 'normal',
  })
  .arc(-35, 250, 3, -8, {
    canyonWidth: 34,
    wallHeight: 24,
    bankingDeg: 6,
    endBankingDeg: 0,
    feature: 'water_ford',
    checkpointAtEnd: true,
  })
  .straight(340, 3, -4, {
    canyonWidth: 36,
    wallHeight: 24,
    feature: 'finish_basin',
  })
  .build();

export const MAP45_BLACK_ICE_DESCENT: MapDefinition = {
  id: 'map45_black_ice_descent',
  name: 'Black-Ice Glacier Descent',
  subtitle: 'Hard • 13m Ice Bridge & Split-Grip Razor',
  description:
    'Pure subzero grip showcase pairing a collinear 13m glassy ice bridge, a sharp flat left split-grip corner where outer basalt saves you from wall-washing, and sweeping black-ice lakes.',
  playable: true,
  difficulty: 'hard',
  biome: 'glacier',
  medalsMs: {
    gold: 30000,
    silver: 35000,
    bronze: 76500,
  },
  stations: built.stations,
};
