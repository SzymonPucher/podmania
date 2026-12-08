import type { MapDefinition, TrackStationDef } from '../types';
import { CourseBuilder } from './trackCourseHelper';

/**
 * Expert Skyway Track — DROP SHORTCUT #2 (Corkscrew Mid-Spiral Inner-Edge Drop!).
 *
 * - Sector 1 front-loads `overhang_gate` (~9s in, 150m clear sightline).
 * - Sector 2 enters the 360 deg right-hand inward-banked `banked_corkscrew` (R=115m, width=28m, bank=-26 deg).
 * - CP 2 sits at theta = 120 deg INSIDE the opening third of the corkscrew so players MUST drive
 *   the corkscrew (impossible to skip 100% from entry viaduct!).
 * - Between theta = 180 deg and 210 deg, ZERO checkpoints exist until CP 3 on the lower exit viaduct.
 *   Dropping off the inner open edge along ~+197 deg stays above -14m rel until directly over the
 *   co-aligned 28m Lower Catch `bridge_deck` (42m below!), skipping the remaining spiral + lower walled
 *   turnaround (~3.0-3.5s saved!).
 * - Gold (3 stars) is calibrated strictly to a very good standard full-corkscrew run without the shortcut.
 */
const opener = new CourseBuilder({
  x: 0,
  y: 0,
  z: 20,
  headingDeg: 0,
  canyonWidth: 30,
  wallHeight: 26,
  bankingDeg: 0,
  feature: 'normal',
})
  .arc(-60, 140, 2, -3, {
    canyonWidth: 30,
    wallHeight: 26,
    bankingDeg: 10,
    endBankingDeg: 0,
    feature: 'normal',
  })
  .arc(60, 140, 2, -3, {
    canyonWidth: 30,
    wallHeight: 26,
    bankingDeg: -10,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .straight(150, 2, 0, { canyonWidth: 30, wallHeight: 26, feature: 'normal' })
  .straight(200, 2, -4, { canyonWidth: 30, wallHeight: 28, feature: 'overhang_gate' })
  .straight(220, 2, -6, { canyonWidth: 28, wallHeight: 16, feature: 'bridge_deck' })
  .build();

const lastOpener = opener.stations[opener.stations.length - 1].pos;
const ox = lastOpener[0];
const oy = lastOpener[1]; // -16
const oz = lastOpener[2];
const R = 132;
const cx = ox + R;
const cz = oz;

const corkscrewAndDrop: TrackStationDef[] = [
  // 360 deg right-hand inward-banked Corkscrew (6 stations @ 60 deg, -8m/station, R=132m, -28 deg bank)
  {
    pos: [Math.round((cx - R * Math.cos(Math.PI / 3)) * 10) / 10, oy - 8, Math.round((cz - R * Math.sin(Math.PI / 3)) * 10) / 10],
    canyonWidth: 28,
    wallHeight: 18,
    bankingDeg: -28,
    feature: 'banked_corkscrew',
  },
  {
    // theta = 120 deg -> CP 2 forces driving the opening third of the corkscrew!
    pos: [Math.round((cx - R * Math.cos((2 * Math.PI) / 3)) * 10) / 10, oy - 16, Math.round((cz - R * Math.sin((2 * Math.PI) / 3)) * 10) / 10],
    canyonWidth: 28,
    wallHeight: 18,
    bankingDeg: -28,
    feature: 'banked_corkscrew',
    checkpoint: true,
  },
  {
    // theta = 180 deg -> Drop Shortcut #2 window begins here (42m directly above lower catch viaduct!)
    pos: [Math.round((cx + R) * 10) / 10, oy - 24, cz],
    canyonWidth: 28,
    wallHeight: 18,
    bankingDeg: -28,
    feature: 'banked_corkscrew',
  },
  {
    // theta = 240 deg
    pos: [Math.round((cx - R * Math.cos((4 * Math.PI) / 3)) * 10) / 10, oy - 32, Math.round((cz - R * Math.sin((4 * Math.PI) / 3)) * 10) / 10],
    canyonWidth: 28,
    wallHeight: 18,
    bankingDeg: -28,
    feature: 'banked_corkscrew',
  },
  {
    // theta = 300 deg
    pos: [Math.round((cx - R * Math.cos((5 * Math.PI) / 3)) * 10) / 10, oy - 40, Math.round((cz - R * Math.sin((5 * Math.PI) / 3)) * 10) / 10],
    canyonWidth: 28,
    wallHeight: 18,
    bankingDeg: -26,
    feature: 'banked_corkscrew',
  },
  {
    // theta = 360 deg (y = oy - 48, 48m cleanly below entry viaduct)
    pos: [ox, oy - 48, cz],
    canyonWidth: 28,
    wallHeight: 18,
    bankingDeg: -12,
    feature: 'banked_corkscrew',
  },

  // Standard Route lower descending 180 deg walled banked canyon turnaround
  { pos: [ox, oy - 52, cz - 105], canyonWidth: 30, wallHeight: 22, bankingDeg: -10, feature: 'normal' },
  { pos: [ox + 58, oy - 57, cz - 205], canyonWidth: 30, wallHeight: 22, bankingDeg: -16, feature: 'normal' },
  { pos: [ox + 158, oy - 62, cz - 205], canyonWidth: 30, wallHeight: 22, bankingDeg: -16, feature: 'normal' },
  { pos: [ox + 216, oy - 65, cz - 105], canyonWidth: 30, wallHeight: 18, bankingDeg: -8, feature: 'normal' },

  // Lower Catch Viaduct (y = oy - 66 = -82, 42m below corkscrew inner edge, angled along ~190 deg to match natural inner-edge drop!)
  { pos: [ox + 210, oy - 66, cz - 5], canyonWidth: 36, wallHeight: 14, bankingDeg: 0, feature: 'bridge_deck' },
  { pos: [ox + 194, oy - 66, cz + 95], canyonWidth: 36, wallHeight: 14, bankingDeg: 0, feature: 'bridge_deck' },
  { pos: [ox + 177, oy - 66, cz + 195], canyonWidth: 36, wallHeight: 14, bankingDeg: 0, feature: 'bridge_deck' },
  { pos: [ox + 160, oy - 66, cz + 295], canyonWidth: 34, wallHeight: 16, bankingDeg: 0, feature: 'bridge_deck', checkpoint: true },
];

const finale = new CourseBuilder({
  x: ox + 160,
  y: oy - 66,
  z: cz + 295,
  headingDeg: 190,
  canyonWidth: 30,
  wallHeight: 20,
  bankingDeg: 0,
  feature: 'normal',
})
  .arc(-17, 170, 2, -6, {
    canyonWidth: 32,
    wallHeight: 24,
    bankingDeg: 6,
    endBankingDeg: 0,
    feature: 'normal',
  })
  .straight(160, 2, -8, {
    canyonWidth: 32,
    wallHeight: 24,
    feature: 'humpback_crest',
  })
  .straight(220, 2, -10, {
    canyonWidth: 34,
    wallHeight: 24,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .straight(320, 3, -6, {
    canyonWidth: 36,
    wallHeight: 22,
    feature: 'finish_basin',
  })
  .build();

export const MAP53_HELIX_DROP_SANCTUARY: MapDefinition = {
  id: 'map53_helix_drop_sanctuary',
  name: 'Helix Drop Sanctuary',
  subtitle: 'Expert • Overhang, Corkscrew & Skyway Crest',
  description:
    'Signature skyway test pairing an early low-overhang lift gate with a descending 360-degree inward-banked corkscrew hovering 42m above its own lower exit viaduct and a blazing crest finish.',
  playable: true,
  difficulty: 'expert',
  biome: 'skyway',
  medalsMs: {
    gold: 39500,
    silver: 46000,
    bronze: 104500,
  },
  stations: [...opener.stations, ...corkscrewAndDrop, ...finale.stations.slice(1)],
};
