import type { MapBiome, MapDefinition, TrackFeature, TrackStationDef } from '../../types';

/** Human-readable display name for every TrackFeature. */
export const TERRAIN_LABELS: Record<TrackFeature, string> = {
  normal: 'Normal Canyon',
  cave: 'Enclosed Cavern',
  jump_lip: 'Chasm Plunge',
  chasm_floor: 'Chasm Plunge',
  landing_slope: 'Chasm Plunge',
  finish_basin: 'Finish Basin',
  sand_dunes: 'Rolling Sand Dunes',
  ridge_split: 'Ridge Split Divider',
  bridge_deck: 'Bridge Deck',
  rough_scree: 'Rough Scree',
  cliff_drop: 'Sheer Cliff Drop',
  split_terrace: 'Two-Tier Split Terrace',
  pillar_slalom: 'Obstacle Slalom Arena',
  half_rock_left: 'Half-Track Rock Left',
  half_rock_right: 'Half-Track Rock Right',
  half_pipe: 'Half-Pipe U-Trough',
  wallride_bowl: 'Wallride Bowl',
  stepped_cascade: 'Stepped Cascade',
  void_gap: 'True Void Gap',
  tabletop_jump: 'Tabletop Plateau Jump',
  stalactite_corridor: 'Stalactite Corridor',
  crosswind_zone: 'Crosswind Gust Zone',
  crumbling_bridge: 'Crumbling Bridge Deck',
  hazard_pit: 'Hazard Floor Basin',
  debris_field: 'Wreckage Debris Field',
  debris_field_slalom: 'Wreckage Debris Field V2',
  silt_trench: 'Deep Silt Trench',
  off_camber: 'Off-Camber Curve',
  whoops_section: 'Whoops Section',
  water_ford: 'Shallow Water Ford',
  asymmetric_fork: 'Asymmetric Fork',
  spiral_helix: 'Helical Spiral Ramp',
  banked_corkscrew: 'Banked Corkscrew',
  double_apex: 'Double-Apex Sweeper',
  funnel_squeeze: 'Funnel Bottleneck',
  rock_arch_sequence: 'Natural Rock Arches',
  cliff_shelf: 'Cliffside Shelf',
  ice_sheet: 'Black Ice Sheet',
  kicker_ramp: 'Ski-Jump Kicker',
  compression_dip: 'Compression Dip',
  humpback_crest: 'Humpback Crest',
  crater_crossing: 'Crater Crossing',
  pinch_chicane: 'Canyon Pinch Chicane',
  delta_fan: 'Delta Fan',
  bowl_arena: 'Bowl Arena',
  dune_sea: 'Dune Sea',
  island_split: 'Island Split',
  funnel_narrows: 'Funnel Narrows',
  fork_mouth: 'Fork Mouth',
  kicker_rollers: 'Kicker Rollers',
  vent_floor: 'Geothermal Vent Floor',
  glide_valley: 'Glide Valley',
  gap_ramp: 'Gap Ramp',
  rim_road: 'Rim Road',
  gully_dropin: 'Gully Drop-In',
  ice_bridge: 'Ice Bridge',
  rock_bridge_pair: 'Rock Bridge Pair',
  barrier_hurdle: 'Barrier Hurdle',
  split_grip_curve: 'Split-Grip Sweeper',
  thermal_stream: 'Scorched Thermal Stream',
  overhang_gate: 'Low-Overhang Gate',
  magma_wall_bend: 'Magma Wall Bend',
  chicane_apron: 'Chicane Apron',
  precision_gate: 'Precision Narrows',
  cave_mouth_jump: 'Cave-Mouth Jump',
  ion_conduit: 'Ion Conduit Rail',
  obsidian_trench: 'Midnight Obsidian Trench',
  lunar_craters: 'Lunar Crater Ridges',
};

export function getTerrainLabel(feature: TrackFeature): string {
  return TERRAIN_LABELS[feature] ?? feature;
}

export interface BiomeDevMeta {
  id: MapBiome;
  label: string;
  subtitle: string;
  color: string;
}

