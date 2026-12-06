# Terrain & Track Element Catalog

A catalog of the 35 terrain features and layout elements used across the 25 playable maps in Podmania, plus 38 newer elements (14 terrain/track, 5 wide-track, 6 split-route forks, 9 technique elements, 4 Starlight signature elements) and 6 fork-only floor types that only the developer test tracks use so far, based on [mapRegistry.ts](../src/maps/mapRegistry.ts), [TrackBuilder.ts](../src/world/TrackBuilder.ts), and [PodPhysics.ts](../src/pod/PodPhysics.ts).

## Maps Reference (Categorized by Difficulty)

### Easy (6 Maps)
- **Dustveil Gorge** — [map1_dustveil.ts](../src/maps/map1_dustveil.ts)
- **Sunstone Arches** — [map6_sunstone_arches.ts](../src/maps/map6_sunstone_arches.ts)
- **Oasis Mirage Circuit** *(3-Lap Loop)* — [map7_emerald_oasis_loop.ts](../src/maps/map7_emerald_oasis_loop.ts)
- **Glacial U-Trough** — [map8_glacier_halfpipe.ts](../src/maps/map8_glacier_halfpipe.ts)
- **Cloudspan Causeway** — [map9_cloudspan_causeway.ts](../src/maps/map9_cloudspan_causeway.ts)
- **Amber Mesa Fork** — [map10_amber_mesa.ts](../src/maps/map10_amber_mesa.ts)

### Medium (7 Maps)
- **Frostspire Glacier** — [map3_frostspire.ts](../src/maps/map3_frostspire.ts)
- **Zenith Skyway** — [map4_zenith_skyway.ts](../src/maps/map4_zenith_skyway.ts)
- **Cinder Velodrome** *(3-Lap Loop)* — [map11_cinder_bowl_loop.ts](../src/maps/map11_cinder_bowl_loop.ts)
- **Copperhead Badlands** — [map12_copperhead_whoops.ts](../src/maps/map12_copperhead_whoops.ts)
- **Twin-Span Viaduct** — [map13_overpass_canyon.ts](../src/maps/map13_overpass_canyon.ts)
- **Gale-Force Spire** — [map14_zephyr_ridge.ts](../src/maps/map14_zephyr_ridge.ts)
- **Shattered Shale Run** — [map15_shale_cascade.ts](../src/maps/map15_shale_cascade.ts)

### Hard (6 Maps)
- **Crimson Rift** — [map2_crimson_rift.ts](../src/maps/map2_crimson_rift.ts)
- **Sunscorch Labyrinth** — [map5_dune_labyrinth.ts](../src/maps/map5_dune_labyrinth.ts)
- **Sulfur Acid Caldera** — [map16_acid_caldera.ts](../src/maps/map16_acid_caldera.ts)
- **Ion Conduit Ring** *(3-Lap Loop)* — [map17_reactor_gates_loop.ts](../src/maps/map17_reactor_gates_loop.ts)
- **Widowmaker Spire** — [map18_widowmaker_helix.ts](../src/maps/map18_widowmaker_helix.ts)
- **Great Rift Odyssey** *(3+ Min Continental Marathon)* — [map19_great_rift_odyssey.ts](../src/maps/map19_great_rift_odyssey.ts)

### Expert (6 Maps)
- **Skyfall Ruined Viaduct** — [map20_skyfall_ruins.ts](../src/maps/map20_skyfall_ruins.ts)
- **Pod Graveyard Gauntlet** — [map21_graveyard_gauntlet.ts](../src/maps/map21_graveyard_gauntlet.ts)
- **Obsidian Vortex** — [map22_obsidian_vortex.ts](../src/maps/map22_obsidian_vortex.ts)
- **Subzero Crevasse** — [map23_cryo_abyss_run.ts](../src/maps/map23_cryo_abyss_run.ts)
- **Colossus Sky Grand Prix** *(3-Lap Loop • 3+ Min Marathon)* — [map24_colossus_grand_prix.ts](../src/maps/map24_colossus_grand_prix.ts)
- **Trans-Planetary Crucible** *(3+ Min Ultimate Marathon)* — [map25_trans_planetary_marathon.ts](../src/maps/map25_trans_planetary_marathon.ts)

---

## Element Catalog

