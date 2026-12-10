# Podmania: what makes time-attack racing replayable, and how the 15-map plan could use it

Dec 7, 2026 · @Szymon

## Verdict

The plan is now technically careful, but it is written to showcase elements, not to make players replay a map 200 times for a few hundredths. Trackmania-style games stay alive because attempts are short and cheap, the physics is fair and repeatable, every section offers a little time to win, and there is always a next target. The plan already gets the physics fairness, the forks and the drop shortcuts right. It falls short on length, focus and medal targets.

The five changes that would matter most, in order:

1. **Shorten the maps.** The plan's median point-to-point gold is about 45 s, against 34 s on your original 25 maps. The four loops run 112 to 165 s, against 67 to 76 s for your original short loops. Aim for 25 to 40 s on point-to-point maps and about 60 to 80 s on loops.
2. **Give each map one identity instead of 6 to 9 headline elements.** Drop the rule that all 34 new elements must appear in this batch. Use one signature idea per map, plus one or two supporting elements.
3. **Turn pass/fail checks into fast-risky versus slow-safe choices.** Expert maps stack several instant-wreck gates. Each should hide time to win for a brave line, not just a way to lose the run.
4. **Set medals from human runs and add a fourth, harder medal.** Players chasing the top of the leaderboard need a target past gold.
5. **Make forks close but not equal.** Exact 4-mod parity removes the decision. Routes should trade risk against speed, and the fastest pod mod should differ from map to map.

## What keeps time-attack players coming back

Players who chase the top of a time leaderboard replay the same short map hundreds of times. They keep going when each attempt is cheap, the outcome feels fair, and they can see where the next tenth is hiding. Trackmania is built around these principles.

