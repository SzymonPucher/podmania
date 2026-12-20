# The Canyon Crown: AI race campaign design

Design for the AI opponent race mode: a 10-race story campaign on 10 dedicated long loops with
eight optional side events, rivals that run their own pod mods and use them on purpose, new
opponent pod models, and a Free Race mode with a choice of race type and laps. It builds on the
MVP in `src/race/` (see [ai-opponents-plan.md](ai-opponents-plan.md)).

## 1. What the research says

| Source | Finding | What we take |
| :--- | :--- | :--- |
| Black Rock Studio on *Pure* ([MCV](https://www.mcvuk.com/development-news/black-rock-studio-blasts-arubber-bandinga/), [Game Developer](https://gamedeveloper.com/design/the-pure-advantage-advanced-racing-game-ai)) | Players hate opponents that break the rules they have to follow; visible rubber-banding feels like cheating. | Rivals use the same physics, the same input range (reverse is capped at -30% like the keyboard), the same heat, hull, nitro and coolant rules. No speed teleporting. |
| Dave Mark, [Rubber-banding as a design requirement](https://gamedeveloper.com/design/rubber-banding-as-a-design-requirement); Nikhil Birla, [The value of rubber banding](https://gamedeveloper.com/design/the-value-of-rubber-banding-an-engagement-driver-) | A close pack is what makes a race exciting, but the catch-up must be small and invisible, and only where it keeps the race in the "flow channel". | A small pace manager (at most -1.5% / +2%) that keeps the field near the player, switched off on the final lap ("honest final lap"). |
| [GameAIPro ch. 38, An Architecture Overview for AI in Racing Games](https://www.gameaipro.com/GameAIPro/GameAIPro_Chapter38_An_Architecture_Overview_for_AI_in_Racing_Games.pdf) | Racing AI is layered: a precomputed racing line and speed profile, a driver that follows it, and a tactical layer (overtake, defend, avoid) that offsets the line. | Same three layers: `AiRoute` / `AiCourse` (offline lanes, lines and speed profiles per route), `AiDriver` (control), `AiRaceManager` (tactics, pace, race state). |
| Sony AI, [GT Sophy](https://www.nature.com/articles/s41586-021-04357-7) ([tech page](https://gran-turismo.com/us/gran-turismo-sophy/technology)) | Good racing AI shows tactics (slipstream passes, defending) *and* etiquette (no rams, leave racing room). | Rivals pick a side to pass, defend only once per straight (no weaving), and avoid ramming pods ahead. Rocket pods get no slipstream: following closely costs heat and power instead (section 6). |
| Forza Drivatar ([Dexerto](https://www.dexerto.com/racing/forza-developers-reveal-how-they-make-super-realistic-ai-drivers-1419779/)) | Learned drivers feel human because they make honest mistakes, not because they are slow. | Per-rival consistency: occasional late braking, missed landing flares and engines run too hot. Rattling rivals via pre-race Paddock Plays increases them naturally. |
| GRID (2019) personalities and Nemesis ([PCGamesN](https://www.pcgamesn.com/grid/grid-gameplay-codemasters), [PC Gamer](https://www.pcgamer.com/uk/grid-review/)) | Hundreds of AI drivers with strengths, weaknesses and grudges make the field memorable. | Each rival has a profile (pace, aggression, defending, risk, heat discipline, landing skill) and a voice: radio lines when they pass you, wreck, or light their nitro. |
| GRID Legends story ([The Race](https://www.the-race.com/gaming/our-verdict-on-grid-legends-drive-to-survive-style-story-mode/), [Top Gear](https://www.topgear.com/car-news/gaming/grid-legends-review-racing-game-soap-opera)) vs F1 2021 Braking Point | Story modes fall flat when the story ignores how you raced; they work when each chapter is a short scenario with a clear goal. | Each event has one objective (podium, beat a named rival, win) and a short briefing; the outro text changes with the result (win, pass, fail). |
| NFS Most Wanted Blacklist ([wiki](https://nfs.fandom.com/wiki/Need_for_Speed:_Most_Wanted_(2005))), Star Wars Episode I Racer tournament, F-Zero GX story ([wiki](https://mutecity.org/wiki/Black_Shadow%27s_Trap)) | Ladders of named rivals, one "boss" per tier, short story chapters with a twist, 3-lap races. | Four acts with a boss rival each (Vex, Ilsa, Nyx, Sable), 2 to 3 laps per race, a reveal at the end of each act. |
| Mario Kart cups, Trackmania campaign medals ([doc](https://doc.trackmania.com/play/what-is-a-seasonal-campaign/)) | Short sets of races, visible trophies per event, clear progression and replay incentives. | Gold/silver/bronze trophy per event for 1st/2nd/3rd, Hard-only baseline rivals with optional pre-race **Paddock Plays** for diegetic relief, and a **Clean** laurel for beating events with zero plays. |

## 2. Pillars

1. **Same rules for everyone.** A rival is the same `PodPhysics` as the player, driven by an
   `InputSnapshot`. It can only press what a player can press.
2. **Mods are tactics.** Nitro rivals sprint on long straights and spend the tank before the lap
   refill; cooled rivals hold 100% throttle through vent floors on coolant; flying rivals thrust
   and steer in the air; stock rivals coast and flare every jump for full vector boosts. On forks
   each rival takes the route its mod is built for.
3. **Long loops, raced in laps.** Every campaign track is a loop of 6.3 to 6.7 km (the fastest
   rival laps in 62 to 76 s on Hard). Each event sets its lap count; Free Race lets the player
   choose the race type, 1 to 5 laps and 1 to 7 rivals.
4. **A story that reacts.** Short briefings, one objective per race, outros that follow the result.

## 3. Campaign structure

The **Canyon Crown** is a 10-race championship across the frontier. Twelve seasons ago Mags
Orrin was the last independent pilot to win it; since then Vantorre Works has bought the circuit
one team at a time. Mags rebuilds an old stock pod and signs a rookie from Dustveil Gorge.

| # | Act | Track (biome) | Laps | Objective | Rivals (mod) |
| :- | :- | :- | :- | :- | :- |
| 1 | I · Dust Rookies | Saltglass Flats Circuit (desert) | 2 | Podium | Juno Pike (N), Brakka Thul (S), Vex Corran (N), Ossa Fenn (S), Tamsin Vey (C) |
| 2 | I | Hoodoo Wash Circuit (badlands) | 2 | Podium | Vex, Brakka, Juno, Kade Rourke (N), Ossa |
| 3 | I finale | Prism Bowl Speedway (desert_geode) | 3 | Beat Vex Corran | Vex, Juno, Brakka, Kade, Tamsin |
| 4 | II · Heat | Ashfall Foundry Loop (volcanic) | 2 | Podium | Ilsa Marrow (C), Oro Vantis (C), Vex, Juno, Tamsin |
| 5 | II | Deadwind Mesa Loop (badlands) | 2 | Podium | Ilsa, Oro, Rook Halden (S), Brakka, Kade |
| 6 | II finale | Brimstone Caldera Grand Prix (volcanic) | 3 | Beat Ilsa Marrow | Ilsa, Oro, Rook, Vex, Juno |
| 7 | III · Thin Air | Whiteout Ridge Loop (glacier) | 2 | Podium | Dusk Teral (F), Nyx (F), Ilsa, Brakka, Tamsin |
| 8 | III | Stormcrest Sky Loop (skyway) | 2 | Podium | Dusk, Nyx, Rook, Oro, Juno |
| 9 | III finale | Hollowheart Geode Circuit (desert_geode) | 3 | Beat Nyx | Nyx (S: fins off for the caves), Dusk, Ilsa, Vex, Rook |
| 10 | IV · The Crown | Crownfall Meridian (starlight) | 3 | Win | Sable Vantorre (S, on pole), Rook (starts last, blocks for her), Nyx, Ilsa, Vex, Dusk, Juno |

N = nitro, C = cooled, F = flying, S = stock. Completing an event unlocks the next one and adds
its track to Free Race. Trophies: gold for 1st, silver for 2nd, bronze for 3rd. Rivals line up
slowest first, so the quick ones race through the field; the player starts behind them. An
event can set its own grid (the final puts Sable on pole and Rook last). In a knockout the first
lap already counts, so there the player starts mid-grid, with the quick rivals ahead and the slow
ones behind.

**Side events.** Eight optional events with other race types (section 6) sit between the story
races. Each opens when its story race is completed and never holds up the story: the next race
stays one tap away, won or lost. They have no rewards beyond the trophy.

| Event | Opens after | Type | Track | Laps | Objective | Rivals (mod) |
| :- | :- | :- | :- | :- | :- | :- |
| Home in One Piece | Race 2 | No wrecks | Saltglass Flats Circuit | 2 | Top 3 without a wreck | Brakka (S), Ossa (S), Juno (N), Tamsin (C) |
| Unfinished Business | Race 3 | Duel | Hoodoo Wash Circuit | 2 | Beat Vex | Vex (N) |
| Last Pod Standing | Race 4 | Knockout | Prism Bowl Speedway | 4 | Reach the final lap | Vex (N), Kade (N), Brakka (S), Ossa (S) |
| Controlled Experiment | Race 6 | Duel | Ashfall Foundry Loop | 2 | Beat Ilsa | Ilsa (C) |
| Thin Ice | Race 8 | Knockout | Whiteout Ridge Loop | 4 | Win | Dusk (F), Ilsa (C), Juno (N), Brakka (S) |
| Wings On | Race 9 | Duel | Stormcrest Sky Loop | 2 | Beat Nyx | Nyx (F) |
| The Stewards' Run | Race 9 | No wrecks | Deadwind Mesa Loop | 2 | Top 3 without a wreck | Rook (S), Oro (C), Brakka (S), Ilsa (C) |
| No Excuses | Race 10 | Duel | Crownfall Meridian | 3 | Beat Sable | Sable (C) |

Left out by choice: boss rewards, Grand Prix cups and grudges between rivals.

**Story beats.** Act I: Juno befriends the rookie, Brakka teaches vector landings, Vex mocks
"the Dustveil stray"; after the Prism Bowl, Vantorre Works buys Vex's team. Act II: Ilsa Marrow
treats heat like money and is weighing a Vantorre offer for her coolant patents; Sable visits the
paddock; Ilsa refuses Vantorre after the caldera. Act III: a black, unmarked flying pod (Nyx)
shadows the field; Nyx designed the Crownline chassis before Vantorre buried her crash and her
name. Act IV: everyone you beat lines up against Sable Vantorre and her wingman Rook Halden.

## 4. Rival roster

| Rival | Pod model | Mod | Character | Driving profile |
| :- | :- | :- | :- | :- |
| Juno Pike | Dart | Nitro | Teen prodigy, friendly | Fast, burns nitro early, makes mistakes under pressure |
| Brakka Thul | Hauler | Stock | Veteran ex-cargo hauler | Perfect vector landings, defends his line, slow in tight turns |
| Vex Corran | Lancer | Nitro | Hothead, Act I boss | Aggressive passes, nitro on every straight, runs his engines hot |
| Ilsa Marrow | Coldframe | Cooled | Coolant engineer, Act II boss | Calm, consistent, full throttle through heat on coolant |
| Oro Vantis | Classic | Cooled | Old champion, Mags' old rival | Never wrecks, very consistent, average pace |
| Rook Halden | Warden | Stock | Vantorre wingman | Blocks hard when you are behind him, safe routes |
| Dusk Teral | Manta | Flying | Showboat | Flat out over every jump, sloppy in tight sections |
| Nyx | Spectre | Flying | Masked ex-Vantorre test pilot, Act III boss | Risky routes, excellent in the air |
| Sable Vantorre | Crownline | Set per event (stock in the final, cooled in her duel) | Three-time champion, final boss | Fastest, perfect lines; the final is won on driving, not a mod |
| Tamsin Vey | Coldframe (sky livery) | Cooled | Journeyman | Steady, slow |
| Kade Rourke | Lancer (lime livery) | Nitro | Journeyman | Reckless, wrecks more |
| Ossa Fenn | Hauler (sand livery) | Stock | Journeyman | Steady, slow |

Nine pod models (Dart, Hauler, Lancer, Coldframe, Classic, Warden, Manta, Spectre, Crownline)
are built procedurally from merged primitives, one mesh per material (about 6 draw calls per
pod, no per-pod lights), with the rival's livery and mod hardware (nitro bottles, coolant
radiators, flying fins) and live effects: throttle glow, nitro flame, coolant frost.

## 5. The ten tracks

Each track has a biome theme like the time-trial maps and uses existing elements only. Every
track has one split-route fork, so each mod has a place to shine.

| Track | Theme | Main elements | Fork |
| :- | :- | :- | :- |
| Saltglass Flats Circuit | Salt pans, brine canals, sandstone arches | double apex, rock arches, water fords, dunes, half-pipe, tabletop | Switchback / Kickers (nitro vs stock) |
| Hoodoo Wash Circuit | Red hoodoos, dry washes, mining scrap | whoops, rough scree, silt trench, debris field, half-rock slalom, kicker ramp, compression dip | Hurdle Gauntlet (risky vs safe) |
| Prism Bowl Speedway | Geode crater speedway | wallride bowls, banked sweepers, funnel squeeze, crystal cave, humpback crests | Twin Gaps (nitro/flying vs stock) |
| Ashfall Foundry Loop | Abandoned magma foundry | vent floor, magma wall bend, chicane apron, foundry cave, stepped cascade | Climb / Furnace (nitro vs cooled) |
| Deadwind Mesa Loop | Wind-blasted mesa tops | long crosswind ridge, cliff shelf, rim road, kicker ramp, humpback crest | Cavern / Shelf (cooled vs stock) |
| Brimstone Caldera Grand Prix | Inside an active caldera | thermal stream, hazard pit, crater crossing, magma wall bend, wallride bowl | Thermal / Glide (cooled vs flying) |
| Whiteout Ridge Loop | Blizzard glacier | black ice sheet, split-grip sweeper, ski-jump kicker, glacial half-pipe, meltwater | Glide / Ladder (flying vs stock) |
| Stormcrest Sky Loop | Floating causeways between storm towers | bridge decks, spiral helix, banked corkscrew, split terrace, crosswinds, void gap | Glide / Switchback (flying vs nitro) |
| Hollowheart Geode Circuit | Subterranean crystal caverns | caves, stalactite corridor, pillar slalom arena, compression dip, cliff shelf | Razor Bridge Cut (risky vs safe) |
| Crownfall Meridian | Midnight lunar plateau stadium | ion conduit rail, obsidian trench, lunar craters, banked corkscrew, void gap | Acid Trench Cut (risky vs safe) |

Elements left out on purpose: `precision_gate`, `cave_mouth_jump` and `overhang_gate` need a
pixel-exact line or speed window and are unfair in traffic.

Campaign maps live in `src/maps/campaign/` with their own registry. They are not in
`MAP_REGISTRY`, so they never show up in Time Trial, Leaderboards or the stars total.

## 6. AI architecture

```
AiCourse (once per track)
  routes[]: AiRoute for the main loop and each fork branch (two lines each: standard and
            heat-proof for coolant pods)
    lane analysis: per slice, sample the floor across its width:
      blocked = obstacle (rocks, wreckage, hurdle walls), no floor (open edge, missing deck)
      cost    = surface drag / grip (silt, regolith, stream, crater bowls), hazard (lava/acid)
    corridor: dynamic programming picks the cheapest smooth lane through the cost field,
              then the free interval around it bounds the racing line
    racing line: multi-scale relaxation inside the corridor (cuts apexes, threads slaloms)
    speed profile: curvature and grip limited corner speeds + backward braking pass, precise
              speed through slits, capped speed under low cave roofs
    line shaping: hurdle slits and narrow decks over drops driven down the middle after a
              straight run-up, centred lines over gap jumps
    planning data: gap take-off speed and approach, distance to the next single-file gate,
              hot-surface load ahead, nitro straights
  fork map: branch <-> main distance, so progress and standings work on both routes
AiDriver (per rival, 120 Hz)
  pure pursuit steering with feed-forward yaw and crosswind cancelling, feed-forward throttle,
  honest inputs (-0.3..1), heat governor with planning (cool down before gap run-ups and
  furnace floors), jump technique per mod (full vector boost only where the line can use the
  speed, a feathered flare otherwise), nitro / coolant tactics, mistakes
AiRaceManager (per race)
  grid, route choice at forks 1.3 km ahead (mod, length, gap reach, furnace heat, hull),
  overtaking and defending, single file through narrow gates, pod contacts, pace manager,
  checkpoint respawns, lap tank refills, standings, radio lines
```

**Pace manager & Paddock Plays.** Hard is the only AI tier (`AI_BASE_TUNING`: full corner pace, 100%
throttle, 0.5x mistake rate, catch-up at most -1.5% / +2% faded out on the final lap). Instead of an
Easy/Medium/Hard dropdown, campaign briefings offer stackable pre-race **Paddock Plays**
(`src/campaign/PaddockPlays.ts`) — short story vignettes with interactive narrative angles that
apply honest physical hardware tweaks (`PodCondition` in `PodPhysics.ts`: leaky tanks, clogged
cooling louvers, diluted coolant, ballast) or psychological/tactical shifts (`RivalModifiers`:
rattled consistency, overheated tempers, hesitant fork choices, Rook stopping his block, grid
order). Race 1 hides Paddock Plays on Attempt 1 and reveals them on Attempt 2; every other race
offers them immediately, except the post-game bonus duel `No Excuses` (`cx08`) which stays strictly
fair-fight only. Sabotaged and rattled rivals fire bespoke mid-race radio barks when they feel the
effects, and winning with zero plays earns a **Clean** laurel.

**Race types** (`RaceFormat.ts`). `race`: first over the line after all laps. `duel`: the same
against one rival. `knockout`: once everyone else has finished a lap, the last pod is out, until two
race the final lap, so a knockout always has one lap less than it has pods. `nowreck`: a wreck puts
a pod out for good, rivals included; checkpoint resets are off for the player. Pods that are out
rank behind everyone still racing, the latest to go out first.

**Exhaust wash** (`ExhaustWash.ts`). Rocket pods leave no slipstream, so tucking in behind one is a
bad place to be. The jet behind every pod has two zones, the same for the player and for rivals,
whoever is in front:

| Zone | Effect |
| :- | :- |
| 35 m to 15 m behind | Buffeting: the nose wanders and the camera shakes. This is the warning. |
| Inside 15 m | The buffeting goes on, both engines heat up by 8 to 15% per second and lose 6 to 10% of their thrust. |

Both grow with the leading pod's engine power and double behind a nitro burn. The jet is narrow (2.6
m to either side at the nozzles, 6.5 m at 35 m), so pulling out to pass ends it, and it has no effect
in the first seconds after GO. Rivals feel the heat too and pull out or ease off. The player sees
glowing jets, a warning badge and the heat bars of the engine widgets light up. Time trials have no
wash.

**Rival engine sound** (`RivalEngineAudio.ts`). The four nearest rivals within 190 m are heard
through the player's own engine loops: placed left or right of the camera, duller and quieter with
distance, with the pitch following their throttle and bending as they go by. Each pilot and mod has
its own tone, and the whole pack stays quieter than the player's engines.

**Fairness in races.** The race clock keeps running while the player is wrecked; both the player
and rivals respawn at their last checkpoint after the wreck, except in no-wreck runs. AI races never
save records.

## 7. UI flow

Home → **Canyon Crown Campaign** → hub (acts, event cards with laps, objective, trophy and lock
state, side events marked with their race type, Free Race) → briefing (story lines, objective, tip,
rival line-up with mods, pod choice, and for side events the rule of the race and a button to skip
ahead) → race (position tower, lap counter, rival radio lines, engines locked until GO with a 1.5 s
lock for a false start, the race clock and rivals keep going while the player is wrecked, then an
automatic respawn) → results (standings with finish or projected times, best laps, objective, newly
opened events, story outro) → Next race / Retry / Campaign. Pause → Main Menu returns to the
briefing. Progress is saved in localStorage (`podmania_campaign_v1`); `?campaign=unlockall` in
the URL unlocks every event for testing.

In a knockout the tower marks the last pod in red, the position pill turns red when that is the
player, and a warning comes up late in the lap. A player who is knocked out rolls on for a moment
and then sees the results.

All AI races run at full Hard baseline speed (the Options difficulty selector was removed); in the
campaign, players who want breathing room arm 1 to 3 Paddock Plays before lights out, and results /
hub cards distinguish **Clean** laurels from runs completed with plays. Free Race offers every track
from the unlocked story races, the four race types, laps and rivals; a duel lets the player pick the
opponent from the rivals met so far.

## 8. Testing

`window.__aiHarness` (dev only) runs AI-only races headless on any map:
`await __aiHarness.raw({ mapId, laps, rivals: [{ id, mod }], seed, traceEvery, traceRacer })` and
`await __aiHarness.event('cc03', 2)` report finish and lap times, hull, wrecks with causes, route
choices and nitro / coolant use per rival with 0..3 Paddock Plays armed, plus an optional per-tick
trace of one rival. `format` runs the other race types.
