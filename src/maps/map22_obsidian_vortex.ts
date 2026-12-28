import type { MapDefinition } from '../types';

export const MAP22_OBSIDIAN_VORTEX: MapDefinition = {
  id: 'map22_obsidian_vortex',
  name: 'Obsidian Vortex',
  subtitle: 'Starlight Spiral & Plasma Pit',
  description:
    'Midnight starlight crucible combining a 360° corkscrew helix, barrier chicanes, toxic hazard trenches, an elevated viaduct span, and a void jump.',
  playable: true,
  difficulty: 'expert',
  biome: 'starlight',
  medalsMs: {
    gold: 39000,
    silver: 45000,
    bronze: 105000,
  },
  stations: [
    // Sector 1: Barrier Chicane Launch
    { pos: [0, 0, 20], canyonWidth: 26, wallHeight: 26, bankingDeg: 0, feature: 'normal' },
    { pos: [0, -6, -93], canyonWidth: 26, wallHeight: 26, bankingDeg: 0, feature: 'half_rock_left' },
    { pos: [0, -12, -206.1], canyonWidth: 26, wallHeight: 26, bankingDeg: 0, feature: 'half_rock_right' },
    { pos: [17.8, -16, -319.1], canyonWidth: 26, wallHeight: 28, bankingDeg: 8, feature: 'half_rock_left' },
    { pos: [53.6, -18, -432.2], canyonWidth: 28, wallHeight: 18, bankingDeg: 10, feature: 'bridge_deck', checkpoint: true },

    // Sector 2: 360° Starlight Vortex Helix
    { pos: [125, -24, -527.4], canyonWidth: 25, wallHeight: 16, bankingDeg: 18, feature: 'spiral_helix' },
    { pos: [232.1, -32, -551.2], canyonWidth: 25, wallHeight: 16, bankingDeg: 20, feature: 'spiral_helix' },
    { pos: [321.3, -40, -479.8], canyonWidth: 25, wallHeight: 16, bankingDeg: 20, feature: 'spiral_helix' },
    { pos: [333.2, -48, -366.7], canyonWidth: 25, wallHeight: 16, bankingDeg: 20, feature: 'spiral_helix' },
    { pos: [255.9, -56, -289.4], canyonWidth: 25, wallHeight: 16, bankingDeg: 20, feature: 'spiral_helix' },
    { pos: [148.8, -64, -307.2], canyonWidth: 25, wallHeight: 16, bankingDeg: 18, feature: 'spiral_helix' },
    { pos: [83.3, -70, -402.4], canyonWidth: 25, wallHeight: 16, bankingDeg: 12, feature: 'spiral_helix' },
    { pos: [77.4, -74, -521.4], canyonWidth: 28, wallHeight: 18, bankingDeg: 0, feature: 'bridge_deck', checkpoint: true },

    // Sector 3: Elevated Viaduct Span & Void Leap
    { pos: [77.4, -78, -640.4], canyonWidth: 32, wallHeight: 30, bankingDeg: 0, feature: 'bridge_deck' },
    { pos: [77.4, -82, -759.4], canyonWidth: 32, wallHeight: 30, bankingDeg: 0, feature: 'bridge_deck' },
    { pos: [77.4, -86, -878.4], canyonWidth: 32, wallHeight: 30, bankingDeg: 0, feature: 'bridge_deck' },
    { pos: [77.4, -98, -991.5], canyonWidth: 26, wallHeight: 28, bankingDeg: 0, feature: 'normal' },
    { pos: [77.4, -93, -1074.8], canyonWidth: 26, wallHeight: 24, bankingDeg: 0, feature: 'jump_lip' },
    { pos: [77.4, -98, -1140.2], canyonWidth: 28, wallHeight: 14, bankingDeg: 0, feature: 'void_gap' },
    { pos: [77.4, -108, -1211.6], canyonWidth: 30, wallHeight: 30, bankingDeg: 0, feature: 'landing_slope', checkpoint: true },

    // Sector 4: Starlight Cavern & Wallride Bowl
    { pos: [53.6, -112, -1324.7], canyonWidth: 22, wallHeight: 34, bankingDeg: -12, feature: 'cave' },
    { pos: [-5.9, -114, -1425.8], canyonWidth: 22, wallHeight: 34, bankingDeg: -16, feature: 'cave' },
    { pos: [-89.2, -114, -1509.1], canyonWidth: 22, wallHeight: 34, bankingDeg: -14, feature: 'cave' },
    { pos: [-184.4, -114, -1580.5], canyonWidth: 32, wallHeight: 32, bankingDeg: 24, feature: 'wallride_bowl' },
    { pos: [-279.6, -114, -1663.8], canyonWidth: 34, wallHeight: 34, bankingDeg: 28, feature: 'wallride_bowl' },
    { pos: [-339.1, -114, -1770.9], canyonWidth: 30, wallHeight: 32, bankingDeg: 14, feature: 'normal', checkpoint: true },

    // Sector 5: Glowing Hazard Trench & Debris Sprint
    { pos: [-362.9, -116, -1889.9], canyonWidth: 32, wallHeight: 34, bankingDeg: 0, feature: 'hazard_pit' },
    { pos: [-368.9, -118, -2008.9], canyonWidth: 32, wallHeight: 34, bankingDeg: 0, feature: 'hazard_pit' },
    { pos: [-368.9, -120, -2127.9], canyonWidth: 28, wallHeight: 32, bankingDeg: 0, feature: 'debris_field' },
    { pos: [-368.9, -134, -2246.9], canyonWidth: 28, wallHeight: 32, bankingDeg: 0, feature: 'debris_field' },
    { pos: [-368.9, -144, -2365.9], canyonWidth: 28, wallHeight: 32, bankingDeg: 0, feature: 'finish_basin' },
    { pos: [-368.9, -144, -2484.9], canyonWidth: 30, wallHeight: 30, bankingDeg: 0, feature: 'finish_basin' },
  ],
};
