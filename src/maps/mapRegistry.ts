import type { MapDefinition, MapDifficulty } from '../types';
import { MAP1_DUSTVEIL } from './map1_dustveil';
import { MAP2_CRIMSON_RIFT } from './map2_crimson_rift';
import { MAP3_FROSTSPIRE } from './map3_frostspire';
import { MAP4_ZENITH_SKYWAY } from './map4_zenith_skyway';
import { MAP5_DUNE_LABYRINTH } from './map5_dune_labyrinth';
import { MAP6_SUNSTONE_ARCHES } from './map6_sunstone_arches';
import { MAP7_EMERALD_OASIS_LOOP } from './map7_emerald_oasis_loop';
import { MAP8_GLACIER_HALFPIPE } from './map8_glacier_halfpipe';
import { MAP9_CLOUDSPAN_CAUSEWAY } from './map9_cloudspan_causeway';
import { MAP10_AMBER_MESA } from './map10_amber_mesa';
import { MAP11_CINDER_BOWL_LOOP } from './map11_cinder_bowl_loop';
import { MAP12_COPPERHEAD_WHOOPS } from './map12_copperhead_whoops';
import { MAP13_OVERPASS_CANYON } from './map13_overpass_canyon';
import { MAP14_ZEPHYR_RIDGE } from './map14_zephyr_ridge';
import { MAP15_SHALE_CASCADE } from './map15_shale_cascade';
import { MAP16_ACID_CALDERA } from './map16_acid_caldera';
import { MAP17_REACTOR_GATES_LOOP } from './map17_reactor_gates_loop';
import { MAP18_WIDOWMAKER_HELIX } from './map18_widowmaker_helix';
import { MAP19_GREAT_RIFT_ODYSSEY } from './map19_great_rift_odyssey';
import { MAP20_SKYFALL_RUINS } from './map20_skyfall_ruins';
import { MAP21_GRAVEYARD_GAUNTLET } from './map21_graveyard_gauntlet';
import { MAP22_OBSIDIAN_VORTEX } from './map22_obsidian_vortex';
import { MAP23_CRYO_ABYSS_RUN } from './map23_cryo_abyss_run';
import { MAP24_COLOSSUS_GRAND_PRIX } from './map24_colossus_grand_prix';
import { MAP25_TRANS_PLANETARY_MARATHON } from './map25_trans_planetary_marathon';
import { MAP26_ASTRAL_BASIN_LOOP } from './map26_astral_basin_loop';
import { MAP27_MIRAGE_DELTA } from './map27_mirage_delta';
import { MAP28_ALPINE_SKI_JUMP } from './map28_alpine_ski_jump';
import { MAP29_SUNBURST_MESA } from './map29_sunburst_mesa';
import { MAP30_FROSTED_TARN_LOOP } from './map30_frosted_tarn_loop';
import { MAP31_CRATER_HOP_BASIN } from './map31_crater_hop_basin';
import { MAP32_EMBER_CREEK_RUN } from './map32_ember_creek_run';
import { MAP33_CLOUDCREST_GLIDE_SPLIT } from './map33_cloudcrest_glide_split';
import { MAP34_TWIN_CANYON_CROSSROADS } from './map34_twin_canyon_crossroads';
import { MAP35_REDROCK_APEX_GP } from './map35_redrock_apex_gp';
import { MAP36_SCRAPYARD_SPLIT_LOOP } from './map36_scrapyard_split_loop';
import { MAP37_OBSIDIAN_CONDUIT } from './map37_obsidian_conduit';
import { MAP38_SANDSTONE_FUNNEL } from './map38_sandstone_funnel';
import { MAP39_AMETHYST_DUNE_SPLIT } from './map39_amethyst_dune_split';
import { MAP40_CINDER_RIDGE_MATCHUP } from './map40_cinder_ridge_matchup';
import { MAP41_CRYSTAL_LEDGE_SWITCHBACK } from './map41_crystal_ledge_switchback';
import { MAP42_WRECKAGE_CANYON_SLALOM } from './map42_wreckage_canyon_slalom';
import { MAP43_CALDERA_THERMAL_LOOP } from './map43_caldera_thermal_loop';
import { MAP44_STARLIGHT_CONDUIT_LOOP } from './map44_starlight_conduit_loop';
import { MAP45_BLACK_ICE_DESCENT } from './map45_black_ice_descent';
import { MAP46_TEMPEST_RIDGE } from './map46_tempest_ridge';
import { MAP47_ECLIPSE_PRECISION_RIFT } from './map47_eclipse_precision_rift';
import { MAP48_NEBULA_CORKSCREW } from './map48_nebula_corkscrew';
import { MAP49_GEOTHERMAL_RIFT_SPLIT } from './map49_geothermal_rift_split';
import { MAP50_CLOUDLEAP_CHASM } from './map50_cloudleap_chasm';
import { MAP51_ACID_TRENCH_RISK_RUN } from './map51_acid_trench_risk_run';
import { MAP52_FROSTBITE_RAZOR_LOOP } from './map52_frostbite_razor_loop';
import { MAP53_HELIX_DROP_SANCTUARY } from './map53_helix_drop_sanctuary';
import { MAP54_CRYSTAL_ABYSS_LOOP } from './map54_crystal_abyss_loop';
import { MAP55_ABYSSAL_NEEDLE } from './map55_abyssal_needle';
import { MAP56_SUNSCORCH_NEEDLE } from './map56_sunscorch_needle';
import { MAP57_OBSIDIAN_RAZOR_NARROWS } from './map57_obsidian_razor_narrows';
import { MAP58_MAGMA_TRENCH_RECKONING } from './map58_magma_trench_reckoning';
import { MAP59_CREVASSE_TWIN_SPAN } from './map59_crevasse_twin_span';
import { MAP60_SUPERNOVA_CRUCIBLE } from './map60_supernova_crucible';

