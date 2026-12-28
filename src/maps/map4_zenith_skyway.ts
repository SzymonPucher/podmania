import type { MapDefinition } from '../types';

export const MAP4_ZENITH_SKYWAY: MapDefinition = {
  id: 'map4_zenith_skyway',
  name: 'Zenith Skyway',
  subtitle: 'Cloud-Piercing Causeway',
  description:
    'Suspended high-altitude skyway decks with steep gravity drops, twin-lane causeway splits, and multi-tier tower plunges.',
  playable: true,
  difficulty: 'medium',
  biome: 'skyway',
  medalsMs: {
    gold: 32000,
    silver: 37000,
    bronze: 70000,
  },
  stations: [
    // Sector 1: Skyway Downhill Launch (0 - 380m) — steep downhill deck into launch lip
    { pos: [0, 0, 20], canyonWidth: 26, wallHeight: 10, bankingDeg: 0, feature: 'bridge_deck' },
    { pos: [0, -12, -87.1], canyonWidth: 26, wallHeight: 10, bankingDeg: 0, feature: 'bridge_deck' },
    { pos: [0, -26, -213.1], canyonWidth: 24, wallHeight: 10, bankingDeg: 0, feature: 'bridge_deck' },
    { pos: [0, -20, -332.8], canyonWidth: 24, wallHeight: 12, bankingDeg: 0, feature: 'jump_lip' },
    { pos: [0, -44, -452.5], canyonWidth: 28, wallHeight: 20, bankingDeg: 0, feature: 'landing_slope', checkpoint: true },

    // Sector 2: Sweeping Cloud Turn (355 - 840m)
    { pos: [22.7, -48, -578.5], canyonWidth: 26, wallHeight: 12, bankingDeg: 10, feature: 'bridge_deck' },
    { pos: [81.9, -48, -698.2], canyonWidth: 26, wallHeight: 12, bankingDeg: 14, feature: 'bridge_deck' },
    { pos: [170.1, -48, -799], canyonWidth: 26, wallHeight: 12, bankingDeg: 14, feature: 'bridge_deck' },
    { pos: [270.9, -48, -887.2], canyonWidth: 26, wallHeight: 12, bankingDeg: 10, feature: 'bridge_deck' },
    { pos: [371.7, -48, -975.4], canyonWidth: 30, wallHeight: 18, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Sector 3: Twin-Tier Skyway Terrace (770 - 1170m) — 56m wide split; left terrace climbs smoothly up to +24m and ends in a drop
    { pos: [447.3, -48, -1057.3], canyonWidth: 56, wallHeight: 24, bankingDeg: 0, feature: 'split_terrace' },
    { pos: [504, -48, -1164.4], canyonWidth: 56, wallHeight: 24, bankingDeg: 0, feature: 'split_terrace' },
    { pos: [535.5, -48, -1271.5], canyonWidth: 56, wallHeight: 24, bankingDeg: 0, feature: 'split_terrace' },
    { pos: [548.1, -48, -1378.6], canyonWidth: 56, wallHeight: 24, bankingDeg: 0, feature: 'split_terrace' },
    { pos: [535.5, -50, -1479.4], canyonWidth: 34, wallHeight: 16, bankingDeg: 0, feature: 'landing_slope', checkpoint: true },

    // Sector 4: Steep Gravity Dive & Spire Drop (1170 - 1680m)
    { pos: [497.7, -64, -1567.6], canyonWidth: 24, wallHeight: 12, bankingDeg: 0, feature: 'bridge_deck' },
    { pos: [447.3, -78, -1687.3], canyonWidth: 24, wallHeight: 14, bankingDeg: 0, feature: 'bridge_deck' },
    { pos: [396.9, -72, -1813.3], canyonWidth: 24, wallHeight: 14, bankingDeg: 0, feature: 'jump_lip' },
    { pos: [346.5, -104, -1939.3], canyonWidth: 30, wallHeight: 36, bankingDeg: 0, feature: 'chasm_floor' },
    { pos: [296.1, -94, -2065.3], canyonWidth: 28, wallHeight: 26, bankingDeg: -8, feature: 'landing_slope', checkpoint: true },

    // Sector 5: S-Bend Causeway (1635 - 2160m)
    { pos: [220.5, -100, -2185], canyonWidth: 26, wallHeight: 14, bankingDeg: -14, feature: 'bridge_deck' },
    { pos: [119.7, -100, -2279.5], canyonWidth: 26, wallHeight: 14, bankingDeg: -14, feature: 'bridge_deck' },
    { pos: [31.5, -100, -2380.3], canyonWidth: 26, wallHeight: 14, bankingDeg: 14, feature: 'bridge_deck' },
    { pos: [-18.9, -100, -2500], canyonWidth: 26, wallHeight: 14, bankingDeg: 12, feature: 'bridge_deck' },
    { pos: [-31.5, -100, -2632.3], canyonWidth: 26, wallHeight: 14, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Sector 6: Zenith Steep Downhill Sprint (2085 - 2480m)
    { pos: [-31.5, -116, -2764.6], canyonWidth: 24, wallHeight: 14, bankingDeg: 0, feature: 'bridge_deck' },
    { pos: [-31.5, -132, -2896.9], canyonWidth: 24, wallHeight: 14, bankingDeg: 0, feature: 'bridge_deck' },
    { pos: [-31.5, -138, -3022.9], canyonWidth: 28, wallHeight: 22, bankingDeg: 0, feature: 'finish_basin' },
    { pos: [-31.5, -138, -3148.9], canyonWidth: 30, wallHeight: 24, bankingDeg: 0, feature: 'finish_basin' },
  ],
};
