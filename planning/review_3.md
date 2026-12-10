# Podmania: what makes time-attack racing replayable, and a review of maps 26–40

Dec 7, 2026 · @Szymon

## Summary

The plan is technically careful, but it is built for element coverage rather than for replays. Compared with the 25 maps players already race, its maps take longer, stack more must-survive gates, and count for less in the overall ranking. Five changes fix most of this while still using all 34 new elements.

The plan already gets several things right: it fixes the soft-locks and checkpoint bugs found on 6 December, keeps every element deterministic, and adds drop shortcuts and mod forks, which are the right kind of replay hooks.

1. **Cut the length.** Ten of the 15 maps have a longer full-route gold time than any original map of the same tier and format. Aim for 25–40 s golds on point-to-point maps and 60–80 s on loops, and keep map 40 as the only long map.
2. **Give each map one identity.** Keep the 34/34 coverage rule, but cap each map at two or three headline elements. The plan uses new elements 69 times to cover 34, so removing repeats, and moving one fork to map 40, is enough.
3. **Allow one must-survive gate per map, readable on the first run.** Put it early and give it about 1.5 s of sightline at the expected speed. Turn the other gates into fast-but-risky versus slow-but-safe lines, and size designed shortcuts to save less than the gap between gold and author time (about 6%).
4. **Fix the medal ladder.** Set one gold per map on the safe route, and add a fourth author time from a human run for the shortcut or the ceiling. Set bronze at about 2.4–2.5× gold like the originals, because bronze decides how much a map counts in the overall ranking.
5. **Launch it like a season.** Freeze physics before calibrating medals, and release the three packs as separate events. Hide record times and pod mods during each pack's first week, and give a map a fresh board if its physics or geometry changes later.

Outside the plan, ghosts and an overall ranking that rewards speed more than breadth would lift all 40 maps. Both are covered under Where Podmania stands today.

## What makes Trackmania-style time attack replayable

Time-attack players stay when an attempt is short and cheap, the result feels fair, and the next target is always close. Trackmania stacks this on three time scales: an attempt loop measured in seconds, a session loop of personal bests and medals, and a long loop of fresh boards. Map design mostly shapes the first loop, and the other two depend on it.

&#91;embedded content: Three loops of time attack · where map design acts\]

A map plan sets the attempt loop and each map's medal times. The rest needs features in the game itself.

### Attempt loop: seconds

