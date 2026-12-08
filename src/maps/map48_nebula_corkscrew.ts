import type { MapDefinition } from '../types';
import { CourseBuilder } from './trackCourseHelper';

const built = new CourseBuilder({
  x: 0,
  y: 0,
  z: 20,
  headingDeg: 0,
  canyonWidth: 30,
  wallHeight: 26,
  bankingDeg: 0,
  feature: 'normal',
})
  .arc(-75, 170, 2, -4, {
    canyonWidth: 30,
    wallHeight: 26,
    bankingDeg: 10,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .straight(150, 2, -2, {
    canyonWidth: 30,
    wallHeight: 26,
    feature: 'normal',
  })
  // Sector 1 Gate: Low-Overhang Gate (lift briefly before crest)
  .straight(200, 2, -4, {
    canyonWidth: 30,
    wallHeight: 28,
    feature: 'overhang_gate',
  })
  // Longer 280m accelerating viaduct so pods enter corkscrew at 360+ km/h!
  .arc(40, 280, 3, -10, {
    canyonWidth: 28,
    wallHeight: 16,
    bankingDeg: -10,
    endBankingDeg: -18,
    feature: 'bridge_deck',
    checkpointAtEnd: true,
  })
  // Full 360 deg Inward-Banked Corkscrew (smooth R=124m, -26 deg, -48m drop; mid-spiral CP!)
  .arc(180, 390, 4, -24, {
    canyonWidth: 28,
    wallHeight: 18,
    bankingDeg: -26,
    endBankingDeg: -28,
    feature: 'banked_corkscrew',
    checkpointAtEnd: true,
  })
  .arc(180, 390, 4, -24, {
    canyonWidth: 28,
    wallHeight: 18,
    bankingDeg: -28,
    endBankingDeg: -12,
    feature: 'banked_corkscrew',
  })
  // Cooling shallow basin at the base of the corkscrew (dumps heat to 0% before the hurricane ridge!)
  .straight(180, 2, -4, {
    canyonWidth: 32,
    wallHeight: 24,
    feature: 'water_ford',
  })
  .arc(18, 640, 7, -14, {
    canyonWidth: 36,
    wallHeight: 14,
    feature: 'crosswind_zone',
    extra: { windDir: -1 },
  })
  .straight(120, 2, -2, {
    canyonWidth: 32,
    wallHeight: 26,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .arc(-45, 280, 3, -4, {
    canyonWidth: 34,
    wallHeight: 24,
    bankingDeg: 10,
    endBankingDeg: 0,
    feature: 'normal',
  })
  .straight(280, 3, -4, {
    canyonWidth: 36,
    wallHeight: 24,
    feature: 'finish_basin',
  })
  .build();

export const MAP48_NEBULA_CORKSCREW: MapDefinition = {
  id: 'map48_nebula_corkscrew',
  name: 'Nebula Corkscrew Viaduct',
  subtitle: 'Hard • Overhang Gate, Corkscrew & Left Gale',
  description:
    'Starlight skyway showcase front-loading a sighted low-overhang lift gate before a full 360-degree inward-banked corkscrew and an 855m opposing left-crosswind ridge.',
  playable: true,
  difficulty: 'hard',
  biome: 'starlight',
  medalsMs: {
    gold: 39000,
    silver: 45000,
    bronze: 99500,
  },
  stations: built.stations,
};
