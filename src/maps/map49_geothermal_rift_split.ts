import type { MapDefinition } from '../types';
import { CourseBuilder } from './trackCourseHelper';

const built = new CourseBuilder({
  x: 0,
  y: 0,
  z: 20,
  headingDeg: 0,
  canyonWidth: 30,
  wallHeight: 28,
  bankingDeg: 0,
  feature: 'normal',
})
  // Volcanic launch into direct Cooled-vs-Flying split
  .arc(-40, 388, 3, -10, {
    canyonWidth: 30,
    wallHeight: 28,
    bankingDeg: 10,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  // Direct Mod-vs-Mod Fork: Cooled Vent Floor Descent vs Flying Glide Valley
  .fork('fork_thermal_glide', { scaleFwd: 1.15, scaleLat: 1.55 })
  // Post-fork tightening curve onto volcanic Rim Road (CP at 250m past merge)
  .arc(45, 388, 2, -6, {
    canyonWidth: 28,
    endWidth: 24,
    wallHeight: 38,
    bankingDeg: -8,
    endBankingDeg: 4,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  // 115 deg Volcanic Caldera Rim Road (rock wall outside, open lava abyss inside bend!)
  .arc(-115, 682, 4, -8, {
    canyonWidth: 24,
    wallHeight: 44,
    bankingDeg: 7,
    feature: 'rim_road',
    checkpointAtEnd: true,
  })
  // Lead-in kink feeding off-axis into Funnel Narrows
  .arc(35, 279, 2, -4, {
    canyonWidth: 28,
    endWidth: 75,
    wallHeight: 26,
    bankingDeg: -8,
    endBankingDeg: 0,
    feature: 'normal',
  })
  // Off-axis boulder Funnel Narrows (+0.50 -> -0.55) into 22m stone gate
  .straight(713, 4, -10, {
    canyonWidth: 165,
    wallHeight: 18,
    endWallHeight: 22,
    feature: 'funnel_narrows',
    extra: { entryOffsetFrac: 0.5, exitOffsetFrac: -0.55 },
  })
  // Gate hold -> banked volcanic sprint to finish
  .straight(171, 1, -4, {
    canyonWidth: 24,
    wallHeight: 26,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .arc(-45, 310, 2, -6, {
    canyonWidth: 30,
    endWidth: 34,
    wallHeight: 26,
    bankingDeg: 10,
    endBankingDeg: 0,
    feature: 'normal',
  })
  .straight(372, 2, -4, {
    canyonWidth: 34,
    wallHeight: 24,
    feature: 'finish_basin',
  })
  .build();

export const MAP49_GEOTHERMAL_RIFT_SPLIT: MapDefinition = {
  id: 'map49_geothermal_rift_split',
  name: 'Geothermal Rift Split',
  subtitle: 'Thermal-vs-Glide, Rim Road & Funnel',
  description:
    'Volcanic canyon opening with a neck-and-neck Cooled furnace versus Flying glide-valley fork before wrapping around an inside-abyss crater rim into a boulder funnel.',
  playable: true,
  difficulty: 'hard',
  biome: 'volcanic',
  medalsMs: {
    gold: 36500,
    silver: 42500,
    bronze: 93000,
  },
  stations: built.stations,
  forks: built.forks,
};
