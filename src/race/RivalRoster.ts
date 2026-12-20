import type { PodModificationId } from '../types';

/** Opponent pod body styles (see RivalPodModel). */
export type RivalModelId =
  | 'dart'
  | 'hauler'
  | 'lancer'
  | 'coldframe'
  | 'classic'
  | 'warden'
  | 'manta'
  | 'spectre'
  | 'crownline';

export type RivalId =
  | 'juno'
  | 'brakka'
  | 'vex'
  | 'ilsa'
  | 'oro'
  | 'rook'
  | 'dusk'
  | 'nyx'
  | 'sable'
  | 'tamsin'
  | 'kade'
  | 'ossa';

/** How a rival drives. All values are 0..1 unless noted. */
export interface RivalTraits {
  /** Corner-speed multiplier on the racing line (about 0.92..1.0). */
  pace: number;
  /** Overtaking eagerness: earlier, tighter passes. */
  aggression: number;
  /** Blocking a faster pod behind (one move per straight). */
  defending: number;
  /** Fewer mistakes (late braking, wobbles, missed flares). */
  consistency: number;
  /** Engine heat (%) the rival is willing to run up to. */
  heatCeiling: number;
  /** Chance of a perfect engines-off flare landing (vector boost). */
  landingSkill: number;
  /** Appetite for risky fork routes. */
  risk: number;
  /** How readily a nitro rival lights the boost. */
  nitroEagerness: number;
  /** Steering look-ahead multiplier (higher = smoother, later turn-in). */
  lookAhead: number;
}

export interface RivalLines {
  start: string[];
  /** Said when this rival passes the player. */
  pass: string[];
  /** Said when the player passes this rival. */
  passed: string[];
  wreck: string[];
  /** Said when the rival lights the nitro / dumps coolant / makes a big jump. */
  signature: string[];
  /** Said when the rival wins the race. */
  win: string[];
  /** Said when the rival is knocked out of a knockout race. */
  out: string[];
}

export interface RivalDef {
  id: RivalId;
  name: string;
  /** Three-letter tag for the position tower. */
  tag: string;
  title: string;
  bio: string;
  model: RivalModelId;
  /** Pod modification; 'adaptive' rivals take the mod each event gives them. */
  mod: PodModificationId | 'adaptive';
  primary: number;
  accent: number;
  /** Engine glow / binder colour. */
  glow: number;
  traits: RivalTraits;
  lines: RivalLines;
}

