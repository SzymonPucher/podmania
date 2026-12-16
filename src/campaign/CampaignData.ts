import type { PodModificationId } from '../types';
import type { RivalId } from '../race/RivalRoster';

/**
 * The Canyon Crown: a ten-race story campaign against AI rivals on campaign-only tracks.
 * See docs/proposals/ai-campaign-design.md for the design notes behind it.
 */

export type CampaignSpeaker = RivalId | 'mags' | 'you' | 'announcer';

export interface StoryLine {
  speaker: CampaignSpeaker;
  text: string;
}

export type CampaignObjective =
  | { kind: 'podium' }
  | { kind: 'win' }
  | { kind: 'beat'; rival: RivalId };

export interface CampaignRivalEntry {
  id: RivalId;
  mod: PodModificationId;
}

export interface CampaignEvent {
  id: string;
  /** 1-based order in the campaign. */
  number: number;
  act: number;
  mapId: string;
  title: string;
  laps: number;
  objective: CampaignObjective;
  /** The rival the event is about (boss of the act, or the one the story follows). */
  featured: RivalId;
  rivals: CampaignRivalEntry[];
  /** Start order from the front when the story needs one; otherwise the slowest start ahead. */
  grid?: RivalId[];
  /** Advice on the mod to bring, shown in the briefing. */
  tip: string;
  briefing: StoryLine[];
  outroWin: StoryLine[];
  outroLose: StoryLine[];
}

export interface CampaignAct {
  number: number;
  title: string;
  blurb: string;
}

export const CAMPAIGN_TITLE = 'The Canyon Crown';

export const CAMPAIGN_INTRO =
  'Twelve seasons ago Mags Orrin was the last independent pilot to win the Canyon Crown. Since then Vantorre Works has bought the championship one team at a time. Now Mags has rebuilt an old stock pod, and signed a rookie from Dustveil Gorge to fly it.';

export const SPEAKER_NAMES: Record<'mags' | 'you' | 'announcer', string> = {
  mags: 'Mags Orrin',
  you: 'You',
  announcer: 'Track Announcer',
};

export const SPEAKER_COLORS: Record<'mags' | 'you' | 'announcer', string> = {
  mags: '#f59e0b',
  you: '#38bdf8',
  announcer: '#a3a3a3',
};

export const CAMPAIGN_ACTS: CampaignAct[] = [
  {
    number: 1,
    title: 'Dust Rookies',
    blurb: 'The open qualifiers on the desert circuits, where nobody expects a stray from Dustveil Gorge.',
  },
  {
    number: 2,
    title: 'Heat',
    blurb: 'The volcanic rounds. Engines cook, coolant is money and Vantorre Works is shopping.',
  },
  {
    number: 3,
    title: 'Thin Air',
    blurb: 'Glaciers, sky causeways and caverns, and a black pod with no name painted on it.',
  },
  {
    number: 4,
    title: 'The Crown',
    blurb: 'One race on the midnight plateau against the champion who owns everything.',
  },
];