| Element | Description | Maps Where It Appears |
| :--- | :--- | :--- |
| **Big Height Difference / Chasm Plunge** | Major vertical drops (`22m–44m` per drop) combining `jump_lip` or `cliff_drop` with `chasm_floor` and `landing_slope`. | Dustveil Gorge, Crimson Rift, Frostspire Glacier, Zenith Skyway, Sunscorch Labyrinth, Glacial U-Trough, Amber Mesa Fork, Gale-Force Spire, Widowmaker Spire, Great Rift Odyssey, Subzero Crevasse, Trans-Planetary Crucible |
| **Sheer Cliff Drop** (`cliff_drop`) | Level cliff edge with warning pylons that drops vertically (`42m–44m`) into a deep basin. | Dustveil Gorge, Crimson Rift, Widowmaker Spire, Great Rift Odyssey, Subzero Crevasse, Trans-Planetary Crucible |
| **Two-Tier Split Terrace** (`split_terrace`) | Extra-wide (`56m`) divided section where the left half climbs along a gradual slope up to `+24m` above the right half and ends in a drop. | Zenith Skyway, Twin-Span Viaduct, Skyfall Ruined Viaduct, Colossus Sky Grand Prix |
| **200m Obstacle Slalom Arena** (`pillar_slalom`) | Ultra-wide (`200m`) basin filled with staggered rock outcrops to slalom through, plus huge optional launch ramps. | Sunscorch Labyrinth, Great Rift Odyssey, Trans-Planetary Crucible |
| **Half-Track Rock Barrier** (`half_rock_left` / `half_rock_right`) | Giant jagged rock blocking either the left or right half of the track; can be chained for high-speed slaloms. | Crimson Rift, Sulfur Acid Caldera, Ion Conduit Ring, Great Rift Odyssey, Skyfall Ruined Viaduct, Obsidian Vortex, Colossus Sky Grand Prix, Trans-Planetary Crucible |
| **Sharp Turn / Hairpin** | Tight direction-reversing bends with heavy banking (`14°–18°`), often inside caverns or technical sectors. | Dustveil Gorge, Crimson Rift, Frostspire Glacier, Sunscorch Labyrinth, Twin-Span Viaduct, Shattered Shale Run, Widowmaker Spire, Pod Graveyard Gauntlet, Trans-Planetary Crucible |
| **S-Bend / Slalom** | Rapidly alternating left/right banked turns (`10°–16°` reversals). | Dustveil Gorge, Frostspire Glacier, Zenith Skyway, Glacial U-Trough, Copperhead Badlands, Ion Conduit Ring, Colossus Sky Grand Prix |
| **Middle Track Height Divider** (`ridge_split`) | Raised central rock spine splitting the track into two parallel channels (`32–36m` total width). | Crimson Rift, Amber Mesa Fork, Cinder Velodrome, Twin-Span Viaduct, Great Rift Odyssey, Trans-Planetary Crucible |
| **Enclosed Cavern** (`cave`) | Pitch-dark roofed rock/ice/geode tunnel with dim crystal glints and ceiling collision. | Dustveil Gorge, Crimson Rift, Frostspire Glacier, Sunscorch Labyrinth, Glacial U-Trough, Twin-Span Viaduct, Great Rift Odyssey, Obsidian Vortex, Trans-Planetary Crucible |
| **Jumpy Section — Rolling Dunes** (`sand_dunes`) | Sinusoidal wave-shaped terrain floor creating rhythmic vertical bumps. | Sunscorch Labyrinth, Oasis Mirage Circuit, Amber Mesa Fork, Great Rift Odyssey |
| **Jumpy Section — Rough Scree** (`rough_scree`) | Jagged, uneven boulder-strewn floor with high surface noise and extra drag. | Amber Mesa Fork, Cinder Velodrome, Shattered Shale Run, Great Rift Odyssey, Pod Graveyard Gauntlet, Trans-Planetary Crucible |
| **Steep Downhill Speed Chute** | Long, steep downward slope (`26m–40m+` descent) that builds raw speed via gravity before jumps or finish sprints. | Frostspire Glacier, Zenith Skyway, Sunscorch Labyrinth, Glacial U-Trough, Gale-Force Spire, Widowmaker Spire, Great Rift Odyssey, Colossus Sky Grand Prix, Trans-Planetary Crucible |
| **Elevated Skyway / Bridge Deck** (`bridge_deck`) | Flat suspended causeway with low outer curbs, warning pylons, and open drop-offs — drifting off the edge plunges off the track and wrecks the pod. | Zenith Skyway, Cloudspan Causeway, Gale-Force Spire, Ion Conduit Ring, Great Rift Odyssey, Skyfall Ruined Viaduct, Obsidian Vortex, Colossus Sky Grand Prix, Trans-Planetary Crucible |
| **Banked Canyon Berm** | Angled track floor (`6°–18°` banking) for carrying speed through curves. | Appears across all 25 maps |
| **Narrow Technical Squeeze** | Tight `19–22m` canyon width sections demanding crisp line discipline. | Dustveil Gorge, Crimson Rift, Frostspire Glacier, Sunscorch Labyrinth, Copperhead Badlands, Shattered Shale Run, Sulfur Acid Caldera, Pod Graveyard Gauntlet, Subzero Crevasse, Trans-Planetary Crucible |
| **Finish Basin** (`finish_basin`) | Widened (`28–34m`) final stretch (or Start/Finish straight on loop circuits). | Appears across all 25 maps |
| **Half-Pipe / U-Trough** (`half_pipe`) | Deep concave U-shaped channel where high-speed pods can ride high up the curved walls to set up corner entries. | Sunstone Arches, Oasis Mirage Circuit, Glacial U-Trough, Ion Conduit Ring, Great Rift Odyssey |
| **Wallride Bowl** (`wallride_bowl`) | Extreme sweeping outer wallride stadium bowl with enhanced lateral grip for full-throttle cornering. | Cinder Velodrome, Gale-Force Spire, Ion Conduit Ring, Obsidian Vortex, Colossus Sky Grand Prix, Trans-Planetary Crucible |
| **Stepped Cascade** (`stepped_cascade`) | Series of 4 rapid terrace drops where fast pods clear multiple steps in one jump while slower pods hop step-by-step. | Glacial U-Trough, Cinder Velodrome, Shattered Shale Run, Great Rift Odyssey, Subzero Crevasse, Trans-Planetary Crucible |
| **True Void Gap Jump** (`void_gap`) | Broken span or split cliff with an `-82m` bottomless abyss underneath, requiring enough speed to clear onto the landing deck. | Widowmaker Spire, Skyfall Ruined Viaduct, Obsidian Vortex, Subzero Crevasse, Colossus Sky Grand Prix, Trans-Planetary Crucible |
| **Tabletop Plateau Jump** (`tabletop_jump`) | Smooth launch ramp onto an `+8.5m` elevated flat mesa plateau followed by a down-ramp. | Sunstone Arches, Oasis Mirage Circuit, Cloudspan Causeway, Copperhead Badlands, Twin-Span Viaduct, Great Rift Odyssey |
| **Stalactite / Low-Clearance Ceiling** (`stalactite_corridor`) | Low-roofed cavern studded with hanging rock/icicle cones that punish high jumps and force flat driving. | Shattered Shale Run, Sulfur Acid Caldera, Great Rift Odyssey, Pod Graveyard Gauntlet, Subzero Crevasse, Trans-Planetary Crucible |
| **Crosswind Gust Zone** (`crosswind_zone`) | Exposed ridge with visible wind-streak ribbons that push pods laterally, requiring active counter-steering. | Gale-Force Spire, Great Rift Odyssey, Skyfall Ruined Viaduct, Colossus Sky Grand Prix, Trans-Planetary Crucible |
| **Crumbling Bridge Deck** (`crumbling_bridge`) | Ancient stone or ice causeway with missing outer slabs that drop into the abyss if pods drift off the center spine. | Sulfur Acid Caldera, Skyfall Ruined Viaduct, Subzero Crevasse, Trans-Planetary Crucible |
| **Hazard Floor Basin (Lava / Acid)** (`hazard_pit`) | Glowing molten lava or caustic acid central pool that scorches hull and heats engines, forcing drivers onto raised perimeter ledges. | Sulfur Acid Caldera, Widowmaker Spire, Obsidian Vortex, Trans-Planetary Crucible |
| **Wreckage / Debris Field** (`debris_field`) | Scattered boulders and scorched podracer turbine wreckage that players weave between or hop over. | Copperhead Badlands, Great Rift Odyssey, Pod Graveyard Gauntlet, Obsidian Vortex, Trans-Planetary Crucible |
| **Deep Silt / Quicksand Trench** (`silt_trench`) | High-drag quicksand basin traversed by a narrow weaving firm stone ribbon that rewards precise line tracking. | Copperhead Badlands, Sulfur Acid Caldera, Great Rift Odyssey, Pod Graveyard Gauntlet |
| **Off-Camber Curve** (`off_camber`) | Crowned slick shale curve banked *away* from the turn apex (`±8°–12°`), pulling pods outward. | Shattered Shale Run, Widowmaker Spire, Pod Graveyard Gauntlet, Subzero Crevasse, Trans-Planetary Crucible |
| **Washboard / Whoops Section** (`whoops_section`) | High-frequency rhythmic terrain ripples that reward hitting top speed to skim across the crests. | Amber Mesa Fork, Copperhead Badlands, Great Rift Odyssey, Pod Graveyard Gauntlet |
| **Shallow Water / Meltwater Ford** (`water_ford`) | Shimmering shallow river crossing with slight water drag that rapidly cools both engines (`-26%/s`). | Sunstone Arches, Oasis Mirage Circuit, Glacial U-Trough, Twin-Span Viaduct, Shattered Shale Run, Great Rift Odyssey |
| **Asymmetric Risk/Reward Fork** (`asymmetric_fork`) | Wide split canyon divided by an off-center rock spine into a tight, fast left groove and a wide, forgiving right channel. | Amber Mesa Fork, Twin-Span Viaduct, Great Rift Odyssey, Subzero Crevasse |
| **Helical Spiral Ramp** (`spiral_helix`) | Sustained corkscrewing causeway climbing or descending around a central canyon spire or skyway tower. | Gale-Force Spire, Widowmaker Spire, Obsidian Vortex, Colossus Sky Grand Prix, Trans-Planetary Crucible |
| **Double-Apex Sweeper** (`double_apex`) | Long curving basin with striped racing kerbs and two distinct apexes separated by a short straightening kink. | Oasis Mirage Circuit, Cloudspan Causeway, Cinder Velodrome, Colossus Sky Grand Prix |
| **Funnel / Bottleneck Entry** (`funnel_squeeze`) | Rapid chevron-marked narrowing from an ultra-wide plaza (`54–58m`) down to a tight `19–24m` gate. | Cloudspan Causeway, Copperhead Badlands, Ion Conduit Ring, Pod Graveyard Gauntlet |
| **Natural Rock Arch Sequence** (`rock_arch_sequence`) | Series of open-air stone arches spanning the canyon, casting rhythmic sunlight and shadow stripes across the floor. | Sunstone Arches, Cloudspan Causeway, Twin-Span Viaduct, Great Rift Odyssey |

