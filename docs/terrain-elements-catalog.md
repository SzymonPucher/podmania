# Terrain & Track Element Catalog

A catalog of the 35 classic terrain features and layout elements from the original 25 maps, plus the 39 newer elements (13 terrain/track including Hard/Expert Precision Narrows and Wreckage Debris Field V2, 5 wide-track, 10 split-route forks — 4 mod-vs-stock, 3 direct mod-vs-mod & 3 risk-reward forks, 8 technique elements, and 3 Starlight signature elements) now featured across the 60 playable maps (Maps 26–60, every new element used `>= 2×`) and developer test tracks, based on [mapRegistry.ts](../src/maps/mapRegistry.ts), [TrackBuilder.ts](../src/world/TrackBuilder.ts), and [PodPhysics.ts](../src/pod/PodPhysics.ts).

## Maps Reference (Categorized by Difficulty — 60 Playable Maps, 15 per Tier)

### Easy (15 Maps)
- **Dustveil Gorge** — [map1_dustveil.ts](../src/maps/map1_dustveil.ts)
- **Sunstone Arches** — [map6_sunstone_arches.ts](../src/maps/map6_sunstone_arches.ts)
- **Oasis Mirage Circuit** *(3-Lap Loop)* — [map7_emerald_oasis_loop.ts](../src/maps/map7_emerald_oasis_loop.ts)
- **Glacial U-Trough** — [map8_glacier_halfpipe.ts](../src/maps/map8_glacier_halfpipe.ts)
- **Cloudspan Causeway** — [map9_cloudspan_causeway.ts](../src/maps/map9_cloudspan_causeway.ts)
- **Amber Mesa Fork** — [map10_amber_mesa.ts](../src/maps/map10_amber_mesa.ts)
- **Astral Basin Circuit** *(3-Lap Loop)* — [map26_astral_basin_loop.ts](../src/maps/map26_astral_basin_loop.ts)
- **Mirage Delta Rally** — [map27_mirage_delta.ts](../src/maps/map27_mirage_delta.ts)
- **Alpine Ski Jump** — [map28_alpine_ski_jump.ts](../src/maps/map28_alpine_ski_jump.ts)
- **Sunburst Mesa Arena** — [map29_sunburst_mesa.ts](../src/maps/map29_sunburst_mesa.ts)
- **Frosted Tarn Circuit** *(3-Lap Loop)* — [map30_frosted_tarn_loop.ts](../src/maps/map30_frosted_tarn_loop.ts)
- **Crater Hop Basin** — [map31_crater_hop_basin.ts](../src/maps/map31_crater_hop_basin.ts)
- **Ember Creek Run** — [map32_ember_creek_run.ts](../src/maps/map32_ember_creek_run.ts)
- **Cloudcrest Glide Split** — [map33_cloudcrest_glide_split.ts](../src/maps/map33_cloudcrest_glide_split.ts)
- **Twin-Canyon Crossroads** — [map34_twin_canyon_crossroads.ts](../src/maps/map34_twin_canyon_crossroads.ts)

### Medium (15 Maps)
- **Frostspire Glacier** — [map3_frostspire.ts](../src/maps/map3_frostspire.ts)
- **Zenith Skyway** — [map4_zenith_skyway.ts](../src/maps/map4_zenith_skyway.ts)
- **Cinder Velodrome** *(3-Lap Loop)* — [map11_cinder_bowl_loop.ts](../src/maps/map11_cinder_bowl_loop.ts)
- **Copperhead Badlands** — [map12_copperhead_whoops.ts](../src/maps/map12_copperhead_whoops.ts)
- **Twin-Span Viaduct** — [map13_overpass_canyon.ts](../src/maps/map13_overpass_canyon.ts)
- **Gale-Force Spire** — [map14_zephyr_ridge.ts](../src/maps/map14_zephyr_ridge.ts)
- **Shattered Shale Run** — [map15_shale_cascade.ts](../src/maps/map15_shale_cascade.ts)
- **Redrock Apex Grand Prix** *(3-Lap Figure-8 Overpass Loop)* — [map35_redrock_apex_gp.ts](../src/maps/map35_redrock_apex_gp.ts)
- **Scrapyard Split Circuit** *(3-Lap Fork Loop)* — [map36_scrapyard_split_loop.ts](../src/maps/map36_scrapyard_split_loop.ts)
- **Obsidian Conduit Run** — [map37_obsidian_conduit.ts](../src/maps/map37_obsidian_conduit.ts)
- **Sandstone Funnel Rally** — [map38_sandstone_funnel.ts](../src/maps/map38_sandstone_funnel.ts)
- **Amethyst Dune Split** — [map39_amethyst_dune_split.ts](../src/maps/map39_amethyst_dune_split.ts)
- **Cinder Ridge Matchup** — [map40_cinder_ridge_matchup.ts](../src/maps/map40_cinder_ridge_matchup.ts)
- **Crystal Ledge Switchback** — [map41_crystal_ledge_switchback.ts](../src/maps/map41_crystal_ledge_switchback.ts)
- **Wreckage Canyon Slalom** — [map42_wreckage_canyon_slalom.ts](../src/maps/map42_wreckage_canyon_slalom.ts)

