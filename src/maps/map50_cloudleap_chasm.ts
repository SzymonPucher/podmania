import type { MapDefinition, TrackStationDef } from '../types';
import { CourseBuilder } from './trackCourseHelper';

/**
 * Hard Skyway Track — DROP SHORTCUT #1 (Jump-with-a-Gap Drop!).
 *
 * - `gap_ramp` launches straight along -Z from lip at (0, -12, -590) (+2.8m, 8 deg lip) across an 88m `void_gap`.
 * - Standard Route: jump straight (0 deg) onto upper `bridge_deck` landing span (0, -22..-28, -770..-865),
 *   carve the left-hand descending `cliff_shelf` loop (safe rock wall on the outer right, open cloud abyss
 *   on the inner left!) and smooth walled banked turnaround down to y=-58 onto the 38m Lower Catch `bridge_deck`.
 * - Drop Shortcut #1 (~2.5-3.2s saved): aim ~22 deg right off the `gap_ramp` lip across the open void;
 *   upper landing span is open-edged `bridge_deck` (zero side wall to bounce off!) and the 38m Lower Catch
 *   `bridge_deck` runs along the +22 deg chord (+64, -58, -745) -> (+138, -58, -930) 46m below, keeping
 *   `isAboveLowerTrack === true` all the way to touchdown with zero checkpoints skipped!
 * - Gold (3 stars) is calibrated strictly to a very good standard non-shortcut run.
 */
const stations: TrackStationDef[] = [
  { pos: [60, 4, 20], canyonWidth: 32, wallHeight: 22, bankingDeg: 0, feature: 'normal' },
  { pos: [36.2, 0, -125.2], canyonWidth: 32, wallHeight: 20, bankingDeg: 8, feature: 'normal', checkpoint: true },
  { pos: [-0.7, -4, -263.8], canyonWidth: 30, wallHeight: 16, bankingDeg: 6, feature: 'bridge_deck' },
  { pos: [-19.2, -8, -402.4], canyonWidth: 28, wallHeight: 16, bankingDeg: 0, feature: 'bridge_deck' },
  { pos: [-19.2, -10, -534.4], canyonWidth: 34, wallHeight: 16, bankingDeg: 0, feature: 'bridge_deck' },
  { pos: [-19.2, -12, -653.2], canyonWidth: 38, wallHeight: 16, bankingDeg: 0, feature: 'gap_ramp' },
  { pos: [-19.2, -12, -785.2], canyonWidth: 38, wallHeight: 16, bankingDeg: 0, feature: 'gap_ramp' },

  // 86m bottomless Void Gap (ZERO checkpoints between CP 1 and CP 2; seamless transition into open bridge_deck!)
  { pos: [-19.2, -12, -904], canyonWidth: 32, wallHeight: 16, bankingDeg: 0, feature: 'void_gap', voidGapLengthM: 121 },

  // Standard Route: open-edged skyway landing deck (zero tall right canyon wall to obstruct side drop!)
  { pos: [-19.2, -22, -1012.2], canyonWidth: 36, wallHeight: 14, bankingDeg: 0, feature: 'bridge_deck' },
  { pos: [-19.2, -28, -1148.2], canyonWidth: 34, wallHeight: 20, bankingDeg: 6, feature: 'normal' },

  // Standard Route: descending left-hand Cliffside Shelf loop (outer right = tall safe rock wall, inner left = open cloud abyss!)
  { pos: [-118.2, -34, -1234], canyonWidth: 26, wallHeight: 44, bankingDeg: -6, feature: 'cliff_shelf', shelfOpenSide: 'left' },
  { pos: [-237, -40, -1187.8], canyonWidth: 26, wallHeight: 44, bankingDeg: -6, feature: 'cliff_shelf', shelfOpenSide: 'left' },
  { pos: [-263.4, -46, -1055.8], canyonWidth: 26, wallHeight: 44, bankingDeg: -6, feature: 'cliff_shelf', shelfOpenSide: 'left' },
  { pos: [-184.2, -52, -930.4], canyonWidth: 28, wallHeight: 44, bankingDeg: -6, feature: 'cliff_shelf', shelfOpenSide: 'left' },
  // Smooth walled banked S-bend guiding cleanly onto the Lower Catch Viaduct heading +12 deg
  { pos: [-78.6, -56, -851.2], canyonWidth: 32, wallHeight: 22, bankingDeg: 10, feature: 'normal' },
  { pos: [-0.7, -58, -857.8], canyonWidth: 36, wallHeight: 20, bankingDeg: 12, feature: 'normal' },

  // Lower Catch Viaduct (y = -58, 46m below gap_ramp lip, starts directly below void_gap right edge along +12 deg chord!)
  { pos: [28.3, -58, -937], canyonWidth: 40, wallHeight: 14, bankingDeg: 0, feature: 'bridge_deck' },
  { pos: [56, -58, -1069], canyonWidth: 40, wallHeight: 14, bankingDeg: 0, feature: 'bridge_deck' },
  { pos: [83.8, -58, -1201], canyonWidth: 40, wallHeight: 14, bankingDeg: 0, feature: 'bridge_deck' },
  { pos: [111.5, -58, -1333], canyonWidth: 36, wallHeight: 16, bankingDeg: 0, feature: 'bridge_deck', checkpoint: true },
];

const tail = new CourseBuilder({
  x: 111.5,
  y: -58,
  z: -1333,
  headingDeg: 12,
  canyonWidth: 34,
  wallHeight: 20,
  bankingDeg: 0,
  feature: 'normal',
})
  .arc(-45, 330, 2, -6, {
    canyonWidth: 34,
    endWidth: 52,
    wallHeight: 24,
    bankingDeg: 12,
    endBankingDeg: 0,
    feature: 'normal',
  })
  .straight(607, 4, -6, {
    canyonWidth: 64,
    wallHeight: 22,
    feature: 'bowl_arena',
    extra: { entryOffsetFrac: -0.55, exitOffsetFrac: 0.55 },
  })
  .arc(40, 317, 2, -4, {
    canyonWidth: 36,
    wallHeight: 22,
    bankingDeg: -10,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtStart: true,
  })
  .straight(396, 3, -4, {
    canyonWidth: 36,
    wallHeight: 20,
    feature: 'finish_basin',
  })
  .build();

export const MAP50_CLOUDLEAP_CHASM: MapDefinition = {
  id: 'map50_cloudleap_chasm',
  name: 'Cloudleap Chasm',
  subtitle: 'Skyway Void Gap, Shelf & Bowl Arena',
  description:
    'High-altitude skyway canyon pairing an 88m void-gap leap above a sunken lower viaduct with a descending cliffside switchback and a sharp off-axis bowl arena.',
  playable: true,
  difficulty: 'hard',
  biome: 'skyway',
  medalsMs: {
    gold: 36000,
    silver: 42000,
    bronze: 92000,
  },
  stations: [...stations, ...tail.stations.slice(1)],
};
