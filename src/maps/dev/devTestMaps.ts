import type { MapDefinition, TrackFeature, TrackForkDef, TrackStationDef } from '../../types';
import { BIOME_DEV_MAPS, BIOME_DEV_META } from './terrainCatalog';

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
 * Builds the split-route test track containing all 5 active split-route forks in a single biome:
 * Switchback / Kickers, Furnace / Meltwater, Glide / Ladder, Twin Gaps, and Cavern / Cliffside Shelf.
 * Checkpoints are placed on the main track before each fork (never inside a fork).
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
  add(
    st(0, 0, 20, 30, 'normal'),
    st(0, 0, -80, 28, 'fork_mouth', {
      checkpoint: true,
      checkpointName: 'Switchback / Kickers',
    })
  );

  // 1. Switchback Ridge Fork: left = Switchback Climb (nitro), right = Kicker Valley (stock)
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
  add(
    st(0, 0, -1480, 28, 'fork_mouth', {
      checkpoint: true,
      checkpointName: 'Furnace / Meltwater',
    })
  );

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
  add(
    st(0, 0, -2620, 28, 'fork_mouth', {
      checkpoint: true,
      checkpointName: 'Glide / Ladder',
    })
  );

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
  add(
    st(0, -24, -3820, 28, 'fork_mouth', {
      checkpoint: true,
      checkpointName: 'Twin Gaps',
    })
  );

  // 4. Twin Gap Fork: left = Hairpin Gap (nitro), right = Runway Gap (flying / stock)
  fork(
    'fork_twin_gaps',
    'nitro',
    'none',
    st(0, -24, -3920, 28, 'fork_mouth'),
    [
      st(-25, -24, -4000, 28, 'fork_mouth'),
      st(-70, -24, -4080, 28, 'normal'),
      st(-120, -24, -4140, 30, 'normal', { bankingDeg: -8 }),
      st(-150, -24, -4220, 30, 'normal', { bankingDeg: -14 }),
      st(-110, -24, -4280, 30, 'normal', { bankingDeg: 14 }),
      st(-90, -24, -4340, 28, 'gap_ramp'),
      st(-95, -24, -4400, 28, 'gap_ramp'),
      st(-100, -28, -4460, 28, 'void_gap', { voidGapLengthM: 100 }),
      st(-85, -30, -4510, 30, 'landing_slope'),
      st(-60, -30, -4600, 28, 'normal'),
      st(-25, -30, -4690, 28, 'fork_mouth'),
    ],
    st(0, -30, -4770, 28, 'fork_mouth'),
    [
      st(25, -24, -4000, 28, 'fork_mouth'),
      st(110, -24, -4070, 28, 'normal', { bankingDeg: -4 }),
      st(200, -24, -4160, 28, 'normal'),
      st(215, -24, -4260, 28, 'gap_ramp'),
      st(215, -24, -4360, 28, 'gap_ramp'),
      st(210, -30, -4460, 28, 'void_gap', { voidGapLengthM: 150 }),
      st(195, -34, -4560, 30, 'landing_slope'),
      st(120, -32, -4650, 28, 'normal'),
      st(25, -30, -4710, 28, 'fork_mouth'),
    ]
  );
  add(
    st(0, -30, -4870, 28, 'fork_mouth', {
      checkpoint: true,
      checkpointName: 'Cavern / Cliffside Shelf',
    })
  );

  // 5. Cavern / Cliffside Shelf Fork: left = dark geothermal stalactite cavern shortcut (cooled),
  // right = slightly longer sunlit cliffside shelf with kicker rollers (stock chains landing boosts)
  fork(
    'fork_cavern_shelf',
    'cooled',
    'none',
    st(0, -30, -4980, 28, 'fork_mouth'),
    [
      st(-25, -30, -5060, 28, 'fork_mouth'),
      st(-55, -30, -5160, 26, 'cave'),
      st(-95, -30, -5280, 24, 'stalactite_corridor', { bankingDeg: 10 }),
      st(-65, -30, -5410, 26, 'vent_floor'),
      st(-95, -30, -5540, 26, 'vent_floor'),
      st(-70, -30, -5670, 26, 'vent_floor'),
      st(-50, -30, -5800, 24, 'stalactite_corridor', { bankingDeg: -8 }),
      st(-25, -30, -5930, 28, 'fork_mouth'),
    ],
    st(0, -30, -6030, 28, 'fork_mouth'),
    [
      st(25, -30, -5060, 28, 'fork_mouth'),
      st(85, -30, -5150, 26, 'cliff_shelf', { wallHeight: 44, bankingDeg: 5, shelfOpenSide: 'right' }),
      st(140, -30, -5270, 30, 'kicker_rollers'),
      st(155, -30, -5410, 32, 'kicker_rollers'),
      st(155, -30, -5560, 32, 'kicker_rollers'),
      st(140, -30, -5710, 30, 'kicker_rollers'),
      st(85, -30, -5840, 26, 'cliff_shelf', { wallHeight: 44, bankingDeg: 5, shelfOpenSide: 'right' }),
      st(28, -30, -5940, 28, 'fork_mouth'),
    ]
  );
  add(
    st(0, -30, -6120, 28, 'fork_mouth', {
      checkpoint: true,
      checkpointName: 'Finish Basin',
    }),
    st(0, -30, -6220, 30, 'finish_basin'),
    st(0, -30, -6320, 32, 'finish_basin')
  );

  return { stations, forks };
}

