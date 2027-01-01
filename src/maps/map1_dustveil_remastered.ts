import type { MapDefinition } from '../types';

/** Dustveil Gorge rebuilt with sculpted sandstone and wider landings.
 * Every sector keeps the sequence of elements from the original track. */
export const MAP1_DUSTVEIL_REMASTERED: MapDefinition = {
  id: 'map1_dustveil',
  name: 'Dustveil Gorge',
  subtitle: 'Outer Rim Canyon',
  description:
    'Sun-baked dirt canyon with sweeping banked berms, a crystal-lit cavern hairpin, and two massive chasm drops.',
  playable: true,
  difficulty: 'easy',
  biome: 'desert',
  medalsMs: {
    gold: 30500,
    silver: 35500,
    bronze: 60500,
  },
  dustveil: true,
  stations: [
    // Sector 1: Basin Launch — heading -Z then sweeping right (+X)
    { pos: [0, 0, 20], canyonWidth: 27, wallHeight: 25, bankingDeg: 0, feature: 'normal' },
    { pos: [0, 0, -60], canyonWidth: 31, wallHeight: 28, bankingDeg: 0, feature: 'normal' },
    { pos: [4, 0, -160], canyonWidth: 49, wallHeight: 12, bankingDeg: 4, feature: 'normal' },
    { pos: [34, 1, -260], canyonWidth: 32, wallHeight: 22, bankingDeg: 11, feature: 'normal' },
    { pos: [95, 2, -350], canyonWidth: 22, wallHeight: 36, bankingDeg: 14, feature: 'normal', checkpoint: true },

    // Sector 2: Twin-Arch Serpentine — rhythm S-bends of the original, tight between the walls
    { pos: [175, 4, -420], canyonWidth: 26, wallHeight: 34, bankingDeg: 16, feature: 'normal' },
    { pos: [255, 6, -495], canyonWidth: 23, wallHeight: 36, bankingDeg: -15, feature: 'normal' },
    { pos: [310, 7, -595], canyonWidth: 27, wallHeight: 36, bankingDeg: -16, feature: 'normal' },
    { pos: [330, 8, -700], canyonWidth: 24, wallHeight: 38, bankingDeg: 14, feature: 'normal' },
    { pos: [380, 6, -800], canyonWidth: 23, wallHeight: 40, bankingDeg: 10, feature: 'normal', checkpoint: true },

    // Sector 3: Echoing Cavern — enclosed cave ending in a tight left hairpin
    { pos: [450, 2, -885], canyonWidth: 24, wallHeight: 36, bankingDeg: 6, feature: 'cave' },
    { pos: [525, -2, -965], canyonWidth: 23, wallHeight: 34, bankingDeg: 8, feature: 'cave' },
    { pos: [590, -4, -1055], canyonWidth: 26, wallHeight: 33, bankingDeg: -14, feature: 'cave' },
    { pos: [570, -4, -1155], canyonWidth: 27, wallHeight: 37, bankingDeg: -18, feature: 'cave' },
    { pos: [490, -2, -1210], canyonWidth: 25, wallHeight: 34, bankingDeg: -10, feature: 'cave', checkpoint: true },

    // Sector 4: Mesa Step Jump — exit cave onto sunlit plateau -> +13° lip -> 14m drop
    { pos: [405, 3, -1255], canyonWidth: 35, wallHeight: 20, bankingDeg: 0, feature: 'normal' },
    { pos: [320, 8, -1310], canyonWidth: 46, wallHeight: 12, bankingDeg: 0, feature: 'normal' },
    { pos: [255, 16, -1355], canyonWidth: 30, wallHeight: 10, bankingDeg: 0, feature: 'jump_lip' },
    // Keep the eroded right rim above fast pods until they touch down in the bend.
    { pos: [195, -8, -1395], canyonWidth: 54, wallHeight: 48, bankingDeg: 0, feature: 'chasm_floor' },
    { pos: [120, 1, -1445], canyonWidth: 51, wallHeight: 42, bankingDeg: 0, feature: 'landing_slope' },
    { pos: [45, -7, -1505], canyonWidth: 32, wallHeight: 34, bankingDeg: 6, feature: 'landing_slope', checkpoint: true },

    // Sector 5: Abyssal Cliff Plunge — fast downhill chute -> sheer cliff -> 44m deep sunken basin
    { pos: [-25, -14, -1580], canyonWidth: 24, wallHeight: 41, bankingDeg: 8, feature: 'normal' },
    { pos: [-75, -18, -1675], canyonWidth: 22, wallHeight: 48, bankingDeg: 0, feature: 'normal' },
    { pos: [-110, -20, -1775], canyonWidth: 29, wallHeight: 32, bankingDeg: 0, feature: 'cliff_drop' },
    { pos: [-145, -64, -1870], canyonWidth: 56, wallHeight: 67, bankingDeg: 0, feature: 'chasm_floor' },
    { pos: [-180, -54, -1965], canyonWidth: 47, wallHeight: 51, bankingDeg: 0, feature: 'landing_slope' },
    { pos: [-215, -62, -2060], canyonWidth: 34, wallHeight: 42, bankingDeg: -4, feature: 'landing_slope', checkpoint: true },

    // Sector 6: Dustveil Sprint — sweeping monolith chicane into Finish Gate
    { pos: [-240, -64, -2160], canyonWidth: 26, wallHeight: 43, bankingDeg: -10, feature: 'normal' },
    { pos: [-215, -64, -2265], canyonWidth: 30, wallHeight: 25, bankingDeg: 12, feature: 'normal' },
    { pos: [-175, -64, -2365], canyonWidth: 45, wallHeight: 15, bankingDeg: 0, feature: 'finish_basin' },
    { pos: [-160, -64, -2470], canyonWidth: 46, wallHeight: 10, bankingDeg: 0, feature: 'finish_basin' },
  ],
};
