# Podmania — Detailed 15-Map Expansion Blueprint (Maps 26–40)

> **Self-Contained Handoff Spec:** This document is designed to be copied directly into a new agent chat session to implement Maps 26–40 **from scratch** in **3 packs of 5 maps** on branch `feature/new-terrain-elements` (commit `6c75180+`) in `c:\Users\Admin\Projekty\podmania`.

---

## 1. Repository, Geometry & Engineering Guardrails

1. **Zero Base-Map Regressions:** **NEVER** modify any of the original 25 playable maps (`src/maps/map1_*.ts` – `src/maps/map25_*.ts`). Create all 15 new maps as new files `src/maps/map26_*.ts` – `src/maps/map40_*.ts` and register them in `src/maps/mapRegistry.ts` grouped alongside existing maps by difficulty tier.
2. **Forbidden Terrains — DO NOT USE in New Maps (Maps 26–40):** Explicitly **avoid** the following three classic terrains anywhere in Maps 26–40 (never use them as main features, connectors, corner setups, or fork interiors):
   - **Deep Silt Trench** (`silt_trench`)
   - **Funnel Bottleneck** (`funnel_squeeze`) *(note: distinct from the new wide-track `funnel_narrows` element)*
   - **Double-Apex Sweeper** (`double_apex`)
3. **Workspace Rules (`AGENTS.md`):**
   - Run `npm run build` (`tsc --noEmit && vite build`) and verify zero errors before committing.
   - Commit every completed pack with **Conventional Commits** (e.g., `feat(maps): add expansion pack 1 (maps 26-28, 30-31)`) and push (`git add -A; git commit -m "..."; git push`).
   - Windows PowerShell 5.1 shell: use `;` and `$LASTEXITCODE` (never `&&` or `||`).
4. **Headless Verification Required Per Pack:** After building each 5-map pack, run a headless verification script against the real `TrackBuilder`, `PodPhysics`, and `CheckpointSystem` confirming:
   - All **25 base maps + all new maps + all 7 dev maps** build with **0 NaN vertices**.
   - **Zero forbidden terrains** (`silt_trench`, `funnel_squeeze`, `double_apex`) appear on any new map.
   - Every new map's curvature (`°/km`), elevation relief, loop closure (if `isLoop: true`), **built checkpoint distances (`track.checkpoints[i].distance`)** relative to forks/spans/shortcuts, **standstill (`0 km/h`) checkpoint-respawn clearance** across all `void_gap` leaps, **no-flare survivability** on Easy maps, **4-mod route balance** on all forks, and **autopilot finish times vs. Gold medals** (`~0.90–1.20×` Gold) behave cleanly with real physics.
5. **Track Flow, Curvature & 3D Elevation Targets (CRITICAL — No Flat Drag Strips!):**
   - Match the spatial DNA of the original 25 maps (median **`83°/km` heading change**, **`440 m` max straight**, **`81 m` elevation range**):
     - **Point-to-Point Maps:** Target **`65–110°/km`** of cumulative heading change and **`55–165 m`** of vertical elevation relief. Never lay out a track along a single axis (`x ≈ 0`). Keep pure straights **`<= 450–500 m`**, reserving straight corridors strictly for mandatory jump/bridge sightlines (`cave_mouth_jump`, `ice_bridge`, `void_gap` takeoff lips).
     - **Place Linear Elements Inside Bends:** Put `wind_shear`, `rhythm_doubles`, `lunar_craters`, `thermal_stream`, `catwalk_overpass`, and `dune_sea` on sweeping curves (`6–12°` per station), and place `ring_gates` / `barrier_hurdle` emerging out of S-bends or directional kinks so dual-turbine differential steering and line commitment matter continuously.
     - **Off-Axis Wide Elements:** Never place `delta_fan`, `dune_sea`, `island_split`, `bowl_arena`, or `funnel_narrows` on dead-straight centerlines. Enter them out of a sweeping bend and offset the exit corridor laterally so boulder fields and braided lanes cannot be straight-lined.
     - **3-Lap Circuits (Maps 26, 30, 33, 38):** Split **2 Counter-Clockwise (Maps 26 & 30)** and **2 Clockwise (Maps 33 & 38)** using GP circuit silhouettes (crescent kidney, Suzuka figure-8, angular hammerhead, folded hourglass) with `>= 120 m` lateral separation between parallel stretches. Every loop **MUST** include **`28–42 m` of 3D elevation change** AND **at least 1–2 airborne coast-and-flare opportunities per lap** (`humpback_crest`, `tabletop_jump`, `stepped_cascade`, or elevated overpass crest) so Podmania's core landing-boost skill shapes lap records alongside cornering.
6. **Catmull-Rom Spline & Checkpoint Arc-Length Guardrails (CRITICAL):**
   - **`getPointAt(u)` Arc-Length Drift:** `TrackBuilder.buildCheckpointList` places checkpoints at **`u = idx / (stations.length - 1)`** (or `idx / stations.length` on loops) using **uniform arc-length** `curve.getPointAt(u)`, **NOT** the exact world position of `stations[idx]`! Whenever one sector uses denser station spacing (`60–80 m`) than another (`130–150 m`), a checkpoint flagged on `stations[idx]` can shift **`50–180 m` earlier or later** along the track—sliding backward inside a preceding `fork` or forward onto a jump ramp!
     - Keep station-to-station chord spacing reasonably uniform (**`~100–130 m`**) outside special multi-station elements.
     - **Post-Fork Checkpoints:** **NEVER** allow a built checkpoint to land inside any `forks` route (`CheckpointSystem.update` only triggers within `canyonWidth * 0.78 ≈ 22 m` of the main-track gate center, making wide branches unfinishable!). Always place the post-fork `checkpoint: true` **2–3 stations (`>= 250–300 m`) after the `merge` station**, and verify in headless build checks that `cp.distance` is at least `80 m` past the fork merge slice.
     - **Never place a checkpoint inside:** `pinch_chicane`, `gully_dropin`, `bowl_arena`, `rock_bridge_pair`, `cave_mouth_jump`, any `forks` span, or between the upper entry and lower exit of an intentional vertical drop shortcut.
   - **Catmull-Rom Pre-Bend on Narrow Open Spans (`ice_bridge`):** Because Catmull-Rom tangents at station `i` point from `i - 1` toward `i + 1`, curving at station `i + 1` bends the spline *before* station `i` while still on the open-edge span. Always bracket **`ice_bridge`** (`13 m` wide, `0.38×` grip) with **2 collinear straight `normal` stations (`180–200 m` total)** on both entry and exit so curvature across the entire ice deck is strictly `0.0°`.
7. **Element Span, Jump Clearance & Speed-Window Guardrails:**
   - **Soft-Lock-Free `void_gap` Design (Maps 36, 39, 40):** `ion_conduit` reaches `~500 km/h` on a clean rail hold (`~400–430 km/h` if weaving slightly off-rail), and checkpoint respawns start from **`0 km/h`**. Never pair a wide `void_gap` with a flat `+2 m` lip! Always:
     1. Build **`jump_lip` with a `+5.0 to +6.0 m` rise over `70–80 m`** and drop the `landing_slope` **`-18 to -22 m`** below the lip;
     2. Cap main-track `voidGapLengthM` to **`85–92 m`** so a pod at **`~365–380 km/h`** (achievable off-rail or from a standstill respawn!) clears onto the upper landing deck with **zero soft-lock**, while holding `480–500 km/h` on `ion_conduit` flies deep down the `40–42 m`-wide `landing_slope` for a massive `2+ s` flare boost;
     3. Place the preceding checkpoint **`>= 600 m` (including a gentle downhill chute)** before the `jump_lip` so a respawned Stock pod always rebuilds clearing speed.
   - **Set Speed Windows With Corners, Not Straight-Line Braking (`cave_mouth_jump` & `overhang_gate`):**
     - **`cave_mouth_jump`** (`320–400 m` across 4 level stations, `28 m` width) has a clean takeoff window of **`225–260 km/h`** (`<= 215` hits cliff wall below; `>= 265` hits cliff brow above). Never precede it with an airborne speed-launcher like `gully_dropin`! Place a **tight `150–180°` hairpin (`22–24 m` wide, natural apex exit `~210–230 km/h`)** `~160 m` before the span (with the checkpoint at hairpin exit, verified `135–160 m` in built arc-length before `featSpanStart`).
     - **`overhang_gate`** (`180–220 m` across 2–3 stations, `30 m` width) clips pods for `23–35%` hull even at `~250 km/h` on a flat straight. Always place a **medium-tight braking bend (`~200–225 km/h` natural exit)** immediately ahead of `overhang_gate` so hitting the safe under-arch speed is an intuitive cornering skill rather than staring at the speedometer.
   - **Easy-Tier `kicker_ramp` Survivability (No Mandatory Flare on Easy):** On Easy maps (Map 28), non-flaring beginners take `55%` hull per jump and wreck if the landing hill flattens too early. Use a gentler initial drop on station 1 (`~-14 m`) followed by a sustained, steep matched catch-slope (`-26 to -30 m` per `120 m` across 2–3 `44–46 m`-wide stations) before easing out gradually, keeping un-flared normal impact speed safe while still giving flaring pros huge `600+ km/h` boosts.
   - **Other Element Spans:** `catwalk_overpass` = `320–420 m` (`34 m` wide); `ring_gates` = `480–600 m` (`40 m` wide, 3–4 gates); `rock_bridge_pair` = `750–850 m` (`3+` `250 m` segments, `28 m` wide); `delta_fan` = `550–650 m` + `200 m` smooth exit taper (`170 → 120 → 74 → 38 m`); `bowl_arena` = `~420 m` at `60 m` base width; `crater_crossing` = `180–220 m` at `72 m` width.
