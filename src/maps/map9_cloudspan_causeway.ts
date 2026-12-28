import type { MapDefinition } from '../types';

export const MAP9_CLOUDSPAN_CAUSEWAY: MapDefinition = {
  id: 'map9_cloudspan_causeway',
  name: 'Cloudspan Causeway',
  subtitle: 'High-Altitude Skybridge',
  description:
    'Broad suspended skybridges with stone arch rib cages, gentle tabletop plateau jumps, a sweeping double-apex curve, and a wide funnel finish.',
  playable: true,
  difficulty: 'easy',
  biome: 'skyway',
  medalsMs: {
    gold: 27000,
    silver: 32000,
    bronze: 68000,
  },
  stations: [
    // Sector 1: Skybridge Promenade
    { pos: [0, 0, 20], canyonWidth: 30, wallHeight: 12, bankingDeg: 0, feature: 'bridge_deck' },
    { pos: [0, -6, -99.7], canyonWidth: 30, wallHeight: 12, bankingDeg: 0, feature: 'bridge_deck' },
    { pos: [0, -12, -226], canyonWidth: 30, wallHeight: 12, bankingDeg: 0, feature: 'tabletop_jump' },
    { pos: [0, -12, -352.4], canyonWidth: 30, wallHeight: 12, bankingDeg: 0, feature: 'tabletop_jump' },
    { pos: [16, -12, -478.7], canyonWidth: 30, wallHeight: 14, bankingDeg: 6, feature: 'bridge_deck', checkpoint: true },

    // Sector 2: Cloud Double-Apex Sweeper
    { pos: [63.8, -14, -598.4], canyonWidth: 32, wallHeight: 16, bankingDeg: 14, feature: 'double_apex' },
    { pos: [153, -14, -691.5], canyonWidth: 32, wallHeight: 16, bankingDeg: 14, feature: 'double_apex' },
    { pos: [259.4, -14, -744.7], canyonWidth: 32, wallHeight: 16, bankingDeg: 6, feature: 'double_apex' },
    { pos: [365.8, -14, -811.2], canyonWidth: 32, wallHeight: 16, bankingDeg: 14, feature: 'double_apex' },
    { pos: [438.9, -14, -917.6], canyonWidth: 30, wallHeight: 16, bankingDeg: 10, feature: 'bridge_deck', checkpoint: true },

    // Sector 3: Sky-Arch Rib Span
    { pos: [465.5, -16, -1044], canyonWidth: 30, wallHeight: 22, bankingDeg: 0, feature: 'rock_arch_sequence' },
    { pos: [465.5, -18, -1177], canyonWidth: 30, wallHeight: 22, bankingDeg: 0, feature: 'rock_arch_sequence' },
    { pos: [445.6, -20, -1310], canyonWidth: 30, wallHeight: 22, bankingDeg: -8, feature: 'rock_arch_sequence' },
    { pos: [392.4, -22, -1429.7], canyonWidth: 30, wallHeight: 18, bankingDeg: -10, feature: 'normal', checkpoint: true },

    // Sector 4: Wide Plaza Funnel Entry
    { pos: [319.2, -24, -1542.7], canyonWidth: 54, wallHeight: 18, bankingDeg: 0, feature: 'funnel_squeeze' },
    { pos: [246.1, -26, -1655.8], canyonWidth: 42, wallHeight: 18, bankingDeg: 0, feature: 'funnel_squeeze' },
    { pos: [172.9, -28, -1768.8], canyonWidth: 28, wallHeight: 18, bankingDeg: 0, feature: 'funnel_squeeze' },
    { pos: [99.8, -28, -1881.9], canyonWidth: 23, wallHeight: 16, bankingDeg: 0, feature: 'bridge_deck', checkpoint: true },

    // Sector 5: Elevated Tabletop & Banked Return
    { pos: [33.3, -28, -2001.6], canyonWidth: 28, wallHeight: 14, bankingDeg: -10, feature: 'bridge_deck' },
    { pos: [-19.9, -28, -2127.9], canyonWidth: 30, wallHeight: 14, bankingDeg: -10, feature: 'tabletop_jump' },
    { pos: [-46.5, -28, -2254.3], canyonWidth: 30, wallHeight: 14, bankingDeg: 0, feature: 'tabletop_jump' },
    { pos: [-46.5, -30, -2387.3], canyonWidth: 30, wallHeight: 14, bankingDeg: 0, feature: 'bridge_deck', checkpoint: true },

    // Sector 6: Steep Causeway Finish
    { pos: [-46.5, -42, -2520.3], canyonWidth: 28, wallHeight: 14, bankingDeg: 0, feature: 'bridge_deck' },
    { pos: [-46.5, -54, -2653.3], canyonWidth: 28, wallHeight: 14, bankingDeg: 0, feature: 'bridge_deck' },
    { pos: [-46.5, -58, -2786.3], canyonWidth: 30, wallHeight: 18, bankingDeg: 0, feature: 'finish_basin' },
    { pos: [-46.5, -58, -2919.3], canyonWidth: 32, wallHeight: 20, bankingDeg: 0, feature: 'finish_basin' },
  ],
};
