import type { MapDefinition } from '../types';
import { CourseBuilder } from './trackCourseHelper';

const built = new CourseBuilder({
  x: 0,
  y: 0,
  z: 20,
  headingDeg: 0,
  canyonWidth: 28,
  wallHeight: 28,
  bankingDeg: 0,
  feature: 'normal',
})
  // Sector 1: Quick canyon bend opening onto 140m level sighting straight
  // CP 1 sits 35m BEFORE featSpanStart (~101m before ramp lip -> 0 km/h respawn hits ~260 km/h sweet spot!)
  .arc(120, 180, 3, 0, {
    canyonWidth: 28,
    wallHeight: 28,
    bankingDeg: -10,
    endBankingDeg: 0,
    feature: 'normal',
  })
  .straight(105, 1, 0, {
    canyonWidth: 28,
    wallHeight: 28,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .straight(35, 1, 0, {
    canyonWidth: 28,
    wallHeight: 28,
    feature: 'normal',
  })
  // Front-loaded Expert Cave-Mouth Jump (~9s in! 230-275 km/h cliff portal window, NO CP inside)
  .straight(380, 4, 0, {
    canyonWidth: 28,
    wallHeight: 28,
    feature: 'cave_mouth_jump',
  })
  // Cavern exit bend into Fork 1
  .arc(-50, 240, 2, -14, {
    canyonWidth: 28,
    wallHeight: 28,
    bankingDeg: 10,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  // Split-Route Fork: Cooled Dark Geothermal Cavern vs Stock Sunlit Cliffside Shelf + Rollers
  .fork('fork_cavern_shelf')
  // Post-fork recovery bend (CP at 260m past merge)
  .arc(65, 260, 2, -12, {
    canyonWidth: 30,
    wallHeight: 28,
    bankingDeg: -14,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  // Dramatic Chasm Plunge Finale
  .straight(95, 1, 5, { canyonWidth: 30, wallHeight: 28, feature: 'jump_lip' })
  .straight(120, 1, -34, { canyonWidth: 34, wallHeight: 42, feature: 'chasm_floor' })
  .straight(180, 2, -5, {
    canyonWidth: 36,
    wallHeight: 34,
    feature: 'landing_slope',
    checkpointAtEnd: true,
  })
  .arc(-40, 380, 4, -8, {
    canyonWidth: 36,
    wallHeight: 24,
    bankingDeg: 8,
    endBankingDeg: 0,
    feature: 'finish_basin',
  })
  .build();

export const MAP55_ABYSSAL_NEEDLE: MapDefinition = {
  id: 'map55_abyssal_needle',
  name: 'Abyssal Needle',
  subtitle: 'Expert • Cave-Mouth Leap & Cavern-Shelf Split',
  description:
    'Badlands precision challenge front-loading a 90m chasm jump into a narrow cliffside cave mouth before splitting between a superheated cavern and sunlit cliffside rollers.',
  playable: true,
  difficulty: 'expert',
  biome: 'badlands',
  medalsMs: {
    gold: 32500,
    silver: 37500,
    bronze: 86000,
  },
  stations: built.stations,
  forks: built.forks,
};
