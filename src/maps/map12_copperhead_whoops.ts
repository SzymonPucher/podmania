import type { MapDefinition } from '../types';

export const MAP12_COPPERHEAD_WHOOPS: MapDefinition = {
  id: 'map12_copperhead_whoops',
  name: 'Copperhead Badlands',
  subtitle: 'Silt Trench & Wreckage Wash',
  description:
    'Washboard whoops ripples, high-drag quicksand silt trenches with a weaving firm ribbon, podracer debris fields, and a tight bottleneck funnel.',
  playable: true,
  difficulty: 'medium',
  biome: 'badlands',
  medalsMs: {
    gold: 31000,
    silver: 36000,
    bronze: 77000,
  },
  stations: [
    // Sector 1: Badlands Washboard Launch
    { pos: [0, 0, 20], canyonWidth: 28, wallHeight: 24, bankingDeg: 0, feature: 'normal' },
    { pos: [0, -4, -94.9], canyonWidth: 28, wallHeight: 26, bankingDeg: 0, feature: 'whoops_section' },
    { pos: [18.2, -6, -209.9], canyonWidth: 28, wallHeight: 28, bankingDeg: 8, feature: 'whoops_section' },
    { pos: [66.6, -8, -318.8], canyonWidth: 28, wallHeight: 30, bankingDeg: 12, feature: 'whoops_section' },
    { pos: [139.2, -8, -415.6], canyonWidth: 28, wallHeight: 30, bankingDeg: 8, feature: 'normal', checkpoint: true },

    // Sector 2: Quicksand Silt Trench
    { pos: [223.9, -10, -500.3], canyonWidth: 34, wallHeight: 30, bankingDeg: 0, feature: 'silt_trench' },
    { pos: [308.6, -12, -591], canyonWidth: 34, wallHeight: 32, bankingDeg: 0, feature: 'silt_trench' },
    { pos: [381.2, -14, -687.8], canyonWidth: 34, wallHeight: 32, bankingDeg: -6, feature: 'silt_trench' },
    { pos: [423.5, -14, -796.7], canyonWidth: 34, wallHeight: 32, bankingDeg: -10, feature: 'silt_trench' },
    { pos: [429.6, -14, -917.7], canyonWidth: 28, wallHeight: 32, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Sector 3: Wreckage Debris Field
    { pos: [405.3, -16, -1032.7], canyonWidth: 34, wallHeight: 34, bankingDeg: -8, feature: 'debris_field' },
    { pos: [350.9, -18, -1141.6], canyonWidth: 36, wallHeight: 34, bankingDeg: -10, feature: 'debris_field' },
    { pos: [278.3, -20, -1244.4], canyonWidth: 36, wallHeight: 34, bankingDeg: 8, feature: 'debris_field' },
    { pos: [211.8, -20, -1353.3], canyonWidth: 34, wallHeight: 34, bankingDeg: 10, feature: 'debris_field' },
    { pos: [163.4, -20, -1468.3], canyonWidth: 28, wallHeight: 32, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Sector 4: Tabletop Mesa & S-Bend
    { pos: [133.1, -20, -1583.2], canyonWidth: 28, wallHeight: 30, bankingDeg: 0, feature: 'tabletop_jump' },
    { pos: [102.9, -20, -1704.2], canyonWidth: 28, wallHeight: 30, bankingDeg: 0, feature: 'tabletop_jump' },
    { pos: [54.5, -22, -1819.2], canyonWidth: 26, wallHeight: 32, bankingDeg: -12, feature: 'normal' },
    { pos: [-18.1, -24, -1922], canyonWidth: 26, wallHeight: 32, bankingDeg: 14, feature: 'normal' },
    { pos: [-72.6, -24, -2037], canyonWidth: 28, wallHeight: 32, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Sector 5: Funnel Bottleneck Squeeze
    { pos: [-102.8, -26, -2151.9], canyonWidth: 56, wallHeight: 34, bankingDeg: 0, feature: 'funnel_squeeze' },
    { pos: [-127, -28, -2266.9], canyonWidth: 40, wallHeight: 34, bankingDeg: 0, feature: 'funnel_squeeze' },
    { pos: [-145.2, -30, -2381.8], canyonWidth: 26, wallHeight: 36, bankingDeg: 0, feature: 'funnel_squeeze' },
    { pos: [-157.3, -32, -2496.8], canyonWidth: 20, wallHeight: 38, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Sector 6: Whoops & Steep Finish Chute
    { pos: [-163.3, -42, -2617.8], canyonWidth: 26, wallHeight: 36, bankingDeg: 0, feature: 'whoops_section' },
    { pos: [-163.3, -54, -2738.8], canyonWidth: 26, wallHeight: 36, bankingDeg: 0, feature: 'normal' },
    { pos: [-163.3, -58, -2859.8], canyonWidth: 28, wallHeight: 34, bankingDeg: 0, feature: 'finish_basin' },
    { pos: [-163.3, -58, -2980.8], canyonWidth: 30, wallHeight: 32, bankingDeg: 0, feature: 'finish_basin' },
  ],
};