- **Short attempts.** Nadeo caps Weekly Shorts at a 20 s author time and keeps Weekly Grands laps between 45 s and 1 min ([Shorts rules](https://doc.trackmania.com/create/map-review/weekly-shorts-guidelines/), [Grands rules](https://doc.trackmania.com/create/map-review/weekly-grands-guidelines/)). Super Meat Boy's designer made levels "bite-sized" and respawns "almost instantaneous", so a failed try costs almost nothing ([McMillen](https://www.gamedeveloper.com/game-platforms/-i-super-meat-boy-i-s-mcmillen-explains-why-so-hard-)).
- **Mistakes compound with length.** Suppose a player loses the run on 2% of seconds. A 30 s map then gives a clean run 55% of the time, a 55 s map 33%, and a 130 s loop 7%. This is arithmetic rather than data, but it is why long maps produce fewer personal bests per hour.
- **Readable on the first run, hard to perfect.** Track of the Day and Weekly Shorts maps must be readable for a first-time player, respawnable from every checkpoint, and free of confusing jumps, required tricks and needlessly hard speed checks ([TOTD](https://doc.trackmania.com/play/what-is-totd/), [Shorts rules](https://doc.trackmania.com/create/map-review/weekly-shorts-guidelines/)). Drivers need about 0.7 s to react to an expected event, 1.25 s to an unexpected one and 1.5 s to a surprise ([Green](https://visualexpert.com/Resources/reactiontime.html)).
- **The challenge is going fast, not surviving.** One Trackmania critic notes that less skilled players suffer most where "the difficulty lies in not crashing rather than going fast". In such a spot "a worse driver may have 80% of their otherwise personal best runs killed in the same spot" ([TM Theory](https://ski-freak.github.io/site/notes/Posts/TM-Theory/TM-Theory---Nadeo-Campaign-Issues-Disambiguated)).
- **Feedback you can act on.** Splits show where time went, and ghosts show how. Cyclists racing a replay of their own best, believing it was a rival, rode 2 km in 184.6 s against 188.3 s alone ([Corbett et al. 2012](https://nrl.northumbria.ac.uk/id/eprint/13104)). Trackmania lets players load leaderboard ghosts, and Trials shows friends' runs as dots ahead of you ([Trackmania](https://doc.trackmania.com/play/watch-replays), [RedLynx](https://shacknews.com/article/73562/trials-evolution-popularity-due-to-true-skill-says-redlynx)).

### Session loop: minutes to hours

- **A ladder of targets.** Every Trackmania campaign map has bronze, silver, gold and author medals ([seasonal campaign](https://doc.trackmania.com/play/what-is-a-seasonal-campaign/)). Community sources give the editor's defaults as 1.5×, 1.2× and 1.06× the author time ([ManiaExchange](https://tm.mania.exchange/blogs/entry/569/what-do-you-think-medal-times)). Players still wanted more rungs: the Champion Medals and Warrior Medals plugins add targets between author time and world record and have about 98,000 and 32,000 downloads ([Champion](https://openplanet.dev/plugin/championmedals), [Warrior](https://openplanet.dev/plugin/warriormedals)).
- **The next goal must feel close.** People speed up as a reward gets nearer ([Kivetz et al. 2006](https://business.columbia.edu/faculty/research/goal-gradient-hypothesis-resurrected-purchase-acceleration-illusionary-goal)). Neon White sets silver for the intended route with mistakes, gold for the same route without mistakes, and its top medal for the designed shortcut. Its hints unlock only as players earn medals ([Vice](https://www.vice.com/en/article/neon-whites-developers-being-too-good-at-their-own-game-caused-real-problems)).
- **Leaderboards work as goals, with care at the bottom.** A leaderboard pushed people as hard as a difficult goal, and they aimed near the top without being told to ([Landers et al. 2017](https://experts.umn.edu/en/publications/gamification-of-task-performance-with-leaderboards-a-goal-setting/)). Seeing yourself at the bottom cut rated motivation from 3.7 to 3.0 out of 5 ([Jia et al. 2017](https://scholarworks.iupui.edu/bitstream/1805/17645/1/Jia_2018_designing.pdf)). Trackmania shows each player's world, continent, country and region rank on every map ([Trackmania](https://doc.trackmania.com/web/tm-com/map-page)).

### Long loop: days to months

- **Fresh boards on a schedule.** A new Track of the Day comes daily with a 24-hour board ([TOTD](https://doc.trackmania.com/play/what-is-totd/)). Weekly Shorts arrive each Sunday with best times and ghosts hidden until the week ends, which "should encourage exploration and strategy" ([Weekly Shorts](https://blog.trackmania.com/?p=8431)). Seasonal campaigns run three months, then crown a winner and reward the top 10, 100, 1,000 and onward ([seasonal campaign](https://doc.trackmania.com/play/what-is-a-seasonal-campaign/)).
- **Records that stay comparable and trusted.** A skip on a Trackmania Nations Forever map was theorised for over a decade before players pulled it off ([PC Gamer](https://pcgamer.com/players-demolish-trackmanias-impossible-skip-and-fly-over-the-finish-line-in-reverse)). When Nadeo changed ice physics in 2022, it warned this "could mean that some tracks will be broken and some records unbeatable" and offered new leaderboards for re-saved tracks ([Trackmania](https://blog.trackmania.com/?p=7126)). The 2021 cheating case showed the record scene "is built largely on trust" ([PC Gamer](https://pcgamer.com/cheating-allegations-catch-up-with-some-of-trackmanias-fastest-drivers)).
- **Variety across the set, one style per map.** Weekly Shorts give each weekly slot a style: Wide, Slow, Puzzle, Fast or LOL ([Shorts rules](https://doc.trackmania.com/create/map-review/weekly-shorts-guidelines/)). A critic faulted one campaign because "almost every map is fairly high speed" ([TM Theory](https://ski-freak.github.io/site/notes/Posts/TM-Theory/TM-Theory---Nadeo-Campaign-Issues-Disambiguated)).

Underneath all of this sit three needs. Games that satisfy competence, autonomy and relatedness keep players coming back ([Ryan, Rigby & Przybylski 2006](https://sciencedaily.com/releases/2006/12/061226134706.htm)). Time attack meets them with personal bests and medals, with free choice of lines and routes, and with shared boards and ghosts.

## Where Podmania stands today

Podmania already has most of the attempt loop: restarts are cheap, runs repeat exactly, and checkpoint splits show where time went. The gaps are ghosts, a target above gold, and almost all of the long loop. I checked `main` and `feature/new-terrain-elements` at commit 076186f.

| Lever | Podmania today | Status |
| --- | --- | --- |
| Short, cheap attempts | R restarts with a 2.4 s countdown. Backspace respawns at the last checkpoint with the clock running. The 19 regular point-to-point originals are 2.5–3.1 km long with golds of 27–39 s and 4–5 checkpoints. | In place |
| Repeatable physics | Fixed 120 Hz step. Gusts, holes and boulders are seeded by track position, not random. | In place |
| Stable physics for records | About ten commits on 3–4 December retuned walls, drag and the pods. The expansion branch adds a landing rule that also changes the old maps. Records set before each change stay on the same board. | Missing |
| Feedback | Splits against your own best at every checkpoint, with a sound cue. No ghosts, and no splits against the record or a medal. | Partial |
| Medal ladder | Three stars. On the originals, silver is 1.13–1.19× gold and bronze 1.56–3.30× gold (median 2.46×). Map cards show the record holder, but nothing sits between gold and the record. | Partial |
| Rankings | One all-time board per map, all pod mods together with the mod shown. The finish screen shows the top five plus your own row. No friends, country or next-rival view. | Partial |
| Fresh boards and events | None. Every board is all-time. | Missing |
| Trust | The database rules check a record's shape but not its time, so any signed-in player can store any time for themselves. | Missing |

### The overall score rewards breadth more than speed

Each map scores 100,000 × (bronze ÷ your time)^1.6, and the overall ranking adds the maps up. Two things follow.

- **Bronze sets each map's weight.** At gold, an original map is worth anything from 203,000 points (Colossus GP, bronze 1.56× gold) to 675,000 (Skyfall Ruins, bronze 3.30× gold).
- **Finishing beats improving.** Between strong players, 1% faster adds 3,300–11,000 points on one map, while a map they haven't finished costs its whole score. A bronze finish on a new map (100,000) is worth more than cutting 10% off gold on 23 of the 25 originals. So the overall ranking mostly measures who has finished every map near gold, and a world record barely moves it.

Points tied to a player's position on each board, or to the map's record time, would make speed at the top count. Giving every map the same bronze multiple would make every map count the same.

### The leaderboard document has a ceiling

All records live in one Firestore document, `podmania_leaderboard/all`. Firestore indexes every field and every map entry in it, and caps a document at 40,000 index entries ([Firestore limits](https://firebase.google.com/docs/firestore/quotas), [index overview](https://firebase.google.com/docs/firestore/query-data/index-overview)). A player who has finished every map uses 8 entries per map plus 8, so the document fills at about 190 such players with 25 maps and about 120 with 40. Players with fewer maps use less, and index exemptions set in the Firebase console, which the repo can't show, would raise the ceiling. It is worth checking the live document before adding 15 maps.

### Ghosts

There are none yet. A ghost can be stored as the pod's sampled positions. Storing inputs and re-simulating them would also let anyone check a record, but only on the same browser engine: JavaScript's Math functions can return slightly different results across engines and platforms ([MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math)), and the physics uses them.

## Review of the plan for maps 26–40

The plan at 076186f gets the foundations right. It fixes the 6 December soft-locks, keeps checkpoints out of forks and spans, seeds every hazard by position, gives Easy maps no-flare-safe landings, and adds three drop shortcuts and all five mod forks. Measured against the research and the 25 maps players already know, four things still work against replays: length, where the gates are, how much the maps count, and how many ideas each map carries.

### Length

&#91;embedded content: Plan targets from expansion\_15\_maps\_plan.md at 076186f · originals from medalsMs in the 25 map files\]

Every new loop below Expert takes 1.7–2.2 times as long as its original counterpart.

- **The new maps are longer.** Every new point-to-point map is longer than every regular original: 3.35–5.2 km against 2.5–3.1 km. The loops' laps are 2.9–3.3 km against 1.8–2.1 km on the Easy, Medium and Hard original loops.
- **The Easy sprints only look short.** Their 29–30 s golds over 3.35–3.5 km need average speeds of 402–428 km/h. No original gold needs more than 332 km/h, and a stock pod tops out at 396 km/h on normal track. Seven of the plan's golds need more than 365 km/h; at the originals' gold pace for the same tier, those seven would be 18–33% longer.
- **Length compounds mistakes.** With the 2% per second loss rate from the research section, a clean run comes 55% of the time on a 30 s map, 36% on a 50 s map and 7% on a 130 s loop.

### Gates that end a run

Counting each pass over a spot where a normal mistake wrecks the pod (void gaps, crumbling bridges, lava pits, the overhang, the cave mouth, the precision throat, the ice bridge, the rock bridges and the twin gaps), the plan has 22 passes per full run across its 15 maps, against 24 across the 25 originals.

- **Hard triples.** Maps 33–36 have 2.5 passes per map against 0.8 on the Hard originals. Map 33 alone has six: its overhang and lava dogleg come round on each of three laps. Map 36 has three different gates in one run.
- **Expert stays level** at about 3 per map, but map 38 crosses its ice bridge and crumbling bridge on every lap.
- **A new kind of gate punishes speed.** Five of the 22 passes (the overhangs on 33 and 37, the cave mouth on 39) wreck a pod for going too fast. The originals' gates only punish going too slow or off line.

### Speed windows: the corners don't set the speed

The plan puts a braking corner before each overhang and a hairpin before the cave mouth, expecting the corner's exit speed to carry the pod into the window. The pod's own acceleration formula says it won't. A stock pod has 46.5 m/s² of thrust, minus linear and quadratic drag, so it gains speed very fast at these speeds (`PodConfig.ts`, `PodPhysics.ts`; flat ground, full hull, both engines at 100%).

- **Overhang (maps 33 and 37).** From the corner's 210–225 km/h exit, full throttle passes 230 km/h within 3–12 m and reaches about 270–280 km/h at the top of the crest. Every clean run therefore needs a lift before the crest, which is the technique the element's catalog entry describes, and the corner adds nothing. On a blind crest, new players will learn this by wrecking, three times per run on map 33.
- **Cave mouth (map 39).** From the hairpin's 215–235 km/h exit, full throttle passes 275 km/h within 33–45 m and reaches about 355 km/h at the ramp after the 160 m straight. A respawn 135–160 m before the span arrives at about 340–350 km/h, not the 245–255 km/h the plan expects. Either way the pod hits the brow unless the player lifts, so the skill becomes reading the speedometer on a straight, not nailing the hairpin.

The autopilot harness should confirm these numbers before map 39 is built.

### Medals and how much the maps count

- **Bronze is tighter than on the originals.** Silver sits at 1.10–1.17× gold, in line with the originals, but bronze sits at 1.73–2.28× gold (median 2.04×) against 2.46×. At gold a new map is worth 240,000–373,000 points (median 312,000) against a median of 421,000 for an original. The new loops are worth 240,000–253,000, about 40% less than mastering map 11 or 17.
- **Three maps list two golds.** Maps 34, 37 and 40 give one gold for the full route and one for the shortcut, but `medalsMs` holds one gold.
- **Two shortcuts are too big to be a choice.** The shelf drop on 34 saves 6–7 s of 56 s (11–13%) and the skew drop on 37 saves 4–5 s of 40 s (10–13%). Any run that lands the drop beats any safe run, so the safe route stops mattering for rank. The helix drop on 40 saves about 6%, which leaves a real trade.

### Too many ideas per map

The plan uses new elements 69 times to cover 34 of them, and targets 65–75% new elements per map (80% on map 40). Seven maps carry five or more new elements: 31, 34, 35 and 36 have five each, 38 has six, 39 seven and 40 thirteen. Elements repeat across maps (`humpback_crest` on six, `kicker_ramp` and `ion_conduit` on four) more than within one map, where repetition would teach a line.

### Map by map

| Map | Plan gold | Note |
| --- | --- | --- |
| 26 Astral Basin (Easy loop) | 112 s | The 800 m rail is the best Easy idea here. Laps are 37 s against 22 s on map 7; cut to about 23 s around the rail. |
| 27 Mirage Delta (Easy) | 30 s | The delta and dunes give real line reading. 3.35 km and a 402 km/h gold; shorten to about 2.7 km. |
| 28 Alpine Ski Jump (Easy) | 29 s | No-flare-safe landings are a model Easy floor. 3.45 km at 428 km/h; one kicker plus the rollers would do. |
| 29 Sunburst Mesa (Easy) | 30 s | Rim or bowl, mesa or bypass are real choices. 3.5 km at 420 km/h; drop the cave opener or the split terrace. |
| 30 Redrock Apex GP (Medium loop) | 130 s | The figure-8 overpass is a clear identity. Laps are 43 s; aim for about 23 s. |
| 31 Obsidian Conduit (Medium) | 43 s | Five new elements in 4.4 km. Keep the rail and two others. |
| 32 Twin-Valley Crossroads (Medium) | 49 s | A good fork introduction. Shorten the connectors between the forks. |
| 33 Caldera Thermal (Hard loop) | 165 s | Heat management is a clear identity. Six gate passes per run; drop the overhang and cut laps to about 25 s. |
| 34 Black-Ice Descent (Hard) | 56 s, 49 s with drop | The shelf drop is a great discovery, but it saves 11–13%. Make it save about 6%, or make it the author time. |
| 35 Tempest Gorge (Hard) | 47 s | Five new elements plus an 855 m crosswind ridge in 4.95 km. Keep the crosswind, wreckage slalom, pinch chicane and precision throat. |
| 36 Eclipse Monolith (Hard) | 50 s | Three gates in 5.2 km. Keep the rock bridges as the one gate. |
| 37 Helix Drop (Expert) | 40 s, 36 s with drop | The corkscrew drop is the best set piece in the plan. The overhang needs a lift, and the drop saves 10–13%. |
| 38 Frostbite Razor (Expert loop) | 132 s | The ice theme hangs together. Six gate passes per run; drop the crumbling bridge and cut laps to about 25 s. |
| 39 Abyssal Needle (Expert) | 53 s | Seven new elements and two forks in 4.9 km, and a cave mouth that needs a lift. Keep the cave mouth and one fork. |
| 40 Supernova Crucible (Expert marathon) | 142 s, 132 s with drop | Fine as the one long map, like maps 19 and 25. |

## Recommended changes

In order of how much they would add to replays. All of them change only how the new maps use the elements, never the 25 maps or the elements themselves, and all 34 new elements still appear.

### 1. Cut the length to the originals' envelope

Why: short attempts are the base of the attempt loop, and every extra second compounds the chance of a mistake.

- Point-to-point maps of 2.5–3.1 km with golds of 25–40 s. Loops with 1.8–2.1 km laps and golds of 60–80 s, like maps 7, 11 and 17. Map 40 stays the one long map.
- Cut whole sectors rather than element lengths. Most of the extra distance is in the connectors between set pieces.
- Recheck the Easy golds after calibration. If they stay near 30 s on 3.4 km, gold on an Easy map will demand landing-boost chains from start to finish.

### 2. Give each map one identity and keep 34/34

Why: variety belongs across the set, with one style per map, as Weekly Shorts give each slot one style.

Keep each map's title elements, cap them at three, and drop the repeats. Only one element has to move.

| Map | Headline new elements | Remove from this map |
| --- | --- | --- |
| 26 Astral Basin | `ion_conduit`, `lunar_craters`, `humpback_crest` | none |
| 27 Mirage Delta | `delta_fan`, `dune_sea` | `humpback_crest` |
| 28 Alpine Ski Jump | `kicker_ramp`, `compression_dip` | none |
| 29 Sunburst Mesa | `island_split`, `bowl_arena` | none |
| 30 Redrock Apex GP | `chicane_apron` | `humpback_crest` |
| 31 Obsidian Conduit | `ion_conduit`, `crater_crossing`, `barrier_hurdle` | `kicker_ramp`, `obsidian_trench` |
| 32 Twin-Valley Crossroads | `fork_switchback_kickers`, `fork_glide_ladder`, `funnel_narrows` | `compression_dip` |
| 33 Caldera Thermal | `thermal_stream`, `magma_wall_bend`, `fork_furnace_meltwater` | `overhang_gate` |
| 34 Black-Ice Descent | `ice_sheet`, `cliff_shelf`, `split_grip_curve` | `kicker_ramp`, `fork_glide_ladder` |
| 35 Tempest Gorge | `debris_field_slalom`, `pinch_chicane`, `precision_gate` | `barrier_hurdle`, `gully_dropin` |
| 36 Eclipse Monolith | `obsidian_trench`, `rock_bridge_pair`, `lunar_craters` | `precision_gate`, `ion_conduit` with its void leap |
| 37 Helix Drop | `banked_corkscrew`, `overhang_gate` | `humpback_crest` |
| 38 Frostbite Razor | `ice_bridge`, `split_grip_curve`, `rim_road` | `ice_sheet`, `chicane_apron`, `humpback_crest` |
| 39 Abyssal Needle | `cave_mouth_jump`, `fork_cavern_shelf`, `gully_dropin` | `cliff_shelf`, `pinch_chicane`, `debris_field_slalom`; `fork_twin_gaps` moves to map 40 |
| 40 Supernova Crucible | Any reprise for the finale, plus `fork_twin_gaps` | none required |

This uses new elements 36 times on maps 26–39 instead of 56, and all 34 still appear. Split grip stays on both glacier maps, as the plan's latest commit intends. Repeating a map's own headline element in a gentle and then a harder version is how players learn a line, so repeats inside one map are fine.

### 3. One must-survive gate per map, early and readable

Why: the challenge should be going fast, not surviving, and drivers need about 1.5 s to react to a surprise.

With the table above, each Hard and Expert map keeps exactly one gate: the precision throat on 35, the rock bridges on 36, the overhang on 37, the ice bridge on 38 (once per lap) and the cave mouth on 39. Maps 33 and 34 have none, and map 40 keeps several as the endurance exception, like maps 19 and 25.

- Put the gate in the first third of the map with a checkpoint before it, so a failed attempt is cheap.
- Give it about 1.5 s of sightline at the speed players will carry: about 170 m at 400 km/h, or 105 m at 250 km/h.
- Treat the overhang and the cave mouth as lift-to-survive gates, because the corner before them doesn't set the speed. Make the overhang visible from the corner exit, and calibrate medals with an autopilot that lifts.
- For the cave mouth, a checkpoint 70–80 m before the lip would put a standing restart at 248–260 km/h, in the sweet spot. The catalog's rule of at least 100 m before the span puts the lip about 166 m away, where a standing restart reaches about 327 km/h.
- Turn everything else into fast-but-risky against slow-but-safe lines, as the bowl rims, the delta channels and the drop shortcuts already do.

### 4. Fix the medal ladder

Why: the next target must feel close, and players went as far as installing plugins to get targets past author time.

- **One gold per map, on the safe route.** Autopilot calibration works for this: the autopilot finishes the originals at 0.88–1.21× their gold.
- **A fourth medal, the author time, from a human run** that uses the shortcut or the best line, shown on the map card. This needs a small change to the scoring and map-card code, outside the maps.
- **Bronze at about 2.4–2.5× gold and silver at about 1.17×,** like the originals. Then a new map counts as much as an old one at gold. With the plan's bronzes a new map counts about a quarter less, and a new loop about 40% less.
- **Shortcuts that save under about 6%,** the default gap between Trackmania's gold and author times. Move the lower crossing on 34 and 37 so the drop skips less, or accept those drops as the author-time route.

### 5. Launch it like a season

Why: fresh boards on a schedule restart the race to the top, and records only matter if they stay comparable.

- **Freeze physics first.** Calibrate medals after the last physics change. If a map's physics or geometry changes after launch, give it a fresh board, as Nadeo offered when it changed ice physics.
- **Release the three packs as events,** a week or two apart, each with a first-week board of its own.
- **Hide record times and the leaders' pod mods during each pack's first week,** as Weekly Shorts hide times and ghosts, so players explore routes and mods instead of copying the leader.
- **Check the leaderboard document before launch.** With 40 maps its ceiling is about 120 players who have finished every map. One document per player or per map removes the ceiling. The rules also cap a player at 50 maps, which fresh boards would eat into.

### 6. Test with people as well as the autopilot

Why: one spot that ends most attempts can drain a map, and the autopilot can't tell you what a first-time player sees.

- Have two or three people play each pack blind before release, and log where they wreck: map, distance along the track and cause. The game already sorts wrecks into eight causes.
- Move a spot that ends most attempts earlier, open its sightline, or give it a slower bypass.

## Where this review agrees and disagrees with the earlier pass

I worked through the plan and the code before reading the [earlier pass](https://claude.ai/artifact/RELvoYj3jnnFhrjPmzNcbA), then compared. We agree on the direction. We differ on several facts, on the coverage rule and on a few maps.

### Agree

- Shorter maps: 25–40 s point-to-point golds, 60–80 s loops, and map 40 as the one long map.
- One identity per map, and a decision early in every map rather than a long run-in.
- At most one hard pass/fail check per map, placed early, with the rest turned into risky-or-safe lines.
- A fourth medal from a human run, gold for the normal route, and one gold per map because `medalsMs` holds only one.
- Forks close but not equal, with different pod mods fastest on different maps, because all mods share one board.
- Ghosts, a neighbourhood view, splits against the record and fresh boards as the biggest wins outside the plan.

### Disagree or add

- **The Easy maps are not short.** The earlier pass treats maps 27–29 as already short and suggests 3–4 km for 25–40 s. They are 3.35–3.5 km, longer than any original, and their golds need 402–428 km/h averages. At the originals' pace, 25–40 s means 2.5–3.1 km.
- **Keep the 34/34 rule.** The earlier pass would drop it, but it isn't the cause of the overload. Removing repeats and moving one fork covers all 34 with three or fewer per map.
- **The corners don't set the speed.** The earlier pass credits the plan with corners that set speed before the cave jump and overhang, and suggests carrying the top of the cave window out of the hairpin. By the pod's acceleration formula, full throttle leaves both windows within 3–45 m of the corner, so both are lift gates and the hairpin exit barely matters.
- **Gold can come from the autopilot.** The earlier pass would set gold from human runs. The autopilot finishes the originals at 0.88–1.21× their gold, so it reproduces the ladder players know; human runs fit the author time.
- **Ghosts stored as inputs need care.** Input replays only reproduce on the same browser engine, because JavaScript's Math results can differ between engines. Stored positions work everywhere.
- **Bronze decides weight.** The earlier pass doesn't cover bronze. The plan's tighter bronzes make a new map count about a quarter less at gold, and a new loop about 40% less.
- **Shortcut size.** Agreed that a shortcut should need precision every time, but those on 34 and 37 also save 10–13%, enough that the safe route stops mattering for rank.
- **Launch and capacity.** A physics freeze, packs released as events with hidden times, the leaderboard document's ceiling and the missing time check are not in the earlier pass.
- **Three maps.** On map 36 the earlier pass drops the rock bridges and keeps the rail-to-void leap; I'd do the reverse, since the void leap repeats map 40's finale and caused the 6 December soft-lock. On map 33 it removes the fork; I'd remove the overhang, the gate that repeats every lap. On map 37 it calls the length right, but the 40 s full-route gold needs a 374 km/h average.

## Sources and method

### Method

- **Read-only.** Nothing in the repo or on disk was changed. I read `expansion_15_maps_plan.md` at commit 076186f on `feature/new-terrain-elements`, the 25 map files, `Scoring.ts`, `LeaderboardService.ts`, `firestore.rules`, `main.ts`, `HudController.ts`, `PodPhysics.ts`, `PodConfig.ts` and the element catalog.
- **Map numbers.** Lengths, medals and checkpoint counts for the originals come from a small script that loads each map file and sums the distance between stations. The plan's numbers are its own targets; maps 34, 37 and 40 are compared on their full-route golds.
- **Speeds.** Figures integrate the pod's grounded acceleration at 120 Hz: 46.5 m/s² of thrust minus 0.12·v and 0.00276·v² of drag, for a stock pod at full hull on flat, normal ground. Slopes, surfaces and steering will shift them a little.
- **Gates.** Each pass over a void gap, crumbling bridge, lava pit, overhang, cave mouth, precision throat, ice bridge, rock bridge pair or twin-gap fork counts once, three times on a 3-lap loop. Open-edged decks and wall hits are not counted.
- **Clean-run odds** are arithmetic from an assumed 2% chance per second of losing the run, not measured data.
- **Leaderboard ceiling.** Firestore indexes each map field and each leaf field in ascending and descending order, which gives 8 entries per player plus 8 per finished map, against its limit of 40,000 per document.

### Trackmania and its community

- [Weekly Shorts guidelines](https://doc.trackmania.com/create/map-review/weekly-shorts-guidelines/) and [Weekly Grands guidelines](https://doc.trackmania.com/create/map-review/weekly-grands-guidelines/), Trackmania docs
- [What is Track of the Day?](https://doc.trackmania.com/play/what-is-totd/), [What is a seasonal campaign?](https://doc.trackmania.com/play/what-is-a-seasonal-campaign/), [Map page](https://doc.trackmania.com/web/tm-com/map-page) and [Watch replays](https://doc.trackmania.com/play/watch-replays), Trackmania docs
- [Weekly Shorts announcement](https://blog.trackmania.com/?p=8431) and [ice physics update](https://blog.trackmania.com/?p=7126), Trackmania blog
- [What do you think of medal times?](https://tm.mania.exchange/blogs/entry/569/what-do-you-think-medal-times), ManiaExchange
- [Champion Medals](https://openplanet.dev/plugin/championmedals) and [Warrior Medals](https://openplanet.dev/plugin/warriormedals), Openplanet
- [Nadeo Campaign Issues Disambiguated](https://ski-freak.github.io/site/notes/Posts/TM-Theory/TM-Theory---Nadeo-Campaign-Issues-Disambiguated), TM Theory
- [Players demolish Trackmania's impossible skip](https://pcgamer.com/players-demolish-trackmanias-impossible-skip-and-fly-over-the-finish-line-in-reverse) and [Cheating allegations catch up with some of Trackmania's fastest drivers](https://pcgamer.com/cheating-allegations-catch-up-with-some-of-trackmanias-fastest-drivers), PC Gamer

### Other games and research

- [McMillen explains why Super Meat Boy is so hard](https://www.gamedeveloper.com/game-platforms/-i-super-meat-boy-i-s-mcmillen-explains-why-so-hard-), Game Developer
- [RedLynx on Trials Evolution's popularity](https://shacknews.com/article/73562/trials-evolution-popularity-due-to-true-skill-says-redlynx), Shacknews
- [Neon White's developers being too good at their own game](https://www.vice.com/en/article/neon-whites-developers-being-too-good-at-their-own-game-caused-real-problems), Vice
- [Corbett et al. 2012](https://nrl.northumbria.ac.uk/id/eprint/13104), racing a deceptive avatar of your own best
- [Landers et al. 2017](https://experts.umn.edu/en/publications/gamification-of-task-performance-with-leaderboards-a-goal-setting/), leaderboards as goals
- [Jia et al. 2017](https://scholarworks.iupui.edu/bitstream/1805/17645/1/Jia_2018_designing.pdf), leaderboard position and motivation
- [Kivetz et al. 2006](https://business.columbia.edu/faculty/research/goal-gradient-hypothesis-resurrected-purchase-acceleration-illusionary-goal), goal gradient
- [Ryan, Rigby & Przybylski 2006](https://sciencedaily.com/releases/2006/12/061226134706.htm), motivation in games
- [Green, driver reaction time](https://visualexpert.com/Resources/reactiontime.html), Visual Expert

### Platform

- [Usage and limits](https://firebase.google.com/docs/firestore/quotas) and [Index overview](https://firebase.google.com/docs/firestore/query-data/index-overview), Firestore docs
- [Math](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math), MDN

### Earlier project work

- 6 December technical review of the expansion: `reviews/15-map-expansion-review.md` in the project files
- [Earlier fun and replayability pass](https://claude.ai/artifact/RELvoYj3jnnFhrjPmzNcbA)
