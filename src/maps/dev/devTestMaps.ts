import type { MapDefinition } from '../../types';

/**
 * Developer-only test maps. They are NOT part of MAP_REGISTRY, so they never appear in
 * the map menu, leaderboards, star totals or saved records. Open one with `?devmap=<id>`.
 */
export const DEV_ELEMENT_PROVING_GROUNDS: MapDefinition = {
  id: 'dev_element_proving_grounds',
  name: 'Element Proving Grounds',
  subtitle: 'Dev • Cliffside Shelf, Black Ice, Ski-Jump Kicker, Sinkhole Field',
  description:
    'Developer test track that runs through each new map element in turn: a cliffside shelf, a black ice lake, a ski-jump kicker and a sinkhole field.',
  playable: false,
  difficulty: 'hard',
  biome: 'glacier',
  stations: [
    // Start straight
    { pos: [0, 0, 20], canyonWidth: 28, wallHeight: 26, bankingDeg: 0, feature: 'normal' },
    { pos: [0, -2, -80], canyonWidth: 28, wallHeight: 28, bankingDeg: 0, feature: 'normal' },

    // Cliffside Shelf: rock wall on the left, open drop on the right, sweeping left-hand bend
    { pos: [-10, -4, -180], canyonWidth: 24, wallHeight: 40, bankingDeg: 4, feature: 'cliff_shelf', shelfOpenSide: 'right' },
    { pos: [-45, -6, -270], canyonWidth: 22, wallHeight: 44, bankingDeg: 6, feature: 'cliff_shelf', shelfOpenSide: 'right' },
    { pos: [-105, -8, -345], canyonWidth: 22, wallHeight: 44, bankingDeg: 6, feature: 'cliff_shelf', shelfOpenSide: 'right' },
    { pos: [-175, -10, -400], canyonWidth: 24, wallHeight: 40, bankingDeg: 2, feature: 'cliff_shelf', shelfOpenSide: 'right' },
    { pos: [-250, -10, -450], canyonWidth: 28, wallHeight: 30, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Black Ice Sheet: wide frozen lake with a long right-hand sweeper
    { pos: [-330, -10, -510], canyonWidth: 44, wallHeight: 22, bankingDeg: 0, feature: 'ice_sheet' },
    { pos: [-390, -10, -590], canyonWidth: 48, wallHeight: 22, bankingDeg: 0, feature: 'ice_sheet' },
    { pos: [-410, -10, -690], canyonWidth: 48, wallHeight: 22, bankingDeg: 0, feature: 'ice_sheet' },
    { pos: [-390, -10, -790], canyonWidth: 44, wallHeight: 22, bankingDeg: 0, feature: 'ice_sheet' },
    { pos: [-340, -10, -880], canyonWidth: 30, wallHeight: 28, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Ski-Jump Kicker: lip, then a long downslope with 20m distance markers
    { pos: [-300, -10, -970], canyonWidth: 30, wallHeight: 30, bankingDeg: 0, feature: 'normal' },
    { pos: [-280, -10, -1060], canyonWidth: 30, wallHeight: 32, bankingDeg: 0, feature: 'kicker_ramp' },
    { pos: [-270, -34, -1150], canyonWidth: 32, wallHeight: 34, bankingDeg: 0, feature: 'kicker_ramp' },
    { pos: [-265, -58, -1240], canyonWidth: 32, wallHeight: 34, bankingDeg: 0, feature: 'kicker_ramp' },
    { pos: [-262, -66, -1330], canyonWidth: 30, wallHeight: 30, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Sinkhole Field: wide cracked plain with void holes punched through it
    { pos: [-260, -68, -1420], canyonWidth: 52, wallHeight: 24, bankingDeg: 0, feature: 'sinkhole_field' },
    { pos: [-240, -70, -1520], canyonWidth: 54, wallHeight: 24, bankingDeg: 0, feature: 'sinkhole_field' },
    { pos: [-205, -72, -1620], canyonWidth: 54, wallHeight: 24, bankingDeg: 0, feature: 'sinkhole_field' },
    { pos: [-180, -74, -1720], canyonWidth: 52, wallHeight: 24, bankingDeg: 0, feature: 'sinkhole_field' },
    { pos: [-175, -76, -1820], canyonWidth: 30, wallHeight: 28, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Finish
    { pos: [-175, -78, -1920], canyonWidth: 30, wallHeight: 30, bankingDeg: 0, feature: 'finish_basin' },
    { pos: [-175, -78, -2020], canyonWidth: 32, wallHeight: 30, bankingDeg: 0, feature: 'finish_basin' },
  ],
};

export const DEV_TERRAIN_GAUNTLET: MapDefinition = {
  id: 'dev_terrain_gauntlet',
  name: 'Terrain Gauntlet',
  subtitle: 'Dev • 12 shape & physics elements (proposal v2)',
  description:
    'Developer test track running through Humpback Crest, Compression Dip, Mogul Field, Pressure Ridges, Camber Twist, Tilted Slab, Knife-Edge Ridge, Canyon Pinch Chicane, Crevasse Field, Crater Crossing, Step-Up Ledges and Rolling Terrace Hill.',
  playable: false,
  difficulty: 'hard',
  biome: 'badlands',
  stations: [
    { pos: [0, 0, 20], canyonWidth: 28, wallHeight: 26, bankingDeg: 0, feature: 'normal' },
    { pos: [0, 0, -80], canyonWidth: 28, wallHeight: 26, bankingDeg: 0, feature: 'normal' },

    // Humpback Crest
    { pos: [0, 0, -170], canyonWidth: 28, wallHeight: 26, bankingDeg: 0, feature: 'humpback_crest' },
    { pos: [0, 0, -250], canyonWidth: 28, wallHeight: 26, bankingDeg: 0, feature: 'humpback_crest' },
    { pos: [0, 0, -340], canyonWidth: 28, wallHeight: 26, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Compression Dip
    { pos: [10, 0, -430], canyonWidth: 28, wallHeight: 28, bankingDeg: 0, feature: 'compression_dip' },
    { pos: [20, 0, -510], canyonWidth: 28, wallHeight: 28, bankingDeg: 0, feature: 'compression_dip' },
    { pos: [30, 0, -600], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'normal' },

    // Mogul Field
    { pos: [40, -2, -690], canyonWidth: 40, wallHeight: 24, bankingDeg: 0, feature: 'mogul_field' },
    { pos: [50, -4, -780], canyonWidth: 42, wallHeight: 24, bankingDeg: 0, feature: 'mogul_field' },
    { pos: [55, -6, -870], canyonWidth: 40, wallHeight: 24, bankingDeg: 0, feature: 'mogul_field' },
    { pos: [55, -6, -960], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Pressure Ridges
    { pos: [60, -6, -1050], canyonWidth: 36, wallHeight: 24, bankingDeg: 0, feature: 'pressure_ridges' },
    { pos: [80, -6, -1140], canyonWidth: 36, wallHeight: 24, bankingDeg: 0, feature: 'pressure_ridges' },
    { pos: [110, -6, -1220], canyonWidth: 36, wallHeight: 24, bankingDeg: 0, feature: 'pressure_ridges' },
    { pos: [140, -6, -1300], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'normal' },

    // Camber Twist (amplitude from bankingDeg, here 25°)
    { pos: [170, -6, -1390], canyonWidth: 28, wallHeight: 28, bankingDeg: 25, feature: 'camber_twist' },
    { pos: [195, -6, -1480], canyonWidth: 28, wallHeight: 28, bankingDeg: 25, feature: 'camber_twist' },
    { pos: [215, -6, -1570], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Tilted Slab: leans 12° to the left, open drop on the low (left) side
    { pos: [235, -6, -1660], canyonWidth: 30, wallHeight: 30, bankingDeg: 12, feature: 'tilted_slab', slabOpenEdge: true },
    { pos: [255, -6, -1750], canyonWidth: 30, wallHeight: 30, bankingDeg: 12, feature: 'tilted_slab', slabOpenEdge: true },
    { pos: [270, -6, -1840], canyonWidth: 30, wallHeight: 30, bankingDeg: 12, feature: 'tilted_slab', slabOpenEdge: true },
    { pos: [280, -6, -1930], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'normal' },

    // Knife-Edge Ridge
    { pos: [285, -6, -2020], canyonWidth: 17, wallHeight: 20, bankingDeg: 0, feature: 'knife_ridge' },
    { pos: [280, -6, -2110], canyonWidth: 16, wallHeight: 20, bankingDeg: 0, feature: 'knife_ridge' },
    { pos: [265, -6, -2200], canyonWidth: 17, wallHeight: 20, bankingDeg: 0, feature: 'knife_ridge' },
    { pos: [250, -6, -2290], canyonWidth: 28, wallHeight: 26, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Canyon Pinch Chicane
    { pos: [240, -6, -2380], canyonWidth: 28, wallHeight: 30, bankingDeg: 0, feature: 'pinch_chicane' },
    { pos: [235, -6, -2470], canyonWidth: 28, wallHeight: 30, bankingDeg: 0, feature: 'pinch_chicane' },
    { pos: [235, -6, -2560], canyonWidth: 28, wallHeight: 30, bankingDeg: 0, feature: 'pinch_chicane' },
    { pos: [235, -6, -2650], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'normal' },

    // Crevasse Field
    { pos: [235, -8, -2740], canyonWidth: 30, wallHeight: 24, bankingDeg: 0, feature: 'crevasse_field' },
    { pos: [235, -10, -2830], canyonWidth: 30, wallHeight: 24, bankingDeg: 0, feature: 'crevasse_field' },
    { pos: [235, -12, -2920], canyonWidth: 30, wallHeight: 24, bankingDeg: 0, feature: 'crevasse_field' },
    { pos: [235, -12, -3010], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Crater Crossing
    { pos: [235, -12, -3100], canyonWidth: 72, wallHeight: 22, bankingDeg: 0, feature: 'crater_crossing' },
    { pos: [235, -12, -3180], canyonWidth: 72, wallHeight: 22, bankingDeg: 0, feature: 'crater_crossing' },
    { pos: [235, -12, -3270], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'normal' },

    // Step-Up Ledges (stations set the total rise; one ledge per ~280m of span, each with a jump ramp + 120m bottomless gap.
    // No checkpoint inside the span: respawns need a long run-up to clear the gaps.)
    { pos: [235, -12, -3360], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'normal' },
    { pos: [235, -12, -3460], canyonWidth: 30, wallHeight: 28, bankingDeg: 0, feature: 'step_up' },
    { pos: [235, -11, -3600], canyonWidth: 30, wallHeight: 28, bankingDeg: 0, feature: 'step_up' },
    { pos: [235, -9, -3740], canyonWidth: 30, wallHeight: 28, bankingDeg: 0, feature: 'step_up' },
    { pos: [235, -7, -3880], canyonWidth: 30, wallHeight: 28, bankingDeg: 0, feature: 'step_up' },
    { pos: [235, -5, -4020], canyonWidth: 30, wallHeight: 28, bankingDeg: 0, feature: 'step_up' },
    { pos: [235, -4, -4160], canyonWidth: 30, wallHeight: 28, bankingDeg: 0, feature: 'step_up' },
    { pos: [235, -3, -4300], canyonWidth: 30, wallHeight: 28, bankingDeg: 0, feature: 'step_up' },
    { pos: [235, -1, -4460], canyonWidth: 30, wallHeight: 28, bankingDeg: 0, feature: 'step_up' },
    { pos: [235, -1, -4550], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Rolling Terrace Hill
    { pos: [235, 4, -4640], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'terrace_hill' },
    { pos: [235, 8, -4730], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'terrace_hill' },
    { pos: [235, 12, -4820], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'terrace_hill' },
    { pos: [235, 13, -4910], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'normal' },

    // Finish
    { pos: [235, 13, -5010], canyonWidth: 30, wallHeight: 28, bankingDeg: 0, feature: 'finish_basin' },
    { pos: [235, 13, -5110], canyonWidth: 32, wallHeight: 28, bankingDeg: 0, feature: 'finish_basin' },
  ],
};

export const DEV_TEST_MAPS: MapDefinition[] = [DEV_ELEMENT_PROVING_GROUNDS, DEV_TERRAIN_GAUNTLET];

export function getDevTestMap(id: string | null | undefined): MapDefinition | null {
  if (!id) return null;
  return DEV_TEST_MAPS.find((m) => m.id === id) ?? null;
}
