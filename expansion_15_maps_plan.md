# Podmania — Detailed 15-Map Expansion Blueprint (Maps 26–40)

> **Self-Contained Handoff Spec:** This document is designed to be copied directly into a new agent chat session to implement Maps 26–40 **from scratch** in **3 packs of 5 maps** on branch `feature/new-terrain-elements` in `c:\Users\Admin\Projekty\podmania`.

---

## 1. Repository, Geometry & Engineering Guardrails

1. **Zero Base-Map Regressions:** **NEVER** modify any of the original 25 playable maps (`src/maps/map1_*.ts` – `src/maps/map25_*.ts`). Create all 15 new maps as new files `src/maps/map26_*.ts` – `src/maps/map40_*.ts` and register them in `src/maps/mapRegistry.ts` grouped alongside existing maps by difficulty tier.
2. **Mandatory 100% New-Element Coverage & Forbidden Terrains (Maps 26–40):**
   - **MANDATORY — Every New Element Must Be Used At Least Once (34 / 34):** Every single active new element introduced after the original 25 maps (see Section 6 and `docs/terrain-elements-catalog.md` — all **13 terrain/track elements**, **5 wide-track elements**, **5 split-route forks** including their sub-features `fork_mouth`/`kicker_rollers`/`vent_floor`/`glide_valley`/`gap_ramp`, **8 technique elements**, and **3 Starlight signature elements**) **MUST appear at least once across Maps 26–40**. Also include both `crosswind_zone` wind directions (`windDir: 1` right and `windDir: -1` left, 3× length `~855 m`), configurable off-center `entryOffsetFrac`/`exitOffsetFrac` on wide elements, and sharp left-hand `split_grip_curve` corners on at least **2 new glacier maps** (Maps 34 & 38).
   - **NEVER use removed legacy elements:** Do not reference removed elements (`catwalk_overpass`, `wind_shear`, `gravel_runoff`, `silt_flats`, `fork_silt_ribbon`, `rhythm_doubles`, `ring_gates`).
   - **Forbidden Classic Terrains — DO NOT USE in New Maps (Maps 26–40):** Explicitly **avoid** the following three classic terrains anywhere in Maps 26–40 (never use them as main features, connectors, corner setups, or fork interiors):
     - **Deep Silt Trench** (`silt_trench`)
     - **Funnel Bottleneck** (`funnel_squeeze`) *(note: distinct from the new wide-track `funnel_narrows` element)*
     - **Double-Apex Sweeper** (`double_apex`)
3. **Workspace Rules (`AGENTS.md`):**
   - Run `npm run build` (`tsc --noEmit && vite build`) and verify zero errors before committing.
   - Commit every completed pack with **Conventional Commits** (e.g., `feat(maps): add expansion pack 1 (maps 26-28, 30-31)`) and push (`git add -A; git commit -m "..."; git push`).
   - Windows PowerShell 5.1 shell: use `;` and `$LASTEXITCODE` (never `&&` or `||`).
4. **Headless Verification Required Per Pack:** After building each 5-map pack, run a headless verification script against the real `TrackBuilder`, `PodPhysics`, and `CheckpointSystem` confirming:
   - All **25 base maps + all new maps + all 8 dev maps (7 biome devmaps + `dev_split_routes`)** build with **0 NaN vertices**.
   - **100% new-element coverage (34 / 34):** Programmatically verify after Pack 3 that every `TrackFeature` not present in Maps 1–25 AND every `ForkElementId` in `src/types.ts` appears at least once across Maps 26–40.
   - **Zero forbidden terrains** (`silt_trench`, `funnel_squeeze`, `double_apex`) appear on any new map.
   - Every new map's curvature (`°/km`), elevation relief, loop closure (if `isLoop: true`), **built checkpoint distances (`track.checkpoints[i].distance`)** relative to forks/spans/shortcuts, **standstill (`0 km/h`) checkpoint-respawn clearance** across all `void_gap` leaps, **no-flare survivability** on Easy maps, **4-mod route balance** on all forks, and **autopilot finish times vs. Gold medals** (`~0.90–1.20×` Gold) behave cleanly with real physics.
5. **Track Flow, Curvature & 3D Elevation Targets (CRITICAL — No Flat Drag Strips!):**
   - Match the spatial DNA of the original 25 maps (median **`83°/km` heading change**, **`440 m` max straight**, **`81 m` elevation range**):
     - **Point-to-Point Maps:** Target **`65–110°/km`** of cumulative heading change and **`55–165 m`** of vertical elevation relief. Never lay out a track along a single axis (`x ≈ 0`). Keep pure straights **`<= 450–500 m`**, reserving straight corridors strictly for mandatory jump/bridge sightlines (`cave_mouth_jump`, `ice_bridge`, `void_gap` takeoff lips).
     - **Place Linear Elements Inside Bends:** Put `crosswind_zone` (`3×` length `~855 m`), `kicker_rollers`, `lunar_craters`, `thermal_stream`, `ion_conduit`, and `dune_sea` on sweeping curves (`6–12°` per station), and place `barrier_hurdle`, `debris_field_slalom`, and `precision_gate` emerging out of S-bends or directional kinks so dual-turbine differential steering and line commitment matter continuously.
     - **Off-Axis Wide Elements:** Never place `delta_fan`, `dune_sea`, `island_split`, `bowl_arena`, `funnel_narrows`, or `precision_gate` on dead-straight centerlines. Enter them out of a sweeping bend and configure `entryOffsetFrac` / `exitOffsetFrac` (`-0.85..+0.85`) so entrances and exits are off-center and boulder fields / braided lanes cannot be straight-lined.
     - **3-Lap Circuits (Maps 26, 30, 33, 38):** Split **2 Counter-Clockwise (Maps 26 & 30)** and **2 Clockwise (Maps 33 & 38)** using GP circuit silhouettes (crescent kidney, Suzuka figure-8, angular hammerhead, folded hourglass) with `>= 120 m` lateral separation between parallel stretches. Every loop **MUST** include **`28–42 m` of 3D elevation change** AND **at least 1–2 airborne coast-and-flare opportunities per lap** (`humpback_crest`, `tabletop_jump`, `stepped_cascade`, or elevated overpass crest) so Podmania's core landing-boost skill shapes lap records alongside cornering.
6. **Catmull-Rom Spline & Checkpoint Arc-Length Guardrails (CRITICAL):**
   - **Exact Station Checkpoints & Post-Fork Buffers:** `TrackBuilder.buildCheckpointList` places checkpoints directly at `curve.getPoint(tStation)` (synced via `curve.getUtoTmapping` so checkpoints stay locked onto their stations even with variable station spacing). Still keep station-to-station chord spacing reasonably uniform (**`~100–130 m`**) outside special multi-station elements for smooth Catmull-Rom curvature.
     - **Post-Fork Checkpoints:** **NEVER** allow a checkpoint to sit inside any `forks` route (`CheckpointSystem.update` only triggers within `canyonWidth * 0.78 ≈ 22 m` of the main-track gate center, making wide branches unfinishable!). Always place the post-fork `checkpoint: true` **2 stations (`>= 180–240 m`) after the `merge` station**, and verify in headless build checks that `cp.distance` is at least `80 m` past the fork merge slice.
     - **Never place a checkpoint inside:** `pinch_chicane`, `gully_dropin`, `bowl_arena`, `rock_bridge_pair`, `precision_gate`, `cave_mouth_jump`, any `forks` span, or between the upper entry and lower exit of an intentional vertical drop shortcut.
   - **Catmull-Rom Pre-Bend on Narrow Open Spans (`ice_bridge`):** Because Catmull-Rom tangents at station `i` point from `i - 1` toward `i + 1`, curving at station `i + 1` bends the spline *before* station `i` while still on the open-edge span. Always bracket **`ice_bridge`** (`13 m` wide, `0.38×` grip) with **2 collinear straight `normal` stations (`180–200 m` total)** on both entry and exit so curvature across the entire ice deck is strictly `0.0°`.
7. **Element Span, Jump Clearance & Speed-Window Guardrails:**
   - **Soft-Lock-Free `void_gap` Design (Maps 36, 39, 40):** `ion_conduit` reaches `~500 km/h` on a clean rail hold (`~400–430 km/h` if weaving slightly off-rail), and checkpoint respawns start from **`0 km/h`**. Never pair a wide `void_gap` with a flat `+2 m` lip! Always:
     1. Build **`jump_lip` with a `+5.0 to +6.0 m` rise over `70–80 m`** and drop the `landing_slope` **`-18 to -22 m`** below the lip;
     2. Cap main-track `voidGapLengthM` to **`85–92 m`** so a pod at **`~365–380 km/h`** (achievable off-rail or from a standstill respawn!) clears onto the upper landing deck with **zero soft-lock**, while holding `480–500 km/h` on `ion_conduit` flies deep down the `40–42 m`-wide `landing_slope` for a massive `2+ s` flare boost;
     3. Place the preceding checkpoint **`>= 600 m` (including a gentle downhill chute)** before the `jump_lip` so a respawned Stock pod always rebuilds clearing speed.
   - **Set Speed Windows With Corners, Not Straight-Line Braking (`cave_mouth_jump` & `overhang_gate`):**
     - **`cave_mouth_jump`** (`320–400 m` across 4 level stations, `28 m` width) has a clean takeoff window of **`230–275 km/h`** (sweet spot `245–265 km/h` into the `9.5 m` cliff portal; slower hits the cliff wall below, faster hits the brow above). Never precede it with an airborne speed-launcher like `gully_dropin`! Place a **tight `150–180°` hairpin (`22–24 m` wide, natural apex exit `~215–235 km/h`)** `~160 m` before the span (with the checkpoint at hairpin exit, verified `135–160 m` in built arc-length before `featSpanStart`).
     - **`overhang_gate`** (`180–220 m` across 2–3 stations, `30 m` width) **wrecks the pod immediately on impact** (`~250+ km/h` on a flat straight launches straight into the brow!). Always place a **medium-tight braking bend (`~200–225 km/h` natural exit)** immediately ahead of `overhang_gate` so hitting the safe under-arch speed is an intuitive cornering skill rather than staring at the speedometer.
   - **Easy-Tier `kicker_ramp` Survivability (No Mandatory Flare on Easy):** On Easy maps (Map 28), non-flaring beginners take `55%` hull per jump and wreck if the landing hill flattens too early. Use a gentler initial drop on station 1 (`~-14 m`) followed by a sustained, steep matched catch-slope (`-26 to -30 m` per `120 m` across 2–3 `44–46 m`-wide stations) before easing out gradually, keeping un-flared normal impact speed safe while still giving flaring pros huge `600+ km/h` boosts.
   - **Other Element Spans:** `ion_conduit` = **`800–1,200 m`** (`34–36 m` wide, 8+ stations, `0%/s` heat); `barrier_hurdle` = **`650–850 m`** (`34–36 m` wide, 6–8 stations cycling 5 archetypes); `debris_field_slalom` = **`450–550 m`** (`32–36 m` wide, 5 stations forcing 5 path changes); `precision_gate` = **`380–440 m`** (`140 m` wide opening closing into a `6.2 m` slim canyon throat, Hard/Expert only); `crosswind_zone` = **`800–900 m`** (`3×` length, 8–9 stations, explicit `windDir: 1 | -1`); `rock_bridge_pair` = **`1,000–1,200 m`** (`10–12` stations, 6 randomized segments requiring 4–5+ side changes, `28 m` wide); `delta_fan` = `550–650 m` + `200 m` smooth exit taper (`170 → 120 → 74 → 38 m`); `bowl_arena` = `~450–520 m` at `64 m` base width (`10 m`-deep bowl, tight `11.5 m` outer rims); `crater_crossing` = `180–220 m` at `72 m` width.
