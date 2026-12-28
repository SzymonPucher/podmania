import type { MapDefinition } from '../types';
import { CourseBuilder } from './trackCourseHelper';

const built = new CourseBuilder({
  x: 0,
  y: 0,
  z: 20,
  headingDeg: 0,
  canyonWidth: 28,
  wallHeight: 26,
  bankingDeg: 0,
  feature: 'normal',
})
  // Glacial sighting straight into front-loaded Rock Bridge Pair
  .arc(-20, 126, 1, -3, { canyonWidth: 28, wallHeight: 26, bankingDeg: 6, endBankingDeg: 0, feature: 'normal' })
  .straight(150, 1, -3, {
    canyonWidth: 28,
    wallHeight: 26,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  // Sector 1 Gate: 980m Twin Carved-Stone Spans over subzero crevasse (NO CP inside)
  .arc(18, 1127, 10, -14, {
    canyonWidth: 28,
    wallHeight: 22,
    feature: 'rock_bridge_pair',
  })
  // 220m settling glacial runway entering Split-Grip at ~410-440 km/h
  .straight(253, 2, -6, {
    canyonWidth: 30,
    endWidth: 36,
    wallHeight: 24,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  // Glacier-Only Sharpest Flat 115 deg Left Split-Grip Sweeper (R ~ 135m, bankingDeg: 0)
  .arc(-115, 311, 5, 0, {
    canyonWidth: 36,
    wallHeight: 24,
    bankingDeg: 0,
    feature: 'split_grip_curve',
  })
  // Walled exit chute -> fork setup
  .straight(161, 2, -4, {
    canyonWidth: 30,
    wallHeight: 28,
    feature: 'normal',
  })
  .arc(35, 138, 1, -4, {
    canyonWidth: 28,
    wallHeight: 28,
    bankingDeg: -8,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  // Split-Route Fork: Flying Glacial Glide Valley vs Stock Stepped Ice Cascade
  .fork('fork_glide_ladder', { scaleFwd: 0.85, scaleLat: 1.15 })
  // Post-fork downhill glacier sprint (CP at 200m past merge)
  .arc(45, 230, 2, -12, {
    canyonWidth: 32,
    wallHeight: 24,
    bankingDeg: -10,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .straight(276, 2, -10, {
    canyonWidth: 36,
    wallHeight: 24,
    feature: 'finish_basin',
  })
  .build();

export const MAP59_CREVASSE_TWIN_SPAN: MapDefinition = {
  id: 'map59_crevasse_twin_span',
  name: 'Crevasse Twin-Span',
  subtitle: 'Twin Bridges, Split-Grip & Glide Fork',
  description:
    'Subzero championship run front-loading 980m of collapsing twin crevasse spans into a razor-sharp 115-degree left split-grip corner and a Flying-vs-Stock glide cascade.',
  playable: true,
  difficulty: 'expert',
  biome: 'glacier',
  medalsMs: {
    gold: 39500,
    silver: 46000,
    bronze: 104500,
  },
  stations: built.stations,
  forks: built.forks,
};