export const RIVALS: Record<RivalId, RivalDef> = {
  juno: {
    id: 'juno',
    name: 'Juno Pike',
    tag: 'JUN',
    title: 'The Prodigy',
    bio: 'Sixteen, fearless and the fastest starter on the frontier. Runs a featherweight Dart with oversized nitro bottles.',
    model: 'dart',
    mod: 'nitro',
    primary: 0xd946ef,
    accent: 0x22d3ee,
    glow: 0x67e8f9,
    traits: {
      pace: 0.968,
      aggression: 0.7,
      defending: 0.3,
      consistency: 0.72,
      heatCeiling: 92,
      landingSkill: 0.7,
      risk: 0.65,
      nitroEagerness: 0.9,
      lookAhead: 0.95,
    },
    lines: {
      start: ['Race you to the first turn, rookie!', "Let's make some noise!"],
      pass: ['Catch me if you can!', 'Bye-bye!', 'Too slow, Dustveil!'],
      passed: ['Okay, okay. Nice move.', 'Hey! I was using that line!'],
      wreck: ['Ow. Totally meant to do that.', 'Note to self: brake sometimes.'],
      signature: ['Hit it!', 'Bottles open!'],
      win: ['Told you I was fast!'],
      out: ['Knocked out? Already?', 'Aw, I was just getting started!'],
    },
  },
  brakka: {
    id: 'brakka',
    name: 'Brakka Thul',
    tag: 'BRK',
    title: 'Old Iron',
    bio: 'Forty years hauling ore through the canyons. His stock Hauler never misses a landing and never leaves a door open.',
    model: 'hauler',
    mod: 'none',
    primary: 0xb45309,
    accent: 0x3f3f46,
    glow: 0xfbbf24,
    traits: {
      pace: 0.958,
      aggression: 0.35,
      defending: 0.85,
      consistency: 0.92,
      heatCeiling: 88,
      landingSkill: 0.95,
      risk: 0.35,
      nitroEagerness: 0,
      lookAhead: 1.06,
    },
    lines: {
      start: ["Easy on the throttle, kid. It's a long race."],
      pass: ['Patience pays.', 'Watch the landing. Learn something.'],
      passed: ['Hmph. Clean pass.', 'Enjoy the view while it lasts.'],
      wreck: ['Forty years and the canyon still bites.'],
      signature: ['Engines off... and down.', 'That is how you land.'],
      win: ['Old iron still rolls.'],
      out: ['Out, is it? Good. My back hurts.', 'Somebody put the kettle on.'],
    },
  },
  vex: {
    id: 'vex',
    name: 'Vex Corran',
    tag: 'VEX',
    title: 'The Hothead',
    bio: 'Dustveil Gorge champion two seasons running and loud about it. Burns nitro on every straight and his engines glow red all race.',
    model: 'lancer',
    mod: 'nitro',
    primary: 0xdc2626,
    accent: 0x18181b,
    glow: 0xf97316,
    traits: {
      pace: 0.978,
      aggression: 0.95,
      defending: 0.6,
      consistency: 0.68,
      heatCeiling: 97,
      landingSkill: 0.75,
      risk: 0.8,
      nitroEagerness: 1,
      lookAhead: 0.92,
    },
    lines: {
      start: ['Stay out of my mirrors, stray.', 'Dust them all.'],
      pass: ['Out of my way, stray!', 'Too slow!', 'Eat my exhaust!'],
      passed: ['You got lucky.', "That's my line!", 'Enjoy it while it lasts.'],
      wreck: ['This pod is junk!', '...Not a word.'],
      signature: ['Burn!', 'Full nitro!'],
      win: ['Never doubt the Corran.'],
      out: ['The timing is wrong. Check it again!', 'Who made these rules?'],
    },
  },
  ilsa: {
    id: 'ilsa',
    name: 'Ilsa Marrow',
    tag: 'ILS',
    title: 'The Engineer',
    bio: 'Designs her own coolant loops and treats engine heat like money. Her Coldframe runs flat out across ground that cooks everyone else.',
    model: 'coldframe',
    mod: 'cooled',
    primary: 0xe0f2fe,
    accent: 0x0d9488,
    glow: 0x5eead4,
    traits: {
      pace: 0.986,
      aggression: 0.5,
      defending: 0.55,
      consistency: 0.95,
      heatCeiling: 93,
      landingSkill: 0.86,
      risk: 0.45,
      nitroEagerness: 0,
      lookAhead: 1,
    },
    lines: {
      start: ['Heat is a budget. Spend it well.'],
      pass: ["Your engines are glowing. Mine aren't.", 'Efficient.'],
      passed: ['Interesting gamble.', 'Noted.'],
      wreck: ['Miscalculated.'],
      signature: ['Coolant on.', 'Running cold.'],
      win: ['Exactly as planned.'],
      out: ['Eliminated. I will check the data.', 'A costly lap.'],
    },
  },
  oro: {
    id: 'oro',
    name: 'Oro Vantis',
    tag: 'ORO',
    title: 'The Old Champion',
    bio: "Mags Orrin's great rival, three Crowns ago. Slower now, but he has not wrecked a pod in eleven seasons.",
    model: 'classic',
    mod: 'cooled',
    primary: 0x1e3a8a,
    accent: 0xca8a04,
    glow: 0xfde68a,
    traits: {
      pace: 0.962,
      aggression: 0.3,
      defending: 0.6,
      consistency: 0.98,
      heatCeiling: 86,
      landingSkill: 0.9,
      risk: 0.2,
      nitroEagerness: 0,
      lookAhead: 1.1,
    },
    lines: {
      start: ['Old engines, old tricks. Mind them.'],
      pass: ['Still got it.', 'Steady wins.'],
      passed: ['Mags taught you well.', 'Go on, then.'],
      wreck: ['The canyon remembers everyone.'],
      signature: ['Easy does it.'],
      win: ['One more for the old man.'],
      out: ['That is me done. Well raced, all.', 'Time for an old man to sit down.'],
    },
  },
  rook: {
    id: 'rook',
    name: 'Rook Halden',
    tag: 'ROK',
    title: 'The Wingman',
    bio: "Vantorre Works' number two. His job is not to win: it is to make sure Sable does, and he blocks like a canyon wall.",
    model: 'warden',
    mod: 'none',
    primary: 0x4b5563,
    accent: 0xf97316,
    glow: 0xfb923c,
    traits: {
      pace: 0.966,
      aggression: 0.6,
      defending: 1,
      consistency: 0.88,
      heatCeiling: 90,
      landingSkill: 0.9,
      risk: 0.3,
      nitroEagerness: 0,
      lookAhead: 1.02,
    },
    lines: {
      start: ['Nobody passes the Crown on my watch.'],
      pass: ['Wall is closed.', 'Back in line.'],
      passed: ["Won't happen twice.", "Sable won't like that."],
      wreck: ["Pod's down. Sable, you're on your own."],
      signature: ['Door shut.'],
      win: ['For Vantorre.'],
      out: ['Out. Somebody else hold the wall.', 'Orders did not cover this.'],
    },
  },
  dusk: {
    id: 'dusk',
    name: 'Dusk Teral',
    tag: 'DSK',
    title: 'The Showboat',
    bio: 'Holo-feed celebrity with flying engines and a fan club. Never lifts over a jump, sometimes forgets the corner after it.',
    model: 'manta',
    mod: 'flying',
    primary: 0x7c3aed,
    accent: 0xfacc15,
    glow: 0xc4b5fd,
    traits: {
      pace: 0.966,
      aggression: 0.75,
      defending: 0.4,
      consistency: 0.7,
      heatCeiling: 93,
      landingSkill: 0.6,
      risk: 0.85,
      nitroEagerness: 0,
      lookAhead: 0.97,
    },
    lines: {
      start: ['Cameras on me, please.'],
      pass: ['Did you see that air?', 'Style points!'],
      passed: ['Flashy. I like it.', 'Rude!'],
      wreck: ['That landing was art.', 'Worth it.'],
      signature: ['Look at me fly!', 'Wings out!'],
      win: ['And the crowd goes wild!'],
      out: ['Cut the cameras!', 'They will edit that out, right?'],
    },
  },
  nyx: {
    id: 'nyx',
    name: 'Nyx',
    tag: 'NYX',
    title: 'The Ghost',
    bio: 'An unmarked black pod with no team and no sponsor. Rumour says the pilot once built the Crownline for Vantorre Works.',
    model: 'spectre',
    mod: 'flying',
    primary: 0x0a0a0a,
    accent: 0x84cc16,
    glow: 0xa3e635,
    traits: {
      pace: 0.99,
      aggression: 0.8,
      defending: 0.5,
      consistency: 0.92,
      heatCeiling: 94,
      landingSkill: 0.95,
      risk: 0.95,
      nitroEagerness: 0,
      lookAhead: 0.98,
    },
    lines: {
      start: ['...', 'Remember Crownfall.'],
      pass: ['Ghosted.', 'You hesitated.'],
      passed: ['Good. Keep that.', 'Faster.'],
      wreck: ['Again.'],
      signature: ['...'],
      win: ['Not you. Not yet.'],
      out: ['...', 'Show me how it ends.'],
    },
  },
  sable: {
    id: 'sable',
    name: 'Sable Vantorre',
    tag: 'SAB',
    title: 'The Champion',
    bio: 'Three-time Canyon Crown winner and heir to Vantorre Works. Her Crownline is the most expensive pod ever built, and she fits it for every track.',
    model: 'crownline',
    mod: 'adaptive',
    primary: 0x111111,
    accent: 0xd4af37,
    glow: 0xfde047,
    traits: {
      pace: 1,
      aggression: 0.8,
      defending: 0.8,
      consistency: 0.96,
      heatCeiling: 94,
      landingSkill: 0.95,
      risk: 0.6,
      nitroEagerness: 0.8,
      lookAhead: 0.98,
    },
    lines: {
      start: ['Welcome to my circuit.', 'The Crown is not for sale. Unlike your team.'],
      pass: ['Know your place.', 'This is what money buys.'],
      passed: ['Cute.', "Enjoy it. It won't last."],
      wreck: ['...Impossible.'],
      signature: ['Crownline, full power.'],
      win: ['The Crown stays home.'],
      out: ['Run that lap again.', '...This changes nothing.'],
    },
  },
  tamsin: {
    id: 'tamsin',
    name: 'Tamsin Vey',
    tag: 'TAM',
    title: 'Journeyman',
    bio: 'Races every event on the calendar, wins almost none and has the best-kept cooled pod in the paddock.',
    model: 'coldframe',
    mod: 'cooled',
    primary: 0x38bdf8,
    accent: 0xf8fafc,
    glow: 0xbae6fd,
    traits: {
      pace: 0.938,
      aggression: 0.3,
      defending: 0.3,
      consistency: 0.86,
      heatCeiling: 87,
      landingSkill: 0.7,
      risk: 0.3,
      nitroEagerness: 0,
      lookAhead: 1.06,
    },
    lines: {
      start: ['Good luck out there!'],
      pass: ['Coming through!'],
      passed: ["Go get 'em."],
      wreck: ['Oops.'],
      signature: ['Cooling down.'],
      win: ['Wait, I won?'],
      out: ['Well, that was fun!', 'Out again. I will get the snacks.'],
    },
  },
  kade: {
    id: 'kade',
    name: 'Kade Rourke',
    tag: 'KDE',
    title: 'Wildcard',
    bio: 'Scrapyard kid with a borrowed Lancer and no brakes worth mentioning.',
    model: 'lancer',
    mod: 'nitro',
    primary: 0x84cc16,
    accent: 0x0f172a,
    glow: 0xbef264,
    traits: {
      pace: 0.942,
      aggression: 0.85,
      defending: 0.4,
      consistency: 0.6,
      heatCeiling: 96,
      landingSkill: 0.55,
      risk: 0.85,
      nitroEagerness: 0.95,
      lookAhead: 0.94,
    },
    lines: {
      start: ['Full send!'],
      pass: ['Yeeeah!'],
      passed: ['No fair!'],
      wreck: ['Worth it!'],
      signature: ['Boost!'],
      win: ['Full send pays!'],
      out: ['Nooo, one more lap!', 'I had them! I totally had them!'],
    },
  },
  ossa: {
    id: 'ossa',
    name: 'Ossa Fenn',
    tag: 'OSA',
    title: 'Dune Hauler',
    bio: 'A desert courier who races on weekends. Slow, steady and very hard to shake off a landing.',
    model: 'hauler',
    mod: 'none',
    primary: 0xd6b679,
    accent: 0x78350f,
    glow: 0xfde68a,
    traits: {
      pace: 0.932,
      aggression: 0.25,
      defending: 0.5,
      consistency: 0.88,
      heatCeiling: 86,
      landingSkill: 0.85,
      risk: 0.25,
      nitroEagerness: 0,
      lookAhead: 1.08,
    },
    lines: {
      start: ['Slow and steady.'],
      pass: ['Pardon me.'],
      passed: ['Go on through.'],
      wreck: ['Sand in the intakes.'],
      signature: ['Smooth landing.'],
      win: ['Steady does it.'],
      out: ['Too slow today.', 'I will watch from the shade.'],
    },
  },
};