8. **Multi-Level Overpass & Vertical Drop-Shortcut Guardrails:**
   - **Vertical Clearance & Wall Non-Interference:** Crossings must keep **`40–55 m` vertical separation** (`findNearestSliceIndex` weights `dy² * 3.5`). Use an open-edge deck (`bridge_deck`, `cliff_shelf`, `spiral_helix`, `banked_corkscrew`) for the upper span and keep the lower crossed section's `wallHeight <= 18–20` (or `bridge_deck`) so lower canyon walls never poke through the upper deck.
   - **NEVER Cross Above Ceilinged Features:** `TrackBuilder.sampleCeilingLocal(x, z)` is purely **2D `(x, z)`**! An upper overpass must **never** cross above `cave`, `stalactite_corridor`, `overhang_gate`, or `cave_mouth_jump`.
   - **Intentional Legal Drop Shortcuts (Maps 34, 37, 40):** Under the `-100 m` kill-zone rule (`isAboveLowerTrack`), falling off an upper open edge onto a lower track section (`>= 20 m` below, `< 100 m` above lowest track point) lets you keep racing. For intentional shortcuts:
     - Ensure upper Y is **strictly higher (`+45 to +55 m`)** than lower Y (descending spiral/switchback, never ascending!);
     - Align upper and lower headings within **`0–30°`** so landing at `350+ km/h` flows down-track instead of T-boning a side wall;
     - Leave **zero checkpoints** between the upper drop-off and the lower catch zone (`CheckpointSystem.update` is 2D `(x, z)` sequential—place the pre-drop checkpoint `>= 120 m` before the crossing and the post-drop checkpoint `>= 120 m` *past* the crossing!).
   - **Non-Shortcut 3D Figure-8 Overpasses (Map 30):** Place **1–2 checkpoints inside the loop between upper and lower crossings** so the overpass delivers Suzuka-style 3D elevation without skipping half the lap.
9. **Physics-Grounded Medal Time Calibration:**
   - **Always set `medalsMs` from actual headless autopilot + flare test runs** (on the original 25 maps, clean flaring autopilot finishes at `0.88–1.21×` Gold on P2P and `1.09–1.20×` Gold on loops):
     - **3-Lap Loops:** Account for standing start, hairpins, steep-walled chicanes, and elevation (expected Gold baselines: `~110–116 s` on Map 26; `~126–136 s` on Map 30; `~160–172 s` on Map 33; `~128–138 s` on Map 38 — never compute loop Golds by dividing distance by `396 km/h`!).
     - **Easy Point-to-Point Maps (Maps 27–29):** Uncapped vector landing boosts push clean Stock runs to `550–680 km/h` peaks; target crisp Golds (`~29–34 s`) matching `~0.95–1.05×` clean flaring autopilot pace.

---

## 2. Physics Reference (Current Codebase)

Design every sector around **both** steady-state surface speeds AND live dynamic boost-chain / landing behaviors in `PodPhysics.ts`:

### 2.1 Core Dynamic Physics Behaviors
- **Uncapped Boost Chains Reach `600–720 km/h`:** Chaining 2–4 clean coast-and-flare landings across `kicker_ramp`, `kicker_rollers`, `dune_sea`, `stepped_cascade`, or `split_terrace` drop-offs pushes Stock pods far past `396 km/h` into **`600–720 km/h`**. **NEVER** feed a multi-jump boost chain straight into `barrier_hurdle` (`4.6–5.6 m` walls), `precision_gate` (`6.2 m` slim throat), or fatal `overhang_gate` on a straight—always insert a **sweeping bend, `debris_field_slalom`, or `pinch_chicane`** after boost chains so bonus speed becomes a thrilling line/braking decision rather than a blind wall-slam!
- **Coast-and-Flare Negates Vertical Drop Damage (`0%` Hull Cost):** In `PodPhysics.ts`, landing with `coastReady` (`>= 0.2 s` engines off) + pre-touchdown ignition grants a **Vector Landing Boost and `0%` hull damage regardless of drop height** (even on a `50 m` free-fall!). Only missed flares take the `55%` hull cap. Therefore, vertical drop shortcuts (Maps 34, 37, 40) derive their risk from **spatial & angular drop-window precision over the abyss**, not fall damage!
- **Micro-Hop Scaling:** Air times `< 0.35 s` deal `0%` hull damage (`10–19%` bump slowdown), ramping smoothly to the `55%` un-flared cap at `>= 0.60 s`.

### 2.2 Element Speed, Grip & Thermal Reference

| Element | Steady Top Speed (Stock) | Live Gameplay & Physics Behavior |
| :--- | :---: | :--- |
| **`ion_conduit`** *(rail)* | **~500 km/h** *(clean)* / ~415 km/h *(weaving)* | `6.4 m` channel (`0.60 / 0.68` drag, `1.65×` grip, **`0%/s` extra heat**, **2× length `800–1,200 m`**). Off-rail lunar dust: `1.45×` drag (`~368 km/h`), `0.70×` grip. |
| **`thermal_stream`** *(crust)* | **~482 km/h** | Blazing crust (`0.68 / 0.72` drag, `1.10×` grip, **`+20%/s` heat**) vs. `7.2 m` meandering creek (`1.72×` drag / `~352 km/h`, `-36%/s` rapid cooling). |
| **`ice_sheet` / `ice_bridge`** | **~441 km/h** | Glassy black ice (`0.80 / 0.84` drag). `ice_sheet` = `0.35×` grip on wide lakes; `ice_bridge` = `0.38×` grip on narrow `13 m` abyss viaduct (**must be dead-straight!**). |
| **`split_grip_curve`** | **~445 km/h** *(ice)* | Inside half = ultra-slick black ice (**`0.10×` grip**, `0.78×` linear / `0.82×` quad drag); outside half = ultra-grippy dressed basalt (**`1.90×` grip**, `1.02×` linear / `0.98×` quad drag) across a crisp `1.2 m` seam. On sharp flat (`bankingDeg: 0`) `95–115°` left corners (`R ≈ 135–150 m`, `36–40 m` wide) entered at `380–440 km/h`, staying on the icy inside washes straight into the outer right wall — **riding the grippier outer basalt side is required** to make the left corner cleanly without slamming into the wall! |
| **`lunar_craters` / `dune_sea` / `delta_fan`** | **~431–455 km/h** | Fast firm rims/crests/gravel channels (`0.82–0.84` quad drag) vs. dusty bowls/soft sand/wet silt (`1.65–1.75×` drag). Hops trigger flare boosts! Wide elements support `entryOffsetFrac`/`exitOffsetFrac`. |
| **`bowl_arena`** *(rim)* | **~426 km/h** | Massive `10 m`-deep staggered-boulder slalom bowl flanked by **narrow `11.5 m` outer rim bypasses** (`1.48×` grip). Enter off-axis (`entryOffsetFrac`/`exitOffsetFrac`) from a bend so rim vs. bowl is a real choice! |
| **`island_split`** | ~396 km/h | Central `9 m` ramp-and-jump mesa **studded with staggered jagged rock spires** requiring crisp slalom dodging, flanked by clear lower side bypass channels (`entryOffsetFrac`/`exitOffsetFrac`). |
| **`obsidian_trench`** | **~417 km/h** | Pitch-dark `0.24×`-lit canyon (`0.90 / 0.90` drag, **slick `0.78×` grip**) read via indigo edge veins & beacon pylons; best on S-bends. |
| **`chicane_apron`** | ~406 km/h | Tight `14 m` S-chicane (`0.94×` drag, `1.25×` grip) lined by **steep `20 m` canyon walls** and striped apex kerbs (no gravel runoff). |
| **`magma_wall_bend`** | ~396 km/h | `13.5 m` reach from glowing molten inside wall (`sqrt` falloff): **`+55%/s` near turbine**, `+18%/s` far turbine. Use `5+` stations for full `180°` hairpins so spline wraps full arc. |
| **`crosswind_zone`** *(3× length)* | ~396 km/h | Surging hurricane gusts (`52–92 m/s²`, avg `72 m/s²`, `0.65×` grip) that push sideways AND **continuously yaw-turn the pod** in the wind direction (`windDir: 1` right or `-1` left), with subtle blowing dust puffs. Build `~800–900 m` long! |
| **`debris_field_slalom`** *(V2)* | ~385 km/h | `~500 m` scorched turbine-wreckage slalom with 6 staggered wreckage barriers forcing **5 mandatory lateral path changes** through `~10.5 m` weave lanes. |
| **`precision_gate`** *(Hard/Expert)* | ~396 km/h | Wide empty `140 m` opening closing sharply into a very slim **pod-width + 2 m (`6.2 m`) normal canyon section** (`entryOffsetFrac`/`exitOffsetFrac`); missing the throat slams into the sheer closing wall. |
| **`barrier_hurdle`** | ~396 km/h | `~800 m` multi-archetype gauntlet cycling 5 jump-or-bypass setups (single, twin-wing `8.2 m` center slit, `5.6 m` island wall, staggered chicane) with terrain-formed launch ramps. |
| **`overhang_gate`** | **Enter `< 230 km/h`** | `3.9 m` crest into `7.9 m` low rock brow (**instant wreck on impact!**). **Always precede with a speed-scrubbing corner.** |
| **`cave_mouth_jump`** *(Expert)* | **230–275 km/h** | `32 m` ramp (`4.5 m` lip) over `90 m` chasm into `9.5 m` cliff portal (sweet spot `245–265 km/h`). **Precede with a tight hairpin + `160 m` straight.** |
| **`banked_corkscrew`** | 320–396 km/h | Inward-banked (`-28°`) open-edge spiral pulling slow pods toward inner abyss; supports precision `-50 m` skew drop shortcut onto narrow lower viaduct. |

---

## 3. Signature Synergies, Corner-Set Windows & Multi-Level Drop Shortcuts

Every track chains elements so **trajectory, cornering angle, boost state, and 3D verticality** create active driving decisions:

1. **500 km/h Orbital Rail-to-Kicker Momentum Carry & Soft-Lock-Free Void Leaps** (`ion_conduit` (`0%/s` heat!) → `kicker_ramp` → sweeping banked `wallride_bowl` on Maps 31 & 40; `ion_conduit` → `+5.5 m` `jump_lip` + `88–92 m` `void_gap` on Maps 36 & 40): Because `ion_conduit` adds zero engine heat, landing a `600+ km/h` `kicker_ramp` flare directly into a wide banked `wallride_bowl` preserves peak speed euphoria instead of bogging down in water, while Hard/Expert `void_gap` leaps pair `+5.5 m` lips with `>= 600 m` downhill-assisted respawn run-ups so they never soft-lock yet reward full-rail speed with deep-slope mega-boosts. And where engines *are* blazing hot (`magma_wall_bend` on Map 40 Sector 3), chaining straight into `asymmetric_fork` lets players carry `420+ km/h` through the fast cooling blue groove (`-26%/s`)!
2. **Three Skill-Gated Vertical Drop Shortcuts (Maps 34, 37, 40) + One Suzuka 3D Figure-8 GP (Map 30):**
   - **Map 34 (Hard — Cliff-Shelf Switchback Drop):** Fold the alpine descent so the open right edge of `cliff_shelf` passes **`48 m` above** the lower valley straight (`0–25°` co-aligned, zero checkpoints in between)—yawing deliberately off an icy mountain ledge skips the switchback & fork if you hit the crossover window!
   - **Map 37 (Expert — Skewed Narrow Corkscrew Drop):** Cross the `24 m` entry viaduct **`50 m` above** a **`20 m`-wide open-edge exit viaduct at a `~28°` skew angle** (using a descending 360° `banked_corkscrew` spiral crossing back under its own entry viaduct)—making spatial & heading precision over the void the true Expert test!
   - **Map 40 (Expert — Descending Starlight Helix Drop):** Spiral **`-52 m` downward** (`y: -60 → -112`) so the upper entry `bridge_deck` crosses cleanly above the final-sector approach with zero skipped checkpoints, rewarding bold marathoners with an ~8–9 s shortcut into the finale!
   - **Map 30 (Medium — Suzuka Figure-8 Overpass):** Cross an elevated `bridge_deck` `42 m` above the infield straight (with a checkpoint inside the hairpin loop so all 3 laps stay pure) for iconic 3D GP elevation and mid-lap jump crests.