8. **Multi-Level Overpass & Vertical Drop-Shortcut Guardrails:**
   - **Vertical Clearance & Wall Non-Interference:** Crossings must keep **`40–55 m` vertical separation** (`findNearestSliceIndex` weights `dy² * 3.5`). Use an open-edge deck (`bridge_deck`, `cliff_shelf`, `spiral_helix`, `banked_corkscrew`) for the upper span and keep the lower crossed section's `wallHeight <= 18–20` (or `bridge_deck`) so lower canyon walls never poke through the upper deck.
   - **NEVER Cross Above Ceilinged Features:** `TrackBuilder.sampleCeilingLocal(x, z)` is purely **2D `(x, z)`**! An upper overpass must **never** cross above `cave`, `stalactite_corridor`, `overhang_gate`, `cave_mouth_jump`, or `ring_gates`.
   - **Intentional Legal Drop Shortcuts (Maps 34, 37, 40):** Under the `-100 m` kill-zone rule (`isAboveLowerTrack`), falling off an upper open edge onto a lower track section (`>= 20 m` below, `< 100 m` above lowest track point) lets you keep racing. For intentional shortcuts:
     - Ensure upper Y is **strictly higher (`+45 to +55 m`)** than lower Y (descending spiral/switchback, never ascending!);
     - Align upper and lower headings within **`0–30°`** so landing at `350+ km/h` flows down-track instead of T-boning a side wall;
     - Leave **zero checkpoints** between the upper drop-off and the lower catch zone (`CheckpointSystem.update` is 2D `(x, z)` sequential—place the pre-drop checkpoint `>= 120 m` before the crossing and the post-drop checkpoint `>= 120 m` *past* the crossing!).
   - **Non-Shortcut 3D Figure-8 Overpasses (Map 30):** Place **1–2 checkpoints inside the loop between upper and lower crossings** so the overpass delivers Suzuka-style 3D elevation without skipping half the lap.
9. **Physics-Grounded Medal Time Calibration:**
   - **Always set `medalsMs` from actual headless autopilot + flare test runs** (on the original 25 maps, clean flaring autopilot finishes at `0.88–1.21×` Gold on P2P and `1.09–1.20×` Gold on loops):
     - **3-Lap Loops:** Account for standing start, hairpins, gravel chicanes, and elevation (expected Gold baselines: `~100–106 s` on Map 26; `~126–136 s` on Map 30; `~160–172 s` on Map 33; `~128–138 s` on Map 38 — never compute loop Golds by dividing distance by `396 km/h`!).
     - **Easy Point-to-Point Maps (Maps 27–29):** Uncapped vector landing boosts push clean Stock runs to `550–680 km/h` peaks; target crisp Golds (`~29–34 s`) matching `~0.95–1.05×` clean flaring autopilot pace.

---

## 2. Physics Reference (Verified at `6c75180`)

Design every sector around **both** steady-state surface speeds AND live dynamic boost-chain / landing behaviors in `PodPhysics.ts`:

### 2.1 Core Dynamic Physics Behaviors
- **Uncapped Boost Chains Reach `600–720 km/h`:** Chaining 2–4 clean coast-and-flare landings across `rhythm_doubles`, `kicker_ramp`, `kicker_rollers`, `dune_sea`, or `catwalk_overpass` drop-offs pushes Stock pods far past `396 km/h` into **`600–720 km/h`**. **NEVER** feed a multi-jump boost chain straight into `barrier_hurdle` (`4.6 m` walls) or `overhang_gate` on a straight—always insert a **sweeping bend, `gravel_runoff`, or `pinch_chicane`** after boost chains so bonus speed becomes a thrilling line/braking decision rather than a blind wall-slam!
- **Coast-and-Flare Negates Vertical Drop Damage (`0%` Hull Cost):** In `PodPhysics.ts`, landing with `coastReady` (`>= 0.2 s` engines off) + pre-touchdown ignition grants a **Vector Landing Boost and `0%` hull damage regardless of drop height** (even on a `50 m` free-fall!). Only missed flares take the `55%` hull cap. Therefore, vertical drop shortcuts (Maps 34, 37, 40) derive their risk from **spatial & angular drop-window precision over the abyss**, not fall damage!
- **Micro-Hop Scaling:** Air times `< 0.35 s` deal `0%` hull damage (`10–19%` bump slowdown), ramping smoothly to the `55%` un-flared cap at `>= 0.60 s`.

### 2.2 Element Speed, Grip & Thermal Reference

| Element | Steady Top Speed (Stock) | Live Gameplay & Physics Behavior |
| :--- | :---: | :--- |
| **`ion_conduit`** *(rail)* | **~500 km/h** *(clean)* / ~415 km/h *(weaving)* | `6.4 m` channel (`0.60 / 0.68` drag, `1.65×` grip, **`+22%/s` heat**). Off-rail lunar dust: `1.45×` drag (`~368 km/h`), `0.70×` grip, safe cooling. |
| **`thermal_stream`** *(crust)* | **~482 km/h** | Blazing crust (`0.68 / 0.72` drag, `1.10×` grip, **`+20%/s` heat**) vs. `7.2 m` meandering creek (`1.72×` drag / `~352 km/h`, `-36%/s` rapid cooling). |
| **`catwalk_overpass`** *(beam)* | **~459 km/h** *(600+ w/ flare)* | `115 m` S-ramp onto `11 m`-wide, `+6.0 m` center beam (`0.76 / 0.78` drag, `1.30×` grip); hop off end lip gives big flare boost. Lower floor: `1.68×` rough scree. |
| **`ice_sheet` / `ice_bridge`** | **~441 km/h** | Glassy black ice (`0.80 / 0.84` drag). `ice_sheet` = `0.35×` grip on wide lakes; `ice_bridge` = `0.38×` grip on narrow `13 m` abyss viaduct (**must be dead-straight!**). |
| **`split_grip_curve`** | **~445 km/h** *(ice)* | Inside half = ultra-slick black ice (**`0.10×` grip**, `0.78×` linear / `0.82×` quad drag); outside half = ultra-grippy dressed basalt (**`1.90×` grip**, `1.02×` linear / `0.98×` quad drag) across a crisp `1.2 m` seam. On sharp flat (`bankingDeg: 0`) `95–115°` left corners (`R ≈ 135–150 m`, `36–40 m` wide) entered at `380–440 km/h`, staying on the icy inside washes straight into the outer right wall — **riding the grippier outer basalt side is required** to make the left corner cleanly without slamming into the wall! |
| **`lunar_craters` / `dune_sea` / `delta_fan`** | **~431–435 km/h** | Fast firm rims/crests/gravel channels (`0.82–0.84` quad drag) vs. dusty bowls/soft sand/wet silt (`1.65–1.75×` drag). Hops trigger flare boosts! |
| **`bowl_arena`** *(rim)* | **~426 km/h** | `~14.8°` oval flare into banked `28 m` outer rim (`1.48×` grip) around `-7 m` staggered-boulder slalom bowl. Enter from a bend so rim vs. cut is a real choice! |
| **`obsidian_trench`** | **~417 km/h** | Pitch-dark `0.24×`-lit canyon (`0.90 / 0.90` drag, **slick `0.78×` grip**) read via indigo edge veins & beacon pylons; best on S-bends. |
| **`magma_wall_bend`** | ~396 km/h | `13.5 m` reach from inside wall (`sqrt` falloff): **`+55%/s` near turbine**, `+18%/s` far turbine. Use `5+` stations for full `180°` hairpins so spline wraps full arc. |
| **`wind_shear`** | ~396 km/h | Alternating `56 m` gust slots (`40 m/s²` lateral push + `0.72×` grip). **Put on sweeping curves** so gusts push toward/away from apexes! |
| **`overhang_gate`** | **Enter `< 230 km/h`** | `3.9 m` crest into `7.9 m` ceiling (`23–35%` hull hit even at `250 km/h` on flat straights!). **Always precede with a speed-scrubbing corner.** |
| **`cave_mouth_jump`** *(Expert)* | **225–260 km/h** | `32 m` ramp (`4.5 m` lip) over `90 m` chasm into `8.4 m` cliff portal (`<= 215` hits cliff wall; `>= 265` hits brow). **Precede with a tight hairpin + `160 m` straight.** |
| **`banked_corkscrew`** | 320–396 km/h | Inward-banked (`-28°`) open-edge spiral pulling slow pods toward inner abyss; supports precision `-50 m` skew drop shortcut onto narrow lower viaduct. |

---

## 3. Signature Synergies, Corner-Set Windows & Multi-Level Drop Shortcuts

Every track chains elements so **trajectory, cornering angle, boost state, and 3D verticality** create active driving decisions:

