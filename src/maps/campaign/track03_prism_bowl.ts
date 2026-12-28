import type { MapDefinition } from '../../types';
import { CourseBuilder } from '../trackCourseHelper';

/** Campaign 3 · Prism Bowl Speedway: a geode-crater speedway with crystal walls. */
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
  .straight(810, 5, 0, { canyonWidth: 34, wallHeight: 22, feature: 'normal', checkpointAtEnd: true })
  .fork('fork_twin_gaps', { scaleFwd: 1, scaleLat: 1.35, mirror: true })
  .arc(180, 1755, 12, 0, {
    canyonWidth: 34,
    wallHeight: 22,
    bankingDeg: -28,
    endBankingDeg: -28,
    feature: 'wallride_bowl',
  })
  .straight(128, 1, 0, { canyonWidth: 54, wallHeight: 20, feature: 'normal', checkpointAtEnd: true })
  .straight(344, 3, 0, { canyonWidth: 54, endWidth: 24, wallHeight: 20, feature: 'funnel_squeeze' })
  .straight(149, 1, 0, { canyonWidth: 28, wallHeight: 22, feature: 'normal', checkpointAtEnd: true })
  .straight(230, 2, 0, { canyonWidth: 30, wallHeight: 22, feature: 'humpback_crest' })
  .straight(216, 2, 0, { canyonWidth: 30, wallHeight: 22, feature: 'compression_dip' })
  .straight(540, 4, 0, { canyonWidth: 26, wallHeight: 22, feature: 'cave' })
  .straight(149, 1, 0, { canyonWidth: 30, wallHeight: 22, feature: 'normal', checkpointAtEnd: true })
  .straight(871, 6, 0, { canyonWidth: 30, wallHeight: 22, feature: 'normal' })
  .arc(90, 466, 4, 0, {
    canyonWidth: 32,
    wallHeight: 24,
    bankingDeg: -14,
    endBankingDeg: -4,
    feature: 'normal',
  })
  .straight(527, 4, 0, { canyonWidth: 30, wallHeight: 22, feature: 'normal' })
  .arc(90, 466, 4, 0, {
    canyonWidth: 34,
    wallHeight: 22,
    bankingDeg: -26,
    endBankingDeg: -20,
    feature: 'wallride_bowl',
  })
  .closeLoopTo(0, 0, 0, 0, 3, { canyonWidth: 34, wallHeight: 22, feature: 'normal', checkpointAtEnd: true })
  .build();

export const CAMPAIGN_03_PRISM_BOWL: MapDefinition = {
  id: 'campaign_03_prism_bowl',
  name: 'Prism Bowl Speedway',
  subtitle: 'Geode Crater · Wallride Bowls · Crystal Cave',
  description:
    'A flat-out speedway inside a geode crater: a giant 180-degree wallride bowl, a funnel squeeze, humpback crests, a crystal cave and a closing bowl. The split sends nitro and flying pods over twin gaps.',
  playable: true,
  difficulty: 'medium',
  biome: 'desert_geode',
  isLoop: true,
  laps: 3,
  medalsMs: { gold: 196000, silver: 219500, bronze: 255000 },
  stations: built.stations,
  forks: built.forks,
};