### Hard (15 Maps)
- **Crimson Rift** — [map2_crimson_rift.ts](../src/maps/map2_crimson_rift.ts)
- **Sunscorch Labyrinth** — [map5_dune_labyrinth.ts](../src/maps/map5_dune_labyrinth.ts)
- **Sulfur Acid Caldera** — [map16_acid_caldera.ts](../src/maps/map16_acid_caldera.ts)
- **Ion Conduit Ring** *(3-Lap Loop)* — [map17_reactor_gates_loop.ts](../src/maps/map17_reactor_gates_loop.ts)
- **Widowmaker Spire** — [map18_widowmaker_helix.ts](../src/maps/map18_widowmaker_helix.ts)
- **Great Rift Odyssey** *(3+ Min Continental Marathon)* — [map19_great_rift_odyssey.ts](../src/maps/map19_great_rift_odyssey.ts)
- **Caldera Thermal Circuit** *(3-Lap Fork Loop)* — [map43_caldera_thermal_loop.ts](../src/maps/map43_caldera_thermal_loop.ts)
- **Starlight Conduit Circuit** *(3-Lap Fork Loop)* — [map44_starlight_conduit_loop.ts](../src/maps/map44_starlight_conduit_loop.ts)
- **Black-Ice Glacier Descent** — [map45_black_ice_descent.ts](../src/maps/map45_black_ice_descent.ts)
- **Tempest Ridge Gauntlet** — [map46_tempest_ridge.ts](../src/maps/map46_tempest_ridge.ts)
- **Eclipse Precision Rift** — [map47_eclipse_precision_rift.ts](../src/maps/map47_eclipse_precision_rift.ts)
- **Nebula Corkscrew Viaduct** — [map48_nebula_corkscrew.ts](../src/maps/map48_nebula_corkscrew.ts)
- **Geothermal Rift Split** — [map49_geothermal_rift_split.ts](../src/maps/map49_geothermal_rift_split.ts)
- **Cloudleap Chasm** — [map50_cloudleap_chasm.ts](../src/maps/map50_cloudleap_chasm.ts)
- **Acid Trench Risk-Run** — [map51_acid_trench_risk_run.ts](../src/maps/map51_acid_trench_risk_run.ts)

### Expert (15 Maps)
- **Skyfall Ruined Viaduct** — [map20_skyfall_ruins.ts](../src/maps/map20_skyfall_ruins.ts)
- **Pod Graveyard Gauntlet** — [map21_graveyard_gauntlet.ts](../src/maps/map21_graveyard_gauntlet.ts)
- **Obsidian Vortex** — [map22_obsidian_vortex.ts](../src/maps/map22_obsidian_vortex.ts)
- **Subzero Crevasse** — [map23_cryo_abyss_run.ts](../src/maps/map23_cryo_abyss_run.ts)
- **Colossus Sky Grand Prix** *(3-Lap Loop • 3+ Min Marathon)* — [map24_colossus_grand_prix.ts](../src/maps/map24_colossus_grand_prix.ts)
- **Trans-Planetary Crucible** *(3+ Min Ultimate Marathon)* — [map25_trans_planetary_marathon.ts](../src/maps/map25_trans_planetary_marathon.ts)
- **Frostbite Razor Loop** *(3-Lap Loop)* — [map52_frostbite_razor_loop.ts](../src/maps/map52_frostbite_razor_loop.ts)
- **Helix Drop Sanctuary** — [map53_helix_drop_sanctuary.ts](../src/maps/map53_helix_drop_sanctuary.ts)
- **Crystal Abyss Circuit** *(3-Lap Fork Loop)* — [map54_crystal_abyss_loop.ts](../src/maps/map54_crystal_abyss_loop.ts)
- **Abyssal Needle** — [map55_abyssal_needle.ts](../src/maps/map55_abyssal_needle.ts)
- **Sunscorch Needle Run** — [map56_sunscorch_needle.ts](../src/maps/map56_sunscorch_needle.ts)
- **Obsidian Razor Narrows** — [map57_obsidian_razor_narrows.ts](../src/maps/map57_obsidian_razor_narrows.ts)
- **Magma Trench Reckoning** — [map58_magma_trench_reckoning.ts](../src/maps/map58_magma_trench_reckoning.ts)
- **Crevasse Twin-Span** — [map59_crevasse_twin_span.ts](../src/maps/map59_crevasse_twin_span.ts)
- **Supernova Crucible** *(3+ Min 60th-Map Grand Marathon)* — [map60_supernova_crucible.ts](../src/maps/map60_supernova_crucible.ts)

---

## Element Catalog

