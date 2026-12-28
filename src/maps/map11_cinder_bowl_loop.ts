import type { MapDefinition } from '../types';

export const MAP11_CINDER_BOWL_LOOP: MapDefinition = {
  id: 'map11_cinder_bowl_loop',
  name: 'Cinder Velodrome',
  subtitle: '3-Lap Volcanic Wallride Loop',
  description:
    'High-speed 3-lap basalt stadium circuit built around two towering wallride bowls, a central ridge split, rough volcanic scree, and a four-step cascade.',
  playable: true,
  difficulty: 'medium',
  biome: 'volcanic',
  isLoop: true,
  laps: 3,
  medalsMs: {
    gold: 68000,
    silver: 80000,
    bronze: 167000,
  },
  stations: [
    // Start/Finish Straight (heading -Z at y=0)
    { pos: [0, 0, 0], canyonWidth: 30, wallHeight: 30, bankingDeg: 0, feature: 'finish_basin' },
    { pos: [0, 0, -113], canyonWidth: 30, wallHeight: 30, bankingDeg: 0, feature: 'normal' },
    { pos: [20.3, 2, -226], canyonWidth: 32, wallHeight: 34, bankingDeg: 18, feature: 'wallride_bowl' },
    { pos: [96.1, 6, -322], canyonWidth: 34, wallHeight: 36, bankingDeg: 28, feature: 'wallride_bowl' },
    { pos: [203.4, 10, -372.9], canyonWidth: 34, wallHeight: 36, bankingDeg: 28, feature: 'wallride_bowl' },
    { pos: [316.4, 12, -355.9], canyonWidth: 32, wallHeight: 34, bankingDeg: 18, feature: 'wallride_bowl', checkpoint: true },

    // Backstretch Ridge Split & Scree
    { pos: [412.5, 14, -282.5], canyonWidth: 34, wallHeight: 36, bankingDeg: 8, feature: 'ridge_split' },
    { pos: [480.2, 16, -180.8], canyonWidth: 36, wallHeight: 38, bankingDeg: 0, feature: 'ridge_split' },
    { pos: [514.2, 18, -67.8], canyonWidth: 36, wallHeight: 38, bankingDeg: 0, feature: 'ridge_split' },
    { pos: [519.8, 18, 50.8], canyonWidth: 30, wallHeight: 36, bankingDeg: 0, feature: 'rough_scree' },
    { pos: [502.9, 18, 163.9], canyonWidth: 30, wallHeight: 36, bankingDeg: 6, feature: 'rough_scree', checkpoint: true },

    // South Wallride Bowl & Climb
    { pos: [452, 18, 271.2], canyonWidth: 34, wallHeight: 38, bankingDeg: 24, feature: 'wallride_bowl' },
    { pos: [361.6, 18, 350.3], canyonWidth: 34, wallHeight: 38, bankingDeg: 30, feature: 'wallride_bowl' },
    { pos: [248.6, 18, 384.2], canyonWidth: 34, wallHeight: 38, bankingDeg: 26, feature: 'wallride_bowl' },
    { pos: [141.3, 16, 361.6], canyonWidth: 30, wallHeight: 36, bankingDeg: 14, feature: 'double_apex', checkpoint: true },

    // Stepped Lava-Rock Cascade back down to y=0 Start/Finish
    { pos: [56.5, 14, 299.5], canyonWidth: 28, wallHeight: 34, bankingDeg: 12, feature: 'double_apex' },
    { pos: [11.3, 12, 220.3], canyonWidth: 28, wallHeight: 32, bankingDeg: 4, feature: 'stepped_cascade' },
    { pos: [0, 6, 146.9], canyonWidth: 28, wallHeight: 30, bankingDeg: 0, feature: 'stepped_cascade' },
    { pos: [0, 2, 73.4], canyonWidth: 30, wallHeight: 30, bankingDeg: 0, feature: 'stepped_cascade', checkpoint: true },
  ],
};
