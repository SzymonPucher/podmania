import type { MapDefinition } from '../types';

export const MAP7_EMERALD_OASIS_LOOP: MapDefinition = {
  id: 'map7_emerald_oasis_loop',
  name: 'Oasis Mirage Circuit',
  subtitle: '3-Lap Desert Oasis Loop',
  description:
    'Flowing 3-lap desert-geode circuit featuring a wide double-apex sweeper, cooling oasis river ford, half-pipe trough, and rolling dunes.',
  playable: true,
  difficulty: 'easy',
  biome: 'desert_geode',
  isLoop: true,
  laps: 3,
  medalsMs: {
    gold: 67000,
    silver: 76000,
    bronze: 141000,
  },
  stations: [
    // Start/Finish Straight (heading -Z around x=0)
    { pos: [0, 0, 0], canyonWidth: 32, wallHeight: 24, bankingDeg: 0, feature: 'finish_basin' },
    { pos: [0, 0, -106.4], canyonWidth: 32, wallHeight: 24, bankingDeg: 0, feature: 'normal' },
    { pos: [16.8, -2, -212.8], canyonWidth: 32, wallHeight: 26, bankingDeg: 8, feature: 'double_apex' },
    { pos: [72.8, -4, -308], canyonWidth: 32, wallHeight: 28, bankingDeg: 14, feature: 'double_apex' },
    { pos: [156.8, -4, -369.6], canyonWidth: 32, wallHeight: 28, bankingDeg: 10, feature: 'double_apex', checkpoint: true },

    // Second Apex & Oasis Water Ford
    { pos: [257.6, -4, -392], canyonWidth: 32, wallHeight: 28, bankingDeg: 14, feature: 'double_apex' },
    { pos: [352.8, -4, -352.8], canyonWidth: 34, wallHeight: 24, bankingDeg: 10, feature: 'water_ford' },
    { pos: [425.6, -4, -274.4], canyonWidth: 34, wallHeight: 24, bankingDeg: 6, feature: 'water_ford' },
    { pos: [464.8, -2, -173.6], canyonWidth: 32, wallHeight: 26, bankingDeg: 8, feature: 'normal' },
    { pos: [476, 0, -61.6], canyonWidth: 32, wallHeight: 26, bankingDeg: 6, feature: 'tabletop_jump', checkpoint: true },

    // Backstretch Tabletop & Half-Pipe
    { pos: [470.4, 0, 50.4], canyonWidth: 32, wallHeight: 26, bankingDeg: 0, feature: 'tabletop_jump' },
    { pos: [442.4, 0, 156.8], canyonWidth: 32, wallHeight: 28, bankingDeg: 8, feature: 'half_pipe' },
    { pos: [386.4, 2, 252], canyonWidth: 32, wallHeight: 28, bankingDeg: 12, feature: 'half_pipe' },
    { pos: [302.4, 2, 324.8], canyonWidth: 32, wallHeight: 28, bankingDeg: 12, feature: 'half_pipe' },
    { pos: [201.6, 2, 358.4], canyonWidth: 30, wallHeight: 26, bankingDeg: 8, feature: 'normal', checkpoint: true },

    // Final Dune Sweeper back to Start/Finish
    { pos: [100.8, 2, 341.6], canyonWidth: 32, wallHeight: 24, bankingDeg: 10, feature: 'sand_dunes' },
    { pos: [28, 1, 280], canyonWidth: 32, wallHeight: 24, bankingDeg: 12, feature: 'sand_dunes' },
    { pos: [-5.6, 0, 196], canyonWidth: 32, wallHeight: 24, bankingDeg: 6, feature: 'normal' },
    { pos: [0, 0, 100.8], canyonWidth: 32, wallHeight: 24, bankingDeg: 0, feature: 'finish_basin', checkpoint: true },
  ],
};
