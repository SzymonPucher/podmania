import type { MapDefinition } from '../types';

export const MAP23_CRYO_ABYSS_RUN: MapDefinition = {
  id: 'map23_cryo_abyss_run',
  name: 'Subzero Crevasse',
  subtitle: 'Ice Bridges & Void Chasms',
  description:
    'Razor-thin crumbling ice bridges above bottomless crevasses, reverse-banked glacial shelves, low icicle ceilings, and a sheer cliff plunge.',
  playable: true,
  difficulty: 'expert',
  biome: 'glacier',
  medalsMs: {
    gold: 34000,
    silver: 40000,
    bronze: 102000,
  },
  stations: [
    // Sector 1: Crumbling Ice Causeway
    { pos: [0, 0, 20], canyonWidth: 26, wallHeight: 22, bankingDeg: 0, feature: 'normal' },
    { pos: [0, -8, -99.7], canyonWidth: 25, wallHeight: 14, bankingDeg: 0, feature: 'crumbling_bridge' },
    { pos: [0, -16, -219.4], canyonWidth: 25, wallHeight: 14, bankingDeg: 0, feature: 'crumbling_bridge' },
    { pos: [18.9, -20, -339.1], canyonWidth: 25, wallHeight: 14, bankingDeg: 6, feature: 'crumbling_bridge' },
    { pos: [63, -22, -452.5], canyonWidth: 26, wallHeight: 30, bankingDeg: 10, feature: 'normal', checkpoint: true },

    // Sector 2: Asymmetric Glacial Fork & Off-Camber Curves
    { pos: [132.3, -24, -559.6], canyonWidth: 46, wallHeight: 34, bankingDeg: 0, feature: 'asymmetric_fork' },
    { pos: [207.9, -26, -660.4], canyonWidth: 46, wallHeight: 34, bankingDeg: 0, feature: 'asymmetric_fork' },
    { pos: [283.5, -28, -761.2], canyonWidth: 46, wallHeight: 34, bankingDeg: 0, feature: 'asymmetric_fork' },
    { pos: [346.5, -30, -868.3], canyonWidth: 24, wallHeight: 34, bankingDeg: -10, feature: 'off_camber' },
    { pos: [378, -32, -988], canyonWidth: 24, wallHeight: 34, bankingDeg: -12, feature: 'off_camber' },
    { pos: [365.4, -32, -1114], canyonWidth: 26, wallHeight: 34, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Sector 3: Steep Ice Run-Up & Crevasse Void Jump
    { pos: [333.9, -46, -1233.7], canyonWidth: 25, wallHeight: 34, bankingDeg: 0, feature: 'normal' },
    { pos: [302.4, -60, -1353.4], canyonWidth: 25, wallHeight: 34, bankingDeg: 0, feature: 'normal' },
    { pos: [277.2, -55, -1441.6], canyonWidth: 25, wallHeight: 28, bankingDeg: 0, feature: 'jump_lip' },
    { pos: [258.3, -60, -1510.9], canyonWidth: 28, wallHeight: 14, bankingDeg: 0, feature: 'void_gap', voidGapLengthM: 111 },
    { pos: [239.4, -70, -1586.5], canyonWidth: 30, wallHeight: 34, bankingDeg: 0, feature: 'landing_slope', checkpoint: true },

    // Sector 4:Hanging Icicle Stalactite Corridor
    { pos: [201.6, -74, -1706.2], canyonWidth: 21, wallHeight: 34, bankingDeg: -12, feature: 'stalactite_corridor' },
    { pos: [138.6, -76, -1813.3], canyonWidth: 20, wallHeight: 34, bankingDeg: -16, feature: 'stalactite_corridor' },
    { pos: [50.4, -78, -1901.5], canyonWidth: 20, wallHeight: 34, bankingDeg: -14, feature: 'stalactite_corridor' },
    { pos: [-44.1, -78, -1977.1], canyonWidth: 21, wallHeight: 34, bankingDeg: 10, feature: 'stalactite_corridor' },
    { pos: [-126, -78, -2071.6], canyonWidth: 24, wallHeight: 36, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Sector 5: Stepped Ice Cascade & Sheer Cliff Drop
    { pos: [-182.7, -86, -2185], canyonWidth: 28, wallHeight: 36, bankingDeg: 0, feature: 'stepped_cascade' },
    { pos: [-233.1, -96, -2298.4], canyonWidth: 28, wallHeight: 38, bankingDeg: 0, feature: 'stepped_cascade' },
    { pos: [-277.2, -106, -2411.8], canyonWidth: 28, wallHeight: 38, bankingDeg: 0, feature: 'stepped_cascade' },
    { pos: [-308.7, -106, -2531.5], canyonWidth: 24, wallHeight: 38, bankingDeg: 0, feature: 'cliff_drop' },
    { pos: [-333.9, -148, -2651.2], canyonWidth: 30, wallHeight: 58, bankingDeg: 0, feature: 'chasm_floor' },
    { pos: [-352.8, -138, -2770.9], canyonWidth: 30, wallHeight: 50, bankingDeg: 0, feature: 'landing_slope', checkpoint: true },

    // Sector 6: Subzero Crumbling Sprint
    { pos: [-365.4, -144, -2896.9], canyonWidth: 25, wallHeight: 16, bankingDeg: 0, feature: 'crumbling_bridge' },
    { pos: [-371.7, -152, -3022.9], canyonWidth: 25, wallHeight: 16, bankingDeg: 0, feature: 'crumbling_bridge' },
    { pos: [-371.7, -156, -3148.9], canyonWidth: 28, wallHeight: 34, bankingDeg: 0, feature: 'finish_basin' },
    { pos: [-371.7, -156, -3274.9], canyonWidth: 30, wallHeight: 32, bankingDeg: 0, feature: 'finish_basin' },
  ],
};