---

## New Elements (added after the original 25 maps)

These elements are available for **new** maps only. None of the 25 maps above use them. You can try them on the developer test tracks, which aren't listed in the map menu ([devTestMaps.ts](../src/maps/dev/devTestMaps.ts)):

- `?devmap=dev_element_proving_grounds`: Cliffside Shelf, Black Ice Sheet, Ski-Jump Kicker
- `?devmap=dev_terrain_gauntlet`: 10 shape and physics elements (Humpback Crest, Compression Dip, Over-Under Catwalk, Alternating Wind-Shear Slots, Canyon Pinch Chicane, Low-Overhang Gate, Crater Crossing, Motocross Rhythm Doubles, Barrier Hurdle, Cave-Mouth Jump)
- `?devmap=dev_wide_open`: the 5 wide-track elements (Delta Fan, Bowl Arena, Dune Sea, Island Split, Funnel Narrows)
- `?devmap=dev_split_routes`: the 6 split-route forks below
- `?devmap=dev_corkscrew`: Banked Corkscrew, plus a drop from the entry viaduct onto the corkscrew exit below
- `?devmap=dev_new_elements`: the 9 technique elements below
- `?devmap=dev_starlight_elements`: the 4 Starlight signature elements below (Ion Conduit Rail, Midnight Obsidian Trench, Monolith Ring Gates, Lunar Crater Ridges)