export const RIVAL_IDS = Object.keys(RIVALS) as RivalId[];

export function getRival(id: RivalId): RivalDef {
  return RIVALS[id];
}

/** Difficulty tiers for AI races, picked in Options on the main menu. */
export type AiDifficulty = 'easy' | 'medium' | 'hard';

/** Tiers in the order the Options screen lists them. */
export const AI_DIFFICULTY_ORDER: readonly AiDifficulty[] = ['easy', 'medium', 'hard'];

/** Used until the player picks another tier in Options. */
export const DEFAULT_AI_DIFFICULTY: AiDifficulty = 'hard';

export function isAiDifficulty(v: unknown): v is AiDifficulty {
  return v === 'easy' || v === 'medium' || v === 'hard';
}

export interface AiDifficultyDef {
  id: AiDifficulty;
  label: string;
  blurb: string;
  /** Multiplier on every rival's pace: corner speeds and, below Hard, straight-line cruise speed. */
  paceMul: number;
  /** Highest forward throttle rivals use (0..1). */
  throttleCap: number;
  /** Multiplier on mistake rates. */
  mistakeMul: number;
  /** Largest catch-up slow-down for rivals ahead of the player (fraction of pace). */
  maxEase: number;
  /** Largest catch-up push for rivals behind the player. */
  maxPush: number;
}

