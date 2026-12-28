import type { MapDefinition } from '../types';
import { CourseBuilder } from './trackCourseHelper';

/**
 * 60th-Map Ceremonial Starlight Continental Marathon (~11.6 km, 4 escalating sectors).
 * - 11 evenly spaced checkpoints (~10-12s apart) for painless respawns.
 * - 3 spaced signature forks (~3.5 km apart): `fork_cavern_shelf`, `fork_twin_gaps`, `fork_abyss_shortcut`.
 * - Zero late-run 1-meter binary insta-wreck traps (`precision_gate`, `overhang_gate`, `cave_mouth_jump`
 *   remain strictly on short sprints).
 */
const built = new CourseBuilder({
  x: 0,
  y: 0,
  z: 20,
  headingDeg: 0,
  canyonWidth: 34,
  wallHeight: 28,
  bankingDeg: 0,
  feature: 'normal',
})
  // === SECTOR 1: MIDNIGHT IGNITION ===
  .arc(-35, 174, 2, -4, {
    canyonWidth: 34,
    wallHeight: 28,
    bankingDeg: 8,
    endBankingDeg: 0,
    feature: 'normal',
  })
  // 800m 500 km/h Ion Conduit Rail -> Orbital Ski-Jump -> Wallride Carry
  .arc(30, 372, 3, -4, { canyonWidth: 34, wallHeight: 28, bankingDeg: -5, feature: 'ion_conduit' })
  .arc(-30, 372, 3, -4, { canyonWidth: 34, wallHeight: 28, bankingDeg: 5, endBankingDeg: 0, feature: 'ion_conduit' })
  .straight(248, 2, -2, { canyonWidth: 36, endWidth: 44, wallHeight: 30, feature: 'ion_conduit' })
  .straight(155, 1, -16, { canyonWidth: 46, wallHeight: 34, feature: 'kicker_ramp' })
  .straight(155, 1, -22, { canyonWidth: 46, wallHeight: 34, feature: 'kicker_ramp' })
  .straight(161, 1, -8, { canyonWidth: 46, wallHeight: 34, feature: 'kicker_ramp' })
  .arc(65, 422, 3, -4, {
    canyonWidth: 38,
    wallHeight: 32,
    bankingDeg: -24,
    endBankingDeg: 0,
    feature: 'wallride_bowl',
    checkpointAtEnd: true, // CP 1
  })
  // 3x Left-Blowing Crosswind Ridge on opposing 45 deg right curve
  .straight(124, 1, -2, { canyonWidth: 32, wallHeight: 26, feature: 'normal' })
  .arc(45, 1017, 8, -14, {
    canyonWidth: 32,
    wallHeight: 14,
    feature: 'crosswind_zone',
    extra: { windDir: -1 },
  })
  .straight(136, 1, -2, {
    canyonWidth: 30,
    wallHeight: 28,
    feature: 'normal',
    checkpointAtEnd: true, // CP 2 (110m before Fork 1)
  })
  // FORK 1: Cooled Dark Geothermal Cavern vs Stock Cliffside Shelf + Kicker Rollers
  .fork('fork_cavern_shelf', { scaleFwd: 0.92, scaleLat: 1.24 })
  .arc(-55, 298, 2, -8, {
    canyonWidth: 28,
    endWidth: 24,
    wallHeight: 38,
    bankingDeg: 10,
    feature: 'normal',
    checkpointAtEnd: true, // CP 3 (240m past Fork 1 merge)
  })

  // === SECTOR 2: CRATER RIM & TWIN GAPS ===
  .arc(-115, 570, 4, -8, {
    canyonWidth: 24,
    wallHeight: 44,
    bankingDeg: 7,
    feature: 'rim_road',
  })
  .arc(35, 174, 2, -2, {
    canyonWidth: 34,
    endWidth: 62,
    wallHeight: 24,
    bankingDeg: -8,
    endBankingDeg: 0,
    feature: 'normal',
  })
  .straight(248, 2, -2, {
    canyonWidth: 72,
    wallHeight: 22,
    feature: 'crater_crossing',
    checkpointAtEnd: true, // CP 4
  })
  .arc(65, 620, 5, -8, {
    canyonWidth: 62,
    wallHeight: 26,
    feature: 'lunar_craters',
  })
  .arc(-40, 298, 2, -2, {
    canyonWidth: 46,
    endWidth: 28,
    wallHeight: 26,
    bankingDeg: 8,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true, // CP 5 (before Fork 2)
  })
  // FORK 2: Nitro/Flying Steep Uphill Void Gap vs Stock/Cooled Runway Gap
  .fork('fork_twin_gaps', { scaleFwd: 0.92, scaleLat: 1.24 })
  .arc(50, 322, 2, -8, {
    canyonWidth: 32,
    wallHeight: 26,
    bankingDeg: -12,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true, // CP 6 (260m past Fork 2 merge)
  })

  // === SECTOR 3: FUNNEL, WRECKAGE & ABYSS CUT ===
  .arc(-35, 186, 2, -2, {
    canyonWidth: 36,
    endWidth: 90,
    wallHeight: 22,
    bankingDeg: 8,
    endBankingDeg: 0,
    feature: 'normal',
  })
  .straight(570, 4, -6, {
    canyonWidth: 165,
    wallHeight: 18,
    endWallHeight: 22,
    feature: 'funnel_narrows',
    extra: { entryOffsetFrac: 0.45, exitOffsetFrac: -0.5 },
  })
  .straight(149, 1, -2, {
    canyonWidth: 24,
    wallHeight: 26,
    feature: 'normal',
    checkpointAtEnd: true, // CP 7
  })
  .arc(40, 223, 2, -4, {
    canyonWidth: 30,
    endWidth: 34,
    wallHeight: 26,
    bankingDeg: -10,
    endBankingDeg: 0,
    feature: 'normal',
  })
  .arc(-20, 620, 5, -6, {
    canyonWidth: 34,
    wallHeight: 26,
    feature: 'debris_field_slalom',
  })
  .arc(-40, 471, 4, -4, {
    canyonWidth: 44,
    wallHeight: 26,
    bankingDeg: 8,
    feature: 'asymmetric_fork',
  })
  .straight(136, 1, 0, {
    canyonWidth: 30,
    wallHeight: 26,
    feature: 'normal',
    checkpointAtEnd: true, // CP 8 (before Fork 3)
  })
  // FORK 3: Crimson 15m/22m Razor Bridge Cut vs Lime Safe Cooling Water Detour
  .fork('fork_abyss_shortcut', { scaleFwd: 0.92, scaleLat: 1.24 })
  .arc(55, 310, 2, -4, {
    canyonWidth: 34,
    wallHeight: 26,
    bankingDeg: -12,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true, // CP 9 (250m past Fork 3 merge)
  })

  // === SECTOR 4: HURDLES & HEROIC 500 KM/H FINAL VOID LEAP ===
  .arc(20, 818, 7, -6, {
    canyonWidth: 36,
    wallHeight: 26,
    feature: 'barrier_hurdle',
  })
  .straight(174, 2, -6, {
    canyonWidth: 34,
    wallHeight: 28,
    feature: 'normal',
    checkpointAtEnd: true, // CP 10 (~950m before final void_gap!)
  })
  .arc(-25, 496, 4, -4, {
    canyonWidth: 34,
    wallHeight: 28,
    bankingDeg: 4,
    feature: 'ion_conduit',
  })
  .straight(496, 4, -4, {
    canyonWidth: 34,
    wallHeight: 28,
    feature: 'ion_conduit',
    checkpointAtStep: 2, // CP 11 (~560m before jump_lip -> 0 km/h respawn clears 90m void_gap cleanly!)
  })
  // Soft-lock-free Heroic Final Void Leap (+5.5m lip -> 90m void gap -> -20m wide landing slope)
  .straight(99, 1, 5.5, { canyonWidth: 36, wallHeight: 26, feature: 'jump_lip' })
  .straight(124, 1, 0, {
    canyonWidth: 36,
    wallHeight: 24,
    feature: 'void_gap',
    extra: { voidGapLengthM: 112 },
  })
  .straight(223, 2, -20, { canyonWidth: 42, wallHeight: 28, feature: 'landing_slope' })
  .arc(-25, 477, 4, -6, {
    canyonWidth: 38,
    wallHeight: 24,
    bankingDeg: 6,
    endBankingDeg: 0,
    feature: 'finish_basin',
  })
  .build();

export const MAP60_SUPERNOVA_CRUCIBLE: MapDefinition = {
  id: 'map60_supernova_crucible',
  name: 'Supernova Crucible',
  subtitle: '60th-Map Starlight Grand Marathon',
  description:
    'Ceremonial 4-sector Starlight continental odyssey uniting orbital ion rails, 3x crosswinds, crater rims, boulder funnels, wreckage slaloms, three spaced split-route forks, and a heroic 500 km/h void leap finale.',
  playable: true,
  difficulty: 'expert',
  biome: 'starlight',
  medalsMs: {
    gold: 144000,
    silver: 167000,
    bronze: 381500,
  },
  stations: built.stations,
  forks: built.forks,
};
