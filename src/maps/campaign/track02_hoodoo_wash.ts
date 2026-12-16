import type { MapDefinition } from '../../types';
import { CourseBuilder } from '../trackCourseHelper';

/** Campaign 2 · Hoodoo Wash Circuit: red hoodoos, dry washes and old mining scrap. */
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
  .straight(330, 3, 0, { canyonWidth: 34, wallHeight: 22, feature: 'normal' })
  .straight(320, 3, 0, { canyonWidth: 30, wallHeight: 28, feature: 'whoops_section', checkpointAtEnd: true })
  .arc(-35, 220, 3, 0, { canyonWidth: 30, wallHeight: 28, bankingDeg: 6, endBankingDeg: 0, feature: 'normal' })
  .arc(125, 560, 6, 6, {
    canyonWidth: 32,
    wallHeight: 28,
    bankingDeg: -12,
    endBankingDeg: -4,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .straight(300, 3, 4, { canyonWidth: 30, wallHeight: 30, feature: 'rough_scree' })
  .fork('fork_gauntlet_bypass', { mirror: true })
  .arc(90, 420, 4, 0, {
    canyonWidth: 30,
    wallHeight: 26,
    bankingDeg: -10,
    endBankingDeg: -2,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .straight(380, 4, 0, { canyonWidth: 34, wallHeight: 32, feature: 'silt_trench' })
  .straight(425, 4, 0, { canyonWidth: 30, wallHeight: 28, feature: 'normal' })
  .arc(35, 200, 3, 0, { canyonWidth: 28, wallHeight: 30, feature: 'half_rock_left' })
  .arc(-35, 200, 3, 0, { canyonWidth: 28, wallHeight: 30, feature: 'half_rock_right' })
  .straight(160, 2, 0, { canyonWidth: 30, wallHeight: 28, feature: 'compression_dip' })
  .arc(90, 420, 4, 0, {
    canyonWidth: 30,
    wallHeight: 26,
    bankingDeg: -10,
    endBankingDeg: -2,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .straight(120, 1, -16, { canyonWidth: 40, wallHeight: 30, feature: 'kicker_ramp' })
  .straight(120, 1, -20, { canyonWidth: 40, wallHeight: 30, feature: 'kicker_ramp' })
  .straight(500, 5, 0, { canyonWidth: 34, wallHeight: 26, feature: 'debris_field_slalom' })
  .straight(280, 3, 16, { canyonWidth: 30, wallHeight: 28, feature: 'normal' })
  .arc(90, 400, 4, 10, {
    canyonWidth: 30,
    wallHeight: 26,
    bankingDeg: -10,
    endBankingDeg: -2,
    feature: 'normal',
  })
  .closeLoopTo(0, 0, 0, 0, 3, { canyonWidth: 34, wallHeight: 22, feature: 'normal', checkpointAtEnd: true })
  .build();

export const CAMPAIGN_02_HOODOO_WASH: MapDefinition = {
  id: 'campaign_02_hoodoo_wash',
  name: 'Hoodoo Wash Circuit',
  subtitle: 'Red Hoodoos · Dry Washes · Mining Scrap',
  description:
    'A dry-wash circuit through red hoodoos: whoops, a scree climb, a quicksand silt trench, half-rock slaloms, a kicker drop and a scrap-strewn debris slalom. The split is a hurdle gauntlet against a safe bypass.',
  playable: true,
  difficulty: 'medium',
  biome: 'badlands',
  isLoop: true,
  laps: 2,
  medalsMs: { gold: 134000, silver: 150000, bronze: 174000 },
  stations: built.stations,
  forks: built.forks,
};
