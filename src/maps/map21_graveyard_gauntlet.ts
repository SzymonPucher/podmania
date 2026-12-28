import type { MapDefinition } from '../types';

export const MAP21_GRAVEYARD_GAUNTLET: MapDefinition = {
  id: 'map21_graveyard_gauntlet',
  name: 'Pod Graveyard Gauntlet',
  subtitle: 'Wreckage, Silt & Off-Camber',
  description:
    'Relentless technical badlands littered with wrecked turbines, deep quicksand silt, reverse-banked shale hairpins, and a razor-thin bottleneck squeeze.',
  playable: true,
  difficulty: 'expert',
  biome: 'badlands',
  medalsMs: {
    gold: 37000,
    silver: 43000,
    bronze: 102000,
  },
  stations: [
    // Sector 1: Turbine Wreckage Alley
    { pos: [0, 0, 20], canyonWidth: 30, wallHeight: 28, bankingDeg: 0, feature: 'normal' },
    { pos: [0, -4, -90.2], canyonWidth: 32, wallHeight: 30, bankingDeg: 0, feature: 'debris_field' },
    { pos: [-23.2, -8, -200.4], canyonWidth: 32, wallHeight: 32, bankingDeg: -8, feature: 'debris_field' },
    { pos: [-75.4, -10, -304.8], canyonWidth: 32, wallHeight: 32, bankingDeg: -12, feature: 'debris_field' },
    { pos: [-145, -12, -397.6], canyonWidth: 32, wallHeight: 32, bankingDeg: -10, feature: 'debris_field' },
    { pos: [-214.6, -12, -490.4], canyonWidth: 26, wallHeight: 34, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Sector 2: Reverse-Camber Shale Serpentine
    { pos: [-278.4, -14, -589], canyonWidth: 24, wallHeight: 34, bankingDeg: 10, feature: 'off_camber' },
    { pos: [-319, -16, -693.4], canyonWidth: 23, wallHeight: 36, bankingDeg: 12, feature: 'off_camber' },
    { pos: [-313.2, -18, -809.4], canyonWidth: 23, wallHeight: 36, bankingDeg: -10, feature: 'off_camber' },
    { pos: [-261, -20, -913.8], canyonWidth: 24, wallHeight: 36, bankingDeg: -12, feature: 'off_camber' },
    { pos: [-191.4, -20, -1006.6], canyonWidth: 26, wallHeight: 36, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Sector 3: Quicksand Silt & Whoops Wash
    { pos: [-116, -22, -1099.4], canyonWidth: 34, wallHeight: 34, bankingDeg: 0, feature: 'silt_trench' },
    { pos: [-40.6, -24, -1192.2], canyonWidth: 34, wallHeight: 34, bankingDeg: 0, feature: 'silt_trench' },
    { pos: [34.8, -26, -1285], canyonWidth: 34, wallHeight: 34, bankingDeg: 0, feature: 'silt_trench' },
    { pos: [104.4, -28, -1383.6], canyonWidth: 26, wallHeight: 34, bankingDeg: 8, feature: 'whoops_section' },
    { pos: [168.2, -30, -1488], canyonWidth: 26, wallHeight: 34, bankingDeg: 10, feature: 'whoops_section' },
    { pos: [214.6, -30, -1598.2], canyonWidth: 26, wallHeight: 36, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Sector 4: Stalactite Overhang Hairpin
    { pos: [237.8, -32, -1708.4], canyonWidth: 21, wallHeight: 34, bankingDeg: -12, feature: 'stalactite_corridor' },
    { pos: [226.2, -34, -1818.6], canyonWidth: 20, wallHeight: 34, bankingDeg: -16, feature: 'stalactite_corridor' },
    { pos: [168.2, -36, -1917.2], canyonWidth: 20, wallHeight: 34, bankingDeg: -16, feature: 'stalactite_corridor' },
    { pos: [87, -36, -1992.6], canyonWidth: 22, wallHeight: 34, bankingDeg: -8, feature: 'stalactite_corridor' },
    { pos: [5.8, -36, -2068], canyonWidth: 26, wallHeight: 36, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Sector 5: Funnel Bottleneck into Second Debris Field
    { pos: [-69.6, -38, -2155], canyonWidth: 58, wallHeight: 36, bankingDeg: 0, feature: 'funnel_squeeze' },
    { pos: [-139.2, -40, -2247.8], canyonWidth: 38, wallHeight: 36, bankingDeg: 0, feature: 'funnel_squeeze' },
    { pos: [-203, -42, -2346.4], canyonWidth: 19, wallHeight: 38, bankingDeg: 0, feature: 'rough_scree' },
    { pos: [-255.2, -44, -2450.8], canyonWidth: 32, wallHeight: 36, bankingDeg: 0, feature: 'debris_field' },
    { pos: [-295.8, -46, -2561], canyonWidth: 32, wallHeight: 36, bankingDeg: 0, feature: 'debris_field', checkpoint: true },

    // Sector 6: Steep Badlands Finish Dive
    { pos: [-324.8, -60, -2677], canyonWidth: 26, wallHeight: 38, bankingDeg: 0, feature: 'normal' },
    { pos: [-342.2, -74, -2793], canyonWidth: 26, wallHeight: 38, bankingDeg: 0, feature: 'normal' },
    { pos: [-348, -80, -2909], canyonWidth: 28, wallHeight: 36, bankingDeg: 0, feature: 'finish_basin' },
    { pos: [-348, -80, -3025], canyonWidth: 30, wallHeight: 34, bankingDeg: 0, feature: 'finish_basin' },
  ],
};