export const BIOME_DEV_META: BiomeDevMeta[] = [
  {
    id: 'desert',
    label: 'Desert',
    subtitle: 'Sandstone canyons, dunes, oasis fords & wide-open basins',
    color: '#f59e0b',
  },
  {
    id: 'volcanic',
    label: 'Volcanic',
    subtitle: 'Molten lava basins, magma walls, thermal streams & vents',
    color: '#ef4444',
  },
  {
    id: 'glacier',
    label: 'Glacier',
    subtitle: 'Black ice sheets, ice bridges, split-grip ice & meltwater',
    color: '#38bdf8',
  },
  {
    id: 'skyway',
    label: 'Skyway',
    subtitle: 'Suspended viaducts, corkscrews, crosswinds & void leaps',
    color: '#a78bfa',
  },
  {
    id: 'desert_geode',
    label: 'Desert Geode',
    subtitle: 'Crystalline caverns, sand dunes, arches & oasis fords',
    color: '#c084fc',
  },
  {
    id: 'badlands',
    label: 'Badlands',
    subtitle: 'Caustic acid basins, silt trenches, whoops & wreckage',
    color: '#84cc16',
  },
  {
    id: 'starlight',
    label: 'Starlight',
    subtitle: 'Ion conduits, obsidian trenches, ring gates & lunar craters',
    color: '#818cf8',
  },
];

/** Universal terrain options available across all biomes. */
const UNIVERSAL_TERRAINS: TrackFeature[] = [
  'jump_lip',
  'cliff_drop',
  'split_terrace',
  'pillar_slalom',
  'half_rock_left',
  'half_rock_right',
  'ridge_split',
  'cave',
  'rough_scree',
  'bridge_deck',
  'half_pipe',
  'wallride_bowl',
  'stepped_cascade',
  'void_gap',
  'tabletop_jump',
  'stalactite_corridor',
  'crosswind_zone',
  'crumbling_bridge',
  'debris_field',
  'debris_field_slalom',
  'silt_trench',
  'off_camber',
  'whoops_section',
  'asymmetric_fork',
  'spiral_helix',
  'banked_corkscrew',
  'double_apex',
  'funnel_squeeze',
  'rock_arch_sequence',
  'cliff_shelf',
  'kicker_ramp',
  'compression_dip',
  'humpback_crest',
  'crater_crossing',
  'pinch_chicane',
  'barrier_hurdle',
  'overhang_gate',
  'cave_mouth_jump',
  'precision_gate',
  'delta_fan',
  'bowl_arena',
  'island_split',
  'funnel_narrows',
  'gully_dropin',
  'chicane_apron',
  'rim_road',
  'rock_bridge_pair',
  'kicker_rollers',
  'glide_valley',
  'gap_ramp',
];

/** Biome-specific terrain options added on top of universal terrains. */
const BIOME_EXTRA_TERRAINS: Record<MapBiome, TrackFeature[]> = {
  desert: ['sand_dunes', 'dune_sea', 'water_ford'],
  desert_geode: ['sand_dunes', 'dune_sea', 'water_ford'],
  volcanic: ['hazard_pit', 'magma_wall_bend', 'thermal_stream', 'vent_floor'],
  glacier: ['ice_sheet', 'ice_bridge', 'split_grip_curve', 'water_ford'],
  badlands: ['hazard_pit', 'sand_dunes', 'water_ford'],
  skyway: [],
  starlight: ['ion_conduit', 'obsidian_trench', 'lunar_craters', 'hazard_pit'],
};

export function getBiomeTerrainFeatures(biome: MapBiome): TrackFeature[] {
  return [...BIOME_EXTRA_TERRAINS[biome], ...UNIVERSAL_TERRAINS];
}

interface Cursor {
  x: number;
  y: number;
  z: number;
}