export const DIFFICULTY_TIERS: {
  id: MapDifficulty;
  label: string;
  subtitle: string;
  color: string;
}[] = [
  {
    id: 'easy',
    label: 'Easy',
    subtitle: 'Canyon Initiate • Forgiving widths & foundational terrain',
    color: '#34d399',
  },
  {
    id: 'medium',
    label: 'Medium',
    subtitle: 'Skilled Runner • Multi-tier routes, wallrides & elemental hazards',
    color: '#38bdf8',
  },
  {
    id: 'hard',
    label: 'Hard',
    subtitle: 'Rift Veteran • High-risk ledges, barrier chicanes & continental marathons',
    color: '#f59e0b',
  },
  {
    id: 'expert',
    label: 'Expert',
    subtitle: 'Apex Legend • True void leaps, crumbling spans & championship gauntlets',
    color: '#f87171',
  },
];

export const MAP_REGISTRY: MapDefinition[] = [
  // Easy (15 maps)
  MAP1_DUSTVEIL,
  MAP6_SUNSTONE_ARCHES,
  MAP7_EMERALD_OASIS_LOOP,
  MAP8_GLACIER_HALFPIPE,
  MAP9_CLOUDSPAN_CAUSEWAY,
  MAP10_AMBER_MESA,
  MAP26_ASTRAL_BASIN_LOOP,
  MAP27_MIRAGE_DELTA,
  MAP28_ALPINE_SKI_JUMP,
  MAP29_SUNBURST_MESA,
  MAP30_FROSTED_TARN_LOOP,
  MAP31_CRATER_HOP_BASIN,
  MAP32_EMBER_CREEK_RUN,
  MAP33_CLOUDCREST_GLIDE_SPLIT,
  MAP34_TWIN_CANYON_CROSSROADS,

  // Medium (15 maps)
  MAP3_FROSTSPIRE,
  MAP4_ZENITH_SKYWAY,
  MAP11_CINDER_BOWL_LOOP,
  MAP12_COPPERHEAD_WHOOPS,
  MAP13_OVERPASS_CANYON,
  MAP14_ZEPHYR_RIDGE,
  MAP15_SHALE_CASCADE,
  MAP35_REDROCK_APEX_GP,
  MAP36_SCRAPYARD_SPLIT_LOOP,
  MAP37_OBSIDIAN_CONDUIT,
  MAP38_SANDSTONE_FUNNEL,
  MAP39_AMETHYST_DUNE_SPLIT,
  MAP40_CINDER_RIDGE_MATCHUP,
  MAP41_CRYSTAL_LEDGE_SWITCHBACK,
  MAP42_WRECKAGE_CANYON_SLALOM,

  // Hard (15 maps)
  MAP2_CRIMSON_RIFT,
  MAP5_DUNE_LABYRINTH,
  MAP16_ACID_CALDERA,
  MAP17_REACTOR_GATES_LOOP,
  MAP18_WIDOWMAKER_HELIX,
  MAP19_GREAT_RIFT_ODYSSEY,
  MAP43_CALDERA_THERMAL_LOOP,
  MAP44_STARLIGHT_CONDUIT_LOOP,
  MAP45_BLACK_ICE_DESCENT,
  MAP46_TEMPEST_RIDGE,
  MAP47_ECLIPSE_PRECISION_RIFT,
  MAP48_NEBULA_CORKSCREW,
  MAP49_GEOTHERMAL_RIFT_SPLIT,
  MAP50_CLOUDLEAP_CHASM,
  MAP51_ACID_TRENCH_RISK_RUN,

  // Expert (15 maps)
  MAP20_SKYFALL_RUINS,
  MAP21_GRAVEYARD_GAUNTLET,
  MAP22_OBSIDIAN_VORTEX,
  MAP23_CRYO_ABYSS_RUN,
  MAP24_COLOSSUS_GRAND_PRIX,
  MAP25_TRANS_PLANETARY_MARATHON,
  MAP52_FROSTBITE_RAZOR_LOOP,
  MAP53_HELIX_DROP_SANCTUARY,
  MAP54_CRYSTAL_ABYSS_LOOP,
  MAP55_ABYSSAL_NEEDLE,
  MAP56_SUNSCORCH_NEEDLE,
  MAP57_OBSIDIAN_RAZOR_NARROWS,
  MAP58_MAGMA_TRENCH_RECKONING,
  MAP59_CREVASSE_TWIN_SPAN,
  MAP60_SUPERNOVA_CRUCIBLE,
];

export function getMapById(id: string): MapDefinition {
  return MAP_REGISTRY.find((m) => m.id === id) ?? MAP1_DUSTVEIL;
}

/**
 * Returns the 1-based track index (1..15) of a map within its difficulty tier.
 * Falls back to 1 if the map is not in the playable registry.
 */
export function getMapTierNumber(mapId: string): number {
  const target = MAP_REGISTRY.find((m) => m.id === mapId);
  if (!target) return 1;
  const diff = target.difficulty ?? 'easy';
  let idx = 0;
  for (const m of MAP_REGISTRY) {
    if ((m.difficulty ?? 'easy') === diff) {
      idx += 1;
      if (m.id === mapId) return idx;
    }
  }
  return 1;
}

/**
 * Returns the localized-friendly numbered display label for a map,
 * e.g. "Easy 8" or "Expert 13".
 */
export function getMapDisplayName(map: MapDefinition): string {
  const diff = map.difficulty ?? 'easy';
  const tier = DIFFICULTY_TIERS.find((t) => t.id === diff);
  const tierLabel = tier ? tier.label : diff.charAt(0).toUpperCase() + diff.slice(1);
  const num = getMapTierNumber(map.id);
  return `${tierLabel} ${num}`;
}
