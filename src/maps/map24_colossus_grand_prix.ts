import type { MapDefinition } from '../types';

export const MAP24_COLOSSUS_GRAND_PRIX: MapDefinition = {
  id: 'map24_colossus_grand_prix',
  name: 'Colossus Sky Grand Prix',
  subtitle: '3-Lap 3+ Min Championship Loop',
  description:
    'Monumental 14.4km (3-lap) championship circuit above the clouds featuring wallride bowls, skybridge causeways, barrier chicanes, crosswinds, a 56m split terrace, and an ascending helix back to Start.',
  playable: true,
  difficulty: 'expert',
  biome: 'skyway',
  isLoop: true,
  laps: 3,
  medalsMs: {
    gold: 172000,
    silver: 194000,
    bronze: 268000,
  },
  stations: [
    // Sector 1: Grand Prix Main Straight & Steep Dive (heading -Z from [0,0,0])
    { pos: [0, 0, 0], canyonWidth: 32, wallHeight: 16, bankingDeg: 0, feature: 'finish_basin' },
    { pos: [0, -10, -168.7], canyonWidth: 28, wallHeight: 14, bankingDeg: 0, feature: 'bridge_deck' },
    { pos: [0, -22, -337.5], canyonWidth: 28, wallHeight: 14, bankingDeg: 0, feature: 'bridge_deck' },
    { pos: [0, -34, -506.2], canyonWidth: 26, wallHeight: 14, bankingDeg: 0, feature: 'half_rock_left' },
    { pos: [0, -38, -675], canyonWidth: 26, wallHeight: 14, bankingDeg: 0, feature: 'half_rock_right' },
    { pos: [0, -40, -843.7], canyonWidth: 26, wallHeight: 14, bankingDeg: 0, feature: 'half_rock_left' },
    { pos: [33.8, -42, -1005.7], canyonWidth: 32, wallHeight: 20, bankingDeg: 22, feature: 'wallride_bowl' },
    { pos: [141.8, -42, -1140.7], canyonWidth: 34, wallHeight: 22, bankingDeg: 30, feature: 'wallride_bowl' },
    { pos: [297, -42, -1215], canyonWidth: 34, wallHeight: 22, bankingDeg: 28, feature: 'wallride_bowl' },
    { pos: [465.8, -42, -1235.2], canyonWidth: 30, wallHeight: 18, bankingDeg: 10, feature: 'bridge_deck', checkpoint: true },

    // Sector 2: Northern Skybridge Causeway & Void Leap
    { pos: [641.3, -42, -1208.2], canyonWidth: 32, wallHeight: 22, bankingDeg: 0, feature: 'bridge_deck' },
    { pos: [816.7, -44, -1161], canyonWidth: 32, wallHeight: 22, bankingDeg: 0, feature: 'bridge_deck' },
    { pos: [992.3, -46, -1107], canyonWidth: 32, wallHeight: 22, bankingDeg: 0, feature: 'bridge_deck' },
    { pos: [1167.8, -48, -1046.2], canyonWidth: 32, wallHeight: 22, bankingDeg: 0, feature: 'bridge_deck' },
    { pos: [1329.7, -58, -978.7], canyonWidth: 28, wallHeight: 16, bankingDeg: 0, feature: 'bridge_deck' },
    { pos: [1424.3, -58, -938.2], canyonWidth: 26, wallHeight: 14, bankingDeg: 0, feature: 'jump_lip' },
    { pos: [1491.8, -52, -904.5], canyonWidth: 28, wallHeight: 12, bankingDeg: 0, feature: 'void_gap' },
    { pos: [1572.8, -68, -864], canyonWidth: 30, wallHeight: 18, bankingDeg: 0, feature: 'landing_slope', checkpoint: true },

    // Sector 3: Eastern Double-Apex & 56m Split Terrace
    { pos: [1707.8, -70, -756], canyonWidth: 32, wallHeight: 18, bankingDeg: 16, feature: 'double_apex' },
    { pos: [1802.2, -70, -607.5], canyonWidth: 32, wallHeight: 18, bankingDeg: 16, feature: 'double_apex' },
    { pos: [1842.8, -70, -438.7], canyonWidth: 32, wallHeight: 18, bankingDeg: 8, feature: 'double_apex' },
    { pos: [1856.3, -70, -263.2], canyonWidth: 56, wallHeight: 24, bankingDeg: 0, feature: 'split_terrace' },
    { pos: [1856.3, -70, -87.7], canyonWidth: 56, wallHeight: 24, bankingDeg: 0, feature: 'split_terrace' },
    { pos: [1856.3, -70, 87.8], canyonWidth: 56, wallHeight: 24, bankingDeg: 0, feature: 'split_terrace' },
    { pos: [1856.3, -70, 263.3], canyonWidth: 56, wallHeight: 24, bankingDeg: 0, feature: 'split_terrace' },
    { pos: [1829.3, -72, 438.8], canyonWidth: 34, wallHeight: 18, bankingDeg: 0, feature: 'landing_slope', checkpoint: true },

    // Sector 4: Southern Crosswind S-Bends & Second Wallride Bowl
    { pos: [1768.5, -72, 600.8], canyonWidth: 28, wallHeight: 14, bankingDeg: 12, feature: 'crosswind_zone' },
    { pos: [1660.5, -72, 742.5], canyonWidth: 28, wallHeight: 14, bankingDeg: 14, feature: 'crosswind_zone' },
    { pos: [1518.8, -70, 850.5], canyonWidth: 28, wallHeight: 14, bankingDeg: -12, feature: 'crosswind_zone' },
    { pos: [1356.8, -68, 931.5], canyonWidth: 28, wallHeight: 14, bankingDeg: 12, feature: 'crosswind_zone' },
    { pos: [1181.3, -66, 985.5], canyonWidth: 34, wallHeight: 22, bankingDeg: 26, feature: 'wallride_bowl' },
    { pos: [999, -62, 1005.8], canyonWidth: 34, wallHeight: 22, bankingDeg: 28, feature: 'wallride_bowl' },
    { pos: [816.7, -58, 985.5], canyonWidth: 34, wallHeight: 22, bankingDeg: 24, feature: 'wallride_bowl' },
    { pos: [641.3, -54, 924.8], canyonWidth: 30, wallHeight: 18, bankingDeg: 14, feature: 'bridge_deck', checkpoint: true },

    // Sector 5: Ascending Return Causeway & Chicane back to [0,0,0]
    { pos: [479.3, -44, 837], canyonWidth: 28, wallHeight: 16, bankingDeg: 10, feature: 'spiral_helix' },
    { pos: [330.8, -34, 729], canyonWidth: 28, wallHeight: 16, bankingDeg: 10, feature: 'spiral_helix' },
    { pos: [195.7, -24, 607.5], canyonWidth: 28, wallHeight: 16, bankingDeg: 10, feature: 'spiral_helix' },
    { pos: [87.8, -14, 472.5], canyonWidth: 28, wallHeight: 16, bankingDeg: 12, feature: 'spiral_helix' },
    { pos: [20.2, -6, 324], canyonWidth: 28, wallHeight: 16, bankingDeg: 8, feature: 'half_rock_right' },
    { pos: [0, -2, 168.8], canyonWidth: 28, wallHeight: 16, bankingDeg: 0, feature: 'bridge_deck', checkpoint: true },
  ],
};