function appendTerrainSection(
  stations: TrackStationDef[],
  cursor: Cursor,
  feature: TrackFeature
): void {
  const push = (
    dx: number,
    dy: number,
    dz: number,
    canyonWidth: number,
    wallHeight: number,
    bankingDeg: number,
    feat: TrackFeature = feature,
    extra: Partial<TrackStationDef> = {}
  ): void => {
    cursor.x += dx;
    cursor.y += dy;
    cursor.z += dz;
    stations.push({
      pos: [cursor.x, cursor.y, cursor.z],
      canyonWidth,
      wallHeight,
      bankingDeg,
      feature: feat,
      ...extra,
    });
  };

  switch (feature) {
    case 'jump_lip':
      push(0, 0, -90, 28, 28, 0, 'jump_lip');
      push(0, -24, -100, 32, 32, 0, 'chasm_floor');
      push(0, -2, -100, 30, 28, 0, 'landing_slope');
      break;

    case 'cliff_drop':
      push(0, 0, -90, 28, 34, 0, 'cliff_drop');
      push(0, -40, -110, 32, 30, 0, 'normal');
      break;

    case 'void_gap':
      push(0, 0, -90, 26, 28, 0, 'void_gap', { voidGapLengthM: 55 });
      push(0, -4, -90, 28, 28, 0, 'void_gap', { voidGapLengthM: 55 });
      break;

    case 'stepped_cascade':
      push(0, -6, -90, 30, 28, 0);
      push(0, -8, -90, 30, 28, 0);
      push(0, -10, -90, 30, 28, 0);
      break;

    case 'kicker_ramp':
      push(0, 0, -90, 30, 32, 0);
      push(0, -24, -90, 32, 34, 0);
      push(0, -24, -90, 32, 34, 0);
      break;

    case 'cliff_shelf':
      push(-15, -2, -90, 24, 42, 4, 'cliff_shelf', { shelfOpenSide: 'right' });
      push(-40, -2, -85, 22, 44, 6, 'cliff_shelf', { shelfOpenSide: 'right' });
      push(-45, -2, -80, 22, 44, 6, 'cliff_shelf', { shelfOpenSide: 'right' });
      push(-20, -2, -90, 24, 40, 2, 'cliff_shelf', { shelfOpenSide: 'right' });
      break;

    case 'rim_road':
      push(20, 0, -90, 24, 42, 7);
      push(45, 0, -80, 24, 42, 7);
      push(45, 0, -80, 24, 42, 7);
      push(20, 0, -90, 24, 42, 7);
      break;

    case 'ice_sheet':
      push(-25, 0, -95, 42, 22, 4);
      push(-45, 0, -90, 44, 22, 6);
      push(-25, 0, -95, 42, 22, 4);
      push(0, 0, -95, 40, 22, 0);
      break;

    case 'split_grip_curve':
      // Straight run-up to reach ~390 km/h, then a sharp flat 90° left corner (R=140m):
      // staying on the icy inside half (0.10x grip) washes out into the outer right wall;
      // riding the grippier outer basalt half (1.90x grip) carves the left corner cleanly.
      push(0, 0, -90, 36, 24, 0, 'normal');
      push(0, 0, -90, 38, 24, 0, 'normal');
      push(-11, 0, -54, 38, 24, 0, 'split_grip_curve');
      push(-30, 0, -45, 38, 24, 0, 'split_grip_curve');
      push(-45, 0, -30, 38, 24, 0, 'split_grip_curve');
      push(-54, 0, -11, 38, 24, 0, 'split_grip_curve');
      push(-60, 0, 0, 38, 24, 0, 'split_grip_curve');
      // Smooth banked return back to -Z before the next checkpoint
      push(-54, 0, -11, 34, 24, -6, 'normal');
      push(-45, 0, -30, 32, 24, -8, 'normal');
      push(-30, 0, -45, 32, 24, -6, 'normal');
      push(-11, 0, -54, 30, 26, 0, 'normal');
      break;

    case 'crosswind_zone':
      // 3x length exposed crosswind ridge blowing right, then a checkpoint + left-blowing crosswind ridge
      for (let k = 0; k < 9; k++) {
        push(0, 0, -95, 28, 14, 0, 'crosswind_zone', { windDir: 1 });
      }
      push(0, 0, -100, 30, 24, 0, 'normal', {
        checkpoint: true,
        checkpointName: 'Crosswind Gust Zone (Left)',
      });
      for (let k = 0; k < 9; k++) {
        push(0, 0, -95, 28, 14, 0, 'crosswind_zone', { windDir: -1 });
      }
      break;

    case 'magma_wall_bend':
      push(-20, 0, -90, 28, 28, 4);
      push(-40, 0, -85, 28, 28, 6);
      push(-20, 0, -90, 28, 28, 4);
      break;

    case 'double_apex':
    case 'wallride_bowl':
    case 'off_camber':
      push(30, 0, -95, 34, 28, -10);
      push(45, 0, -95, 34, 28, -12);
      push(20, 0, -100, 34, 28, -8);
      break;

    case 'spiral_helix':
    case 'banked_corkscrew': {
      // Smooth 360-degree descending right-hand spiral returning to the same X/Z lane, -48m below entry.
      const bank = feature === 'banked_corkscrew' ? -28 : -16;
      const r = 85;
      const cx = cursor.x + r;
      const cz = cursor.z;
      const steps = 6;
      for (let s = 1; s <= steps; s++) {
        const theta = (s / steps) * Math.PI * 2;
        const nextX = cx - Math.cos(theta) * r;
        const nextZ = cz - Math.sin(theta) * r - s * 5;
        cursor.y -= 8;
        cursor.x = nextX;
        cursor.z = nextZ;
        stations.push({
          pos: [cursor.x, cursor.y, cursor.z],
          canyonWidth: 26,
          wallHeight: 18,
          bankingDeg: bank,
          feature,
        });
      }
      break;
    }

    case 'delta_fan':
      push(0, 0, -100, 80, 18, 0, 'delta_fan', { entryOffsetFrac: -0.55, exitOffsetFrac: 0.55 });
      push(0, -1, -110, 150, 16, 0, 'delta_fan', { entryOffsetFrac: -0.55, exitOffsetFrac: 0.55 });
      push(0, -1, -120, 170, 16, 0, 'delta_fan', { entryOffsetFrac: -0.55, exitOffsetFrac: 0.55 });
      push(0, -1, -120, 170, 16, 0, 'delta_fan', { entryOffsetFrac: -0.55, exitOffsetFrac: 0.55 });
      push(0, -1, -110, 110, 18, 0, 'delta_fan', { entryOffsetFrac: -0.55, exitOffsetFrac: 0.55 });
      break;

    case 'dune_sea':
      push(0, 0, -100, 130, 16, 0, 'dune_sea', { entryOffsetFrac: -0.55, exitOffsetFrac: -0.25 });
      push(0, 0, -130, 160, 14, 0, 'dune_sea', { entryOffsetFrac: -0.55, exitOffsetFrac: -0.25 });
      push(0, 0, -130, 160, 14, 0, 'dune_sea', { entryOffsetFrac: -0.55, exitOffsetFrac: -0.25 });
      push(0, 0, -110, 120, 16, 0, 'dune_sea', { entryOffsetFrac: -0.55, exitOffsetFrac: -0.25 });
      break;

    case 'island_split':
      push(0, 0, -110, 100, 18, 0, 'island_split', { entryOffsetFrac: 0.5, exitOffsetFrac: -0.5 });
      push(0, 0, -120, 160, 16, 0, 'island_split', { entryOffsetFrac: 0.5, exitOffsetFrac: -0.5 });
      push(0, 0, -120, 160, 16, 0, 'island_split', { entryOffsetFrac: 0.5, exitOffsetFrac: -0.5 });
      push(0, 0, -110, 100, 18, 0, 'island_split', { entryOffsetFrac: 0.5, exitOffsetFrac: -0.5 });
      break;

    case 'funnel_narrows':
      push(0, 0, -100, 165, 18, 0, 'funnel_narrows', { entryOffsetFrac: -0.5, exitOffsetFrac: 0.55 });
      push(0, 0, -130, 165, 18, 0, 'funnel_narrows', { entryOffsetFrac: -0.5, exitOffsetFrac: 0.55 });
      push(0, 0, -130, 165, 20, 0, 'funnel_narrows', { entryOffsetFrac: -0.5, exitOffsetFrac: 0.55 });
      push(0, 0, -110, 165, 22, 0, 'funnel_narrows', { entryOffsetFrac: -0.5, exitOffsetFrac: 0.55 });
      push(0, 0, -90, 24, 26, 0, 'normal');
      break;

    case 'bowl_arena':
      push(0, 0, -125, 64, 22, 0, 'bowl_arena', { entryOffsetFrac: 0.5, exitOffsetFrac: -0.5 });
      push(0, 0, -125, 64, 22, 0, 'bowl_arena', { entryOffsetFrac: 0.5, exitOffsetFrac: -0.5 });
      push(0, 0, -125, 64, 22, 0, 'bowl_arena', { entryOffsetFrac: 0.5, exitOffsetFrac: -0.5 });
      push(0, 0, -125, 64, 22, 0, 'bowl_arena', { entryOffsetFrac: 0.5, exitOffsetFrac: -0.5 });
      break;

    case 'pillar_slalom':
      push(0, 0, -100, 180, 22, 0, 'pillar_slalom', { entryOffsetFrac: -0.45, exitOffsetFrac: 0.45 });
      push(0, 0, -120, 200, 22, 0, 'pillar_slalom', { entryOffsetFrac: -0.45, exitOffsetFrac: 0.45 });
      push(0, 0, -100, 160, 22, 0, 'pillar_slalom', { entryOffsetFrac: -0.45, exitOffsetFrac: 0.45 });
      break;

    case 'lunar_craters':
      push(0, 0, -115, 62, 28, 0);
      push(0, 0, -115, 62, 28, 0);
      push(0, 0, -115, 62, 28, 0);
      push(0, 0, -115, 62, 28, 0);
      break;

    case 'crater_crossing':
      push(0, 0, -95, 72, 22, 0);
      push(0, 0, -95, 72, 22, 0);
      break;

    case 'chicane_apron':
      push(0, 0, -100, 32, 20, 0);
      push(0, 0, -100, 32, 20, 0);
      push(0, 0, -100, 32, 20, 0);
      push(0, 0, -100, 32, 20, 0);
      break;

    case 'precision_gate':
      // Wide empty opening (140m) closing sharply into a very slim (pod width + 2m = 6.2m) normal track section
      push(0, 0, -100, 140, 26, 0, 'precision_gate', { entryOffsetFrac: -0.45, exitOffsetFrac: 0.5 });
      push(0, 0, -110, 140, 26, 0, 'precision_gate', { entryOffsetFrac: -0.45, exitOffsetFrac: 0.5 });
      push(0, 0, -110, 140, 26, 0, 'precision_gate', { entryOffsetFrac: -0.45, exitOffsetFrac: 0.5 });
      push(0, 0, -90, 140, 26, 0, 'precision_gate', { entryOffsetFrac: -0.45, exitOffsetFrac: 0.5 });
      break;

    case 'split_terrace':
      push(0, 0, -100, 56, 28, 0);
      push(0, 0, -100, 56, 28, 0);
      push(0, 0, -100, 56, 28, 0);
      break;

    case 'asymmetric_fork':
      push(0, 0, -100, 44, 28, 0);
      push(0, 0, -100, 44, 28, 0);
      push(0, 0, -100, 44, 28, 0);
      break;

    case 'ice_bridge':
      push(0, 0, -95, 13, 14, 0);
      push(0, 0, -95, 13, 14, 0);
      push(0, 0, -95, 13, 14, 0);
      break;

    case 'rock_bridge_pair':
      // 1200m span -> 6 randomized split bridge segments requiring 4-5 side changes
      for (let k = 0; k < 12; k++) {
        push(0, 0, -100, 28, 22, 0);
      }
      break;

    case 'cave_mouth_jump':
      // Needs a >=100m normal approach before the 4-station jump span
      push(0, 0, -110, 28, 28, 0, 'normal');
      push(0, 0, -100, 28, 28, 0);
      push(0, 0, -100, 28, 28, 0);
      push(0, 0, -100, 28, 28, 0);
      push(0, 0, -100, 28, 28, 0);
      break;

    case 'obsidian_trench':
      push(20, 0, -95, 27, 38, -7);
      push(-20, 0, -95, 26, 40, 8);
      push(-20, 0, -95, 26, 40, 8);
      push(20, 0, -95, 27, 38, -5);
      break;

    case 'ion_conduit':
      // Twice as long (~800m) sweeping electromagnetic conduit rail
      push(20, 0, -100, 34, 28, 4);
      push(30, 0, -100, 34, 28, 5);
      push(20, 0, -100, 34, 28, 4);
      push(0, 0, -100, 34, 28, 0);
      push(-20, 0, -100, 34, 28, -4);
      push(-30, 0, -100, 34, 28, -5);
      push(-20, 0, -100, 34, 28, -4);
      push(0, 0, -100, 34, 28, 0);
      break;

    case 'barrier_hurdle':
      // Longer (~800m) varied barrier hurdle gauntlet (single, twin-wing center slit, island, staggered)
      for (let k = 0; k < 8; k++) {
        push(0, 0, -100, 36, 26, 0);
      }
      break;

    case 'debris_field_slalom':
      // 500m wreckage slalom forcing 5 path changes across 6 staggered wreckage gates
      for (let k = 0; k < 5; k++) {
        push(0, 0, -100, 34, 26, 0);
      }
      break;

    case 'thermal_stream':
    case 'kicker_rollers':
    case 'glide_valley':
    case 'vent_floor':
      push(0, 0, -100, 34, 26, 0);
      push(0, 0, -100, 34, 26, 0);
      push(0, 0, -100, 34, 26, 0);
      push(0, 0, -100, 34, 26, 0);
      break;

    case 'pinch_chicane':
      push(0, 0, -100, 32, 28, 0);
      push(0, 0, -100, 32, 28, 0);
      push(0, 0, -100, 32, 28, 0);
      break;

    case 'overhang_gate':
    case 'gully_dropin':
    case 'tabletop_jump':
    case 'compression_dip':
    case 'humpback_crest':
      push(0, 0, -90, 30, 28, 0);
      push(0, 0, -90, 30, 28, 0);
      break;

    case 'gap_ramp':
      push(0, 0, -100, 30, 26, 0);
      push(0, 0, -100, 30, 26, 0, 'void_gap', { voidGapLengthM: 70 });
      break;

    case 'funnel_squeeze':
      push(0, 0, -90, 56, 26, 0);
      push(0, 0, -90, 38, 26, 0);
      push(0, 0, -90, 22, 26, 0);
      break;

    case 'hazard_pit':
    case 'silt_trench':
    case 'water_ford':
      push(0, 0, -100, 36, 26, 0);
      push(0, 0, -100, 36, 26, 0);
      push(0, 0, -100, 36, 26, 0);
      break;

    default:
      push(0, 0, -95, 30, 28, 0);
      push(0, 0, -95, 30, 28, 0);
      push(0, 0, -95, 30, 28, 0);
      break;
  }
}

