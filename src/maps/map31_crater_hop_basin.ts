import type { MapDefinition } from '../types';
import { CourseBuilder } from './trackCourseHelper';

const built = new CourseBuilder({
  x: 0,
  y: 0,
  z: 20,
  headingDeg: 0,
  canyonWidth: 34,
  wallHeight: 24,
  bankingDeg: 0,
  feature: 'normal',
})
  // Quick left entry straightening onto blind crest
  .arc(-35, 220, 2, -6, {
    canyonWidth: 34,
    wallHeight: 24,
    bankingDeg: 8,
    endBankingDeg: 0,
    feature: 'normal',
  })
  .straight(165, 2, -4, {
    canyonWidth: 36,
    wallHeight: 24,
    feature: 'humpback_crest',
  })
  // 170m visible catch runout into banked right berm
  .straight(170, 2, -6, {
    canyonWidth: 36,
    wallHeight: 24,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .arc(55, 190, 2, -4, {
    canyonWidth: 34,
    wallHeight: 26,
    bankingDeg: -12,
    endBankingDeg: 0,
    feature: 'normal',
  })
  // Level-rim 12m V-gully Compression Dip
  .straight(155, 2, 0, {
    canyonWidth: 34,
    wallHeight: 26,
    feature: 'compression_dip',
  })
  .arc(-50, 200, 2, -4, {
    canyonWidth: 34,
    wallHeight: 26,
    bankingDeg: 10,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  // Tabletop plateau hop into bent approach for Crater Crossing
  .straight(220, 2, -4, {
    canyonWidth: 34,
    wallHeight: 24,
    feature: 'tabletop_jump',
  })
  .arc(40, 210, 2, -6, {
    canyonWidth: 36,
    endWidth: 58,
    wallHeight: 24,
    bankingDeg: -10,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  // Bent-entry Meteoric Crater Crossing (smooth slate bypasses vs rough spire bowl)
  .straight(195, 2, -4, {
    canyonWidth: 72,
    wallHeight: 22,
    feature: 'crater_crossing',
  })
  // Flowing badlands dunes sprint to finish
  .arc(-65, 360, 4, -8, {
    canyonWidth: 42,
    endWidth: 36,
    wallHeight: 24,
    bankingDeg: 8,
    feature: 'sand_dunes',
    checkpointAtStep: 2,
  })
  .arc(15, 300, 3, -6, {
    canyonWidth: 36,
    wallHeight: 22,
    bankingDeg: 0,
    feature: 'finish_basin',
  })
  .build();

export const MAP31_CRATER_HOP_BASIN: MapDefinition = {
  id: 'map31_crater_hop_basin',
  name: 'Crater Hop Basin',
  subtitle: 'Crest, Dip & Crater Rhythm Sprint',
  description:
    'Snappy badlands rollercoaster chaining a blind humpback crest, V-gully compression dip, tabletop plateau, and a bent-entry meteoric crater crossing.',
  playable: true,
  difficulty: 'easy',
  sculptedWalls: true,
  biome: 'badlands',
  medalsMs: {
    gold: 22000,
    silver: 25500,
    bronze: 51000,
  },
  stations: built.stations,
};
