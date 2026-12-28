import type { MapDefinition } from '../types';
import { CourseBuilder } from './trackCourseHelper';

const built = new CourseBuilder({
  x: 0,
  y: 0,
  z: 20,
  headingDeg: 0,
  canyonWidth: 34,
  wallHeight: 20,
  bankingDeg: 0,
  feature: 'normal',
})
  // Wide sunlit skyway bridge opener angling into Fork
  .arc(-35, 386, 3, -6, {
    canyonWidth: 34,
    wallHeight: 16,
    bankingDeg: 6,
    endBankingDeg: 0,
    feature: 'bridge_deck',
  })
  .straight(133, 1, 0, {
    canyonWidth: 32,
    wallHeight: 24,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  // Zero-hazard split-route intro: Flying Glide Valley vs Stock Stepped Cascade
  .fork('fork_glide_ladder', { scaleFwd: 0.99, scaleLat: 1.33 })
  // Post-fork recovery buffer (CP at 240m past merge)
  .arc(40, 319, 2, -6, {
    canyonWidth: 34,
    wallHeight: 24,
    bankingDeg: -10,
    endBankingDeg: -4,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  // Standalone Skyway Kicker Rollers
  .arc(-35, 559, 4, -8, {
    canyonWidth: 36,
    wallHeight: 24,
    bankingDeg: 4,
    feature: 'kicker_rollers',
  })
  // Bent approach into sky-plaza Crater Crossing
  .arc(40, 253, 2, -4, {
    canyonWidth: 36,
    endWidth: 58,
    wallHeight: 22,
    bankingDeg: -8,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .straight(260, 2, -4, {
    canyonWidth: 72,
    wallHeight: 22,
    feature: 'crater_crossing',
  })
  // Half-pipe sky curve into finish basin
  .arc(-55, 372, 3, -8, {
    canyonWidth: 42,
    endWidth: 34,
    wallHeight: 26,
    bankingDeg: 12,
    feature: 'half_pipe',
    checkpointAtEnd: true,
  })
  .straight(346, 3, -4, {
    canyonWidth: 36,
    wallHeight: 22,
    feature: 'finish_basin',
  })
  .build();

export const MAP33_CLOUDCREST_GLIDE_SPLIT: MapDefinition = {
  id: 'map33_cloudcrest_glide_split',
  name: 'Cloudcrest Glide Split',
  subtitle: 'Skyway Glide-vs-Cascade & Rollers',
  description:
    'Sunlit skyway introduction to split-route racing pitting an aerial glide valley against a stepped boost ladder, followed by curving kicker rollers and a sky-plaza crater.',
  playable: true,
  difficulty: 'easy',
  biome: 'skyway',
  medalsMs: {
    gold: 31000,
    silver: 36000,
    bronze: 73000,
  },
  stations: built.stations,
  forks: built.forks,
};
