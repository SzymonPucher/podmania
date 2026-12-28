import type { MapDefinition } from '../types';

export const MAP17_REACTOR_GATES_LOOP: MapDefinition = {
  id: 'map17_reactor_gates_loop',
  name: 'Ion Conduit Ring',
  subtitle: '3-Lap Starlight Chicane Circuit',
  description:
    'Twilight starlight 3-lap circuit demanding high-speed threading through alternating barrier chicanes, an elevated skybridge straight, and neon half-pipes.',
  playable: true,
  difficulty: 'hard',
  biome: 'starlight',
  isLoop: true,
  laps: 3,
  medalsMs: {
    gold: 76000,
    silver: 88000,
    bronze: 181000,
  },
  stations: [
    // Start/Finish Straight (heading -Z at y=0)
    { pos: [0, 0, 0], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'finish_basin' },
    { pos: [0, 0, -118], canyonWidth: 28, wallHeight: 26, bankingDeg: 0, feature: 'half_rock_right' },
    { pos: [0, 0, -236], canyonWidth: 28, wallHeight: 26, bankingDeg: 0, feature: 'half_rock_left' },
    { pos: [23.6, 2, -348], canyonWidth: 32, wallHeight: 30, bankingDeg: 20, feature: 'wallride_bowl' },
    { pos: [106.2, 4, -436.6], canyonWidth: 34, wallHeight: 32, bankingDeg: 28, feature: 'wallride_bowl' },
    { pos: [218.4, 6, -477.8], canyonWidth: 34, wallHeight: 32, bankingDeg: 24, feature: 'wallride_bowl', checkpoint: true },

    // East Skybridge Viaduct
    { pos: [336.2, 6, -460.2], canyonWidth: 32, wallHeight: 28, bankingDeg: 8, feature: 'bridge_deck' },
    { pos: [442.4, 6, -395.2], canyonWidth: 32, wallHeight: 28, bankingDeg: 0, feature: 'bridge_deck' },
    { pos: [525.2, 6, -300.8], canyonWidth: 32, wallHeight: 28, bankingDeg: 0, feature: 'bridge_deck' },
    { pos: [572.4, 4, -188.8], canyonWidth: 32, wallHeight: 28, bankingDeg: 0, feature: 'bridge_deck' },
    { pos: [590, 2, -70.8], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'landing_slope', checkpoint: true },

    // Funnel Bottleneck into S-Bend Half-Pipe
    { pos: [584, 2, 47.2], canyonWidth: 54, wallHeight: 28, bankingDeg: 0, feature: 'funnel_squeeze' },
    { pos: [560.6, 2, 159.2], canyonWidth: 36, wallHeight: 28, bankingDeg: 0, feature: 'funnel_squeeze' },
    { pos: [513.4, 2, 265.4], canyonWidth: 24, wallHeight: 30, bankingDeg: 14, feature: 'half_pipe' },
    { pos: [430.8, 2, 354], canyonWidth: 30, wallHeight: 30, bankingDeg: 16, feature: 'half_pipe' },
    { pos: [324.4, 2, 407], canyonWidth: 30, wallHeight: 30, bankingDeg: -12, feature: 'half_pipe' },
    { pos: [218.4, 2, 436.6], canyonWidth: 30, wallHeight: 30, bankingDeg: 16, feature: 'half_pipe', checkpoint: true },

    // Final Chicane Corridor back to Start/Finish
    { pos: [112.2, 2, 407], canyonWidth: 28, wallHeight: 28, bankingDeg: 16, feature: 'normal' },
    { pos: [29.4, 1, 330.4], canyonWidth: 28, wallHeight: 26, bankingDeg: 12, feature: 'half_rock_left' },
    { pos: [0, 0, 224.2], canyonWidth: 28, wallHeight: 26, bankingDeg: 0, feature: 'half_rock_right' },
    { pos: [0, 0, 112.2], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'finish_basin', checkpoint: true },
  ],
};
