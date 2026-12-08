import type { MapDefinition } from '../types';
import { CourseBuilder } from './trackCourseHelper';

const built = new CourseBuilder({
  x: 0,
  y: 0,
  z: 20,
  headingDeg: 0,
  canyonWidth: 32,
  wallHeight: 22,
  bankingDeg: 0,
  feature: 'normal',
})
  // Curved Starlight viaduct opener
  .arc(45, 320, 3, -10, {
    canyonWidth: 30,
    wallHeight: 16,
    bankingDeg: -8,
    endBankingDeg: 0,
    feature: 'bridge_deck',
    checkpointAtEnd: true,
  })
  // 800m 500 km/h Ion Conduit Rail (0%/s heat) straightening into ski jump
  .arc(-30, 300, 3, -2, {
    canyonWidth: 34,
    wallHeight: 28,
    bankingDeg: 5,
    feature: 'ion_conduit',
  })
  .arc(30, 300, 3, -2, {
    canyonWidth: 34,
    wallHeight: 28,
    bankingDeg: -5,
    endBankingDeg: 0,
    feature: 'ion_conduit',
  })
  .straight(200, 2, -2, {
    canyonWidth: 36,
    endWidth: 42,
    wallHeight: 30,
    feature: 'ion_conduit',
  })
  // Orbital Ski-Jump Kicker plunging -48m into sweeping Wallride Bowl
  .straight(120, 1, -16, { canyonWidth: 44, wallHeight: 34, feature: 'kicker_ramp' })
  .straight(120, 1, -24, { canyonWidth: 44, wallHeight: 34, feature: 'kicker_ramp' })
  .straight(120, 1, -8, { canyonWidth: 44, wallHeight: 34, feature: 'kicker_ramp' })
  // Carry 620+ km/h flare boost flat-out high along Starlight Wallride Bowl
  .arc(-75, 340, 3, -4, {
    canyonWidth: 38,
    wallHeight: 32,
    bankingDeg: 24,
    endBankingDeg: 10,
    feature: 'wallride_bowl',
  })
  .straight(120, 1, -2, {
    canyonWidth: 32,
    wallHeight: 30,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  // Lead-in canyon bend into pitch-dark Obsidian Trench
  .arc(40, 200, 2, -4, {
    canyonWidth: 30,
    endWidth: 28,
    wallHeight: 36,
    bankingDeg: -10,
    feature: 'normal',
  })
  .arc(-35, 220, 2, -2, {
    canyonWidth: 28,
    wallHeight: 38,
    bankingDeg: 8,
    feature: 'obsidian_trench',
  })
  .arc(35, 220, 2, -2, {
    canyonWidth: 28,
    wallHeight: 38,
    bankingDeg: -8,
    feature: 'obsidian_trench',
    checkpointAtEnd: true,
  })
  // Fast midnight sweeper into finish
  .arc(-55, 290, 3, -4, {
    canyonWidth: 32,
    wallHeight: 28,
    bankingDeg: 12,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .straight(260, 3, 0, {
    canyonWidth: 34,
    wallHeight: 26,
    feature: 'finish_basin',
  })
  .build();

export const MAP37_OBSIDIAN_CONDUIT: MapDefinition = {
  id: 'map37_obsidian_conduit',
  name: 'Obsidian Conduit Run',
  subtitle: 'Medium • 500 km/h Rail Jump & Midnight Trench',
  description:
    'Focused Starlight fullspeed descent chaining an 800m ion conduit rail into an orbital ski-jump, high-speed wallride boost carry, and slick pitch-dark obsidian S-bends.',
  playable: true,
  difficulty: 'medium',
  biome: 'starlight',
  medalsMs: {
    gold: 31500,
    silver: 36500,
    bronze: 77000,
  },
  stations: built.stations,
};
