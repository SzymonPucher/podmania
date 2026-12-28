import type { MapDefinition } from '../types';

export const MAP6_SUNSTONE_ARCHES: MapDefinition = {
  id: 'map6_sunstone_arches',
  name: 'Sunstone Arches',
  subtitle: 'Sandstone Arch Valley',
  description:
    'Wide sunlit canyon spanned by natural sandstone arches, cooling river fords, a smooth half-pipe trough, and tabletop mesa ramps.',
  playable: true,
  difficulty: 'easy',
  biome: 'desert',
  medalsMs: {
    gold: 28000,
    silver: 33000,
    bronze: 66000,
  },
  stations: [
    // Sector 1: Archway Promenade
    { pos: [0, 0, 20], canyonWidth: 32, wallHeight: 22, bankingDeg: 0, feature: 'normal' },
    { pos: [0, 0, -102.4], canyonWidth: 32, wallHeight: 24, bankingDeg: 0, feature: 'rock_arch_sequence' },
    { pos: [13.6, -2, -231.5], canyonWidth: 30, wallHeight: 26, bankingDeg: 6, feature: 'rock_arch_sequence' },
    { pos: [57.1, -4, -353.9], canyonWidth: 30, wallHeight: 26, bankingDeg: 10, feature: 'rock_arch_sequence' },
    { pos: [129.3, -4, -469.6], canyonWidth: 30, wallHeight: 26, bankingDeg: 8, feature: 'normal', checkpoint: true },

    // Sector 2: Oasis Meltwater Ford
    { pos: [210.9, -6, -571.5], canyonWidth: 34, wallHeight: 22, bankingDeg: 0, feature: 'water_ford' },
    { pos: [292.5, -6, -680.3], canyonWidth: 34, wallHeight: 22, bankingDeg: 0, feature: 'water_ford' },
    { pos: [360.5, -6, -796], canyonWidth: 32, wallHeight: 24, bankingDeg: -8, feature: 'water_ford' },
    { pos: [394.4, -6, -925.1], canyonWidth: 30, wallHeight: 26, bankingDeg: -10, feature: 'normal', checkpoint: true },

    // Sector 3: Sandstone Half-Pipe
    { pos: [387.7, -8, -1061.1], canyonWidth: 32, wallHeight: 28, bankingDeg: 0, feature: 'half_pipe' },
    { pos: [346.9, -10, -1190.4], canyonWidth: 32, wallHeight: 28, bankingDeg: 8, feature: 'half_pipe' },
    { pos: [278.9, -12, -1312.8], canyonWidth: 32, wallHeight: 28, bankingDeg: 10, feature: 'half_pipe' },
    { pos: [197.3, -12, -1428.3], canyonWidth: 32, wallHeight: 28, bankingDeg: 6, feature: 'half_pipe' },
    { pos: [115.7, -12, -1544], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Sector 4: Sunlit Tabletop Mesa
    { pos: [47.7, -12, -1666.4], canyonWidth: 30, wallHeight: 24, bankingDeg: 0, feature: 'tabletop_jump' },
    { pos: [-13.6, -12, -1795.5], canyonWidth: 30, wallHeight: 24, bankingDeg: 0, feature: 'tabletop_jump' },
    { pos: [-74.7, -12, -1924.8], canyonWidth: 30, wallHeight: 24, bankingDeg: 0, feature: 'tabletop_jump' },
    { pos: [-129.1, -14, -2053.9], canyonWidth: 30, wallHeight: 26, bankingDeg: -8, feature: 'normal', checkpoint: true },

    // Sector 5: Canyon Return & Arch Sprint
    { pos: [-156.3, -16, -2183.2], canyonWidth: 30, wallHeight: 28, bankingDeg: -12, feature: 'rock_arch_sequence' },
    { pos: [-142.7, -18, -2319.2], canyonWidth: 30, wallHeight: 28, bankingDeg: -8, feature: 'rock_arch_sequence' },
    { pos: [-101.9, -20, -2448.3], canyonWidth: 30, wallHeight: 26, bankingDeg: 8, feature: 'rock_arch_sequence' },
    { pos: [-54.4, -22, -2577.6], canyonWidth: 30, wallHeight: 26, bankingDeg: 6, feature: 'normal', checkpoint: true },

    // Sector 6: Wide Finish Basin
    { pos: [-20.5, -24, -2713.6], canyonWidth: 32, wallHeight: 24, bankingDeg: 0, feature: 'water_ford' },
    { pos: [-6.7, -24, -2849.6], canyonWidth: 32, wallHeight: 24, bankingDeg: 0, feature: 'normal' },
    { pos: [0, -24, -2985.6], canyonWidth: 32, wallHeight: 22, bankingDeg: 0, feature: 'finish_basin' },
    { pos: [0, -24, -3121.6], canyonWidth: 34, wallHeight: 22, bankingDeg: 0, feature: 'finish_basin' },
  ],
};
