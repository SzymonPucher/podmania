import type { MapDefinition } from '../types';

export const MAP18_WIDOWMAKER_HELIX: MapDefinition = {
  id: 'map18_widowmaker_helix',
  name: 'Widowmaker Spire',
  subtitle: 'Volcanic Helix & Void Leap',
  description:
    'Corkscrews down an obsidian spire into reverse-camber basalt shelves, molten lava pits, a 42m cliff plunge, and a true void gap jump.',
  playable: true,
  difficulty: 'hard',
  biome: 'volcanic',
  medalsMs: {
    gold: 38000,
    silver: 44000,
    bronze: 96000,
  },
  stations: [
    // Sector 1: Steep Volcanic Chute & Void Gap #1
    { pos: [0, 0, 20], canyonWidth: 28, wallHeight: 28, bankingDeg: 0, feature: 'normal' },
    { pos: [0, -14, -105.4], canyonWidth: 26, wallHeight: 30, bankingDeg: 0, feature: 'normal' },
    { pos: [0, -28, -230.8], canyonWidth: 26, wallHeight: 30, bankingDeg: 0, feature: 'normal' },
    { pos: [0, -23, -329.8], canyonWidth: 26, wallHeight: 26, bankingDeg: 0, feature: 'jump_lip' },
    { pos: [0, -28, -402.4], canyonWidth: 28, wallHeight: 16, bankingDeg: 0, feature: 'void_gap', voidGapLengthM: 90 },
    { pos: [0, -38, -481.6], canyonWidth: 30, wallHeight: 32, bankingDeg: 0, feature: 'landing_slope', checkpoint: true },

    // Sector 2: 360° Obsidian Helix Descent
    { pos: [46.2, -40, -593.8], canyonWidth: 38, wallHeight: 16, bankingDeg: -14, feature: 'spiral_helix' },
    { pos: [158.4, -46, -646.6], canyonWidth: 38, wallHeight: 16, bankingDeg: -18, feature: 'spiral_helix' },
    { pos: [270.6, -54, -593.8], canyonWidth: 38, wallHeight: 16, bankingDeg: -18, feature: 'spiral_helix' },
    { pos: [316.8, -62, -481.6], canyonWidth: 38, wallHeight: 16, bankingDeg: -18, feature: 'spiral_helix' },
    { pos: [264, -72, -369.4], canyonWidth: 38, wallHeight: 16, bankingDeg: -18, feature: 'spiral_helix' },
    { pos: [151.8, -82, -349.6], canyonWidth: 38, wallHeight: 16, bankingDeg: -18, feature: 'spiral_helix' },
    { pos: [59.4, -89, -435.4], canyonWidth: 38, wallHeight: 16, bankingDeg: -14, feature: 'spiral_helix' },
    { pos: [39.6, -94, -560.8], canyonWidth: 34, wallHeight: 16, bankingDeg: 0, feature: 'bridge_deck', checkpoint: true },

    // Sector 3: Off-Camber Basalt Shelves
    { pos: [33, -96, -692.8], canyonWidth: 25, wallHeight: 36, bankingDeg: 8, feature: 'off_camber' },
    { pos: [-19.8, -98, -811.6], canyonWidth: 24, wallHeight: 36, bankingDeg: 10, feature: 'off_camber' },
    { pos: [-105.6, -100, -910.6], canyonWidth: 24, wallHeight: 36, bankingDeg: -10, feature: 'off_camber' },
    { pos: [-204.6, -102, -996.4], canyonWidth: 24, wallHeight: 38, bankingDeg: -10, feature: 'off_camber' },
    { pos: [-283.8, -102, -1102], canyonWidth: 26, wallHeight: 38, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Sector 4: Molten Hazard Pit Basin
    { pos: [-336.6, -104, -1220.8], canyonWidth: 32, wallHeight: 40, bankingDeg: 0, feature: 'hazard_pit' },
    { pos: [-376.2, -106, -1346.2], canyonWidth: 32, wallHeight: 40, bankingDeg: 0, feature: 'hazard_pit' },
    { pos: [-402.6, -108, -1471.6], canyonWidth: 32, wallHeight: 40, bankingDeg: 0, feature: 'hazard_pit' },
    { pos: [-402.6, -108, -1603.6], canyonWidth: 26, wallHeight: 40, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Sector 5: Sheer Cliff Plunge & Hairpin
    { pos: [-389.4, -108, -1729], canyonWidth: 24, wallHeight: 38, bankingDeg: 0, feature: 'cliff_drop' },
    { pos: [-376.2, -150, -1854.4], canyonWidth: 30, wallHeight: 60, bankingDeg: 0, feature: 'chasm_floor' },
    { pos: [-363, -140, -1979.8], canyonWidth: 30, wallHeight: 52, bankingDeg: 0, feature: 'landing_slope' },
    { pos: [-330, -144, -2105.2], canyonWidth: 22, wallHeight: 46, bankingDeg: 16, feature: 'normal' },
    { pos: [-250.8, -146, -2204.2], canyonWidth: 22, wallHeight: 46, bankingDeg: 16, feature: 'normal', checkpoint: true },

    // Sector 6: Steep Finish Chute
    { pos: [-151.8, -158, -2290], canyonWidth: 26, wallHeight: 44, bankingDeg: 0, feature: 'normal' },
    { pos: [-52.8, -172, -2375.8], canyonWidth: 26, wallHeight: 44, bankingDeg: 0, feature: 'normal' },
    { pos: [46.2, -178, -2461.6], canyonWidth: 28, wallHeight: 42, bankingDeg: 0, feature: 'finish_basin' },
    { pos: [145.2, -178, -2547.4], canyonWidth: 30, wallHeight: 40, bankingDeg: 0, feature: 'finish_basin' },
  ],
};
