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
 * Builds the split-route test track containing all 11 active split-route forks in a single biome:
 * - 5 Mod-vs-Stock Forks: Switchback / Kickers (Nitro vs Stock), Furnace / Meltwater (Cooled vs Others),
 *   Glide / Ladder (Flying vs Stock), Twin Gaps (Nitro/Flying vs Stock/Cooled), and
 *   Cavern / Cliffside Shelf (Cooled vs Stock + cliff risk).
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
  // left = short climbing S-switchbacks (~845m, nitro 2x exit punch owns the climbs),
  // right = longer sweeping kicker-roller valley (~1055m, stock chains 100% landing boosts with smooth banked merge)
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
      checkpointName: '2. Furnace / Meltwater (Cooled vs Others)',
    })
  );

  // 2. Furnace Fork (Mod):
  // left = Superheated Furnace Straight (cooled holds 100% flat-out at ~430 km/h),
  // right = Flowing Meltwater Bends (others stay cool at 100% hull & beat overheating Main)
  fork(
    'fork_furnace_meltwater',
    'cooled',
    'none',
    st(0, 0, -1270, 28, 'fork_mouth'),
    [
      st(-25, 0, -1350, 28, 'fork_mouth'),
      st(-46, 0, -1440, 28, 'vent_floor'),
      st(-52, 0, -1560, 28, 'vent_floor'),
      st(-52, 0, -1680, 28, 'vent_floor'),
      st(-52, 0, -1800, 28, 'vent_floor'),
      st(-46, 0, -1920, 28, 'vent_floor'),
      st(-25, 0, -2010, 28, 'fork_mouth'),
    ],
    st(0, 0, -2090, 28, 'fork_mouth'),
    [
      st(28, 0, -1350, 28, 'fork_mouth'),
      st(72, 0, -1445, 32, 'normal', { bankingDeg: -6 }),
      st(104, -2, -1560, 34, 'water_ford', { bankingDeg: 4 }),
      st(112, -3, -1680, 34, 'water_ford', { bankingDeg: 4 }),
      st(104, -2, -1800, 34, 'water_ford', { bankingDeg: 4 }),
      st(72, -1, -1915, 32, 'normal', { bankingDeg: 6 }),
      st(28, 0, -2010, 28, 'fork_mouth'),
    ]
  );
  add(
    st(0, 0, -2200, 28, 'fork_mouth', {
      checkpoint: true,
      checkpointName: '3. Glide / Ladder (Flying vs Stock)',
    })
  );

  // 3. Glide Fork (Mod):
  // left = Glide Canyon (flying fires thrusters mid-air over 3.0x drag valley floor),
  // right = Landing Ladder (stock chains 100% vector landing boosts down stepped cascade)
  fork(
    'fork_glide_ladder',
    'flying',
    'none',
    st(0, 0, -2300, 28, 'fork_mouth'),
    [
      st(-26, 0, -2380, 28, 'fork_mouth'),
      st(-62, 0, -2470, 30, 'normal'),
      st(-70, 0, -2560, 34, 'glide_valley'),
      st(-70, -2, -2680, 36, 'glide_valley'),
      st(-70, -4, -2800, 36, 'glide_valley'),
      st(-70, -6, -2920, 34, 'glide_valley'),
      st(-52, -18, -3020, 30, 'normal'),
      st(-26, -24, -3095, 28, 'fork_mouth'),
    ],
    st(0, -24, -3170, 28, 'fork_mouth'),
    [
      st(28, 0, -2380, 28, 'fork_mouth'),
      st(62, 0, -2465, 30, 'normal'),
      st(74, -2, -2560, 32, 'stepped_cascade'),
      st(78, -8, -2675, 32, 'stepped_cascade'),
      st(78, -14, -2790, 32, 'stepped_cascade'),
      st(72, -20, -2905, 32, 'stepped_cascade'),
      st(54, -24, -3010, 30, 'normal'),
      st(26, -24, -3095, 28, 'fork_mouth'),
    ]
  );
  add(
    st(0, -24, -3280, 28, 'fork_mouth', {
      checkpoint: true,
      checkpointName: '4. Twin Gaps (Nitro/Flying vs Stock)',
    })
  );

  // 4. Twin Gap Fork (Mod):
  // left = Short Steep Uphill Abyss Gap (~905m, level 126m void gap — steep +26m climb scrubs base pods short while nitro 2x punch & flying mid-air thrust clear it fast),
  // right = Smooth Diagonal Full-Speed Runway Mega-Gap (~1000m, stock & cooled sail cleanly into wide merge)
  fork(
    'fork_twin_gaps',
    'nitro',
    'none',
    st(0, -24, -3380, 28, 'fork_mouth'),
    [
      st(-24, -24, -3460, 30, 'fork_mouth'),
      st(-54, -16, -3545, 30, 'normal', { bankingDeg: -8 }),
      st(-46, -4, -3635, 30, 'normal', { bankingDeg: 8 }),
      st(-46, 2, -3720, 28, 'gap_ramp'),
      st(-46, 2, -3860, 28, 'void_gap', { voidGapLengthM: 124 }),
      st(-46, -4, -3965, 34, 'landing_slope'),
      st(-36, -18, -4065, 32, 'normal'),
      st(-20, -26, -4165, 32, 'fork_mouth'),
    ],
    st(0, -30, -4270, 34, 'fork_mouth'),
    [
      st(28, -24, -3455, 30, 'fork_mouth'),
      st(104, -24, -3525, 32, 'normal', { bankingDeg: -8 }),
      st(178, -24, -3615, 32, 'normal', { bankingDeg: -4 }),
      st(196, -24, -3715, 32, 'gap_ramp'),
      st(186, -24, -3800, 32, 'gap_ramp'),
      st(162, -28, -3920, 34, 'void_gap', { voidGapLengthM: 124 }),
      st(128, -33, -4035, 38, 'landing_slope'),
      st(78, -32, -4130, 36, 'normal', { bankingDeg: 10 }),
      st(28, -30, -4205, 34, 'fork_mouth'),
    ]
  );
  add(
    st(0, -30, -4380, 28, 'fork_mouth', {
      checkpoint: true,
      checkpointName: '5. Cavern / Cliffside Shelf (Cooled vs Stock)',
    })
  );

  // 5. Cavern / Cliffside Shelf Fork (Mod + Cliff Risk):
  // left = tight direct pitch-dark geothermal cavern (~875m, cooled blasts flat-out through vent_floor),
  // right = longer sunlit exposed cliffside shelf + kicker rollers (~930m, stock chains boosts along open abyss)
  fork(
    'fork_cavern_shelf',
    'cooled',
    'none',
    st(0, -30, -4480, 28, 'fork_mouth'),
    [
      st(-25, -30, -4560, 28, 'fork_mouth'),
      st(-42, -30, -4650, 24, 'cave'),
      st(-46, -30, -4750, 24, 'stalactite_corridor'),
      st(-46, -30, -4860, 25, 'vent_floor'),
      st(-46, -30, -4970, 25, 'vent_floor'),
      st(-46, -30, -5080, 25, 'vent_floor'),
      st(-42, -30, -5180, 24, 'stalactite_corridor'),
      st(-25, -30, -5265, 28, 'fork_mouth'),
    ],
    st(0, -30, -5345, 28, 'fork_mouth'),
    [
      st(28, -30, -4560, 28, 'fork_mouth'),
      st(82, -30, -4645, 26, 'cliff_shelf', { wallHeight: 44, bankingDeg: 5, shelfOpenSide: 'right' }),
      st(136, -30, -4760, 30, 'kicker_rollers'),
      st(156, -30, -4895, 32, 'kicker_rollers'),
      st(140, -30, -5030, 30, 'kicker_rollers'),
      st(88, -30, -5155, 26, 'cliff_shelf', { wallHeight: 44, bankingDeg: 5, shelfOpenSide: 'right' }),
      st(28, -30, -5265, 28, 'fork_mouth'),
    ]
  );
  add(
    st(0, -30, -5455, 28, 'fork_mouth', {
      checkpoint: true,
      checkpointName: '6. Razor Bridge Cut (Risky vs Safe)',
    })
  );

  // 6. Abyss Shortcut Fork (Risk-Reward, All Mods):
  // left = straight narrow 15m bridge & crumbling center-spine viaduct (~805m, fast ~415 km/h, abyss wreck if off-line),
  // right = wide 34m flat walled canyon arc with shallow water (~925m, safe 100% hull, ~1.2-2.2s slower)
  fork(
    'fork_abyss_shortcut',
    'risky',
    'safe',
    st(0, -30, -5555, 28, 'fork_mouth'),
    [
      st(-26, -30, -5635, 26, 'fork_mouth'),
      st(-42, -30, -5720, 22, 'normal'),
      st(-42, -30, -5810, 15, 'bridge_deck', { wallHeight: 14 }),
      st(-42, -30, -5910, 22, 'crumbling_bridge', { wallHeight: 14 }),
      st(-42, -30, -6010, 22, 'crumbling_bridge', { wallHeight: 14 }),
      st(-42, -30, -6100, 15, 'bridge_deck', { wallHeight: 14 }),
      st(-42, -30, -6190, 22, 'normal'),
      st(-26, -30, -6270, 26, 'fork_mouth'),
    ],
    st(0, -30, -6350, 28, 'fork_mouth'),
    [
      st(28, -30, -5630, 30, 'fork_mouth'),
      st(94, -30, -5720, 34, 'normal', { bankingDeg: -8 }),
      st(162, -30, -5825, 34, 'water_ford', { bankingDeg: -4 }),
      st(194, -30, -5950, 34, 'water_ford', { bankingDeg: 6 }),
      st(168, -30, -6075, 34, 'water_ford', { bankingDeg: 8 }),
      st(98, -30, -6180, 34, 'normal', { bankingDeg: 8 }),
      st(30, -30, -6270, 30, 'fork_mouth'),
    ]
  );
  add(
    st(0, -30, -6460, 28, 'fork_mouth', {
      checkpoint: true,
      checkpointName: '7. Hurdle Gauntlet (Risky vs Safe)',
    })
  );

  // 7. Gauntlet Bypass Fork (Risk-Reward, All Mods):
  // left = direct downhill blast-wall hurdle gauntlet (~825m, jump ramps & tight slits, fast if threaded, wreck/damage on wall hits),
  // right = wide obstacle-free banked canyon sweep (~965m, safe, slower, 100% hull guaranteed)
  fork(
    'fork_gauntlet_bypass',
    'risky',
    'safe',
    st(0, -30, -6560, 28, 'fork_mouth'),
    [
      st(-25, -30, -6640, 30, 'fork_mouth'),
      st(-42, -31, -6725, 36, 'normal'),
      st(-42, -33, -6830, 36, 'barrier_hurdle'),
      st(-42, -35, -6935, 36, 'barrier_hurdle'),
      st(-42, -37, -7040, 36, 'barrier_hurdle'),
      st(-42, -38, -7145, 36, 'barrier_hurdle'),
      st(-42, -39, -7250, 36, 'barrier_hurdle'),
      st(-25, -40, -7335, 30, 'fork_mouth'),
    ],
    st(0, -40, -7415, 28, 'fork_mouth'),
    [
      st(28, -30, -6640, 30, 'fork_mouth'),
      st(92, -31, -6740, 34, 'normal', { bankingDeg: -8 }),
      st(162, -33, -6860, 34, 'water_ford', { bankingDeg: -4 }),
      st(196, -35, -6995, 34, 'water_ford', { bankingDeg: 6 }),
      st(168, -37, -7130, 34, 'water_ford', { bankingDeg: 8 }),
      st(96, -39, -7250, 34, 'normal', { bankingDeg: 8 }),
      st(30, -40, -7340, 30, 'fork_mouth'),
    ]
  );
  add(
    st(0, -40, -7525, 28, 'fork_mouth', {
      checkpoint: true,
      checkpointName: '8. Acid Trench Cut (Risky vs Safe)',
    })
  );

  // 8. Hazard Cut Fork (Risk-Reward, All Mods):
  // left = gully drop-in + narrow acid/lava perimeter ledges + slick off-camber exit (~755m, fast, hull/heat/wall risk),
  // right = wide flat-banked high-road detour with cooling water ford (~920m, safe, slower, 100% hull & cools engines)
  fork(
    'fork_hazard_cut',
    'risky',
    'safe',
    st(0, -40, -7625, 28, 'fork_mouth'),
    [
      st(-25, -40, -7705, 28, 'fork_mouth'),
      st(-42, -40, -7795, 26, 'gully_dropin'),
      st(-46, -40, -7895, 26, 'gully_dropin'),
      st(-46, -40, -8000, 26, 'hazard_pit'),
      st(-46, -40, -8105, 26, 'hazard_pit'),
      st(-42, -40, -8205, 24, 'off_camber', { bankingDeg: -10 }),
      st(-25, -40, -8290, 28, 'fork_mouth'),
    ],
    st(0, -40, -8370, 28, 'fork_mouth'),
    [
      st(28, -40, -7700, 30, 'fork_mouth'),
      st(88, -40, -7790, 34, 'normal', { bankingDeg: -8 }),
      st(146, -40, -7900, 34, 'water_ford', { bankingDeg: -4 }),
      st(172, -40, -8020, 34, 'water_ford', { bankingDeg: 6 }),
      st(146, -40, -8140, 34, 'water_ford', { bankingDeg: 8 }),
      st(88, -40, -8240, 34, 'normal', { bankingDeg: 8 }),
      st(28, -40, -8305, 30, 'fork_mouth'),
    ]
  );

  add(
    st(0, -40, -8480, 28, 'fork_mouth', {
      checkpoint: true,
      checkpointName: '9. Climb / Furnace (Nitro vs Cooled)',
    })
  );

  // 9. Climb / Furnace Fork (Mod vs Mod: Nitro vs Cooled):
  // left = short steep climbing S-switchbacks (~895m, nitro 2x exit punch owns the climbs),
  // right = longer sweeping superheated vent_floor furnace bore (~985m, cooled holds 100% throttle while nitro/others overheat)
  fork(
    'fork_climb_furnace',
    'nitro',
    'cooled',
    st(0, -40, -8580, 28, 'fork_mouth'),
    [
      st(-26, -40, -8655, 28, 'fork_mouth'),
      st(-50, -35, -8740, 28, 'normal', { bankingDeg: 10 }),
      st(-78, -26, -8830, 28, 'normal', { bankingDeg: 12 }),
      st(-48, -18, -8925, 28, 'normal', { bankingDeg: -12 }),
      st(-74, -16, -9025, 28, 'normal', { bankingDeg: 10 }),
      st(-50, -27, -9130, 28, 'normal', { bankingDeg: -8 }),
      st(-34, -36, -9240, 28, 'normal'),
      st(-20, -40, -9345, 30, 'fork_mouth'),
    ],
    st(0, -40, -9440, 32, 'fork_mouth'),
    [
      st(26, -40, -8655, 28, 'fork_mouth'),
      st(92, -40, -8740, 30, 'vent_floor', { bankingDeg: -6 }),
      st(152, -40, -8855, 30, 'vent_floor'),
      st(176, -40, -8995, 30, 'vent_floor'),
      st(154, -40, -9135, 30, 'vent_floor'),
      st(96, -40, -9255, 30, 'vent_floor', { bankingDeg: 6 }),
      st(30, -40, -9360, 30, 'fork_mouth'),
    ]
  );
  add(
    st(0, -40, -9550, 28, 'fork_mouth', {
      checkpoint: true,
      checkpointName: '10. Thermal / Glide (Cooled vs Flying)',
    })
  );

  // 10. Thermal / Glide Fork (Mod vs Mod: Cooled vs Flying):
  // left = direct superheated vent_floor descent (~885m, cooled blasts flat-out while flying overheats),
  // right = aerial glide_valley canyon (~895m, flying fires thrusters mid-air while cooled drops into 3.0x drag floor)
  fork(
    'fork_thermal_glide',
    'cooled',
    'flying',
    st(0, -40, -9650, 28, 'fork_mouth'),
    [
      st(-25, -40, -9730, 28, 'fork_mouth'),
      st(-46, -43, -9825, 28, 'vent_floor'),
      st(-52, -47, -9945, 28, 'vent_floor'),
      st(-52, -51, -10065, 28, 'vent_floor'),
      st(-52, -55, -10185, 28, 'vent_floor'),
      st(-46, -60, -10305, 28, 'vent_floor'),
      st(-26, -64, -10425, 28, 'fork_mouth'),
    ],
    st(0, -64, -10520, 28, 'fork_mouth'),
    [
      st(26, -40, -9730, 28, 'fork_mouth'),
      st(62, -40, -9820, 30, 'normal'),
      st(70, -40, -9910, 34, 'glide_valley'),
      st(70, -42, -10030, 36, 'glide_valley'),
      st(70, -44, -10150, 36, 'glide_valley'),
      st(70, -46, -10270, 34, 'glide_valley'),
      st(52, -58, -10370, 30, 'normal'),
      st(26, -64, -10445, 28, 'fork_mouth'),
    ]
  );
  add(
    st(0, -64, -10630, 28, 'fork_mouth', {
      checkpoint: true,
      checkpointName: '11. Glide / Switchback (Flying vs Nitro)',
    })
  );

  // 11. Glide / Switchback Fork (Mod vs Mod: Flying vs Nitro):
  // left = sweeping aerial glide_valley canyon (~1035m, flying thrusts cleanly mid-air over 3.0x drag floor),
  // right = compact tight climbing hairpin sprint (~885m, nitro 2x punch shreds every apex while flying lacks air time)
  fork(
    'fork_glide_switchback',
    'flying',
    'nitro',
    st(0, -64, -10730, 28, 'fork_mouth'),
    [
      st(-28, -64, -10805, 28, 'fork_mouth'),
      st(-94, -64, -10885, 32, 'normal', { bankingDeg: 6 }),
      st(-158, -64, -10985, 34, 'glide_valley'),
      st(-182, -66, -11110, 36, 'glide_valley'),
      st(-182, -68, -11240, 36, 'glide_valley'),
      st(-158, -70, -11365, 34, 'glide_valley'),
      st(-96, -82, -11475, 32, 'normal', { bankingDeg: -8 }),
      st(-32, -88, -11560, 30, 'fork_mouth'),
    ],
    st(0, -88, -11630, 32, 'fork_mouth'),
    [
      st(26, -64, -10815, 28, 'fork_mouth'),
      st(46, -59, -10910, 28, 'normal', { bankingDeg: -10 }),
      st(70, -52, -11010, 28, 'normal', { bankingDeg: -12 }),
      st(42, -52, -11115, 28, 'normal', { bankingDeg: 12 }),
      st(64, -62, -11225, 28, 'normal', { bankingDeg: -10 }),
      st(44, -74, -11340, 28, 'normal', { bankingDeg: 8 }),
      st(30, -83, -11450, 28, 'normal'),
      st(18, -88, -11545, 30, 'fork_mouth'),
    ]
  );

  add(
    st(0, -88, -11740, 28, 'fork_mouth', {
      checkpoint: true,
      checkpointName: 'Finish Basin',
    }),
    st(0, -88, -11840, 30, 'finish_basin'),
    st(0, -88, -11940, 32, 'finish_basin')
  );

  return { stations, forks };
}

const SPLIT_ROUTES_TRACK = buildSplitRoutesTrack();

export const DEV_SPLIT_ROUTES: MapDefinition = {
  id: 'dev_split_routes',
  name: 'Split Routes Devmap',
  subtitle: 'Devmap • 11 Split Routes',
  description:
    'Developer test track with all 11 split-route forks in a single biome: 5 mod-vs-stock forks, 3 risk-reward forks (Risky red vs Safe lime), and 3 direct mod-vs-mod forks (Nitro vs Cooled, Cooled vs Flying, Flying vs Nitro). Pylons, guide strips & dual-colored splitter chevrons tint in each route’s color.',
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
    subtitle: 'All 11 split-route forks: 5 mod-vs-stock, 3 mod-vs-mod & 3 risky-vs-safe',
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
