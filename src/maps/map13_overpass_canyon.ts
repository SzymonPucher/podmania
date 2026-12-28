import type { MapDefinition } from '../types';

export const MAP13_OVERPASS_CANYON: MapDefinition = {
  id: 'map13_overpass_canyon',
  name: 'Twin-Span Viaduct',
  subtitle: 'Split-Route Geode Gorge',
  description:
    'Multi-tier route playground combining split ridge channels, an asymmetric canyon fork, a 56m split terrace, tabletop jumps, and a geode cavern.',
  playable: true,
  difficulty: 'medium',
  biome: 'desert_geode',
  medalsMs: {
    gold: 29000,
    silver: 34000,
    bronze: 79000,
  },
  stations: [
    // Sector 1: Stone Arch Entry & Twin-Channel Ridge Split
    { pos: [0, 0, 20], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'rock_arch_sequence' },
    { pos: [0, -2, -97.8], canyonWidth: 34, wallHeight: 28, bankingDeg: 0, feature: 'ridge_split' },
    { pos: [0, -4, -221.8], canyonWidth: 34, wallHeight: 28, bankingDeg: 0, feature: 'ridge_split' },
    { pos: [0, -6, -345.8], canyonWidth: 34, wallHeight: 28, bankingDeg: 0, feature: 'ridge_split' },
    { pos: [18.6, -8, -469.8], canyonWidth: 30, wallHeight: 30, bankingDeg: 8, feature: 'landing_slope', checkpoint: true },

    // Sector 2: Asymmetric Fork & River Crossing
    { pos: [74.4, -10, -581.4], canyonWidth: 46, wallHeight: 32, bankingDeg: 6, feature: 'asymmetric_fork' },
    { pos: [148.8, -12, -686.8], canyonWidth: 46, wallHeight: 34, bankingDeg: 0, feature: 'asymmetric_fork' },
    { pos: [229.4, -14, -786], canyonWidth: 46, wallHeight: 34, bankingDeg: 0, feature: 'asymmetric_fork' },
    { pos: [303.8, -14, -891.4], canyonWidth: 34, wallHeight: 28, bankingDeg: 0, feature: 'water_ford' },
    { pos: [359.6, -14, -1003], canyonWidth: 30, wallHeight: 30, bankingDeg: -8, feature: 'normal', checkpoint: true },

    // Sector 3: Geode Hairpin Cavern
    { pos: [390.6, -16, -1120.8], canyonWidth: 24, wallHeight: 34, bankingDeg: -12, feature: 'cave' },
    { pos: [378.2, -18, -1238.6], canyonWidth: 22, wallHeight: 34, bankingDeg: -16, feature: 'cave' },
    { pos: [316.2, -18, -1344], canyonWidth: 22, wallHeight: 34, bankingDeg: -16, feature: 'cave' },
    { pos: [229.4, -16, -1424.6], canyonWidth: 24, wallHeight: 34, bankingDeg: -8, feature: 'cave', checkpoint: true },

    // Sector 4: 56m Split Terrace
    { pos: [136.4, -16, -1505.2], canyonWidth: 56, wallHeight: 30, bankingDeg: 0, feature: 'split_terrace' },
    { pos: [43.4, -16, -1592], canyonWidth: 56, wallHeight: 30, bankingDeg: 0, feature: 'split_terrace' },
    { pos: [-43.4, -16, -1685], canyonWidth: 56, wallHeight: 30, bankingDeg: 0, feature: 'split_terrace' },
    { pos: [-117.8, -18, -1784.2], canyonWidth: 34, wallHeight: 30, bankingDeg: 0, feature: 'landing_slope', checkpoint: true },

    // Sector 5: Elevated Tabletop Plateau Span
    { pos: [-173.6, -20, -1895.8], canyonWidth: 32, wallHeight: 32, bankingDeg: 0, feature: 'tabletop_jump' },
    { pos: [-217, -22, -2013.6], canyonWidth: 32, wallHeight: 32, bankingDeg: 0, feature: 'tabletop_jump' },
    { pos: [-248, -24, -2137.6], canyonWidth: 32, wallHeight: 32, bankingDeg: 0, feature: 'tabletop_jump' },
    { pos: [-260.4, -26, -2261.6], canyonWidth: 30, wallHeight: 32, bankingDeg: 0, feature: 'landing_slope', checkpoint: true },

    // Sector 6: Steep Finish Chute
    { pos: [-260.4, -38, -2385.6], canyonWidth: 28, wallHeight: 34, bankingDeg: 0, feature: 'rock_arch_sequence' },
    { pos: [-260.4, -52, -2509.6], canyonWidth: 28, wallHeight: 34, bankingDeg: 0, feature: 'normal' },
    { pos: [-260.4, -56, -2633.6], canyonWidth: 30, wallHeight: 32, bankingDeg: 0, feature: 'finish_basin' },
    { pos: [-260.4, -56, -2757.6], canyonWidth: 32, wallHeight: 30, bankingDeg: 0, feature: 'finish_basin' },
  ],
};