const SPLIT_ROUTES_TRACK = buildSplitRoutesTrack();

export const DEV_SPLIT_ROUTES: MapDefinition = {
  id: 'dev_split_routes',
  name: 'Split Routes Devmap',
  subtitle: 'Devmap • 5 Split Routes',
  description:
    'Developer test track with all 5 split-route forks in a single biome: Switchback / Kickers, Furnace / Meltwater, Glide / Ladder, Twin Gaps and Cavern / Cliffside Shelf. At each fork the pylons are tinted in the colour of the pod that route suits.',
  playable: false,
  difficulty: 'hard',
  biome: 'badlands',
  stations: SPLIT_ROUTES_TRACK.stations,
  forks: SPLIT_ROUTES_TRACK.forks,
};

export interface DevMapCardEntry {
  map: MapDefinition;
  label: string;
  subtitle: string;
  color: string;
}

/** Cards rendered in the Devmaps wizard section (`?dev=true`). */
export const DEV_MAP_CARDS: DevMapCardEntry[] = [
  ...BIOME_DEV_META.flatMap((meta) => {
    const map = BIOME_DEV_MAPS.find((m) => m.biome === meta.id);
    return map
      ? [{ map, label: meta.label, subtitle: meta.subtitle, color: meta.color }]
      : [];
  }),
  {
    map: DEV_SPLIT_ROUTES,
    label: 'Split Routes',
    subtitle: 'All 5 split-route forks: Switchback, Furnace, Glide, Twin Gaps & Cavern / Shelf',
    color: '#14b8a6',
  },
];

/**
 * Developer-only test maps. They are NOT part of MAP_REGISTRY, so they never appear in
 * the regular track menu, leaderboards, star totals or saved records.
 * Open via the Devmaps section in Difficulty choosing or with `?devmap=<id|biome>`.
 */
export const DEV_TEST_MAPS: MapDefinition[] = [...BIOME_DEV_MAPS, DEV_SPLIT_ROUTES];

export function getDevTestMap(id: string | null | undefined): MapDefinition | null {
  if (!id) return null;
  const norm = id.trim().toLowerCase();
  if (norm === 'split_routes' || norm === 'splits') {
    return DEV_SPLIT_ROUTES;
  }
  return (
    DEV_TEST_MAPS.find((m) => m.id.toLowerCase() === norm) ??
    BIOME_DEV_MAPS.find((m) => m.biome?.toLowerCase() === norm) ??
    null
  );
}