1. **Short, cheap attempts.** Nadeo's Weekly Shorts must have an author time of about 20 s or less. Weekly Grands laps must stay between 45 s and 1 min ([Shorts](https://doc.trackmania.com/create/map-review/weekly-shorts-guidelines/), [Grands](https://doc.trackmania.com/create/map-review/weekly-grands-guidelines/)). Map critics count every second of dead driving at the start as a cost added to every reset. With instant restart and checkpoint respawn, a short map lets you try a risky line 50 times in 10 minutes.
2. **Fair, repeatable physics.** Trackmania's engine is deterministic: the same inputs always give the same result, which is how replays have been verified for years ([deterministic engines](https://ski-freak.github.io/site/notes/WipVideo/Script---Rng-&-Deterministic-Engines)). Experienced players criticise campaign maps that add "wacky, inconsistent elements" to make them hard to perfect ([campaign critique](https://ski-freak.github.io/site/notes/Posts/TM-Theory/TM-Theory---Nadeo-Campaign-Issues-Disambiguated)). A lost run has to feel like the player's fault.
3. **Easy to finish, hard to perfect.** Weekly Shorts must be readable to a first-time player, with no unclear landings and no required tricks. Good players want "well calculated" maps with flow, where many sections each save a little time. The same critique says the best design serves both groups.
4. **The challenge is going fast, not surviving.** The same critique singles out sections where "the challenge is not crashing rather than going fast", and speed checks that take a control away from the player. Grands guidelines ask for avoidable obstacles and no hard speed checks or unsmooth jumps.
5. **Flow and calculated transitions.** Jumps and landings should be designed around the fastest line through the corner before them, so the fast line also feels smooth ([transitional mapping guide](https://ski-freak.github.io/site/notes/Posts/TM-Theory/TM-Theory---Transitional-Mapping-Guide)).
6. **A ladder of targets.** Every campaign map has four medals: Bronze, Silver, Gold and Author ([seasonal campaign](https://doc.trackmania.com/play/what-is-a-seasonal-campaign/)). Casual players chase gold. Committed players chase the author medal, then the leaderboard.
7. **Fresh boards on a schedule.** A new Track of the Day comes out every day with a 24-hour leaderboard, and a new 25-map campaign every three months ([TOTD](https://doc.trackmania.com/play/what-is-totd/)). A fresh board means the top spots are open again.
8. **Leaderboards you can climb.** Gamification research says a single global board demotivates most players. Showing a player's neighbourhood (5 above, 5 below) and splitting boards by region, friends or period keeps the next rank in reach ([leaderboard design](https://yukaichou.com/gamification-analysis/leaderboard-design-definitive-guide-octalysis/)).
9. **Discovery.** Shortcuts found long after release (press reported one Trackmania skip found after 13 years) restart the record chase on old maps. Nadeo allows intended cuts only in a "Puzzle" style, and even then a straightforward route must exist.
10. **Variety of styles, one style per map.** Weekly Shorts give each slot a style: Wide, Slow (tech), Puzzle, Fast, LOL. The summer 2023 campaign drew complaints for being mostly full-speed with few drifts. Variety lives across the campaign, while each map stays focused.

## Where Podmania already stands

Podmania already has most of the core loop. I checked the code on `main` and on `feature/new-terrain-elements`.

| Principle | Podmania today |
| --- | --- |
| Fair, repeatable physics | Strong. Physics runs on a fixed time step. Crosswind gusts, rock-bridge holes and boulder layouts come from seeded hashes of track position, so they are identical every run. |
| Cheap attempts | Strong. Instant restart (R) and checkpoint respawn (Backspace) exist. |
| Feedback on where time went | Partial. Checkpoint splits against your personal best are shown. There are no ghosts. |
| Ladder of targets | Partial. Bronze, Silver and Gold give 1 to 3 stars. There is no medal above gold. |
| Leaderboards | Partial. One all-time global board per map, with all four pod mods on the same board. |
| Discovery | Good. The drop-to-lower-track rule makes real shortcuts possible, and you like them. |
| Skill expression | Strong. Twin-engine steering, heat and coast-and-flare landing boosts give a very high ceiling. Landing boosts are uncapped, so chaining them is a big time source. |

One thing to keep in mind: because all mods share one board, the top of each leaderboard will be whichever mod is fastest on that map. That makes mod balance per map a leaderboard question, not just a fork question.

## How the plan could be improved

The plan now on `feature/new-terrain-elements` (commit 076186f) has already fixed most of the bugs from the earlier review: void-gap lips, checkpoints outside forks, a straight runway after the ice bridge, corners that set speed before the cave jump and overhang, and air time on the loops. What follows is about fun and replay value, not correctness.

### 1. Shorten the maps

The new maps are much longer than the ones your players already know.

| Map type | Original 25 maps (gold) | Plan for maps 26–40 (gold) |
| --- | --- | --- |
| Point-to-point | 27–39 s, median 34 s (19 maps) | 29–56 s, median 45 s (10 maps) |
| Loops | 67–76 s (3 maps); Colossus GP 172 s | 112–165 s (all 4 loops) |
| Marathons | 142 s (2 maps) | 142 s (map 40) |

Only the three Easy point-to-point maps (27, 28, 29) are as short as the originals. Every Medium and Hard map is 43 to 56 s. On a 55 s map a mistake in the last sector costs almost a minute per retry, so players practise the first half far more than the second. Leaderboard hunters then quit sooner.

- Target 25–40 s for point-to-point maps, about 3 to 4 km at Podmania speeds. Cut whole sectors rather than shrink elements.
- Make loops 2 laps, or keep 3 laps with a 22–27 s lap. Map 7, 11 and 17 sit at 67–76 s and work. Lap 1 with its standing start is a different line from laps 2 and 3, which already gives loops depth.
- Keep one marathon (map 40) as the deliberate exception. Your originals already have two.
- Start every map with a decision in the first 3 to 5 s. Map 26's 240 m start straight and map 40's opening 800 m rail are dead time on every reset.

### 2. One identity per map, not a coverage checklist

Section 1.2 makes "34/34 element coverage" mandatory and targets 65–75% new elements per map (80% on map 40). That is what turns maps into tours of the catalogue. Map 36, for example, chains an obsidian trench, a precision gate, an ion rail, a void gap, a 1.1 km rock bridge and lunar craters in 50 s.

- Give each map one signature idea that the whole map is built around, and name its style the way Weekly Shorts do: fast, tech, ice, jumps, route-choice. Elements that don't fit go to a later batch.
- Let a signature element appear 2–3 times on its map in variations (a gentle one, then a harder one, then one combined with a corner). Repetition is how players learn a line and then optimise it.
- Replace the coverage rule with a check that each map has at least 5–6 places where a better line saves time.

### 3. Turn pass/fail checks into risk/reward choices

The Expert tier stacks instant-wreck checks: overhang gate (wreck above \~230 km/h), cave-mouth jump (230–275 km/h window), 13 m ice bridge, 6.2 m precision throat, void gaps, split-grip corners where one side washes you into the wall. Each is a place to lose a run, but few are a place to win time. Players who chase records want the reverse.

- At most one hard pass/fail check per map, placed early, with a checkpoint right before it.
- Everywhere else, offer a safe slow line and a risky fast line. Your bowl rims, drop shortcuts and fork branches already do this well. Do the same for the overhang (a faster line that brushes the brow at the edge of the window) and for the precision gate (an off-centre throat that is faster only if you commit early).
- Hide time in the speed-setting corners: if the cave jump accepts 230–275 km/h, the best players should be able to carry the top of that window out of the hairpin.

### 4. Medals for record chasers

The plan sets golds from autopilot runs at 0.90–1.20× autopilot pace. That works for gold, but it leaves nothing between gold and the world record.

- Set gold so a committed player gets it within 20 to 40 attempts, from your own runs, not from the autopilot.
- Add an author-style fourth medal ("Platinum") at your own best time, roughly 4–8% under gold.
- On maps with a shortcut, set gold for the normal route and the fourth medal for the shortcut. That turns the shortcut into a goal people talk about. The plan's double golds ("\~36 s via drop / \~40 s full spiral" on map 37) can't both exist in the scoring code, which only reads one gold.

### 5. Forks and pod mods

The plan asks for "verified 4-mod fork-route time parity". If every route is equal for every mod, the choice stops mattering.

- Keep routes within about 0.3–0.8 s of each other for the mod they suit, but give them different risk: one shorter and narrower, one longer and safer.
- Check which mod is fastest on each whole map. Since all mods share one board, aim for each mod to be the record mod on a few of the 15 maps, not one mod everywhere.

### 6. Keep the physics fair

The code is already deterministic. Keep it that way as the maps are built: no per-run randomness in gusts, crumbling or debris, and no hazard you can't see from where you'd need to react. The plan's wording ("randomized segments", "surging gusts") is fine because the values are seeded by position, but it is worth saying explicitly in the plan so a future implementer doesn't add `Math.random`.

### 7. Shortcuts as discoveries

The three planned drop shortcuts (maps 34, 37, 40) are the best idea in the plan for long-term leaderboard life. Two tweaks would help:

- Don't describe every shortcut in the map's subtitle. Leave one or two for players to find, with a visual hint (a lower track in view from the upper deck).
- Make sure each shortcut needs precision every time (a narrow landing, a skewed heading) and not just courage once, so it separates the top 10 instead of everyone using it.

## Map-by-map suggestions

Gold times are the plan's targets. The suggested identity is the one idea I would build each map around; everything else on the map should support it.

| Map | Plan gold | Suggested identity | Main change |
| --- | --- | --- | --- |
| 26 Astral Basin (Easy loop) | 112 s | Fast flow: rail, half-pipe, one crest | Cut the lap to \~25 s (drop the 240 m start straight and shorten the sweeper return). |
| 27 Mirage Delta (Easy) | 30 s | Route-reading in wide terrain | Good length. Make one delta channel clearly faster but harder to reach. |
| 28 Alpine Ski Jump (Easy) | 29 s | Jumps | Good. Its no-flare-safe landings are exactly the low floor, and the flare boost is the high ceiling. |
| 29 Sunburst Mesa (Easy) | 30 s | Route choice: island vs bypass, rim vs bowl | Good. Make rim vs bowl a real time difference of 0.3–0.5 s, not parity. |
| 30 Redrock Apex GP (Medium loop) | 130 s | Figure-8 with an overpass | Lap \~25 s. Consider allowing the overpass drop as a legal shortcut rather than blocking it with a checkpoint: three decisions per run. |
| 31 Obsidian Conduit (Medium) | 43 s | Rail-to-kicker mega jump | Cut the barrier corridor or the crater crossing to reach \~33 s. |
| 32 Twin-Valley Crossroads (Medium) | 49 s | Two forks | Keep the forks, cut the connecting sections to \~35 s. Tune routes for risk difference, not parity. |
| 33 Caldera Thermal (Hard loop) | 165 s | Heat economy | Biggest length problem. Two laps of \~35 s, or one fork fewer. |
| 34 Black-Ice Descent (Hard) | 56 s / 49 s with drop | Ice plus the cliff-shelf drop | Longest point-to-point map. Cut to \~40 s and make the shelf drop the map's headline. |
| 35 Tempest Gorge (Hard) | 47 s | Tech: crosswind, slalom, precision | Eight elements in a row. Keep crosswind and slalom, move hurdles or the precision gate to another map. |
| 36 Eclipse Monolith (Hard) | 50 s | Rail into void leap | Drop the 1.1 km rock bridge (map 40 has one) to reach \~35 s. |
| 37 Helix Drop (Expert) | 36 s / 40 s | Corkscrew precision drop | Right length. Shorten the 855 m crosswind ridge; it sits between the drop and the finish and dilutes the signature. |
| 38 Frostbite Razor (Expert loop) | 132 s | Ice: sheet, bridge, split-grip | Lap \~25 s. The 190 m straight collars around the bridge are necessary but make the lap long; drop the stalactite corridor or the crumbling bridge. |
| 39 Abyssal Needle (Expert) | 53 s | Cave-mouth jump | Two forks plus the cave jump is three maps' worth. Keep the cave jump and one fork, \~38 s. |
| 40 Supernova Crucible (Expert marathon) | 142 s | Greatest-hits marathon | Fine as the one marathon. Space checkpoints evenly so a respawn never costs more than \~10 s, and keep only one hard pass/fail check, early. |

## Beyond the maps

These are outside the plan's scope, but they would raise the replay value of all 40 maps more than any single map change.

1. **Ghosts.** Race against your personal-best ghost, and download the ghost of anyone above you on the board. Fixed-step deterministic physics means a ghost can be stored as inputs per step, which is small.
2. **A fourth medal** (see section 4 above), shown on the map card next to the stars.
3. **Neighbourhood view on the leaderboard:** your rank in the middle, 5 above and 5 below, plus a friends or country filter.
4. **Splits against the record**, not only against your best, so players see which sector the leader is faster in.
5. **A "map of the week"** with its own fresh board, reusing existing maps. It gives every player a new chance at a top spot without new content.

## Sources

- [Weekly Shorts guidelines](https://doc.trackmania.com/create/map-review/weekly-shorts-guidelines/), Trackmania docs
- [Weekly Grands guidelines](https://doc.trackmania.com/create/map-review/weekly-grands-guidelines/), Trackmania docs
- [What is a seasonal campaign?](https://doc.trackmania.com/play/what-is-a-seasonal-campaign/), Trackmania docs
- [What is a Track of the Day?](https://doc.trackmania.com/play/what-is-totd/), Trackmania docs
- [Nadeo Campaign Issues Disambiguated](https://ski-freak.github.io/site/notes/Posts/TM-Theory/TM-Theory---Nadeo-Campaign-Issues-Disambiguated), TM Theory
- [Transitional Mapping Guide](https://ski-freak.github.io/site/notes/Posts/TM-Theory/TM-Theory---Transitional-Mapping-Guide), TM Theory
- [Deterministic engines and RNG](https://ski-freak.github.io/site/notes/WipVideo/Script---Rng-&-Deterministic-Engines), TM Theory draft
- [Leaderboard design guide](https://yukaichou.com/gamification-analysis/leaderboard-design-definitive-guide-octalysis/), Yu-kai Chou
- [Trackmania (2020)](https://en.wikipedia.org/wiki/TrackMania_2020), Wikipedia
- Podmania repo: `expansion_15_maps_plan.md` at commit 076186f, `src/core/Scoring.ts`, `src/core/LeaderboardService.ts`, `src/world/TrackBuilder.ts`, `src/pod/PodPhysics.ts`, and the 25 original map files for medal times
