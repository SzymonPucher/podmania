import type { MapDefinition, TrackFeature, TrackForkDef, TrackStationDef } from '../../types';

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
  subtitle: 'Dev • 12 shape & physics elements',
  description:
    'Developer test track running through Humpback Crest, Compression Dip, Over-Under Catwalk, Alternating Wind-Shear Slots, Camber Twist, Tilted Slab, Knife-Edge Ridge, Canyon Pinch Chicane, Low-Overhang Gate, Crater Crossing, Motocross Rhythm Doubles and Barrier Hurdle.',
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

    // Over-Under Catwalk: narrow elevated center beam above a rough lower canyon floor
    { pos: [40, -2, -690], canyonWidth: 34, wallHeight: 26, bankingDeg: 0, feature: 'catwalk_overpass' },
    { pos: [50, -4, -790], canyonWidth: 34, wallHeight: 26, bankingDeg: 0, feature: 'catwalk_overpass' },
    { pos: [55, -6, -890], canyonWidth: 34, wallHeight: 26, bankingDeg: 0, feature: 'catwalk_overpass' },
    { pos: [55, -6, -990], canyonWidth: 34, wallHeight: 26, bankingDeg: 0, feature: 'catwalk_overpass' },
    { pos: [55, -6, -1080], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Alternating Wind-Shear Slots: wall notches with left-right lateral wind gusts
    { pos: [60, -6, -1180], canyonWidth: 32, wallHeight: 28, bankingDeg: 0, feature: 'wind_shear' },
    { pos: [70, -6, -1290], canyonWidth: 32, wallHeight: 28, bankingDeg: 0, feature: 'wind_shear' },
    { pos: [85, -6, -1400], canyonWidth: 32, wallHeight: 28, bankingDeg: 0, feature: 'wind_shear' },
    { pos: [105, -6, -1510], canyonWidth: 32, wallHeight: 28, bankingDeg: 0, feature: 'wind_shear' },
    { pos: [130, -6, -1610], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'normal' },

    // Camber Twist (amplitude from bankingDeg, here 25°)
    { pos: [160, -6, -1700], canyonWidth: 28, wallHeight: 28, bankingDeg: 25, feature: 'camber_twist' },
    { pos: [185, -6, -1790], canyonWidth: 28, wallHeight: 28, bankingDeg: 25, feature: 'camber_twist' },
    { pos: [205, -6, -1880], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Tilted Slab: leans 12° to the left, open drop on the low (left) side
    { pos: [225, -6, -1970], canyonWidth: 30, wallHeight: 30, bankingDeg: 12, feature: 'tilted_slab', slabOpenEdge: true },
    { pos: [245, -6, -2060], canyonWidth: 30, wallHeight: 30, bankingDeg: 12, feature: 'tilted_slab', slabOpenEdge: true },
    { pos: [260, -6, -2150], canyonWidth: 30, wallHeight: 30, bankingDeg: 12, feature: 'tilted_slab', slabOpenEdge: true },
    { pos: [270, -6, -2240], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'normal' },

    // Knife-Edge Ridge
    { pos: [275, -6, -2330], canyonWidth: 17, wallHeight: 20, bankingDeg: 0, feature: 'knife_ridge' },
    { pos: [270, -6, -2420], canyonWidth: 16, wallHeight: 20, bankingDeg: 0, feature: 'knife_ridge' },
    { pos: [255, -6, -2510], canyonWidth: 17, wallHeight: 20, bankingDeg: 0, feature: 'knife_ridge' },
    { pos: [240, -6, -2600], canyonWidth: 28, wallHeight: 26, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Canyon Pinch Chicane
    { pos: [235, -6, -2690], canyonWidth: 32, wallHeight: 30, bankingDeg: 0, feature: 'pinch_chicane' },
    { pos: [235, -6, -2780], canyonWidth: 32, wallHeight: 30, bankingDeg: 0, feature: 'pinch_chicane' },
    { pos: [235, -6, -2870], canyonWidth: 32, wallHeight: 30, bankingDeg: 0, feature: 'pinch_chicane' },
    { pos: [235, -6, -2960], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'normal' },

    // Low-Overhang Gate: blind crest launching toward a low rock ceiling overhang
    { pos: [235, -6, -3050], canyonWidth: 30, wallHeight: 28, bankingDeg: 0, feature: 'overhang_gate' },
    { pos: [235, -6, -3150], canyonWidth: 30, wallHeight: 28, bankingDeg: 0, feature: 'overhang_gate' },
    { pos: [235, -6, -3250], canyonWidth: 30, wallHeight: 28, bankingDeg: 0, feature: 'overhang_gate' },
    { pos: [235, -6, -3340], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Crater Crossing
    { pos: [235, -6, -3430], canyonWidth: 72, wallHeight: 22, bankingDeg: 0, feature: 'crater_crossing' },
    { pos: [235, -6, -3510], canyonWidth: 72, wallHeight: 22, bankingDeg: 0, feature: 'crater_crossing' },
    { pos: [235, -6, -3600], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'normal' },

    // Motocross Rhythm Doubles: 4 spaced doubles with high-drag troughs and downslope catch ramps
    { pos: [235, -6, -3700], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'rhythm_doubles' },
    { pos: [235, -6, -3825], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'rhythm_doubles' },
    { pos: [235, -6, -3950], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'rhythm_doubles' },
    { pos: [235, -6, -4075], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'rhythm_doubles' },
    { pos: [235, -6, -4200], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'rhythm_doubles' },
    { pos: [235, -6, -4300], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Barrier Hurdle: low horizontal walls with launch kicker ramps + tight side bypasses
    { pos: [235, -6, -4400], canyonWidth: 34, wallHeight: 26, bankingDeg: 0, feature: 'barrier_hurdle' },
    { pos: [235, -6, -4510], canyonWidth: 34, wallHeight: 26, bankingDeg: 0, feature: 'barrier_hurdle' },
    { pos: [235, -6, -4620], canyonWidth: 34, wallHeight: 26, bankingDeg: 0, feature: 'barrier_hurdle' },
    { pos: [235, -6, -4730], canyonWidth: 34, wallHeight: 26, bankingDeg: 0, feature: 'barrier_hurdle' },
    { pos: [235, -6, -4830], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'normal' },

    // Finish
    { pos: [235, -6, -4930], canyonWidth: 30, wallHeight: 28, bankingDeg: 0, feature: 'finish_basin' },
    { pos: [235, -6, -5030], canyonWidth: 32, wallHeight: 28, bankingDeg: 0, feature: 'finish_basin' },
  ],
};

export const DEV_WIDE_OPEN: MapDefinition = {
  id: 'dev_wide_open',
  name: 'Wide Open',
  subtitle: 'Dev • 6 wide-track elements',
  description:
    'Developer test track running through Delta Fan, Bowl Arena, Dune Sea, Dry Lakebed Sweep, Island Split and Funnel Narrows.',
  playable: false,
  difficulty: 'hard',
  biome: 'desert',
  stations: [
    // Start straight
    { pos: [0, 0, 20], canyonWidth: 32, wallHeight: 26, bankingDeg: 0, feature: 'normal' },
    { pos: [0, 0, -80], canyonWidth: 34, wallHeight: 26, bankingDeg: 0, feature: 'normal' },

    // Delta Fan: fans out into six braided channels, firm and wet
    { pos: [0, 0, -180], canyonWidth: 80, wallHeight: 18, bankingDeg: 0, feature: 'delta_fan' },
    { pos: [10, -1, -290], canyonWidth: 150, wallHeight: 16, bankingDeg: 0, feature: 'delta_fan' },
    { pos: [20, -2, -410], canyonWidth: 170, wallHeight: 16, bankingDeg: 0, feature: 'delta_fan' },
    { pos: [20, -3, -530], canyonWidth: 170, wallHeight: 16, bankingDeg: 0, feature: 'delta_fan' },
    { pos: [10, -4, -640], canyonWidth: 120, wallHeight: 18, bankingDeg: 0, feature: 'delta_fan' },
    { pos: [0, -4, -740], canyonWidth: 36, wallHeight: 24, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Bowl Arena: round arena, boulder slalom through the bowl or the clear rim lane around it
    { pos: [0, -4, -820], canyonWidth: 44, wallHeight: 24, bankingDeg: 0, feature: 'normal' },
    { pos: [0, -4, -900], canyonWidth: 60, wallHeight: 22, bankingDeg: 0, feature: 'bowl_arena' },
    { pos: [0, -4, -1000], canyonWidth: 60, wallHeight: 22, bankingDeg: 0, feature: 'bowl_arena' },
    { pos: [0, -4, -1100], canyonWidth: 60, wallHeight: 22, bankingDeg: 0, feature: 'bowl_arena' },
    { pos: [0, -4, -1200], canyonWidth: 60, wallHeight: 22, bankingDeg: 0, feature: 'bowl_arena' },
    { pos: [0, -4, -1280], canyonWidth: 44, wallHeight: 24, bankingDeg: 0, feature: 'normal' },
    { pos: [0, -4, -1360], canyonWidth: 38, wallHeight: 24, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Dune Sea: snaking firm crests, soft sand valleys
    { pos: [0, -4, -1460], canyonWidth: 130, wallHeight: 16, bankingDeg: 0, feature: 'dune_sea' },
    { pos: [10, -3, -1600], canyonWidth: 160, wallHeight: 14, bankingDeg: 0, feature: 'dune_sea' },
    { pos: [10, -2, -1740], canyonWidth: 160, wallHeight: 14, bankingDeg: 0, feature: 'dune_sea' },
    { pos: [0, -2, -1880], canyonWidth: 160, wallHeight: 14, bankingDeg: 0, feature: 'dune_sea' },
    { pos: [0, -2, -2000], canyonWidth: 120, wallHeight: 16, bankingDeg: 0, feature: 'dune_sea' },
    { pos: [0, -2, -2100], canyonWidth: 36, wallHeight: 24, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Dry Lakebed Sweep: 90° right-hander, radius ~420m, so wide you pick your own line
    { pos: [0, -2, -2180], canyonWidth: 150, wallHeight: 10, bankingDeg: 0, feature: 'lakebed_sweep' },
    { pos: [32, -2, -2341], canyonWidth: 190, wallHeight: 10, bankingDeg: 0, feature: 'lakebed_sweep' },
    { pos: [123, -2, -2477], canyonWidth: 190, wallHeight: 10, bankingDeg: 0, feature: 'lakebed_sweep' },
    { pos: [259, -2, -2568], canyonWidth: 190, wallHeight: 10, bankingDeg: 0, feature: 'lakebed_sweep' },
    { pos: [420, -2, -2600], canyonWidth: 150, wallHeight: 10, bankingDeg: 0, feature: 'lakebed_sweep' },
    { pos: [520, -2, -2600], canyonWidth: 38, wallHeight: 22, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Island Split: central mesa, go either side or ride up the ramp and jump off the back
    { pos: [640, -2, -2600], canyonWidth: 100, wallHeight: 18, bankingDeg: 0, feature: 'island_split' },
    { pos: [760, -2, -2600], canyonWidth: 160, wallHeight: 16, bankingDeg: 0, feature: 'island_split' },
    { pos: [880, -2, -2600], canyonWidth: 160, wallHeight: 16, bankingDeg: 0, feature: 'island_split' },
    { pos: [1000, -2, -2600], canyonWidth: 100, wallHeight: 18, bankingDeg: 0, feature: 'island_split' },
    { pos: [1110, -2, -2600], canyonWidth: 38, wallHeight: 24, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Funnel Narrows: wide approach squeezing into a stone gate
    { pos: [1200, -2, -2600], canyonWidth: 60, wallHeight: 22, bankingDeg: 0, feature: 'normal' },
    { pos: [1300, -2, -2600], canyonWidth: 170, wallHeight: 18, bankingDeg: 0, feature: 'funnel_narrows' },
    { pos: [1440, -2, -2600], canyonWidth: 170, wallHeight: 18, bankingDeg: 0, feature: 'funnel_narrows' },
    { pos: [1580, -2, -2600], canyonWidth: 170, wallHeight: 20, bankingDeg: 0, feature: 'funnel_narrows' },
    { pos: [1700, -2, -2600], canyonWidth: 170, wallHeight: 22, bankingDeg: 0, feature: 'funnel_narrows' },
    { pos: [1800, -2, -2600], canyonWidth: 24, wallHeight: 26, bankingDeg: 0, feature: 'normal', checkpoint: true },
    { pos: [1900, -2, -2600], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'normal' },

    // Finish
    { pos: [2000, -2, -2600], canyonWidth: 30, wallHeight: 28, bankingDeg: 0, feature: 'finish_basin' },
    { pos: [2100, -2, -2600], canyonWidth: 32, wallHeight: 28, bankingDeg: 0, feature: 'finish_basin' },
  ],
};


/** Station shorthand for the split-route test track. */
function st(
  x: number,
  y: number,
  z: number,
  canyonWidth: number,
  feature: TrackFeature,
  extra: Partial<TrackStationDef> = {}
): TrackStationDef {
  return { pos: [x, y, z], canyonWidth, wallHeight: 28, bankingDeg: 0, feature, ...extra };
}

/**
 * Builds the split-route test track: the main stations, plus each fork's branch route.
 * `fork()` marks the main station where the track splits; `merge()` the one where it rejoins.
 */
function buildSplitRoutesTrack(): { stations: TrackStationDef[]; forks: TrackForkDef[] } {
  const stations: TrackStationDef[] = [];
  const forks: TrackForkDef[] = [];
  const add = (...defs: TrackStationDef[]): void => {
    stations.push(...defs);
  };
  const fork = (
    id: TrackForkDef['id'],
    mainFavors: TrackForkDef['mainFavors'],
    branchFavors: TrackForkDef['branchFavors'],
    split: TrackStationDef,
    mainRoute: TrackStationDef[],
    merge: TrackStationDef,
    branchRoute: TrackStationDef[]
  ): void => {
    stations.push(split);
    const fromStation = stations.length - 1;
    stations.push(...mainRoute, merge);
    forks.push({
      id,
      fromStation,
      toStation: stations.length - 1,
      stations: branchRoute,
      mainFavors,
      branchFavors,
    });
  };

  // Start
  add(st(0, 0, 20, 30, 'normal'), st(0, 0, -80, 28, 'fork_mouth', { checkpoint: true }));

  // 1. Switchback Ridge Fork: left = Switchback Climb (nitro), right = Kicker Valley (stock).
  // The climb ends in a launch over a deep valley: a fast exit (nitro) clears it onto the deck,
  // anything slower lands in the valley and has to climb out.
  fork(
    'fork_switchback_kickers',
    'nitro',
    'none',
    st(0, 0, -180, 28, 'fork_mouth'),
    [
      st(-30, 0, -260, 26, 'fork_mouth'),
      st(-70, 0, -330, 28, 'normal'),
      st(-115, 4, -420, 30, 'normal', { bankingDeg: 8 }),
      st(-82, 10, -510, 30, 'normal', { bankingDeg: -8 }),
      st(-112, 14, -600, 30, 'normal', { bankingDeg: 6 }),
      st(-110, 14, -720, 28, 'normal'),
      st(-100, 10, -880, 28, 'normal'),
      st(-90, 6, -1020, 28, 'normal'),
      st(-80, 3, -1130, 28, 'normal'),
      st(-60, 1, -1220, 28, 'normal', { bankingDeg: -4 }),
      st(-30, 0, -1290, 28, 'fork_mouth'),
    ],
    st(0, 0, -1380, 28, 'fork_mouth'),
    [
      st(30, 0, -260, 28, 'fork_mouth'),
      st(130, 0, -320, 30, 'normal', { bankingDeg: -6 }),
      st(280, 0, -430, 32, 'kicker_rollers'),
      st(390, 0, -580, 32, 'kicker_rollers'),
      st(420, 0, -750, 32, 'kicker_rollers'),
      st(390, 0, -920, 32, 'kicker_rollers'),
      st(280, 0, -1070, 32, 'kicker_rollers'),
      st(130, 0, -1200, 30, 'normal', { bankingDeg: 6 }),
      st(30, 0, -1300, 28, 'fork_mouth'),
    ]
  );
  add(st(0, 0, -1480, 28, 'fork_mouth', { checkpoint: true }));

  // 2. Furnace Fork: left = Furnace Straight (cooled), right = Meltwater Bends (everyone else)
  fork(
    'fork_furnace_meltwater',
    'cooled',
    'none',
    st(0, 0, -1580, 28, 'fork_mouth'),
    [
      st(-25, 0, -1660, 28, 'fork_mouth'),
      st(-45, 0, -1760, 30, 'vent_floor'),
      st(-50, 0, -1880, 30, 'vent_floor'),
      st(-50, 0, -2000, 30, 'vent_floor'),
      st(-50, 0, -2120, 30, 'vent_floor'),
      st(-50, 0, -2240, 30, 'vent_floor'),
      st(-45, 0, -2340, 28, 'vent_floor'),
      st(-25, 0, -2440, 28, 'fork_mouth'),
    ],
    st(0, 0, -2520, 28, 'fork_mouth'),
    [
      st(30, 0, -1660, 28, 'fork_mouth'),
      st(65, 0, -1750, 30, 'normal', { bankingDeg: 4 }),
      st(85, -2, -1860, 32, 'water_ford'),
      st(92, -3, -1980, 32, 'normal'),
      st(92, -3, -2100, 32, 'water_ford'),
      st(85, -2, -2220, 32, 'normal'),
      st(65, 0, -2340, 30, 'water_ford', { bankingDeg: -4 }),
      st(30, 0, -2440, 28, 'fork_mouth'),
    ]
  );
  add(st(0, 0, -2620, 28, 'fork_mouth', { checkpoint: true }));

  // 3. Glide Fork: left = Glide Canyon (flying), right = Landing Ladder (stock)
  fork(
    'fork_glide_ladder',
    'flying',
    'none',
    st(0, 0, -2720, 28, 'fork_mouth'),
    [
      st(-25, 0, -2800, 28, 'fork_mouth'),
      st(-60, 0, -2890, 30, 'normal'),
      st(-70, 0, -2990, 34, 'glide_valley'),
      st(-70, -2, -3110, 36, 'glide_valley'),
      st(-70, -4, -3230, 36, 'glide_valley'),
      st(-70, -6, -3350, 34, 'glide_valley'),
      st(-65, -14, -3450, 30, 'normal'),
      st(-50, -22, -3550, 28, 'normal'),
      st(-25, -24, -3640, 28, 'fork_mouth'),
    ],
    st(0, -24, -3720, 28, 'fork_mouth'),
    [
      st(30, 0, -2800, 28, 'fork_mouth'),
      st(75, 0, -2880, 28, 'normal'),
      st(95, 0, -2970, 30, 'stepped_cascade'),
      st(100, -6, -3090, 30, 'stepped_cascade'),
      st(100, -12, -3210, 30, 'stepped_cascade'),
      st(100, -18, -3330, 30, 'stepped_cascade'),
      st(95, -24, -3440, 30, 'normal'),
      st(70, -24, -3550, 28, 'normal'),
      st(25, -24, -3640, 28, 'fork_mouth'),
    ]
  );
  add(st(0, -24, -3820, 28, 'fork_mouth', { checkpoint: true }));

  // 4. Silt Basin Fork: left = Silt Flats (nitro), right = Firm Ribbon (cooled / stock)
  fork(
    'fork_silt_ribbon',
    'nitro',
    'cooled',
    st(0, -24, -3920, 28, 'fork_mouth'),
    [
      st(-25, -24, -4000, 28, 'fork_mouth'),
      st(-50, -24, -4090, 50, 'silt_flats'),
      st(-65, -24, -4220, 70, 'silt_flats'),
      st(-65, -24, -4370, 70, 'silt_flats'),
      st(-55, -24, -4520, 60, 'silt_flats'),
      st(-40, -24, -4630, 30, 'normal'),
      st(-20, -24, -4710, 28, 'fork_mouth'),
    ],
    st(0, -24, -4780, 28, 'fork_mouth'),
    [
      st(30, -24, -4000, 28, 'fork_mouth'),
      st(80, -24, -4080, 28, 'normal', { bankingDeg: 4 }),
      st(110, -24, -4200, 28, 'normal', { bankingDeg: 3 }),
      st(118, -24, -4330, 28, 'normal'),
      st(118, -24, -4460, 28, 'normal'),
      st(100, -24, -4580, 28, 'normal', { bankingDeg: -3 }),
      st(65, -24, -4660, 28, 'normal', { bankingDeg: -4 }),
      st(25, -24, -4710, 28, 'fork_mouth'),
    ]
  );
  add(st(0, -24, -4880, 28, 'fork_mouth', { checkpoint: true }));

  // 5. Twin Gap Fork: left = Hairpin Gap (nitro), right = Runway Gap (flying / stock)
  fork(
    'fork_twin_gaps',
    'nitro',
    'none',
    st(0, -24, -4980, 28, 'fork_mouth'),
    [
      st(-25, -24, -5060, 28, 'fork_mouth'),
      st(-70, -24, -5140, 28, 'normal'),
      st(-120, -24, -5200, 30, 'normal', { bankingDeg: -8 }),
      st(-150, -24, -5280, 30, 'normal', { bankingDeg: -14 }),
      st(-110, -24, -5340, 30, 'normal', { bankingDeg: 14 }),
      st(-90, -24, -5400, 28, 'gap_ramp'),
      st(-95, -24, -5460, 28, 'gap_ramp'),
      st(-100, -28, -5520, 28, 'void_gap', { voidGapLengthM: 100 }),
      st(-85, -30, -5570, 30, 'landing_slope'),
      st(-60, -30, -5660, 28, 'normal'),
      st(-25, -30, -5750, 28, 'fork_mouth'),
    ],
    st(0, -30, -5830, 28, 'fork_mouth'),
    [
      st(25, -24, -5060, 28, 'fork_mouth'),
      st(110, -24, -5130, 28, 'normal', { bankingDeg: -4 }),
      st(200, -24, -5220, 28, 'normal'),
      st(215, -24, -5320, 28, 'gap_ramp'),
      st(215, -24, -5420, 28, 'gap_ramp'),
      st(210, -30, -5520, 28, 'void_gap', { voidGapLengthM: 150 }),
      st(195, -34, -5620, 30, 'landing_slope'),
      st(120, -32, -5710, 28, 'normal'),
      st(25, -30, -5770, 28, 'fork_mouth'),
    ]
  );
  add(
    st(0, -30, -5930, 28, 'fork_mouth', { checkpoint: true }),
    st(0, -30, -6030, 30, 'finish_basin'),
    st(0, -30, -6130, 32, 'finish_basin')
  );

  return { stations, forks };
}

const SPLIT_ROUTES_TRACK = buildSplitRoutesTrack();

export const DEV_SPLIT_ROUTES: MapDefinition = {
  id: 'dev_split_routes',
  name: 'Split Routes',
  subtitle: 'Dev • 5 split-route forks',
  description:
    'Developer test track with the five split-route forks: Switchback Ridge, Furnace, Glide, Silt Basin and Twin Gap. At each fork the pylons are tinted in the colour of the pod that route suits.',
  playable: false,
  difficulty: 'hard',
  biome: 'badlands',
  stations: SPLIT_ROUTES_TRACK.stations,
  forks: SPLIT_ROUTES_TRACK.forks,
};

export const DEV_CORKSCREW: MapDefinition = {
  id: 'dev_corkscrew',
  name: 'Corkscrew Drop',
  subtitle: 'Dev • Banked Corkscrew + kill zone drop test',
  description:
    'Developer test track for the Banked Corkscrew: an elevated right-hand corkscrew whose outer edge is always higher than its inner edge. It dives 50m and passes back under its own entry viaduct with no checkpoint in between, so dropping off the entry deck onto the exit below is a legal shortcut under the kill zone rule.',
  playable: false,
  difficulty: 'hard',
  biome: 'desert',
  stations: [
    { pos: [0, 0, 20], canyonWidth: 26, wallHeight: 26, bankingDeg: 0, feature: 'normal' },
    { pos: [0, -6, -75], canyonWidth: 26, wallHeight: 26, bankingDeg: 0, feature: 'normal' },
    { pos: [0, -12, -170], canyonWidth: 26, wallHeight: 26, bankingDeg: 0, feature: 'normal', checkpoint: true },
    { pos: [15, -16, -265], canyonWidth: 28, wallHeight: 20, bankingDeg: 0, feature: 'bridge_deck' },
    // Entry viaduct: crosses right over the corkscrew exit ~50m below
    { pos: [45, -18, -360], canyonWidth: 28, wallHeight: 18, bankingDeg: -6, feature: 'bridge_deck' },

    // Banked Corkscrew: 360 degree right-hander, inner (right) edge low, outer edge high
    { pos: [105, -24, -440], canyonWidth: 25, wallHeight: 16, bankingDeg: -22, feature: 'banked_corkscrew' },
    { pos: [195, -32, -460], canyonWidth: 25, wallHeight: 16, bankingDeg: -28, feature: 'banked_corkscrew' },
    { pos: [270, -40, -400], canyonWidth: 25, wallHeight: 16, bankingDeg: -30, feature: 'banked_corkscrew' },
    { pos: [280, -48, -305], canyonWidth: 25, wallHeight: 16, bankingDeg: -30, feature: 'banked_corkscrew' },
    { pos: [215, -56, -240], canyonWidth: 25, wallHeight: 16, bankingDeg: -30, feature: 'banked_corkscrew' },
    { pos: [125, -64, -255], canyonWidth: 25, wallHeight: 16, bankingDeg: -28, feature: 'banked_corkscrew' },
    { pos: [70, -70, -335], canyonWidth: 25, wallHeight: 16, bankingDeg: -20, feature: 'banked_corkscrew' },

    // Exit viaduct: passes under the entry deck (no checkpoint until after the crossing)
    { pos: [65, -74, -435], canyonWidth: 28, wallHeight: 18, bankingDeg: -4, feature: 'bridge_deck' },
    { pos: [65, -78, -535], canyonWidth: 30, wallHeight: 20, bankingDeg: 0, feature: 'bridge_deck', checkpoint: true },
    { pos: [65, -80, -635], canyonWidth: 28, wallHeight: 26, bankingDeg: 0, feature: 'normal' },
    { pos: [65, -82, -735], canyonWidth: 30, wallHeight: 28, bankingDeg: 0, feature: 'finish_basin' },
    { pos: [65, -82, -835], canyonWidth: 32, wallHeight: 28, bankingDeg: 0, feature: 'finish_basin' },
  ],
};

export const DEV_NEW_ELEMENTS: MapDefinition = {
  id: 'dev_new_elements',
  name: 'Technique Elements',
  subtitle: 'Dev - 10 technique elements',
  description:
    'Developer test track with ten technique elements: Gravel Trap Runoff, Magma Wall Bend, Gully Drop-In, Split-Grip Curve, Chicane Apron, Scorched Thermal Stream, Rim Road, Frozen Waterfall, Ice Bridge and Rock Bridge Pair. Checkpoints sit between the elements.',
  playable: false,
  difficulty: 'hard',
  biome: 'glacier',
  stations: [
    { pos: [0, 0, 20], canyonWidth: 28, wallHeight: 26, bankingDeg: 0, feature: 'normal' },
    { pos: [0, 0, -80], canyonWidth: 28, wallHeight: 26, bankingDeg: 0, feature: 'normal' },

    // Gravel Trap Runoff: fast right-hander, shoulders are heavy gravel
    { pos: [0, 0, -170], canyonWidth: 40, wallHeight: 24, bankingDeg: 0, feature: 'gravel_runoff' },
    { pos: [15, 0, -260], canyonWidth: 40, wallHeight: 24, bankingDeg: 4, feature: 'gravel_runoff' },
    { pos: [50, 0, -345], canyonWidth: 40, wallHeight: 24, bankingDeg: 6, feature: 'gravel_runoff' },
    { pos: [100, 0, -415], canyonWidth: 40, wallHeight: 24, bankingDeg: 4, feature: 'gravel_runoff' },
    { pos: [160, 0, -470], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Magma Wall Bend: sweeping right-hander, glowing magma inside wall heats closer engine faster
    { pos: [230, 0, -520], canyonWidth: 28, wallHeight: 28, bankingDeg: 4, feature: 'magma_wall_bend' },
    { pos: [310, 0, -565], canyonWidth: 28, wallHeight: 28, bankingDeg: 6, feature: 'magma_wall_bend' },
    { pos: [395, 0, -585], canyonWidth: 28, wallHeight: 28, bankingDeg: 6, feature: 'magma_wall_bend' },
    { pos: [480, 0, -585], canyonWidth: 28, wallHeight: 28, bankingDeg: 4, feature: 'magma_wall_bend' },
    { pos: [550, 0, -575], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Gully Drop-In: 8m drop into a narrow trench, long climb out
    { pos: [640, 0, -580], canyonWidth: 28, wallHeight: 26, bankingDeg: 0, feature: 'gully_dropin' },
    { pos: [730, 0, -585], canyonWidth: 28, wallHeight: 26, bankingDeg: 0, feature: 'gully_dropin' },
    { pos: [820, 0, -590], canyonWidth: 28, wallHeight: 26, bankingDeg: 0, feature: 'gully_dropin' },
    { pos: [910, 0, -595], canyonWidth: 28, wallHeight: 26, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Split-Grip Curve: 90-degree left-hand sweeper, black ice inside half, high-grip basalt outside
    { pos: [995, 0, -605], canyonWidth: 42, wallHeight: 24, bankingDeg: 0, feature: 'split_grip_curve' },
    { pos: [1075, 0, -640], canyonWidth: 42, wallHeight: 24, bankingDeg: 0, feature: 'split_grip_curve' },
    { pos: [1135, 0, -700], canyonWidth: 42, wallHeight: 24, bankingDeg: 0, feature: 'split_grip_curve' },
    { pos: [1170, 0, -780], canyonWidth: 42, wallHeight: 24, bankingDeg: 0, feature: 'split_grip_curve' },
    { pos: [1180, 0, -870], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Chicane Apron: wide heavy-gravel escape apron crossed by a tight high-grip S-chicane ribbon
    { pos: [1180, 0, -980], canyonWidth: 56, wallHeight: 24, bankingDeg: 0, feature: 'chicane_apron' },
    { pos: [1180, 0, -1100], canyonWidth: 56, wallHeight: 24, bankingDeg: 0, feature: 'chicane_apron' },
    { pos: [1180, 0, -1220], canyonWidth: 56, wallHeight: 24, bankingDeg: 0, feature: 'chicane_apron' },
    { pos: [1180, 0, -1340], canyonWidth: 56, wallHeight: 24, bankingDeg: 0, feature: 'chicane_apron' },
    { pos: [1180, 0, -1440], canyonWidth: 30, wallHeight: 26, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Scorched Thermal Stream: hot radiating basalt flat with a narrow weaving cooling stream
    { pos: [1180, 0, -1550], canyonWidth: 36, wallHeight: 26, bankingDeg: 0, feature: 'thermal_stream' },
    { pos: [1180, 0, -1670], canyonWidth: 36, wallHeight: 26, bankingDeg: 0, feature: 'thermal_stream' },
    { pos: [1180, 0, -1790], canyonWidth: 36, wallHeight: 26, bankingDeg: 0, feature: 'thermal_stream' },
    { pos: [1180, 0, -1910], canyonWidth: 36, wallHeight: 26, bankingDeg: 0, feature: 'thermal_stream' },
    { pos: [1180, 0, -2010], canyonWidth: 28, wallHeight: 30, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Rim Road: left-hand arc around a crater, open drop on the inside (left)
    { pos: [1165, 0, -2090], canyonWidth: 24, wallHeight: 40, bankingDeg: 0, feature: 'rim_road' },
    { pos: [1120, 0, -2160], canyonWidth: 24, wallHeight: 40, bankingDeg: 0, feature: 'rim_road' },
    { pos: [1050, 0, -2205], canyonWidth: 24, wallHeight: 40, bankingDeg: 0, feature: 'rim_road' },
    { pos: [970, 0, -2220], canyonWidth: 24, wallHeight: 40, bankingDeg: 0, feature: 'rim_road' },
    { pos: [880, 0, -2220], canyonWidth: 28, wallHeight: 30, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Frozen Waterfall: steep slick ice descent
    { pos: [790, -10, -2220], canyonWidth: 34, wallHeight: 26, bankingDeg: 0, feature: 'frozen_waterfall' },
    { pos: [700, -26, -2220], canyonWidth: 34, wallHeight: 26, bankingDeg: 0, feature: 'frozen_waterfall' },
    { pos: [610, -44, -2220], canyonWidth: 34, wallHeight: 26, bankingDeg: 0, feature: 'frozen_waterfall' },
    { pos: [520, -60, -2220], canyonWidth: 34, wallHeight: 26, bankingDeg: 0, feature: 'frozen_waterfall' },
    { pos: [430, -62, -2220], canyonWidth: 28, wallHeight: 26, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Ice Bridge: narrow glassy span with a drop on both sides
    { pos: [340, -64, -2220], canyonWidth: 14, wallHeight: 14, bankingDeg: 0, feature: 'ice_bridge' },
    { pos: [250, -64, -2220], canyonWidth: 14, wallHeight: 14, bankingDeg: 0, feature: 'ice_bridge' },
    { pos: [160, -64, -2220], canyonWidth: 14, wallHeight: 14, bankingDeg: 0, feature: 'ice_bridge' },
    { pos: [70, -64, -2220], canyonWidth: 14, wallHeight: 14, bankingDeg: 0, feature: 'ice_bridge' },
    { pos: [-20, -64, -2220], canyonWidth: 28, wallHeight: 26, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Rock Bridge Pair: 550m of twin spans (merged deck, then split, some spans broken)
    { pos: [-120, -64, -2220], canyonWidth: 28, wallHeight: 18, bankingDeg: 0, feature: 'rock_bridge_pair' },
    { pos: [-230, -64, -2220], canyonWidth: 28, wallHeight: 18, bankingDeg: 0, feature: 'rock_bridge_pair' },
    { pos: [-340, -64, -2220], canyonWidth: 28, wallHeight: 18, bankingDeg: 0, feature: 'rock_bridge_pair' },
    { pos: [-450, -64, -2220], canyonWidth: 28, wallHeight: 18, bankingDeg: 0, feature: 'rock_bridge_pair' },
    { pos: [-560, -64, -2220], canyonWidth: 28, wallHeight: 18, bankingDeg: 0, feature: 'rock_bridge_pair' },
    { pos: [-670, -64, -2220], canyonWidth: 28, wallHeight: 18, bankingDeg: 0, feature: 'rock_bridge_pair' },
    { pos: [-770, -64, -2220], canyonWidth: 28, wallHeight: 26, bankingDeg: 0, feature: 'normal', checkpoint: true },

    // Finish
    { pos: [-870, -64, -2220], canyonWidth: 30, wallHeight: 28, bankingDeg: 0, feature: 'finish_basin' },
    { pos: [-970, -64, -2220], canyonWidth: 32, wallHeight: 28, bankingDeg: 0, feature: 'finish_basin' },
  ],
};

export const DEV_TEST_MAPS: MapDefinition[] = [
  DEV_NEW_ELEMENTS,
  DEV_ELEMENT_PROVING_GROUNDS,
  DEV_TERRAIN_GAUNTLET,
  DEV_WIDE_OPEN,
  DEV_SPLIT_ROUTES,
  DEV_CORKSCREW,
];

export function getDevTestMap(id: string | null | undefined): MapDefinition | null {
  if (!id) return null;
  return DEV_TEST_MAPS.find((m) => m.id === id) ?? null;
}
