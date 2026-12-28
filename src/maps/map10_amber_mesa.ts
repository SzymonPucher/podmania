import type { MapDefinition } from '../types';

export const MAP10_AMBER_MESA: MapDefinition = {
  id: 'map10_amber_mesa',
  name: 'Amber Mesa Fork',
  subtitle: 'Split-Channel Redrock',
  description:
    'Introduces route selection with an asymmetric fast/wide canyon fork, rhythmic washboard whoops, rough boulder scree, and a ridge split.',
  playable: true,
  difficulty: 'easy',
  biome: 'desert',
  medalsMs: {
    gold: 29000,
    silver: 34000,
    bronze: 72000,
  },
  stations: [
    // Sector 1: Redrock Opening & Dunes
    { pos: [0, 0, 20], canyonWidth: 30, wallHeight: 24, bankingDeg: 0, feature: 'normal' },
    { pos: [0, -2, -83.5], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'sand_dunes' },
    { pos: [-20.7, -4, -192.7], canyonWidth: 30, wallHeight: 28, bankingDeg: -8, feature: 'sand_dunes' },
    { pos: [-63.2, -6, -296.2], canyonWidth: 30, wallHeight: 28, bankingDeg: -10, feature: 'normal' },
    { pos: [-120.7, -6, -399.7], canyonWidth: 32, wallHeight: 30, bankingDeg: -6, feature: 'normal', checkpoint: true },

    // Sector 2: Asymmetric Canyon Fork (left narrow fast deck vs right wide canyon)
    { pos: [-178.2, -6, -503.2], canyonWidth: 46, wallHeight: 32, bankingDeg: 0, feature: 'asymmetric_fork' },
    { pos: [-230, -8, -606.7], canyonWidth: 46, wallHeight: 34, bankingDeg: 0, feature: 'asymmetric_fork' },
    { pos: [-276, -10, -710.2], canyonWidth: 46, wallHeight: 34, bankingDeg: 0, feature: 'asymmetric_fork' },
    { pos: [-310.5, -10, -819.5], canyonWidth: 46, wallHeight: 34, bankingDeg: 0, feature: 'asymmetric_fork' },
    { pos: [-322, -10, -928.7], canyonWidth: 30, wallHeight: 32, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Sector 3: Washboard Whoops Straight
    { pos: [-310.5, -12, -1038], canyonWidth: 28, wallHeight: 30, bankingDeg: 6, feature: 'whoops_section' },
    { pos: [-276, -14, -1147.2], canyonWidth: 28, wallHeight: 30, bankingDeg: 8, feature: 'whoops_section' },
    { pos: [-224.2, -14, -1250.7], canyonWidth: 28, wallHeight: 30, bankingDeg: 10, feature: 'whoops_section' },
    { pos: [-161, -14, -1348.5], canyonWidth: 28, wallHeight: 30, bankingDeg: 6, feature: 'normal', checkpoint: true },

    // Sector 4: Rough Scree Wash & Twin Ridge
    { pos: [-92, -16, -1446.2], canyonWidth: 30, wallHeight: 32, bankingDeg: 0, feature: 'rough_scree' },
    { pos: [-23, -18, -1544], canyonWidth: 30, wallHeight: 32, bankingDeg: 0, feature: 'rough_scree' },
    { pos: [40.3, -18, -1647.5], canyonWidth: 34, wallHeight: 34, bankingDeg: 0, feature: 'ridge_split' },
    { pos: [97.7, -18, -1751], canyonWidth: 34, wallHeight: 34, bankingDeg: 0, feature: 'ridge_split' },
    { pos: [138, -18, -1860.2], canyonWidth: 28, wallHeight: 32, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Sector 5: Mesa Step Jump
    { pos: [161, -14, -1969.5], canyonWidth: 26, wallHeight: 30, bankingDeg: 0, feature: 'jump_lip' },
    { pos: [178.3, -36, -2078.7], canyonWidth: 30, wallHeight: 46, bankingDeg: 0, feature: 'chasm_floor' },
    { pos: [189.7, -28, -2188], canyonWidth: 30, wallHeight: 40, bankingDeg: 0, feature: 'landing_slope' },
    { pos: [189.7, -32, -2297.2], canyonWidth: 28, wallHeight: 36, bankingDeg: -8, feature: 'normal', checkpoint: true },

    // Sector 6: Amber Finish Basin
    { pos: [166.8, -38, -2412.2], canyonWidth: 28, wallHeight: 34, bankingDeg: -8, feature: 'normal' },
    { pos: [143.8, -44, -2527.2], canyonWidth: 28, wallHeight: 34, bankingDeg: 0, feature: 'normal' },
    { pos: [132.3, -46, -2642.2], canyonWidth: 30, wallHeight: 32, bankingDeg: 0, feature: 'finish_basin' },
    { pos: [132.3, -46, -2757.2], canyonWidth: 32, wallHeight: 30, bankingDeg: 0, feature: 'finish_basin' },
  ],
};
