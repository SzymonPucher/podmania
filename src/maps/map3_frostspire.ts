import type { MapDefinition } from '../types';

export const MAP3_FROSTSPIRE: MapDefinition = {
  id: 'map3_frostspire',
  name: 'Frostspire Glacier',
  subtitle: 'Cryo Rift Valley',
  description:
    'Steep glacial downhill chutes for building raw speed, sweeping banked hairpins, and a crystalline ice cavern.',
  playable: true,
  difficulty: 'medium',
  biome: 'glacier',
  medalsMs: {
    gold: 34000,
    silver: 40000,
    bronze: 72000,
  },
  stations: [
    // Sector 1: Glacial Downhill Chute (0 - 380m) — steep long drop to build opening speed
    { pos: [0, 0, 20], canyonWidth: 28, wallHeight: 24, bankingDeg: 0, feature: 'normal' },
    { pos: [0, -12, -84.5], canyonWidth: 28, wallHeight: 26, bankingDeg: 0, feature: 'normal' },
    { pos: [14.8, -24, -207.5], canyonWidth: 28, wallHeight: 28, bankingDeg: 6, feature: 'normal' },
    { pos: [67.7, -28, -324.4], canyonWidth: 28, wallHeight: 30, bankingDeg: 14, feature: 'normal' },
    { pos: [153.8, -28, -428.9], canyonWidth: 26, wallHeight: 32, bankingDeg: 16, feature: 'normal', checkpoint: true },

    // Sector 2: Sweeping Drift Hairpins (345 - 860m)
    { pos: [258.3, -28, -508.9], canyonWidth: 26, wallHeight: 34, bankingDeg: 16, feature: 'normal' },
    { pos: [362.9, -28, -601.1], canyonWidth: 26, wallHeight: 34, bankingDeg: -14, feature: 'normal' },
    { pos: [430.5, -28, -718], canyonWidth: 26, wallHeight: 36, bankingDeg: -16, feature: 'normal' },
    { pos: [449, -28, -847.1], canyonWidth: 26, wallHeight: 36, bankingDeg: -14, feature: 'normal' },
    { pos: [399.8, -28, -970.1], canyonWidth: 26, wallHeight: 36, bankingDeg: 10, feature: 'normal', checkpoint: true },

    // Sector 3: Steep Glacial Run-Up & Shelf Drop (785 - 1280m)
    { pos: [338.3, -42, -1093.1], canyonWidth: 24, wallHeight: 36, bankingDeg: 0, feature: 'normal' },
    { pos: [282.9, -56, -1210], canyonWidth: 24, wallHeight: 34, bankingDeg: 0, feature: 'normal' },
    { pos: [233.7, -50, -1320.7], canyonWidth: 24, wallHeight: 32, bankingDeg: 0, feature: 'jump_lip' },
    { pos: [178.4, -82, -1437.5], canyonWidth: 30, wallHeight: 54, bankingDeg: 0, feature: 'chasm_floor' },
    { pos: [123, -72, -1548.2], canyonWidth: 30, wallHeight: 46, bankingDeg: 0, feature: 'landing_slope', checkpoint: true },

    // Sector 4: Ice Prism Cavern (1255 - 1740m)
    { pos: [67.7, -76, -1665.1], canyonWidth: 24, wallHeight: 36, bankingDeg: -8, feature: 'cave' },
    { pos: [0, -78, -1775.8], canyonWidth: 22, wallHeight: 34, bankingDeg: -14, feature: 'cave' },
    { pos: [-92.2, -80, -1868], canyonWidth: 22, wallHeight: 34, bankingDeg: -16, feature: 'cave' },
    { pos: [-190.6, -80, -1948], canyonWidth: 22, wallHeight: 34, bankingDeg: 10, feature: 'cave' },
    { pos: [-276.7, -78, -2040.2], canyonWidth: 24, wallHeight: 36, bankingDeg: 8, feature: 'cave', checkpoint: true },

    // Sector 5: Frozen Basin Slalom (1655 - 2200m)
    { pos: [-338.2, -76, -2157.1], canyonWidth: 28, wallHeight: 38, bankingDeg: 12, feature: 'normal' },
    { pos: [-356.7, -76, -2286.2], canyonWidth: 28, wallHeight: 38, bankingDeg: 14, feature: 'normal' },
    { pos: [-313.6, -76, -2415.4], canyonWidth: 28, wallHeight: 38, bankingDeg: -12, feature: 'normal' },
    { pos: [-246, -76, -2532.2], canyonWidth: 26, wallHeight: 38, bankingDeg: -10, feature: 'normal' },
    { pos: [-202.9, -76, -2655.2], canyonWidth: 26, wallHeight: 38, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Sector 6: Steep Downhill Finish Sprint (2155 - 2560m)
    { pos: [-190.6, -90, -2784.4], canyonWidth: 24, wallHeight: 38, bankingDeg: 0, feature: 'normal' },
    { pos: [-190.6, -106, -2913.5], canyonWidth: 24, wallHeight: 38, bankingDeg: 0, feature: 'normal' },
    { pos: [-190.6, -112, -3036.5], canyonWidth: 28, wallHeight: 38, bankingDeg: 0, feature: 'finish_basin' },
    { pos: [-190.6, -112, -3159.5], canyonWidth: 30, wallHeight: 36, bankingDeg: 0, feature: 'finish_basin' },
  ],
};