3. **Corner-Regulated Speed Windows & Fast Finishes** (`tight 170° hairpin` → `160 m` sightline → `cave_mouth_jump` on Map 39; `thermal_stream` → checkpoint → `95° caldera rim corner` → fatal `overhang_gate` on Map 33; `bridge_deck` → checkpoint → `105° skyway braking corner` → fatal `overhang_gate` → **downhill `humpback_crest` high-speed finale** on Map 37): Natural corner apex speeds (`210–230 km/h`) set up precision vertical gates organically through racing line, and placing a downhill crest *after* Map 37's overhang ensures an exhilarating `500+ km/h` finish!
4. **High-Speed Precision Narrows & Wreckage Slalom** (`debris_field_slalom` → downhill `humpback_crest` flow breather → `pinch_chicane` → `100 m` settle → `precision_gate` → `140 m` exhale → `85°` bend → `800 m` `barrier_hurdle` on Map 35; `obsidian_trench` dark S-bends → `110 m` normal-lit sighting straight → off-center `precision_gate` on Maps 36 & 40; `split_terrace` → off-axis `island_split` with rock spires → bent approach into tight-rim `bowl_arena` on Map 29): Sightlines stay clean and high speed feeds into deliberate precision alignment, 5-change wreckage weaving, and sharp cornering.
5. **Dual-Direction Crosswind Ridges & Glacier-Only Split-Grip Left Corners** (3×-length `crosswind_zone` bracketed by `100–120 m` walled collars — gentle S/right-curving `windDir: 1` right ridge on Hard Map 35 and opposing `windDir: -1` left gusts on a right bend on Expert Map 37; glacier-exclusive sharp `105–115°` left-hand `split_grip_curve` requiring the `1.90×` outer basalt lane on **Map 34** after a `240 m` settling runout and **Map 38** after the `ice_bridge` runway with a `120 m` walled chute before `rim_road`).

---

## 4. Roster & Balance Overview (Maps 26–40 → 40 Total)

| Tier | Original | +15 New | Final | New 3-Lap Loops | New Biomes Added |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Easy** | 6 | **+4** (`26–29`) | **10** | Map 26 (`starlight`, CCW) | `starlight`, `desert`, `glacier`, `desert_geode` |
| **Medium** | 7 | **+3** (`30–32`) | **10** | Map 30 (`badlands`, CCW Fig-8) | `badlands`, `starlight`, `desert_geode` |
| **Hard** | 6 | **+4** (`33–36`) | **10** | Map 33 (`volcanic`, CW) | `volcanic`, `glacier`, `badlands`, `starlight` |
| **Expert** | 6 | **+4** (`37–40`) | **10** | Map 38 (`glacier`, CW) | `skyway`, `glacier`, `badlands`, `starlight` |
| **Total** | **25** | **+15** | **40** | **+4 (8 total, 2/tier)** | `glacier` 7, `starlight` 6, `badlands` 6, `skyway` 6, `desert` 5, `desert_geode` 5, `volcanic` 5 |

- **New-to-Classic Ratio:** ~65–75% new elements per map (`Map 40` ~80%), with classic connectors providing breathers, elevation transitions, and corner setups — **strictly excluding** Deep Silt Trench (`silt_trench`), Funnel Bottleneck (`funnel_squeeze`), and Double-Apex Sweeper (`double_apex`).
- **100% New-Element Coverage (MANDATORY — 34 / 34):** **Every single one of the 34 active new elements** (13 terrain/track, 5 wide-track, 5 split-route forks including `fork_mouth`/`kicker_rollers`/`vent_floor`/`glide_valley`/`gap_ramp`, 8 technique, and 3 Starlight signature elements) **MUST appear at least once across Maps 26–40** (see Section 6 matrix), alongside both `crosswind_zone` directions (`windDir: 1` & `-1`) and off-center `entryOffsetFrac`/`exitOffsetFrac` on wide elements.

---

## 5. Detailed Map-by-Map Blueprints (Maps 26–40)

*(Reference `DEV_SPLIT_ROUTES` in `src/maps/dev/devTestMaps.ts` for `fork_mouth` split/merge helper structure when building fork maps 32, 33, 34, and 39.)*

---

### TIER 1: EASY (+4 Maps → 10 Total)
*Welcoming widths (`28–170 m`), flowing `65–90°/km` canyon bends, beginner-safe non-flare landings, zero instant-wreck gimmicks, and crisp Gold medals (`~29–34 s` P2P, `~102 s` 3-lap).*

#### Map 26 — Astral Basin Circuit
- **File / ID:** `src/maps/map26_astral_basin_loop.ts` | `id: 'map26_astral_basin_loop'`
- **Meta:** Easy • `starlight` • **3-Lap Loop** (`isLoop: true, laps: 3`) • **Counter-Clockwise** • **Elevated Crescent-Bean GP Silhouette (`28 m` elevation range)** • ~2,870 m/lap • **Target Medals:** Gold `~112 s` (`~37.3 s/lap`), Silver `~128 s`, Bronze `~200 s`
- **Subtitle:** `Midnight Ion, Crest & Crater Circuit`
- **Vibe & Core Combo:** First-ever Easy `starlight` track. Runs **counter-clockwise** in an undulating crescent-bean circuit with **28 m of lunar elevation** and **two playful airtime moments per lap**: `800 m` `ion_conduit` (`0%/s` heat) climbs onto an elevated lunar ridge at ~500 km/h, slingshots high up a banked `half_pipe`, launches off a floaty downhill **`humpback_crest`** into an inward-curving `lunar_craters` basin, and carves banked sweepers back to the line.
- **Sector-by-Sector Layout:**
  1. **Start/Finish Straight (`finish_basin`, ~240 m, `34 m` wide, `y = 0`):** Clean starlit launch grid into a gentle left bend.
  2. **Sector 1 — Climbing Induction Backstretch (`ion_conduit`, ~800 m across 8 stations, `36 m` wide, sweeping `25°` left curve climbing `y: 0 → +18 m`):** Long sweeping induction rail (`0%/s` heat!) accelerates pods toward ~500 km/h up onto the crater ridge. *Checkpoint after exit.*
  3. **Sector 2 — High-Ridge Starlight U-Trough (`half_pipe`, ~420 m, `34 m` wide, 145° left-hand banked turn peaking at `y = +22 m`):** Carry full ~500 km/h rail momentum high up the banked U-trough wall directly toward the ridge crest! *Checkpoint on exit.*
  4. **Sector 3 — Ridge Crest Plunge Into Concave Crater Infield (`humpback_crest`, ~170 m, `36 m` wide → downhill `-24 m` drop into `lunar_craters`, ~540 m, `64 m` wide, `y = -6 m`, inward right-hand kidney bend):** Every lap gets a joyful floaty hop off the `5.6 m` crest down into the wide, curving crater basin (`~435 km/h` hard ejecta rims + micro-hops for bonus landing boosts!). *Checkpoint after tapering smoothly to `36 m`.*
  5. **Sector 4 — Sweeper Return (`normal`, ~460 m, `32–36 m` wide, climbing `y: -6 → 0 m`, `10°` banked left S-sweepers):** Flowing left-hand bends closing seamlessly into `finish_basin`.

#### Map 27 — Mirage Delta Rally
- **File / ID:** `src/maps/map27_mirage_delta.ts` | `id: 'map27_mirage_delta'`
- **Meta:** Easy • `desert` • Point-to-Point • **`~75°/km` bends, `65 m` elevation range** • ~3,350 m • **Target Medals:** Gold `~30 s`, Silver `~35 s`, Bronze `~68 s`
- **Subtitle:** `Wide-Open Braided Canyon Rally`
- **Vibe & Core Combo:** Winding Baja canyon rally (`~75°/km`) where both wide-open elements are **entered from bends with laterally offset exits** so diagonal lane-reading and crest-hopping shine: curved `rock_arch_sequence` → bent `delta_fan` → sweeping `dune_sea` → downhill `humpback_crest` into a curving `water_ford` oasis!
- **Sector-by-Sector Layout:**
  1. **Opener (`normal` → `rock_arch_sequence`, ~420 m, `32 m` wide, `-16 m` drop, `35°` right bend):** Sunlit stone arches curving into the widening delta mouth so players enter `delta_fan` on a diagonal angle. *Checkpoint before widening.*
  2. **Sector 1 — Braided River Delta (`delta_fan`, ~620 m, `80 → 165 → 170 → 120 m` wide, `entryOffsetFrac: -0.35, exitOffsetFrac: 0.35`, gentle `40°` left arc, `-12 m` drop) + `200 m` off-axis exit taper (`normal`, `120 → 74 → 38 m` curving right):** Curving 6-channel delta with welcoming Easy-tier off-center entry/exit encourages diagonal lane switches through the `20 m` staggered bank gaps onto firm gravel (`~455 km/h`, with `-5%/s` wet-silt cooling). *Checkpoint at `38 m`.*
  3. **Sector 2 — Shifting Sand Sea (`dune_sea`, ~680 m, `130 → 160 → 120 m` wide, `entryOffsetFrac: -0.30, exitOffsetFrac: 0.30`, sweeping `55°` S-bend, `-14 m` swell):** Surf snaking firm crests (`~435 km/h`) around a broad desert bend, hopping crest-to-crest for playful vector boosts (`550–610 km/h` peaks). Smooth `160 m` curved taper to `36 m`. *Checkpoint.*
  4. **Sector 3 — Banked Berm Into Mirage Crest (`normal` `12°` banked left corner, ~220 m → `humpback_crest`, ~170 m, `36 m` wide → `-22 m` sweeping downhill):** Carve the desert berm and float high off the `5.6 m` blind crest down into the oasis valley!
  5. **Sector 4 — Oasis Curve Sprint (`water_ford`, ~260 m, `36 m` wide, `30°` right bend → `finish_basin`, ~360 m):** Splash through cooling oasis meltwater around a final sunlit sweeper to the finish.

#### Map 28 — Alpine Ski Jump
- **File / ID:** `src/maps/map28_alpine_ski_jump.ts` | `id: 'map28_alpine_ski_jump'`
- **Meta:** Easy • `glacier` • Point-to-Point • **Winding S-Curve Mountain Descent (`~70°/km`, `145 m` drop, No-Flare Safe!)** • ~3,450 m • **Target Medals:** Gold `~29 s`, Silver `~34 s`, Bronze `~66 s`
- **Subtitle:** `Glacial Airtime & Winding Rhythm Descent`
- **Vibe & Core Combo:** Winding alpine mountainside joyride pairing sweeping glacial corners between straight-aligned ski jumps. **Both `kicker_ramp` landing hills use beginner-safe progressive catch geometry** so **zero coast-and-flare is required to survive cleanly**, while flaring pros soar into `650+ km/h` landing boosts!
- **Sector-by-Sector Layout:**
  1. **Opener — Winding Summit Chute (`normal`, ~440 m, `32–34 m` wide, `-24 m` descent through a `50°` banked left-then-straightening S-chute):** Carves down the glacier peak and aligns straight onto the summit jump takeoff.
  2. **Sector 1 — Beginner-Safe Summit Ski Jump (`kicker_ramp`, ~400 m / 4 stations, **`44 m` wide**, progressive catch profile: `y = -24 → -38 (-14 m) → -66 (-28 m) → -92 (-26 m)` → smooth `140 m` runout `-98 m`):** Soaring 2.5 s alpine flight over blue 20 m distance markers; gentle initial drop + sustained steep catch slope across the touchdown zone ensures **non-flaring Easy players take little or zero hull damage**, while flaring rockets down the valley! *Checkpoint after runout.*
  3. **Sector 2 — Curving Snowcross Rollers (`normal` `45°` right banked turn → `kicker_rollers`, ~480 m, `34 m` wide, gentle `25°` sweeping arc):** Bank hard right into a curving snowcross valley where chaining `1.6 m` roller lips rewards rhythm and landing-boost flair. *Checkpoint.*
  4. **Sector 3 — Glacial Hairpin Berm, Tabletop & Gully (`65°` banked left sweeper, ~260 m → `tabletop_jump`, ~250 m, `34 m` → `compression_dip`, ~160 m, `34 m` wide):** Scenic mountain bend setting up an ice plateau hop into a `12 m` snow gully that flings you onto the final chute. *Checkpoint.*
  5. **Sector 4 — Finale Stadium Mega-Jump (`kicker_ramp`, ~420 m / 4 stations, **`46 m` wide**, progressive beginner-safe catch profile: `-14 m → -28 m → -26 m` drop → curving `finish_basin`):** Monumental closing flight into the alpine stadium finish without wrecking non-flarers.

