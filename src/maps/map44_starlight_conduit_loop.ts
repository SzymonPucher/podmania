import type { MapDefinition } from '../types';
import { CourseBuilder } from './trackCourseHelper';

const built = new CourseBuilder({
  x: 0,
  y: 0,
  z: 0,
  headingDeg: 0,
  canyonWidth: 32,
  wallHeight: 26,
  bankingDeg: 0,
  feature: 'finish_basin',
})
  .straight(97, 1, 0, { canyonWidth: 32, wallHeight: 26, feature: 'normal' })
  // Sweeping 80 deg left climbing Ion Conduit Rail
  .arc(-80, 411, 4, 16, {
    canyonWidth: 34,
    wallHeight: 28,
    bankingDeg: 6,
    feature: 'ion_conduit',
  })
  // Pitch-dark 100 deg left Obsidian Trench wrapping smoothly onto +Z backstretch (total -180 deg)
  .arc(-100, 315, 4, -2, {
    canyonWidth: 26,
    wallHeight: 40,
    bankingDeg: 9,
    endBankingDeg: 0,
    feature: 'obsidian_trench',
    checkpointAtStart: true,
  })
  .straight(109, 1, 0, {
    canyonWidth: 28,
    wallHeight: 30,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  // Loop Fork #3: Flying Glide Valley vs Nitro Climbing Switchback (mirrored outward to -X)
  .fork('fork_glide_switchback', { scaleFwd: 0.9, scaleLat: 1.21, mirror: true })
  // Climbing Starlight Wallride Bowl (CP at 205m past merge)
  .arc(-90, 248, 2, 8, {
    canyonWidth: 34,
    wallHeight: 30,
    bankingDeg: 20,
    endBankingDeg: 10,
    feature: 'wallride_bowl',
    checkpointAtEnd: true,
  })
  .closeLoopTo(0, 0, 0, -360, 3, {
    canyonWidth: 32,
    wallHeight: 26,
    bankingDeg: 12,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
    tangentScale: 0.72,
  })
  .build();

export const MAP44_STARLIGHT_CONDUIT_LOOP: MapDefinition = {
  id: 'map44_starlight_conduit_loop',
  name: 'Starlight Conduit Circuit',
  subtitle: '3-Lap Ion, Obsidian & Split Loop',
  description:
    'Counter-clockwise midnight circuit uniting a climbing 500 km/h ion rail, pitch-dark obsidian trench, and a per-lap Flying glide-valley versus Nitro switchback duel.',
  playable: true,
  difficulty: 'hard',
  biome: 'starlight',
  isLoop: true,
  laps: 3,
  medalsMs: {
    gold: 100000,
    silver: 116000,
    bronze: 255000,
  },
  stations: built.stations,
  forks: built.forks,
};
