import type { MapDefinition } from '../types';

export const MAP15_SHALE_CASCADE: MapDefinition = {
  id: 'map15_shale_cascade',
  name: 'Shattered Shale Run',
  subtitle: 'Off-Camber & Icicle Cavern',
  description:
    'Glacial meltwater gorge featuring reverse-banked off-camber shale curves, a low-clearance stalactite tunnel, rough scree, and stepped cascades.',
  playable: true,
  difficulty: 'medium',
  biome: 'glacier',
  medalsMs: {
    gold: 31000,
    silver: 36000,
    bronze: 81000,
  },
  stations: [
    // Sector 1: Glacial Scree & Meltwater Ford
    { pos: [0, 0, 20], canyonWidth: 28, wallHeight: 26, bankingDeg: 0, feature: 'normal' },
    { pos: [0, -4, -97.8], canyonWidth: 28, wallHeight: 28, bankingDeg: 0, feature: 'rough_scree' },
    { pos: [14.9, -8, -215.6], canyonWidth: 28, wallHeight: 28, bankingDeg: 6, feature: 'rough_scree' },
    { pos: [49.6, -10, -327.2], canyonWidth: 32, wallHeight: 26, bankingDeg: 0, feature: 'water_ford' },
    { pos: [99.2, -10, -438.8], canyonWidth: 28, wallHeight: 28, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Sector 2: Off-Camber Shale Bends (banked away from turn apex)
    { pos: [167.4, -12, -538], canyonWidth: 26, wallHeight: 30, bankingDeg: -8, feature: 'off_camber' },
    { pos: [254.2, -14, -612.4], canyonWidth: 26, wallHeight: 32, bankingDeg: -10, feature: 'off_camber' },
    { pos: [341, -14, -693], canyonWidth: 26, wallHeight: 32, bankingDeg: 8, feature: 'off_camber' },
    { pos: [390.6, -16, -804.6], canyonWidth: 26, wallHeight: 32, bankingDeg: 10, feature: 'off_camber' },
    { pos: [396.8, -16, -928.6], canyonWidth: 26, wallHeight: 34, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Sector 3: Low-Clearance Icicle Stalactite Corridor
    { pos: [365.8, -18, -1046.4], canyonWidth: 23, wallHeight: 32, bankingDeg: -8, feature: 'stalactite_corridor' },
    { pos: [310, -20, -1158], canyonWidth: 22, wallHeight: 32, bankingDeg: -12, feature: 'stalactite_corridor' },
    { pos: [235.6, -22, -1251], canyonWidth: 22, wallHeight: 32, bankingDeg: -12, feature: 'stalactite_corridor' },
    { pos: [148.8, -22, -1337.8], canyonWidth: 22, wallHeight: 32, bankingDeg: 8, feature: 'stalactite_corridor' },
    { pos: [80.6, -22, -1443.2], canyonWidth: 24, wallHeight: 34, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Sector 4: Giant Four-Step Waterfall Cascade
    { pos: [31, -30, -1554.8], canyonWidth: 28, wallHeight: 36, bankingDeg: 0, feature: 'stepped_cascade' },
    { pos: [-18.6, -40, -1666.4], canyonWidth: 28, wallHeight: 38, bankingDeg: 0, feature: 'stepped_cascade' },
    { pos: [-68.2, -50, -1778], canyonWidth: 28, wallHeight: 38, bankingDeg: 0, feature: 'stepped_cascade' },
    { pos: [-117.8, -60, -1889.6], canyonWidth: 28, wallHeight: 38, bankingDeg: 0, feature: 'stepped_cascade' },
    { pos: [-161.2, -64, -2007.4], canyonWidth: 32, wallHeight: 34, bankingDeg: 0, feature: 'water_ford', checkpoint: true },

    // Sector 5: Technical Narrow Squeeze & Hairpin
    { pos: [-198.4, -66, -2125.2], canyonWidth: 21, wallHeight: 38, bankingDeg: -14, feature: 'normal' },
    { pos: [-192.2, -68, -2243], canyonWidth: 20, wallHeight: 38, bankingDeg: -16, feature: 'normal' },
    { pos: [-136.4, -70, -2348.4], canyonWidth: 21, wallHeight: 38, bankingDeg: 12, feature: 'rough_scree' },
    { pos: [-80.6, -72, -2460], canyonWidth: 24, wallHeight: 36, bankingDeg: 8, feature: 'normal', checkpoint: true },

    // Sector 6: Steep Downhill Finish
    { pos: [-55.8, -86, -2584], canyonWidth: 26, wallHeight: 36, bankingDeg: 0, feature: 'normal' },
    { pos: [-49.6, -100, -2708], canyonWidth: 26, wallHeight: 36, bankingDeg: 0, feature: 'normal' },
    { pos: [-49.6, -104, -2832], canyonWidth: 28, wallHeight: 34, bankingDeg: 0, feature: 'finish_basin' },
    { pos: [-49.6, -104, -2956], canyonWidth: 30, wallHeight: 32, bankingDeg: 0, feature: 'finish_basin' },
  ],
};