1. **Orbital Rail-to-Kicker Splashdown & Soft-Lock-Free Void Leaps** (`ion_conduit` → `kicker_ramp` → `water_ford` on Maps 31 & 40; `ion_conduit` → `+5.5 m` `jump_lip` + `88–92 m` `void_gap` on Maps 36 & 40): `kicker_ramp`'s built-in `4.2 m` (`19°`) lip guarantees soaring hangtime at *all* speeds (`340–500 km/h`) straight into a cooling `water_ford`, while Hard/Expert `void_gap` leaps pair `+5.5 m` lips with `>= 600 m` downhill-assisted respawn run-ups so they never soft-lock yet reward full-rail speed with deep-slope mega-boosts.
2. **Three Skill-Gated Vertical Drop Shortcuts (Maps 34, 37, 40) + One Suzuka 3D Figure-8 GP (Map 30):**
   - **Map 34 (Hard — Cliff-Shelf Switchback Drop):** Fold the alpine descent so the open right edge of `cliff_shelf` passes **`48 m` above** the lower valley straight (`0–25°` co-aligned, zero checkpoints in between)—yawing deliberately off an icy mountain ledge skips the switchback & fork if you hit the crossover window!
   - **Map 37 (Expert — Skewed Narrow Corkscrew Drop):** Cross the `24 m` entry viaduct **`50 m` above** a **`20 m`-wide open-edge exit viaduct at a `~28°` skew angle** (adapting the crossing pattern in `DEV_CORKSCREW`, `src/maps/dev/devTestMaps.ts` lines 455–488)—making spatial & heading precision over the void the true Expert test!
   - **Map 40 (Expert — Descending Starlight Helix Drop):** Spiral **`-52 m` downward** (`y: -60 → -112`) so the upper entry `bridge_deck` crosses cleanly above the final-sector approach with zero skipped checkpoints, rewarding bold marathoners with an ~8–9 s shortcut into the finale!
   - **Map 30 (Medium — Suzuka Figure-8 Overpass):** Cross an elevated `bridge_deck` `42 m` above the infield straight (with a checkpoint inside the hairpin loop so all 3 laps stay pure) for iconic 3D GP elevation and mid-lap jump crests.
