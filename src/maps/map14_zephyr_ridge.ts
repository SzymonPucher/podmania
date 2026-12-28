import type { MapDefinition } from '../types';

export const MAP14_ZEPHYR_RIDGE: MapDefinition = {
  id: 'map14_zephyr_ridge',
  name: 'Gale-Force Spire',
  subtitle: 'Crosswind & Helix Tower',
  description:
    'Exposed skyway causeways buffeted by lateral crosswind gusts, a full 360° descending helical tower ramp, and a steep wallride bowl.',
  playable: true,
  difficulty: 'medium',
  biome: 'skyway',
  medalsMs: {
    gold: 34000,
    silver: 40000,
    bronze: 76000,
  },
  stations: [
    // Sector 1: Exposed Crosswind Causeway #1
    { pos: [0, 0, 20], canyonWidth: 28, wallHeight: 12, bankingDeg: 0, feature: 'bridge_deck' },
    { pos: [0, -6, -108.2], canyonWidth: 28, wallHeight: 12, bankingDeg: 0, feature: 'crosswind_zone' },
    { pos: [0, -12, -236.5], canyonWidth: 28, wallHeight: 12, bankingDeg: 0, feature: 'crosswind_zone' },
    { pos: [13.5, -14, -364.7], canyonWidth: 28, wallHeight: 12, bankingDeg: 6, feature: 'crosswind_zone' },
    { pos: [47.3, -14, -493], canyonWidth: 28, wallHeight: 14, bankingDeg: 10, feature: 'bridge_deck', checkpoint: true },

    // Sector 2: 360° Helical Tower Descent (radius ~115m around center [150, *, -360])
    { pos: [128.3, -20, -607.7], canyonWidth: 26, wallHeight: 14, bankingDeg: 16, feature: 'spiral_helix' },
    { pos: [249.8, -28, -634.7], canyonWidth: 26, wallHeight: 14, bankingDeg: 18, feature: 'spiral_helix' },
    { pos: [344.3, -36, -553.7], canyonWidth: 26, wallHeight: 14, bankingDeg: 18, feature: 'spiral_helix' },
    { pos: [357.8, -44, -425.5], canyonWidth: 26, wallHeight: 14, bankingDeg: 18, feature: 'spiral_helix' },
    { pos: [276.8, -52, -337.7], canyonWidth: 26, wallHeight: 14, bankingDeg: 18, feature: 'spiral_helix' },
    { pos: [155.3, -60, -358], canyonWidth: 26, wallHeight: 14, bankingDeg: 16, feature: 'spiral_helix' },
    { pos: [81, -66, -466], canyonWidth: 26, wallHeight: 14, bankingDeg: 12, feature: 'spiral_helix' },
    { pos: [74.3, -70, -607.7], canyonWidth: 28, wallHeight: 14, bankingDeg: 0, feature: 'bridge_deck', checkpoint: true },

    // Sector 3: Steep Gravity Dive & Tower Jump
    { pos: [74.3, -84, -749.5], canyonWidth: 26, wallHeight: 14, bankingDeg: 0, feature: 'bridge_deck' },
    { pos: [74.3, -98, -891.3], canyonWidth: 26, wallHeight: 14, bankingDeg: 0, feature: 'bridge_deck' },
    { pos: [74.3, -92, -1026.2], canyonWidth: 26, wallHeight: 14, bankingDeg: 0, feature: 'jump_lip' },
    { pos: [74.3, -122, -1161.2], canyonWidth: 30, wallHeight: 34, bankingDeg: 0, feature: 'chasm_floor' },
    { pos: [74.3, -112, -1296.2], canyonWidth: 30, wallHeight: 24, bankingDeg: 0, feature: 'landing_slope', checkpoint: true },

    // Sector 4: Skyway Wallride Bowl
    { pos: [40.5, -114, -1424.5], canyonWidth: 32, wallHeight: 22, bankingDeg: -22, feature: 'wallride_bowl' },
    { pos: [-47.2, -114, -1532.5], canyonWidth: 34, wallHeight: 24, bankingDeg: -28, feature: 'wallride_bowl' },
    { pos: [-168.7, -114, -1593.2], canyonWidth: 34, wallHeight: 24, bankingDeg: -26, feature: 'wallride_bowl' },
    { pos: [-290.2, -114, -1620.2], canyonWidth: 28, wallHeight: 18, bankingDeg: -10, feature: 'bridge_deck', checkpoint: true },

    // Sector 5: Reverse Crosswind Gusts & Finish
    { pos: [-411.7, -118, -1667.5], canyonWidth: 28, wallHeight: 14, bankingDeg: 0, feature: 'crosswind_zone' },
    { pos: [-526.5, -124, -1728.3], canyonWidth: 28, wallHeight: 14, bankingDeg: 0, feature: 'crosswind_zone' },
    { pos: [-641.2, -132, -1789], canyonWidth: 28, wallHeight: 16, bankingDeg: 0, feature: 'bridge_deck' },
    { pos: [-756, -136, -1849.8], canyonWidth: 30, wallHeight: 18, bankingDeg: 0, feature: 'finish_basin' },
    { pos: [-870.8, -136, -1910.5], canyonWidth: 32, wallHeight: 20, bankingDeg: 0, feature: 'finish_basin' },
  ],
};
