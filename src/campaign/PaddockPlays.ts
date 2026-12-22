import type { AiRaceEntry } from '../race/AiRaceManager';
import { mergeRivalModifiers, type RivalModifiers } from '../race/RivalModifiers';
import type { RivalId } from '../race/RivalRoster';
import type { CampaignEvent, CampaignSpeaker } from './CampaignData';
import { t } from '../i18n';

export type PaddockPlayKind = 'morale' | 'sabotage' | 'paddock' | 'allies';

export interface PaddockStoryLine {
  speaker: CampaignSpeaker | 'narrator';
  text: string;
}

export interface PaddockApproach {
  id: string;
  /** Short button label when a play offers multiple angles (e.g. "Rile him up"). */
  label: string;
  /** Plain-English summary of what happens on track. */
  effectSummary: string;
  /** Dialogue lines playing out the player's chosen angle. */
  lines: PaddockStoryLine[];
  /** Targeted rival modifiers. */
  targets?: Partial<Record<RivalId, RivalModifiers>>;
  /** Modifier applied to every rival in the event. */
  fieldModifier?: RivalModifiers;
  /** Optional 0-based grid slot for the player (0 = pole, 1 = P2, etc.). */
  playerGridSlot?: number;
  /** Optional rivals pushed to the back of the starting grid. */
  gridMoveToBack?: RivalId[];
  /** Reactive post-race outro line if the player wins with this play armed. */
  outroWinLine?: PaddockStoryLine;
}

export interface PaddockPlayDef {
  id: string;
  kind: PaddockPlayKind;
  icon: string;
  title: string;
  /** Short target tag shown on the collapsed play card. */
  targetLabel: string;
  /** Quick hook shown before arming. */
  teaser: string;
  /** Opening lines setting the paddock scene. */
  setup: PaddockStoryLine[];
  /** One approach for single-angle plays, or two interactive punchlines to choose between. */
  approaches: PaddockApproach[];
}

export interface EventPaddockConfig {
  /** Mags' contextual line introducing the paddock options for this event. */
  paddockIntro: string;
  /** When set, no plays are offered (used for cx08 "No Excuses"). */
  lockedNote?: string;
  plays: PaddockPlayDef[];
}

export interface ArmedPaddockPlay {
  play: PaddockPlayDef;
  approach: PaddockApproach;
}

export interface ResolvedEventPaddock {
  rivals: AiRaceEntry[];
  playerGridSlot?: number;
  grid?: RivalId[];
  rivalBadges: Map<RivalId, string[]>;
  activePlays: ArmedPaddockPlay[];
}

export const PLAY_KIND_META: Record<PaddockPlayKind, { label: string; tone: string }> = {
  morale: { label: 'Mind Game', tone: 'morale' },
  sabotage: { label: 'Pod Sabotage', tone: 'sabotage' },
  paddock: { label: 'Grid Scheme', tone: 'paddock' },
  allies: { label: 'Paddock Pact', tone: 'allies' },
};