3. **Corner-Regulated Speed Windows** (`tight 170° hairpin` → `160 m` sightline → `cave_mouth_jump` on Map 39; `thermal_stream` → `95° caldera chicane bend` → `overhang_gate` on Map 33; `catwalk_overpass` → `105° skyway braking corner` → `overhang_gate` on Map 37): Natural corner apex speeds (`210–230 km/h`) set up precision vertical gates organically through racing line rather than speedometer watching.
4. **Boost-Chain Into Tactical Cornering** (`rhythm_doubles` → `catwalk_overpass` → **`pinch_chicane` + banked 85° bend** → `barrier_hurdle` on Map 35; curved `catwalk_overpass` → angled `island_split` → bent approach into `bowl_arena` on Map 29): `650+ km/h` flare chains feed into high-commitment cornering/line choices instead of blind obstacle walls.
5. **Curved Wind-Shear, Split-Grip Left Corners & S-Bend Emergence** (curved `wind_shear` pushing toward/away from canyon apexes on Maps 35 & 37; `obsidian_trench` dark S-bends bursting out at an angle into `ring_gates` on Maps 36 & 40; `ice_sheet` drift → `chicane_apron` → `190 m` straight collar → `13 m` `ice_bridge` → `190 m` straight runway → **sharp `110°` left-hand `split_grip_curve` requiring the grippy outer basalt lane** on Map 38, paired with Map 34's `110°` left-hand `split_grip_curve` into `cliff_shelf`).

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
- **100% Coverage:** Every single one of the **38 new elements** (14 terrain/track, 5 wide-track, 6 split-route forks, 9 technique, 4 Starlight) appears at least once across Maps 26–40.

---

## 5. Detailed Map-by-Map Blueprints (Maps 26–40)

*(Reference `DEV_SPLIT_ROUTES` in `src/maps/dev/devTestMaps.ts` lines 160–440 for `fork_mouth` split/merge helper structure when building fork maps 32, 33, 34, and 39.)*

---

### TIER 1: EASY (+4 Maps → 10 Total)
*Welcoming widths (`28–170 m`), flowing `65–90°/km` canyon bends, beginner-safe non-flare landings, zero instant-wreck gimmicks, and crisp Gold medals (`~29–34 s` P2P, `~102 s` 3-lap).*

#### Map 26 — Astral Basin Circuit
- **File / ID:** `src/maps/map26_astral_basin_loop.ts` | `id: 'map26_astral_basin_loop'`
- **Meta:** Easy • `starlight` • **3-Lap Loop** (`isLoop: true, laps: 3`) • **Counter-Clockwise** • **Elevated Crescent-Bean GP Silhouette (`28 m` elevation range)** • ~2,550 m/lap • **Target Medals:** Gold `~102 s` (`~34 s/lap`), Silver `~116 s`, Bronze `~185 s`
- **Subtitle:** `Midnight Ion, Crest & Crater Circuit`
- **Vibe & Core Combo:** First-ever Easy `starlight` track. Runs **counter-clockwise** in an undulating crescent-bean circuit with **28 m of lunar elevation** and **two playful airtime moments per lap**: `ion_conduit` climbs onto an elevated lunar ridge, sweeps left through a banked `half_pipe`, launches off a floaty downhill **`humpback_crest`** into an inward-curving `lunar_craters` basin, and carves banked sweepers back to the line.
- **Sector-by-Sector Layout:**
  1. **Start/Finish Straight (`finish_basin`, ~240 m, `34 m` wide, `y = 0`):** Clean starlit launch grid into a gentle left bend.
  2. **Sector 1 — Climbing Induction Backstretch (`ion_conduit`, ~480 m, `36 m` wide, sweeping `25°` left curve climbing `y: 0 → +18 m`):** Smoothly curving rail accelerates pods toward ~500 km/h up onto the crater ridge; off-rail regolith cools safely. *Checkpoint after exit.*
  3. **Sector 2 — High-Ridge Starlight U-Trough (`half_pipe`, ~420 m, `34 m` wide, 145° left-hand banked turn peaking at `y = +22 m`):** Carry rail speed high up the banked U-trough wall while turbines cool. *Checkpoint on exit.*
  4. **Sector 3 — Ridge Crest Plunge Into Concave Crater Infield (`humpback_crest`, ~170 m, `36 m` wide → downhill `-24 m` drop into `lunar_craters`, ~540 m, `64 m` wide, `y = -6 m`, inward right-hand kidney bend):** Every lap gets a joyful floaty hop off the `5.6 m` crest down into the wide, curving crater basin (`~435 km/h` hard ejecta rims + micro-hops for bonus landing boosts!). *Checkpoint after tapering smoothly to `36 m`.*
  5. **Sector 4 — Sweeper Return (`normal`, ~460 m, `32–36 m` wide, climbing `y: -6 → 0 m`, `10°` banked left S-sweepers):** Flowing left-hand bends closing seamlessly into `finish_basin`.

#### Map 27 — Mirage Delta Rally
- **File / ID:** `src/maps/map27_mirage_delta.ts` | `id: 'map27_mirage_delta'`
- **Meta:** Easy • `desert` • Point-to-Point • **`~75°/km` bends, `65 m` elevation range** • ~3,350 m • **Target Medals:** Gold `~30 s`, Silver `~35 s`, Bronze `~68 s`
- **Subtitle:** `Wide-Open Braided Canyon Rally`
- **Vibe & Core Combo:** Winding Baja canyon rally (`~75°/km`) where both wide-open elements are **entered from bends with laterally offset exits** so diagonal lane-reading and crest-hopping shine: curved `rock_arch_sequence` → bent `delta_fan` → sweeping `dune_sea` → downhill `humpback_crest` into a curving `water_ford` oasis!
- **Sector-by-Sector Layout:**
  1. **Opener (`normal` → `rock_arch_sequence`, ~420 m, `32 m` wide, `-16 m` drop, `35°` right bend):** Sunlit stone arches curving into the widening delta mouth so players enter `delta_fan` on a diagonal angle. *Checkpoint before widening.*
  2. **Sector 1 — Braided River Delta (`delta_fan`, ~620 m, `80 → 165 → 170 → 120 m` wide, gentle `40°` left arc, `-12 m` drop) + `200 m` off-axis exit taper (`normal`, `120 → 74 → 38 m` curving right):** Curving 6-channel delta forces active cross-bank lane switches through the `20 m` staggered bank gaps onto firm gravel (`~431 km/h`). *Checkpoint at `38 m`.*
  3. **Sector 2 — Shifting Sand Sea (`dune_sea`, ~680 m, `130 → 160 → 120 m` wide, sweeping `55°` S-bend, `-14 m` swell):** Surf snaking firm crests (`~435 km/h`) around a broad desert bend, hopping crest-to-crest for playful vector boosts (`550–610 km/h` peaks). Smooth `160 m` curved taper to `36 m`. *Checkpoint.*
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
  3. **Sector 2 — Curving Snowcross Rhythm (`normal` `45°` right banked turn → `rhythm_doubles`, ~480 m, `34 m` wide, gentle `25°` sweeping arc, 4 doubles):** Bank hard right into a curving snowcross valley where chaining 4 forgiving doubles rewards rhythm and differential trim. *Checkpoint.*
  4. **Sector 3 — Glacial Hairpin Berm, Tabletop & Gully (`65°` banked left sweeper, ~260 m → `tabletop_jump`, ~250 m, `34 m` → `compression_dip`, ~160 m, `34 m` wide):** Scenic mountain bend setting up an ice plateau hop into a `12 m` snow gully that flings you onto the final chute. *Checkpoint.*
  5. **Sector 4 — Finale Stadium Mega-Jump (`kicker_ramp`, ~420 m / 4 stations, **`46 m` wide**, progressive beginner-safe catch profile: `-14 m → -28 m → -26 m` drop → curving `finish_basin`):** Monumental closing flight into the alpine stadium finish without wrecking non-flarers.

#### Map 29 — Sunburst Mesa Arena
- **File / ID:** `src/maps/map29_sunburst_mesa.ts` | `id: 'map29_sunburst_mesa'`
- **Meta:** Easy • `desert_geode` • Point-to-Point • **`~80°/km` bends, `68 m` elevation range** • ~3,500 m • **Target Medals:** Gold `~30 s`, Silver `~35 s`, Bronze `~68 s`
- **Subtitle:** `Elevated Catwalk, Crystal Mesa & Banked Bowl`
- **Vibe & Core Combo:** Sightseeing choice-driven geode canyon (`~80°/km`, `68 m` vertical relief) where **curved approaches make route choices genuinely tactical**: curving `catwalk_overpass` drops toward `island_split`, and a **sweeping `55°` canyon bend + `35°` kink** feeds into `bowl_arena` so `600+ km/h` boost-chain speed demands an active choice between railing the `1.48×`-grip banked outer rim or scrubbing into the shorter crystal boulder-slalom bowl!
- **Sector-by-Sector Layout:**
  1. **Opener (`normal` downhill `-18 m` S-bend, ~340 m, `32 m` → curving `cave`, ~260 m, `30 m` wide, `40°` right):** Sparkling geode cavern curving out onto a high canyon overlook. *Checkpoint.*
  2. **Sector 1 — Sweeping Sky-Beam Overpass (`catwalk_overpass`, ~380 m, `34 m` wide, gentle `20°` left curve, `-12 m` slope):** Glide up the `115 m` S-ramp onto the `+6.0 m` elevated beam (`~459 km/h`); falling off lands safely on the lower canyon floor.
  3. **Sector 2 — Off-Axis Crystal Mesa Split (`island_split`, ~460 m, `100 → 160 → 100 m` wide, `-14 m` drop, exiting into a `55°` banked right bend narrowing to `40 m`):** Hop off the catwalk beam onto the central `9 m` mesa ramp for a big flare jump—then immediately carve a `55°` banked right canyon bend! *Checkpoint after bend.*
  4. **Sector 3 — Bent-Entry Sunburst Bowl Arena (`35°` left lead-in kink → `bowl_arena`, ~420 m, `60 m` base width, `-10 m` basin, NO checkpoint inside → off-axis right exit):** Entering out of a bend prevents straight-lining—rail the high-grip (`1.48×`) banked outer rim flat-out or dive into the sunken crystal boulder slalom for the shorter inside cut! *Checkpoint after exit.*
  5. **Sector 4 — Downhill Geode Sweeper Finale (`normal`, ~440 m, `34 m` wide, `-14 m` drop, `12°` banked left-to-right canyon berms → `finish_basin`):** Flowing downhill banked canyon sweeper to the finish.

---

### TIER 2: MEDIUM (+3 Maps → 10 Total)
*3D Suzuka-style Figure-8 GP racing, orbital rail-to-kicker airtime, curved corridors, and verified 4-mod fork balance.*

#### Map 30 — Redrock Apex Grand Prix
- **File / ID:** `src/maps/map30_redrock_apex_gp.ts` | `id: 'map30_redrock_apex_gp'`
- **Meta:** Medium • `badlands` • **3-Lap Loop** (`isLoop: true, laps: 3`) • **Counter-Clockwise Suzuka Figure-8 Overpass Layout (`42 m` elevation range)** • ~2,950 m/lap • **Target Medals:** Gold `~130 s` (`~43.3 s/lap`), Silver `~148 s`, Bronze `~225 s`
- **Subtitle:** `3D Figure-8 Overpass, Split-Grip & Hairpin GP`
- **Vibe & Core Combo:** Classic **counter-clockwise 3D Suzuka-inspired Figure-8 Grand Prix** (`42 m` vertical relief + **2 flare-boostable air moments per lap**): carve `split_grip_curve` (`~441 km/h` ice exit), climb onto an elevated **`bridge_deck` overpass crossing `42 m` above the lower infield straight**, launch over a downhill **`humpback_crest`** into `chicane_apron`, pivot around a **banked `180°` U-turn hairpin** (with a checkpoint inside the hairpin loop so all 3 laps race the full figure-8), pass **underneath your own overpass**, and rail `gravel_runoff` into a `tabletop_jump` and banked final sweeper to the line!
- **Sector-by-Sector Layout:**
  1. **Start/Finish Straight (`finish_basin`, ~240 m, `34 m` wide, `y = 0`):** Fast GP grid into Turn 1.
  2. **Sector 1 — Climbing Split-Grip Left Sweeper (`split_grip_curve`, ~440 m, `42 m` wide, 110° left bend climbing `y: 0 → +22 m`):** Commit to the grippy outer `1.90×` basalt lane to hold the left corner without sliding wide off the `0.10×` inside ice, then cut onto the `~445 km/h` ice on exit climbing toward the overpass. *Checkpoint.*
  3. **Sector 2 — Figure-8 Viaduct Overpass & Downhill Crest (`bridge_deck`, ~340 m, `30 m` wide, peaking at `y = +28 m` crossing cleanly `42 m` above Sector 4's lower straight at `y = -14 m` → downhill `humpback_crest`, ~170 m, dropping `y: +24 → +4 m`):** Soar off the elevated viaduct crest for a crisp mid-lap coast-and-flare boost!
  4. **Sector 3 — Braking Chicane & Low-Basin 180° Hairpin (`chicane_apron`, ~360 m, `56 m` wide, `y = 0` → descending banked `180°` right-hand `normal` U-turn hairpin at `y = -14 m`, `26 m` wide, `-14°` banking):** Scrub flare speed through the S-chicane and wrap `180°` around the sunken badlands amphitheater. ***Checkpoint placed inside hairpin exit (`y = -14 m`)** so the figure-8 overpass preserves full lap routing.*
  5. **Sector 4 — Underpass Straight, Runoff Sweeper & Tabletop Finale (`normal` straight at `y = -14 m`, `wallHeight: 18`, passing directly **beneath** Sector 2's `bridge_deck` → climbing `gravel_runoff` left sweeper, ~440 m, `42 m` wide, `y: -12 → 0 m` → *Checkpoint* → `tabletop_jump`, ~200 m, `34 m` wide → `14°` banked left `normal` final sweeper, ~200 m, `34 m` wide → `finish_basin`):** Blast under the high skybridge, hold the firm racing line past `2.4×` shoulder gravel traps, catch a second per-lap flare boost off the redrock tabletop, and carve the final banked sweeper onto the main straight!

#### Map 31 — Obsidian Conduit Run
- **File / ID:** `src/maps/map31_obsidian_conduit.ts` | `id: 'map31_obsidian_conduit'`
- **Meta:** Medium • `starlight` • Point-to-Point • **Winding Orbital Gorge (`~78°/km` bends, `95 m` elevation drop)** • ~3,950 m • **Target Medals:** Gold `~39 s`, Silver `~45 s`, Bronze `~82 s`
- **Subtitle:** `500 km/h Rail Ski-Jump, Hurdles & Monolith Gates`
- **Vibe & Core Combo:** Sweeping `78°/km` Starlight industrial canyon descent headlined by our **500 km/h Rail-to-Kicker Splashdown** combo (**`ion_conduit` → `44 m`-wide `kicker_ramp` plunging `-54 m` straight into `water_ford`**—using `kicker_ramp`'s `4.2 m` `19°` launch lip so every speed from `340` to `500 km/h` gets soaring hangtime!), followed by curved setups into `barrier_hurdle`, `ring_gates`, and `crater_crossing`!
- **Sector-by-Sector Layout:**
  1. **Opener — Curved Starlight Skybridge (`normal` → sweeping `45°` right `bridge_deck`, ~440 m, `30 m` wide, `-12 m` drop):** Elevated curving viaduct overlooking the neon conduit trench below, straightening for the rail run. *Checkpoint.*
  2. **Sector 1 — 500 km/h Ion Rail Into Orbital Ski-Jump (`ion_conduit`, ~480 m, `34 m` wide, gentle `12°` curve straightening into lip → `kicker_ramp`, ~360 m / 3 stations, **`44 m` wide**, `-54 m` steep matched landing hill):** Hold the glowing rail to ~500 km/h as heat climbs toward 85%, then hit the `4.2 m` (`19°`) ski-jump lip for a massive 2–3 s starlit flight!
  3. **Sector 2 — Cryo-Pool Splashdown & Canyon S-Bend (`water_ford`, ~240 m, `38 m` wide at bottom of landing hill → `55°` banked left `normal` canyon bend, ~280 m):** Touch down directly into shallow cryo-water (`-26%/s` rapid heat dump!), then carve a banked left corner that sets up an angled approach to the hurdles. *Checkpoint.*
  4. **Sector 3 — Curved-Approach Blast-Wall Hurdles (`barrier_hurdle`, ~440 m, `34 m` wide, gentle kink into 2 alternating hurdles → `50°` banked right bend, `-16 m` drop):** Exiting a corner puts hurdle approach speed (`~380–430 km/h`) in a crisp, readable sweet spot. *Checkpoint after right bend.*
  5. **Sector 4 — S-Exit Monolith Ring Gates (`35°` left sweeper → `ring_gates`, ~560 m, `40 m` wide, 3 gates including center elevated cyan jump ring + `220 m` recovery):** Exiting a bend into Gate 1 rewards early line commitment. *Checkpoint.*
  6. **Sector 5 — Bent Meteoric Crater Finale (`40°` right sweeper → `crater_crossing`, ~200 m, `72 m` wide, `-12 m` drop into `finish_basin`):** Enter the crater plaza off a bend so dodging the central meteoric spire via either outer slate bypass lane requires active steering to the line!

#### Map 32 — Twin-Valley Crossroads
- **File / ID:** `src/maps/map32_twin_valley_crossroads.ts` | `id: 'map32_twin_valley_crossroads'`
- **Meta:** Medium • `desert_geode` • Point-to-Point • **2 Split-Route Forks (`~85°/km`, `70 m` elevation range)** • ~4,250 m • **Target Medals:** Gold `~49 s`, Silver `~56 s`, Bronze `~98 s`
- **Subtitle:** `Dual Split-Route Mod Strategy Canyon`
- **Vibe & Core Combo:** Playable introduction to Podmania's pod-modification forks (`fork_switchback_kickers` → bent-entry `funnel_narrows` → `compression_dip` → `fork_silt_ribbon`), built with **verified 4-mod fork-route time parity** and **`>= 260 m` post-merge checkpoint buffers**.
- **Sector-by-Sector Layout:**
  1. **Opener (`normal` → curving `rock_arch_sequence`, ~400 m, `30 m` wide, `-14 m` drop, `35°` left bend):** Sunlit crystal arches curving toward the color-coded Fork 1 pylons. *Checkpoint before fork mouth.*
  2. **Sector 1 — Fork 1: `fork_switchback_kickers`** (~1,150 m, `-18 m` drop, NO checkpoint inside):
     - **Main (Nitro, `~1,120 m`):** Tight switchback canyon dropping pods below `240 km/h` where Nitro's `2×` thrust accelerates out fastest (`~1.0–1.5 s` faster for Nitro).
     - **Branch (Stock, `~1,260 m`):** Sweeping valley of **`kicker_rollers`** (`1.6 m` lips every `210 m`) calibrated so Stock chains vector landing boosts to beat Main by `~1.5–2.5 s`!
     - *Checkpoint placed **2–3 stations (`>= 260 m`) past merge** on a `45°` right bend.*
  3. **Sector 2 — Bent-Entry Crystal Funnel & Compression Dip (`45°` right bend feeding off-axis into `funnel_narrows`, ~480 m, `170 → 22 m` wide, `-16 m` drop → `compression_dip`, ~160 m, `28 m` wide):** Entering `funnel_narrows` out of a right bend forces a diagonal slalom around the center boulders to thread the `22 m` gate before plunging into the `12 m` compression gully! *Checkpoint after gully.*
  4. **Sector 3 — Fork 2: `fork_silt_ribbon`** (~920 m, `-12 m` drop, NO checkpoint inside):
     - **Main (Nitro):** Straight `60 m` **`silt_flats`** (`6.0×` drag) built for Nitro punch.
     - **Branch (Stock / Cooled / Flying):** Flowing firm-rock geode arc (`~1.0 s` faster for non-Nitro pods).
     - *Checkpoint placed **`>= 260 m` past merge**.*
  5. **Sector 4 — Curving Geode Dunes Finish (`sand_dunes`, ~360 m, `34 m` wide, `40°` sweeping left curve, `-10 m` drop → `finish_basin`):** Banked rolling dunes into the geode finish basin.

---

### TIER 3: HARD (+4 Maps → 10 Total)
*3D volcanic heat loops, a daredevil `48 m` cliff-shelf switchback drop shortcut, curved wind-shear gorges, corner-regulated overhangs, and soft-lock-free void leaps.*

#### Map 33 — Caldera Thermal Circuit
- **File / ID:** `src/maps/map33_caldera_thermal_loop.ts` | `id: 'map33_caldera_thermal_loop'`
- **Meta:** Hard • `volcanic` • **3-Lap Loop** (`isLoop: true, laps: 3`) • **1 Split-Route Fork** • **Clockwise** • **3D Elevated Hammerhead GP (`36 m` elevation range)** • ~3,250 m/lap • **Target Medals:** Gold `~165 s` (`~55 s/lap`), Silver `~188 s`, Bronze `~285 s`
- **Subtitle:** `Scorching Crust, Magma 180° Hairpin & Caldera Plunge`
- **Vibe & Core Combo:** Clockwise volcanic heat-economy circuit in a **3D elevated hammerhead GP layout (`36 m` vertical relief + per-lap `stepped_cascade` airtime)**: `thermal_stream` (~482 km/h) feeds into a **speed-setting 95° caldera rim corner** before `overhang_gate`, followed by a **full 5-station 180° `magma_wall_bend` hairpin** (`+55%/s`!) into `fork_furnace_meltwater` and a cascading caldera plunge!
- **Sector-by-Sector Layout:**
  1. **Start/Finish & Climbing Stadium Turn 1 (`finish_basin`, ~240 m, `32 m` wide, `y = 0` → `wallride_bowl`, ~360 m, `32 m` wide, 95° right climbing `y: 0 → +20 m`):** High-grip volcanic bowl climbing onto the upper caldera rim. *Checkpoint.*
  2. **Sector 1 — Curving Thermal Stream Into Speed-Setting Corner & Overhang (`thermal_stream`, ~520 m, `38 m` wide, gentle `20°` curve peaking at `y = +24 m` → **tight `95°` lightly-banked basalt corner (`26 m` wide, natural exit `~210–225 km/h`)** → `overhang_gate`, ~200 m, `30 m` wide):** Scream up to ~482 km/h on the crust (dipping into the creek to manage heat), then **brake hard for the 95° rim corner** whose natural apex exit puts you cleanly under `< 230 km/h` to thread `overhang_gate` with 0% hull damage (overshoot wide/fast and the low brow slams you!). *Checkpoint after overhang.*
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
  2. **Sector 1 — 441 km/h Black-Ice Ski-Jump (`ice_sheet`, ~480 m, `48 m` wide, sweeping `60°` right bend → `kicker_ramp`, ~380 m / 3 stations, **`44 m` wide**, `-44 m` plunge to `y = -58 m`):** Drift across `0.35×` black ice at ~441 km/h into a massive alpine jump! *Checkpoint at bottom (`y = -58 m`, BEFORE `split_grip_curve` / `cliff_shelf`).*
  3. **Sector 2 — Split-Grip Left Corner & Overlook Cliff Shelf (`split_grip_curve`, ~320 m across 5 stations, `38 m` wide, `bankingDeg: 0`, sharp **`105–115°` left corner at `R ≈ 135–145 m`** → `cliff_shelf`, ~460 m, `24 m` wide, `wallHeight: 46`, `shelfOpenSide: 'right'`, `bankingDeg: 6` at `y = -58 m`, passing `48 m` above Sector 4's valley at `y = -106 m`, NO checkpoint after `cliff_shelf`!):** Arriving at `~410–440 km/h` off the ski-jump runout, trying to hug the icy inside left lane (`0.10×` grip) washes straight out and **slams into the outer right wall** — players **must ride the grippier outer right basalt half (`1.90×` grip)** to carve the left corner cleanly before flowing onto the open-right cliff overlook 48 m above the lower glacier road!
  4. **Sector 3 — Switchback Hairpin & Fork: `fork_glide_ladder`** (`150°` banked right mountain switchback dropping `y: -58 → -80 m` → `fork_glide_ladder`, ~1,020 m, dropping `y: -80 → -106 m`, NO checkpoint inside):
     - **Main (Flying):** **`glide_valley`** (`-22 m` rough floor).
     - **Branch (Stock):** **`stepped_cascade`** landing-boost ladder.
  5. **Sector 4 — Lower Catch Valley & Off-Camber Finale (`normal` valley runout at `y = -106 m`, `36 m` wide, `wallHeight: 18` passing under Sector 2's `cliff_shelf` → ***Checkpoint placed `>= 260 m` past both the fork merge AND the drop-shortcut landing zone*** → `off_camber` S-bend, ~340 m, `32 m` wide, dropping to `y = -124 m` → `finish_basin`):** Crowned slick shale-ice curves to the finish.

#### Map 35 — Tempest Gorge Gauntlet
- **File / ID:** `src/maps/map35_tempest_gorge.ts` | `id: 'map35_tempest_gorge'`
- **Meta:** Hard • `badlands` • Point-to-Point • **Curving Crosswind Canyon (`~88°/km` bends, `85 m` elevation drop)** • ~4,200 m • **Target Medals:** Gold `~39 s`, Silver `~45 s`, Bronze `~82 s`
- **Subtitle:** `Curved Wind-Shear, Boost Chain & Chicane Hurdles`
- **Vibe & Core Combo:** Relentless twisting badlands descent (`~88°/km`, `85 m` drop) uniting lateral and vertical rhythm: **`wind_shear` on a `65°` sweeper** (where `40 m/s²` gusts push toward and away from the apex) → `gully_dropin` → curving `rhythm_doubles` + `catwalk_overpass` (`650+ km/h` boost chain!) → **`pinch_chicane` + `85°` banked braking corner** → `barrier_hurdle` finale!
- **Sector-by-Sector Layout:**
  1. **Opener — Exposed Ridge Bend (`crosswind_zone`, ~360 m, `32 m` wide, `-14 m` drop, `45°` left ridge curve):** Steady crosswind on an exposed ridge curve warming up differential counter-steer. *Checkpoint.*
  2. **Sector 1 — Curved Wind-Shear Gorge (`wind_shear`, ~540 m, `32 m` wide, `wallHeight: 30`, `-18 m` drop along a sweeping `65°` right bend):** Five alternating `40 m/s²` gust notches mid-corner force crisp throttle modulation as gusts shove you wide or pull you into the inner wall! *Checkpoint.*
  3. **Sector 2 — Gully Plunge Into Curving Rhythm Doubles (`gully_dropin`, ~230 m, `28 m` wide, NO checkpoint inside → `40°` left canyon bend → `rhythm_doubles`, ~500 m, `32 m` wide, gentle `30°` arc, `-18 m` drop, 4 doubles):** Dive `10 m` into the `18 m` trench, climb out around a bend, and chain 4 doubles to build huge speed! *Checkpoint.*
  4. **Sector 3 — 650+ km/h Catwalk Boost Into Pinch-Chicane Braking Zone (`catwalk_overpass`, ~380 m, `34 m` wide, `-12 m` slope → `120 m` approach → `pinch_chicane`, ~380 m, `30 m` wide, NO checkpoint inside → **`85°` banked right braking corner**, `-12 m` drop):** Rocket off the `+6 m` catwalk lip at `600–700 km/h`, then channel that ferocious speed through alternating `16 m` wall pinches and an `85°` corner! *Checkpoint after corner.*
  5. **Sector 4 — Angled Blast-Wall Hurdles Finale (`barrier_hurdle`, ~440 m, `34 m` wide, `-11 m` drop, 2 alternating hurdles → sweeping `35°` left `finish_basin`):** Exiting the `85°` corner at a controlled `~380–420 km/h` makes clearing both `4.6 m` blast hurdles fair, readable, and deeply satisfying!

#### Map 36 — Eclipse Monolith Rift
- **File / ID:** `src/maps/map36_eclipse_monolith_rift.ts` | `id: 'map36_eclipse_monolith_rift'`
- **Meta:** Hard • `starlight` • Point-to-Point • **Winding Midnight Rift (`~82°/km` bends, `78 m` elevation range)** • ~4,550 m • **Target Medals:** Gold `~44 s`, Silver `~51 s`, Bronze `~90 s`
- **Subtitle:** `Slick Obsidian S-Bends, Ring Gates & Void Spans`
- **Vibe & Core Combo:** Dramatic Hard Starlight showcase (`~82°/km`): **pitch-dark `0.78×`-grip `obsidian_trench` S-bends bursting at an angle into glowing `ring_gates`**, followed by a **soft-lock-free `500 km/h` `ion_conduit` → `+5.5 m` `jump_lip` → `88 m` `void_gap` super-leap**, gently curving `rock_bridge_pair`, and `lunar_craters`!
- **Sector-by-Sector Layout:**
  1. **Opener — Curved Monolith Slalom (`half_rock_left` / `half_rock_right`, ~440 m, `32 m` wide, `-16 m` drop along a `55°` banked right bend):** Weaving around obsidian monoliths on a descending curve. *Checkpoint.*
  2. **Sector 1 — Midnight S-Bends Bursting Into Ring Gates (`obsidian_trench`, ~540 m, `26 m` wide, `wallHeight: 40`, `-14 m` drop, `75°` left-then-right dark S-bends → emerging at a `20°` angle into `ring_gates`, ~580 m, `40 m` wide, 3–4 gates → `60°` banked left sweeper):** Carve slick (`0.78×` grip) pitch-black S-bends by neon indigo veins and burst out needing an immediate line commitment for Gate 1 and the floating cyan jump ring! *Checkpoint on exit of `60°` left sweeper (`>= 620 m` before `jump_lip`!).*
  3. **Sector 2 — 500 km/h Ion Rail Void Leap (`150 m` `-14 m` downhill chute straightening into `ion_conduit`, ~470 m, `34 m` wide → `jump_lip` rising **`+5.5 m` over `75 m`** → `void_gap` (`voidGapLengthM: 88`) → `landing_slope` **`-20 m` below lip**, `40 m` wide):** `370+ km/h` clears the abyss reliably from any standstill checkpoint respawn; `490+ km/h` rail speed flies deep down the slope for a massive vector boost! *Checkpoint on `50°` right bend after landing.*
  4. **Sector 3 — Gently Curving Twin Void Spans (`rock_bridge_pair`, ~800 m, `28 m` wide, gentle `3°`/station arc over 3 `250 m` segments with `90 m` merged decks, NO checkpoint inside):** Read the `150 m` orange warning stripes and swap cleanly between intact stone spans over the starlit void. *Checkpoint.*
  5. **Sector 4 — Sweeping Lunar Crater Finale (`55°` banked left bend, `-14 m` drop → curving `lunar_craters`, ~520 m, `64 m` wide → `finish_basin`):** Surf curving `+1.45 m` ejecta rims across the scarred moonscape to the finish.

---

### TIER 4: EXPERT (+4 Maps → 10 Total)
*Precision-skewed `50 m` corkscrew drop shortcut, collinear-stabilized `13 m` glassy ice-bridge circuit, hairpin-calibrated `225–260 km/h` cave-mouth leap, and the 40th-map Starlight grand marathon.*

#### Map 37 — Helix Drop Sanctuary *(Expert Precision Corkscrew Drop Track)*
- **File / ID:** `src/maps/map37_helix_drop_sanctuary.ts` | `id: 'map37_helix_drop_sanctuary'`
- **Meta:** Expert • `skyway` • Point-to-Point • **`~90°/km` bends, `130 m` elevation drop, Skewed `20 m` Precision Drop Shortcut** • ~4,150 m • **Target Medals:** Gold `~36 s` *(via precision drop)* / `~40 s` *(full spiral)*, Silver `~44 s`, Bronze `~84 s`
- **Subtitle:** `Inward-Banked Corkscrew & Precision 50m Skew Drop`
- **CRITICAL EXPERT SET PIECE SPECIFICATION:**
  - Adapt the crossing topology from `DEV_CORKSCREW` (`src/maps/dev/devTestMaps.ts` lines 455–488), sharpened for Expert precision: because coast-and-flare grants **`0%` hull damage + a vector landing boost** on a `50 m` free-fall, make the shortcut's risk come from **spatial & angular precision over the void**:
    - Route the upper entry `bridge_deck` (`24 m` wide, `y = -18 m`) **`50 m` above** a **narrower `20 m`-wide open-edge exit `bridge_deck` (`y = -68 m`) at a `~28°` skew angle**, with **ZERO checkpoints** between `130 m` before the upper crossing and `130 m` past the lower crossing!
    - **Standard Safe Line:** Carve the full 360° inward-banked **`banked_corkscrew`** (`25 m` wide, `bankingDeg: -22 → -30 → -22`, pulling slow pods toward the inner abyss) and roll safely onto the `20 m` exit viaduct.
    - **Pro Speedrun Shortcut (~4–5 s faster, High Abyss Risk):** Leave the upper viaduct edge inside a crisp `~35 m` diamond window while pre-aligning `~28°` toward the lower viaduct's heading; dropping early, late, or with sloppy yaw misses the `20 m` beam into the `-100 m` kill zone!
- **Sector-by-Sector Layout:**
  1. **Opener — Curved Cloud Plunge (`normal` `40°` left curve → `cliff_drop`, `-38 m` plunge → `landing_slope` → curving `bridge_deck`, ~620 m, `26 m` wide):** Builds speed onto the skyway viaduct. *Checkpoint placed `130 m` BEFORE the upper crossing.*
  2. **Sector 1 — The Sanctuary Corkscrew (`24 m` `bridge_deck` upper crossing at `y = -18 m` → `banked_corkscrew` 7 stations, 360° right-hand inward-banked spiral dropping `-50 m` → **`20 m`-wide `bridge_deck` exit passing `50 m` underneath at a `~28°` skew angle (`y = -68 m`)**, widening to `30 m` after clearing the crossing, NO checkpoint inside!):** *Checkpoint placed `130 m` past the lower crossing.*
  3. **Sector 2 — Curved Skyway Wind-Shear Ridge (`wind_shear`, ~500 m, `30 m` wide, `wallHeight: 28`, `-20 m` drop along a **sweeping `70°` left bend**):** Alternating `40 m/s²` crosswind gusts mid-sweeper test high-speed edge control. *Checkpoint.*
  4. **Sector 3 — S-Curved Catwalk Into Corner-Set Overhang Finale (`45°` right bend → `catwalk_overpass`, ~380 m, `34 m` wide, gentle curve, `-14 m` drop → **tight `105°` unbanked skyway braking corner (`25 m` wide, natural exit `~210–225 km/h`)** → `overhang_gate`, ~200 m, `30 m` wide → curved `finish_basin`):** Ride the `+6 m` beam to `459+ km/h`, then nail the `105°` braking apex to dip cleanly under `< 230 km/h` through the low overhang arch to the finish!

#### Map 38 — Frostbite Razor Loop
- **File / ID:** `src/maps/map38_frostbite_razor_loop.ts` | `id: 'map38_frostbite_razor_loop'`
- **Meta:** Expert • `glacier` • **3-Lap Loop** (`isLoop: true, laps: 3`) • **Clockwise** • **3D Folded Hourglass Circuit (`34 m` elevation range, Collinear-Stabilized `13 m` Ice Bridge)** • ~3,050 m/lap • **Target Medals:** Gold `~132 s` (`~44 s/lap`), Silver `~150 s`, Bronze `~230 s`
- **Subtitle:** `13m Glassy Ice-Bridge, Split-Grip Left Corner & Rim-Road Loop`
- **Vibe & Core Combo:** Nerve-shredding subzero **clockwise 3D folded hourglass GP** (`34 m` elevation range + per-lap `humpback_crest` airtime): drift `0.35×` `ice_sheet` (`~441 km/h`) into `chicane_apron`, stabilize along a **`190 m` collinear straight collar** onto the dead-straight `13 m`, `0.38×`-grip **`ice_bridge`** + **`190 m` collinear straight exit runway** (`0.0°` spline bend on the ice deck!), blast flat-out into a **sharp `105–115°` left-hand `split_grip_curve`** where riding the grippier outer right basalt lane (`1.90×` grip) is **required** to make the left corner without washing off the `0.10×` inside ice into the outer right wall, then climb an inward-cutting left-hand `rim_road` over a glacier crest into a `180°` hairpin, `stalactite_corridor`, and `crumbling_bridge`!
- **Sector-by-Sector Layout:**
  1. **Start/Finish Straight (`finish_basin`, ~240 m, `30 m` wide, `y = 0`):** Launches into the subzero arena.
  2. **Sector 1 — Downhill Black-Ice Drift Into Apron & Collinear Launch Collar (`ice_sheet`, ~420 m, `46 m` wide, sweeping 105° right bend dropping `y: 0 → -16 m` → straight `chicane_apron`, ~360 m, `56 m` wide → **2 collinear straight `normal` stations, `190 m`, `28 m` wide**):** Drift sideways at ~441 km/h across `0.35×` black ice, scrub lateral drift through the snow-gravel S-chicane, and square your nose along the straight high-grip collar! *Checkpoint before bridge.*
  3. **Sector 2 — The Razor Span + Collinear Exit Runway (`ice_bridge`, ~420 m, `13 m` wide, `wallHeight: 14`, dead-straight at `y = -16 m` → **2 collinear straight `normal` stations, `190 m`, `28–30 m` wide, `0.0°` bend!**):** Zero Catmull-Rom pre-bend on the `13 m` ice deck—pure micro-steering nerve at ~441 km/h onto a solid `190 m` straight high-grip catch runway! *Checkpoint at end of straight runway.*
  4. **Sector 3 — Split-Grip Left Corner Into Climbing Crater Rim, Glacier Crest & 180° Hairpin (`split_grip_curve`, ~310 m across 5 stations, `36–38 m` wide, `bankingDeg: 0`, sharp **`105–115°` left corner at `R ≈ 135–145 m`** at `y = -16 m` → `rim_road`, ~400 m, `24 m` wide, `wallHeight: 44`, 90° **left-hand** concave arc climbing `y: -16 → +12 m` → **`humpback_crest`, ~160 m, peaking at `y = +18 m`** → descending **180° right-hand `normal` U-turn hairpin**, `24 m` wide, `-14°` banking, `y = +8 m`):** Arriving at `~400–435 km/h` off the `ice_bridge` straight runway, hugging the icy inside left lane (`0.10×` grip) slides straight into the outer right ice wall — players **must move onto the grippier outer right basalt side (`1.90×` grip)** to make the sharp left corner cleanly before climbing the inside-abyss crater rim, catching flare-boost air over the glacier crest, and pivoting 180°! *Checkpoint after hairpin.*
  5. **Sector 4 — Low Ice Cavern & Crumbling Viaduct Return (`stalactite_corridor`, ~300 m, `24 m` wide, `y: +8 → +2 m` → `crumbling_bridge`, ~340 m, `28 m` wide → banked right `normal` bend → `finish_basin`):** Flat discipline under hanging icicles onto a crumbling ice causeway back to the line.

#### Map 39 — Abyssal Needle *(Expert Cave-Mouth Jump & Dual-Fork Track)*
- **File / ID:** `src/maps/map39_abyssal_needle.ts` | `id: 'map39_abyssal_needle'`
- **Meta:** Expert • `badlands` • Point-to-Point • **2 Split-Route Forks + Hairpin-Set `225–260 km/h` Cave-Mouth Leap (`~95°/km`, `95 m` elevation range)** • ~4,800 m • **Target Medals:** Gold `~52 s`, Silver `~60 s`, Bronze `~105 s`
- **Subtitle:** `Hairpin-Calibrated Cave Leap & Dual Expert Forks`
- **CRITICAL EXPERT SET PIECE SPECIFICATION:**
  - Headlined by **`cave_mouth_jump`** (4 level stations, `~380 m` span, `28 m` wide, `225–260 km/h` takeoff window): place `pinch_chicane` → `gully_dropin` **earlier** in Sector 2, then wrap around a **tight `170°` canyon hairpin (`23 m` wide, `-6°` light banking, natural exit speed `~210–230 km/h`)** opening onto a **`160 m` dead-straight, level sightline** (`checkpoint: true` placed at hairpin exit, verified **`135–160 m` in built arc-length** before `cave_mouth_jump`). Hitting the Needle's `225–260 km/h` window becomes a rewarding hairpin-apex mastery skill (and respawning from standstill at `150 m` hits `~245 km/h` naturally!).
  - Keep main-track station spacing uniform (`~110–125 m`) and place post-fork checkpoints **3 full stations (`~300 m`) after each fork merge** (verifying built `cp.distance` sits `>= 90 m` past the merge so outer branches always register!).
- **Sector-by-Sector Layout:**
  1. **Opener — Sweeping Wreckage Descent (`normal` `35°` downhill right sweeper, `-16 m` → wider `36 m` curved `debris_field`, ~380 m):** Flowing high-visibility weave after building initial speed. *Checkpoint before Fork 1.*
  2. **Sector 1 — Fork 1: `fork_cavern_shelf`** (~1,100 m, `-18 m` drop, NO checkpoint inside — adapt the balanced route geometry from `DEV_SPLIT_ROUTES` in `src/maps/dev/devTestMaps.ts` lines 402–428):
     - **Main (Cooled):** Enclosed geothermal `cave` + `stalactite_corridor` + `vent_floor` (`24–26 m` wide).
     - **Branch (Stock):** Sunlit outer `cliff_shelf` (open right abyss) + `kicker_rollers` (`+2.7 s` Stock advantage via landing boosts).
     - ***Checkpoint placed 3 stations (`~300 m`) AFTER merge** on a sweeping bend.*
  3. **Sector 2 — Squeeze, Trench, Speed-Setting 170° Hairpin & The Needle (`pinch_chicane`, ~380 m, `30 m` wide → `gully_dropin`, ~220 m, `28 m` wide → **tight `170°` right-hand canyon hairpin (`23 m` wide, natural exit `~215–230 km/h`)** → `160 m` straight level sightline with ***Checkpoint `145 m` before span*** → **`cave_mouth_jump`**, ~380 m / 4 level stations, `28 m` wide):** Nail the hairpin exit, hit **`235–255 km/h`** at the lip, sail across the `90 m` chasm straight through the beacon-lit cliff portal, and blast out the cavern! *Checkpoint after cavern exit.*
  4. **Sector 3 — Fork 2: `fork_twin_gaps`** (~980 m, `-16 m` drop, NO checkpoint inside):
     - **Main (Nitro / Flying):** Tight chicane into `gap_ramp` + `100 m` `void_gap` (requires Nitro punch or Flying lift).
     - **Branch (Stock / Cooled):** Long full-speed sweeping runway into a `+5.5 m` `gap_ramp` + `140 m` `void_gap` clearable by any full-speed pod.
     - ***Checkpoint placed 3 stations (`~300 m`) AFTER merge**.*
  5. **Sector 4 — Curving Chasm Plunge Finale (`50°` banked left sweeper → `+5 m` `jump_lip` → `chasm_floor` → `-34 m` `landing_slope` → `finish_basin`):** Huge closing canyon leap to the finish!

#### Map 40 — Supernova Crucible *(40th-Map Grand Marathon Finale)*
- **File / ID:** `src/maps/map40_supernova_crucible.ts` | `id: 'map40_supernova_crucible'`
- **Meta:** Expert • `starlight` • **3+ Min Grand Continental Marathon (`~85°/km`, `165 m` elevation drop, Descending Helix Drop Shortcut)** • ~11,800 m • **Target Medals:** Gold `~132 s` *(standard)* / `~123 s` *(helix drop)*, Silver `~154 s`, Bronze `~255 s`
- **Subtitle:** `40th-Map Starlight Continental Marathon`
- **Vibe & Core Combos:** The ceremonial **40th map** uniting the expansion's greatest hits across **4 escalating `~85°/km` sectors** (leaving `banked_corkscrew` and `cave_mouth_jump` uniquely iconic to Maps 37 and 39), featuring a **descending `-52 m` `spiral_helix` overpass drop shortcut** and a **soft-lock-free `500 km/h` final void leap**:
- **Sector-by-Sector Layout:**
  - **Sector 1 — Midnight Ignition (~3,000 m, `y: 0 → -68 m`):**
    1. **Curved Launch Into 500 km/h Orbital Ski-Jump (`35°` banked sweeper → `ion_conduit`, ~480 m, `34 m` wide, gentle curve straightening into `kicker_ramp`, ~400 m, `46 m` wide, `-62 m` plunge):** Monumental opening orbital flight!
    2. **Cryo-Pool Splashdown (`water_ford`, ~240 m, `38 m` wide, `45°` right bend):** Rapid `-26%/s` cooldown. *Checkpoint.*
    3. **Midnight Emergence (`obsidian_trench`, ~560 m, `26 m` wide, `wallHeight: 42`, `80°` pitch-dark `0.78×`-grip S-bends → emerging at an angle into `ring_gates`, ~580 m, `40 m` wide, 3–4 gates → `55°` banked left bend):** *Checkpoint.*
  - **Sector 2 — Abyssal Spans & Crater Rim (~2,950 m, `y: -68 → -82 m`):**
    4. **Gently Curving Twin Void Spans (`rock_bridge_pair`, ~800 m, `28 m` wide, 3 `250 m` segments, `90 m` merged decks, NO checkpoint inside):** *Checkpoint.*
    5. **Inside-Abyss Crater Rim (`rim_road`, ~520 m, `24 m` wide, `wallHeight: 44`, 145° left-hand arc):** *Checkpoint.*
    6. **Bent-Entry Crater Crossing (`40°` right kink → `crater_crossing`, ~220 m, `72 m` wide, `-14 m` drop):** Carve around the central meteoric spire via the outer slate lanes! *Checkpoint right before Sector 3's funnel.*
  - **Sector 3 — Slalom & Thermal Gauntlet (~2,950 m, `y: -82 → -60 m`):**
    7. **Boulder Funnel Slalom (`funnel_narrows`, ~480 m, `170 → 22 m` wide, entered off a `30°` bend):** High-stakes boulder weave into the `22 m` monolith gate (checkpoint right before!). *Checkpoint after gate.*
    8. **Curving Thermal-to-Magma Heat Crucible (`thermal_stream`, ~540 m, `38 m` wide, gentle curve climbing `y: -80 → -66 m` → `magma_wall_bend`, ~440 m, `28 m` wide, 110° right bend):** Dip into the `352 km/h` creek before exiting `thermal_stream` or risk overheating your inner turbine against the `+55%/s` magma cliff! *Checkpoint.*
    9. **Gravel-Trap Sweeper (`gravel_runoff`, ~480 m, `42 m` wide, `6°` banked left curve climbing to `y = -60 m`):** *Checkpoint.*
  - **Sector 4 — Descending Helix Drop & Final Void (~2,900 m, `y: -60 → -150 m`):**
    10. **Rollercoaster Lead-In (`humpback_crest`, ~170 m, `32 m` wide → `compression_dip`, ~160 m, `32 m` wide at `y = -60 m`):** *Checkpoint placed `130 m` BEFORE upper helix crossing.*
    11. **Descending Starlight Helix + Legal 52 m Drop Shortcut (`26 m` `bridge_deck` upper crossing at `y = -60 m` → `spiral_helix`, ~780 m, `26 m` wide, **descending `-52 m`** around a 360° spire to `y = -112 m` → `bridge_deck` / `normal` lower exit passing `52 m` directly beneath the entry crossing at a `~25°` angle, NO checkpoint inside!):** Bold marathoners can drop `52 m` off the upper skybridge onto the lower straight to shave `~8–9 s`! *Checkpoint placed `130 m` AFTER the lower crossing (`>= 640 m` before final `jump_lip`!).*
    12. **Final 500 km/h Void Leap (`160 m` `-16 m` downhill chute → `ion_conduit`, ~480 m, `34 m` wide → `+5.5 m` `jump_lip` (`75 m`) → `void_gap` (`voidGapLengthM: 92`) → `-22 m` `landing_slope`, `42 m` wide → curving `finish_basin` at `y = -150 m`):** `375+ km/h` clears reliably from any checkpoint respawn; `490+ km/h` full-rail charge launches a heroic `180 m` flight across the 40th-map finish line!

---

## 6. Complete 38 / 38 New-Element Coverage Matrix

| # | Element | Appears On Maps | Count |
| :-: | :--- | :--- | :-: |
| 1 | `cliff_shelf` | Map 34 *(48 m drop-shortcut overlook)*, Map 39 *(Fork 1)* | 2 |
| 2 | `ice_sheet` | Map 34, Map 38 | 2 |
| 3 | `kicker_ramp` | Map 28 (×2), Map 31, Map 34, Map 40 | 4 *(5 spans)* |
| 4 | `compression_dip` | Map 28, Map 32, Map 40 | 3 |
| 5 | `humpback_crest` | Map 26, Map 27, Map 30, Map 38, Map 40 | 5 |
| 6 | `crater_crossing` | Map 31, Map 40 | 2 |
| 7 | `pinch_chicane` | Map 35, Map 39 | 2 |
| 8 | `rhythm_doubles` | Map 28, Map 35 | 2 |
| 9 | `catwalk_overpass` | Map 29, Map 35, Map 37 | 3 |
| 10 | `barrier_hurdle` | Map 31, Map 35 | 2 |
| 11 | `wind_shear` | Map 35, Map 37 | 2 |
| 12 | `overhang_gate` | Map 33, Map 37 | 2 |
| 13 | `cave_mouth_jump` | Map 39 *(Expert signature)* | 1 |
| 14 | `banked_corkscrew` | Map 37 *(Expert 50 m skew drop shortcut)* | 1 |
| 15 | `delta_fan` | Map 27 | 1 |
| 16 | `bowl_arena` | Map 29 | 1 |
| 17 | `dune_sea` | Map 27 | 1 |
| 18 | `island_split` | Map 29 | 1 |
| 19 | `funnel_narrows` | Map 32, Map 40 | 2 |
| 20 | `fork_switchback_kickers` | Map 32 | 1 |
| 21 | `fork_furnace_meltwater` | Map 33 | 1 |
| 22 | `fork_glide_ladder` | Map 34 | 1 |
| 23 | `fork_silt_ribbon` | Map 32 | 1 |
| 24 | `fork_twin_gaps` | Map 39 | 1 |
| 25 | `fork_cavern_shelf` | Map 39 | 1 |
| 26 | `gravel_runoff` | Map 30, Map 40 | 2 |
| 27 | `magma_wall_bend` | Map 33, Map 40 | 2 |
| 28 | `gully_dropin` | Map 35, Map 39 | 2 |
| 29 | `split_grip_curve` | Map 30, Map 34 *(glacier, sharp left corner)*, Map 38 *(glacier, sharp left corner)* | 3 |
| 30 | `chicane_apron` | Map 30, Map 38 | 2 |
| 31 | `thermal_stream` | Map 33, Map 40 | 2 |
| 32 | `rim_road` | Map 38, Map 40 | 2 |
| 33 | `ice_bridge` | Map 38 | 1 |
| 34 | `rock_bridge_pair` | Map 36, Map 40 | 2 |
| 35 | `ion_conduit` | Map 26, Map 31, Map 36, Map 40 | 4 |
| 36 | `obsidian_trench` | Map 36, Map 40 | 2 |
| 37 | `ring_gates` | Map 31, Map 36, Map 40 | 3 |
| 38 | `lunar_craters` | Map 26, Map 36 | 2 |

---

## 7. Execution Plan (3 Packs of 5 Maps)

Implement from scratch, build (`npm run build`), headlessly verify, commit, and push **one pack at a time**:

| Pack | Maps Included | Key Headless & Gameplay Verification Checks |
| :--- | :--- | :--- |
| **Pack 1 — Flowing Circuits & Airtime** | `Map 26` (Astral Basin Loop), `Map 27` (Mirage Delta), `Map 28` (Alpine Ski Jump), `Map 30` (Redrock Apex GP), `Map 31` (Obsidian Conduit) | `>= 65°/km` curvature & `65–145 m` elevation on P2P maps; loop closure + `28 m` elevation + `humpback_crest` on 26; `42 m` Suzuka Figure-8 overpass + inside-hairpin checkpoint on 30; **Map 28:** non-flaring runs survive both `kicker_ramp` hills without wrecking; **Map 31:** `ion_conduit` → `kicker_ramp` gives `1.8–3.0 s` air at `340–500 km/h`; calibrate Gold medals from headless runs. |
| **Pack 2 — Arenas, Balanced Forks & Hazards** | `Map 29` (Sunburst Mesa), `Map 32` (Twin-Valley Crossroads), `Map 33` (Caldera Thermal Loop), `Map 34` (Black-Ice Descent), `Map 35` (Tempest Gorge) | Built `cp.distance` verified `>= 80 m` outside all forks on 32, 33, 34; 4-mod parity verified on all 4 forks; **Map 29:** bent approaches into `island_split` & `bowl_arena`; **Map 33:** `36 m` elevation + `stepped_cascade`, corner-set `< 230 km/h` `overhang_gate`, full 5-station `180°` `magma_wall_bend`; **Map 34:** sharp `105–115°` left `split_grip_curve` verified so icy inside washes into outer right wall while grippy outer basalt clears cleanly + `cliff_shelf` (`y = -58`) passes `48 m` above lower valley (`y = -106`) with working drop shortcut; **Map 35:** `85 m` curved gorge with `pinch_chicane` + `85°` bend *between* `catwalk_overpass` and `barrier_hurdle`. |
| **Pack 3 — Expert Showcase & 40th Finale** | `Map 36` (Eclipse Monolith), `Map 37` (Helix Drop Sanctuary), `Map 38` (Frostbite Razor Loop), `Map 39` (Abyssal Needle), `Map 40` (Supernova Crucible) | **Maps 36 & 40:** `ion_conduit` → `+5.5 m` `jump_lip` → `88–92 m` `void_gap` clears cleanly from a `0 km/h` checkpoint respawn (`>= 600 m` back); **Map 37:** `28°`-skewed `50 m` drop onto `20 m` lower `bridge_deck` + curved 2nd half + corner-set `overhang_gate`; **Map 38:** `190 m` collinear straight collars on both ends of `13 m` `ice_bridge` (`0.0°` bend on bridge!), sharp `105–115°` left `split_grip_curve` after runway verified so icy inside slams into outer right wall while grippy outer basalt clears cleanly, `34 m` elevation + `humpback_crest`; **Map 39:** Fork-1 & Fork-2 CPs verified past merges + `170°` hairpin `160 m` before `cave_mouth_jump` (`225–260 km/h`); **Map 40:** descending `-52 m` `spiral_helix` (`y: -60 → -112`) shortcut works cleanly; update `docs/terrain-elements-catalog.md`. |
