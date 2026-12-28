import type { MapDefinition } from '../types';

export const MAP20_SKYFALL_RUINS: MapDefinition = {
  id: 'map20_skyfall_ruins',
  name: 'Skyfall Ruined Viaduct',
  subtitle: 'Crumbling Spans & Void Gaps',
  description:
    'Shattered high-altitude stone viaducts with missing outer slabs, fierce crosswind gusts, rock barrier chicanes, and two must-clear void leaps.',
  playable: true,
  difficulty: 'expert',
  biome: 'skyway',
  medalsMs: {
    gold: 30000,
    silver: 35000,
    bronze: 99000,
  },
  stations: [
    // Sector 1: Steep Launch & First Void Gap
    { pos: [0, 0, 20], canyonWidth: 26, wallHeight: 12, bankingDeg: 0, feature: 'bridge_deck' },
    { pos: [0, -14, -105.4], canyonWidth: 26, wallHeight: 12, bankingDeg: 0, feature: 'bridge_deck' },
    { pos: [0, -28, -230.8], canyonWidth: 26, wallHeight: 12, bankingDeg: 0, feature: 'bridge_deck' },
    { pos: [0, -23, -329.8], canyonWidth: 26, wallHeight: 12, bankingDeg: 0, feature: 'jump_lip' },
    { pos: [0, -28, -402.4], canyonWidth: 28, wallHeight: 12, bankingDeg: 0, feature: 'void_gap' },
    { pos: [0, -38, -481.6], canyonWidth: 28, wallHeight: 16, bankingDeg: 0, feature: 'landing_slope', checkpoint: true },

    // Sector 2: Crumbling Skybridge in Crosswinds
    { pos: [19.8, -40, -607], canyonWidth: 25, wallHeight: 12, bankingDeg: 6, feature: 'crumbling_bridge' },
    { pos: [66, -42, -725.8], canyonWidth: 25, wallHeight: 12, bankingDeg: 10, feature: 'crumbling_bridge' },
    { pos: [138.6, -44, -831.4], canyonWidth: 25, wallHeight: 12, bankingDeg: 10, feature: 'crumbling_bridge' },
    { pos: [224.4, -46, -923.8], canyonWidth: 26, wallHeight: 12, bankingDeg: 0, feature: 'crosswind_zone' },
    { pos: [316.8, -48, -1016.2], canyonWidth: 26, wallHeight: 12, bankingDeg: 0, feature: 'crosswind_zone' },
    { pos: [402.6, -48, -1115.2], canyonWidth: 28, wallHeight: 16, bankingDeg: 0, feature: 'bridge_deck', checkpoint: true },

    // Sector 3: 56m Split Sky Terrace
    { pos: [468.6, -48, -1227.4], canyonWidth: 56, wallHeight: 22, bankingDeg: 0, feature: 'split_terrace' },
    { pos: [514.8, -48, -1346.2], canyonWidth: 56, wallHeight: 22, bankingDeg: 0, feature: 'split_terrace' },
    { pos: [534.6, -48, -1471.6], canyonWidth: 56, wallHeight: 22, bankingDeg: 0, feature: 'split_terrace' },
    { pos: [528, -50, -1597], canyonWidth: 34, wallHeight: 18, bankingDeg: 0, feature: 'landing_slope', checkpoint: true },

    // Sector 4: Rock Barrier Chicane Corridor
    { pos: [495, -52, -1722.4], canyonWidth: 26, wallHeight: 16, bankingDeg: -8, feature: 'half_rock_right' },
    { pos: [435.6, -54, -1841.2], canyonWidth: 26, wallHeight: 16, bankingDeg: -10, feature: 'half_rock_left' },
    { pos: [356.4, -56, -1946.8], canyonWidth: 26, wallHeight: 16, bankingDeg: -10, feature: 'half_rock_right' },
    { pos: [264, -58, -2039.2], canyonWidth: 26, wallHeight: 16, bankingDeg: 0, feature: 'bridge_deck', checkpoint: true },

    // Sector 5: Second Steep Dive & Void Leap
    { pos: [171.6, -72, -2131.6], canyonWidth: 25, wallHeight: 14, bankingDeg: 0, feature: 'bridge_deck' },
    { pos: [79.2, -86, -2224], canyonWidth: 25, wallHeight: 14, bankingDeg: 0, feature: 'bridge_deck' },
    { pos: [6.6, -81, -2296.6], canyonWidth: 25, wallHeight: 14, bankingDeg: 0, feature: 'jump_lip' },
    { pos: [-46.2, -86, -2349.4], canyonWidth: 28, wallHeight: 12, bankingDeg: 0, feature: 'void_gap' },
    { pos: [-105.6, -96, -2408.8], canyonWidth: 30, wallHeight: 18, bankingDeg: 0, feature: 'landing_slope', checkpoint: true },

    // Sector 6: Final Crumbling Sprint
    { pos: [-178.2, -102, -2507.8], canyonWidth: 25, wallHeight: 14, bankingDeg: 0, feature: 'crumbling_bridge' },
    { pos: [-250.8, -110, -2606.8], canyonWidth: 25, wallHeight: 14, bankingDeg: 0, feature: 'crumbling_bridge' },
    { pos: [-323.4, -116, -2705.8], canyonWidth: 28, wallHeight: 18, bankingDeg: 0, feature: 'finish_basin' },
    { pos: [-396, -116, -2804.8], canyonWidth: 30, wallHeight: 20, bankingDeg: 0, feature: 'finish_basin' },
  ],
};
