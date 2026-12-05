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

export const DEV_TEST_MAPS: MapDefinition[] = [DEV_ELEMENT_PROVING_GROUNDS];

export function getDevTestMap(id: string | null | undefined): MapDefinition | null {
  if (!id) return null;
  return DEV_TEST_MAPS.find((m) => m.id === id) ?? null;
}