const EVENT_PADDOCK: Record<string, EventPaddockConfig> = {
  // ============================================================================================
  // ACT I · DUST ROOKIES
  // ============================================================================================
  cc01: {
    paddockIntro:
      'Welcome to the real paddock, kid. Every pilot out there runs flat-out — if you want a fairer fight, pick a play or stack all three.',
    plays: [
      {
        id: 'cc01_vex_inspect',
        kind: 'morale',
        icon: '🗣️',
        title: 'Loud Tech Inspection',
        targetLabel: 'Vex Corran',
        teaser: 'Get inside Vex\'s head while the scrutineer checks his Lancer.',
        setup: [
          { speaker: 'narrator', text: 'Ten minutes before grid call. Vex is polishing his nose cone beside tech inspection.' },
          { speaker: 'mags', text: 'That Lancer has a loud mouth and a louder pilot. How do you want to rattle him?' },
        ],
        approaches: [
          {
            id: 'rile',
            label: 'Mock his rattling engine',
            effectSummary: 'Vex tilts hard: burns nitro too early, pushes past his heat limit, and late-brakes into corners.',
            lines: [
              { speaker: 'mags', text: 'Hey, inspector — is a Lancer supposed to rattle like a bucket of ore at idle, or is that just Vex?' },
              { speaker: 'vex', text: 'It is NOT rattling! That is high-compression tuning, you fossil! I will lap your stray before Turn 3!' },
              { speaker: 'narrator', text: 'Vex stomps back to his cockpit, muttering and cranking his fuel mixture way too rich.' },
            ],
            targets: {
              vex: {
                paceMul: 0.93,
                mistakeMul: 2.2,
                traitDeltas: { consistency: -0.32, heatCeiling: 3, aggression: 0.05, landingSkill: -0.25 },
                barks: {
                  start: 'Not rattling! I will show that old mechanic—',
                  overheat: 'AGH! Why is my port turbine cooking on lap one?!',
                  wreck: 'Bucket of ore?! This pod is— GAH!',
                },
                badges: ['🔥 Rattled'],
              },
            },
            outroWinLine: {
              speaker: 'vex',
              text: 'There was NOTHING wrong with my idle! Stop smirking, Orrin!',
            },
          },
          {
            id: 'spook',
            label: 'Praise Juno within earshot',
            effectSummary: 'Vex overthinks his lines and lifts early; Juno gets giddy and makes sloppy mistakes.',
            lines: [
              { speaker: 'mags', text: 'Shame Vex is past his peak. Everyone in Dustveil says Juno Pike is the real desert prodigy now.' },
              { speaker: 'juno', text: 'Wait — really?! Dustveil talks about me?! Oh man, I have to wave to the stands!' },
              { speaker: 'vex', text: '...Who said that? Give me names.' },
            ],
            targets: {
              vex: {
                paceMul: 0.91,
                mistakeMul: 1.8,
                traitDeltas: { heatCeiling: -10, risk: -0.45, consistency: -0.2 },
                barks: {
                  start: 'Past my peak? Nobody even knows who Juno is...',
                  passed: 'Wait — how did the stray carry that much speed?!',
                },
                badges: ['😟 Second-Guessing'],
              },
              juno: {
                paceMul: 0.93,
                mistakeMul: 2.0,
                traitDeltas: { consistency: -0.25, landingSkill: -0.25 },
                barks: {
                  start: 'Hi Dustveil! Watch this first corner— WHOA!',
                },
                badges: ['🤩 Distracted'],
              },
            },
            outroWinLine: {
              speaker: 'juno',
              text: 'Okay, I waved twice and missed an apex, but you are STILL awesome!',
            },
          },
        ],
      },
      {
        id: 'cc01_salt_scoops',
        kind: 'sabotage',
        icon: '🧂',
        title: 'Saltglass in the Scoops',
        targetLabel: 'Vex & Juno',
        teaser: 'Dust the two fastest nitro pods with flaky brine-crust while nobody watches.',
        setup: [
          { speaker: 'narrator', text: 'Juno is signing autographs by the salt pans; Vex is arguing with a fuel clerk.' },
          { speaker: 'mags', text: 'Salt crust never breaks an engine — just makes the cooling louvers wheeze like mine do on stairs.' },
        ],
        approaches: [
          {
            id: 'brine',
            label: 'Pack their cooling louvers',
            effectSummary: 'Vex and Juno start at 42% heat with +22% heat buildup and 60% nitro tank capacity.',
            lines: [
              { speaker: 'narrator', text: 'Two quick scoops of flaky Saltglass brine disappear cleanly into their intake grates.' },
              { speaker: 'mags', text: 'Nothing permanent. Just enough to make them taste the flats at 350 km/h.' },
            ],
            targets: {
              vex: {
                startHeat: 42,
                paceMul: 0.92,
                condition: { heatRateMult: 1.24, tankCapFrac: 0.6 },
                barks: {
                  tank_low: 'Already dry?! My bottles are barely warm—',
                  overheat: 'Salt in my intakes?! ORRIIIN!',
                },
                badges: ['🧂 Salted Vents'],
              },
              juno: {
                startHeat: 42,
                paceMul: 0.92,
                condition: { heatRateMult: 1.22, tankCapFrac: 0.6 },
                barks: {
                  start: 'Whoa, why do my turbines smell like warm pretzels?!',
                  tank_low: 'Hey, my nitro ran out super fast!',
                },
                badges: ['🧂 Salted Vents'],
              },
            },
            outroWinLine: {
              speaker: 'juno',
              text: 'Wait... why is there half a salt shaker inside my cowling?',
            },
          },
        ],
      },
      {
        id: 'cc01_old_marshal',
        kind: 'paddock',
        icon: '📋',
        title: 'Mags\' Old Pit Marshal',
        targetLabel: 'Whole Grid · You → P2',
        teaser: 'An old friend from Mags\' racing days "accidentally" flips the starting sheet.',
        setup: [
          { speaker: 'narrator', text: 'A silver-haired starter marshal grins as Mags walks up holding two steaming mugs.' },
          { speaker: 'mags', text: 'Still owe me for pulling your pod out of that canyon in \'12, Hal. Fancy misreading a clipboard?' },
        ],
        approaches: [
          {
            id: 'flip_grid',
            label: 'Flip the grid sheet',
            effectSummary: 'You start P2 on the front row; the startled pack stalls +1.6 s on GO and cruises slower.',
            lines: [
              { speaker: 'narrator', text: 'Hal whistles innocently, flips the grid roster upside down, and waves you straight to Row 1.' },
              { speaker: 'mags', text: 'Clean air off the line, kid. Don\'t look back — they will be busy yelling at Hal.' },
            ],
            playerGridSlot: 1,
            fieldModifier: {
              paceMul: 0.86,
              throttleCap: 0.92,
              mistakeMul: 1.6,
              startDelaySec: 1.6,
              barks: {
                start: 'Wait — why is the Dustveil rookie on the front row?!',
              },
              badges: ['⏱️ Confused Grid'],
            },
            outroWinLine: {
              speaker: 'mags',
              text: 'Remind me to buy Hal a better clipboard. Or never buy him one at all.',
            },
          },
        ],
      },
    ],
  },

  cc02: {
    paddockIntro:
      'Hoodoo Wash bites anyone who gets cocky in the narrow slits. A little pride goes a long way here.',
    plays: [
      {
        id: 'cc02_gauntlet_dare',
        kind: 'morale',
        icon: '🔥',
        title: 'The Gauntlet Dare',
        targetLabel: 'Vex & Kade',
        teaser: 'Spark a pride war over who really owns the Hurdle Gauntlet.',
        setup: [
          { speaker: 'narrator', text: 'Kade is bragging to three pit hands while Vex scowls ten paces away.' },
          { speaker: 'mags', text: 'Two nitro hotheads and one narrow rock corridor. Care to drop a match?' },
        ],
        approaches: [
          {
            id: 'dare_both',
            label: 'Pit Vex against Kade',
            effectSummary: 'Vex and Kade overdrive side-by-side: wild aggression, heavy mistakes, and cooked engines.',
            lines: [
              { speaker: 'mags', text: 'Hear that, Vex? Scrapyard kid says you lift in the gauntlet like a tourist.' },
              { speaker: 'kade', text: 'I didn\'t— wait, actually yeah! I NEVER lift! Full send, baby!' },
              { speaker: 'vex', text: 'You borrow a Lancer for one weekend and talk to ME?! Stay out of my wash!' },
            ],
            targets: {
              vex: {
                paceMul: 0.91,
                mistakeMul: 2.3,
                traitDeltas: { aggression: 0.05, risk: 0.2, consistency: -0.35, heatCeiling: 3 },
                barks: {
                  start: 'I will bury that scrapyard kid in the first wash!',
                  overheat: 'Get off my tail, Kade! Your wash is cooking me!',
                },
                badges: ['💢 Feuding'],
              },
              kade: {
                paceMul: 0.9,
                mistakeMul: 2.5,
                traitDeltas: { aggression: 0.15, risk: 0.15, consistency: -0.35, heatCeiling: 4 },
                barks: {
                  start: 'Outta the way, Vex! I called dibs on the gauntlet!',
                  wreck: 'OKAY MAYBE I SHOULD HAVE LIFTED! WORTH IT!',
                },
                badges: ['💢 Feuding'],
              },
            },
            outroWinLine: {
              speaker: 'kade',
              text: 'Did you see Vex\'s face in the scree?! Worth finishing behind you, honestly.',
            },
          },
          {
            id: 'scare_gauntlet',
            label: 'Rumor a fresh rockslide',
            effectSummary: 'Vex, Juno, and Kade lose nerve and detour onto the longer safe bypass.',
            lines: [
              { speaker: 'mags', text: 'Heard the dawn patrol cleared a fresh boulder collapse in the third hurdle slit. Half-blocked.' },
              { speaker: 'juno', text: 'Wait, a rockslide?! Nope! Fords for me today!' },
              { speaker: 'vex', text: '...Fine. I will check it on Lap 1. Carefully.' },
            ],
            targets: {
              vex: {
                paceMul: 0.91,
                traitDeltas: { risk: -0.75, consistency: -0.15 },
                barks: { passed: 'Hold on — there is no rockslide in there?!' },
                badges: ['⚠️ Spooked'],
              },
              juno: {
                paceMul: 0.92,
                traitDeltas: { risk: -0.65 },
                badges: ['⚠️ Spooked'],
              },
              kade: {
                paceMul: 0.92,
                traitDeltas: { risk: -0.7 },
                badges: ['⚠️ Spooked'],
              },
            },
            outroWinLine: {
              speaker: 'vex',
              text: 'That gauntlet was spotless. One of these days, Orrin...',
            },
          },
        ],
      },
      {
        id: 'cc02_hauler_prank',
        kind: 'sabotage',
        icon: '☕',
        title: 'Decaf & Scrap Iron',
        targetLabel: 'Brakka & Ossa',
        teaser: 'Play a gentle prank on the two unstoppable stock Haulers.',
        setup: [
          { speaker: 'narrator', text: 'Brakka sets down his legendary dented coffee thermos beside Ossa\'s freight pod.' },
          { speaker: 'mags', text: 'Brakka is a good man, so we don\'t break his pod. We just... soften his morning.' },
        ],
        approaches: [
          {
            id: 'decaf',
            label: 'Swap Brakka\'s coffee for chamomile',
            effectSummary: 'Brakka gets drowsy: misses landing flares, stops blocking, and runs softer pace.',
            lines: [
              { speaker: 'narrator', text: 'You quietly pour out the black canyon-tar espresso and refill his thermos with floral tea.' },
              { speaker: 'brakka', text: '*sip* ...Hm. Floral. Must be the desert air.' },
              { speaker: 'mags', text: 'Give him ten minutes. He will be yawning over the whoops.' },
            ],
            targets: {
              brakka: {
                paceMul: 0.89,
                mistakeMul: 2.0,
                startDelaySec: 1.2,
                traitDeltas: { landingSkill: -0.55, defending: -0.55, consistency: -0.2 },
                barks: {
                  start: '*yawn* ...Wait, did the lights go green already?',
                  passed: 'Hmph. What weak brew did they put in my thermos...',
                },
                badges: ['🍵 Decaffeinated'],
              },
              ossa: {
                paceMul: 0.9,
                condition: { weightScale: 0.93 },
                badges: ['⚖️ Heavy Load'],
              },
            },
            outroWinLine: {
              speaker: 'brakka',
              text: 'Good race, kid. Also, if you touched my thermos, I am drinking yours next round.',
            },
          },
          {
            id: 'ore_brick',
            label: 'Slip an ore ingot into both Haulers',
            effectSummary: 'Hidden ballast weighs down Brakka and Ossa (−8% speed & sluggish acceleration).',
            lines: [
              { speaker: 'narrator', text: 'Two 40-kilo iron ore bricks slide neatly into their spare tool lockers.' },
              { speaker: 'mags', text: 'They spent forty years hauling ore. They won\'t even notice until the climb.' },
            ],
            targets: {
              brakka: {
                paceMul: 0.92,
                condition: { weightScale: 0.91 },
                barks: { passed: 'Pod feels heavy today... did I leave my spare axle in the boot?' },
                badges: ['⚖️ Weighted'],
              },
              ossa: {
                paceMul: 0.9,
                condition: { weightScale: 0.91 },
                badges: ['⚖️ Weighted'],
              },
            },
            outroWinLine: {
              speaker: 'ossa',
              text: 'Free iron ingot in my luggage! Best race purse I have won all season.',
            },
          },
        ],
      },
      {
        id: 'cc02_silt_flags',
        kind: 'paddock',
        icon: '🚩',
        title: 'Shifted Silt Flags',
        targetLabel: 'Whole Grid · You → P2',
        teaser: 'Move the stone-edge markers before dawn so the pack tiptoes through the wash.',
        setup: [
          { speaker: 'narrator', text: 'Dawn light over Hoodoo Wash. Nobody is awake except you, Mags, and a bundle of course pennants.' },
          { speaker: 'mags', text: 'Shift the firm-stone flags twenty metres left. You know the real line — they will second-guess every dip.' },
        ],
        approaches: [
          {
            id: 'shift_flags',
            label: 'Re-stake the wash markers',
            effectSummary: 'You start P2; the entire rival pack brakes early, wobbles in the wash, and skips risky lines.',
            lines: [
              { speaker: 'narrator', text: 'By sunrise, the pennants outline a delightfully questionable route through loose scree.' },
              { speaker: 'mags', text: 'Just fly the firm stone like we practiced and watch them tiptoe.' },
            ],
            playerGridSlot: 1,
            fieldModifier: {
              paceMul: 0.86,
              throttleCap: 0.91,
              mistakeMul: 1.8,
              startDelaySec: 1.2,
              traitDeltas: { risk: -0.45 },
              barks: {
                start: 'Who staked these flags?! Half the firm stone is missing!',
              },
              badges: ['🚩 Misled'],
            },
            outroWinLine: {
              speaker: 'mags',
              text: 'Turns out knowing the canyon beats reading flags. Always did.',
            },
          },
        ],
      },
    ],
  },

  cc03: {
    paddockIntro:
      'Vex owns the Prism Bowl — or thinks he does. Take away his high twin gap or his composure and this race is ours.',
    plays: [
      {
        id: 'cc03_scout_rumor',
        kind: 'morale',
        icon: '🕶️',
        title: 'The Scout in Box Four',
        targetLabel: 'Vex Corran',
        teaser: 'Whisper that Vantorre Works\' talent scout is watching from the glass tower.',
        setup: [
          { speaker: 'narrator', text: 'High above the bowl, tinted glass reflects the desert sun in Sponsor Box 4.' },
          { speaker: 'mags', text: 'Vex has been begging for a Vantorre seat all year. One whisper and he will drive himself off a wall.' },
        ],
        approaches: [
          {
            id: 'scout_juno',
            label: 'Say the scout came for Juno',
            effectSummary: 'Vex overdrives furiously: cooks his engines past redline, botches flares, and wobbles.',
            lines: [
              { speaker: 'narrator', text: 'You stroll past Vex\'s bay nodding up at Box 4.' },
              { speaker: 'mags', text: 'Shame, Vex. Heard Sable\'s scout flew all the way out here just to sign Juno Pike.' },
              { speaker: 'vex', text: 'JUNO?! Over ME?! On MY bowl?! Watch me break the lap record right now!' },
            ],
            targets: {
              vex: {
                paceMul: 0.9,
                mistakeMul: 2.6,
                traitDeltas: { consistency: -0.4, landingSkill: -0.4, heatCeiling: 3, nitroEagerness: 0.1 },
                barks: {
                  start: 'Watch THIS, Box Four! Nobody outflies a Corran!',
                  overheat: 'NO! NOT IN FRONT OF THE SCOUT! COOL DOWN!',
                  wreck: 'Tell Box Four that was a— a chassis test!',
                },
                badges: ['🔥 Overdriving'],
              },
            },
            outroWinLine: {
              speaker: 'mags',
              text: 'Funny thing is, Vantorre bought him anyway — mostly so we wouldn\'t embarrass him twice.',
            },
          },
          {
            id: 'scout_clean',
            label: 'Say Vantorre hates hot engines',
            effectSummary: 'Vex drives stiff and timid: lowers his heat ceiling, lifts early, and plays safe.',
            lines: [
              { speaker: 'mags', text: 'Word from Box 4 is Vantorre won\'t sign anyone who runs above eighty percent heat. Too expensive to rebuild.' },
              { speaker: 'vex', text: 'Eighty?! ...Fine. I can fly smooth. I am the smoothest pilot in the desert!' },
              { speaker: 'narrator', text: 'Vex rigidly dials his gauge alert way down, sweating through his gloves.' },
            ],
            targets: {
              vex: {
                paceMul: 0.88,
                throttleCap: 0.93,
                traitDeltas: { heatCeiling: -16, nitroEagerness: -0.55, risk: -0.55 },
                barks: {
                  start: 'Smooth and cool. Just like a factory pilot...',
                  passed: 'No, no, keep the needles under eighty— HEY, GET BACK HERE!',
                },
                badges: ['🧊 Playing Timid'],
              },
            },
            outroWinLine: {
              speaker: 'vex',
              text: 'Wait — Sable didn\'t care about eighty percent heat?! I flew half-throttle for NOTHING?!',
            },
          },
        ],
      },
      {
        id: 'cc03_bleed_valve',
        kind: 'sabotage',
        icon: '🔧',
        title: 'Quarter-Turn on the Bleed Valve',
        targetLabel: 'Vex Corran',
        teaser: 'Crack Vex\'s nitro bleed screw just enough to rob him of the high twin gap.',
        setup: [
          { speaker: 'narrator', text: 'Vex\'s red Lancer sits unguarded on its rolling stand while he poses for paddock holos.' },
          { speaker: 'mags', text: 'One quarter-turn on the pressure bleed. His nitro tank will hiss down to a third — never enough to clear his precious high gap.' },
        ],
        approaches: [
          {
            id: 'crack_valve',
            label: 'Ease the nitro bleed screw',
            effectSummary: 'Vex\'s nitro caps at 35% (3.5 s), physically forcing him off the High Twin Gap onto the slower low route.',
            lines: [
              { speaker: 'narrator', text: 'A soft *tsssss* escapes the copper manifold. Mags taps the valve shut and whistles away.' },
              { speaker: 'mags', text: 'Let\'s see how fast "his track" is when he has to take the low road with the rest of us.' },
            ],
            targets: {
              vex: {
                paceMul: 0.91,
                startHull: 72,
                condition: { tankCapFrac: 0.35, heatRateMult: 1.15 },
                barks: {
                  tank_low: 'My bottle pressure is GONE! I can\'t clear the high gap — WHO TOUCHED MY POD?!',
                  passed: 'Wait till I find whoever bled my manifold!',
                },
                badges: ['🔧 Leaky Nitro', '⚠️ Low Pressure'],
              },
            },
            outroWinLine: {
              speaker: 'vex',
              text: 'Thirty-five percent pressure on my own speedway! My mechanic is fired!',
            },
          },
        ],
      },
      {
        id: 'cc03_bad_fuel',
        kind: 'paddock',
        icon: '⛽',
        title: 'Watered-Down Cistern Fuel',
        targetLabel: 'Whole Grid · You → P2',
        teaser: 'Bring Mags\' clean Dustveil drum while everyone else buys from the shady bowl tank.',
        setup: [
          { speaker: 'narrator', text: 'The Prism Bowl fuel barge smells faintly of fermented cactus and rust.' },
          { speaker: 'mags', text: 'Nobody checked the fuel log except me. We filled up from our Dustveil drum — let them run on desert punch.' },
        ],
        approaches: [
          {
            id: 'keep_quiet',
            label: 'Don\'t warn the paddock',
            effectSummary: 'You start P2; the whole grid sputters off the line (+2.2 s) and runs sluggish all three laps.',
            lines: [
              { speaker: 'narrator', text: 'Across the paddock, five pairs of twin turbines cough blue smoke during warmup.' },
              { speaker: 'mags', text: 'Should I have told them? Sure. Right after we cross the line.' },
            ],
            playerGridSlot: 1,
            fieldModifier: {
              paceMul: 0.85,
              throttleCap: 0.9,
              mistakeMul: 1.6,
              startDelaySec: 2.2,
              barks: {
                start: 'My engines are coughing! Did someone put cactus juice in the fuel barge?!',
              },
              badges: ['⛽ Bad Fuel'],
            },
            outroWinLine: {
              speaker: 'mags',
              text: 'Always bring your own fuel to a desert speedway. Lesson two.',
            },
          },
        ],
      },
    ],
  },

  // ============================================================================================
  // ACT II · HEAT
  // ============================================================================================
  cc04: {
    paddockIntro:
      'Ashfall Foundry cooks stock pods alive. Mess with the cooled rigs or the paddock\'s nerves before we roll onto the slag.',
    plays: [
      {
        id: 'cc04_oro_nostalgia',
        kind: 'morale',
        icon: '🕰️',
        title: 'Old Ghosts & Rookies',
        targetLabel: 'Oro, Vex & Juno',
        teaser: 'Use Mags\' legendary Foundry history to throw off both the veterans and the kids.',
        setup: [
          { speaker: 'narrator', text: 'Oro Vantis is inspecting the glowing magma grates with calm, methodical eyes.' },
          { speaker: 'mags', text: 'Oro remembers every trick I ever pulled in \'14 — which means I live rent-free in his helmet.' },
        ],
        approaches: [
          {
            id: 'haunt_oro',
            label: 'Remind Oro of the \'14 meltdown',
            effectSummary: 'Oro drives ultra-conservatively (drops heat ceiling & pace); Vex pushes too hard trying to outshine them.',
            lines: [
              { speaker: 'mags', text: 'Remember \'14, Oro? Turn four vent floor? You stayed in it half a second too long and walked home.' },
              { speaker: 'oro', text: '...Low blow, Mags. I had forgotten the smell of scorched coils until just now.' },
              { speaker: 'vex', text: 'Old timers! Watch how a real pilot handles a furnace!' },
            ],
            targets: {
              oro: {
                paceMul: 0.88,
                traitDeltas: { heatCeiling: -14, risk: -0.2, pace: -0.04 },
                barks: {
                  start: 'Not falling for \'14 again, Mags... easy on the needles...',
                  passed: 'Go on, then. My coils are staying intact today.',
                },
                badges: ['🧊 Playing Safe'],
              },
              vex: {
                paceMul: 0.92,
                mistakeMul: 2.1,
                traitDeltas: { heatCeiling: 3, consistency: -0.3 },
                barks: { overheat: 'WHOA — OKAY, THE VENT FLOOR IS HOTTER THAN IT LOOKS!' },
                badges: ['🔥 Overheating'],
              },
            },
            outroWinLine: {
              speaker: 'oro',
              text: 'Twelve years away and you still know which stories make me lift, Mags.',
            },
          },
          {
            id: 'challenge_ilsa',
            label: 'Question Ilsa\'s thermal model',
            effectSummary: 'Ilsa gets absorbed tweaking her telemetry mid-race — slower start and cautious corners.',
            lines: [
              { speaker: 'mags', text: 'Lovely Coldframe, Ilsa. Shame the foundry vents spike twelve percent hotter on Lap 2 than your chart predicts.' },
              { speaker: 'ilsa', text: 'Impossible. My thermistor sweep was— wait. Did the eastern flue open?' },
              { speaker: 'narrator', text: 'Ilsa furiously recalculates on her wrist slate all the way to the starting lights.' },
            ],
            targets: {
              ilsa: {
                paceMul: 0.89,
                startDelaySec: 1.5,
                mistakeMul: 1.8,
                traitDeltas: { heatCeiling: -10, consistency: -0.22 },
                barks: {
                  start: 'Recalculating ambient flux... wait, lights out?!',
                  passed: 'My thermal delta is off... Mags was guessing, wasn\'t she?',
                },
                badges: ['📊 Overthinking'],
              },
            },
            outroWinLine: {
              speaker: 'ilsa',
              text: 'There was no twelve percent spike. Well played, Orrin. Annoying, but well played.',
            },
          },
        ],
      },
      {
        id: 'cc04_warm_brine',
        kind: 'sabotage',
        icon: '🧪',
        title: 'Warm Foundry Brine',
        targetLabel: 'Ilsa & Tamsin',
        teaser: 'Swap the fresh cryo canisters on the Coldframes for lukewarm industrial runoff.',
        setup: [
          { speaker: 'narrator', text: 'Two frosted teal canisters sit on the cryo cart beside the foundry\'s lukewarm quench vat.' },
          { speaker: 'mags', text: 'Same colour, half the chill. Ilsa will have to lift on the vent floors just like us mortals.' },
        ],
        approaches: [
          {
            id: 'swap_cryo',
            label: 'Swap the cryo flasks',
            effectSummary: 'Ilsa and Tamsin get 45% coolant capacity at half effectiveness, forcing early lifts on hot ground.',
            lines: [
              { speaker: 'narrator', text: 'You trade the crisp liquid-nitrogen labels onto two tepid foundry-brine cylinders.' },
              { speaker: 'mags', text: 'Heat is money, she says. Let\'s see how she budgets a warm tank.' },
            ],
            targets: {
              ilsa: {
                paceMul: 0.91,
                condition: { tankCapFrac: 0.45, coolantEffMult: 0.5, heatRateMult: 1.15 },
                barks: {
                  tank_low: 'Coolant reserve depleted already?! The specific heat is all wrong!',
                  overheat: 'This is industrial brine! Mags Orrin, I am billing you for this!',
                },
                badges: ['🧪 Warm Coolant'],
              },
              tamsin: {
                paceMul: 0.91,
                condition: { tankCapFrac: 0.45, coolantEffMult: 0.5 },
                barks: { tank_low: 'Huh, my coolant feels like bathwater...' },
                badges: ['🧪 Warm Coolant'],
              },
            },
            outroWinLine: {
              speaker: 'ilsa',
              text: 'Someone replaced my cryo-mix with foundry runoff. I respect the audacity, slightly.',
            },
          },
        ],
      },
      {
        id: 'cc04_ash_blast',
        kind: 'paddock',
        icon: '🌋',
        title: 'Upwind Ash Warmup',
        targetLabel: 'Whole Grid · You → P2',
        teaser: 'Spool your engines upwind of the staging bay and coat every rival intake in warm ash.',
        setup: [
          { speaker: 'narrator', text: 'A hot updraft blows straight from your pit slot across the entire rival staging bay.' },
          { speaker: 'mags', text: 'Give the throttles a healthy "diagnostic test" at ninety percent. Accidentally, of course.' },
        ],
        approaches: [
          {
            id: 'blast_ash',
            label: 'Rev into the updraft',
            effectSummary: 'You start P2; every rival launches at 55% heat with +18% heat buildup and softer pace.',
            lines: [
              { speaker: 'narrator', text: 'A glorious plume of glowing foundry soot billows straight through five open engine bays.' },
              { speaker: 'juno', text: '*cough* Hey! Some of us just washed our canopies!' },
            ],
            playerGridSlot: 1,
            fieldModifier: {
              paceMul: 0.86,
              throttleCap: 0.91,
              startHeat: 55,
              startDelaySec: 1.2,
              condition: { heatRateMult: 1.18 },
              barks: {
                start: 'COUGH— Mags! Tell your rookie to shut those nozzles off!',
              },
              badges: ['🌋 Ash-Clogged'],
            },
            outroWinLine: {
              speaker: 'mags',
              text: 'Standard pre-race thruster check. Not our fault the wind hates Vantorre.',
            },
          },
        ],
      },
    ],
  },

  cc05: {
    paddockIntro:
      'Rook Halden is on the grid for one reason: to park his Warden in front of you. Neutralize the blocker or bend the wind to our side.',
    plays: [
      {
        id: 'cc05_spoof_comms',
        kind: 'morale',
        icon: '📡',
        title: 'Spoofed Vantorre Comms',
        targetLabel: 'Rook Halden',
        teaser: 'Hijack Vantorre Works\' pit frequency and hand Rook brand-new orders.',
        setup: [
          { speaker: 'narrator', text: 'Mags holds up an ancient brass signal splicer tuned right to Vantorre\'s encrypted band.' },
          { speaker: 'mags', text: 'Rook never questions an order from the tower. What shall we tell him?' },
        ],
        approaches: [
          {
            id: 'escort_ilsa',
            label: 'Order him to escort Ilsa instead',
            effectSummary: 'Rook stops blocking you entirely, opens passing lanes cleanly, and hangs off the pace.',
            lines: [
              { speaker: 'mags', text: '*crackle* "Halden, priority shift. Shadow Marrow for contract telemetry. Let the Dustveil stray pass."' },
              { speaker: 'rook', text: '*radio* "Copy, tower. Leaving the lane open for the stray."' },
              { speaker: 'mags', text: 'Good soldier. Terrible critical thinker.' },
            ],
            targets: {
              rook: {
                paceMul: 0.89,
                yieldToPlayer: true,
                traitDeltas: { defending: -0.95, aggression: -0.3 },
                barks: {
                  start: 'New orders received. Keeping eyes on Marrow.',
                  yield: 'Orders say leave you room, rookie. Go right through.',
                },
                badges: ['🛑 Won\'t Block'],
              },
            },
            outroWinLine: {
              speaker: 'rook',
              text: 'Tower claims they never sent that transmission. ...Noted.',
            },
          },
          {
            id: 'box_kade',
            label: 'Tell him Kade is a rival spy',
            effectSummary: 'Rook forgets you, feuds with Kade, and both burn time trading paint in the crosswinds.',
            lines: [
              { speaker: 'mags', text: '*crackle* "Halden, intel says Rourke is spying on our suspension setup. Keep him pinned."' },
              { speaker: 'rook', text: '*radio* "Understood. Neutralizing the lime Lancer."' },
              { speaker: 'kade', text: 'Wait, why is the grey guy staring at me like that?!' },
            ],
            targets: {
              rook: {
                paceMul: 0.9,
                yieldToPlayer: true,
                mistakeMul: 2.0,
                traitDeltas: { defending: -0.85, aggression: 0.35, consistency: -0.25 },
                barks: {
                  start: 'Eyes on the lime Lancer. You are not going anywhere, Rourke.',
                  yield: 'Not my target today, Dustveil. Clear through.',
                },
                badges: ['🎯 Distracted'],
              },
              kade: {
                paceMul: 0.89,
                mistakeMul: 2.2,
                traitDeltas: { consistency: -0.3 },
                barks: { passed: 'Dude! Tell Vantorre I don\'t even know what suspension IS!' },
                badges: ['😰 Hounded'],
              },
            },
            outroWinLine: {
              speaker: 'kade',
              text: 'Rook chased me for two whole laps asking who I work for! I work for my uncle\'s scrapyard!',
            },
          },
        ],
      },
      {
        id: 'cc05_trim_vanes',
        kind: 'sabotage',
        icon: '💨',
        title: 'Bent Crosswind Trim Vanes',
        targetLabel: 'Rook & Ilsa',
        teaser: 'Tweak their rear yaw vanes five degrees off-center before hitting the gale.',
        setup: [
          { speaker: 'narrator', text: 'Dust howls through the mesa tents, rattling canvas so loud nobody hears a wrench.' },
          { speaker: 'mags', text: 'Five degrees on a yaw vane means nothing on flat dirt. Up on Deadwind ridge? They will be fighting the wheel every metre.' },
        ],
        approaches: [
          {
            id: 'bend_vanes',
            label: 'Tweak the yaw vanes',
            effectSummary: 'Rook and Ilsa suffer crosswind wobble, impaired crabbing, and softer ridge pace.',
            lines: [
              { speaker: 'narrator', text: 'Two deft clicks with Mags\' lever bar leave both pods subtly skewed to port.' },
              { speaker: 'mags', text: 'They will stay on the cliff, don\'t worry — just slowly, with white knuckles.' },
            ],
            targets: {
              rook: {
                paceMul: 0.9,
                crosswindImpairment: 0.7,
                mistakeMul: 1.8,
                barks: { passed: 'Trim\'s pulling downwind... somebody touched my Warden.' },
                badges: ['💨 Bent Trim'],
              },
              ilsa: {
                paceMul: 0.9,
                crosswindImpairment: 0.7,
                mistakeMul: 1.7,
                barks: { start: 'Lateral drift exceeds wind vector. Somebody bent my trim tabs.' },
                badges: ['💨 Bent Trim'],
              },
            },
            outroWinLine: {
              speaker: 'ilsa',
              text: 'Five degrees port yaw bias. Precision sabotage — I almost want to measure your wrench.',
            },
          },
        ],
      },
      {
        id: 'cc05_bad_anemometer',
        kind: 'paddock',
        icon: '🌬️',
        title: 'Rigged Weather Mast',
        targetLabel: 'Whole Grid · You → P2',
        teaser: 'Loop yesterday\'s calm-breeze log onto the paddock wind board.',
        setup: [
          { speaker: 'narrator', text: 'Every crew chief keeps one eye glued to the glowing mesa anemometer readout.' },
          { speaker: 'mags', text: 'Plug yesterday\'s calm-weather tape into the mast. Every team will soften their hover pressure for a spring picnic.' },
        ],
        approaches: [
          {
            id: 'loop_calm',
            label: 'Broadcast a calm forecast',
            effectSummary: 'You start P2 ahead of Rook; the whole field runs stiff and cautious in the gusts.',
            lines: [
              { speaker: 'narrator', text: 'The paddock board drops cheerfully from 45 kt to "8 kt — Light Breeze." Five crews rush to loosen their repulsors.' },
              { speaker: 'brakka', text: 'Eight knots?! My hat just blew into the next valley, what is wrong with that screen?!' },
            ],
            playerGridSlot: 1,
            gridMoveToBack: ['rook'],
            fieldModifier: {
              paceMul: 0.86,
              throttleCap: 0.91,
              mistakeMul: 1.6,
              crosswindImpairment: 0.45,
              barks: {
                start: 'Forecast said eight knots! Who wired that weather mast?!',
              },
              badges: ['🌬️ Bad Setup'],
            },
            outroWinLine: {
              speaker: 'brakka',
              text: 'Never trusted digital wind gauges anyway. Good flying, kid.',
            },
          },
        ],
      },
    ],
  },

  cc06: {
    paddockIntro:
      'Ilsa has until the chequered flag to sign Vantorre\'s buyout. Show her what she is really signing — or warm up her cryo loop.',
    plays: [
      {
        id: 'cc06_fine_print',
        kind: 'morale',
        icon: '📄',
        title: 'Section 14b (The Fine Print)',
        targetLabel: 'Ilsa Marrow',
        teaser: 'Give Ilsa something to chew on before she hands her patents to Vantorre Works.',
        setup: [
          { speaker: 'narrator', text: 'Ilsa\'s sealed Vantorre contract sits on her toolbox, three inches thick.' },
          { speaker: 'mags', text: 'Engineers never read past page four. Good thing I still know a clerk in Vantorre\'s legal wing.' },
        ],
        approaches: [
          {
            id: 'highlight_clause',
            label: 'Highlight the perpetuity clause',
            effectSummary: 'Ilsa races conflicted and distracted: late start, cautious heat limit, and skips risky lines.',
            lines: [
              { speaker: 'narrator', text: 'You slip a bright yellow sticky-note onto Section 14b: "All future thermal patents vest permanently to Vantorre Works."' },
              { speaker: 'ilsa', text: 'Wait... "in perpetuity"? Even my next-generation loops? They told me it was a license!' },
              { speaker: 'mags', text: 'Think about it on the basalt, Ilsa. Three laps is plenty of time to read the room.' },
            ],
            targets: {
              ilsa: {
                paceMul: 0.89,
                startDelaySec: 1.8,
                mistakeMul: 2.0,
                traitDeltas: { heatCeiling: -12, risk: -0.4, consistency: -0.22 },
                barks: {
                  start: '"In perpetuity"... Vantorre thinks I don\'t read my own contracts?',
                  passed: 'Keep going, rookie. Maybe I don\'t want that factory seat after all.',
                },
                badges: ['📄 Distracted'],
              },
            },
            outroWinLine: {
              speaker: 'ilsa',
              text: 'Thank you for flagging Section 14b. I shredded it in front of their lawyer.',
            },
          },
          {
            id: 'ego_patent',
            label: 'Warn her Sable plans to shelf her pod',
            effectSummary: 'Ilsa pushes too hard to prove her Coldframe\'s worth — running hot and making rare errors.',
            lines: [
              { speaker: 'mags', text: 'Word in the paddock is Vantorre doesn\'t even want to race your Coldframe. They just want to lock the patent in a vault.' },
              { speaker: 'ilsa', text: 'Vault my coolant architecture?! Absurd! I will prove its peak thermal output right now!' },
              { speaker: 'narrator', text: 'For the first time in her career, Ilsa slams her visor shut in anger.' },
            ],
            targets: {
              ilsa: {
                paceMul: 0.91,
                mistakeMul: 2.4,
                traitDeltas: { heatCeiling: 6, consistency: -0.35, landingSkill: -0.3, risk: 0.35 },
                barks: {
                  start: 'Lock my work in a vault?! Watch this telemetry!',
                  overheat: 'Overheat?! Impossible — I pushed the curve too far!',
                },
                badges: ['🔥 Over-Testing'],
              },
            },
            outroWinLine: {
              speaker: 'ilsa',
              text: 'I let emotion corrupt my throttle discipline. ...And you were right about Vantorre.',
            },
          },
        ],
      },
      {
        id: 'cc06_crimped_hose',
        kind: 'sabotage',
        icon: '🗜️',
        title: 'Crimped Cryo Return Line',
        targetLabel: 'Ilsa Marrow',
        teaser: 'Slip a brass clamp on Ilsa\'s radiator return hose so she can\'t camp on the basalt.',
        setup: [
          { speaker: 'narrator', text: 'Ilsa\'s gleaming Coldframe hums on the pad, frost beading along its twin coolant tubes.' },
          { speaker: 'mags', text: 'One soft clamp on the return hose. Won\'t hurt a bolt — just starves her lap refills so she has to dip into the slow cooling stream.' },
        ],
        approaches: [
          {
            id: 'clamp_hose',
            label: 'Clamp the return line',
            effectSummary: 'Ilsa\'s coolant caps at 35% per lap with +20% heat buildup, forcing her off the hot basalt.',
            lines: [
              { speaker: 'narrator', text: 'A single tidy brass clip cinches down behind the radiator shroud, invisible from above.' },
              { speaker: 'mags', text: 'Welcome to racing without infinite cryo, doctor.' },
            ],
            targets: {
              ilsa: {
                paceMul: 0.91,
                startHull: 72,
                condition: { tankCapFrac: 0.35, coolantEffMult: 0.6, heatRateMult: 1.2 },
                barks: {
                  tank_low: 'Return pressure is choked! I have to dip into the cooling stream!',
                  overheat: 'Thermal ceiling hit on the basalt! Who crimped my return loop?!',
                },
                badges: ['🗜️ Choked Cryo', '🔥 Hot Basalt'],
              },
            },
            outroWinLine: {
              speaker: 'ilsa',
              text: 'A brass hose clamp. Crude. Effective. I am installing locks on my cowling.',
            },
          },
        ],
      },
      {
        id: 'cc06_barometer_panic',
        kind: 'paddock',
        icon: '🌡️',
        title: 'Barometric Panic',
        targetLabel: 'Whole Grid · You → P2',
        teaser: 'Leak a bogus volcanic pressure-drop bulletin to the Vantorre engineering truck.',
        setup: [
          { speaker: 'narrator', text: 'Vantorre\'s gleaming white telemetry truck broadcasts pressure numbers to half the paddock.' },
          { speaker: 'mags', text: 'Slip them a twenty-percent barometric drop warning. Their engineers will panic-rejet half the grid way too rich.' },
        ],
        approaches: [
          {
            id: 'panic_tune',
            label: 'Send the bogus pressure alert',
            effectSummary: 'You start P2 with Rook sent to the back; the whole grid runs rich, hot, and sluggish.',
            lines: [
              { speaker: 'narrator', text: 'Alarms chirp inside the Vantorre truck. Five mechanics sprint out waving fuel-map wrenches.' },
              { speaker: 'rook', text: 'Twenty percent pressure drop? Re-map the Warden now.' },
              { speaker: 'mags', text: 'Nothing slows a factory pod faster than a factory engineer in a hurry.' },
            ],
            playerGridSlot: 1,
            gridMoveToBack: ['rook'],
            fieldModifier: {
              paceMul: 0.85,
              throttleCap: 0.9,
              startHeat: 35,
              startDelaySec: 1.5,
              condition: { heatRateMult: 1.15 },
              barks: {
                start: 'Fuel mixture is way too rich! Who signed off on this tune?!',
              },
              badges: ['🌡️ Rich Tune'],
            },
            outroWinLine: {
              speaker: 'mags',
              text: 'Sable\'s truck has forty sensors and nobody looked outside at a cloud.',
            },
          },
        ],
      },
    ],
  },

  // ============================================================================================
  // ACT III · THIN AIR
  // ============================================================================================
  cc07: {
    paddockIntro:
      'Glacier round: flying pods own the ski jump, and black ice eats everyone else. Dusk loves a camera, and frost loves aero-fins.',
    plays: [
      {
        id: 'cc07_holo_poll',
        kind: 'morale',
        icon: '🎥',
        title: 'Fake Holo-Feed Stunt Poll',
        targetLabel: 'Dusk Teral',
        teaser: 'Message Dusk\'s producer pretending to be a sponsor promising triple ratings for stunts.',
        setup: [
          { speaker: 'narrator', text: 'Dusk is adjusting his purple scarf while three holo-drones buzz around his Manta.' },
          { speaker: 'mags', text: 'That boy would steer into a glacier if you told him the lens was zooming in.' },
        ],
        approaches: [
          {
            id: 'stunt_poll',
            label: 'Dare him to hold max altitude',
            effectSummary: 'Dusk showboats wildly: botches exits, misses landings, and skates wide on the black ice.',
            lines: [
              { speaker: 'narrator', text: 'Dusk\'s earpiece chimes. His eyes light up like a finish banner.' },
              { speaker: 'dusk', text: 'Triple ad-rate if I wave out of the cockpit over the ski jump?! Tell the drones to stay close!' },
              { speaker: 'mags', text: 'He is going to forget there is a corner after the jump. Guaranteed.' },
            ],
            targets: {
              dusk: {
                paceMul: 0.88,
                mistakeMul: 2.6,
                traitDeltas: { consistency: -0.4, landingSkill: -0.4, risk: 0.15 },
                barks: {
                  start: 'Camera two, zoom in on the ski jump! This is for the fans!',
                  wreck: 'Did the drone catch that?! Tell them to slow-mo the spin!',
                  passed: 'Hey! You\'re blocking my good side!',
                },
                badges: ['🎥 Showboating'],
              },
            },
            outroWinLine: {
              speaker: 'dusk',
              text: 'Wait — there was NO triple ad-rate?! Still, my engagement numbers are unreal!',
            },
          },
          {
            id: 'camera_off',
            label: 'Tell him the live feed went down',
            effectSummary: 'Dusk loses all motivation and coasts lazily; Brakka laughs so hard he launches late.',
            lines: [
              { speaker: 'mags', text: 'Bad news, Dusk. Blizzard knocked out the relay dish. Nobody is watching today.' },
              { speaker: 'dusk', text: 'WHAT?! Not even a highlight reel?! Why am I freezing my nose off out here?!' },
              { speaker: 'brakka', text: '*chuckle* First quiet grid I have heard all season.' },
            ],
            targets: {
              dusk: {
                paceMul: 0.86,
                throttleCap: 0.91,
                startDelaySec: 1.8,
                traitDeltas: { aggression: -0.45, risk: -0.5 },
                barks: {
                  start: 'No cameras... what is even the point of this ridge...',
                  passed: 'Sure, pass me. Nobody is filming anyway.',
                },
                badges: ['😞 No Cameras'],
              },
              brakka: {
                startDelaySec: 1.2,
                paceMul: 0.93,
                badges: ['😄 Amused'],
              },
            },
            outroWinLine: {
              speaker: 'dusk',
              text: 'THE FEED WAS LIVE THE WHOLE TIME?! My agent is going to faint!',
            },
          },
        ],
      },
      {
        id: 'cc07_glazed_fins',
        kind: 'sabotage',
        icon: '🧊',
        title: 'Glazed Flight Fins',
        targetLabel: 'Dusk & Nyx',
        teaser: 'Mist warm kettle water onto the two flying pods\' aero-fins right before they hit the blizzard.',
        setup: [
          { speaker: 'narrator', text: 'Steam curls from Mags\' old camp kettle just outside the sub-zero staging tent.' },
          { speaker: 'mags', text: 'One fine mist across the wingtips. Ten seconds in this wind and they are hauling crystal glaze.' },
        ],
        approaches: [
          {
            id: 'ice_fins',
            label: 'Mist the wingtips',
            effectSummary: 'Iced fins add heavy aero-drag (−9% speed & sluggish glide) to Dusk and Nyx.',
            lines: [
              { speaker: 'narrator', text: 'A thin, glassy sheen snaps solid along the sleek edges of the Manta and the unmarked black Spectre.' },
              { speaker: 'mags', text: 'Still flyable. Just a lot less graceful.' },
            ],
            targets: {
              dusk: {
                paceMul: 0.9,
                condition: { weightScale: 0.91 },
                barks: { passed: 'My wings feel like frozen bricks! Is this frost?!' },
                badges: ['🧊 Iced Fins'],
              },
              nyx: {
                paceMul: 0.91,
                condition: { weightScale: 0.92 },
                barks: { passed: '...Ice on the stabilizers. Clever.' },
                badges: ['🧊 Iced Fins'],
              },
            },
            outroWinLine: {
              speaker: 'dusk',
              text: 'Glazed wings! Honestly, they sparkled great in the snowlights.',
            },
          },
        ],
      },
      {
        id: 'cc07_cold_starters',
        kind: 'paddock',
        icon: '❄️',
        title: 'Tripped Pre-Heater Breaker',
        targetLabel: 'Whole Grid · You → P2',
        teaser: 'Bump the glacier tent\'s heater breaker while your pod runs on Mags\' portable generator.',
        setup: [
          { speaker: 'narrator', text: 'A bright yellow breaker switch keeps every rival pod warm in the minus-thirty wind.' },
          { speaker: 'mags', text: 'Good thing we brought our own little Dustveil generator. Oops — look how clumsy my elbow is.' },
        ],
        approaches: [
          {
            id: 'trip_breaker',
            label: 'Nudge the heater switch',
            effectSummary: 'You start P2; every rival launches stone-cold (+2.2 s stall) and skids cautiously on black ice.',
            lines: [
              { speaker: 'narrator', text: '*CLUNK.* The tent heaters sigh out. Twenty minutes later, five shivering pilots climb into cold seats.' },
              { speaker: 'brakka', text: 'Cold starters in a blizzard. Mags Orrin, I know your handiwork.' },
            ],
            playerGridSlot: 1,
            fieldModifier: {
              paceMul: 0.85,
              throttleCap: 0.9,
              mistakeMul: 1.7,
              startDelaySec: 2.2,
              barks: {
                start: 'Come on, catch! Why won\'t these turbines spool up?!',
              },
              badges: ['❄️ Cold Start'],
            },
            outroWinLine: {
              speaker: 'mags',
              text: 'Faulty glacier wiring. Happens all the time. Definitely wasn\'t my elbow.',
            },
          },
        ],
      },
    ],
  },

  cc08: {
    paddockIntro:
      'Stormcrest has no walls and a thousand-metre drop. Rook wants both you and Nyx off the bridge — turn his paranoia back on him.',
    plays: [
      {
        id: 'cc08_rook_paranoia',
        kind: 'morale',
        icon: '🕵️',
        title: 'Whispering to Rook',
        targetLabel: 'Rook & Dusk',
        teaser: 'Convince Vantorre\'s wingman that Dusk is feeding telemetry to the black pod.',
        setup: [
          { speaker: 'narrator', text: 'Rook stands rigid by the tower railing, watching Nyx\'s unmarked black Spectre.' },
          { speaker: 'mags', text: 'Rook sees conspiracies everywhere. Hand him a shiny new one and he will forget we exist.' },
        ],
        approaches: [
          {
            id: 'frame_dusk',
            label: 'Blame Dusk\'s holo-drones',
            effectSummary: 'Rook stops blocking you and hunts Dusk instead; both lose focus and speed.',
            lines: [
              { speaker: 'mags', text: 'Funny how Dusk\'s camera drones keep hovering over the black pod, Rook. Almost like he is relaying her your splits.' },
              { speaker: 'rook', text: 'Teral? Working with the ghost? ...I will handle him myself.' },
              { speaker: 'dusk', text: 'Wait, why is Vantorre\'s security guy cracking his knuckles at me?!' },
            ],
            targets: {
              rook: {
                paceMul: 0.9,
                yieldToPlayer: true,
                traitDeltas: { defending: -0.9, aggression: 0.3 },
                barks: {
                  start: 'Teral, keep your drones off the bridge. I am watching you.',
                  yield: 'Out of my way, Dustveil — I have bigger leaks to plug.',
                },
                badges: ['🛑 Won\'t Block'],
              },
              dusk: {
                paceMul: 0.89,
                mistakeMul: 2.1,
                traitDeltas: { consistency: -0.3, risk: -0.3 },
                barks: {
                  start: 'Rook! Stop crowding me! I am good for ratings!',
                },
                badges: ['😰 Flustered'],
              },
            },
            outroWinLine: {
              speaker: 'dusk',
              text: 'Rook tried to confiscate my camera drone after the flag! Tell him I don\'t even know who Nyx IS!',
            },
          },
          {
            id: 'spook_rook',
            label: 'Tell Rook Nyx is hunting HIS Warden',
            effectSummary: 'Rook gets spooked on the guardless decks, drops defending, and stays away from the edges.',
            lines: [
              { speaker: 'mags', text: 'You know who is in that black pod, Rook? Somebody who knows every weak weld on a Vantorre chassis. Watch your mirrors.' },
              { speaker: 'rook', text: '...Wait. She is targeting ME? On open decks?' },
              { speaker: 'narrator', text: 'Rook checks both mirrors three times before the five-second horn even blows.' },
            ],
            targets: {
              rook: {
                paceMul: 0.87,
                yieldToPlayer: true,
                startDelaySec: 1.5,
                traitDeltas: { defending: -0.95, risk: -0.5, consistency: -0.2 },
                barks: {
                  start: 'Stay centre deck... eyes on the black pod...',
                  yield: 'Go ahead, rookie, just don\'t push me toward the drop!',
                },
                badges: ['😰 Nervous'],
              },
            },
            outroWinLine: {
              speaker: 'rook',
              text: 'She never came near me. You enjoyed that, didn\'t you, Orrin?',
            },
          },
        ],
      },
      {
        id: 'cc08_trim_weights',
        kind: 'sabotage',
        icon: '🧲',
        title: 'Off-Center Trim Weights',
        targetLabel: 'Rook & Dusk',
        teaser: 'Snap magnetic balance slugs onto one strut of Rook\'s Warden and Dusk\'s Manta.',
        setup: [
          { speaker: 'narrator', text: 'Cloud mist curls over the skyway pier. Two pocket magnets clink softly in Mags\' palm.' },
          { speaker: 'mags', text: 'A little uneven ballast on a guardless bridge makes even a showboat tap the brakes.' },
        ],
        approaches: [
          {
            id: 'clip_weights',
            label: 'Snap on the magnetic slugs',
            effectSummary: 'Rook and Dusk pull sideways in skyway crosswinds (−9% pace, impaired crabbing).',
            lines: [
              { speaker: 'narrator', text: '*Click. Click.* One slug on Rook\'s port strut, one on Dusk\'s starboard wing.' },
              { speaker: 'mags', text: 'They will spend the whole return bridge fighting a phantom breeze.' },
            ],
            targets: {
              rook: {
                paceMul: 0.9,
                crosswindImpairment: 0.75,
                condition: { weightScale: 0.93 },
                barks: { passed: 'Pulling left over a thousand-metre drop... wonderful.' },
                badges: ['🧲 Off-Balance'],
              },
              dusk: {
                paceMul: 0.9,
                crosswindImpairment: 0.75,
                condition: { weightScale: 0.93 },
                barks: { passed: 'Whoa, heavy starboard! Did a seagull land on my wing?!' },
                badges: ['🧲 Off-Balance'],
              },
            },
            outroWinLine: {
              speaker: 'mags',
              text: 'Best twenty credits I ever spent at a scrap stall.',
            },
          },
        ],
      },
      {
        id: 'cc08_shear_hoax',
        kind: 'paddock',
        icon: '⛈️',
        title: 'Tower Wind-Shear Hoax',
        targetLabel: 'Whole Grid · You → P3',
        teaser: 'Ping an automated 80-knot storm-shear alert across the open skyway channel.',
        setup: [
          { speaker: 'narrator', text: 'Storm beacons blink calmly amber along the floating causeways.' },
          { speaker: 'mags', text: 'Broadcast an eighty-knot shear warning on the public band. Everybody except us will tiptoe across the towers.' },
        ],
        approaches: [
          {
            id: 'ping_shear',
            label: 'Send the shear warning',
            effectSummary: 'You start P3; every rival skips the fast glide, cuts corner speed, and stays cautious.',
            lines: [
              { speaker: 'narrator', text: '*BEEP-BEEP.* "ADVISORY: 80 KT SHEAR AT TOWER SPAN 4. REDUCE AIRSPEED."' },
              { speaker: 'juno', text: 'Whoa, eighty knots?! Okay, switchback it is! Taking the switchback!' },
            ],
            playerGridSlot: 2,
            fieldModifier: {
              paceMul: 0.85,
              throttleCap: 0.9,
              mistakeMul: 1.5,
              startDelaySec: 1.3,
              traitDeltas: { risk: -0.65 },
              barks: {
                start: 'Eighty-knot shear?! Everybody keep it off the edges!',
              },
              badges: ['⛈️ Playing Safe'],
            },
            outroWinLine: {
              speaker: 'juno',
              text: 'Wait — it was barely breezy up there! Who sent that alert?!',
            },
          },
        ],
      },
    ],
  },

  cc09: {
    paddockIntro:
      'Nyx stripped her wings off to race you flat-out in the dark. She is testing you — though Mags still knows a few cavern tricks.',
    plays: [
      {
        id: 'cc09_blueprint',
        kind: 'morale',
        icon: '📐',
        title: 'The Original Blueprint',
        targetLabel: 'Nyx',
        teaser: 'Leave a piece of Nyx\'s buried past where she has to see it before lights out.',
        setup: [
          { speaker: 'narrator', text: 'Mags pulls a folded, oil-stained sheet from inside her jacket — the original Crownline drawing, signed "Nyx Aren."' },
          { speaker: 'mags', text: 'I kept this for twelve years. If you show her now, she won\'t fly cold — she will remember who she used to be.' },
        ],
        approaches: [
          {
            id: 'tape_drawing',
            label: 'Tape it to her canopy',
            effectSummary: 'Nyx is visibly moved and skips the lethal Razor Bridge Cut; slower launch and gentler pace.',
            lines: [
              { speaker: 'narrator', text: 'Nyx climbs into the black Spectre, freezes, and gently peels the creased blueprint off her glass.' },
              { speaker: 'nyx', text: '...Mags kept my signature. All these years.' },
              { speaker: 'mags', text: 'She isn\'t broken, kid. Just human again — and humans lift before razor bridges.' },
            ],
            targets: {
              nyx: {
                paceMul: 0.9,
                startDelaySec: 1.8,
                traitDeltas: { risk: -0.8, aggression: -0.3, pace: -0.03 },
                barks: {
                  start: '...Where did you get that drawing, Mags?',
                  passed: 'You fly like someone worth passing the torch to.',
                },
                badges: ['📐 Shaken'],
              },
            },
            outroWinLine: {
              speaker: 'nyx',
              text: 'Keep the blueprint safe until tomorrow. I want Sable to see the signature.',
            },
          },
          {
            id: 'challenge_cave',
            label: 'Ask why she took her wings off',
            effectSummary: 'Nyx pushes harder to prove her stock chassis, risking overheats and rare cave wobbles.',
            lines: [
              { speaker: 'mags', text: 'Funny seeing the great Crownline designer nervous about stalactites. Thought you trusted your wings.' },
              { speaker: 'nyx', text: 'Wings don\'t win in the dark. Precision does. Watch closely.' },
              { speaker: 'narrator', text: 'Nyx tightens her grip until her gloves creak — determined to prove every millimetre.' },
            ],
            targets: {
              nyx: {
                paceMul: 0.91,
                mistakeMul: 2.3,
                traitDeltas: { consistency: -0.28, heatCeiling: 5, landingSkill: -0.3 },
                barks: {
                  start: 'Watch closely, rookie. No wings needed.',
                  overheat: '...Too hot in the dark. Recalibrating.',
                },
                badges: ['🔥 Pushing Hard'],
              },
            },
            outroWinLine: {
              speaker: 'nyx',
              text: 'You baited me into over-driving my own chassis. Sable won\'t enjoy racing you.',
            },
          },
        ],
      },
      {
        id: 'cc09_fin_shims',
        kind: 'sabotage',
        icon: '🔩',
        title: 'Missing Fin-Mount Shims',
        targetLabel: 'Nyx',
        teaser: 'Slip two alignment shims out of Nyx\'s empty wing pylons so her hull shudders at speed.',
        setup: [
          { speaker: 'narrator', text: 'Nyx unbolted her flight fins in a hurry before rolling down into Hollowheart.' },
          { speaker: 'mags', text: 'Pop two brass shims out of those empty sockets. Her Spectre will buzz like a hornet past 320 km/h and spoil her flares.' },
        ],
        approaches: [
          {
            id: 'pull_shims',
            label: 'Pop the pylon shims',
            effectSummary: 'Nyx starts at 72% hull (Tier 1 aero-shudder: −5% speed) and misses vector flares on hops.',
            lines: [
              { speaker: 'narrator', text: 'Two slim brass shims drop silently into your pocket — easily returned after the flag.' },
              { speaker: 'mags', text: 'Don\'t lose those, kid. She will want them back when she bolts her wings on for Crownfall.' },
            ],
            targets: {
              nyx: {
                paceMul: 0.92,
                startHull: 72,
                mistakeMul: 1.8,
                traitDeltas: { landingSkill: -0.5 },
                barks: {
                  passed: 'Loose pylon shims. Clever, rookie.',
                },
                badges: ['🔩 Aero Shudder'],
              },
            },
            outroWinLine: {
              speaker: 'nyx',
              text: 'My brass shims, please. ...Good hands, though.',
            },
          },
        ],
      },
      {
        id: 'cc09_glare_lamps',
        kind: 'paddock',
        icon: '💡',
        title: 'Glare Lamps in the Mouth',
        targetLabel: 'Whole Grid · You → P2',
        teaser: 'Tilt the mining work-lights right into the geode entrance — an old canyon miner\'s trick.',
        setup: [
          { speaker: 'narrator', text: 'Four towering halogen rigs illuminate the pit lane beside Hollowheart\'s gaping tunnel mouth.' },
          { speaker: 'mags', text: 'Tilt those stands fifteen degrees downrange and pull your dark visor. Everybody ahead hits the crystals half-blinking.' },
        ],
        approaches: [
          {
            id: 'aim_lamps',
            label: 'Aim the floodlights',
            effectSummary: 'You start P2; the rival pack brakes cautiously into the dark caverns with slower pace.',
            lines: [
              { speaker: 'narrator', text: 'Brilliant white glare bounces off the crystal archways as the grid lines up.' },
              { speaker: 'vex', text: 'WHOA — my eyes! Who pointed the mine lamps into the tunnel?!' },
            ],
            playerGridSlot: 1,
            fieldModifier: {
              paceMul: 0.85,
              throttleCap: 0.9,
              mistakeMul: 1.7,
              startDelaySec: 1.4,
              barks: {
                start: 'Gah! Who aimed the work lamps straight into the cavern mouth?!',
              },
              badges: ['💡 Dazzled'],
            },
            outroWinLine: {
              speaker: 'mags',
              text: 'Old Dustveil mining trick. Works every decade.',
            },
          },
        ],
      },
    ],
  },

  // ============================================================================================
  // ACT IV · THE CROWN
  // ============================================================================================
  cc10: {
    paddockIntro:
      'Sable starts on pole with Rook parked right in front of you. Everything we built across three acts pays off tonight.',
    plays: [
      {
        id: 'cc10_rook_memo',
        kind: 'morale',
        icon: '📨',
        title: 'Rook\'s Termination Memo',
        targetLabel: 'Rook Halden',
        teaser: 'Show Sable\'s loyal wingman what Vantorre Works actually planned for him next season.',
        setup: [
          { speaker: 'narrator', text: 'Beneath the starlight stadium floodlights, Rook adjusts his straps right in front of your nose.' },
          { speaker: 'mags', text: 'Remember that Vantorre legal clerk? Sent me next season\'s driver roster. Rook isn\'t on it.' },
        ],
        approaches: [
          {
            id: 'hand_memo',
            label: 'Slide the HR memo onto his console',
            effectSummary: 'Rook quits blocking for Sable, moves aside cleanly when you close, and drops to the back.',
            lines: [
              { speaker: 'narrator', text: 'Rook reads two lines: "Effective post-Crownfall: Warden seat reassigned. Terminate Halden retainer."' },
              { speaker: 'rook', text: 'Four seasons I held the wall for her. ...Folded away like a spare strut.' },
              { speaker: 'rook', text: 'Line up, Dustveil. I won\'t be in your mirrors tonight.' },
            ],
            gridMoveToBack: ['rook'],
            targets: {
              rook: {
                paceMul: 0.85,
                startDelaySec: 2.0,
                yieldToPlayer: true,
                traitDeltas: { defending: -1.0, aggression: -0.4 },
                barks: {
                  start: 'Tell Sable I read the roster memo.',
                  yield: 'Wall is wide open, Dustveil. Go take the Crown.',
                },
                badges: ['📨 Quit Vantorre'],
              },
            },
            outroWinLine: {
              speaker: 'rook',
              text: 'Ms. Vantorre asked why I didn\'t block. I handed her the memo. Felt good.',
            },
          },
          {
            id: 'bluff_sable',
            label: 'Tell Sable Rook is throwing the race',
            effectSummary: 'Sable snaps at Rook over open radio — both lose composure, Rook backs off, Sable makes rare errors.',
            lines: [
              { speaker: 'narrator', text: 'You loudly thank Rook in front of Sable\'s crew chief "for leaving the inside open at Turn 1."' },
              { speaker: 'sable', text: 'Halden?! If you let that scrap pod past you, don\'t bother coming back to the tower!' },
              { speaker: 'rook', text: '...I didn\'t agree to anything, ma\'am. Wait — why are you yelling at ME?' },
            ],
            targets: {
              rook: {
                paceMul: 0.88,
                yieldToPlayer: true,
                traitDeltas: { defending: -0.85 },
                barks: { yield: 'Forget it. I am done taking orders from that tower.' },
                badges: ['💢 Fed Up'],
              },
              sable: {
                paceMul: 0.94,
                mistakeMul: 2.0,
                traitDeltas: { consistency: -0.22, aggression: 0.15 },
                barks: {
                  start: 'If I want something done properly, I do it myself!',
                  passed: 'HALDEN! WHERE WERE YOU?!',
                },
                badges: ['😤 Furious'],
              },
            },
            outroWinLine: {
              speaker: 'sable',
              text: 'Halden is fired. And you — you are insufferable.',
            },
          },
        ],
      },
      {
        id: 'cc10_nyx_backdoor',
        kind: 'sabotage',
        icon: '🔑',
        title: 'Nyx\'s Factory Backdoor',
        targetLabel: 'Sable Vantorre',
        teaser: 'Nyx designed the Crownline — and she still remembers the showroom diagnostic PIN.',
        setup: [
          { speaker: 'narrator', text: 'Sable is smiling for holo-cameras on the stage while her black-and-gold Crownline gleams on pole.' },
          { speaker: 'nyx', text: 'I built that ECU myself. Punch 4-0-9-1 into the tail port and it locks into Showroom Demo Mode. Ninety percent ceiling. Runs warm.' },
          { speaker: 'mags', text: 'She stole your name off the drawings, Nyx. Seems fair you keep the password.' },
        ],
        approaches: [
          {
            id: 'showroom_mode',
            label: 'Trigger Showroom Demo Mode',
            effectSummary: 'Sable\'s Crownline caps at 90% throttle, runs +18% hotter, launches sluggishly, and skips risky cuts.',
            lines: [
              { speaker: 'narrator', text: 'Mags strolls behind the pole position with a diagnostic wand. *Beep-beep-beep-boop.* Amber LED blinks: "DEMO."' },
              { speaker: 'nyx', text: 'My signature is still in the firmware, Sable. Enjoy the showroom.' },
            ],
            targets: {
              sable: {
                paceMul: 0.89,
                throttleCap: 0.9,
                startDelaySec: 1.6,
                mistakeMul: 1.8,
                traitDeltas: { risk: -0.45 },
                condition: { heatRateMult: 1.18, weightScale: 0.95 },
                barks: {
                  start: 'Wait — why does my dash say SHOWROOM LIMITER?! NYX!!',
                  overheat: 'My Crownline NEVER overheats! Somebody hacked my ECU!',
                  passed: 'Impossible! Why won\'t this pod pull past ninety percent?!',
                },
                badges: ['🔑 Showroom Limiter', '🔥 Running Warm'],
              },
            },
            outroWinLine: {
              speaker: 'nyx',
              text: '4-0-9-1. Her birthday. She never even changed the factory PIN.',
            },
          },
        ],
      },
      {
        id: 'cc10_independent_pact',
        kind: 'allies',
        icon: '🤝',
        title: 'The Independent Pact',
        targetLabel: 'Allies Yield · You → P4',
        teaser: 'Everyone you won over across Acts I–III agrees to clear the lane for you and swarm Sable.',
        setup: [
          { speaker: 'narrator', text: 'Five minutes before the final. Juno, Vex, Ilsa, Dusk, and Nyx crowd around Mags\' battered workbench.' },
          { speaker: 'vex', text: 'I am done wearing Vantorre colours. You take the inside line, Dustveil — I will hold the outside.' },
          { speaker: 'ilsa', text: 'Statistically, an independent win maximizes paddock welfare. I will yield cleanly.' },
          { speaker: 'juno', text: 'We are SO taking down the tower tonight!!' },
        ],
        approaches: [
          {
            id: 'call_pact',
            label: 'Seal the pact',
            effectSummary: 'You start P4; every independent yields cleanly to you and pressures Sable into mistakes.',
            lines: [
              { speaker: 'nyx', text: 'Five pods against one empire. When you close in, we open the door. Do not waste it.' },
              { speaker: 'mags', text: 'Look at that, kid. You didn\'t just win races — you won the whole frontier.' },
            ],
            playerGridSlot: 3,
            fieldModifier: {
              paceMul: 0.87,
              throttleCap: 0.92,
              mistakeMul: 1.5,
            },
            targets: {
              juno: { yieldToPlayer: true, traitDeltas: { defending: -1 }, barks: { yield: 'Go get her, rookie! Inside line is yours!' }, badges: ['🤝 Ally'] },
              vex: { yieldToPlayer: true, traitDeltas: { defending: -1 }, barks: { yield: 'Door is open, Dustveil! Beat Sable!' }, badges: ['🤝 Ally'] },
              ilsa: { yieldToPlayer: true, traitDeltas: { defending: -1 }, barks: { yield: 'Optimal passing lane clear. Proceed.' }, badges: ['🤝 Ally'] },
              dusk: { yieldToPlayer: true, traitDeltas: { defending: -1 }, barks: { yield: 'After you, superstar! Cameras love an upset!' }, badges: ['🤝 Ally'] },
              nyx: { yieldToPlayer: true, traitDeltas: { defending: -1 }, barks: { yield: 'Take the Crown.' }, badges: ['🤝 Ally'] },
              sable: {
                paceMul: 0.9,
                mistakeMul: 2.2,
                startDelaySec: 1.4,
                traitDeltas: { consistency: -0.25 },
                barks: {
                  start: 'Are they— is the ENTIRE grid letting the rookie through?!',
                },
                badges: ['😰 Surrounded'],
              },
            },
            outroWinLine: {
              speaker: 'juno',
              text: 'BEST PACT EVER! Did you see Sable\'s face when we all waved you past?!',
            },
          },
        ],
      },
    ],
  },

  // ============================================================================================
  // SIDE EVENTS (cx01 – cx08)
  // ============================================================================================
  cx01: {
    paddockIntro:
      'Brakka\'s safety run — one wreck and you walk home. Calm the pack down so nobody crowds you into a wall.',
    plays: [
      {
        id: 'cx01_safety_lecture',
        kind: 'morale',
        icon: '📋',
        title: 'Brakka\'s Safety Lecture',
        targetLabel: 'Whole Grid',
        teaser: 'Get Brakka started on his favourite subject so the entire grid flies like careful grandparents.',
        setup: [
          { speaker: 'narrator', text: 'Brakka is wiping grease from his hands beside the start arch.' },
          { speaker: 'mags', text: 'Ask Brakka about the canyon wrecks of \'04. He will talk everybody into backing off twenty percent.' },
        ],
        approaches: [
          {
            id: 'lecture',
            label: 'Ask about the \'04 canyon pileup',
            effectSummary: 'Everyone gets spooked about wrecking: calmer pace, lower aggression, and safer routes.',
            lines: [
              { speaker: 'brakka', text: 'The \'04 pileup? Four pods went into the brine arch at once. Took two weeks to pull the fins out of the salt.' },
              { speaker: 'juno', text: 'Eek! Okay, maybe I WON\'T hold full nitro into Turn 2!' },
              { speaker: 'tamsin', text: 'I am definitely cruising at eighty percent today.' },
            ],
            fieldModifier: {
              paceMul: 0.89,
              throttleCap: 0.93,
              traitDeltas: { aggression: -0.45, risk: -0.5, nitroEagerness: -0.45 },
              barks: { start: 'Easy now... remember Brakka\'s \'04 story...' },
              badges: ['🦺 Ultra-Cautious'],
            },
            outroWinLine: {
              speaker: 'brakka',
              text: 'See? A good cautionary tale saves everybody hull plates.',
            },
          },
          {
            id: 'decaf_brakka',
            label: 'Offer Brakka extra soup first',
            effectSummary: 'Brakka launches sleepy and relaxed; you start P2 with clear air ahead.',
            lines: [
              { speaker: 'narrator', text: 'You hand Brakka a giant ladle of warm canyon stew ten minutes before lights out.' },
              { speaker: 'brakka', text: 'Now THAT is manners. Maybe I won\'t close the door so hard on you today, kid.' },
            ],
            playerGridSlot: 1,
            targets: {
              brakka: {
                paceMul: 0.88,
                startDelaySec: 1.5,
                yieldToPlayer: true,
                traitDeltas: { defending: -0.75 },
                barks: { yield: 'Plenty of room, kid. Nice and smooth.' },
                badges: ['🍲 Full & Mellow'],
              },
            },
            outroWinLine: {
              speaker: 'brakka',
              text: 'Full stomach, intact pod. Best afternoon on the salt.',
            },
          },
        ],
      },
      {
        id: 'cx01_throttle_stops',
        kind: 'sabotage',
        icon: '🧱',
        title: 'Rubber Throttle Stops',
        targetLabel: 'Whole Grid',
        teaser: 'Mags tucks soft "safety spacers" under every rival pedal so nobody runs flat-out.',
        setup: [
          { speaker: 'mags', text: 'It is a safety run, right? Nothing safer than an 88% throttle bumper under their heels.' },
        ],
        approaches: [
          {
            id: 'rubber_stops',
            label: 'Slip in the pedal spacers',
            effectSummary: 'You start P2; rivals cap at 89% throttle and sluggish pace all two laps.',
            lines: [
              { speaker: 'narrator', text: 'Four tidy rubber washers disappear under four sets of pedals.' },
              { speaker: 'mags', text: 'Brakka should thank us. Look how safe everyone is.' },
            ],
            playerGridSlot: 1,
            fieldModifier: {
              paceMul: 0.85,
              throttleCap: 0.89,
              startDelaySec: 1.2,
              barks: { passed: 'Huh — feels like something is stuck under my pedal...' },
              badges: ['🧱 Soft Pedal'],
            },
          },
        ],
      },
    ],
  },

  cx02: {
    paddockIntro:
      'Vex wants a clean duel before Vantorre\'s suits show up — which makes his new corporate crew an irresistible target.',
    plays: [
      {
        id: 'cx02_suit_mock',
        kind: 'morale',
        icon: '👔',
        title: 'Mock the Corporate Colours',
        targetLabel: 'Vex Corran',
        teaser: 'Poke at Vex\'s shiny new Vantorre Works jumpsuit right before the countdown.',
        setup: [
          { speaker: 'narrator', text: 'Vex tugs uncomfortably at the crisp white Vantorre crest stitched across his chest.' },
          { speaker: 'mags', text: 'He hates wearing their badge. Remind him who owns his mirrors now.' },
        ],
        approaches: [
          {
            id: 'mock_suit',
            label: 'Compliment his shiny new uniform',
            effectSummary: 'Vex snaps, overdrives his engines past redline, and makes costly corner mistakes.',
            lines: [
              { speaker: 'mags', text: 'Very sharp jacket, Vex. Does Sable pick out your boots too, or just your lines?' },
              { speaker: 'vex', text: 'SHUT UP! I am STILL faster than you in any colour! Drop the flag!' },
            ],
            targets: {
              vex: {
                paceMul: 0.89,
                mistakeMul: 2.5,
                traitDeltas: { consistency: -0.35, heatCeiling: 3, landingSkill: -0.35 },
                barks: {
                  start: 'I don\'t need Vantorre! Watch this launch!',
                  overheat: 'STOP COOKING! NOT TODAY!',
                },
                badges: ['💢 Rattled'],
              },
            },
            outroWinLine: {
              speaker: 'vex',
              text: 'And for the record, I picked the boots myself.',
            },
          },
          {
            id: 'remind_bosses',
            label: 'Say Vantorre is tracking his hull bill',
            effectSummary: 'Vex drives stiff and careful, throttling back on nitro and taking the safe bypass.',
            lines: [
              { speaker: 'mags', text: 'Careful in the gauntlet, Vex. Heard Vantorre docks hull repairs straight out of a rookie\'s bonus.' },
              { speaker: 'vex', text: 'I am NOT a— wait, they dock repairs?! ...Fine, I will keep it off the walls.' },
            ],
            targets: {
              vex: {
                paceMul: 0.87,
                throttleCap: 0.92,
                traitDeltas: { risk: -0.7, nitroEagerness: -0.55, heatCeiling: -12 },
                barks: { passed: 'Not scratching their paint... HEY, SLOW DOWN!' },
                badges: ['💸 Careful'],
              },
            },
          },
        ],
      },
      {
        id: 'cx02_compliance_tune',
        kind: 'sabotage',
        icon: '📋',
        title: 'Fake "Vantorre Compliance" Card',
        targetLabel: 'Vex Corran',
        teaser: 'Leave a bogus factory spec sheet on his brand-new corporate mechanic\'s bench.',
        setup: [
          { speaker: 'narrator', text: 'A nervous young Vantorre mechanic is double-checking Vex\'s Lancer from a binder.' },
          { speaker: 'mags', text: 'Slip a "Standard Compliance Detune" page into his binder. Corporate kids never argue with laminated paper.' },
        ],
        approaches: [
          {
            id: 'detune_card',
            label: 'Slip in the detune sheet',
            effectSummary: 'Mechanic cheerfully dials Vex down: 40% nitro tank, 89% throttle cap, and −1.8 s launch.',
            lines: [
              { speaker: 'narrator', text: 'The mechanic nods solemnly at the laminated page and turns two brass screws way down.' },
              { speaker: 'mags', text: 'Nothing beats bureaucracy with a torque wrench.' },
            ],
            targets: {
              vex: {
                paceMul: 0.86,
                throttleCap: 0.89,
                startDelaySec: 1.8,
                condition: { tankCapFrac: 0.4, weightScale: 0.94 },
                barks: {
                  start: 'Why does my Lancer feel like a delivery van?!',
                  tank_low: 'Forty percent nitro?! What did those suits DO to my pod?!',
                },
                badges: ['📋 Detuned'],
              },
            },
            outroWinLine: {
              speaker: 'vex',
              text: 'My new mechanic said it was "within compliance"! I am throwing that binder into the wash!',
            },
          },
        ],
      },
    ],
  },

  cx03: {
    paddockIntro:
      'Vantorre\'s knockout circus — you only need one pod behind you each lap. Make sure it is never you.',
    plays: [
      {
        id: 'cx03_sponsor_drama',
        kind: 'morale',
        icon: '🎪',
        title: 'Sponsor Box Bait',
        targetLabel: 'Vex & Kade',
        teaser: 'Stir up the two nitro hotheads so they fight each other instead of watching the lap clock.',
        setup: [
          { speaker: 'mags', text: 'Knockout rewards cool heads. Good thing Vex and Kade don\'t own any.' },
        ],
        approaches: [
          {
            id: 'camera_bait',
            label: 'Tell Kade cameras only film whoever beats Vex',
            effectSummary: 'Kade and Vex duel recklessly, burning nitro early and taking mistakes.',
            lines: [
              { speaker: 'kade', text: 'Wait — if I pass Vex on Lap 1 I get a close-up?! Hold my helmet!' },
              { speaker: 'vex', text: 'Try it, scrapyard, and you are going home on Lap 1!' },
            ],
            targets: {
              vex: {
                paceMul: 0.9,
                mistakeMul: 2.2,
                traitDeltas: { consistency: -0.3, heatCeiling: 3 },
                barks: { overheat: 'Stop crowding me, Kade, my needles are pegged!' },
                badges: ['💢 Baited'],
              },
              kade: {
                paceMul: 0.88,
                mistakeMul: 2.5,
                traitDeltas: { consistency: -0.35, heatCeiling: 4 },
                barks: { start: 'VEX! SMILE FOR THE CAMERAS!' },
                badges: ['🎥 Camera-Mad'],
              },
            },
          },
          {
            id: 'lap_count_bluff',
            label: 'Tell them it\'s a 5-lap marathon',
            effectSummary: 'The field conserves fuel and pace early instead of sprinting for the cutoff line.',
            lines: [
              { speaker: 'mags', text: 'Shame they stretched tonight to five laps — gotta save hull early, folks.' },
              { speaker: 'ossa', text: 'Five laps? Better cruise nice and easy on the first two.' },
            ],
            fieldModifier: {
              paceMul: 0.89,
              throttleCap: 0.93,
              traitDeltas: { nitroEagerness: -0.5 },
              barks: { start: 'Saving fuel for lap five... wait, how many laps is this?!' },
              badges: ['🕰️ Pacing Wrong'],
            },
          },
        ],
      },
      {
        id: 'cx03_grid_tar',
        kind: 'paddock',
        icon: '🛢️',
        title: 'Warm Pit-Lane Tar',
        targetLabel: 'Whole Grid · You → P1',
        teaser: 'Start right on pole while the sponsor paddock\'s cheap fuel slows the knockout field.',
        setup: [
          { speaker: 'mags', text: 'Vantorre cheaped out on the exhibition fuel barrels AND forgot to lock the grid list. Shame.' },
        ],
        approaches: [
          {
            id: 'pole_and_fuel',
            label: 'Claim pole & skip their fuel',
            effectSummary: 'You start on pole (P1); rivals launch +1.8 s late and run at softer knockout pace.',
            lines: [
              { speaker: 'narrator', text: 'You roll straight into the front box while four rivals cough through Vantorre\'s budget exhibition fuel.' },
              { speaker: 'mags', text: 'Stay out front and watch them eliminate each other in the mirrors.' },
            ],
            playerGridSlot: 0,
            fieldModifier: {
              paceMul: 0.85,
              throttleCap: 0.9,
              startDelaySec: 1.8,
              mistakeMul: 1.6,
              badges: ['⛽ Budget Fuel'],
            },
          },
        ],
      },
    ],
  },

  cx04: {
    paddockIntro:
      'Ilsa wants "clean experimental data" on Ashfall Foundry. Nothing ruins a scientist\'s lap faster than a mystery variable.',
    plays: [
      {
        id: 'cx04_confound_data',
        kind: 'morale',
        icon: '📈',
        title: 'Confound the Variable',
        targetLabel: 'Ilsa Marrow',
        teaser: 'Tweak Ilsa\'s pre-race clipboard or dare her to test a cautious thermal baseline.',
        setup: [
          { speaker: 'narrator', text: 'Ilsa is calibrating her tablet against the glowing foundry vents.' },
          { speaker: 'mags', text: 'She loves neat numbers. Give her messy ones.' },
        ],
        approaches: [
          {
            id: 'fake_chart',
            label: 'Swap her track-temp readout',
            effectSummary: 'Ilsa over-cools early, drops her heat ceiling, and launches +1.6 s late checking gauges.',
            lines: [
              { speaker: 'ilsa', text: 'Ambient floor reading is forty degrees above last week? Curious. I must lower my margin.' },
              { speaker: 'mags', text: 'Best kind of lab work: the kind where we win.' },
            ],
            targets: {
              ilsa: {
                paceMul: 0.88,
                startDelaySec: 1.6,
                traitDeltas: { heatCeiling: -14, risk: -0.4 },
                barks: {
                  start: 'Logging anomalous ambient heat... wait, green light!',
                  passed: 'Your engines aren\'t overheating? My sensor is lying!',
                },
                badges: ['📈 Bad Data'],
              },
            },
            outroWinLine: {
              speaker: 'ilsa',
              text: 'You taped a pocket warmer to my thermometer. ...Honestly, that belongs in a textbook.',
            },
          },
          {
            id: 'baseline_dare',
            label: 'Ask for a "no-coolant Lap 1" control test',
            effectSummary: 'Ilsa runs Lap 1 conserving coolant and over-pushes Lap 2 with mistakes.',
            lines: [
              { speaker: 'mags', text: 'Real scientists run a control lap first, Ilsa. Prove the chassis works before dumping cryo.' },
              { speaker: 'ilsa', text: 'A valid methodological point. Very well — reduced cryo on Lap 1.' },
            ],
            targets: {
              ilsa: {
                paceMul: 0.89,
                startTankFrac: 0.35,
                mistakeMul: 1.9,
                barks: { tank_low: 'Control phase complete — wait, where did the rookie go?!' },
                badges: ['🧪 Control Lap'],
              },
            },
          },
        ],
      },
      {
        id: 'cx04_tap_brine',
        kind: 'sabotage',
        icon: '🧊',
        title: 'Lukewarm Test Flask',
        targetLabel: 'Ilsa Marrow',
        teaser: 'Dilute her prototype cryo-loop with warm foundry water.',
        setup: [
          { speaker: 'mags', text: 'A pinch of lukewarm water in her experimental flask. Still cools — just not flat-out.' },
        ],
        approaches: [
          {
            id: 'dilute_flask',
            label: 'Dilute the test coolant',
            effectSummary: 'Ilsa\'s coolant caps at 40% at half strength with 89% throttle cap and slower pace.',
            lines: [
              { speaker: 'narrator', text: 'You top off her experimental loop with warm kettle water before the valves seal.' },
              { speaker: 'mags', text: 'Let\'s see what her graph makes of THAT.' },
            ],
            targets: {
              ilsa: {
                paceMul: 0.86,
                throttleCap: 0.89,
                condition: { tankCapFrac: 0.4, coolantEffMult: 0.45, heatRateMult: 1.2 },
                barks: {
                  tank_low: 'Cryo efficiency dropped fifty percent! Wait — Orrin!!',
                  overheat: 'Contaminated coolant sample! Abort— no, finish the lap!',
                },
                badges: ['🧪 Diluted Cryo'],
              },
            },
          },
        ],
      },
    ],
  },

  cx05: {
    paddockIntro:
      'Dusk\'s live holo-feed knockout on Whiteout Ridge — cameras, snowballs, and Brakka\'s soup pot are all fair game.',
    plays: [
      {
        id: 'cx05_soup_and_cameras',
        kind: 'morale',
        icon: '🍲',
        title: 'Extra-Spicy Soup & Ratings',
        targetLabel: 'Dusk, Brakka & Juno',
        teaser: 'Use Dusk\'s ratings obsession or Brakka\'s legendary soup pot to distract the pack.',
        setup: [
          { speaker: 'narrator', text: 'Steam rises from a giant kettle behind the snowbank while holo-drones circle overhead.' },
        ],
        approaches: [
          {
            id: 'spice_soup',
            label: 'Add ghost peppers to the paddock soup',
            effectSummary: 'Brakka and Juno launch watering-eyed with extra mistakes; Dusk laughs and misses his start.',
            lines: [
              { speaker: 'brakka', text: '*gulp* WHOA. That is... lively. Keeps the frost off, though.' },
              { speaker: 'juno', text: 'HOT! HOT! SOMEBODY HAND ME A SNOWBALL TO EAT!' },
              { speaker: 'dusk', text: 'Haha! Cameras, get Juno\'s face! —Wait, lights?!' },
            ],
            targets: {
              brakka: { paceMul: 0.89, mistakeMul: 2.0, barks: { start: 'Whew! Spicy soup clears the sinuses— and the eyes!' }, badges: ['🌶️ Spicy Soup'] },
              juno: { paceMul: 0.88, mistakeMul: 2.3, barks: { start: 'Still spicy! Flying with my visor cracked open!' }, badges: ['🌶️ Teary-Eyed'] },
              dusk: { paceMul: 0.89, startDelaySec: 1.8, mistakeMul: 2.2, barks: { start: 'Wait, we\'re racing?! I was filming Juno!' }, badges: ['🎥 Distracted'] },
            },
          },
          {
            id: 'airtime_bonus',
            label: 'Announce a "Biggest Air" trophy',
            effectSummary: 'Dusk and Juno throw away lap time chasing jumps and botching black-ice exits.',
            lines: [
              { speaker: 'dusk', text: 'A Biggest Air trophy?! Forget the apexes, watch me touch the clouds!' },
              { speaker: 'juno', text: 'Ooh, I can jump further than Dusk! Watch my nitro!' },
            ],
            targets: {
              dusk: { paceMul: 0.88, mistakeMul: 2.5, traitDeltas: { consistency: -0.35, landingSkill: -0.4 }, badges: ['🎥 Jump-Crazy'] },
              juno: { paceMul: 0.88, mistakeMul: 2.4, traitDeltas: { consistency: -0.35, landingSkill: -0.35 }, badges: ['🚀 Jump-Crazy'] },
              ilsa: { paceMul: 0.91, badges: ['🤦 Annoyed'] },
            },
          },
        ],
      },
      {
        id: 'cx05_frosted_skids',
        kind: 'sabotage',
        icon: '❄️',
        title: 'Frosted Grid Skids',
        targetLabel: 'Whole Grid · You → P1',
        teaser: 'Mist the rival starting boxes and claim pole right in front of the snow-cameras.',
        setup: [
          { speaker: 'mags', text: 'Little splash of water under the other skids and you get the clean front slot.' },
        ],
        approaches: [
          {
            id: 'frost_grid',
            label: 'Claim pole & ice the grid',
            effectSummary: 'You start on pole (P1); every rival slips off the line (+2.0 s) and runs cautious pace.',
            lines: [
              { speaker: 'narrator', text: 'Four pods fishtail across shiny glaze at lights out while you rocket cleanly away.' },
              { speaker: 'dusk', text: 'Whoa — great television, terrible traction!' },
            ],
            playerGridSlot: 0,
            fieldModifier: {
              paceMul: 0.85,
              throttleCap: 0.9,
              startDelaySec: 2.0,
              mistakeMul: 1.6,
              badges: ['❄️ Frosted Grid'],
            },
          },
        ],
      },
    ],
  },

  cx06: {
    paddockIntro:
      'Nyx put her wings back on to show you the Crownline\'s home bridges. She is terrifyingly quick in the air.',
    plays: [
      {
        id: 'cx06_prototype_memory',
        kind: 'morale',
        icon: '🌫️',
        title: 'Ask About the First Crownline',
        targetLabel: 'Nyx',
        teaser: 'Get Nyx talking about the week she sketched the Crownline on these very towers.',
        setup: [
          { speaker: 'narrator', text: 'Nyx stands quietly on the windward rail, looking out across the mist.' },
          { speaker: 'mags', text: 'She is in teaching mode, not war mode. Remind her why she invited you up here.' },
        ],
        approaches: [
          {
            id: 'ask_sketch',
            label: 'Ask her to show you her safe line first',
            effectSummary: 'Nyx flies like a mentor instead of an assassin: gentler pace, safer routes, zero aggression.',
            lines: [
              { speaker: 'mags', text: 'If you are teaching the kid your bridge lines, Nyx, slow down enough so they can actually read them.' },
              { speaker: 'nyx', text: '...Fair point. Stay on my tail through Span 2 and watch my nose angle.' },
            ],
            targets: {
              nyx: {
                paceMul: 0.89,
                startDelaySec: 1.4,
                traitDeltas: { aggression: -0.45, risk: -0.5, pace: -0.03 },
                barks: {
                  start: 'Watch my line across the terrace. Follow it.',
                  passed: 'Good. You learn fast.',
                },
                badges: ['🧭 Mentoring'],
              },
            },
            outroWinLine: {
              speaker: 'nyx',
              text: 'You didn\'t need me to hold back long. Good.',
            },
          },
          {
            id: 'ask_crash',
            label: 'Ask which bridge caused her old crash',
            effectSummary: 'Old memories make Nyx hesitate on the void gap and crosswind returns.',
            lines: [
              { speaker: 'narrator', text: 'Nyx\'s gaze lingers on the third causeway, where the cloud gap drops away into white nothing.' },
              { speaker: 'nyx', text: '...Span 3. Crosswind snapped a rudder pin. Let us fly.' },
            ],
            targets: {
              nyx: {
                paceMul: 0.88,
                mistakeMul: 2.0,
                traitDeltas: { risk: -0.65, consistency: -0.2 },
                barks: { passed: '...Span 3 still bites. Clean pass.' },
                badges: ['🌫️ Haunted'],
              },
            },
          },
        ],
      },
      {
        id: 'cx06_wingtip_tape',
        kind: 'sabotage',
        icon: '⚖️',
        title: 'Stripped Wingtip Balance Tape',
        targetLabel: 'Nyx',
        teaser: 'Peel two lead balance strips off Nyx\'s flight fins so the skyway wind tugs her wings.',
        setup: [
          { speaker: 'mags', text: 'Flying pods live on feather-weight balance. Peel two tiny strips off her fin tips and the gusts do the rest.' },
        ],
        approaches: [
          {
            id: 'peel_tape',
            label: 'Peel the fin balance strips',
            effectSummary: 'Nyx fights crosswind drift and aero-drag (−10% pace, 89% throttle cap, slower glides).',
            lines: [
              { speaker: 'narrator', text: 'Two strips of grey lead tape peel away clean without leaving a scratch.' },
              { speaker: 'mags', text: 'She will notice by Span 1 — and probably respect the craft.' },
            ],
            targets: {
              nyx: {
                paceMul: 0.87,
                throttleCap: 0.89,
                crosswindImpairment: 0.75,
                condition: { weightScale: 0.92 },
                barks: {
                  start: '...Starboard fin is light. Mags Orrin, you never change.',
                },
                badges: ['⚖️ Unbalanced Fins'],
              },
            },
          },
        ],
      },
    ],
  },

  cx07: {
    paddockIntro:
      'Vantorre\'s "voluntary safety inspection" on Deadwind Mesa. Turn their own bureaucracy against them.',
    plays: [
      {
        id: 'cx07_paperwork',
        kind: 'morale',
        icon: '📑',
        title: 'Inspect the Inspectors',
        targetLabel: 'Rook & Stewards',
        teaser: 'Drown Vantorre\'s safety stewards in their own forty-page regulations.',
        setup: [
          { speaker: 'narrator', text: 'Three Vantorre stewards hover near Rook\'s bay clutching embossed clipboards.' },
          { speaker: 'mags', text: 'Nothing paralyses a corporate steward faster than their own rulebook.' },
        ],
        approaches: [
          {
            id: 'checklist',
            label: 'Hand Rook a 40-page safety checklist',
            effectSummary: 'Rook stops blocking and drives by the book; Oro chuckles and gives you clean room.',
            lines: [
              { speaker: 'mags', text: 'Regulation 94-C says every participating Vantorre pilot signs all forty pages before launch. Here is a pen, Rook.' },
              { speaker: 'rook', text: '...I am still signing page twelve when the lights start?!' },
              { speaker: 'oro', text: 'Ha! Always read the footnotes, Halden.' },
            ],
            targets: {
              rook: {
                paceMul: 0.88,
                startDelaySec: 2.4,
                yieldToPlayer: true,
                traitDeltas: { defending: -0.95 },
                barks: {
                  start: 'Still stowing the clipboard— wait, GREEN?!',
                  yield: 'Regulation 94-C says leave two widths. Passing clean.',
                },
                badges: ['📑 Buried in Forms'],
              },
              oro: {
                paceMul: 0.91,
                yieldToPlayer: true,
                barks: { yield: 'Clean line ahead, youngster. Show the stewards.' },
                badges: ['🤝 Respectful'],
              },
            },
            outroWinLine: {
              speaker: 'oro',
              text: 'The stewards had to file forty pages of "no violations." Priceless.',
            },
          },
          {
            id: 'audit_field',
            label: 'Demand a live crosswind speed cap',
            effectSummary: 'All rivals obey the "voluntary safety ceiling" — slower pace and zero aggressive blocks.',
            lines: [
              { speaker: 'mags', text: 'If this is a safety run on the live feed, stewards, surely everybody runs polite speeds on the ridge?' },
              { speaker: 'announcer', text: 'The stewards awkwardly nod on camera and announce an advisory pace limit!' },
            ],
            fieldModifier: {
              paceMul: 0.88,
              throttleCap: 0.92,
              traitDeltas: { defending: -0.6, aggression: -0.4 },
              barks: { start: 'Keeping it polite for the stewards\' cameras...' },
              badges: ['🦺 Advisory Pace'],
            },
          },
        ],
      },
      {
        id: 'cx07_demo_limiter',
        kind: 'sabotage',
        icon: '🔒',
        title: 'Stewards\' Inspection Map',
        targetLabel: 'Whole Grid · You → P2',
        teaser: 'Convince the stewards to upload their "inspection limiter" onto every rival ECU — except ours.',
        setup: [
          { speaker: 'mags', text: 'Their diagnostic plug doesn\'t even fit our old Dustveil stock wiring. Tragic.' },
        ],
        approaches: [
          {
            id: 'inspection_map',
            label: 'Let them flash the rival pods',
            effectSummary: 'You start P2; every rival runs capped at 89% throttle and sluggish pace.',
            lines: [
              { speaker: 'narrator', text: 'The stewards solemnly flash Rook, Oro, Brakka, and Ilsa — then stare baffled at your vintage Dustveil plugs.' },
              { speaker: 'mags', text: 'Sorry, gents! Analog wiring! Guess we fly unrestricted!' },
            ],
            playerGridSlot: 1,
            fieldModifier: {
              paceMul: 0.85,
              throttleCap: 0.89,
              startDelaySec: 1.4,
              badges: ['🔒 Safety Limiter'],
            },
          },
        ],
      },
    ],
  },

  cx08: {
    paddockIntro: '',
    lockedNote:
      'Mags Orrin: "Put the wrench down, kid. No wingman, no bought teams, no tricks. Sable asked for an honest duel — beat her clean."',
    plays: [],
  },
};