Runs on these tracks never save records or submit times to the leaderboards.

| Element | Description | How to use in a map |
| :--- | :--- | :--- |
| **Cliffside Shelf** (`cliff_shelf`) | Ledge road cut into a cliff face. One side is a tall rock wall, safe to scrape. The other side has a thin orange lip with warning pylons, then a sheer plunge. Driving off the open edge wrecks the pod (abyss fall). Grip is slightly higher than normal (1.1×). | Set `shelfOpenSide: 'left' \| 'right'` on each station (default `'right'`). Positive `bankingDeg` tilts the floor toward the left wall. Works best at `22–26m` width with tall walls (`40m+`). |
| **Black Ice Sheet** (`ice_sheet`) | Glassy blue-black frozen lake with sheen cracks. Very low lateral grip (`0.35×`, the lowest in the game) and fast low drag (`~441 km/h`), so pods carry speed but slide wide. Players need to turn in early and use differential thrust. | Use wide sections (`40–50m`) with long sweeping curves. Most at home in the glacier biome, but works in any biome. |
| **Ski-Jump Kicker** (`kicker_ramp`) | A concave lip, `4.2m` high over the first `24m` of the span (about a 19° takeoff), launches the pod onto a long downslope. Blue distance stripes and marker pylons sit every `20m` past the lip. Coast with both engines off, then fire them just before touchdown for a big vector landing boost. | Give the stations after the lip a steep descent (about `-24m` per `90m`). Only the first 24m of the span has the lip, and the rest follows the station heights. Use 2–3 consecutive `kicker_ramp` stations so the markers cover the landing hill. |
| **Compression Dip** (`compression_dip`) | Smooth V-shaped gully `12m` deep with a tight curved bottom and level rims. It gives a hard compression at the bottom and a launch off the exit rim. | Use one or two stations (a span of about `80–170m`). Keep the station heights level; the dip is added on top of them. |
| **Humpback Crest** (`humpback_crest`) | Compact rounded blind crest (`5.6m` high over `<= 110m`). At high speed (`320+ km/h`) the pod breaks free of repulsor reach and catches crisp air off the top. | Use two stations (about `150–180m`); the crest centers cleanly inside the span. |
| **Crater Crossing** (`crater_crossing`) | A round impact bowl (`22m` radius, `8m` deep, rough `1.85×`-drag scree floor, punishing taller exit kicker rim) crowned by a jagged central meteoric rebound spire so reckless straight-lining gets punished at all speeds, flanked by flat, smooth slate bypass lanes (`11–13m` wide on both sides, `0.94×` drag, `1.12×` grip) for observant drivers. | Use two stations at about `70–74m` width (a span of `150m+`). |
| **Canyon Pinch Chicane** (`pinch_chicane`) | Steep vertical canyon wall bulges alternate sides every `110m`, squeezing down to a `16m` gap and forcing a crisp horizontal left-right flick without ramping pods airborne. | Use `28–32m` width over 3+ stations. Don't put checkpoints on these stations. |
| **Motocross Rhythm Doubles** (`rhythm_doubles`) | Sequence of spaced double jumps (`~125m` per unit): a concave takeoff lip (`1.35m`), a recessed rough scree trough (`-0.95m`, drag `2.2×`), and a gentle catch mound. Clean runs chain coast-and-flare landing boosts; casing short drops you into the draggy trough without wrecking. | Use `28–32m` width over `350–500m` (3–4 doubles). |
| **Over-Under Catwalk** (`catwalk_overpass`) | A narrow elevated center beam (`11m` wide, `+6.0m` high, fast `~459 km/h` top speed, grip `1.3×`) entered via a long smooth `115m` S-curve on-ramp (glides cleanly onto the beam at `400 km/h`) over a rougher, high-drag lower canyon floor (`34m` wide, drag `1.68×`, grip `0.85×`). Falling off the beam drops safely onto the lower floor. | Use `32–36m` width over `280–420m`. |
| **Barrier Hurdle** (`barrier_hurdle`) | Low horizontal blast/rock walls (`4.6m` tall) spanning ~70% of the canyon, paired with a launch kicker ramp `32m` ahead so fast pods jump cleanly over the wall, plus a tight wall-side bypass (`~9–10m`) for slow or damaged pods. | Use `32–36m` width; spans of `150–220m` place one hurdle, `240m+` place alternating hurdles every `160m`. |
| **Alternating Wind-Shear Slots** (`wind_shear`) | Walled canyon with deep wind notches carved into alternating walls every `105m` and visible wind-streak ribbons. Each `56m` notch fires a strong lateral gust (peak `40 m/s²`, alternating left and right with softened `0.72×` lateral grip, pushing unsteered pods `~4m` sideways) separated by calm sheltered stretches. | Use `30–34m` width over `300m+` with tall walls (`26m+`). |
| **Low-Overhang Gate** (`overhang_gate`) | A smooth blind crest (`3.9m` over `84m`) launching toward a thick, low-hanging rock overhang (`~7.9m` ceiling clearance, orange lip beacons) spanning wall-to-wall. Launching above `~300 km/h` slams hard into the overhang brow (`-35%` hull and heavy speed scrub); lifting briefly before the crest threads cleanly underneath. | Use `28–32m` width over `180–240m` (2–3 stations). |
| **Cave-Mouth Jump** (`cave_mouth_jump`) *(Expert)* | Precision speed-window jump: a `34m` marked approach and `32m` concave ramp (`4.5m` lip) launch across a `90m` bottomless chasm directly into a beacon-framed cave mouth (`~9.5m` portal clearance) punched into a towering sheer cliff face. Calibrated for a **`~230–275 km/h`** takeoff window (sweet spot `~245–265 km/h` for 100% hull + landing boost): slower pods slam into the cliff face below the mouth, faster pods slam into the sheer rock brow above. | Use `26–30m` width on level stations over `320–400m` (4 consecutive stations) so the landing cavern has plenty of runout. Place a checkpoint at least `100m` before the span (never inside it). |
| **Banked Corkscrew** (`banked_corkscrew`) | Elevated corkscrew viaduct (same open-edge deck, curbs and pylons as the Helical Spiral Ramp) whose floor always tilts toward the inside of the spiral: the outer edge is higher than the inner edge. Grounded pods feel a pull toward the low inner edge, which helps hold a fast line, while a slow pod drifts inward and can slide off the inner edge. Grip 1.3×, like other viaduct decks. | `|bankingDeg|` sets the tilt (`28°` if under `5°`); the sign is always forced inward. Give the stations the inward sign anyway (negative for a right-hander), so the lead-in and lead-out blend the same way. Use `24–26m` width and a steady spiral (for example 7 stations over a 360° turn, dropping `~8m` per station). Let the spiral pass under its own entry (`50m` clearance) to set up a drop shortcut. |

