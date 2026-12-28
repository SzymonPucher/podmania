import type { MapDefinition } from '../types';

export const MAP5_DUNE_LABYRINTH: MapDefinition = {
  id: 'map5_dune_labyrinth',
  name: 'Sunscorch Labyrinth',
  subtitle: 'Shifting Dune & Geode Basin',
  description:
    'Rolling sand-dune waves, a 200m monolith slalom arena, a bioluminescent geode cavern, and steep downhill sprints.',
  playable: true,
  difficulty: 'hard',
  biome: 'desert_geode',
  medalsMs: {
    gold: 36000,
    silver: 42000,
    bronze: 77000,
  },
  stations: [
    // Sector 1: Rolling Dune Sea (0 - 400m)
    { pos: [0, 0, 20], canyonWidth: 30, wallHeight: 22, bankingDeg: 0, feature: 'sand_dunes' },
    { pos: [0, 0, -88.8], canyonWidth: 30, wallHeight: 24, bankingDeg: 0, feature: 'sand_dunes' },
    { pos: [-32, 2, -216.8], canyonWidth: 28, wallHeight: 26, bankingDeg: -8, feature: 'sand_dunes' },
    { pos: [-102.4, 4, -338.4], canyonWidth: 28, wallHeight: 28, bankingDeg: -12, feature: 'sand_dunes' },
    { pos: [-198.4, 4, -447.2], canyonWidth: 28, wallHeight: 30, bankingDeg: -8, feature: 'sand_dunes', checkpoint: true },

    // Sector 2: 200m Monolith Slalom Arena (345 - 860m) — 200m wide obstacle field with optional jump ramps
    { pos: [-294.4, 2, -549.6], canyonWidth: 200, wallHeight: 34, bankingDeg: 0, feature: 'pillar_slalom' },
    { pos: [-364.8, 0, -664.8], canyonWidth: 200, wallHeight: 36, bankingDeg: 0, feature: 'pillar_slalom' },
    { pos: [-390.4, -2, -792.8], canyonWidth: 200, wallHeight: 38, bankingDeg: 0, feature: 'pillar_slalom' },
    { pos: [-352, -4, -920.8], canyonWidth: 200, wallHeight: 38, bankingDeg: 0, feature: 'pillar_slalom' },
    { pos: [-281.6, -4, -1042.4], canyonWidth: 26, wallHeight: 36, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Sector 3: Steep Dune Chute & Sunscorch Drop (810 - 1300m)
    { pos: [-211.2, -18, -1157.6], canyonWidth: 24, wallHeight: 34, bankingDeg: 0, feature: 'normal' },
    { pos: [-147.2, -32, -1272.8], canyonWidth: 24, wallHeight: 34, bankingDeg: 0, feature: 'normal' },
    { pos: [-83.2, -28, -1388], canyonWidth: 24, wallHeight: 32, bankingDeg: 0, feature: 'jump_lip' },
    { pos: [-19.2, -56, -1503.2], canyonWidth: 30, wallHeight: 50, bankingDeg: 0, feature: 'chasm_floor' },
    { pos: [44.8, -46, -1618.4], canyonWidth: 26, wallHeight: 40, bankingDeg: 8, feature: 'landing_slope', checkpoint: true },

    // Sector 4: Bioluminescent Geode Cavern (1260 - 1780m)
    { pos: [121.6, -50, -1733.6], canyonWidth: 22, wallHeight: 34, bankingDeg: 12, feature: 'cave' },
    { pos: [211.2, -52, -1842.4], canyonWidth: 22, wallHeight: 34, bankingDeg: 14, feature: 'cave' },
    { pos: [275.2, -52, -1964], canyonWidth: 22, wallHeight: 34, bankingDeg: -14, feature: 'cave' },
    { pos: [262.4, -50, -2098.4], canyonWidth: 22, wallHeight: 34, bankingDeg: -16, feature: 'cave' },
    { pos: [185.6, -48, -2213.6], canyonWidth: 24, wallHeight: 36, bankingDeg: -8, feature: 'cave', checkpoint: true },

    // Sector 5: Dune Waves & Canyon Drop (1725 - 2280m)
    { pos: [89.6, -46, -2316], canyonWidth: 30, wallHeight: 38, bankingDeg: 6, feature: 'sand_dunes' },
    { pos: [0, -44, -2424.8], canyonWidth: 30, wallHeight: 38, bankingDeg: -6, feature: 'sand_dunes' },
    { pos: [-70.4, -44, -2546.4], canyonWidth: 26, wallHeight: 40, bankingDeg: 0, feature: 'normal' },
    { pos: [-115.2, -40, -2668], canyonWidth: 24, wallHeight: 38, bankingDeg: 0, feature: 'jump_lip' },
    { pos: [-153.6, -62, -2789.6], canyonWidth: 30, wallHeight: 50, bankingDeg: 0, feature: 'landing_slope' },
    { pos: [-172.8, -64, -2917.6], canyonWidth: 28, wallHeight: 46, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Sector 6: Steep Downhill Oasis Sprint (2275 - 2680m)
    { pos: [-179.2, -78, -3045.6], canyonWidth: 26, wallHeight: 44, bankingDeg: 0, feature: 'normal' },
    { pos: [-179.2, -94, -3180], canyonWidth: 26, wallHeight: 44, bankingDeg: 0, feature: 'normal' },
    { pos: [-179.2, -100, -3308], canyonWidth: 28, wallHeight: 42, bankingDeg: 0, feature: 'finish_basin' },
    { pos: [-179.2, -100, -3436], canyonWidth: 30, wallHeight: 40, bankingDeg: 0, feature: 'finish_basin' },
  ],
};
