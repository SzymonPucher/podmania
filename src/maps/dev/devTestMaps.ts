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
 * Builds the split-route test track containing all 10 active split-route forks in a single biome:
 * - 4 Mod-vs-Stock Forks: Switchback / Kickers (Nitro vs Stock), Glide / Ladder (Flying vs Stock),
 *   Twin Gaps (Nitro/Flying vs Stock/Cooled), and Cavern / Cliffside Shelf (Cooled vs Stock + cliff risk).
 * - 3 Risk-Reward Forks (Safe & Slower vs Fast, Difficult & Riskier for ANY pod mod):
 *   Razor Bridge Cut (abyss precision), Hurdle Gauntlet (blast-wall jump/slit collision risk), and
 *   Acid Trench Cut (gully drop, hazard-pit narrow ledges & off-camber exit).
 * - 3 Direct Mod-vs-Mod Forks: Climb / Furnace (Nitro vs Cooled), Thermal / Glide (Cooled vs Flying),
 *   and Glide / Switchback (Flying vs Nitro).
 * Checkpoints are placed on the main track well clear of every fork merge/split (never inside a fork).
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
      checkpointName: '1. Switchback / Kickers (Nitro vs Stock)',
    })
  );

  // 1. Switchback Ridge Fork (Mod):
  // left = short climbing S-switchbacks (~905m, nitro 2x exit punch owns the climbs),
  // right = longer sweeping kicker-roller valley (~1040m, stock chains 100% landing boosts with smooth banked merge)
  fork(
    'fork_switchback_kickers',
    'nitro',
    'none',
    st(0, 0, -180, 28, 'fork_mouth'),
    [
      st(-26, 0, -255, 28, 'fork_mouth'),
      st(-48, 5, -340, 28, 'normal', { bankingDeg: 10 }),
      st(-74, 14, -430, 28, 'normal', { bankingDeg: 12 }),
      st(-46, 22, -525, 28, 'normal', { bankingDeg: -12 }),
      st(-70, 24, -625, 28, 'normal', { bankingDeg: 10 }),
      st(-48, 13, -730, 28, 'normal', { bankingDeg: -8 }),
      st(-32, 4, -840, 28, 'normal'),
      st(-20, 0, -945, 30, 'fork_mouth'),
    ],
    st(0, 0, -1060, 34, 'fork_mouth'),
    [
      st(28, 0, -255, 30, 'fork_mouth'),
      st(96, 0, -330, 32, 'normal', { bankingDeg: -8 }),
      st(174, 0, -415, 34, 'kicker_rollers', { bankingDeg: -4 }),
      st(232, 0, -515, 34, 'kicker_rollers'),
      st(254, 0, -620, 34, 'kicker_rollers'),
      st(236, 0, -725, 34, 'kicker_rollers'),
      st(184, 0, -825, 34, 'normal', { bankingDeg: 12 }),
      st(114, 0, -910, 34, 'normal', { bankingDeg: 12 }),
      st(50, 0, -975, 34, 'normal', { bankingDeg: 8 }),
      st(18, 0, -1020, 34, 'fork_mouth'),
    ]
  );
  add(
    st(0, 0, -1170, 28, 'fork_mouth', {
      checkpoint: true,
      checkpointName: '2. Glide / Ladder (Flying vs Stock)',
    })
  );

  // 2. Glide Fork (Mod):
  // left = Glide Canyon (flying fires thrusters mid-air over 3.0x drag valley floor),
  // right = Landing Ladder (stock chains 100% vector landing boosts down stepped cascade)
  fork(
    'fork_glide_ladder',
    'flying',
    'none',
    st(0, 0, -1270, 28, 'fork_mouth'),
    [
      st(-26, 0, -1350, 28, 'fork_mouth'),
      st(-62, 0, -1440, 30, 'normal'),
      st(-70, 0, -1530, 34, 'glide_valley'),
      st(-70, -2, -1650, 36, 'glide_valley'),
      st(-70, -4, -1770, 36, 'glide_valley'),
      st(-70, -6, -1890, 34, 'glide_valley'),
      st(-52, -18, -1990, 30, 'normal'),
      st(-26, -24, -2065, 28, 'fork_mouth'),
    ],
    st(0, -24, -2140, 28, 'fork_mouth'),
    [
      st(28, 0, -1350, 28, 'fork_mouth'),
      st(62, 0, -1435, 30, 'normal'),
      st(74, -2, -1530, 32, 'stepped_cascade'),
      st(78, -8, -1645, 32, 'stepped_cascade'),
      st(78, -14, -1760, 32, 'stepped_cascade'),
      st(72, -20, -1875, 32, 'stepped_cascade'),
      st(54, -24, -1980, 30, 'normal'),
      st(26, -24, -2065, 28, 'fork_mouth'),
    ]
  );
  add(
    st(0, -24, -2250, 28, 'fork_mouth', {
      checkpoint: true,
      checkpointName: '3. Twin Gaps (Nitro/Flying vs Stock)',
    })
  );

  // 3. Twin Gap Fork (Mod):
  // left = Short Steep Uphill Abyss Gap (~905m, level 124m void gap — steep +26m climb scrubs base pods short while nitro 2x punch & flying mid-air thrust clear it fast),
  // right = Smooth Diagonal Full-Speed Runway Mega-Gap (~1000m, stock & cooled sail cleanly into wide merge)
  fork(
    'fork_twin_gaps',
    'nitro',
    'none',
    st(0, -24, -2350, 28, 'fork_mouth'),
    [
      st(-24, -24, -2430, 30, 'fork_mouth'),
      st(-54, -16, -2515, 30, 'normal', { bankingDeg: -8 }),
      st(-46, -4, -2605, 30, 'normal', { bankingDeg: 8 }),
      st(-46, 2, -2690, 28, 'gap_ramp'),
      st(-46, 2, -2830, 28, 'void_gap', { voidGapLengthM: 118 }),
      st(-46, -4, -2935, 34, 'landing_slope'),
      st(-36, -18, -3035, 32, 'normal'),
      st(-20, -26, -3135, 32, 'fork_mouth'),
    ],
    st(0, -30, -3240, 34, 'fork_mouth'),
    [
      st(28, -24, -2425, 30, 'fork_mouth'),
      st(104, -24, -2495, 32, 'normal', { bankingDeg: -8 }),
      st(178, -24, -2585, 32, 'normal', { bankingDeg: -4 }),
      st(196, -24, -2685, 32, 'gap_ramp'),
      st(186, -24, -2770, 32, 'gap_ramp'),
      st(162, -28, -2890, 34, 'void_gap', { voidGapLengthM: 124 }),
      st(128, -33, -3005, 38, 'landing_slope'),
      st(78, -32, -3100, 36, 'normal', { bankingDeg: 10 }),
      st(28, -30, -3175, 34, 'fork_mouth'),
    ]
  );
  add(
    st(0, -30, -3350, 28, 'fork_mouth', {
      checkpoint: true,
      checkpointName: '4. Cavern / Cliffside Shelf (Cooled vs Stock)',
    })
  );

  // 4. Cavern / Cliffside Shelf Fork (Mod + Cliff Risk):
  // left = tight direct pitch-dark geothermal cavern (~875m, cooled blasts flat-out through vent_floor),
  // right = longer sunlit exposed cliffside shelf + kicker rollers (~930m, stock chains boosts along open abyss)
  fork(
    'fork_cavern_shelf',
    'cooled',
    'none',
    st(0, -30, -3450, 28, 'fork_mouth'),
    [
      st(-25, -30, -3530, 28, 'fork_mouth'),
      st(-42, -30, -3620, 24, 'cave'),
      st(-46, -30, -3720, 24, 'stalactite_corridor'),
      st(-46, -30, -3830, 25, 'vent_floor'),
      st(-46, -30, -3940, 25, 'vent_floor'),
      st(-46, -30, -4050, 25, 'vent_floor'),
      st(-42, -30, -4150, 24, 'stalactite_corridor'),
      st(-25, -30, -4235, 28, 'fork_mouth'),
    ],
    st(0, -30, -4315, 28, 'fork_mouth'),
    [
      st(28, -30, -3530, 28, 'fork_mouth'),
      st(82, -30, -3615, 26, 'cliff_shelf', { wallHeight: 44, bankingDeg: 5, shelfOpenSide: 'right' }),
      st(136, -30, -3730, 30, 'kicker_rollers'),
      st(156, -30, -3865, 32, 'kicker_rollers'),
      st(140, -30, -4000, 30, 'kicker_rollers'),
      st(88, -30, -4125, 26, 'cliff_shelf', { wallHeight: 44, bankingDeg: 5, shelfOpenSide: 'right' }),
      st(28, -30, -4235, 28, 'fork_mouth'),
    ]
  );
  add(
    st(0, -30, -4425, 28, 'fork_mouth', {
      checkpoint: true,
      checkpointName: '5. Razor Bridge Cut (Risky vs Safe)',
    })
  );

  // 5. Abyss Shortcut Fork (Risk-Reward, All Mods):
  // left = straight narrow 15m bridge & crumbling center-spine viaduct (~805m, fast ~415 km/h, abyss wreck if off-line),
  // right = wide 34m flat walled canyon arc with shallow water (~900m, safe 100% hull, ~1.0-2.9s slower)
  fork(
    'fork_abyss_shortcut',
    'risky',
    'safe',
    st(0, -30, -4525, 28, 'fork_mouth'),
    [
      st(-26, -30, -4605, 26, 'fork_mouth'),
      st(-42, -30, -4690, 22, 'normal'),
      st(-42, -30, -4780, 15, 'bridge_deck', { wallHeight: 14 }),
      st(-42, -30, -4880, 22, 'crumbling_bridge', { wallHeight: 14 }),
      st(-42, -30, -4980, 22, 'crumbling_bridge', { wallHeight: 14 }),
      st(-42, -30, -5070, 15, 'bridge_deck', { wallHeight: 14 }),
      st(-42, -30, -5160, 22, 'normal'),
      st(-26, -30, -5240, 26, 'fork_mouth'),
    ],
    st(0, -30, -5320, 28, 'fork_mouth'),
    [
      st(28, -30, -4600, 30, 'fork_mouth'),
      st(94, -30, -4690, 34, 'normal', { bankingDeg: -8 }),
      st(162, -30, -4795, 34, 'water_ford', { bankingDeg: -4 }),
      st(194, -30, -4920, 34, 'water_ford', { bankingDeg: 6 }),
      st(168, -30, -5045, 34, 'water_ford', { bankingDeg: 8 }),
      st(98, -30, -5150, 34, 'normal', { bankingDeg: 8 }),
      st(30, -30, -5240, 30, 'fork_mouth'),
    ]
  );
  add(
    st(0, -30, -5430, 28, 'fork_mouth', {
      checkpoint: true,
      checkpointName: '6. Hurdle Gauntlet (Risky vs Safe)',
    })
  );

  // 6. Gauntlet Bypass Fork (Risk-Reward, All Mods):
  // left = direct downhill blast-wall hurdle gauntlet (~865m, jump ramps & tight slits, fast if threaded, wreck/damage on wall hits),
  // right = wide obstacle-free banked canyon sweep (~955m, safe, slower, 100% hull guaranteed)
  fork(
    'fork_gauntlet_bypass',
    'risky',
    'safe',
    st(0, -30, -5530, 28, 'fork_mouth'),
    [
      st(-25, -30, -5610, 30, 'fork_mouth'),
      st(-42, -31, -5695, 36, 'normal'),
      st(-42, -33, -5800, 36, 'barrier_hurdle'),
      st(-42, -35, -5905, 36, 'barrier_hurdle'),
      st(-42, -37, -6010, 36, 'barrier_hurdle'),
      st(-42, -38, -6115, 36, 'barrier_hurdle'),
      st(-42, -39, -6220, 36, 'barrier_hurdle'),
      st(-25, -40, -6305, 30, 'fork_mouth'),
    ],
    st(0, -40, -6385, 28, 'fork_mouth'),
    [
      st(28, -30, -5610, 30, 'fork_mouth'),
      st(92, -31, -5710, 34, 'normal', { bankingDeg: -8 }),
      st(162, -33, -5830, 34, 'water_ford', { bankingDeg: -4 }),
      st(196, -35, -5965, 34, 'water_ford', { bankingDeg: 6 }),
      st(168, -37, -6100, 34, 'water_ford', { bankingDeg: 8 }),
      st(96, -39, -6220, 34, 'normal', { bankingDeg: 8 }),
      st(30, -40, -6310, 30, 'fork_mouth'),
    ]
  );
  add(
    st(0, -40, -6495, 28, 'fork_mouth', {
      checkpoint: true,
      checkpointName: '7. Acid Trench Cut (Risky vs Safe)',
    })
  );

  // 7. Hazard Cut Fork (Risk-Reward, All Mods):
  // left = gully drop-in + narrow acid/lava perimeter ledges + slick off-camber exit (~755m, fast, hull/heat/wall risk),
  // right = wide flat-banked high-road detour with cooling water ford (~835m, safe, slower, 100% hull & cools engines)
  fork(
    'fork_hazard_cut',
    'risky',
    'safe',
    st(0, -40, -6595, 28, 'fork_mouth'),
    [
      st(-25, -40, -6675, 28, 'fork_mouth'),
      st(-42, -40, -6765, 26, 'gully_dropin'),
      st(-46, -40, -6865, 26, 'gully_dropin'),
      st(-46, -40, -6970, 26, 'hazard_pit'),
      st(-46, -40, -7075, 26, 'hazard_pit'),
      st(-42, -40, -7175, 24, 'off_camber', { bankingDeg: -10 }),
      st(-25, -40, -7260, 28, 'fork_mouth'),
    ],
    st(0, -40, -7340, 28, 'fork_mouth'),
    [
      st(28, -40, -6670, 30, 'fork_mouth'),
      st(88, -40, -6760, 34, 'normal', { bankingDeg: -8 }),
      st(146, -40, -6870, 34, 'water_ford', { bankingDeg: -4 }),
      st(172, -40, -6990, 34, 'water_ford', { bankingDeg: 6 }),
      st(146, -40, -7110, 34, 'water_ford', { bankingDeg: 8 }),
      st(88, -40, -7210, 34, 'normal', { bankingDeg: 8 }),
      st(28, -40, -7275, 30, 'fork_mouth'),
    ]
  );
  add(
    st(0, -40, -7450, 28, 'fork_mouth', {
      checkpoint: true,
      checkpointName: '8. Climb / Furnace (Nitro vs Cooled)',
    })
  );

  // 8. Climb / Furnace Fork (Mod vs Mod: Nitro vs Cooled):
  // left = short steep climbing S-switchbacks (~895m, nitro 2x exit punch owns the climbs),
  // right = longer sweeping superheated vent_floor furnace bore (~945m, cooled holds 100% throttle while nitro/others overheat)
  fork(
    'fork_climb_furnace',
    'nitro',
    'cooled',
    st(0, -40, -7550, 28, 'fork_mouth'),
    [
      st(-26, -40, -7625, 28, 'fork_mouth'),
      st(-50, -35, -7710, 28, 'normal', { bankingDeg: 10 }),
      st(-78, -26, -7800, 28, 'normal', { bankingDeg: 12 }),
      st(-48, -18, -7895, 28, 'normal', { bankingDeg: -12 }),
      st(-74, -16, -7995, 28, 'normal', { bankingDeg: 10 }),
      st(-50, -27, -8100, 28, 'normal', { bankingDeg: -8 }),
      st(-34, -36, -8210, 28, 'normal'),
      st(-20, -40, -8315, 30, 'fork_mouth'),
    ],
    st(0, -40, -8410, 32, 'fork_mouth'),
    [
      st(26, -40, -7625, 28, 'fork_mouth'),
      st(92, -40, -7710, 30, 'vent_floor', { bankingDeg: -6 }),
      st(152, -40, -7825, 30, 'vent_floor'),
      st(176, -40, -7965, 30, 'vent_floor'),
      st(154, -40, -8105, 30, 'vent_floor'),
      st(96, -40, -8225, 30, 'vent_floor', { bankingDeg: 6 }),
      st(30, -40, -8330, 30, 'fork_mouth'),
    ]
  );
  add(
    st(0, -40, -8520, 28, 'fork_mouth', {
      checkpoint: true,
      checkpointName: '9. Thermal / Glide (Cooled vs Flying)',
    })
  );

  // 9. Thermal / Glide Fork (Mod vs Mod: Cooled vs Flying):
  // left = direct superheated vent_floor descent (~880m, cooled blasts flat-out while flying overheats),
  // right = aerial glide_valley canyon (~895m, flying fires thrusters mid-air while cooled drops into 3.0x drag floor)
  fork(
    'fork_thermal_glide',
    'cooled',
    'flying',
    st(0, -40, -8620, 28, 'fork_mouth'),
    [
      st(-25, -40, -8700, 28, 'fork_mouth'),
      st(-46, -43, -8795, 28, 'vent_floor'),
      st(-52, -47, -8915, 28, 'vent_floor'),
      st(-52, -51, -9035, 28, 'vent_floor'),
      st(-52, -55, -9155, 28, 'vent_floor'),
      st(-46, -60, -9275, 28, 'vent_floor'),
      st(-26, -64, -9395, 28, 'fork_mouth'),
    ],
    st(0, -64, -9490, 28, 'fork_mouth'),
    [
      st(26, -40, -8700, 28, 'fork_mouth'),
      st(62, -40, -8790, 30, 'normal'),
      st(70, -40, -8880, 34, 'glide_valley'),
      st(70, -42, -9000, 36, 'glide_valley'),
      st(70, -44, -9120, 36, 'glide_valley'),
      st(70, -46, -9240, 34, 'glide_valley'),
      st(52, -58, -9340, 30, 'normal'),
      st(26, -64, -9415, 28, 'fork_mouth'),
    ]
  );
  add(
    st(0, -64, -9600, 28, 'fork_mouth', {
      checkpoint: true,
      checkpointName: '10. Glide / Switchback (Flying vs Nitro)',
    })
  );

  // 10. Glide / Switchback Fork (Mod vs Mod: Flying vs Nitro):
  // left = sweeping aerial glide_valley canyon (~1000m, flying thrusts cleanly mid-air over 3.0x drag floor),
  // right = compact tight climbing hairpin sprint (~925m, nitro 2x punch shreds every apex while flying lacks air time)
  fork(
    'fork_glide_switchback',
    'flying',
    'nitro',
    st(0, -64, -9700, 28, 'fork_mouth'),
    [
      st(-28, -64, -9775, 28, 'fork_mouth'),
      st(-94, -64, -9855, 32, 'normal', { bankingDeg: 6 }),
      st(-158, -64, -9955, 34, 'glide_valley'),
      st(-182, -66, -10080, 36, 'glide_valley'),
      st(-182, -68, -10210, 36, 'glide_valley'),
      st(-158, -70, -10335, 34, 'glide_valley'),
      st(-96, -82, -10445, 32, 'normal', { bankingDeg: -8 }),
      st(-32, -88, -10530, 30, 'fork_mouth'),
    ],
    st(0, -88, -10600, 32, 'fork_mouth'),
    [
      st(26, -64, -9785, 28, 'fork_mouth'),
      st(46, -59, -9880, 28, 'normal', { bankingDeg: -10 }),
      st(70, -52, -9980, 28, 'normal', { bankingDeg: -12 }),
      st(42, -52, -10085, 28, 'normal', { bankingDeg: 12 }),
      st(64, -62, -10195, 28, 'normal', { bankingDeg: -10 }),
      st(44, -74, -10310, 28, 'normal', { bankingDeg: 8 }),
      st(30, -83, -10420, 28, 'normal'),
      st(18, -88, -10515, 30, 'fork_mouth'),
    ]
  );

  add(
    st(0, -88, -10710, 28, 'fork_mouth', {
      checkpoint: true,
      checkpointName: 'Finish Basin',
    }),
    st(0, -88, -10810, 30, 'finish_basin'),
    st(0, -88, -10910, 32, 'finish_basin')
  );

  return { stations, forks };
}

const SPLIT_ROUTES_TRACK = buildSplitRoutesTrack();

export const DEV_SPLIT_ROUTES: MapDefinition = {
  id: 'dev_split_routes',
  name: 'Split Routes Devmap',
  subtitle: 'Devmap • 10 Split Routes',
  description:
    'Developer test track with all 10 split-route forks in a single biome: 4 mod-vs-stock forks, 3 risk-reward forks (Risky red vs Safe lime), and 3 direct mod-vs-mod forks (Nitro vs Cooled, Cooled vs Flying, Flying vs Nitro). Pylons, guide strips & dual-colored splitter chevrons tint in each route’s color.',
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
    subtitle: 'All 10 split-route forks: 4 mod-vs-stock, 3 mod-vs-mod & 3 risky-vs-safe',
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
