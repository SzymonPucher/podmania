import type { MapDefinition } from '../../types';
import { CourseBuilder } from '../trackCourseHelper';

/** Campaign 10 · Crownfall Meridian: the midnight lunar plateau stadium. */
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
  .straight(581, 4, 0, { canyonWidth: 34, wallHeight: 22, feature: 'normal' })
  .arc(-25, 297, 2, 0, {
    canyonWidth: 26,
    wallHeight: 40,
    bankingDeg: 8,
    endBankingDeg: 0,
    feature: 'obsidian_trench',
  })
  .arc(25, 297, 2, 0, {
    canyonWidth: 26,
    wallHeight: 40,
    bankingDeg: -8,
    endBankingDeg: 0,
    feature: 'obsidian_trench',
    checkpointAtEnd: true,
  })
  .arc(90, 581, 5, 0, {
    canyonWidth: 30,
    wallHeight: 26,
    bankingDeg: -10,
    endBankingDeg: -2,
    feature: 'normal',
  })
  .straight(473, 3, 0, { canyonWidth: 30, wallHeight: 26, feature: 'normal' })
  .fork('fork_hazard_cut', { scaleFwd: 1, scaleLat: 1.35, mirror: true })
  .arc(90, 581, 5, 0, {
    canyonWidth: 30,
    wallHeight: 26,
    bankingDeg: -10,
    endBankingDeg: -2,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .arc(-30, 405, 3, 0, {
    canyonWidth: 34,
    wallHeight: 24,
    bankingDeg: 5,
    endBankingDeg: 0,
    feature: 'ion_conduit',
  })
  .arc(60, 621, 4, 0, {
    canyonWidth: 34,
    wallHeight: 24,
    bankingDeg: -5,
    endBankingDeg: 0,
    feature: 'ion_conduit',
  })
  .arc(-30, 405, 3, 0, {
    canyonWidth: 34,
    wallHeight: 24,
    bankingDeg: 5,
    endBankingDeg: 0,
    feature: 'ion_conduit',
    checkpointAtEnd: true,
  })
  .straight(277, 2, 0, { canyonWidth: 30, wallHeight: 26, feature: 'normal' })
  .arc(90, 581, 5, 0, {
    canyonWidth: 30,
    wallHeight: 26,
    bankingDeg: -10,
    endBankingDeg: -2,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .straight(128, 1, 0, { canyonWidth: 50, wallHeight: 24, feature: 'normal' })
  .straight(648, 4, 0, { canyonWidth: 62, wallHeight: 24, feature: 'lunar_craters' })
  .straight(128, 1, 0, { canyonWidth: 32, wallHeight: 22, feature: 'normal', checkpointAtEnd: true })
  .straight(162, 1, -6, { canyonWidth: 30, wallHeight: 16, feature: 'bridge_deck' })
  .straight(95, 1, 0, { canyonWidth: 28, wallHeight: 14, feature: 'jump_lip' })
  .straight(61, 1, 6, { canyonWidth: 28, wallHeight: 12, feature: 'void_gap', extra: { voidGapLengthM: 49 } })
  .straight(81, 1, -16, { canyonWidth: 32, wallHeight: 18, feature: 'landing_slope' })
  .straight(176, 1, 16, { canyonWidth: 30, wallHeight: 26, feature: 'normal' })
  .arc(90, 581, 5, 0, {
    canyonWidth: 30,
    wallHeight: 26,
    bankingDeg: -10,
    endBankingDeg: -2,
    feature: 'normal',
  })
  .closeLoopTo(0, 0, 0, 0, 3, { canyonWidth: 34, wallHeight: 22, feature: 'normal', checkpointAtEnd: true })
  .build();

export const CAMPAIGN_10_CROWNFALL_MERIDIAN: MapDefinition = {
  id: 'campaign_10_crownfall_meridian',
  name: 'Crownfall Meridian',
  subtitle: 'Ion Conduits · Obsidian Trench · Lunar Craters',
  description:
    'The championship finale on a midnight lunar plateau: an obsidian trench, ion conduit esses, a lunar crater field and a void-gap leap. The split is the risky Acid Trench Cut against a safe outer loop.',
  playable: true,
  difficulty: 'expert',
  biome: 'starlight',
  isLoop: true,
  laps: 3,
  medalsMs: { gold: 204000, silver: 228500, bronze: 265000 },
  stations: built.stations,
  forks: built.forks,
};