export const AI_DIFFICULTIES: Record<AiDifficulty, AiDifficultyDef> = {
  easy: {
    id: 'easy',
    label: 'Easy',
    blurb: 'Forgiving rivals that make mistakes and wait for you.',
    paceMul: 0.72,
    throttleCap: 0.88,
    mistakeMul: 1.7,
    maxEase: 0.08,
    maxPush: 0.015,
  },
  medium: {
    id: 'medium',
    label: 'Medium',
    blurb: 'A real race. Rivals use their mods well and rarely give gifts.',
    paceMul: 0.86,
    throttleCap: 0.96,
    mistakeMul: 1,
    maxEase: 0.04,
    maxPush: 0.025,
  },
  hard: {
    id: 'hard',
    label: 'Hard',
    blurb: 'Flat-out rivals: every flare, every boost, and almost no catch-up.',
    paceMul: 1,
    throttleCap: 1,
    mistakeMul: 0.5,
    maxEase: 0.015,
    maxPush: 0.02,
  },
};

function colorLuminance(rgb: number): number {
  const r = ((rgb >> 16) & 0xff) / 255;
  const g = ((rgb >> 8) & 0xff) / 255;
  const b = (rgb & 0xff) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Formats a 24-bit colour as `#rrggbb`. */
export function hexColor(rgb: number): string {
  return `#${(rgb & 0xffffff).toString(16).padStart(6, '0')}`;
}

/** Readable UI accent for a rival on dark surfaces (falls back to `accent` for near-black hulls). */
export function rivalUiColor(def: RivalDef): string {
  return hexColor(colorLuminance(def.primary) < 0.08 ? def.accent : def.primary);
}

/** High-contrast foreground colour (`#0f172a` or `#f8fafc`) for text placed on a hex background. */
export function contrastTextForHex(hex: string): string {
  const n = Number.parseInt(hex.replace('#', ''), 16);
  if (!Number.isFinite(n)) return '#f8fafc';
  return colorLuminance(n) > 0.55 ? '#0f172a' : '#f8fafc';
}

/** Resolves a rival's pod modification for a race (adaptive rivals default to nitro). */
export function resolveRivalMod(def: RivalDef, override?: PodModificationId): PodModificationId {
  return override ?? (def.mod === 'adaptive' ? 'nitro' : def.mod);
}