### Kill zone (applies to every map, including the original 25)

The invisible kill zone is a flat plane **100m below the lowest point of the track** (`KILL_ZONE_DEPTH_M` in [TrackBuilder.ts](../src/world/TrackBuilder.ts); all routes of a fork count). Any pod below it is wrecked. The old "fell off this section" checks (about `14m` below an open edge, `20m` below a void gap, sinkhole, step-up gap, viaduct and so on) still apply, but only while no lower part of the track lies directly under the falling pod. So a pod that falls off an upper section (an entry viaduct, a corkscrew) can land on the track below and keep racing, while pods falling into empty space wreck exactly as before.

When you design a map, remember that checkpoints are taken in order. A drop that skips a checkpoint is a dead end (the player can't finish without going back), so **leave the checkpoints out between an upper section and the track below it if the drop should be a legal shortcut**, and put one in if it shouldn't. A 50m drop costs about 55% hull.

### Wide-track elements

These need wide stations (`120–190m`). A map that uses any of them gets a finer terrain grid (96 lateral steps instead of 32); maps without them are unchanged.

| Element | Description | How to use in a map |
| :--- | :--- | :--- |
| **Delta Fan** (`delta_fan`) | The track fans out into 6 shallow channels split by 5 low banks (`1.7m`) that meander slightly. Each bank has a `~20m` gap every `95m` (staggered per bank) to switch channels without hopping. In every `190m` segment, 2 channels are fast firm gravel (`~431 km/h`, grip `1.05×`) and the rest are wet silt (drag `1.75×`, grip `0.78×`); the firm pair moves each segment, so you read the colors ahead and change lanes. | Start narrow (`~80m`), widen to `150–170m`, then taper out gently over `~200m` back to normal width. Spans of `500m+`. |
| **Bowl Arena** (`bowl_arena`) | Smoothly flared elongated oval arena (`~15°` entry/exit flare) around a sunken bowl (`7m` deep), leaving a wide, gently banked flat-out rim lane (`28m`, `~426 km/h`, grip `1.48×`) that holds cleanly at `380+ km/h`. Inside the bowl, rows of touching boulders with staggered `15m` gates force a slalom; no straight line crosses the bowl. Center line = shorter but slalom; rim = longer but flat-out. | Give the stations a normal width (`~60m`); the oval flare is generated from the span length (span `~400m+`). No checkpoint inside. |
| **Dune Sea** (`dune_sea`) | Snaking dune crests (`4.2m`) running roughly along the track, every `46m` across, plus a long low swell. Crests are firm wind-packed sand (drag `0.92×`, full grip); the valleys between them are soft (drag `1.68×`, grip `0.75×`). Following a crest is significantly faster but it drifts side to side, so you hop from crest to crest. | Use `130–160m` width. |
| **Island Split** (`island_split`) | The track widens around a central mesa (`9m` high, `~36%` of the half-width). Pass on either side, or ride up the front ramp, cross the flat top and jump off the sharp back lip. The mesa sides are steep and lined with a rock skirt that stops pods in the side lanes; the low front part of the ramp has gentle side slopes so cutting across it never kicks you into the air. | Widen from `~100m` to `160m` and back over `~450m`. |
| **Funnel Narrows** (`funnel_narrows`) | A wide open area (shallow V floor, orange chevrons pointing in) that squeezes over the second half of the span into a `22m` stone gate (two pillars and a lintel). Boulders in front of the gate block the late central line, so you need to set up your approach early; a pod on the outside late meets the closing wall. The gate width holds for `70m` after the span. | Use constant wide stations (`~170m`) and follow with a narrow normal station (`~24m`). |

### Split routes (forks)

A fork splits the track into two separate routes, each with its own floor and walls, that run up to a couple of hundred metres apart and then merge again. A rock island rises between them as they separate. Each fork is tuned so the routes favour different pod modifications. Maps without `forks` use exactly the old code path.

**How to use in a map:** add an entry to `MapDefinition.forks` (`TrackForkDef`): `fromStation` and `toStation` are indices into the main `stations` (the main route between them is one route), `stations` are the branch's interior stations, and `mainFavors` / `branchFavors` name the pod each route favours. Make the first and last station of both routes `fork_mouth` and keep them about `25–30m` either side of the centre line, so the routes leave and rejoin smoothly. **Never put a checkpoint inside a fork** (respawn uses the checkpoint centre); put one on the main track after the merge.

| Fork | Main route | Branch route | Who wins where (autopilot, main minus branch) |
| :--- | :--- | :--- | :--- |
| **Switchback Kickers** (`fork_switchback_kickers`) | Short route with a tight S-bend that drops pods below `250 km/h`; nitro's double thrust gets back to speed fastest. | Kicker Valley: a long swing out to `420m` wide over **Kicker Rollers** (`kicker_rollers`, `1.6m` lips every `210m`) that each give stock a big vector landing boost. | Nitro −1.1s on main; stock +2.0s (takes the branch). |
| **Furnace / Meltwater** (`fork_furnace_meltwater`) | Furnace Straight on **Vent Floor** (`vent_floor`): glowing basalt seams that add `+20%/s` engine heat, no hull damage. Cooled pods flush it with coolant. | Meltwater Bends: a gentle water ford curve. | Cooled −0.9s on main; the others are within `0.3s` or prefer the branch. |
| **Glide / Ladder** (`fork_glide_ladder`) | **Glide Valley** (`glide_valley`): a lip, then a `22m`-deep valley with a rough, draggy floor (drag 3.0×, grip 0.85×). Flying pods thrust across it in the air. | Landing Ladder: a stepped cascade where stock collects landing boosts. | Flying −2.4s on main; stock +2.8s (takes the branch). |
| **Silt / Ribbon** (`fork_silt_ribbon`) | **Silt Flats** (`silt_flats`, drag 6.0×, grip 0.62×), `50–70m` wide and straight; only nitro has the thrust to push through. | Firm Ribbon: a longer, firm arc. | Nitro −0.7s on main; stock +0.9s and flying +1.3s (take the branch). |
| **Twin Gaps** (`fork_twin_gaps`) | Chicane, then a **Gap Ramp** (`gap_ramp`, `40m` orange ramp, 0.14 takeoff) over a `100m` bottomless gap. Only nitro (or flying) clears it. | Runway: a long straight run-up to a gap ramp over a `150m` gap that any pod at full speed clears. | Nitro −2.6s and flying −3.1s on main; stock and cooled fall short and must take the runway. |
| **Cavern / Cliffside Shelf** (`fork_cavern_shelf`) | Pitch-dark geothermal **Cavern** combining `cave`, low-ceiling `stalactite_corridor` curves, and a hot `vent_floor` core (`24–26m` wide) — shortest flat line with no jumps and no open drop-offs. | Slightly longer open-air outer rim combining exposed **Cliffside Shelf** ledges (`cliff_shelf`, open drop on outer right side) with sunlit **Kicker Rollers** (`kicker_rollers`) for chaining vector landing boosts. | Cooled holds full throttle cleanly through the dark geothermal cavern (`12.4s`, faster than Stock on Main); Stock wins the sunlit cliffside + kickers branch by `+2.7s`. |

`fork_mouth` is a plain flat floor used for the stations where routes split and merge.


### Technique elements

Nine elements picked because each one asks for a different riding technique than anything above, even where the shape looks familiar. Try them on `?devmap=dev_new_elements`. None of the 25 maps use them.

| Element | Description | How to use in a map |
| :--- | :--- | :--- |
| **Gravel Trap Runoff** (`gravel_runoff`) | Wide fast corner with a firm racing lane in the middle (drag 0.97×, grip 1.05×) and a slightly sunken, rough gravel trap on both shoulders (outer 44% of each side; drag up to 2.4×, grip down to 0.7×). Orange-white rumble stripes mark the boundary. The drag sits *beside* the line, so the choice is a risky wide line or a safe tight one. | Use `38–44m` width on a sweeping bend, 3–4 stations. Banking `4–6°` suits it. |
| **Magma Wall Bend** (`magma_wall_bend`) | Sweeping basalt bend (drag `0.94×`, grip `1.08×`) whose inside canyon wall glows with molten magma veins (side detected automatically from turn direction). Across the inner `13.5m` of the bend, the closer engine heats fiercely (`+55%/s` peak, sqrt falloff) while the outer engine heats slower (`+18%/s`), genuinely threatening a single-turbine overheat if you hug the shortest apex. | Use `26–30m` width on a sweeping bend, 3–4 stations. |
| **Gully Drop-In** (`gully_dropin`) | A sharp entry (`10m` drop over the first 22% of the span) into a flat-floored trench, then a long smooth climb out. The corridor closes in to `18m` wide while you are down in the trench, so you have to commit to the drop and settle your line before the walls tighten. | Use 2–3 stations (`~150–240m` span) at `26–30m` width. Keep station heights level; the gully is added on top. No checkpoint inside. |
| **Split-Grip Sweeper** (`split_grip_curve`) | Sweeping corner split lengthwise along a painted center seam (inside detected automatically): the inside half is glassy black ice (drag `0.85×`, grip `0.40×`) and the outside half is high-grip dark basalt (drag `1.08×`, grip `1.38×`). Hook the turn on the grippy outer band, then dive onto the icy inside to carry speed out. | Use `38–44m` width on a long sweeping bend, 3–4 stations. |
| **Chicane Apron** (`chicane_apron`) | Wide heavy-gravel escape apron (drag `2.5×`, grip `0.65×`) crossed by a tight, impossible-to-straight-line firm S-chicane ribbon (`13m` wide, swinging `±16m` every `170m`, drag `0.94×`, grip `1.25×`) with striped apex kerbs and no instant-wreck apex obstacles. Rewards reverse-thrust airbrakes and differential pivot turns; missing your braking point costs time across the gravel instead of wrecking. | Use `54–60m` width over `350–450m` on a straight. |
| **Scorched Thermal Stream** (`thermal_stream`) | Long, ultra-fast volcanic crust (`~482 km/h`, grip `1.10×`) that radiates `+20%/s` heat into both engines, bisected by a narrow (`7.2m`), gently meandering shallow cooling stream (`-36%/s` cooling, drag `1.72×` / `~352 km/h`, grip `0.85×`, water spray). Enduring the heat pays off massively (`+110+ km/h` over the stream); dip briefly into the water to dump heat, then pop back onto the blazing crust. | Use `34–40m` width over `400–600m`. |
| **Rim Road** (`rim_road`) | A ledge road around a crater: rock wall on the outside of the bend, open drop on the **inside** (the side is set automatically from the turn direction). The floor tilts about `7°` toward the wall, so a pod is pulled away from the drop and can scrape the wall, but it still has to turn into the drop. Driving off the open edge wrecks the pod. | Use `22–26m` width, tall walls (`40m+`) and 4–5 stations on a bend of `120–150m` radius. A station `bankingDeg` of `3–12°` overrides the default tilt; the sign is ignored. |
| **Ice Bridge** (`ice_bridge`) | A narrow elevated span with a bottomless drop on both sides, in glassy blue-black ice with pale edges. Fast low drag (`~441 km/h`) and low grip (`0.38×`): the existing bridge decks are grippy, this one needs gentle throttle and steering. Falling off the side wrecks the pod. | Use `11–14m` width, wall height `14m`, 3–4 stations. |
| **Rock Bridge Pair** (`rock_bridge_pair`) | Two parallel narrow rock spans. Each `250m` segment starts with a generous `90m` merged deck (`~0.85s` at top speed) where you can change spans freely; then a void opens between the spans. In most segments one span is broken for `72m` (impossible to skim even at full speed). That span carries orange warning stripes from `8m` into the merged deck (`~150m` advance warning), so you switch to the intact span in time. Being over the center void or on the broken span wrecks the pod. | Use `26–30m` width and spans of `750m+` (3+ segments). The first and last `30m` stay merged. No checkpoint inside. |

Implementation note: Rim Road, Ice Bridge and Rock Bridge Pair reuse the geometry, wall and fall-off rules of Cliffside Shelf, the bridge deck and the crumbling bridge. Their slices keep that base `feature`, and the new id is kept in `SampledSlice.variant` for the places where they differ (tilt, surface, colours).

### Starlight signature elements

Four grounded, physics-native elements designed around the `starlight` biome (midnight lunar slate, industrial ion conduits, obsidian monoliths). Try them on `?devmap=dev_starlight_elements`. None of the 25 maps use them.

| Element | Description | How to use in a map |
| :--- | :--- | :--- |
| **Ion Conduit Rail** (`ion_conduit`) | Recessed metallic induction channel (`6.4m` wide) winding smoothly down a loose powdery lunar regolith bed. Staying on the rail accelerates pods toward **`~500 km/h`** (`0.60×` linear / `0.68×` quad drag) with laser-sharp lateral grip (`1.65×`), balanced by heavy inductive turbine heat soak (`+22%/s`). Drifting off onto the moon dust loses speed (`1.45×` drag, `0.70×` grip) while letting engines cool safely. | Use `32–36m` width on sweeping curves or straights over `400–600m`. |
| **Midnight Obsidian Trench** (`obsidian_trench`) | Pitch-dark glossy obsidian canyon (`0.24×` darkened rock and walls, fast `~417 km/h`, slick obsidian grip `0.78×`) where terrain silhouettes vanish and sightlines are read strictly from glowing starlight-indigo floor edge veins and spaced beacon pylons. | Use `24–28m` width with tall walls (`36–44m`) through technical S-bends or tightening curves over `350–500m`. |
| **Monolith Ring Gates** (`ring_gates`) | Sequences of towering dark obsidian wall monoliths framing a single `13m` glowing ring portal with overhead ceiling clearance. Ground gates sit `115m` apart; alternates Left (ground), Center-Elevated (floating cyan ring at `+7.8m` over a `3.6m` sill, paired with a launch kicker ramp `30m` ahead, an `8.5m` far-side slow-pod bypass slit, and `220m` of recovery runout before the next gate), and Right (ground). | Use `38–42m` width on straights or gentle curves over `420–600m` (3–4 gates). |
| **Lunar Crater Ridges** (`lunar_craters`) | Wide impact-scarred lunar plain (`60m+`) dotted with staggered rows of shallow craters (`-3.4m` powdery bowls with `1.65×` drag and `0.70×` loose grip) ringed by raised `+1.45m` hard-packed ejecta rims and fast lunar slate ridges (`~435 km/h`, `1.15×` grip). Lets drivers surf the hard rims or hop straight over dusty bowls. | Use `56–68m` width over `400–600m`. Automatically triggers the 96-step lateral terrain grid. |
