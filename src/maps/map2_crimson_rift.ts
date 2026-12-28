import type { MapDefinition } from '../types';

export const MAP2_CRIMSON_RIFT: MapDefinition = {
  id: 'map2_crimson_rift',
  name: 'Crimson Rift',
  subtitle: 'Basalt Spire Trench',
  description:
    'Volcanic basalt canyon with twin-ledge ridge splits, deep chasm plunges, and a glowing lava-tube cavern.',
  playable: true,
  difficulty: 'hard',
  biome: 'volcanic',
  medalsMs: {
    gold: 36000,
    silver: 42000,
    bronze: 73000,
  },
  stations: [
    // Sector 1: Obsidian Launch (0 - 380m) — straight & sweeping turn with half-track rock barriers
    { pos: [0, 0, 20], canyonWidth: 28, wallHeight: 26, bankingDeg: 0, feature: 'normal' },
    { pos: [0, 0, -86.2], canyonWidth: 28, wallHeight: 28, bankingDeg: 0, feature: 'half_rock_left' },
    { pos: [-22.5, 2, -211.2], canyonWidth: 26, wallHeight: 30, bankingDeg: -8, feature: 'half_rock_right' },
    { pos: [-85, 4, -330], canyonWidth: 26, wallHeight: 34, bankingDeg: -12, feature: 'half_rock_left' },
    { pos: [-168.7, 6, -436.2], canyonWidth: 30, wallHeight: 36, bankingDeg: -10, feature: 'normal', checkpoint: true },

    // Sector 2: Twin-Ledge Basalt Split (380 - 860m) — raised center spine divides left/right channels
    { pos: [-268.7, 6, -530], canyonWidth: 34, wallHeight: 38, bankingDeg: 0, feature: 'ridge_split' },
    { pos: [-368.7, 5, -623.7], canyonWidth: 36, wallHeight: 40, bankingDeg: 0, feature: 'ridge_split' },
    { pos: [-443.7, 4, -736.2], canyonWidth: 34, wallHeight: 40, bankingDeg: 6, feature: 'ridge_split' },
    { pos: [-481.2, 2, -867.5], canyonWidth: 32, wallHeight: 38, bankingDeg: 8, feature: 'ridge_split' },
    { pos: [-462.5, 0, -998.7], canyonWidth: 26, wallHeight: 38, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Sector 3: Obsidian Chasm Jump (860 - 1340m) — high-speed launch across molten rift
    { pos: [-406.2, -2, -1123.7], canyonWidth: 24, wallHeight: 40, bankingDeg: 0, feature: 'normal' },
    { pos: [-331.2, 2, -1236.2], canyonWidth: 24, wallHeight: 38, bankingDeg: 0, feature: 'jump_lip' },
    { pos: [-250, -24, -1336.2], canyonWidth: 30, wallHeight: 52, bankingDeg: 0, feature: 'chasm_floor' },
    { pos: [-162.5, -14, -1436.2], canyonWidth: 30, wallHeight: 44, bankingDeg: 0, feature: 'landing_slope' },
    { pos: [-68.7, -18, -1542.5], canyonWidth: 26, wallHeight: 42, bankingDeg: 10, feature: 'landing_slope', checkpoint: true },

    // Sector 4: Lava Tube Cavern (1230 - 1720m)
    { pos: [31.3, -20, -1642.5], canyonWidth: 22, wallHeight: 34, bankingDeg: 12, feature: 'cave' },
    { pos: [137.5, -22, -1736.2], canyonWidth: 22, wallHeight: 32, bankingDeg: 14, feature: 'cave' },
    { pos: [243.8, -22, -1836.2], canyonWidth: 22, wallHeight: 32, bankingDeg: -10, feature: 'cave' },
    { pos: [306.3, -20, -1955], canyonWidth: 22, wallHeight: 34, bankingDeg: -14, feature: 'cave' },
    { pos: [300, -18, -2080], canyonWidth: 24, wallHeight: 36, bankingDeg: -8, feature: 'cave', checkpoint: true },

    // Sector 5: Caldera Ridge & Cliff Plunge (1720 - 2240m)
    { pos: [250, -14, -2205], canyonWidth: 32, wallHeight: 40, bankingDeg: 0, feature: 'ridge_split' },
    { pos: [187.5, -10, -2330], canyonWidth: 32, wallHeight: 40, bankingDeg: 0, feature: 'ridge_split' },
    { pos: [131.3, -6, -2448.7], canyonWidth: 24, wallHeight: 38, bankingDeg: 0, feature: 'normal' },
    { pos: [81.3, -4, -2561.2], canyonWidth: 24, wallHeight: 36, bankingDeg: 0, feature: 'cliff_drop' },
    { pos: [37.5, -46, -2673.7], canyonWidth: 30, wallHeight: 62, bankingDeg: 0, feature: 'chasm_floor' },
    { pos: [6.3, -36, -2786.2], canyonWidth: 28, wallHeight: 52, bankingDeg: 0, feature: 'landing_slope', checkpoint: true },

    // Sector 6: Basalt Sprint to Finish (2225 - 2600m)
    { pos: [-12.5, -38, -2911.2], canyonWidth: 26, wallHeight: 50, bankingDeg: -8, feature: 'normal' },
    { pos: [-6.2, -38, -3036.2], canyonWidth: 26, wallHeight: 50, bankingDeg: 8, feature: 'normal' },
    { pos: [12.5, -38, -3161.2], canyonWidth: 28, wallHeight: 48, bankingDeg: 0, feature: 'finish_basin' },
    { pos: [18.8, -38, -3280], canyonWidth: 30, wallHeight: 46, bankingDeg: 0, feature: 'finish_basin' },
  ],
};
