/**
 * How a race against rivals is decided:
 * - `race`: first over the line after all laps.
 * - `duel`: the same, one on one.
 * - `knockout`: the last pod over the line each lap is out, until two race the final lap.
 * - `nowreck`: a wreck puts a pod out for good, rivals included.
 */
export type RaceFormat = 'race' | 'duel' | 'knockout' | 'nowreck';

export interface RaceFormatDef {
  id: RaceFormat;
  label: string;
  icon: string;
  blurb: string;
}

export const RACE_FORMATS: Record<RaceFormat, RaceFormatDef> = {
  race: {
    id: 'race',
    label: 'Race',
    icon: '🏁',
    blurb: 'First over the line after all laps.',
  },
  duel: {
    id: 'duel',
    label: 'Duel',
    icon: '⚔️',
    blurb: 'One on one. No traffic, no excuses.',
  },
  knockout: {
    id: 'knockout',
    label: 'Knockout',
    icon: '🥊',
    blurb: 'The last pod over the line each lap is out, until two race the final lap.',
  },
  nowreck: {
    id: 'nowreck',
    label: 'No wrecks',
    icon: '🛡️',
    blurb: 'One wreck and you are out. The same goes for your rivals.',
  },
};

export const RACE_FORMAT_ORDER: readonly RaceFormat[] = ['race', 'duel', 'knockout', 'nowreck'];

export function isRaceFormat(v: unknown): v is RaceFormat {
  return v === 'race' || v === 'duel' || v === 'knockout' || v === 'nowreck';
}

/** A knockout loses one pod a lap and ends with two on the final lap. */
export function knockoutLaps(racers: number): number {
  return Math.max(1, racers - 1);
}