export function getEventPaddock(eventId: string): EventPaddockConfig | null {
  return EVENT_PADDOCK[eventId] ?? null;
}

export interface PaddockTierMeta {
  label: string;
  tone: 'clean' | 'edge' | 'tilted' | 'stacked';
  hint: string;
}

export function describePaddockTier(armedCount: number, totalPlays: number): PaddockTierMeta {
  if (armedCount <= 0) {
    return {
      label: 'Clean Run',
      tone: 'clean',
      hint: 'Full-speed rivals. Earns a Clean laurel on your trophy.',
    };
  }
  if (armedCount === 1) {
    return {
      label: t('An Edge ({armed}/{total})', { armed: armedCount, total: totalPlays }),
      tone: 'edge',
      hint: 'Key threat rattled or weakened — still a real race.',
    };
  }
  if (armedCount === 2 && totalPlays >= 3) {
    return {
      label: t('Tilted Grid ({armed}/{total})', { armed: armedCount, total: totalPlays }),
      tone: 'tilted',
      hint: 'Morale hit plus hardware sabotage — noticeable breathing room.',
    };
  }
  return {
    label: t('Stacked Deck ({armed}/{total})', { armed: armedCount, total: totalPlays }),
    tone: 'stacked',
    hint: 'Maximum paddock chaos — whole grid tilted heavily in your favour.',
  };
}

