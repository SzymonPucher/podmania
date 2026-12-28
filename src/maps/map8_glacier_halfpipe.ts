import type { MapDefinition } from '../types';

export const MAP8_GLACIER_HALFPIPE: MapDefinition = {
  id: 'map8_glacier_halfpipe',
  name: 'Glacial U-Trough',
  subtitle: 'Carved Snow Half-Pipe',
  description:
    'Smooth snow-carved half-pipe channels, gentle four-step glacial cascades, meltwater cooling crossings, and a fast downhill chute.',
  playable: true,
  difficulty: 'easy',
  biome: 'glacier',
  medalsMs: {
    gold: 28000,
    silver: 33000,
    bronze: 70000,
  },
  stations: [
    // Sector 1: Steep Opening Chute
    { pos: [0, 0, 20], canyonWidth: 30, wallHeight: 24, bankingDeg: 0, feature: 'normal' },
    { pos: [0, -12, -96.1], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'normal' },
    { pos: [-12.9, -24, -218.6], canyonWidth: 32, wallHeight: 28, bankingDeg: -6, feature: 'half_pipe' },
    { pos: [-58, -28, -334.7], canyonWidth: 32, wallHeight: 30, bankingDeg: -10, feature: 'half_pipe' },
    { pos: [-129, -28, -444.4], canyonWidth: 32, wallHeight: 30, bankingDeg: -10, feature: 'half_pipe', checkpoint: true },

    // Sector 2: S-Bend Half-Pipe
    { pos: [-212.8, -28, -541.1], canyonWidth: 32, wallHeight: 30, bankingDeg: -8, feature: 'half_pipe' },
    { pos: [-277.3, -28, -650.8], canyonWidth: 32, wallHeight: 30, bankingDeg: 10, feature: 'half_pipe' },
    { pos: [-303.1, -28, -773.3], canyonWidth: 32, wallHeight: 30, bankingDeg: 12, feature: 'half_pipe' },
    { pos: [-277.3, -28, -895.9], canyonWidth: 30, wallHeight: 30, bankingDeg: 8, feature: 'normal', checkpoint: true },

    // Sector 3: Glacial Stepped Cascade
    { pos: [-225.7, -34, -1012], canyonWidth: 30, wallHeight: 32, bankingDeg: 0, feature: 'stepped_cascade' },
    { pos: [-167.7, -42, -1128.1], canyonWidth: 30, wallHeight: 34, bankingDeg: 0, feature: 'stepped_cascade' },
    { pos: [-109.6, -50, -1244.2], canyonWidth: 30, wallHeight: 34, bankingDeg: 0, feature: 'stepped_cascade' },
    { pos: [-51.6, -58, -1360.3], canyonWidth: 30, wallHeight: 34, bankingDeg: 0, feature: 'stepped_cascade' },
    { pos: [0, -62, -1476.4], canyonWidth: 32, wallHeight: 32, bankingDeg: 0, feature: 'water_ford', checkpoint: true },

    // Sector 4: Meltwater Basin & Cave Arch
    { pos: [51.6, -62, -1598.9], canyonWidth: 32, wallHeight: 30, bankingDeg: 6, feature: 'water_ford' },
    { pos: [116.1, -62, -1715], canyonWidth: 28, wallHeight: 32, bankingDeg: 10, feature: 'cave' },
    { pos: [187.1, -64, -1824.7], canyonWidth: 28, wallHeight: 32, bankingDeg: 12, feature: 'cave' },
    { pos: [238.7, -64, -1947.2], canyonWidth: 28, wallHeight: 32, bankingDeg: -8, feature: 'cave' },
    { pos: [251.6, -62, -2076.2], canyonWidth: 30, wallHeight: 32, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Sector 5: Shelf Jump & Final Half-Pipe
    { pos: [238.7, -58, -2198.8], canyonWidth: 28, wallHeight: 30, bankingDeg: 0, feature: 'jump_lip' },
    { pos: [219.3, -80, -2321.3], canyonWidth: 32, wallHeight: 44, bankingDeg: 0, feature: 'chasm_floor' },
    { pos: [200, -72, -2443.9], canyonWidth: 32, wallHeight: 38, bankingDeg: 0, feature: 'landing_slope' },
    { pos: [180.6, -76, -2566.4], canyonWidth: 32, wallHeight: 34, bankingDeg: -8, feature: 'half_pipe', checkpoint: true },

    // Sector 6: Downhill Glacial Sprint
    { pos: [154.8, -88, -2695.4], canyonWidth: 30, wallHeight: 34, bankingDeg: 0, feature: 'normal' },
    { pos: [141.9, -100, -2824.4], canyonWidth: 30, wallHeight: 34, bankingDeg: 0, feature: 'normal' },
    { pos: [135.5, -104, -2953.4], canyonWidth: 32, wallHeight: 32, bankingDeg: 0, feature: 'finish_basin' },
    { pos: [135.5, -104, -3082.4], canyonWidth: 34, wallHeight: 30, bankingDeg: 0, feature: 'finish_basin' },
  ],
};