| Element | Description | Maps Where It Appears |
| :--- | :--- | :--- |
| **Big Height Difference / Chasm Plunge** | Major vertical drops (`22m–44m` per drop) combining `jump_lip` or `cliff_drop` with `chasm_floor` and `landing_slope`. | Dustveil Gorge, Crimson Rift, Frostspire Glacier, Zenith Skyway, Sunscorch Labyrinth, Glacial U-Trough, Amber Mesa Fork, Gale-Force Spire, Widowmaker Spire, Great Rift Odyssey, Subzero Crevasse, Trans-Planetary Crucible |
| **Sheer Cliff Drop** (`cliff_drop`) | Level cliff edge with warning pylons that drops vertically (`42m–44m`) into a deep basin. | Dustveil Gorge, Crimson Rift, Widowmaker Spire, Great Rift Odyssey, Subzero Crevasse, Trans-Planetary Crucible |
| **Two-Tier Split Terrace** (`split_terrace`) | Extra-wide (`56m`) divided section where the left half climbs along a gradual slope up to `+24m` above the right half and ends in a drop. | Zenith Skyway, Twin-Span Viaduct, Skyfall Ruined Viaduct, Colossus Sky Grand Prix |
| **200m Obstacle Slalom Arena** (`pillar_slalom`) | Ultra-wide (`200m`) basin filled with staggered rock outcrops to slalom through, plus huge optional terrain-formed launch ramps sculpted from the surrounding biome terrain. | Sunscorch Labyrinth, Great Rift Odyssey, Trans-Planetary Crucible |
| **Half-Track Rock Barrier** (`half_rock_left` / `half_rock_right`) | Giant jagged rock blocking either the left or right half of the track; can be chained for high-speed slaloms. | Crimson Rift, Sulfur Acid Caldera, Ion Conduit Ring, Great Rift Odyssey, Skyfall Ruined Viaduct, Obsidian Vortex, Colossus Sky Grand Prix, Trans-Planetary Crucible |
| **Sharp Turn / Hairpin** | Tight direction-reversing bends with heavy banking (`14°–18°`), often inside caverns or technical sectors. | Dustveil Gorge, Crimson Rift, Frostspire Glacier, Sunscorch Labyrinth, Twin-Span Viaduct, Shattered Shale Run, Widowmaker Spire, Pod Graveyard Gauntlet, Trans-Planetary Crucible |
| **S-Bend / Slalom** | Rapidly alternating left/right banked turns (`10°–16°` reversals). | Dustveil Gorge, Frostspire Glacier, Zenith Skyway, Glacial U-Trough, Copperhead Badlands, Ion Conduit Ring, Colossus Sky Grand Prix |
| **Middle Track Height Divider** (`ridge_split`) | Raised central rock spine splitting the track into two parallel channels (`32–36m` total width). | Crimson Rift, Amber Mesa Fork, Cinder Velodrome, Twin-Span Viaduct, Great Rift Odyssey, Trans-Planetary Crucible |
| **Enclosed Cavern** (`cave`) | Pitch-dark roofed rock/ice/geode tunnel with sculpted mountain cliff rock faces at both entrance & exit, dim crystal glints, and ceiling collision. | Dustveil Gorge, Crimson Rift, Frostspire Glacier, Sunscorch Labyrinth, Glacial U-Trough, Twin-Span Viaduct, Great Rift Odyssey, Obsidian Vortex, Trans-Planetary Crucible |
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
| **Stalactite / Low-Clearance Ceiling** (`stalactite_corridor`) | Low-roofed rock-faced cavern studded with hanging rock/icicle cones that punish high jumps and force flat driving. | Shattered Shale Run, Sulfur Acid Caldera, Great Rift Odyssey, Pod Graveyard Gauntlet, Subzero Crevasse, Trans-Planetary Crucible |
| **Crosswind Gust Zone** (`crosswind_zone`) | Exposed ridge with subtle directional blowing biome dust puffs and fierce surging lateral gusts (`52–92 m/s²`, avg `72 m/s²`, `0.65×` lateral grip) that both push the pod sideways and continuously turn the pod slowly in the wind direction. Supports explicit `windDir: 1 \| -1` per station (right/left; auto-alternates if omitted). **Future maps:** make `crosswind_zone` sections **3× as long** (`~800–1000m`, 8–10 stations). | Gale-Force Spire, Great Rift Odyssey, Skyfall Ruined Viaduct, Colossus Sky Grand Prix, Trans-Planetary Crucible |
| **Crumbling Bridge Deck** (`crumbling_bridge`) | Ancient stone or ice causeway with missing outer slabs that drop into the abyss if pods drift off the center spine. | Sulfur Acid Caldera, Skyfall Ruined Viaduct, Subzero Crevasse, Trans-Planetary Crucible |
| **Hazard Floor Basin (Lava / Acid)** (`hazard_pit`) | Glowing molten lava or caustic acid central pool that scorches hull and heats engines, forcing drivers onto raised perimeter ledges. | Sulfur Acid Caldera, Widowmaker Spire, Obsidian Vortex, Trans-Planetary Crucible |
| **Wreckage / Debris Field** (`debris_field`) | Scattered boulders and scorched podracer turbine wreckage that players weave between or hop over. | Copperhead Badlands, Great Rift Odyssey, Pod Graveyard Gauntlet, Obsidian Vortex, Trans-Planetary Crucible |
| **Deep Silt / Quicksand Trench** (`silt_trench`) | High-drag quicksand basin traversed by a narrow weaving firm stone ribbon that rewards precise line tracking. | Copperhead Badlands, Sulfur Acid Caldera, Great Rift Odyssey, Pod Graveyard Gauntlet |
| **Off-Camber Curve** (`off_camber`) | Crowned slick shale curve banked *away* from the turn apex (`±8°–12°`), pulling pods outward. | Shattered Shale Run, Widowmaker Spire, Pod Graveyard Gauntlet, Subzero Crevasse, Trans-Planetary Crucible |
| **Washboard / Whoops Section** (`whoops_section`) | High-frequency rhythmic terrain ripples that reward hitting top speed to skim across the crests. | Amber Mesa Fork, Copperhead Badlands, Great Rift Odyssey, Pod Graveyard Gauntlet |
| **Shallow Water / Meltwater Ford** (`water_ford`) | Shimmering shallow river crossing with slight water drag that rapidly cools both engines (`-26%/s`). | Sunstone Arches, Oasis Mirage Circuit, Glacial U-Trough, Twin-Span Viaduct, Shattered Shale Run, Great Rift Odyssey |
| **Asymmetric Risk/Reward Fork** (`asymmetric_fork`) | Wide split canyon divided by an off-center rock spine into a tight, fast blue left groove (which cools both engines at `-26%/s` like shallow water) and a wide, forgiving right channel. | Amber Mesa Fork, Twin-Span Viaduct, Great Rift Odyssey, Subzero Crevasse |
| **Helical Spiral Ramp** (`spiral_helix`) | Sustained corkscrewing causeway climbing or descending around a central canyon spire or skyway tower. | Gale-Force Spire, Widowmaker Spire, Obsidian Vortex, Colossus Sky Grand Prix, Trans-Planetary Crucible |
| **Double-Apex Sweeper** (`double_apex`) | Long curving basin with striped racing kerbs and two distinct apexes separated by a short straightening kink. | Oasis Mirage Circuit, Cloudspan Causeway, Cinder Velodrome, Colossus Sky Grand Prix |
| **Funnel / Bottleneck Entry** (`funnel_squeeze`) | Rapid chevron-marked narrowing from an ultra-wide plaza (`54–58m`) down to a tight `19–24m` gate. | Cloudspan Causeway, Copperhead Badlands, Ion Conduit Ring, Pod Graveyard Gauntlet |
| **Natural Rock Arch Sequence** (`rock_arch_sequence`) | Series of open-air stone arches spanning the canyon, casting rhythmic sunlight and shadow stripes across the floor. | Sunstone Arches, Cloudspan Causeway, Twin-Span Viaduct, Great Rift Odyssey |

