import type { MapDefinition } from '../types';

export const MAP1_DUSTVEIL: MapDefinition = {
  id: 'map1_dustveil',
  name: 'Dustveil Gorge',
  subtitle: 'Outer Rim Canyon',
  description:
    'Sun-baked dirt canyon with sweeping banked berms, a crystal-lit cavern hairpin, and two massive chasm drops.',
  playable: true,
  difficulty: 'easy',
  biome: 'desert',
  medalsMs: {
    gold: 35000,
    silver: 41000,
    bronze: 71000,
  },
  stations: [
    // Sector 1: Basin Launch (0 - 380m) — heading -Z then sweeping right (+X)
    { pos: [0, 0, 20], canyonWidth: 28, wallHeight: 22, bankingDeg: 0, feature: 'normal' },
    { pos: [0, 0, -75.2], canyonWidth: 28, wallHeight: 24, bankingDeg: 0, feature: 'normal' },
    { pos: [4.8, 0, -194.2], canyonWidth: 26, wallHeight: 26, bankingDeg: 4, feature: 'normal' },
    { pos: [40.5, 1, -313.2], canyonWidth: 24, wallHeight: 28, bankingDeg: 11, feature: 'normal' },
    { pos: [113.1, 2, -420.3], canyonWidth: 22, wallHeight: 30, bankingDeg: 14, feature: 'normal', checkpoint: true },

    // Sector 2: Twin-Arch Serpentine (380 - 820m) — rhythm S-bends
    { pos: [208.3, 4, -503.6], canyonWidth: 24, wallHeight: 34, bankingDeg: 16, feature: 'normal' },
    { pos: [303.5, 6, -592.8], canyonWidth: 24, wallHeight: 36, bankingDeg: -15, feature: 'normal' },
    { pos: [368.9, 7, -711.8], canyonWidth: 24, wallHeight: 36, bankingDeg: -16, feature: 'normal' },
    { pos: [392.7, 8, -836.8], canyonWidth: 24, wallHeight: 38, bankingDeg: 14, feature: 'normal' },
    { pos: [452.2, 6, -955.8], canyonWidth: 21, wallHeight: 40, bankingDeg: 10, feature: 'normal', checkpoint: true },

    // Sector 3: Echoing Cavern (820 - 1260m) — 440m enclosed cave ending in a tight left hairpin
    { pos: [535.5, 2, -1056.9], canyonWidth: 21, wallHeight: 34, bankingDeg: 6, feature: 'cave' },
    { pos: [624.8, -2, -1152.1], canyonWidth: 20, wallHeight: 32, bankingDeg: 8, feature: 'cave' },
    { pos: [702.1, -4, -1259.2], canyonWidth: 20, wallHeight: 32, bankingDeg: -14, feature: 'cave' },
    { pos: [678.3, -4, -1378.2], canyonWidth: 21, wallHeight: 34, bankingDeg: -18, feature: 'cave' },
    { pos: [583.1, -2, -1443.7], canyonWidth: 22, wallHeight: 36, bankingDeg: -10, feature: 'cave', checkpoint: true },

    // Sector 4: Mesa Step Jump (1260 - 1640m) — exit cave onto sunlit plateau -> +13° lip -> 14m drop
    { pos: [482, 3, -1497.2], canyonWidth: 22, wallHeight: 36, bankingDeg: 0, feature: 'normal' },
    { pos: [380.8, 8, -1562.7], canyonWidth: 22, wallHeight: 32, bankingDeg: 0, feature: 'normal' },
    { pos: [303.5, 16, -1616.2], canyonWidth: 22, wallHeight: 28, bankingDeg: 0, feature: 'jump_lip' },
    { pos: [232.1, -8, -1663.8], canyonWidth: 26, wallHeight: 42, bankingDeg: 0, feature: 'chasm_floor' },
    { pos: [142.8, 1, -1723.3], canyonWidth: 28, wallHeight: 36, bankingDeg: 0, feature: 'landing_slope' },
    { pos: [53.6, -7, -1794.7], canyonWidth: 26, wallHeight: 34, bankingDeg: 6, feature: 'landing_slope', checkpoint: true },

    // Sector 5: Abyssal Cliff Plunge (1640 - 2120m) — fast downhill chute -> sheer cliff -> 44m deep sunken basin
    { pos: [-29.7, -14, -1884], canyonWidth: 24, wallHeight: 38, bankingDeg: 8, feature: 'normal' },
    { pos: [-89.2, -18, -1997], canyonWidth: 24, wallHeight: 40, bankingDeg: 0, feature: 'normal' },
    { pos: [-130.9, -20, -2116], canyonWidth: 24, wallHeight: 38, bankingDeg: 0, feature: 'cliff_drop' },
    { pos: [-172.5, -64, -2229.1], canyonWidth: 30, wallHeight: 62, bankingDeg: 0, feature: 'chasm_floor' },
    { pos: [-214.2, -54, -2342.1], canyonWidth: 30, wallHeight: 56, bankingDeg: 0, feature: 'landing_slope' },
    { pos: [-255.8, -62, -2455.2], canyonWidth: 28, wallHeight: 54, bankingDeg: -4, feature: 'landing_slope', checkpoint: true },

    // Sector 6: Dustveil Sprint (2120 - 2480m) — sweeping monolith chicane into Finish Gate
    { pos: [-285.6, -64, -2574.2], canyonWidth: 25, wallHeight: 54, bankingDeg: -10, feature: 'normal' },
    { pos: [-255.8, -64, -2699.1], canyonWidth: 24, wallHeight: 54, bankingDeg: 12, feature: 'normal' },
    { pos: [-208.2, -64, -2818.1], canyonWidth: 26, wallHeight: 52, bankingDeg: 0, feature: 'finish_basin' },
    { pos: [-190.4, -64, -2943.1], canyonWidth: 30, wallHeight: 46, bankingDeg: 0, feature: 'finish_basin' },
  ],
};
