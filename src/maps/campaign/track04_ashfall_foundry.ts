import type { MapDefinition } from '../../types';
import { CourseBuilder } from '../trackCourseHelper';

/** Campaign 4 · Ashfall Foundry Loop: an abandoned magma foundry. */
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
  .straight(446, 3, 0, { canyonWidth: 34, wallHeight: 22, feature: 'normal', checkpointAtEnd: true })
  .straight(608, 4, 0, { canyonWidth: 30, wallHeight: 26, feature: 'vent_floor' })
  .arc(90, 581, 4, 0, {
    canyonWidth: 28,
    wallHeight: 30,
    bankingDeg: -8,
    endBankingDeg: 0,
    feature: 'magma_wall_bend',
    checkpointAtEnd: true,
  })
  .fork('fork_climb_furnace', { scaleFwd: 1, scaleLat: 1.35, mirror: true })
  .straight(297, 2, 0, { canyonWidth: 30, wallHeight: 26, feature: 'normal' })
  .arc(90, 540, 4, 0, {
    canyonWidth: 30,
    wallHeight: 26,
    bankingDeg: -10,
    endBankingDeg: -2,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .straight(540, 4, -4, { canyonWidth: 32, wallHeight: 20, feature: 'chicane_apron' })
  .straight(95, 1, 0, { canyonWidth: 34, wallHeight: 24, feature: 'normal' })
  .straight(405, 3, 0, { canyonWidth: 36, wallHeight: 26, feature: 'debris_field' })
  .straight(526, 4, 0, { canyonWidth: 30, wallHeight: 26, feature: 'normal' })
  .arc(90, 581, 4, 0, {
    canyonWidth: 30,
    wallHeight: 26,
    bankingDeg: -10,
    endBankingDeg: -2,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .straight(446, 3, 0, { canyonWidth: 26, wallHeight: 24, feature: 'cave' })
  .straight(405, 3, -12, { canyonWidth: 30, wallHeight: 26, feature: 'stepped_cascade' })
  .straight(709, 5, 10, { canyonWidth: 30, wallHeight: 26, feature: 'normal' })
  .arc(90, 581, 4, 6, {
    canyonWidth: 30,
    wallHeight: 26,
    bankingDeg: -10,
    endBankingDeg: -2,
    feature: 'normal',
  })
  .closeLoopTo(0, 0, 0, 0, 3, { canyonWidth: 34, wallHeight: 22, feature: 'normal', checkpointAtEnd: true })
  .build();

export const CAMPAIGN_04_ASHFALL_FOUNDRY: MapDefinition = {
  id: 'campaign_04_ashfall_foundry',
  name: 'Ashfall Foundry Loop',
  subtitle: 'Vent Floors · Magma Walls · Foundry Tunnel',
  description:
    'A heat-management loop through an abandoned magma foundry: superheated vent floors, a magma wall bend, a chicane apron, a dark foundry tunnel and a stepped cascade. The split is a nitro climb against a coolant furnace run.',
  playable: true,
  difficulty: 'medium',
  biome: 'volcanic',
  isLoop: true,
  laps: 2,
  medalsMs: { gold: 130000, silver: 145500, bronze: 169000 },
  stations: built.stations,
  forks: built.forks,
};