export function buildBiomeDevMap(meta: BiomeDevMeta): MapDefinition {
  const terrains = getBiomeTerrainFeatures(meta.id);
  const stations: TrackStationDef[] = [];
  const cursor: Cursor = { x: 0, y: 0, z: 20 };

  // Start straight + initial checkpoint named after the first terrain
  stations.push({
    pos: [cursor.x, cursor.y, cursor.z],
    canyonWidth: 30,
    wallHeight: 28,
    bankingDeg: 0,
    feature: 'normal',
  });

  cursor.z -= 100;
  stations.push({
    pos: [cursor.x, cursor.y, cursor.z],
    canyonWidth: 30,
    wallHeight: 28,
    bankingDeg: 0,
    feature: 'normal',
    checkpoint: true,
    checkpointName: getTerrainLabel(terrains[0]),
  });

  for (let i = 0; i < terrains.length; i++) {
    const feat = terrains[i];
    appendTerrainSection(stations, cursor, feat);

    const nextFeat = i + 1 < terrains.length ? terrains[i + 1] : 'finish_basin';
    cursor.z -= 100;
    stations.push({
      pos: [cursor.x, cursor.y, cursor.z],
      canyonWidth: 30,
      wallHeight: 28,
      bankingDeg: 0,
      feature: 'normal',
      checkpoint: true,
      checkpointName: getTerrainLabel(nextFeat),
    });
  }

  // Finish basin
  cursor.z -= 100;
  stations.push({
    pos: [cursor.x, cursor.y, cursor.z],
    canyonWidth: 30,
    wallHeight: 28,
    bankingDeg: 0,
    feature: 'finish_basin',
  });
  cursor.z -= 100;
  stations.push({
    pos: [cursor.x, cursor.y, cursor.z],
    canyonWidth: 32,
    wallHeight: 28,
    bankingDeg: 0,
    feature: 'finish_basin',
  });

  return {
    id: `dev_biome_${meta.id}`,
    name: `${meta.label} Devmap`,
    subtitle: `Devmap • ${terrains.length} Terrains`,
    description: `${meta.subtitle}. Contains all ${terrains.length} terrain options available in the ${meta.label} biome with checkpoints between every terrain.`,
    playable: false,
    difficulty: 'hard',
    biome: meta.id,
    stations,
  };
}

export const BIOME_DEV_MAPS: MapDefinition[] = BIOME_DEV_META.map(buildBiomeDevMap);

/** Finds the first biome devmap that contains the given terrain feature id or label. */
export function findDevMapForFeature(featParam: string | null | undefined): MapDefinition | null {
  if (!featParam) return null;
  const norm = featParam.trim().toLowerCase();
  if (!norm) return null;
  for (const meta of BIOME_DEV_META) {
    const features = getBiomeTerrainFeatures(meta.id);
    const match = features.some(
      (f) =>
        f.toLowerCase() === norm ||
        getTerrainLabel(f).toLowerCase() === norm ||
        getTerrainLabel(f).toLowerCase().replace(/[\s-]+/g, '_') === norm
    );
    if (match) {
      return BIOME_DEV_MAPS.find((m) => m.biome === meta.id) ?? null;
    }
  }
  return null;
}