/** Compiles armed Paddock Plays into concrete `AiRaceEntry` modifiers, grid overrides, and UI badges. */
export function resolveEventPaddock(
  ev: CampaignEvent,
  armed: ReadonlyMap<string, string>
): ResolvedEventPaddock {
  const cfg = getEventPaddock(ev.id);
  const activePlays: ArmedPaddockPlay[] = [];
  if (cfg && armed.size > 0) {
    for (const play of cfg.plays) {
      const appId = armed.get(play.id);
      if (!appId) continue;
      const approach = play.approaches.find((a) => a.id === appId) ?? play.approaches[0];
      if (approach) activePlays.push({ play, approach });
    }
  }

  let playerGridSlot: number | undefined;
  const moveBack = new Set<RivalId>();
  const modByRival = new Map<RivalId, RivalModifiers>();

  // Apply field-wide modifiers first so specific targeted rival barks take priority.
  for (const { approach } of activePlays) {
    if (approach.playerGridSlot !== undefined) {
      playerGridSlot =
        playerGridSlot === undefined
          ? approach.playerGridSlot
          : Math.min(playerGridSlot, approach.playerGridSlot);
    }
    if (approach.gridMoveToBack) {
      for (const id of approach.gridMoveToBack) moveBack.add(id);
    }
    if (approach.fieldModifier) {
      for (const r of ev.rivals) {
        modByRival.set(r.id, mergeRivalModifiers(modByRival.get(r.id), approach.fieldModifier));
      }
    }
  }
  for (const { approach } of activePlays) {
    if (approach.targets) {
      for (const r of ev.rivals) {
        const tm = approach.targets[r.id];
        if (tm) modByRival.set(r.id, mergeRivalModifiers(modByRival.get(r.id), tm));
      }
    }
  }

  let grid = ev.grid ? ev.grid.slice() : undefined;
  if (moveBack.size > 0) {
    const baseOrder = grid ?? ev.rivals.map((r) => r.id);
    const front = baseOrder.filter((id) => !moveBack.has(id));
    const back = baseOrder.filter((id) => moveBack.has(id));
    grid = [...front, ...back];
  }

  const rivalBadges = new Map<RivalId, string[]>();
  const rivals: AiRaceEntry[] = ev.rivals.map((r) => {
    const m = modByRival.get(r.id);
    if (m?.badges && m.badges.length > 0) rivalBadges.set(r.id, m.badges);
    return m ? { id: r.id, mod: r.mod, modifiers: m } : { id: r.id, mod: r.mod };
  });

  return { rivals, playerGridSlot, grid, rivalBadges, activePlays };
}