---

## New Elements (added after the original 25 maps — featured >= 2× across Maps 26–60)

None of the original 25 maps use these elements; every active new element now appears on **at least 2 distinct playable maps** across Maps 26–60, and can also be tested individually on the developer test tracks (`?dev=true` or `?devmap=<biome|dev_split_routes>`, [devTestMaps.ts](../src/maps/dev/devTestMaps.ts)):

- `?devmap=<biome>` (e.g. `desert`, `volcanic`, `glacier`, `skyway`, `desert_geode`, `badlands`, `starlight`): biome devmaps containing every terrain available in that biome
- `?devmap=dev_split_routes` (or `?devmap=split_routes`): all 10 split-route forks below in a single biome (`badlands`)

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
| **Barrier Hurdle** (`barrier_hurdle`) | Extended multi-archetype gauntlet (`~800m`) cycling 5 distinct jump-or-bypass hurdle setups every `~138m`: alternating single-bypass walls, twin-wing walls with a tight `8.2m` center needle-slit and dual outer launch ramps, tall (`5.6m`) center island walls with dual wall-hugging bypasses, and staggered chicane-guarded bypasses — all paired with terrain-formed launch ramps. | Use `34–36m` width over `600–850m` (6–8 stations). |
| **Wreckage Debris Field V2** (`debris_field_slalom`) | Dense scorched turbine-wreckage and boulder slalom divided into 6 staggered wreckage barriers across the canyon, forcing **5 mandatory lateral path changes** through `~10.5m` ember-marked weave corridors with no straight-line bypass (coexists alongside the original `debris_field`). | Use `32–36m` width over `450–550m` (5 stations). |
| **Low-Overhang Gate** (`overhang_gate`) | A smooth blind crest (`3.9m` over `84m`) launching toward a thick, low-hanging rock overhang (`~7.9m` ceiling clearance, orange lip beacons) spanning wall-to-wall. Impacting the overhang gate **wrecks the pod immediately**; lifting briefly before the crest threads cleanly underneath. | Use `28–32m` width over `180–240m` (2–3 stations). |
| **Precision Narrows** (`precision_gate`) *(Hard / Expert)* | A wide, completely empty canyon opening (`~140m` wide) whose natural rock walls close sharply into a very slim normal track section of **pod width + 2m (`6.2m` wide, `~40m` long)** with no artificial gate structures. Immediately after the slim section, normal canyon or the next track section begins. Rewards pure sighting and precision alignment; missing the opening slams into the sheer closing canyon wall. | For **Hard and Expert** maps. Use `120–160m` width over `350–450m` (3–4 stations), followed immediately by a normal `28–32m` (or next-feature) station. No checkpoint inside. |
| **Cave-Mouth Jump** (`cave_mouth_jump`) *(Expert)* | Precision speed-window jump: a `34m` marked approach and `32m` concave ramp (`4.5m` lip) launch across a `90m` bottomless chasm directly into a beacon-framed cave mouth (`~9.5m` portal clearance) punched into a towering sheer cliff face. Calibrated for a **`~230–275 km/h`** takeoff window (sweet spot `~245–265 km/h` for 100% hull + landing boost): slower pods slam into the cliff face below the mouth, faster pods slam into the sheer rock brow above. | Use `26–30m` width on level stations over `320–400m` (4 consecutive stations) so the landing cavern has plenty of runout. Place a checkpoint at least `100m` before the span (never inside it). |
| **Banked Corkscrew** (`banked_corkscrew`) | Elevated corkscrew viaduct (same open-edge deck, curbs and pylons as the Helical Spiral Ramp) whose floor always tilts toward the inside of the spiral: the outer edge is higher than the inner edge. Grounded pods feel a pull toward the low inner edge, which helps hold a fast line, while a slow pod drifts inward and can slide off the inner edge. Grip 1.3×, like other viaduct decks. | `|bankingDeg|` sets the tilt (`28°` if under `5°`); the sign is always forced inward. Give the stations the inward sign anyway (negative for a right-hander), so the lead-in and lead-out blend the same way. Use `24–26m` width and a steady spiral (for example 7 stations over a 360° turn, dropping `~8m` per station). Let the spiral pass under its own entry (`50m` clearance) to set up a drop shortcut. |

