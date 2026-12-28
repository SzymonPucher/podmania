import type { MapDefinition } from '../types';
import { CourseBuilder } from './trackCourseHelper';

const built = new CourseBuilder({
  x: 0,
  y: 0,
  z: 20,
  headingDeg: 0,
  canyonWidth: 32,
  wallHeight: 26,
  bankingDeg: 0,
  feature: 'normal',
})
  // Accelerating right bend into Wreckage Debris Field V2
  .arc(35, 257, 2, -8, {
    canyonWidth: 32,
    wallHeight: 26,
    bankingDeg: -10,
    endBankingDeg: 0,
    feature: 'normal',
  })
  .arc(-20, 585, 5, -10, {
    canyonWidth: 34,
    wallHeight: 26,
    feature: 'debris_field_slalom',
  })
  .straight(129, 1, 0, {
    canyonWidth: 30,
    wallHeight: 26,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  // Risk-Reward Fork: Crimson Acid Trench Cut (gully + hazard_pit + off_camber) vs Lime Safe Water Road
  .fork('fork_hazard_cut', { scaleFwd: 0.87, scaleLat: 1.17 })
  // Post-fork sweeping bend (CP at 260m past merge)
  .arc(-60, 304, 2, -8, {
    canyonWidth: 32,
    wallHeight: 26,
    bankingDeg: 12,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  // Steep 20m-walled Chicane Apron
  .straight(445, 4, -6, {
    canyonWidth: 32,
    wallHeight: 20,
    feature: 'chicane_apron',
    checkpointAtEnd: true,
  })
  // Crisp banked badlands S-finale
  .arc(75, 304, 3, -8, {
    canyonWidth: 30,
    wallHeight: 26,
    bankingDeg: -14,
    feature: 'normal',
  })
  .arc(-50, 269, 2, -6, {
    canyonWidth: 32,
    wallHeight: 26,
    bankingDeg: 12,
    endBankingDeg: 0,
    feature: 'normal',
    checkpointAtEnd: true,
  })
  .straight(351, 3, -4, {
    canyonWidth: 34,
    wallHeight: 24,
    feature: 'finish_basin',
  })
  .build();

export const MAP51_ACID_TRENCH_RISK_RUN: MapDefinition = {
  id: 'map51_acid_trench_risk_run',
  name: 'Acid Trench Risk-Run',
  subtitle: 'Wreckage Slalom, Acid Split & Chicane',
  description:
    'Relentless badlands agility course chaining five turbine-wreckage weaves, a crimson acid-trench risk-reward fork, and a sheer 20m-walled S-chicane.',
  playable: true,
  difficulty: 'hard',
  biome: 'badlands',
  medalsMs: {
    gold: 36500,
    silver: 42500,
    bronze: 93000,
  },
  stations: built.stations,
  forks: built.forks,
};