const CLEAN_WIN_LINES: string[] = [
  'Not a single paddock trick. Pure flying — nobody in that tower can argue with that.',
  'Clean wrench, clean grid, clean trophy. You are making an old mechanic proud, kid.',
  'Zero sabotage and you still took them apart. Save that laurel.',
  'No gimmicks, no excuses — just two engines and better hands.',
];

const SCHEMER_WIN_CLOSERS: string[] = [
  'Not how they teach it in the rulebook. Good thing Vantorre wrote the rulebook.',
  'A win is a win, kid. Come back and beat them clean whenever you want the laurel.',
  'Half the paddock is glaring at my toolbox. I consider that a compliment.',
  'Brains before the flag, throttle after it. That is how an independent survives.',
];

/** Reactive post-race banter responding to Clean runs, Paddock Plays, or the Race 1 paddock unlock. */
export function getPaddockOutroLines(
  ev: CampaignEvent,
  met: boolean,
  activePlays: ArmedPaddockPlay[],
  firstRacePaddockJustUnlocked: boolean
): PaddockStoryLine[] {
  const hash = ev.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  if (met) {
    if (activePlays.length === 0) {
      if (ev.id === 'cx08') return [];
      return [{ speaker: 'mags', text: CLEAN_WIN_LINES[hash % CLEAN_WIN_LINES.length] }];
    }
    const out: PaddockStoryLine[] = [];
    for (const { approach } of activePlays) {
      if (approach.outroWinLine && out.length < 2) out.push(approach.outroWinLine);
    }
    out.push({ speaker: 'mags', text: SCHEMER_WIN_CLOSERS[hash % SCHEMER_WIN_CLOSERS.length] });
    return out;
  }
  if (firstRacePaddockJustUnlocked) {
    return [
      {
        speaker: 'mags',
        text: 'Quick pack out there, huh? Next run, take a walk through the paddock with me before lights out — I know a few off-book ways to tilt the grid.',
      },
    ];
  }
  if (activePlays.length === 0 && (getEventPaddock(ev.id)?.plays.length ?? 0) > 0) {
    return [
      {
        speaker: 'mags',
        text: 'Tough grid to beat straight up. Line up clean again — or visit the paddock and rattle a few helmets first.',
      },
    ];
  }
  return [];
}

/** Reactive briefing callback in the Finale (Race 10) based on the player's reputation across Acts I–III. */
export function getFinaleReputationLines(cleanWinsBeforeFinale: number, totalWinsBeforeFinale: number): PaddockStoryLine[] {
  if (totalWinsBeforeFinale === 0) return [];
  if (cleanWinsBeforeFinale >= totalWinsBeforeFinale) {
    return [
      {
        speaker: 'sable',
        text: 'No sponsors, no paddock tricks, nine clean grids... how are you still here?',
      },
      {
        speaker: 'mags',
        text: 'She is actually nervous, kid. You didn\'t even touch her toolbox yet.',
      },
    ];
  }
  if (cleanWinsBeforeFinale <= Math.floor(totalWinsBeforeFinale / 2)) {
    return [
      {
        speaker: 'sable',
        text: 'Half the paddock claims their pods catch fire whenever Mags Orrin walks past. I doubled security around my Crownline.',
      },
      {
        speaker: 'mags',
        text: 'Relax, Sable. Good mechanics never touch anything while security is looking.',
      },
    ];
  }
  return [];
}
