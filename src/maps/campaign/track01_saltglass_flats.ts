import type { MapDefinition } from '../../types';
import { CourseBuilder } from '../trackCourseHelper';

/** Campaign 1 · Saltglass Flats Circuit: salt pans, brine fords and sandstone arches. */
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
  .straight(608, 4, 0, { canyonWidth: 34, wallHeight: 22, feature: 'normal' })
  .fork('fork_switchback_kickers', { scaleFwd: 1, scaleLat: 1.35, mirror: true })
  .arc(90, 567, 4, 0, {
    canyonWidth: 32,
    wallHeight: 24,
    bankingDeg: -12,
    endBankingDeg: -4,
    feature: 'double_apex',
    checkpointAtEnd: true,
  })
  .straight(716, 5, -6, { canyonWidth: 30, wallHeight: 26, feature: 'rock_arch_sequence' })
  .arc(90, 513, 4, -6, {
    canyonWidth: 32,
    wallHeight: 24,
    bankingDeg: -12,
    endBankingDeg: -2,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .straight(702, 5, 0, { canyonWidth: 34, wallHeight: 20, feature: 'sand_dunes' })
  .straight(324, 2, 0, { canyonWidth: 34, wallHeight: 20, feature: 'water_ford', checkpointAtEnd: true })
  .straight(581, 4, 6, { canyonWidth: 32, wallHeight: 22, feature: 'normal' })
  .arc(-40, 324, 3, 0, { canyonWidth: 30, wallHeight: 24, feature: 'half_pipe' })
  .arc(40, 324, 3, 0, { canyonWidth: 30, wallHeight: 24, feature: 'half_pipe' })
  .straight(243, 2, 6, { canyonWidth: 32, wallHeight: 22, feature: 'tabletop_jump' })
  .arc(90, 567, 4, 0, {
    canyonWidth: 32,
    wallHeight: 24,
    bankingDeg: -12,
    endBankingDeg: -2,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .straight(540, 4, 0, { canyonWidth: 32, wallHeight: 24, feature: 'rock_arch_sequence' })
  .straight(358, 2, 0, { canyonWidth: 32, wallHeight: 24, feature: 'normal' })
  .arc(90, 567, 4, 0, {
    canyonWidth: 32,
    wallHeight: 24,
    bankingDeg: -12,
    endBankingDeg: -2,
    feature: 'double_apex',
  })
  .closeLoopTo(0, 0, 0, 0, 3, { canyonWidth: 34, wallHeight: 22, feature: 'normal', checkpointAtEnd: true })
  .build();

export const CAMPAIGN_01_SALTGLASS_FLATS: MapDefinition = {
  id: 'campaign_01_saltglass_flats',
  name: 'Saltglass Flats Circuit',
  subtitle: 'Salt Pans · Brine Fords · Sandstone Arches',
  description:
    'A sun-bleached salt-pan circuit with double-apex sweepers, a sandstone arch run, brine fords, rolling dunes and a half-pipe kink. The split pits a nitro switchback climb against a stock kicker valley.',
  playable: true,
  difficulty: 'easy',
  biome: 'desert',
  isLoop: true,
  laps: 2,
  medalsMs: { gold: 128000, silver: 143500, bronze: 166500 },
  stations: built.stations,
  forks: built.forks,
};
