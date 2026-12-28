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
  // Sector 1: Left sandstone canyon curve -> 145m level sighting straight
  // CP 1 placed 35m BEFORE featSpanStart (~101m to ramp lip -> clean standstill respawn!)
  .arc(-110, 231, 3, 0, {
    canyonWidth: 28,
    wallHeight: 28,
    bankingDeg: 10,
    endBankingDeg: 0,
    feature: 'normal',
  })
  .straight(145, 1, 0, {
    canyonWidth: 28,
    wallHeight: 28,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .straight(46, 1, 0, {
    canyonWidth: 28,
    wallHeight: 28,
    feature: 'normal',
  })
  // Front-loaded Expert Sandstone Cave-Mouth Jump (~9.5s in, NO CP inside)
  .straight(502, 4, 0, {
    canyonWidth: 28,
    wallHeight: 28,
    feature: 'cave_mouth_jump',
  })
  // Sunlit desert curve into Twin Gaps Fork
  .arc(55, 330, 2, -14, {
    canyonWidth: 30,
    wallHeight: 26,
    bankingDeg: -12,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  // Split-Route Fork: Nitro/Flying Steep Uphill Void Gap vs Stock/Cooled Full-Speed Runway Gap
  .fork('fork_twin_gaps', { scaleFwd: 0.98, scaleLat: 1.32 })
  // Post-fork banked recovery curve (CP at 280m past merge)
  .arc(-60, 370, 3, -14, {
    canyonWidth: 30,
    wallHeight: 26,
    bankingDeg: 12,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  // Level-rim 10m Gully Drop-In trench (NO CP inside)
  .straight(290, 2, 0, {
    canyonWidth: 28,
    wallHeight: 28,
    feature: 'gully_dropin',
  })
  // Fast downhill sandstone finale
  .arc(50, 383, 3, -16, {
    canyonWidth: 30,
    endWidth: 34,
    wallHeight: 26,
    bankingDeg: -12,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtStep: 1,
  })
  .straight(422, 3, -10, {
    canyonWidth: 36,
    wallHeight: 24,
    feature: 'finish_basin',
  })
  .build();

export const MAP56_SUNSCORCH_NEEDLE: MapDefinition = {
  id: 'map56_sunscorch_needle',
  name: 'Sunscorch Needle Run',
  subtitle: 'Desert Cliff Portal & Twin Void Gaps',
  description:
    'Sun-baked desert gauntlet opening with a precision sandstone cave-mouth leap into a twin void-gap mod showdown and a high-speed canyon gully drop-in.',
  playable: true,
  difficulty: 'expert',
  biome: 'desert',
  medalsMs: {
    gold: 34000,
    silver: 39500,
    bronze: 90000,
  },
  stations: built.stations,
  forks: built.forks,
};