#### Map 29 — Sunburst Mesa Arena
- **File / ID:** `src/maps/map29_sunburst_mesa.ts` | `id: 'map29_sunburst_mesa'`
- **Meta:** Easy • `desert_geode` • Point-to-Point • **`~80°/km` bends, `68 m` elevation range** • ~3,500 m • **Target Medals:** Gold `~30 s`, Silver `~35 s`, Bronze `~68 s`
- **Subtitle:** `Split Terrace, Crystal Mesa & Tight-Rim Bowl`
- **Vibe & Core Combo:** Sightseeing choice-driven geode canyon (`~80°/km`, `68 m` vertical relief) where **curved approaches and off-center wide entries/exits make route choices genuinely tactical**: curving `split_terrace` drops toward `island_split` (now topped with jagged crystal spires!), and a **sweeping `55°` canyon bend + `35°` kink** feeds off-center into `bowl_arena` so speed demands an active choice between threading the tight `11.5 m` high-grip (`1.48×`) outer rims or diving into the massive `10 m`-deep boulder-slalom bowl!
- **Sector-by-Sector Layout:**
  1. **Opener (`normal` downhill `-18 m` S-bend, ~340 m, `32 m` → curving `cave`, ~260 m, `30 m` wide, `40°` right):** Sparkling geode cavern with sculpted mountain-rock portals curving out onto a high canyon overlook. *Checkpoint.*
  2. **Sector 1 — Sweeping Crystal Terrace (`split_terrace`, ~380 m, `56 m` wide, gentle `20°` left curve, `-12 m` slope):** Take the climbing `+24 m` upper left crystal terrace for a soaring drop-off boost or hold the lower right canyon floor.
  3. **Sector 2 — Off-Axis Crystal Mesa Split (`island_split`, ~460 m, `100 → 160 → 100 m` wide, `entryOffsetFrac: 0.35, exitOffsetFrac: -0.35`, `-14 m` drop, exiting into a `55°` banked right bend narrowing to `40 m`):** Hop onto the central `9 m` mesa ramp and weave around its staggered rock spires—or sweep cleanly around the wide, forgiving lower side channels—before carving a `55°` banked right canyon bend! *Checkpoint after bend.*
  4. **Sector 3 — Bent-Entry Sunburst Bowl Arena (`35°` left lead-in kink → `bowl_arena`, ~480 m, `64 m` base width, `entryOffsetFrac: -0.35, exitOffsetFrac: 0.35`, `-10 m` basin, NO checkpoint inside → off-axis right exit):** Welcoming Easy-tier off-center bend entry prevents straight-lining—thread the tight `11.5 m` high-grip (`1.48×`) outer rim lanes flat-out or dive into the massive sunken crystal boulder slalom for the shorter inside cut! *Checkpoint after exit.*
  5. **Sector 4 — Downhill Geode Sweeper Finale (`normal`, ~440 m, `34 m` wide, `-14 m` drop, `12°` banked left-to-right canyon berms → `finish_basin`):** Flowing downhill banked canyon sweeper to the finish.

---

### TIER 2: MEDIUM (+3 Maps → 10 Total)
*3D Suzuka-style Figure-8 GP racing, orbital rail-to-kicker airtime, curved corridors, and verified 4-mod fork balance.*

