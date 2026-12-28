import type { MapDefinition } from '../../types';
import { CourseBuilder } from '../trackCourseHelper';

/** Campaign 6 · Brimstone Caldera Grand Prix: inside an active caldera. */
const built = new CourseBuilder({
  x: 0,
  y: 0,
  z: 0,
  headingDeg: 0,
  canyonWidth: 34,
  wallHeight: 22,
  bankingDeg: 0,
  feature: 'finish_basin',
})
  .straight(446, 3, 0, { canyonWidth: 34, wallHeight: 22, feature: 'normal' })
  .straight(810, 6, 0, { canyonWidth: 36, wallHeight: 30, feature: 'thermal_stream', checkpointAtEnd: true })
  .arc(90, 567, 4, 0, {
    canyonWidth: 30,
    wallHeight: 26,
    bankingDeg: -10,
    endBankingDeg: -2,
    feature: 'normal',
  })
  .fork('fork_thermal_glide', { scaleFwd: 1, scaleLat: 1.35, mirror: true })
  .arc(90, 567, 5, 0, {
    canyonWidth: 34,
    wallHeight: 22,
    bankingDeg: -26,
    endBankingDeg: -20,
    feature: 'wallride_bowl',
  })
  .straight(128, 1, 0, { canyonWidth: 48, wallHeight: 24, feature: 'normal', checkpointAtEnd: true })
  .straight(230, 2, 0, { canyonWidth: 72, wallHeight: 24, feature: 'crater_crossing' })
  .straight(128, 1, 0, { canyonWidth: 32, wallHeight: 26, feature: 'normal', checkpointAtEnd: true })
  .arc(-30, 297, 3, 0, {
    canyonWidth: 28,
    wallHeight: 30,
    bankingDeg: 6,
    endBankingDeg: 0,
    feature: 'magma_wall_bend',
  })
  .arc(30, 297, 3, 0, {
    canyonWidth: 28,
    wallHeight: 30,
    bankingDeg: -6,
    endBankingDeg: 0,
    feature: 'magma_wall_bend',
  })
  .straight(689, 5, 8, { canyonWidth: 30, wallHeight: 26, feature: 'normal' })
  .arc(90, 567, 4, 0, {
    canyonWidth: 30,
    wallHeight: 26,
    bankingDeg: -10,
    endBankingDeg: -2,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .straight(270, 2, 0, { canyonWidth: 32, wallHeight: 34, feature: 'hazard_pit' })
  .straight(149, 1, 0, { canyonWidth: 30, wallHeight: 28, feature: 'normal', checkpointAtEnd: true })
  .straight(540, 4, 0, { canyonWidth: 36, wallHeight: 30, feature: 'thermal_stream' })
  .straight(500, 3, 16, { canyonWidth: 30, wallHeight: 26, feature: 'normal' })
  .arc(90, 567, 4, 0, {
    canyonWidth: 30,
    wallHeight: 26,
    bankingDeg: -10,
    endBankingDeg: -2,
    feature: 'normal',
  })
  .closeLoopTo(0, 0, 0, 0, 3, { canyonWidth: 34, wallHeight: 22, feature: 'normal', checkpointAtEnd: true })
  .build();

export const CAMPAIGN_06_BRIMSTONE_CALDERA: MapDefinition = {
  id: 'campaign_06_brimstone_caldera',
  name: 'Brimstone Caldera Grand Prix',
  subtitle: 'Thermal Streams · Crater Floor · Lava Pit',
  description:
    'A grand prix inside an active caldera: a thermal stream straight, a wallride bowl, a crater crossing, magma wall esses and a lava pit with raised ledges. The split is a coolant thermal run against a flying glide.',
  playable: true,
  difficulty: 'hard',
  biome: 'volcanic',
  isLoop: true,
  laps: 3,
  medalsMs: { gold: 198000, silver: 222000, bronze: 257500 },
  stations: built.stations,
  forks: built.forks,
};