export const CAMPAIGN_EVENTS: CampaignEvent[] = [
  {
    id: 'cc01',
    number: 1,
    act: 1,
    mapId: 'campaign_01_saltglass_flats',
    title: 'Salt and Sand',
    laps: 2,
    objective: { kind: 'podium' },
    featured: 'juno',
    rivals: [
      { id: 'juno', mod: 'nitro' },
      { id: 'brakka', mod: 'none' },
      { id: 'vex', mod: 'nitro' },
      { id: 'ossa', mod: 'none' },
      { id: 'tamsin', mod: 'cooled' },
    ],
    tip: 'The split after the start rewards nitro on the switchback climb; stock pods are quicker over the kicker valley.',
    briefing: [
      { speaker: 'mags', text: 'Welcome to the Saltglass Flats, kid. Twelve years since I last stood on this grid.' },
      { speaker: 'mags', text: 'Nobody here knows your name. Let us keep it that way until the flag drops.' },
      { speaker: 'juno', text: 'A new face! Hi, I am Juno. Try to keep up on the first turn, okay?' },
      { speaker: 'vex', text: 'Mags Orrin found herself a stray from Dustveil. How sweet. Stay out of my mirrors.' },
      { speaker: 'mags', text: 'Ignore Vex. A podium gets us into the Hoodoo Wash round. Fly clean.' },
    ],
    outroWin: [
      { speaker: 'juno', text: 'Whoa, rookie! Where did you learn to fly like that?' },
      { speaker: 'brakka', text: 'Not bad. You flare late, though. Cut your engines before you land and the pod will thank you.' },
      { speaker: 'mags', text: 'Listen to Brakka. He has not missed a landing in forty years.' },
    ],
    outroLose: [
      { speaker: 'mags', text: 'The salt bites everyone the first time. Shake it off and line up again.' },
    ],
  },
  {
    id: 'cc02',
    number: 2,
    act: 1,
    mapId: 'campaign_02_hoodoo_wash',
    title: 'Hoodoo Run',
    laps: 2,
    objective: { kind: 'podium' },
    featured: 'vex',
    rivals: [
      { id: 'vex', mod: 'nitro' },
      { id: 'brakka', mod: 'none' },
      { id: 'juno', mod: 'nitro' },
      { id: 'kade', mod: 'nitro' },
      { id: 'ossa', mod: 'none' },
    ],
    tip: 'The hurdle gauntlet is shorter but punishes any wall you touch. The bypass through the fords is longer and safe.',
    briefing: [
      { speaker: 'mags', text: 'Hoodoo Wash. Whoops, scree and a silt trench that swallows pods whole. Stay on the firm stone.' },
      { speaker: 'kade', text: 'Heard about you, Dustveil. Heard you got lucky.' },
      { speaker: 'vex', text: 'Luck runs out in the gauntlet. I take it every lap. Let us see if you have the nerve.' },
      { speaker: 'mags', text: 'The gauntlet is quicker if you thread it. The bypass never bit anybody. Your call.' },
    ],
    outroWin: [
      { speaker: 'vex', text: 'Fine. You can fly. It will not matter at the Prism Bowl.' },
      { speaker: 'juno', text: 'He is rattled! Vex never talks after a race unless he is rattled.' },
    ],
    outroLose: [
      { speaker: 'brakka', text: 'Too many walls, rookie. Smooth hands, smooth line. Again.' },
    ],
  },
  {
    id: 'cc03',
    number: 3,
    act: 1,
    mapId: 'campaign_03_prism_bowl',
    title: 'Prism Bowl Showdown',
    laps: 3,
    objective: { kind: 'beat', rival: 'vex' },
    featured: 'vex',
    rivals: [
      { id: 'vex', mod: 'nitro' },
      { id: 'juno', mod: 'nitro' },
      { id: 'brakka', mod: 'none' },
      { id: 'kade', mod: 'nitro' },
      { id: 'tamsin', mod: 'cooled' },
    ],
    tip: 'Vex clears the high twin gap on nitro. Without a boost, take the lower gap and carry speed around the big bowl.',
    briefing: [
      { speaker: 'announcer', text: 'Three laps of the Prism Bowl Speedway close out the desert qualifiers!' },
      { speaker: 'vex', text: 'This is my track, Dustveil. I jump the high gap, you take the long way. That is how it goes.' },
      { speaker: 'mags', text: 'He burns nitro on every straight and runs his engines hot. Make him use it all early.' },
      { speaker: 'mags', text: 'Finish ahead of Vex. That is the only result that matters today.' },
    ],
    outroWin: [
      { speaker: 'vex', text: 'This is not over.' },
      { speaker: 'announcer', text: 'News from the paddock: Vantorre Works has bought out Vex Corran\'s team, effective immediately.' },
      { speaker: 'mags', text: 'There it is. Vantorre buys whoever gets beaten by a nobody. We have their attention now.' },
    ],
    outroLose: [
      { speaker: 'vex', text: 'Like I said. My track.' },
      { speaker: 'mags', text: 'He spent every drop of nitro to stay ahead of you. Next time he will not have enough.' },
    ],
  },
  {
    id: 'cc04',
    number: 4,
    act: 2,
    mapId: 'campaign_04_ashfall_foundry',
    title: 'Foundry Fire',
    laps: 2,
    objective: { kind: 'podium' },
    featured: 'ilsa',
    rivals: [
      { id: 'ilsa', mod: 'cooled' },
      { id: 'oro', mod: 'cooled' },
      { id: 'vex', mod: 'nitro' },
      { id: 'juno', mod: 'nitro' },
      { id: 'tamsin', mod: 'cooled' },
    ],
    tip: 'Vent floors heat your engines even at idle. Coolant pods can stay flat out; others should lift early and use the climb route.',
    briefing: [
      { speaker: 'mags', text: 'Welcome to the heat rounds. The Ashfall Foundry vents will cook a stock engine in seconds.' },
      { speaker: 'ilsa', text: 'You must be Mags\' rookie. Heat is a currency. Spend it slowly and you can buy the whole race.' },
      { speaker: 'oro', text: 'Mags Orrin, back on a grid. I thought I would never race against your pods again.' },
      { speaker: 'mags', text: 'Oro and I go back a long way. He never wrecks. Do not count on him making mistakes.' },
    ],
    outroWin: [
      { speaker: 'ilsa', text: 'You managed your heat. Most rookies melt in the foundry.' },
      { speaker: 'mags', text: 'Word is Vantorre wants Ilsa\'s coolant patents. She has not said no yet.' },
    ],
    outroLose: [
      { speaker: 'ilsa', text: 'You spent your heat too early. Watch the gauge, not the pod in front.' },
    ],
  },
  {
    id: 'cc05',
    number: 5,
    act: 2,
    mapId: 'campaign_05_deadwind_mesa',
    title: 'Deadwind',
    laps: 2,
    objective: { kind: 'podium' },
    featured: 'rook',
    rivals: [
      { id: 'ilsa', mod: 'cooled' },
      { id: 'oro', mod: 'cooled' },
      { id: 'rook', mod: 'none' },
      { id: 'brakka', mod: 'none' },
      { id: 'kade', mod: 'nitro' },
    ],
    tip: 'Crosswinds blow you off the open ridge. Point your nose into the wind and keep away from the edge.',
    briefing: [
      { speaker: 'mags', text: 'Deadwind Mesa. The gusts up there have thrown better pilots than us off the ridge.' },
      { speaker: 'rook', text: 'Rook Halden, Vantorre Works. Ms. Vantorre asked me to take a look at you.' },
      { speaker: 'rook', text: 'If you are behind me, you stay behind me. Nothing personal.' },
      { speaker: 'brakka', text: 'Crab into the wind, rookie. Nose upwind, hands steady, and let the pod slide along the line.' },
    ],
    outroWin: [
      { speaker: 'rook', text: 'Noted.' },
      { speaker: 'announcer', text: 'Sable Vantorre was spotted in the paddock today, watching the timing screens.' },
      { speaker: 'mags', text: 'The champion herself. She does not come down from the tower for nobodies.' },
    ],
    outroLose: [
      { speaker: 'mags', text: 'The wind and Rook both pushed you around. Fly through both of them next time.' },
    ],
  },
  {
    id: 'cc06',
    number: 6,
    act: 2,
    mapId: 'campaign_06_brimstone_caldera',
    title: 'Caldera Grand Prix',
    laps: 3,
    objective: { kind: 'beat', rival: 'ilsa' },
    featured: 'ilsa',
    rivals: [
      { id: 'ilsa', mod: 'cooled' },
      { id: 'oro', mod: 'cooled' },
      { id: 'rook', mod: 'none' },
      { id: 'vex', mod: 'nitro' },
      { id: 'juno', mod: 'nitro' },
    ],
    tip: 'Thermal streams cool you down in the channel and cook you on the basalt. A coolant pod can live on the fast basalt.',
    briefing: [
      { speaker: 'announcer', text: 'The Brimstone Caldera Grand Prix: three laps inside a live volcano!' },
      { speaker: 'ilsa', text: 'Vantorre made me an offer this morning. My patents for a factory seat. I have until the flag to decide.' },
      { speaker: 'ilsa', text: 'So I will race like it is my last race as an independent. Do not expect a gift.' },
      { speaker: 'mags', text: 'Beat Ilsa. In a caldera, against the best heat manager alive. No pressure.' },
    ],
    outroWin: [
      { speaker: 'ilsa', text: 'Beaten by an independent in a hand-built pod. Vantorre can keep its factory seat.' },
      { speaker: 'ilsa', text: 'I am staying independent, Mags. Tell your rookie the coolant tips are free from now on.' },
      { speaker: 'mags', text: 'That is two teams Vantorre did not get to buy. Now the real trouble starts.' },
    ],
    outroLose: [
      { speaker: 'ilsa', text: 'Close. But the caldera rewards patience, and you were in a hurry.' },
    ],
  },
  {
    id: 'cc07',
    number: 7,
    act: 3,
    mapId: 'campaign_07_whiteout_ridge',
    title: 'Whiteout',
    laps: 2,
    objective: { kind: 'podium' },
    featured: 'nyx',
    rivals: [
      { id: 'dusk', mod: 'flying' },
      { id: 'nyx', mod: 'flying' },
      { id: 'ilsa', mod: 'cooled' },
      { id: 'brakka', mod: 'none' },
      { id: 'tamsin', mod: 'cooled' },
    ],
    tip: 'Black ice gives you no grip on the inside of the split-grip corner. Flying pods glide the valley route.',
    briefing: [
      { speaker: 'mags', text: 'The glacier rounds. Black ice, a ski jump and a bridge no wider than your pod.' },
      { speaker: 'dusk', text: 'Dusk Teral, at your service. Watch the jumps, rookie, that is where I put on the show.' },
      { speaker: 'announcer', text: 'An unregistered entry has joined the grid: a black flying pod, listed only as "Nyx".' },
      { speaker: 'mags', text: 'I have seen that chassis before. I just cannot remember where.' },
    ],
    outroWin: [
      { speaker: 'dusk', text: 'Nice flying! Did you see Nyx, though? Never says a word. Never misses a glide.' },
      { speaker: 'mags', text: 'That black pod is built like a Crownline prototype. Vantorre never sold those.' },
    ],
    outroLose: [
      { speaker: 'mags', text: 'The ice decided that one. Keep it on the grippy half and the corner is yours.' },
    ],
  },
  {
    id: 'cc08',
    number: 8,
    act: 3,
    mapId: 'campaign_08_stormcrest_sky',
    title: 'Storm Towers',
    laps: 2,
    objective: { kind: 'podium' },
    featured: 'dusk',
    rivals: [
      { id: 'dusk', mod: 'flying' },
      { id: 'nyx', mod: 'flying' },
      { id: 'rook', mod: 'none' },
      { id: 'oro', mod: 'cooled' },
      { id: 'juno', mod: 'nitro' },
    ],
    tip: 'Bridge decks have no walls. The void gap needs speed, and the crosswind return pushes you toward the drop.',
    briefing: [
      { speaker: 'mags', text: 'Stormcrest. Causeways between the towers and nothing underneath but cloud.' },
      { speaker: 'juno', text: 'Rumour says Nyx used to test pods for Vantorre. Then there was a crash and she just... vanished.' },
      { speaker: 'rook', text: 'Ms. Vantorre would prefer the black pod did not finish today. I would prefer you did not either.' },
      { speaker: 'mags', text: 'Rook is blocking for the champion now. Podium, and stay away from the edges.' },
    ],
    outroWin: [
      { speaker: 'nyx', text: '...' },
      { speaker: 'mags', text: 'Nyx left a message on our pit board: "Ask Mags who designed the Crownline."' },
      { speaker: 'mags', text: 'Kid, I think I know who is in that black pod.' },
    ],
    outroLose: [
      { speaker: 'mags', text: 'High winds, no walls. Next time hold the middle of the deck and let the others take the risks.' },
    ],
  },
  {
    id: 'cc09',
    number: 9,
    act: 3,
    mapId: 'campaign_09_hollowheart_geode',
    title: 'Hollowheart',
    laps: 3,
    objective: { kind: 'beat', rival: 'nyx' },
    featured: 'nyx',
    rivals: [
      // Wings are dead weight under a cave roof: Nyx runs her Spectre stock down here.
      { id: 'nyx', mod: 'none' },
      { id: 'dusk', mod: 'flying' },
      { id: 'ilsa', mod: 'cooled' },
      { id: 'vex', mod: 'nitro' },
      { id: 'rook', mod: 'none' },
    ],
    tip: 'Nyx pulled the flight fins off her Spectre for the caverns: stock, low and fast. The Razor Bridge Cut is quick and narrow, and stalactites punish big jumps.',
    briefing: [
      { speaker: 'mags', text: 'The Crownline chassis was designed by a test pilot named Nyx Aren. Vantorre buried her crash and took her name off the drawings.' },
      { speaker: 'nyx', text: 'Mags Orrin. You raced against my first pods. You know what Vantorre took.' },
      { speaker: 'nyx', text: 'If you want to face Sable, prove it down here. Beat me in the dark.' },
      { speaker: 'mags', text: 'She takes every risky route there is. Be faster where it is safe.' },
    ],
    outroWin: [
      { speaker: 'nyx', text: 'Good. Then you are the one who races Sable. I will be on the grid, and I will not be in your way.' },
      { speaker: 'vex', text: 'For what it is worth, Dustveil... I am done flying Vantorre colours. Beat her.' },
      { speaker: 'mags', text: 'Everyone you beat is lining up behind you, kid. One race left.' },
    ],
    outroLose: [
      { speaker: 'nyx', text: 'Not yet.' },
    ],
  },
  {
    id: 'cc10',
    number: 10,
    act: 4,
    mapId: 'campaign_10_crownfall_meridian',
    title: 'The Crown',
    laps: 3,
    objective: { kind: 'win' },
    featured: 'sable',
    rivals: [
      { id: 'sable', mod: 'none' },
      { id: 'rook', mod: 'none' },
      { id: 'nyx', mod: 'flying' },
      { id: 'ilsa', mod: 'cooled' },
      { id: 'vex', mod: 'nitro' },
      { id: 'dusk', mod: 'flying' },
      { id: 'juno', mod: 'nitro' },
    ],
    // The champion starts on pole; her wingman lines up last, right in front of you.
    grid: ['sable', 'dusk', 'juno', 'vex', 'ilsa', 'nyx', 'rook'],
    tip: 'Sable flies a stock Crownline here: no tricks, perfect lines, and Rook blocks for her. The Acid Trench Cut is fast but deadly; the outer loop is safe.',
    briefing: [
      { speaker: 'announcer', text: 'Crownfall Meridian. Three laps under the stars for the Canyon Crown!' },
      { speaker: 'sable', text: 'Mags. You built a rookie out of a stock pod and a grudge. I am almost impressed.' },
      { speaker: 'sable', text: 'Three titles, every team on this grid bought and paid for. You are a footnote.' },
      { speaker: 'rook', text: 'Orders are to keep you behind her. I always follow orders.' },
      { speaker: 'mags', text: 'Only a win counts today. For Dustveil, for Nyx, for every team she bought. Go get the Crown.' },
    ],
    outroWin: [
      { speaker: 'announcer', text: 'The Canyon Crown goes to an independent for the first time in twelve years!' },
      { speaker: 'sable', text: '...Congratulations. Enjoy it. Next season I will be ready.' },
      { speaker: 'nyx', text: 'My name goes back on the Crownline drawings tomorrow. Thank you.' },
      { speaker: 'mags', text: 'Twelve years I waited to see an independent on that podium. Kid... you are the champion now.' },
    ],
    outroLose: [
      { speaker: 'sable', text: 'A good try. Footnotes usually are.' },
      { speaker: 'mags', text: 'We are not done. Fuel her up and line up again.' },
    ],
  },
];

export function getCampaignEvent(id: string): CampaignEvent | null {
  return CAMPAIGN_EVENTS.find((e) => e.id === id) ?? null;
}

export function objectiveText(o: CampaignObjective, rivalName: (id: RivalId) => string): string {
  switch (o.kind) {
    case 'podium':
      return 'Finish on the podium (top 3)';
    case 'win':
      return 'Win the race';
    case 'beat':
      return `Finish ahead of ${rivalName(o.rival)}`;
  }
}