### Kill zone (applies to every map, including the original 25)

The invisible kill zone is a flat plane **100m below the lowest point of the track** (`KILL_ZONE_DEPTH_M` in [TrackBuilder.ts](../src/world/TrackBuilder.ts); all routes of a fork count). Any pod below it is wrecked. The old "fell off this section" checks (about `14m` below an open edge, `20m` below a void gap, sinkhole, step-up gap, viaduct and so on) still apply, but only while no lower part of the track lies directly under the falling pod. So a pod that falls off an upper section (an entry viaduct, a corkscrew) can land on the track below and keep racing, while pods falling into empty space wreck exactly as before.

When you design a map, remember that checkpoints are taken in order. A drop that skips a checkpoint is a dead end (the player can't finish without going back), so **leave the checkpoints out between an upper section and the track below it if the drop should be a legal shortcut**, and put one in if it shouldn't. A 50m drop costs about 55% hull.

### Wide-track elements

These need wide stations (`120–190m`). A map that uses any of them gets a finer terrain grid (96 lateral steps instead of 32); maps without them are unchanged. All wide terrain elements (`delta_fan`, `bowl_arena`, `dune_sea`, `island_split`, `funnel_narrows`, `pillar_slalom`, `precision_gate`) support configurable off-center entrances and exits via `entryOffsetFrac` and `exitOffsetFrac` (`-0.85..+0.85`, negative = left, positive = right, default `0`) on their stations.

| Element | Description | How to use in a map |
| :--- | :--- | :--- |
| **Delta Fan** (`delta_fan`) | The track fans out into 6 shallow channels split by 5 low banks (`1.7m`) that meander slightly. Each bank has a `~20m` gap every `95m` (staggered per bank) to switch channels without hopping. In every `190m` segment, 2 channels are fast firm gravel (`~455 km/h`, grip `1.05×`) and the rest are wet silt (drag `1.75×`, grip `0.78×`, cools engines `5%/s`); the firm pair moves each segment, so you read the colors ahead and change lanes. | Start narrow (`~80m`), widen to `150–170m`, then taper out gently over `~200m` back to normal width. Spans of `500m+`. Optional `entryOffsetFrac`/`exitOffsetFrac`. |
| **Bowl Arena** (`bowl_arena`) | Massive elongated sunken oval slalom bowl (`10m` deep, filled with staggered boulder rows) flanked by tight, gently banked outer rim bypass lanes (`11.5m` wide on left and right, `~426 km/h`, grip `1.48×`). Center line = shorter technical boulder slalom; outer rims = tight high-speed precision squeeze. | Give the stations `~64m` width over `~450–550m`; the oval flare is generated from the span length. Optional `entryOffsetFrac`/`exitOffsetFrac`. No checkpoint inside. |
| **Dune Sea** (`dune_sea`) | Snaking dune crests (`4.2m`) running roughly along the track, every `46m` across, plus a long low swell. Crests are firm wind-packed sand (drag `0.92×`, full grip); the valleys between them are soft (drag `1.68×`, grip `0.75×`). Following a crest is significantly faster but it drifts side to side, so you hop from crest to crest. | Use `130–160m` width. Optional `entryOffsetFrac`/`exitOffsetFrac`. |
| **Island Split** (`island_split`) | The track widens around a central mesa (`9m` high, `~36%` of the half-width) topped with staggered jagged rock spires so taking the high ramp-and-jump plateau requires crisp slalom dodging, while lower side channels offer clear bypass lines. | Widen from `~100m` to `160m` and back over `~450m`. Optional `entryOffsetFrac`/`exitOffsetFrac`. |
| **Funnel Narrows** (`funnel_narrows`) | A wide open area (shallow V floor, orange chevrons pointing in) that squeezes over the second half of the span into a `22m` stone gate (two pillars and a lintel). Boulders in front of the gate block the late central line, so you need to set up your approach early; a pod on the outside late meets the closing wall. The gate width holds for `70m` after the span. | Use constant wide stations (`~170m`) and follow with a narrow normal station (`~24m`). |

### Split routes (forks)

A fork splits the track into two separate routes, each with its own floor and walls, that run up to a couple of hundred metres apart and then merge again. A rock island rises between them as they separate. Split routes come in three archetypes:

1. **Mod-vs-Stock Forks (4 forks):** Pit a specialized pod modification (`nitro`, `cooled`, `flying`) against `none` (Stock) landing-boost chains or sweeping runways.
2. **Direct Mod-vs-Mod Forks (3 forks):** Complete the remaining modification matchups — **Nitro vs. Cooled** (`fork_climb_furnace`), **Cooled vs. Flying** (`fork_thermal_glide`), and **Flying vs. Nitro** (`fork_glide_switchback`) — where each route directly promotes one of two non-Stock mods.
3. **Risk-Reward Forks (3 forks):** Work for **any pod modification** — pitting a **faster, more difficult, riskier** cut (`'risky'`, crimson-red beacons; saves `~1.0–2.5 s` but risks `abyss_fall`, `wall_impact`, or heavy hull/heat damage on mistakes) against a **wider, forgiving, slower** safe detour (`'safe'`, lime-green beacons; `90–100%` hull guaranteed).

Maps without `forks` use exactly the old code path.

**How to use in a map:** add an entry to `MapDefinition.forks` (`TrackForkDef`): `fromStation` and `toStation` are indices into the main `stations` (the main route between them is one route), `stations` are the branch's interior stations, and `mainFavors` / `branchFavors` (`ForkRouteHint = PodModificationId | 'risky' | 'safe'`) tint the entrance pylons, glowing mouth guide strips, and each directional arm of the central splitter totem. Make the first and last station of both routes `fork_mouth` and keep them about `25–30 m` either side of the centre line, so the routes leave and rejoin smoothly. **Never put a checkpoint inside a fork** (respawn uses the checkpoint centre); put one on the main track at least `80–100 m` past the merge.

#### Mod-vs-Stock Forks (4)

| Fork | Main route | Branch route | Verified 120 Hz balance (main minus branch) |
| :--- | :--- | :--- | :--- |
| **Switchback / Kickers** (`fork_switchback_kickers`) | Short climbing S-switchback canyon (`~905 m`, `+24 m` climb) where Nitro's `2×` exit punch owns the climbs. | Longer sweeping Kicker Valley (`~1,040 m`) with **Kicker Rollers** (`kicker_rollers`, `1.6 m` lips every `210 m`) where Stock chains `100%` vector landing boosts (`560+ km/h`). | Nitro `−1.2 s` on main (`11.6 s`, fastest overall); Stock `+0.7 s` on branch (`11.8 s`). |
| **Glide / Ladder** (`fork_glide_ladder`) | **Glide Valley** (`glide_valley`, `~895 m`): launch lip over a `22 m`-deep rough floor (`3.0×` drag). Flying thrusts cleanly across in mid-air (`500+ km/h`). | Landing Ladder (`~895 m`): descending `stepped_cascade` where Stock chains 3–4 vector landing boosts (`615+ km/h`). | Flying `−0.8 s` on main (`9.8 s`); Stock `+2.5 s` on branch (`9.3 s`); Nitro & Cooled prefer branch (`+0.3–0.8 s`). |
| **Twin Gaps** (`fork_twin_gaps`) | Short steep uphill climb (`+26 m`) into a **Gap Ramp** (`gap_ramp`, `40 m` concave ramp) over a `118 m` bottomless void gap. Steep climb scrubs base pods short; Nitro's `2×` uphill thrust and Flying's mid-air propulsion clear it fast. | Smooth diagonal full-speed Runway (`~1,000 m`) into a `gap_ramp` + `124 m` downhill void gap with a wide `38 m` landing runout clearable cleanly by Stock & Cooled. | Nitro `−1.8 s` (`10.4 s`) & Flying `−1.9 s` (`11.1 s`) on main; Stock & Cooled fall short on main and safely take branch. |
| **Cavern / Cliffside Shelf** (`fork_cavern_shelf`) | Direct pitch-dark geothermal **Cavern** (`~875 m`) combining `cave`, low-ceiling `stalactite_corridor`, and superheated `vent_floor` (`24–25 m` wide, no jumps, no open cliffs). | Longer sunlit outer rim (`~930 m`) combining open-edge **Cliffside Shelf** ledges (`cliff_shelf`, abyss drop on right) with **Kicker Rollers** (`kicker_rollers`) for Stock boost chains. | Cooled `−0.6 s` on main (`10.4 s`, fastest overall); Stock `+0.6 s` on branch (`10.5 s`, trading cliff-edge abyss risk for speed); Flying prefers branch (`+0.5 s`). |

#### Direct Mod-vs-Mod Forks (3 — Nitro / Cooled / Flying Pairwise Matchups)

| Fork | Main route | Branch route | Verified 120 Hz balance (main minus branch) |
| :--- | :--- | :--- | :--- |
| **Climb / Furnace** (`fork_climb_furnace`) | **Nitro** (`#f97316`): short steep climbing S-switchback canyon (`~895 m`, `+24 m` climb) where Nitro's `2×` exit punch owns every apex. | **Cooled** (`#38bdf8`): sweeping superheated **Vent Floor** bore (`~945 m`, `+24%/s` heat, fast basalt) where Cooled holds 100% throttle while Nitro & others overheat. | Nitro `−3.0 s` on main (`11.8 s`); Cooled `+1.2 s` on branch (`11.5 s`); **both beat Stock (`12.5 s`) and Flying (`12.8 s`)**. |
| **Thermal / Glide** (`fork_thermal_glide`) | **Cooled** (`#38bdf8`): direct descending superheated **Vent Floor** bore (`~880 m`, `+24%/s` heat) where Cooled blasts flat-out at `100%` hull. | **Flying** (`#34d399`): aerial **Glide Valley** canyon (`~895 m`, `-22 m` deep `3.0×`-drag rough floor) where Flying rockets across mid-air (`500+ km/h`). | Cooled `−2.7 s` on main (`9.93 s`); Flying `+2.7 s` on branch (`9.98 s`); **neck-and-neck (`0.05 s`) and both beat Nitro (`10.8 s`) & Stock (`12.0 s`)**. |
| **Glide / Switchback** (`fork_glide_switchback`) | **Flying** (`#34d399`): sweeping aerial **Glide Valley** canyon (`~1,000 m`) where Flying fires aero-turbines mid-air over the `3.0×`-drag rough floor. | **Nitro** (`#f97316`): compact climbing S-switchback sprint (`~925 m`, zero air time) where Nitro's `2×` punch shreds every apex. | Flying `−1.3 s` on main (`11.4 s`); Nitro `+0.8 s` on branch (`11.8 s`); Cooled trails both (`12.6 s`). |

#### Risk-Reward Forks (3 — Safe & Slower vs. Fast, Difficult & Riskier for All Mods)

| Fork | Fast & Risky Main (`'risky'`, Crimson Red) | Safe & Slower Branch (`'safe'`, Safe Lime) | Verified 120 Hz trade (all 4 pod mods) |
| :--- | :--- | :--- | :--- |
| **Razor Bridge Cut** (`fork_abyss_shortcut`) | Direct straight-line `~805 m` viaduct across a narrow `15 m` `bridge_deck` and `22 m` `crumbling_bridge` (missing outer slabs drop into bottomless abyss; walled entry/exit collars keep alignment clean). | Wide `34 m` fully-walled, gently banked canyon arc (`~900 m`) with `water_ford` cooling and zero abyss drop-offs. | Risky saves **`1.1–1.8 s`** across all 4 mods (`80–92%` hull clean); drifting off-line triggers heavy damage or **`abyss_fall` / `cliff_impact` wreck**, while Safe finishes at `93–99%` hull. |
| **Hurdle Gauntlet** (`fork_gauntlet_bypass`) | Direct downhill `~870 m` `barrier_hurdle` corridor with staggered steel blast walls, terrain-formed jump ramps, and tight bypass slits (`36 m` canyon). | Wide `34 m` obstacle-free banked canyon sweep (`~955 m`) with `water_ford` cooling and zero blast walls. | Risky saves **`1.5–2.4 s`** across all 4 mods (`83–98%` hull clean); hitting blast walls shreds hull (`26%`) or causes instant **`wall_impact` wreck**, while Safe stays at `88–95%` hull. |
| **Acid Trench Cut** (`fork_hazard_cut`) | Direct `~755 m` plunge through a `gully_dropin` (`18 m` trench), narrow `26 m` `hazard_pit` (must hug raised perimeter ledges around central acid/lava pool), and slick `24 m` `off_camber` exit. | Wide `34 m` flat-banked high-road detour (`~835 m`) with cooling `water_ford` pools (`-26%/s` heat, zero hazards). | Risky saves **`0.9–2.9 s`** across all 4 mods; missing the drop flare or drifting into the central acid/lava pool drops hull to `~21%`, spikes heat to `92%`, or wrecks the pod, while Safe stays cool and clean (`~90%` hull, `18%` heat). |

`fork_mouth` is a plain flat floor used for the stations where routes split and merge.


### Technique elements

Eight elements picked because each one asks for a different riding technique than anything above, even where the shape looks familiar. None of the 25 maps use them.

| Element | Description | How to use in a map |
| :--- | :--- | :--- |
| **Magma Wall Bend** (`magma_wall_bend`) | Sweeping basalt bend (drag `0.94×`, grip `1.08×`) whose entire inside canyon wall flows with swirling molten lava matching the middle section of the Hazard Floor Basin (side detected automatically from turn direction). Across the inner `13.5m` of the bend, the closer engine heats fiercely (`+55%/s` peak, sqrt falloff) while the outer engine heats slower (`+18%/s`), genuinely threatening a single-turbine overheat if you hug the shortest apex. | Use `26–30m` width on a sweeping bend, 3–4 stations. |
| **Gully Drop-In** (`gully_dropin`) | A sharp entry (`10m` drop over the first 22% of the span) into a flat-floored trench, then a long smooth climb out. The corridor closes in to `18m` wide while you are down in the trench, so you have to commit to the drop and settle your line before the walls tighten. | Use 2–3 stations (`~150–240m` span) at `26–30m` width. Keep station heights level; the gully is added on top. No checkpoint inside. |
| **Split-Grip Sweeper** (`split_grip_curve`) | Sharp corner split lengthwise along a crisp painted center seam (`1.2m` blend; inside detected automatically): the inside half is ultra-slick glassy black ice (`0.78×` linear / `0.82×` quad drag, `0.10×` lateral grip) and the outside half is ultra-grippy dressed basalt (`1.02×` drag, `1.90×` lateral grip). Trying to carve a sharp left corner on the icy inside washes straight into the outer wall — you must ride the grippier outer basalt side to make the corner cleanly, then cut onto the ice on exit. | Use `36–40m` width, `bankingDeg: 0`, on a sharp `90–115°` corner (`R ≈ 135–150m`, 4–5 stations) entered at `380–440 km/h`. |
| **Chicane Apron** (`chicane_apron`) | Tight, impossible-to-straight-line firm S-chicane corridor (`14m` wide, swinging `±16m` every `170m`, drag `0.94×`, grip `1.25×`) flanked immediately on both edges by **steep `20m` canyon walls** and striped apex kerbs (no gravel runoff). Rewards reverse-thrust airbrakes and crisp differential pivot turns between sheer walls. | Use `30–36m` station width and `20m` wall height over `350–450m` on a straight. |
| **Scorched Thermal Stream** (`thermal_stream`) | Long, ultra-fast volcanic crust (`~482 km/h`, grip `1.10×`) that radiates `+20%/s` heat into both engines, bisected by a narrow (`7.2m`), gently meandering shallow cooling stream (`-36%/s` cooling, drag `1.72×` / `~352 km/h`, grip `0.85×`, water spray). Enduring the heat pays off massively (`+110+ km/h` over the stream); dip briefly into the water to dump heat, then pop back onto the blazing crust. | Use `34–40m` width over `400–600m`. |
| **Rim Road** (`rim_road`) | A ledge road around a crater: rock wall on the outside of the bend, open drop on the **inside** (the side is set automatically from the turn direction). The floor tilts about `7°` toward the wall, so a pod is pulled away from the drop and can scrape the wall, but it still has to turn into the drop. Driving off the open edge wrecks the pod. | Use `22–26m` width, tall walls (`40m+`) and 4–5 stations on a bend of `120–150m` radius. A station `bankingDeg` of `3–12°` overrides the default tilt; the sign is ignored. |
| **Ice Bridge** (`ice_bridge`) | A narrow elevated span with a bottomless drop on both sides, in glassy blue-black ice with pale edges. Fast low drag (`~441 km/h`) and low grip (`0.38×`): the existing bridge decks are grippy, this one needs gentle throttle and steering. Falling off the side wrecks the pod. | Use `11–14m` width, wall height `14m`, 3–4 stations. |
| **Rock Bridge Pair** (`rock_bridge_pair`) | Twin carved-stone viaduct spans with stone curb parapets, deep abyss support piers, and shattered ruin lips. Each `190m` segment starts with a `74m` merged crossover deck (`~0.68s` at top speed), then splits around a void and collapses one span for `64m` in a seeded randomized sequence requiring **4–5+ side changes** across a `1200m` crossing. Amber warning strips/beacons mark the broken span while emerald beacons mark the intact span. | Use `26–30m` width over `1000–1200m` (10–12 stations). No checkpoint inside. |

Implementation note: Rim Road, Ice Bridge and Rock Bridge Pair reuse the geometry, wall and fall-off rules of Cliffside Shelf, the bridge deck and the crumbling bridge. Their slices keep that base `feature`, and the new id is kept in `SampledSlice.variant` for the places where they differ (tilt, surface, colours).

### Starlight signature elements

Three grounded, physics-native elements designed around the `starlight` biome (midnight lunar slate, industrial ion conduits, lunar craters). None of the 25 maps use them.

| Element | Description | How to use in a map |
| :--- | :--- | :--- |
| **Ion Conduit Rail** (`ion_conduit`) | Recessed metallic induction channel (`6.4m` wide) winding smoothly down a loose powdery lunar regolith bed. Staying on the rail accelerates pods toward **`~500 km/h`** (`0.60×` linear / `0.68×` quad drag) with laser-sharp lateral grip (`1.65×`) and no extra engine heat. Drifting off onto the moon dust loses speed (`1.45×` drag, `0.70×` grip). | Use `32–36m` width on sweeping S-curves over `800–1200m` (8+ stations). |
| **Midnight Obsidian Trench** (`obsidian_trench`) | Pitch-dark glossy obsidian canyon (`0.24×` darkened rock and walls, fast `~417 km/h`, slick obsidian grip `0.78×`) where terrain silhouettes vanish and sightlines are read strictly from glowing starlight-indigo floor edge veins and spaced beacon pylons. | Use `24–28m` width with tall walls (`36–44m`) through technical S-bends or tightening curves over `350–500m`. |
| **Lunar Crater Ridges** (`lunar_craters`) | Wide impact-scarred lunar plain (`60m+`) dotted with staggered rows of shallow craters (`-3.4m` powdery bowls with `1.65×` drag and `0.70×` loose grip) ringed by raised `+1.45m` hard-packed ejecta rims and fast lunar slate ridges (`~435 km/h`, `1.15×` grip). Lets drivers surf the hard rims or hop straight over dusty bowls. | Use `56–68m` width over `400–600m`. Automatically triggers the 96-step lateral terrain grid. |