#### Map 30 — Redrock Apex Grand Prix
- **File / ID:** `src/maps/map30_redrock_apex_gp.ts` | `id: 'map30_redrock_apex_gp'`
- **Meta:** Medium • `badlands` • **3-Lap Loop** (`isLoop: true, laps: 3`) • **Counter-Clockwise Suzuka Figure-8 Overpass Layout (`42 m` elevation range)** • ~2,950 m/lap • **Target Medals:** Gold `~130 s` (`~43.3 s/lap`), Silver `~148 s`, Bronze `~225 s`
- **Subtitle:** `3D Figure-8 Overpass, Wallride & Hairpin GP`
- **Vibe & Core Combo:** Classic **counter-clockwise 3D Suzuka-inspired Figure-8 Grand Prix** (`42 m` vertical relief + **2 flare-boostable air moments per lap**): rail a climbing **`wallride_bowl`** at full throttle onto an elevated **`bridge_deck` overpass crossing `42 m` above the lower infield straight**, launch over a downhill **`humpback_crest`** into steep-walled `chicane_apron`, pivot around a **banked `180°` U-turn hairpin** (with a checkpoint inside the hairpin loop so all 3 laps race the full figure-8), pass **underneath your own overpass**, and choose your line through `asymmetric_fork` (cooling blue groove vs. wide channel) into a `tabletop_jump` and banked final sweeper to the line!
- **Sector-by-Sector Layout:**
  1. **Start/Finish Straight (`finish_basin`, ~240 m, `34 m` wide, `y = 0`):** Fast GP grid into Turn 1.
  2. **Sector 1 — Climbing Badlands Wallride Bowl (`wallride_bowl`, ~420 m, `36 m` wide, 110° left bend climbing `y: 0 → +22 m`):** High-grip (`1.55×`) stadium bowl lets pods carry full-throttle momentum uphill onto the Suzuka skybridge (keeping `split_grip_curve` strictly exclusive to glacier maps). *Checkpoint.*
  3. **Sector 2 — Figure-8 Viaduct Overpass & Downhill Crest (`bridge_deck`, ~340 m, `30 m` wide, peaking at `y = +28 m` crossing cleanly `42 m` above Sector 4's lower straight at `y = -14 m` → downhill `humpback_crest`, ~170 m, dropping `y: +24 → +4 m`):** Soar off the elevated viaduct crest for a crisp mid-lap coast-and-flare boost!
  4. **Sector 3 — Steep-Walled Chicane & Low-Basin 180° Hairpin (`chicane_apron`, ~380 m, `32 m` wide, `wallHeight: 20`, `y = 0` → descending banked `180°` right-hand `normal` U-turn hairpin at `y = -14 m`, `26 m` wide, `-14°` banking):** Scrub flare speed between the steep `20 m` chicane walls and wrap `180°` around the sunken badlands amphitheater. ***Checkpoint placed inside hairpin exit (`y = -14 m`)** so the figure-8 overpass preserves full lap routing.*
  5. **Sector 4 — Underpass Straight, Cooling Asymmetric Fork & Tabletop Finale (`normal` straight at `y = -14 m`, `wallHeight: 18`, passing directly **beneath** Sector 2's `bridge_deck` → climbing `asymmetric_fork` left sweeper, ~380 m, `44 m` wide, `y: -12 → 0 m` → *Checkpoint* → `tabletop_jump`, ~200 m, `34 m` wide → `14°` banked left `normal` final sweeper, ~200 m, `34 m` wide → `finish_basin`):** Blast under the high skybridge, thread the fast cooling blue left groove (`-26%/s`) or take the wide right channel climbing out of the underpass, catch a second per-lap flare boost off the redrock tabletop, and carve the final banked sweeper onto the main straight!

#### Map 31 — Obsidian Conduit Run
- **File / ID:** `src/maps/map31_obsidian_conduit.ts` | `id: 'map31_obsidian_conduit'`
- **Meta:** Medium • `starlight` • Point-to-Point • **Winding Orbital Gorge (`~78°/km` bends, `95 m` elevation drop)** • ~4,400 m • **Target Medals:** Gold `~43 s`, Silver `~50 s`, Bronze `~88 s`
- **Subtitle:** `500 km/h Rail Ski-Jump, Wallride Carry & Obsidian Trench`
- **Vibe & Core Combo:** Sweeping `78°/km` Starlight industrial canyon descent headlined by our **2×-length 500 km/h Rail-to-Kicker Wallride Carry** combo (**`~800 m` `ion_conduit` (`0%/s` heat!) → `44 m`-wide `kicker_ramp` plunging `-54 m` straight into a sweeping `wallride_bowl`** so players ride their `600+ km/h` flare boost flat-out instead of bogging down in water!), followed by a Medium-tuned `barrier_hurdle` corridor, pitch-dark `obsidian_trench`, and `crater_crossing`!
- **Sector-by-Sector Layout:**
  1. **Opener — Curved Starlight Skybridge (`normal` → sweeping `45°` right `bridge_deck`, ~400 m, `30 m` wide, `-12 m` drop):** Elevated curving viaduct overlooking the neon conduit trench below, straightening for the rail run. *Checkpoint.*
  2. **Sector 1 — 800 m 500 km/h Ion Rail Into Orbital Ski-Jump (`ion_conduit`, ~800 m across 8 stations, `34 m` wide, sweeping S-curve straightening into lip → `kicker_ramp`, ~360 m / 3 stations, **`44 m` wide**, `-54 m` steep matched landing hill):** Hold the glowing rail cleanly to ~500 km/h with zero rail heat penalty, then hit the `4.2 m` (`19°`) ski-jump lip for a massive 2–3 s starlit flight!
  3. **Sector 2 — High-Speed Wallride Boost Carry (`wallride_bowl`, ~320 m, `38 m` wide, `60°` banked left curve at bottom of landing hill → short `120 m` settling exit):** Carry your `600+ km/h` orbital landing boost flat-out high along the `1.55×`-grip starlight bowl wall before angling toward the hurdles! *Checkpoint.*
  4. **Sector 3 — Medium-Tuned Hurdle Corridor (`barrier_hurdle`, ~540 m across 5 stations, `38 m` wide → `50°` banked right bend, `-16 m` drop):** Crisp, readable 3–4 hurdle introduction (leaving the full `800 m` 5-archetype gauntlet for Hard Map 35) with terrain-formed launch ramps and generous bypass sightlines! *Checkpoint after right bend.*
  5. **Sector 4 — Midnight Obsidian S-Bend (`35°` left sweeper → `obsidian_trench`, ~440 m, `28 m` wide, `wallHeight: 38`, glowing indigo edge veins & beacons):** Read the slick (`0.78×` grip) pitch-dark obsidian corridor strictly by neon veins and pylon markers. *Checkpoint.*
  6. **Sector 5 — Bent Meteoric Crater Finale (`40°` right sweeper → `crater_crossing`, ~200 m, `72 m` wide, `-12 m` drop into `finish_basin`):** Enter the crater plaza off a bend so dodging the central meteoric spire via either outer slate bypass lane requires active steering to the line!

#### Map 32 — Twin-Valley Crossroads
- **File / ID:** `src/maps/map32_twin_valley_crossroads.ts` | `id: 'map32_twin_valley_crossroads'`
- **Meta:** Medium • `desert_geode` • Point-to-Point • **2 Split-Route Forks (`~85°/km`, `70 m` elevation range)** • ~4,250 m • **Target Medals:** Gold `~49 s`, Silver `~56 s`, Bronze `~98 s`
- **Subtitle:** `Dual Split-Route Mod Strategy Canyon`
- **Vibe & Core Combo:** Playable introduction to Podmania's pod-modification forks (`fork_switchback_kickers` → off-axis `funnel_narrows` → `compression_dip` → `fork_glide_ladder`), built with **verified 4-mod fork-route time parity** and **`>= 260 m` post-merge checkpoint buffers**.
- **Sector-by-Sector Layout:**
  1. **Opener (`normal` → curving `rock_arch_sequence`, ~400 m, `30 m` wide, `-14 m` drop, `35°` left bend):** Sunlit crystal arches curving toward the color-coded Fork 1 pylons. *Checkpoint before fork mouth.*
  2. **Sector 1 — Fork 1: `fork_switchback_kickers`** (~1,150 m, `-18 m` drop, NO checkpoint inside):
     - **Main (Nitro, `~1,120 m`):** Tight switchback canyon dropping pods below `240 km/h` where Nitro's `2×` thrust accelerates out fastest (`~1.0–1.5 s` faster for Nitro).
     - **Branch (Stock, `~1,260 m`):** Sweeping valley of **`kicker_rollers`** (`1.6 m` lips every `210 m`) calibrated so Stock chains vector landing boosts to beat Main by `~1.5–2.5 s`!
     - *Checkpoint placed **2–3 stations (`>= 260 m`) past merge** on a `45°` right bend.*
  3. **Sector 2 — Bent-Entry Crystal Funnel & Compression Dip (`45°` right bend feeding off-axis into `funnel_narrows`, ~480 m, `170 → 22 m` wide, `entryOffsetFrac: -0.5, exitOffsetFrac: 0.5`, `-16 m` drop → `compression_dip`, ~160 m, `28 m` wide):** Entering `funnel_narrows` off-axis out of a right bend forces a diagonal slalom around the center boulders to thread the `22 m` gate before plunging into the `12 m` compression gully! *Checkpoint after gully.*
  4. **Sector 3 — Fork 2: `fork_glide_ladder`** (~960 m, `-24 m` drop, NO checkpoint inside):
     - **Main (Flying):** **`glide_valley`** (`-22 m` rough floor, `3.0×` drag) where Flying pods thrust across cleanly in mid-air.
     - **Branch (Stock / Nitro / Cooled):** Descending **`stepped_cascade`** ladder where Stock chains vector landing boosts.
     - *Checkpoint placed **`>= 260 m` past merge**.*
  5. **Sector 4 — Curving Geode Dunes Finish (`sand_dunes`, ~360 m, `34 m` wide, `40°` sweeping left curve, `-10 m` drop → `finish_basin`):** Banked rolling dunes into the geode finish basin.

---

### TIER 3: HARD (+4 Maps → 10 Total)
*3D volcanic heat loops, a daredevil `48 m` cliff-shelf switchback drop shortcut, 3×-length hurricane crosswind ridges, corner-regulated fatal overhangs, and soft-lock-free void leaps.*

#### Map 33 — Caldera Thermal Circuit
- **File / ID:** `src/maps/map33_caldera_thermal_loop.ts` | `id: 'map33_caldera_thermal_loop'`
- **Meta:** Hard • `volcanic` • **3-Lap Loop** (`isLoop: true, laps: 3`) • **1 Split-Route Fork** • **Clockwise** • **3D Elevated Hammerhead GP (`36 m` elevation range)** • ~3,250 m/lap • **Target Medals:** Gold `~165 s` (`~55 s/lap`), Silver `~188 s`, Bronze `~285 s`
- **Subtitle:** `Scorching Crust, Magma 180° Hairpin & Caldera Plunge`
- **Vibe & Core Combo:** Clockwise volcanic heat-economy circuit in a **3D elevated hammerhead GP layout (`36 m` vertical relief + per-lap `stepped_cascade` airtime)**: `thermal_stream` (~482 km/h) feeds into a **speed-setting 95° caldera rim corner** before `overhang_gate`, followed by a **full 5-station 180° `magma_wall_bend` hairpin** (`+55%/s`!) into `fork_furnace_meltwater` and a cascading caldera plunge!
- **Sector-by-Sector Layout:**
  1. **Start/Finish & Climbing Stadium Turn 1 (`finish_basin`, ~240 m, `32 m` wide, `y = 0` → `wallride_bowl`, ~360 m, `32 m` wide, 95° right climbing `y: 0 → +20 m`):** High-grip volcanic bowl climbing onto the upper caldera rim. *Checkpoint.*
  2. **Sector 1 — Curving Thermal Stream Into Speed-Setting Corner & Fatal Overhang (`thermal_stream`, ~520 m, `38 m` wide, gentle `20°` curve peaking at `y = +24 m` → *Checkpoint on exit of `thermal_stream` / corner entry* → **tight `95°` lightly-banked basalt corner (`26 m` wide, natural exit `~210–225 km/h`)** → `overhang_gate`, ~200 m, `30 m` wide):** Scream up to ~482 km/h on the crust (dipping into the creek to manage heat), pass the clean pre-corner checkpoint, then **brake hard for the 95° rim corner** whose natural apex exit puts you cleanly under `< 230 km/h` to thread `overhang_gate` underneath (hitting the low rock brow **wrecks the pod immediately**, and the checkpoint right ahead keeps retries snappy!). *Checkpoint after overhang.*
  3. **Sector 2 — Full 180° Magma Hairpin Into Furnace Fork (`magma_wall_bend`, ~500 m across **5 stations** wrapping a full **180°** right-hand semicircle descending `y: +20 → +6 m`, `28 m` wide → `fork_furnace_meltwater`, ~920 m, NO checkpoint inside):**
     - Wrapping a full 5-station `180°` arc around the `+55%/s` magma cliff cooks your right turbine right before the fork mouth:
     - **Main (Cooled):** Straight **`vent_floor`** (`+20%/s` heat) — Cooled flushes heat and rockets ahead!
     - **Branch (Others):** Curving **`water_ford`** cooling channel (`-26%/s`).
     - *Checkpoint placed **3 stations (`>= 280 m`) past the fork merge** (verified outside fork!).*
  4. **Sector 3 — Caldera Cascade Plunge & Hazard Dogleg (`stepped_cascade`, ~320 m, `32 m` wide, plunging `y: +6 → -12 m` for big per-lap landing-boost chains! → `hazard_pit` infield dogleg climbing `y: -12 → 0 m` → sharp 90° right `normal` → `finish_basin`):** Gives every lap thrilling vertical hangtime and flare boosts before weaving past molten lava back onto the main straight!

#### Map 34 — Black-Ice Glacier Descent
- **File / ID:** `src/maps/map34_black_ice_descent.ts` | `id: 'map34_black_ice_descent'`
- **Meta:** Hard • `glacier` • Point-to-Point • **1 Split-Route Fork + Skill-Gated `48 m` Cliff-Shelf Drop Shortcut (`135 m` elevation drop)** • ~4,350 m • **Target Medals:** Gold `~56 s` *(standard)* / `~49 s` *(shelf drop)*, Silver `~64 s`, Bronze `~110 s`
- **Subtitle:** `441 km/h Black Ice, Cliff-Shelf Drop & Glide Fork`
- **Vibe & Core Combo:** High-altitude glacial descent folding into a **two-tier alpine switchback** where the open right abyss lip of **`cliff_shelf` (`y = -58 m`) passes `~48 m` directly above the post-fork valley runout (`y = -106 m`, co-aligned within `~20°`, ZERO checkpoints in between!)**:
  - **Standard Route:** Hold the `cliff_shelf` ledge around the mountain spur and race through **`fork_glide_ladder`** (Flying glides the `-22 m` valley; Stock chains `stepped_cascade` landing boosts).
  - **Daredevil Hard Shortcut:** Right after sliding out of `split_grip_curve` onto `cliff_shelf`, deliberately yaw right off the sheer open cliff lip inside the `~110 m` crossover window, free-fall `48 m` onto the lower glacier valley, flare on touchdown (`0%` damage + vector boost!), and skip the switchback + fork (`~6–7 s` saved; jumping early/late hits `-100 m` abyss wreck!).
- **Sector-by-Sector Layout:**
  1. **Opener (`cave`, ~280 m, `28 m` wide, `-14 m` curved blue-ice tunnel):** Opens onto a high frozen tarn. *Checkpoint.*
  2. **Sector 1 — 441 km/h Black-Ice Ski-Jump & Settling Runout (`ice_sheet`, ~480 m, `48 m` wide, sweeping `60°` right bend → `kicker_ramp`, ~380 m / 3 stations, **`44 m` wide**, `-44 m` plunge to `y = -58 m` → `~240 m` level-to-gently-uphill `normal` settling runout, `38 m` wide):** Drift across `0.35×` black ice at ~441 km/h into a massive alpine jump; the `240 m` runout lets even `620 km/h` flared landings bleed naturally into the thrilling `~420–450 km/h` entry sweet spot for the split-grip corner! *Checkpoint near end of runout (`y = -58 m`, BEFORE `split_grip_curve` / `cliff_shelf`).*
  3. **Sector 2 — Split-Grip Left Corner & Overlook Cliff Shelf (`split_grip_curve`, ~320 m across 5 stations, `38 m` wide, `bankingDeg: 0`, sharp **`105–115°` left corner at `R ≈ 135–145 m`** → `cliff_shelf`, ~460 m, `24 m` wide, `wallHeight: 46`, `shelfOpenSide: 'right'`, `bankingDeg: 6` at `y = -58 m`, passing `48 m` above Sector 4's valley at `y = -106 m`, NO checkpoint after `cliff_shelf`!):** Arriving at `~410–440 km/h` off the ski-jump runout, trying to hug the icy inside left lane (`0.10×` grip) washes straight out and **slams into the outer right wall** — players **must ride the grippier outer right basalt half (`1.90×` grip)** to carve the left corner cleanly before flowing onto the open-right cliff overlook 48 m above the lower glacier road!
  4. **Sector 3 — Switchback Hairpin & Fork: `fork_glide_ladder`** (`150°` banked right mountain switchback dropping `y: -58 → -80 m` → `fork_glide_ladder`, ~1,020 m, dropping `y: -80 → -106 m`, NO checkpoint inside):
     - **Main (Flying):** **`glide_valley`** (`-22 m` rough floor).
     - **Branch (Stock):** **`stepped_cascade`** landing-boost ladder.
  5. **Sector 4 — Lower Catch Valley & Off-Camber Finale (`normal` valley runout at `y = -106 m`, `36 m` wide, `wallHeight: 18` passing under Sector 2's `cliff_shelf` → ***Checkpoint placed `>= 260 m` past both the fork merge AND the drop-shortcut landing zone*** → `off_camber` S-bend, ~340 m, `32 m` wide, dropping to `y = -124 m` → `finish_basin`):** Crowned slick shale-ice curves to the finish.

#### Map 35 — Tempest Gorge Gauntlet
- **File / ID:** `src/maps/map35_tempest_gorge.ts` | `id: 'map35_tempest_gorge'`
- **Meta:** Hard • `badlands` • Point-to-Point • **Curving Crosswind Canyon (`~85°/km` bends, `95 m` elevation drop)** • ~4,950 m • **Target Medals:** Gold `~47 s`, Silver `~55 s`, Bronze `~98 s`
- **Subtitle:** `3x Crosswind Ridge, Wreckage Slalom V2, Precision Narrows & Hurdles`
- **Vibe & Core Combo:** Relentless twisting badlands descent (`~85°/km`, `95 m` drop) paced with a **high-speed downhill flow breather** between its two halves: **3×-length right-blowing `crosswind_zone` (`~855 m`, `windDir: 1`)** → `gully_dropin` → **`debris_field_slalom`** (Wreckage V2 forcing 5 path changes!) → **fast downhill banked berm + `humpback_crest` release** → `pinch_chicane` → `100 m` settle → **`precision_gate`** (`6.2 m` slim canyon throat!) → `140 m` exhale → `85°` corner → **`800 m` `barrier_hurdle` gauntlet** → fast sweeping finish sprint!
- **Sector-by-Sector Layout:**
  1. **Opener & Sector 1 — 3×-Length Hurricane Crosswind Ridge (`120 m` straight walled entry collar → `crosswind_zone`, ~855 m across 9 stations, `32–34 m` wide, `wallHeight: 14`, `windDir: 1` blowing RIGHT, `-18 m` drop along a **gentle `30°` right-to-mild-S ridge curve** → `110 m` straight walled exit collar):** Fight surging `52–92 m/s²` right-blowing gusts and continuous rightward yaw torque as the gentle S-curve alternates between wind pulling you toward the inner drop and pushing you wide — walled entry/exit collars keep wind onset and release clean! *Checkpoint.*
  2. **Sector 2 — Gully Plunge Into Wreckage Debris Field V2 & Speed Breather (`gully_dropin`, ~230 m, `28 m` wide, NO checkpoint inside → `40°` left canyon bend → `debris_field_slalom`, ~500 m across 5 stations, `34 m` wide, `-14 m` drop → **fast downhill `12°` banked sweeper + `humpback_crest` breather**, ~340 m, `-18 m` drop):** Dive `10 m` into the `18 m` trench, weave through **5 mandatory path changes** across 6 staggered scorched turbine-wreckage barriers, then get rewarded with an exhilarating downhill flare-hop breather! *Checkpoint.*
  3. **Sector 3 — Pinch Chicane Into Off-Center Precision Narrows (`pinch_chicane`, ~380 m, `30 m` wide, NO checkpoint inside → `100 m` settling straight → **`precision_gate`**, ~420 m across 4 stations, `140 m` wide opening, `entryOffsetFrac: -0.45, exitOffsetFrac: 0.5`, NO checkpoint inside → **`140 m` clean normal canyon exhale** → **`85°` banked right braking corner**, `-12 m` drop):** Flick through alternating `16 m` canyon bulges, settle cleanly into the empty `140 m` mesa basin, thread the off-axis **`6.2 m` slim canyon throat**, and enjoy a fast `140 m` exhale before diving into the `85°` corner! *Checkpoint after corner.*
  4. **Sector 4 — Extended Blast-Wall Hurdle Gauntlet & Fast Finish Sprint (`barrier_hurdle`, ~800 m across 8 stations, `36 m` wide, `-14 m` drop cycling all 5 hurdle archetypes → fast sweeping `260 m` `35°` left sprint into `finish_basin`):** Tackle single bypasses, twin-wing `8.2 m` needle slits, tall `5.6 m` island walls, and terrain-formed launch ramps before blasting across a high-speed finish sweeper!

#### Map 36 — Eclipse Monolith Rift
- **File / ID:** `src/maps/map36_eclipse_monolith_rift.ts` | `id: 'map36_eclipse_monolith_rift'`
- **Meta:** Hard • `starlight` • Point-to-Point • **Winding Midnight Rift (`~82°/km` bends, `78 m` elevation range)** • ~5,200 m • **Target Medals:** Gold `~50 s`, Silver `~58 s`, Bronze `~102 s`
- **Subtitle:** `Slick Obsidian S-Bends, Precision Narrows & 1.1km Twin Void Spans`
- **Vibe & Core Combo:** Dramatic Hard Starlight showcase (`~82°/km`): **pitch-dark `0.78×`-grip `obsidian_trench` S-bends** opening onto a `110 m` normal-lit sighting straight into off-center `precision_gate`, followed by a **soft-lock-free `~800 m` `500 km/h` `ion_conduit` → `+5.5 m` `jump_lip` → `88 m` `void_gap` super-leap**, **`1,100 m` randomized `rock_bridge_pair` (4–5+ side changes)**, and `lunar_craters`!
- **Sector-by-Sector Layout:**
  1. **Opener — Curved Monolith Slalom (`half_rock_left` / `half_rock_right`, ~440 m, `32 m` wide, `-16 m` drop along a `55°` banked right bend):** Weaving around obsidian monoliths on a descending curve. *Checkpoint.*
  2. **Sector 1 — Midnight S-Bends Into Sighted Precision Narrows (`obsidian_trench`, ~540 m, `26 m` wide, `wallHeight: 40`, `-14 m` drop, `75°` left-then-right dark S-bends → **`110 m` normal-lit sighting straight + Checkpoint** → **`precision_gate`**, ~420 m, `140 m` wide opening, `entryOffsetFrac: 0.45, exitOffsetFrac: -0.45`, NO checkpoint inside → `120 m` exhale into `60°` banked left sweeper):** Carve slick (`0.78×` grip) pitch-black S-bends by neon indigo veins, emerge into normal starlight so the `140 m` basin and off-center `6.2 m` obsidian slim canyon throat read cleanly from afar, and carry speed into the left sweeper! *Checkpoint on exit of `60°` left sweeper (`>= 620 m` before `jump_lip`!).*
  3. **Sector 2 — 800 m 500 km/h Ion Rail Void Leap (`150 m` `-14 m` downhill chute straightening into `ion_conduit`, ~800 m across 8 stations, `34 m` wide, `0%/s` heat → `jump_lip` rising **`+5.5 m` over `75 m`** → `void_gap` (`voidGapLengthM: 88`) → `landing_slope` **`-20 m` below lip**, `40 m` wide):** `370+ km/h` clears the abyss reliably from any standstill checkpoint respawn; `490+ km/h` rail speed flies deep down the slope for a massive vector boost! *Checkpoint on `50°` right bend leading into `100 m` straight bridge sighting approach.*
  4. **Sector 3 — Extended Twin Void Spans (`100 m` straight sighting approach → `rock_bridge_pair`, ~1,100 m across 11 stations, `28 m` wide, gentle `2°`/station arc over 6 randomized split segments forcing 4–5+ side changes, NO checkpoint inside):** Read the amber/emerald beacons cleanly from 150 m away across carved stone decks and swap between intact spans over the starlit void. *Checkpoint.*
  5. **Sector 4 — Sweeping Lunar Crater Finale (`55°` banked left bend, `-14 m` drop → curving `lunar_craters`, ~520 m, `64 m` wide → `finish_basin`):** Surf curving `+1.45 m` ejecta rims across the scarred moonscape to the finish.

---

### TIER 4: EXPERT (+4 Maps → 10 Total)
*Precision-skewed `50 m` corkscrew drop shortcut, collinear-stabilized `13 m` glassy ice-bridge circuit, hairpin-calibrated `230–275 km/h` cave-mouth leap, and the 40th-map Starlight grand marathon.*

#### Map 37 — Helix Drop Sanctuary *(Expert Precision Corkscrew Drop Track)*
- **File / ID:** `src/maps/map37_helix_drop_sanctuary.ts` | `id: 'map37_helix_drop_sanctuary'`
- **Meta:** Expert • `skyway` • Point-to-Point • **`~90°/km` bends, `130 m` elevation drop, Skewed `20 m` Precision Drop Shortcut** • ~4,150 m • **Target Medals:** Gold `~36 s` *(via precision drop)* / `~40 s` *(full spiral)*, Silver `~44 s`, Bronze `~84 s`
- **Subtitle:** `Inward-Banked Corkscrew & Precision 50m Skew Drop`
- **CRITICAL EXPERT SET PIECE SPECIFICATION:**
  - Build a descending 360° `banked_corkscrew` whose exit viaduct passes `50 m` under its own entry viaduct, sharpened for Expert precision: because coast-and-flare grants **`0%` hull damage + a vector landing boost** on a `50 m` free-fall, make the shortcut's risk come from **spatial & angular precision over the void**:
    - Route the upper entry `bridge_deck` (`24 m` wide, `y = -18 m`) **`50 m` above** a **narrower `20 m`-wide open-edge exit `bridge_deck` (`y = -68 m`) at a `~28°` skew angle**, with **ZERO checkpoints** between `130 m` before the upper crossing and `130 m` past the lower crossing!
    - **Standard Safe Line:** Carve the full 360° inward-banked **`banked_corkscrew`** (`25 m` wide, `bankingDeg: -22 → -30 → -22`, pulling slow pods toward the inner abyss) and roll safely onto the `20 m` exit viaduct.
    - **Pro Speedrun Shortcut (~4–5 s faster, High Abyss Risk):** Leave the upper viaduct edge inside a crisp `~35 m` diamond window while pre-aligning `~28°` toward the lower viaduct's heading; dropping early, late, or with sloppy yaw misses the `20 m` beam into the `-100 m` kill zone!
- **Sector-by-Sector Layout:**
  1. **Opener — Curved Cloud Plunge (`normal` `40°` left curve → `cliff_drop`, `-38 m` plunge → `landing_slope` → curving `bridge_deck`, ~620 m, `26 m` wide):** Builds speed onto the skyway viaduct. *Checkpoint placed `130 m` BEFORE the upper crossing.*
  2. **Sector 1 — The Sanctuary Corkscrew (`24 m` `bridge_deck` upper crossing at `y = -18 m` → `banked_corkscrew` 7 stations, 360° right-hand inward-banked spiral dropping `-50 m` → **`20 m`-wide `bridge_deck` exit passing `50 m` underneath at a `~28°` skew angle (`y = -68 m`)**, widening to `30 m` after clearing the crossing, NO checkpoint inside!):** *Checkpoint placed `130 m` past the lower crossing.*
  3. **Sector 2 — 3×-Length Left-Blowing Skyway Crosswind Ridge (`110 m` straight walled entry collar → `crosswind_zone`, ~855 m across 9 stations, `30–32 m` wide, `wallHeight: 14`, `windDir: -1` blowing LEFT, `-20 m` drop along an opposing **sweeping `55°` right bend** → `110 m` straight walled exit collar):** Expert wind mastery: hurricane-force `52–92 m/s²` left-blowing gusts and continuous leftward yaw torque fight your right-hand turn across an exposed skyway ridge, framed by clean walled entry/exit collars! *Checkpoint.*
  4. **Sector 3 — Corner-Set Fatal Overhang Into High-Speed Crest Finale (`45°` right `bridge_deck` approach → *Checkpoint* → **tight `105°` unbanked skyway braking corner (`25 m` wide, natural exit `~210–225 km/h`)** → `overhang_gate`, ~200 m, `30 m` wide → **downhill `humpback_crest` (`~170 m`, `-18 m` drop) into curved `finish_basin`**):** Nail the `105°` braking apex to dip cleanly under `< 230 km/h` beneath the fatal low overhang arch, then floor it over a dramatic downhill skyway crest for a `500+ km/h` flare-boost finish!

#### Map 38 — Frostbite Razor Loop
- **File / ID:** `src/maps/map38_frostbite_razor_loop.ts` | `id: 'map38_frostbite_razor_loop'`
- **Meta:** Expert • `glacier` • **3-Lap Loop** (`isLoop: true, laps: 3`) • **Clockwise** • **3D Folded Hourglass Circuit (`34 m` elevation range, Collinear-Stabilized `13 m` Ice Bridge)** • ~3,050 m/lap • **Target Medals:** Gold `~132 s` (`~44 s/lap`), Silver `~150 s`, Bronze `~230 s`
- **Subtitle:** `13m Glassy Ice-Bridge, Split-Grip Left Corner & Rim-Road Loop`
- **Vibe & Core Combo:** Nerve-shredding subzero **clockwise 3D folded hourglass GP** (`34 m` elevation range + per-lap `humpback_crest` airtime): drift `0.35×` `ice_sheet` (`~441 km/h`) into `chicane_apron`, stabilize along a **`190 m` collinear straight collar** onto the dead-straight `13 m`, `0.38×`-grip **`ice_bridge`** + **`190 m` collinear straight exit runway** (`0.0°` spline bend on the ice deck!), blast flat-out into a **sharp `105–115°` left-hand `split_grip_curve`** where riding the grippier outer right basalt lane (`1.90×` grip) is **required** to make the left corner without washing off the `0.10×` inside ice into the outer right wall, then climb an inward-cutting left-hand `rim_road` over a glacier crest into a `180°` hairpin, `stalactite_corridor`, and `crumbling_bridge`!
- **Sector-by-Sector Layout:**
  1. **Start/Finish Straight (`finish_basin`, ~240 m, `30 m` wide, `y = 0`):** Launches into the subzero arena.
  2. **Sector 1 — Downhill Black-Ice Drift Into Steep-Walled Chicane & Collinear Launch Collar (`ice_sheet`, ~420 m, `46 m` wide, sweeping 105° right bend dropping `y: 0 → -16 m` → straight `chicane_apron`, ~380 m, `34 m` wide, `wallHeight: 20` → **2 collinear straight `normal` stations, `190 m`, `28 m` wide**):** Drift sideways at ~441 km/h across `0.35×` black ice, snap cleanly between the steep `20 m` S-chicane walls, and square your nose along the straight high-grip collar! *Checkpoint before bridge.*
  3. **Sector 2 — The Razor Span + Collinear Exit Runway (`ice_bridge`, ~420 m, `13 m` wide, `wallHeight: 14`, dead-straight at `y = -16 m` → **2 collinear straight `normal` stations, `190 m`, `28–30 m` wide, `0.0°` bend!**):** Zero Catmull-Rom pre-bend on the `13 m` ice deck—pure micro-steering nerve at ~441 km/h onto a solid `190 m` straight high-grip catch runway! *Checkpoint at end of straight runway.*
  4. **Sector 3 — Split-Grip Left Corner, Safe Chute, Climbing Crater Rim, Glacier Crest & 180° Hairpin (`split_grip_curve`, ~310 m across 5 stations, `36–38 m` wide, `bankingDeg: 0`, sharp **`105–115°` left corner at `R ≈ 135–145 m`** at `y = -16 m` → **`120 m` walled `normal` transition chute** → `rim_road`, ~400 m, `24 m` wide, `wallHeight: 44`, 90° **left-hand** concave arc climbing `y: -16 → +12 m` → **`humpback_crest`, ~160 m, peaking at `y = +18 m`** → descending **180° right-hand `normal` U-turn hairpin**, `24 m` wide, `-14°` banking, `y = +8 m`):** Arriving at `~400–435 km/h` off the `ice_bridge` straight runway, hugging the icy inside left lane (`0.10×` grip) slides straight into the outer right ice wall — players **must move onto the grippier outer right basalt side (`1.90×` grip)** to make the sharp left corner cleanly, enjoy the icy corner-exit burst safely down the `120 m` walled chute, then climb the inside-abyss crater rim, catch flare-boost air over the glacier crest, and pivot 180°! *Checkpoint after hairpin.*
  5. **Sector 4 — Low Ice Cavern & Crumbling Viaduct Return (`stalactite_corridor`, ~300 m, `24 m` wide, `y: +8 → +2 m` → `crumbling_bridge`, ~340 m, `28 m` wide → banked right `normal` bend → `finish_basin`):** Flat discipline under hanging icicles onto a crumbling ice causeway back to the line.

#### Map 39 — Abyssal Needle *(Expert Cave-Mouth Jump & Dual-Fork Track)*
- **File / ID:** `src/maps/map39_abyssal_needle.ts` | `id: 'map39_abyssal_needle'`
- **Meta:** Expert • `badlands` • Point-to-Point • **2 Split-Route Forks + Hairpin-Set `230–275 km/h` Cave-Mouth Leap (`~95°/km`, `95 m` elevation range)** • ~4,900 m • **Target Medals:** Gold `~53 s`, Silver `~61 s`, Bronze `~108 s`
- **Subtitle:** `Hairpin-Calibrated Cave Leap & Dual Expert Forks`
- **CRITICAL EXPERT SET PIECE SPECIFICATION:**
  - Headlined by **`cave_mouth_jump`** (4 level stations, `~380 m` span, `28 m` wide, `230–275 km/h` takeoff window, sweet spot `245–265 km/h` into the `9.5 m` cliff portal): place `pinch_chicane` → `gully_dropin` **earlier** in Sector 2, then wrap around a **tight `170°` canyon hairpin (`23 m` wide, `-6°` light banking, natural exit speed `~215–235 km/h`)** opening onto a **`160 m` dead-straight, level sightline** (`checkpoint: true` placed at hairpin exit, verified **`135–160 m` in built arc-length** before `cave_mouth_jump`). Hitting the Needle's `230–275 km/h` window becomes a rewarding hairpin-apex mastery skill (and respawning from standstill at `150 m` hits `~245–255 km/h` naturally!).
  - Keep main-track station spacing uniform (`~110–125 m`) and place post-fork checkpoints **2–3 stations (`>= 220 m`) after each fork merge** (verifying built `cp.distance` sits `>= 90 m` past the merge so outer branches always register!).
- **Sector-by-Sector Layout:**
  1. **Opener — Accelerating Sweeper Into Wreckage Slalom V2 (`normal` `250 m` accelerating `35°` downhill right sweeper, `-16 m` → `debris_field_slalom`, ~500 m across 5 stations, `34 m` wide):** Builds full cruising speed out of the launch grid, then demands 5 mandatory path changes across staggered turbine husks before Fork 1. *Checkpoint before Fork 1.*
  2. **Sector 1 — Fork 1: `fork_cavern_shelf`** (~1,100 m, `-18 m` drop, NO checkpoint inside — adapt the balanced route geometry from `DEV_SPLIT_ROUTES` in `src/maps/dev/devTestMaps.ts`):
     - **Main (Cooled):** Enclosed geothermal `cave` + `stalactite_corridor` + `vent_floor` (`24–26 m` wide).
     - **Branch (Stock):** Sunlit outer `cliff_shelf` (open right abyss) + `kicker_rollers` (`+2.7 s` Stock advantage via landing boosts).
     - ***Checkpoint placed 2–3 stations (`>= 220 m`) AFTER merge** on a sweeping bend.*
  3. **Sector 2 — Squeeze, Trench, Speed-Setting 170° Hairpin & The Needle (`pinch_chicane`, ~380 m, `30 m` wide → `gully_dropin`, ~220 m, `28 m` wide → **tight `170°` right-hand canyon hairpin (`23 m` wide, natural exit `~215–235 km/h`)** → `160 m` straight level sightline with ***Checkpoint `145 m` before span*** → **`cave_mouth_jump`**, ~380 m / 4 level stations, `28 m` wide):** Nail the hairpin exit, hit **`245–265 km/h`** at the lip, sail across the `90 m` chasm straight through the `9.5 m` beacon-lit cliff portal, and blast out the cavern! *Checkpoint after cavern exit.*
  4. **Sector 3 — Fork 2: `fork_twin_gaps`** (~980 m, `-16 m` drop, NO checkpoint inside):
     - **Main (Nitro / Flying):** Tight chicane into `gap_ramp` + `100 m` `void_gap` (requires Nitro punch or Flying lift).
     - **Branch (Stock / Cooled):** Long full-speed sweeping runway into a `+5.5 m` `gap_ramp` + `140 m` `void_gap` clearable by any full-speed pod.
     - ***Checkpoint placed 3 stations (`~300 m`) AFTER merge**.*
  5. **Sector 4 — Curving Chasm Plunge Finale (`50°` banked left sweeper → `+5 m` `jump_lip` → `chasm_floor` → `-34 m` `landing_slope` → `finish_basin`):** Huge closing canyon leap to the finish!

#### Map 40 — Supernova Crucible *(40th-Map Grand Marathon Finale)*
- **File / ID:** `src/maps/map40_supernova_crucible.ts` | `id: 'map40_supernova_crucible'`
- **Meta:** Expert • `starlight` • **3+ Min Grand Continental Marathon (`~85°/km`, `165 m` elevation drop, Descending Helix Drop Shortcut)** • ~12,700 m • **Target Medals:** Gold `~142 s` *(standard)* / `~132 s` *(helix drop)*, Silver `~164 s`, Bronze `~270 s`
- **Subtitle:** `40th-Map Starlight Continental Marathon`
- **Vibe & Core Combos:** The ceremonial **40th map** uniting the expansion's greatest hits across **4 escalating `~85°/km` sectors** (leaving `banked_corkscrew`, `split_grip_curve`, and `cave_mouth_jump` uniquely iconic to Maps 34/37/38/39), featuring a **descending `-52 m` `spiral_helix` overpass drop shortcut**, a **high-speed post-magma `asymmetric_fork` cooling payoff**, and a **soft-lock-free `500 km/h` final void leap**:
- **Sector-by-Sector Layout:**
  - **Sector 1 — Midnight Ignition (~3,400 m, `y: 0 → -68 m`):**
    1. **Curved Launch Into 800 m 500 km/h Orbital Ski-Jump (`35°` banked sweeper → `ion_conduit`, ~800 m across 8 stations, `34 m` wide, `0%/s` heat, gentle curve straightening into `kicker_ramp`, ~400 m, `46 m` wide, `-62 m` plunge):** Monumental opening orbital flight!
    2. **Wallride Momentum Carry (`wallride_bowl`, ~320 m, `38 m` wide, `45°` right bend):** Ride your `650 km/h` orbital landing boost high along the starlight stadium bowl instead of slowing down in water! *Checkpoint.*
    3. **Midnight Emergence Into Sighted Precision Narrows (`obsidian_trench`, ~560 m, `26 m` wide, `wallHeight: 42`, `80°` pitch-dark `0.78×`-grip S-bends → **`110 m` normal-lit sighting straight** → **`precision_gate`**, ~420 m, `140 m` wide opening, `entryOffsetFrac: -0.45, exitOffsetFrac: 0.45`, NO checkpoint inside → `120 m` exhale into `55°` banked left bend):** *Checkpoint.*
  - **Sector 2 — Abyssal Spans & Crater Rim (~3,300 m, `y: -68 → -82 m`):**
    4. **Extended Twin Void Spans (`100 m` straight sighting approach → `rock_bridge_pair`, ~1,150 m across 11–12 stations, `28 m` wide, 6 randomized segments forcing 4–5+ side changes, NO checkpoint inside):** *Checkpoint.*
    5. **Inside-Abyss Crater Rim (`rim_road`, ~520 m, `24 m` wide, `wallHeight: 44`, 145° left-hand arc):** *Checkpoint.*
    6. **Bent-Entry Crater Crossing (`40°` right kink → `crater_crossing`, ~220 m, `72 m` wide, `-14 m` drop):** Carve around the central meteoric spire via the outer slate lanes! *Checkpoint right before Sector 3's funnel.*
  - **Sector 3 — Slalom & Thermal Gauntlet (~3,200 m, `y: -82 → -60 m`):**
    7. **Off-Axis Boulder Funnel Slalom (`funnel_narrows`, ~480 m, `170 → 22 m` wide, `entryOffsetFrac: 0.45, exitOffsetFrac: -0.5`, entered off a `30°` bend):** High-stakes boulder weave into the `22 m` monolith gate (checkpoint right before!). *Checkpoint after gate.*
    8. **Curving Thermal-to-Magma Heat Crucible & Fast Blue-Groove Cooling (`thermal_stream`, ~540 m, `38 m` wide, gentle curve climbing `y: -80 → -66 m` → `magma_wall_bend`, ~440 m, `28 m` wide, 110° right bend → **`asymmetric_fork`**, ~340 m, `44 m` wide):** Survive the scorching thermal crust and `+55%/s` magma cliff, then thread the tight fast blue left groove of `asymmetric_fork` to simultaneously carry `420+ km/h` AND dump heat at `-26%/s`! *Checkpoint.*
    9. **Wreckage Slalom V2 Climb (`debris_field_slalom`, ~500 m across 5 stations, `34 m` wide, climbing to `y = -60 m`):** Five mandatory path changes through scorched lunar wreckage climbing onto the helix approach! *Checkpoint.*
  - **Sector 4 — Descending Helix Drop & Final Void (~3,100 m, `y: -60 → -150 m`):**
    10. **Rollercoaster Lead-In (`humpback_crest`, ~170 m, `32 m` wide → `compression_dip`, ~160 m, `32 m` wide at `y = -60 m`):** *Checkpoint placed `130 m` BEFORE upper helix crossing.*
    11. **Descending Starlight Helix + Legal 52 m Drop Shortcut (`26 m` `bridge_deck` upper crossing at `y = -60 m` → `spiral_helix`, ~780 m, `26 m` wide, **descending `-52 m`** around a 360° spire to `y = -112 m` → `bridge_deck` / `normal` lower exit passing `52 m` directly beneath the entry crossing at a `~25°` angle, NO checkpoint inside!):** Bold marathoners can drop `52 m` off the upper skybridge onto the lower straight to shave `~8–9 s`! *Checkpoint placed `130 m` AFTER the lower crossing (`>= 640 m` before final `jump_lip`!).*
    12. **Final 500 km/h Void Leap (`160 m` `-16 m` downhill chute → `ion_conduit`, ~800 m across 8 stations, `34 m` wide, `0%/s` heat → `+5.5 m` `jump_lip` (`75 m`) → `void_gap` (`voidGapLengthM: 92`) → `-22 m` `landing_slope`, `42 m` wide → curving `finish_basin` at `y = -150 m`):** `375+ km/h` clears reliably from any checkpoint respawn; `490+ km/h` full-rail charge launches a heroic `180 m` flight across the 40th-map finish line!

---

## 6. Complete 34 / 34 New-Element Coverage Matrix (MANDATORY: Every New Element Used >= 1×)

> **Explicit Coverage Guarantee:** Every single one of the **34 active new elements** in `src/types.ts` / `docs/terrain-elements-catalog.md` (13 terrain/track elements, 5 wide-track elements, 5 split-route forks including their sub-features `fork_mouth`, `kicker_rollers`, `vent_floor`, `glide_valley`, and `gap_ramp`, 8 technique elements, and 3 Starlight signature elements) **MUST appear at least once across Maps 26–40**. In addition, upgraded dual-direction `crosswind_zone` (`windDir: 1` right & `windDir: -1` left, 3× length `~855 m`) and off-center wide `entryOffsetFrac`/`exitOffsetFrac` are covered below.

| # | Element | Category | Appears On Maps | Count |
| :-: | :--- | :--- | :--- | :-: |
| 1 | `cliff_shelf` | Terrain/Track | Map 34 *(48 m drop-shortcut overlook)*, Map 39 *(Fork 1)* | 2 |
| 2 | `ice_sheet` | Terrain/Track | Map 34, Map 38 | 2 |
| 3 | `kicker_ramp` | Terrain/Track | Map 28 (×2), Map 31, Map 34, Map 40 | 4 *(5 spans)* |
| 4 | `compression_dip` | Terrain/Track | Map 28, Map 32, Map 40 | 3 |
| 5 | `humpback_crest` | Terrain/Track | Map 26, Map 27, Map 30, Map 37, Map 38, Map 40 | 6 |
| 6 | `crater_crossing` | Terrain/Track | Map 31, Map 40 | 2 |
| 7 | `pinch_chicane` | Terrain/Track | Map 35, Map 39 | 2 |
| 8 | `barrier_hurdle` | Terrain/Track | Map 31 *(~540 m, Medium)*, Map 35 *(~800 m, Hard)* | 2 |
| 9 | `debris_field_slalom` | Terrain/Track | Map 35, Map 39, Map 40 | 3 |
| 10 | `overhang_gate` | Terrain/Track | Map 33 *(fatal)*, Map 37 *(fatal)* | 2 |
| 11 | `precision_gate` | Terrain/Track | Map 35 *(Hard)*, Map 36 *(Hard)*, Map 40 *(Expert)* | 3 |
| 12 | `cave_mouth_jump` | Terrain/Track | Map 39 *(Expert signature)* | 1 |
| 13 | `banked_corkscrew` | Terrain/Track | Map 37 *(Expert 50 m skew drop shortcut)* | 1 |
| 14 | `delta_fan` | Wide-Track | Map 27 *(off-center entry/exit)* | 1 |
| 15 | `bowl_arena` | Wide-Track | Map 29 *(tight 11.5 m rims, off-center)* | 1 |
| 16 | `dune_sea` | Wide-Track | Map 27 *(off-center entry/exit)* | 1 |
| 17 | `island_split` | Wide-Track | Map 29 *(mesa spires, off-center)* | 1 |
| 18 | `funnel_narrows` | Wide-Track | Map 32, Map 40 *(off-center entry/exit)* | 2 |
| 19 | `fork_switchback_kickers` *(+ `fork_mouth`, `kicker_rollers`)* | Split-Route Fork | Map 32 *(plus standalone `kicker_rollers` on Map 28)* | 1 |
| 20 | `fork_furnace_meltwater` *(+ `vent_floor`)* | Split-Route Fork | Map 33 | 1 |
| 21 | `fork_glide_ladder` *(+ `glide_valley`)* | Split-Route Fork | Map 32, Map 34 | 2 |
| 22 | `fork_twin_gaps` *(+ `gap_ramp`)* | Split-Route Fork | Map 39 | 1 |
| 23 | `fork_cavern_shelf` *(+ `vent_floor`, `cliff_shelf`, `kicker_rollers`)* | Split-Route Fork | Map 39 | 1 |
| 24 | `magma_wall_bend` | Technique | Map 33, Map 40 | 2 |
| 25 | `gully_dropin` | Technique | Map 35, Map 39 | 2 |
| 26 | `split_grip_curve` | Technique | Map 34 *(glacier, sharp left corner)*, Map 38 *(glacier, sharp left corner)* — **glacier-only** | 2 |
| 27 | `chicane_apron` | Technique | Map 30 *(20 m walls)*, Map 38 *(20 m walls)* | 2 |
| 28 | `thermal_stream` | Technique | Map 33, Map 40 | 2 |
| 29 | `rim_road` | Technique | Map 38, Map 40 | 2 |
| 30 | `ice_bridge` | Technique | Map 38 | 1 |
| 31 | `rock_bridge_pair` | Technique | Map 36 *(~1.1 km)*, Map 40 *(~1.15 km)* | 2 |
| 32 | `ion_conduit` | Starlight | Map 26, Map 31, Map 36, Map 40 *(each ~800 m, 0%/s heat)* | 4 |
| 33 | `obsidian_trench` | Starlight | Map 31, Map 36, Map 40 | 3 |
| 34 | `lunar_craters` | Starlight | Map 26, Map 36 | 2 |

*(Upgraded classic mechanics also explicitly covered: `crosswind_zone` 3× length `~855 m` with `windDir: 1` right on Map 35 and `windDir: -1` left on Map 37; `asymmetric_fork` cooling blue groove on Maps 30 & 40.)*

---

## 7. Execution Plan (3 Packs of 5 Maps)

Implement from scratch, build (`npm run build`), headlessly verify, commit, and push **one pack at a time**:

| Pack | Maps Included | Key Headless & Gameplay Verification Checks |
| :--- | :--- | :--- |
| **Pack 1 — Flowing Circuits & Airtime** | `Map 26` (Astral Basin Loop), `Map 27` (Mirage Delta), `Map 28` (Alpine Ski Jump), `Map 30` (Redrock Apex GP), `Map 31` (Obsidian Conduit) | `>= 65°/km` curvature & `65–145 m` elevation on P2P maps; loop closure + `28 m` elevation + `800 m` `ion_conduit` + `humpback_crest` on 26; gentle `±0.30–0.35` off-center `entryOffsetFrac`/`exitOffsetFrac` on Map 27's `delta_fan` & `dune_sea`; `42 m` Suzuka Figure-8 overpass + climbing `wallride_bowl` + inside-hairpin checkpoint + steep-walled `chicane_apron` on 30; **Map 28:** non-flaring runs survive both `kicker_ramp` hills without wrecking + `kicker_rollers`; **Map 31:** `800 m` `ion_conduit` → `kicker_ramp` → `wallride_bowl` boost carry + Medium `540 m` `barrier_hurdle` + `obsidian_trench`; calibrate Gold medals from headless runs. |
| **Pack 2 — Arenas, Balanced Forks & Hazards** | `Map 29` (Sunburst Mesa), `Map 32` (Twin-Valley Crossroads), `Map 33` (Caldera Thermal Loop), `Map 34` (Black-Ice Descent), `Map 35` (Tempest Gorge) | Built `cp.distance` verified `>= 80 m` outside all forks on 32, 33, 34; 4-mod parity verified on all forks (`fork_switchback_kickers`, `fork_glide_ladder`, `fork_furnace_meltwater`); **Map 29:** welcoming `±0.35` off-center bent approaches into spire-topped `island_split` & tight-rim `bowl_arena`; **Map 33:** `36 m` elevation + `stepped_cascade`, pre-corner checkpoint before `< 230 km/h` fatal `overhang_gate`, full 5-station `180°` `magma_wall_bend`; **Map 34:** `240 m` settling runout into sharp `105–115°` left `split_grip_curve` verified so icy inside washes into outer right wall while grippy outer basalt clears cleanly + `cliff_shelf` (`y = -58`) passes `48 m` above lower valley (`y = -106`) with working drop shortcut; **Map 35:** `855 m` `crosswind_zone` (`windDir: 1`, `32–34 m` mild S-ridge w/ walled collars), `debris_field_slalom` + downhill `humpback_crest` breather, settled `precision_gate` (`6.2 m` throat) w/ `140 m` exhale, and `800 m` `barrier_hurdle`. |
| **Pack 3 — Expert Showcase & 40th Finale** | `Map 36` (Eclipse Monolith), `Map 37` (Helix Drop Sanctuary), `Map 38` (Frostbite Razor Loop), `Map 39` (Abyssal Needle), `Map 40` (Supernova Crucible) | **Maps 36 & 40:** `110 m` normal-lit sighting straight between `obsidian_trench` & `precision_gate`, `800 m` `ion_conduit` → `+5.5 m` `jump_lip` → `88–92 m` `void_gap` clears cleanly from a `0 km/h` checkpoint respawn (`>= 600 m` back) + `100 m` sighting straight into `1.1 km` `rock_bridge_pair` (4–5+ side changes); **Map 37:** `28°`-skewed `50 m` drop onto `20 m` lower `bridge_deck` + `855 m` left-blowing `crosswind_zone` (`windDir: -1` w/ walled collars) + corner-set fatal `overhang_gate` → downhill `humpback_crest` high-speed finale; **Map 38:** `190 m` collinear straight collars on both ends of `13 m` `ice_bridge` (`0.0°` bend on bridge!), sharp `105–115°` left `split_grip_curve` after runway (verified icy inside slams wall, outer basalt clears) + `120 m` walled transition chute before `rim_road`, `34 m` elevation + `humpback_crest`; **Map 39:** `250 m` opener into `debris_field_slalom` + Fork-1 & Fork-2 CPs verified past merges + `170°` hairpin `160 m` before `cave_mouth_jump` (`230–275 km/h`); **Map 40:** opening `wallride_bowl` boost carry, post-magma `asymmetric_fork` cooling payoff, and descending `-52 m` `spiral_helix` (`y: -60 → -112`) shortcut; **FINAL COVERAGE CHECK:** verify programmatically that **34 / 34 active new elements** (all `TrackFeature`s not in Maps 1–25 + all 5 `ForkElementId`s) appear at least once across Maps 26–40 (with `split_grip_curve` strictly on glacier Maps 34 & 38), and update `docs/terrain-elements-catalog.md`. |
