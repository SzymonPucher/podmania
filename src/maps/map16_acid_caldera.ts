import type { MapDefinition } from '../types';

export const MAP16_ACID_CALDERA: MapDefinition = {
  id: 'map16_acid_caldera',
  name: 'Sulfur Acid Caldera',
  subtitle: 'Caustic Ledge & Crumbling Span',
  description:
    'Boiling acid floor basins that force pods onto narrow outer stone ledges, crumbling ancient viaducts, quicksand silt, and a stalactite cavern.',
  playable: true,
  difficulty: 'hard',
  biome: 'badlands',
  medalsMs: {
    gold: 34000,
    silver: 40000,
    bronze: 89000,
  },
  stations: [
    // Sector 1: Half-Rock Canyon & First Acid Basin
    { pos: [0, 0, 20], canyonWidth: 28, wallHeight: 28, bankingDeg: 0, feature: 'normal' },
    { pos: [0, -4, -97.8], canyonWidth: 26, wallHeight: 30, bankingDeg: 0, feature: 'half_rock_left' },
    { pos: [-22.3, -8, -215.6], canyonWidth: 26, wallHeight: 32, bankingDeg: -8, feature: 'half_rock_right' },
    { pos: [-74.4, -10, -327.2], canyonWidth: 32, wallHeight: 34, bankingDeg: 0, feature: 'hazard_pit' },
    { pos: [-136.4, -12, -438.8], canyonWidth: 32, wallHeight: 34, bankingDeg: 0, feature: 'hazard_pit' },
    { pos: [-198.4, -12, -550.4], canyonWidth: 28, wallHeight: 34, bankingDeg: -8, feature: 'normal', checkpoint: true },

    // Sector 2: Stalactite Acid Cavern
    { pos: [-266.6, -14, -655.8], canyonWidth: 22, wallHeight: 34, bankingDeg: -12, feature: 'stalactite_corridor' },
    { pos: [-316.2, -16, -767.4], canyonWidth: 21, wallHeight: 34, bankingDeg: -14, feature: 'stalactite_corridor' },
    { pos: [-328.6, -18, -891.4], canyonWidth: 21, wallHeight: 34, bankingDeg: 10, feature: 'stalactite_corridor' },
    { pos: [-291.4, -18, -1009.2], canyonWidth: 22, wallHeight: 34, bankingDeg: 14, feature: 'stalactite_corridor' },
    { pos: [-223.2, -18, -1114.6], canyonWidth: 26, wallHeight: 34, bankingDeg: 6, feature: 'normal', checkpoint: true },

    // Sector 3: Crumbling Stone Bridge over Acid Gorge
    { pos: [-148.8, -20, -1220], canyonWidth: 26, wallHeight: 16, bankingDeg: 0, feature: 'crumbling_bridge' },
    { pos: [-74.4, -22, -1325.4], canyonWidth: 26, wallHeight: 16, bankingDeg: 0, feature: 'crumbling_bridge' },
    { pos: [0, -24, -1430.8], canyonWidth: 26, wallHeight: 16, bankingDeg: 0, feature: 'crumbling_bridge' },
    { pos: [68.2, -24, -1542.4], canyonWidth: 28, wallHeight: 32, bankingDeg: 8, feature: 'normal', checkpoint: true },

    // Sector 4: Deep Silt Trench
    { pos: [136.4, -26, -1654], canyonWidth: 34, wallHeight: 34, bankingDeg: 0, feature: 'silt_trench' },
    { pos: [198.4, -28, -1765.6], canyonWidth: 34, wallHeight: 34, bankingDeg: 0, feature: 'silt_trench' },
    { pos: [241.8, -30, -1883.4], canyonWidth: 34, wallHeight: 34, bankingDeg: -8, feature: 'silt_trench' },
    { pos: [254.2, -30, -2007.4], canyonWidth: 26, wallHeight: 36, bankingDeg: -12, feature: 'normal', checkpoint: true },

    // Sector 5: Main Caldera Acid Pit & Narrow Squeeze
    { pos: [229.4, -32, -2131.4], canyonWidth: 32, wallHeight: 38, bankingDeg: 0, feature: 'hazard_pit' },
    { pos: [192.2, -34, -2255.4], canyonWidth: 32, wallHeight: 38, bankingDeg: 0, feature: 'hazard_pit' },
    { pos: [155, -36, -2379.4], canyonWidth: 32, wallHeight: 38, bankingDeg: 0, feature: 'hazard_pit' },
    { pos: [117.8, -38, -2503.4], canyonWidth: 20, wallHeight: 40, bankingDeg: 10, feature: 'half_rock_left' },
    { pos: [86.8, -40, -2627.4], canyonWidth: 24, wallHeight: 38, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Sector 6: Steep Caldera Plunge to Finish
    { pos: [68.2, -54, -2751.4], canyonWidth: 26, wallHeight: 38, bankingDeg: 0, feature: 'normal' },
    { pos: [55.8, -68, -2875.4], canyonWidth: 26, wallHeight: 38, bankingDeg: 0, feature: 'normal' },
    { pos: [55.8, -74, -2999.4], canyonWidth: 28, wallHeight: 36, bankingDeg: 0, feature: 'finish_basin' },
    { pos: [55.8, -74, -3123.4], canyonWidth: 30, wallHeight: 34, bankingDeg: 0, feature: 'finish_basin' },
  ],
};
