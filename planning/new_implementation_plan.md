# Podmania — 35-Map Expansion Implementation Plan (Maps 26–60 → 60 Total)

## Goal Description

Expand Podmania's playable roster from **25 maps to 60 maps** by creating **35 new, thematic, single-identity maps** (`src/maps/map26_*.ts` – `src/maps/map60_*.ts`) all at once, bringing every difficulty tier to **exactly 15 playable maps**:

| Difficulty Tier | Existing Base Maps | New Maps Added | Final Total | New 3-Lap Loops (With Fork / Pure) |
| :--- | :---: | :---: | :---: | :---: |
| **Easy** | 6 | **+9** (`Maps 26–34`) | **15** | 2 *(0 fork / 2 pure)* |
| **Medium** | 7 | **+8** (`Maps 35–42`) | **15** | 2 *(1 fork / 1 pure Fig-8)* |
| **Hard** | 6 | **+9** (`Maps 43–51`) | **15** | 2 *(2 fork / 0 pure)* |
| **Expert** | 6 | **+9** (`Maps 52–60`) | **15** | 2 *(1 fork / 1 pure)* |
| **Total** | **25** | **+35** | **60** | **8 *(4 fork / 4 pure)*** |

### Core Design Pillars (Synthesizing Prior Plan, All 3 Reviews & Current Codebase)
1. **Zero Base-Map Regressions:** Never modify `map1_*.ts` – `map25_*.ts`, physics constants, or core scoring formulas.
2. **One Cohesive Identity per Map (No Kitchen-Sink Spam):** Applying the #1 consensus from [review_1.md](file:///c:/Users/Admin/Projekty/podmania/planning/review_1.md), [review_2.md](file:///c:/Users/Admin/Projekty/podmania/planning/review_2.md), and [review_3.md](file:///c:/Users/Admin/Projekty/podmania/planning/review_3.md), having 35 new maps lets every non-marathon track focus on **1 clear Trackmania-style identity** with **1–3 complementary new elements** (never 6–9 unrelated gimmicks).
3. **100% Active New-Element Coverage at `>= 2×` Across Maps 26–60:** Accounting for all changes since [inital_plan.md](file:///c:/Users/Admin/Projekty/podmania/planning/inital_plan.md) (removal of `fork_furnace_meltwater`, overhaul of the 4 mod-vs-stock forks, addition of 3 direct mod-vs-mod forks and 3 risk-reward forks), **every single one of the 39 active new elements** (13 terrain/track, 5 wide-track, 10 split-route forks, 8 technique, 3 Starlight signature) plus **all 5 fork sub-features** (`fork_mouth`, `kicker_rollers`, `vent_floor`, `glide_valley`, `gap_ramp`) and **both upgraded `crosswind_zone` directions (`windDir: 1` & `-1`) + cooling `asymmetric_fork`** appears on **at least 2 distinct maps**.
4. **Short, High-Replay Trackmania Envelopes:**
   - **Point-to-Point Sprints (26 maps):** **`2.55–3.25 km`** (`~26–36 s` Gold), matching the original 25 maps' `2.5–3.1 km` (`27–39 s`) sweet spot for high-frequency PB hunting, with a real driving decision within the first `3–5 s`.
   - **3-Lap Circuits (8 maps):** **`1.90–2.20 km/lap`** (`~22–26.5 s/lap` → **`67–80 s` total Gold**), matching original Maps 7, 11, and 17 (`67–76 s`) and maximizing `10 s` per-lap Nitro/Coolant tank synergy.
   - **Sole Ceremonial Marathon (Map 60):** **`~11.6 km`** (`~136 s` Gold), echoing Maps 19 and 25 (`142 s`) with evenly spaced checkpoints (~10–12 s apart) and zero late-run 1-meter insta-wreck traps.
5. **Exactly 2 Engine-Verified Drop Shortcuts (Gold Tuned Without Shortcuts):**
   - **Drop Shortcut #1 — Jump-with-a-Gap Drop** on Hard **Map 50 (*Cloudleap Chasm*)**.
   - **Drop Shortcut #2 — Corkscrew Inner-Edge Drop** on Expert **Map 53 (*Helix Drop Sanctuary*)**.
   - On both maps, **Gold (3 stars)** is calibrated to a **very good standard non-shortcut time**, while the shortcut rewards bold leaderboard hunters with `~2.5–3.5 s` saved via pure aim-and-flare precision.
6. **Fun-Factor Loop Fork Allocation (4 of 8 New Loops With a Fork):**
   - **4 Pure Loops** keep uninterrupted flow/drift/3D-overpass circuits alive (Maps 26, 30, 35, 52).
   - **4 Fork Loops** turn 3-lap racing into live per-lap strategy — risk-reward hull calls on Laps 1–3 (`fork_gauntlet_bypass` on Map 36, `fork_abyss_shortcut` on Map 54) and `10 s` per-lap tank duels (`fork_climb_furnace` on Map 43, `fork_glide_switchback` on Map 44).
7. **Scope Guardrails:** No author medals (stick to 3-star Bronze/Silver/Gold), no ghosts, build all 35 maps in one complete release, and keep `bronze / gold` ratios consistent by tier (`Easy 2.35×`, `Medium 2.45×`, `Hard 2.55×`, `Expert 2.65×`; `Silver ~1.16×`) so `Scoring.ts` weights all 60 maps fairly on the Global Leaderboard.

---

## User Review Required

> [!IMPORTANT]
> **Firestore Rules Cap (`firebase/firestore.rules`):** Line 18 of [firestore.rules](file:///c:/Users/Admin/Projekty/podmania/firebase/firestore.rules#L18) currently enforces `entry.maps.size() <= 50;`. With **60 playable maps**, any player completing more than 50 maps would have cloud leaderboard writes rejected unless we bump this cap (proposed: `<= 100`). Note that changing `firebase/firestore.rules` in git also requires deploying the updated rules to Firebase (`firebase deploy --only firestore:rules`) before players pass 50 completed maps.

> [!WARNING]
> **Firestore Single-Document Index Ceiling (Heads-Up from Review 3):** All leaderboard entries currently live in one document (`podmania_leaderboard/all`, ~8 index entries per completed map per player against Firestore's 40,000 index-entry document limit — roughly ~80–85 players who complete all 60 maps unless index exemptions are configured in Firebase Console). Per scope, this plan only bumps `entry.maps.size() <= 100` in `firestore.rules` and does **not** refactor `LeaderboardService.ts`, but flagging it here so you can add a field-index exemption or schedule a schema split if player volume approaches that threshold.

> [!NOTE]
> **Key Design Decisions to Confirm Before Implementation:**
> 1. **Loop Fork Count (4 of 8 new loops):** Maps 36 (`fork_gauntlet_bypass`), 43 (`fork_climb_furnace`), 44 (`fork_glide_switchback`), and 54 (`fork_abyss_shortcut`) include 1 fork each; Maps 26, 30, 35 (Suzuka Fig-8), and 52 (Frostbite Razor) have no forks. (Combined with the 4 base loops, that yields 4 fork loops out of 12 total circuits.)
> 2. **Drop Shortcuts (2 total):** Map 50 (*Cloudleap Chasm*, Hard `skyway`, Jump-with-a-Gap drop) and Map 53 (*Helix Drop Sanctuary*, Expert `skyway`, Corkscrew mid-spiral drop). Both are visually telegraphed by the gleaming lower viaduct below, require hitting an active alignment window, and calibrate Gold (3 stars) strictly to the non-shortcut standard route.
> 3. **Forbidden Classic Terrains:** Preserving the guardrail from [inital_plan.md](file:///c:/Users/Admin/Projekty/podmania/planning/inital_plan.md) — `silt_trench`, `funnel_squeeze`, and `double_apex` are completely excluded from Maps 26–60.

---

## Engineering & Physics Guardrails (Codebase-Verified)

All 35 maps follow strict rules verified directly against [TrackBuilder.ts](file:///c:/Users/Admin/Projekty/podmania/src/world/TrackBuilder.ts), [PodPhysics.ts](file:///c:/Users/Admin/Projekty/podmania/src/pod/PodPhysics.ts), [PodConfig.ts](file:///c:/Users/Admin/Projekty/podmania/src/pod/PodConfig.ts), [CheckpointSystem.ts](file:///c:/Users/Admin/Projekty/podmania/src/world/CheckpointSystem.ts), and [ChaseCamera.ts](file:///c:/Users/Admin/Projekty/podmania/src/world/ChaseCamera.ts):

1. **Curvature, Flow & Elevation:**
   - P2P maps target **`65–105°/km`** cumulative heading change and **`45–135 m`** elevation relief (no flat straight drag strips; reserve pure straights strictly for sightline approaches into `ice_bridge`, `cave_mouth_jump`, `precision_gate`, `rock_bridge_pair`, and `void_gap` lips).
   - Start with an engaging turn/feature within the first **`100–160 m` (`3–5 s`)** — never waste `240–800 m` of dead straight before the first decision.
   - Curve linear elements (`ion_conduit`, `thermal_stream`, `crosswind_zone`, `kicker_rollers`, `dune_sea`, `lunar_craters`) at `4–12°`/station so dual-turbine differential steering matters throughout.
   - Enter all wide elements (`delta_fan`, `dune_sea`, `island_split`, `bowl_arena`, `funnel_narrows`, `precision_gate`) out of a sweeping bend with explicit non-zero `entryOffsetFrac` / `exitOffsetFrac` (`±0.30–0.35` on Easy, `±0.45–0.55` on Medium–Expert).
2. **Fork Placement & Loop-Fork Safety:**
   - In [TrackBuilder.ts](file:///c:/Users/Admin/Projekty/podmania/src/world/TrackBuilder.ts#L905-L944), forks work natively on closed loops (`isLoop: true`) provided `3 <= fork.fromStation < fork.toStation <= stations.length - 4` (never crossing station 0 / Start-Finish).
   - First and last stations of both main & branch use `fork_mouth`, separated `25–30 m` laterally at split/merge.
   - **Never place a checkpoint inside a fork.** Place the preceding checkpoint `~100–120 m` before `fromStation` and the post-fork checkpoint **at least 2 stations (`>= 200 m`) after `toStation`**, verified in headless tests that built `cp.distance` is `>= 80 m` past the merge slice.
   - Keep `fork_mouth` routes separated from non-fork loop legs by `>= 120 m` laterally so `markForkPartner` only pairs the intended main/branch partners.
3. **Front-Loaded Must-Survive Gates & Reaction Sightlines (`>= 1.5 s`):**
   - **At most 1 hard pass/fail binary gate per sprint map**, placed early (**Sector 1**, first `8–13 s`) for cheap resets.
   - **`overhang_gate` (Maps 48 & 53, P2P Sector 1 only — NEVER on loops or in final sectors!):** Because Stock thrust (`46.5 m/s²`) passes `230 km/h` in `3–12 m` after any corner, `overhang_gate` is explicitly treated as a **visible lift-to-thread gate** with a **`>= 150 m` clear forward sightline** (`~1.5–1.8 s`) from the preceding bend exit so first-time drivers read the orange lip beacons and lift smoothly.
   - **`cave_mouth_jump` (Maps 55 & 56, Expert Sector 1 only):** Ramp lip sits `66 m` past `featSpanStart` (`34 m` marked flat + `32 m` concave `+4.5 m` ramp). By our 120 Hz standstill acceleration integration (`PodConfig.ts`), `0 km/h` reaches `260 km/h` at `80 m` flat (`~255–265 km/h` at `~100 m` factoring the `+4.5 m` climb). Therefore, place the pre-jump checkpoint **`~35 m` before `featSpanStart` (`~101 m` before the ramp lip)** after a **`140 m` straight sightline**: live runs get `~1.7 s` sightline to feather into `245–265 km/h`, and checkpoint respawns hit the sweet spot at full throttle with **zero soft-lock**!
   - **`precision_gate` (`6.2 m` slim throat, Maps 47 & 57, Hard/Expert Sector 1 only):** Always precede with a **`190–200 m` well-lit straight sighting corridor** (`~1.8 s` at `400 km/h`) — never straight out of pitch-dark `obsidian_trench`. Follow with a clean `130–150 m` exhale before the next turn.
   - **`ice_bridge` (`13 m` wide, `0.38×` grip, Maps 45 & 52):** Always bracket both entry and exit with **2 collinear straight `normal` stations (`180–190 m` total)** so Catmull-Rom curvature across the entire ice span is strictly `0.0°`.
   - **`humpback_crest` (`5.6 m` blind crest):** Because [ChaseCamera.ts](file:///c:/Users/Admin/Projekty/podmania/src/world/ChaseCamera.ts#L44-L56) pitches upward climbing a crest, always leave **`>= 150–170 m` of wide visible catch-zone** after every `humpback_crest` before any chicane or hairpin.
   - **`split_grip_curve` (Strictly Glacier-Only — Maps 45, 52, 59):** Flat (`bankingDeg: 0`), `36–38 m` wide, sharp **`105–115°` left-hand corner (`R ≈ 135–145 m`, 5 stations)** entered at `390–440 km/h`, preceded by a `>= 180 m` settling runout and followed by a `120 m` walled chute so riding the `1.90×` outer right basalt lane is essential while hugging the `0.10×` icy inside washes into the outer right wall.
   - **Easy `kicker_ramp` No-Flare Survivability (Map 28):** Progressive catch slope (`y: -14 m → -28 m → -26 m` over 3 wide `44–46 m` stations) ensures non-flaring beginners survive both ski jumps cleanly while flaring pros chain `620+ km/h` boosts.
   - **Soft-Lock-Free `void_gap`:** `+5.5 m` `jump_lip` (or `gap_ramp`), `voidGapLengthM <= 88–90 m` on main track, `-18 to -22 m` `landing_slope`, and `>= 450–550 m` downhill-assisted run-up after the preceding checkpoint (`300 m` flat already hits `369 km/h`).
4. **Overpass & Ceiling Safety:**
   - Maintain **`>= 38–46 m` vertical clearance** at all crossings, keep lower crossed `wallHeight <= 16–18 m` (or `bridge_deck`), and **NEVER** cross over any ceilinged feature (`cave`, `stalactite_corridor`, `overhang_gate`, `cave_mouth_jump`) since `sampleCeilingLocal(x, z)` is 2D.
5. **Determinism & Calibration:**
   - Zero `Math.random()` anywhere (all terrain hazards are deterministic by track distance).
   - Set all 35 `medalsMs` via headless 120 Hz autopilot + flare calibration (`Silver ≈ 1.15–1.18× Gold`, `Bronze ≈ 2.35×` Easy / `2.45×` Medium / `2.55×` Hard / `2.65×` Expert), with Gold set to a crisp, very good non-shortcut run.

---

## Drop Shortcut Ballistics & `isAboveLowerTrack` Specification (2 Shortcuts)

In [PodPhysics.ts](file:///c:/Users/Admin/Projekty/podmania/src/pod/PodPhysics.ts#L719-L736), an airborne pod dropping off an open edge or void gap triggers `fellOffSection` once `s.pos.y < nearestSlice.center.y - 14.0` (off-edge) or `-20.0` (void gap). From that height downward until `findNearestSliceIndex` locks onto the lower deck, the pod survives **if and only if** `track.isAboveLowerTrack(pos.x, pos.y, pos.z, nearestSlice)` returns `true` (`lat <= lowerCanyonWidth * 0.5 + 4`, `lowerY <= upperY - 8`). Both shortcuts are engineered around this exact 120 Hz boundary:

```mermaid
flowchart LR
  subgraph S1["Drop Shortcut #1 — Map 50: Cloudleap Chasm (Hard, Skyway)"]
    A1["gap_ramp (+2.8m, 8° lip, y=0)"] -->|"Straight 0° (Standard)"| B1["88m void_gap → upper landing_slope (y=-12) → 210° cliff_shelf switchback → lower deck (y=-46)"]
    A1 -->|"Aim ~18° right across void"| C1["y > -14m for 1.86s (~199m out, lat +61m) → enters directly over 34m lower bridge_deck (y=-46) → touchdown at 2.60s (~278m, flare boost, ~2.5-3.2s saved)"]
  end
  subgraph S2["Drop Shortcut #2 — Map 53: Helix Drop Sanctuary (Expert, Skyway)"]
    A2["banked_corkscrew (-26°, y=-12 → -32 at 200°)"] -->|"Full 360° + lower S-ramp (Standard)"| B2["Exit corkscrew (y=-60) → 180m ramp → 22m lower bridge_deck (y=-72)"]
    A2 -->|"Drop off inner edge at ~200° window"| C2["y > -46m (-14m rel) for 0.86s (~78m chord) → directly above co-aligned 22m lower bridge_deck (y=-72) → touchdown at 1.57s (~142m, flare boost, ~2.5-3.5s saved)"]
  end
```

| Shortcut | Map & Tier | Drop Geometry | Upper → Lower `Δy` | Alignment Window | Est. Time Saved | Gold Medal Target |
| :---: | :--- | :--- | :---: | :--- | :---: | :--- |
| **#1** | **Map 50** — *Cloudleap Chasm* (Hard, `skyway`) | Jump-with-a-Gap (`gap_ramp` + `88 m` `void_gap`) | `0 → -46 m` (`46 m` drop) | Aim `16–20°` right off lip; crosses `-14 m` threshold at `~199 m` directly over `34 m`-wide lower `bridge_deck` (`lat ±21 m` valid), touchdown `~278 m` | **`~2.5–3.2 s`** | Calibrated to **standard non-shortcut route** (`~33.5 s`) |
| **#2** | **Map 53** — *Helix Drop Sanctuary* (Expert, `skyway`) | Mid-spiral inner edge of `banked_corkscrew` (`~200°` mark) | `-32 → -72 m` (`40 m` drop) | Drive first `~200°` of corkscrew, drop inner edge along chord `<= 15°` of `22 m`-wide lower `bridge_deck`; crosses `-14 m` rel at `~78 m` already over lower deck, touchdown `~142 m` | **`~2.5–3.5 s`** | Calibrated to **standard full-corkscrew route** (`~34.0 s`) |

Both maps place **zero checkpoints** between the pre-feature checkpoint (`>= 120 m` before upper drop-off) and the post-landing checkpoint (`>= 130 m` past the lower touchdown zone), and visually frame the gleaming lower viaduct from the upper approach so players can discover and master the drop organically.

---

## 60-Map Biome Balance & 39/39 Active New-Element Coverage Matrix (`>= 2×` Guaranteed)

### Biome Distribution (25 Base + 35 New = 60 Total)
| Biome | Base (1–25) | New (26–60) | **Final Total (60)** | Easy / Med / Hard / Expert (Final) |
| :--- | :---: | :---: | :---: | :---: |
| **`starlight`** | 2 | **+7** | **9** | 1 / 1 / 4 / 3 |
| **`glacier`** | 4 | **+5** | **9** | 3 / 2 / 1 / 3 |
| **`volcanic`** | 4 | **+5** | **9** | 1 / 2 / 4 / 2 |
| **`badlands`** | 3 | **+6** | **9** | 1 / 3 / 3 / 2 |
| **`desert`** | 4 | **+4** | **8** | 4 / 2 / 1 / 1 |
| **`desert_geode`** | 3 | **+5** | **8** | 3 / 3 / 1 / 1 |
| **`skyway`** | 5 | **+3** | **8** | 2 / 2 / 1 / 3 |
| **Total** | **25** | **+35** | **60** | **15 / 15 / 15 / 15** |

### Complete Active New-Element Coverage Matrix (Every Element `>= 2` Maps)

| # | Element ID | Category | Appears On Maps (Maps 26–60) | Distinct Maps |
| :-: | :--- | :--- | :--- | :-: |
| 1 | `cliff_shelf` | Terrain/Track | Map 41, Map 50 *(+ inside `fork_cavern_shelf` on Maps 55, 60)* | **2** *(4 incl. forks)* |
| 2 | `ice_sheet` | Terrain/Track | Map 30 *(Easy loop)*, Map 45 *(Hard)*, Map 52 *(Expert loop)* | **3** |
| 3 | `kicker_ramp` | Terrain/Track | Map 28 *(×2 no-flare safe)*, Map 37 *(Med)*, Map 60 *(Marathon)* | **3** *(4 spans)* |
| 4 | `compression_dip` | Terrain/Track | Map 28 *(Easy)*, Map 31 *(Easy)* | **2** |
| 5 | `humpback_crest` | Terrain/Track | Map 30, Map 31, Map 35, Map 52, Map 53 | **5** |
| 6 | `crater_crossing` | Terrain/Track | Map 31 *(Easy)*, Map 33 *(Easy)*, Map 60 *(Marathon)* | **3** |
| 7 | `pinch_chicane` | Terrain/Track | Map 36 *(Med loop)*, Map 46 *(Hard)* | **2** |
| 8 | `barrier_hurdle` | Terrain/Track | Map 42 *(Med)*, Map 58 *(Expert)*, Map 60 *(Marathon)* *(+ inside `fork_gauntlet_bypass` on 36, 46)* | **3** *(5 incl. forks)* |
| 9 | `debris_field_slalom` | Terrain/Track | Map 42 *(Med)*, Map 51 *(Hard)*, Map 60 *(Marathon)* | **3** |
| 10 | `overhang_gate` | Terrain/Track | Map 48 *(Hard Sec 1)*, Map 53 *(Expert Sec 1)* — *P2P early only!* | **2** |
| 11 | `precision_gate` | Terrain/Track *(Hard/Exp)* | Map 47 *(Hard Sec 1, 200 m lit)*, Map 57 *(Expert Sec 1, 200 m lit)* | **2** |
| 12 | `cave_mouth_jump` | Terrain/Track *(Expert)* | Map 55 *(Expert Sec 1, badlands)*, Map 56 *(Expert Sec 1, desert)* | **2** |
| 13 | `banked_corkscrew` | Terrain/Track | Map 48 *(Hard full spiral)*, Map 53 *(Expert Drop Shortcut #2)* | **2** |
| 14 | `delta_fan` | Wide-Track *(offset)* | Map 27 *(Easy ±0.35)*, Map 38 *(Med ±0.50)* | **2** |
| 15 | `bowl_arena` | Wide-Track *(offset)* | Map 29 *(Easy ±0.35)*, Map 50 *(Hard ±0.55)* | **2** |
| 16 | `dune_sea` | Wide-Track *(offset)* | Map 27 *(Easy ±0.30)*, Map 39 *(Med -0.50/+0.45)* | **2** |
| 17 | `island_split` | Wide-Track *(offset)* | Map 29 *(Easy ±0.35)*, Map 38 *(Med ±0.50)* | **2** |
| 18 | `funnel_narrows` | Wide-Track *(offset)* | Map 38 *(Med -0.50/+0.55)*, Map 49 *(Hard +0.50/-0.55)*, Map 60 *(Marathon)* | **3** |
| 19 | `fork_switchback_kickers` | Fork *(Mod vs Stock)* | Map 34 *(Easy)*, Map 39 *(Med)* | **2** |
| 20 | `fork_glide_ladder` | Fork *(Mod vs Stock)* | Map 33 *(Easy)*, Map 59 *(Expert)* | **2** |
| 21 | `fork_twin_gaps` | Fork *(Mod vs Stock)* | Map 56 *(Expert)*, Map 60 *(Marathon Sec 2)* | **2** |
| 22 | `fork_cavern_shelf` | Fork *(Mod vs Stock)* | Map 55 *(Expert)*, Map 60 *(Marathon Sec 1)* | **2** |
| 23 | `fork_climb_furnace` | Fork *(Mod vs Mod)* | Map 40 *(Med)*, Map 43 *(Hard 3-Lap Loop!)* | **2** |
| 24 | `fork_thermal_glide` | Fork *(Mod vs Mod)* | Map 49 *(Hard)*, Map 57 *(Expert)* | **2** |
| 25 | `fork_glide_switchback` | Fork *(Mod vs Mod)* | Map 41 *(Med)*, Map 44 *(Hard 3-Lap Loop!)* | **2** |
| 26 | `fork_abyss_shortcut` | Fork *(Risk-Reward)* | Map 54 *(Expert 3-Lap Loop!)*, Map 60 *(Marathon Sec 3)* | **2** |
| 27 | `fork_gauntlet_bypass` | Fork *(Risk-Reward)* | Map 36 *(Med 3-Lap Loop!)*, Map 46 *(Hard)* | **2** |
| 28 | `fork_hazard_cut` | Fork *(Risk-Reward)* | Map 51 *(Hard)*, Map 58 *(Expert)* | **2** |
| 29 | `magma_wall_bend` | Technique *(volcanic)* | Map 40 *(Med 105°)*, Map 43 *(Hard loop 150°)*, Map 58 *(Expert 140°)* | **3** |
| 30 | `gully_dropin` | Technique | Map 40 *(Med)*, Map 56 *(Expert)* *(+ inside `fork_hazard_cut` on 51, 58)* | **2** *(4 incl. forks)* |
| 31 | `split_grip_curve` | Technique *(glacier-only)* | Map 45 *(Hard 105° L)*, Map 52 *(Expert loop 110° L)*, Map 59 *(Expert 115° L)* | **3** |
| 32 | `chicane_apron` | Technique | Map 35 *(Med Fig-8 loop)*, Map 51 *(Hard)*, Map 54 *(Expert loop)* | **3** |
| 33 | `thermal_stream` | Technique *(volcanic)* | Map 32 *(Easy ×2)*, Map 43 *(Hard loop)* | **2** *(3 spans)* |
| 34 | `rim_road` | Technique | Map 49 *(Hard)*, Map 52 *(Expert loop)*, Map 60 *(Marathon)* | **3** |
| 35 | `ice_bridge` | Technique *(glacier)* | Map 45 *(Hard)*, Map 52 *(Expert loop)* — *both dead-straight w/ 190 m collars* | **2** |
| 36 | `rock_bridge_pair` | Technique | Map 47 *(Hard 1,000 m)*, Map 59 *(Expert 980 m)* | **2** |
| 37 | `ion_conduit` | Starlight | Map 26 *(Easy loop)*, Map 37 *(Med 800 m)*, Map 44 *(Hard loop)*, Map 60 *(Marathon)* | **4** |
| 38 | `obsidian_trench` | Starlight | Map 37 *(Med)*, Map 44 *(Hard loop)*, Map 57 *(Expert)* | **3** |
| 39 | `lunar_craters` | Starlight | Map 26 *(Easy loop)*, Map 47 *(Hard)*, Map 60 *(Marathon)* | **3** |

- **5 Fork Sub-Features (`>= 2×`):** `fork_mouth` (19 maps), `kicker_rollers` (6 maps: standalone 28, 33 + forks 34, 39, 55, 60), `vent_floor` (6 maps: forks 40, 43, 49, 55, 57, 60), `glide_valley` (6 maps: forks 33, 41, 44, 49, 57, 59), `gap_ramp` (3 maps: standalone 50 + forks 56, 60).
- **Upgraded Classics (`>= 2×`):** `crosswind_zone` 3× length `windDir: 1` RIGHT (Maps 41, 46), `windDir: -1` LEFT (Maps 48, 60); `asymmetric_fork` cooling groove (Maps 32, 35, 60).
- **Forbidden Classic Terrains (`0×`):** `silt_trench` (0), `funnel_squeeze` (0), `double_apex` (0).

---

## Detailed Map-by-Map Design Blueprints (Maps 26–60)

> **Reading the Ordered Element Tables:** Every map lists every sequential segment from Start (`0 m`) to Finish (or Lap Closure for `isLoop: true`). Width = `canyonWidth` (`m`), Wall = `wallHeight` (`m`), Bank = `bankingDeg`, `Δy` = elevation trajectory (`y_start → y_end` in meters), `CP` = checkpoint station (`checkpoint: true`). Station spacing stays within `~85–125 m` unless explicitly specified for tight hairpins (`~55–70 m`).

---

### TIER 1: EASY (+9 Maps: Maps 26–34 → 15 Easy Total)
*Welcoming widths (`30–170 m`), gentle wide offsets (`±0.30–0.35`), zero instant-wreck gates, beginner-safe non-flare landings, consistent `Bronze ≈ 2.35× Gold` (`Silver ≈ 1.16× Gold`).*

---

#### Map 26 — Astral Basin Circuit
- **File / ID:** `src/maps/map26_astral_basin_loop.ts` | `id: 'map26_astral_basin_loop'`
- **Meta:** Easy • `starlight` • **3-Lap Loop (`isLoop: true, laps: 3`, CCW, Pure — No Fork)** • Crescent-Bean GP (`24 m` relief) • **1,960 m/lap** (5,880 m total) • **Target Medals:** Gold `69.0 s` (`23.0 s/lap`), Silver `80.0 s`, Bronze `162.0 s` (`2.35×`)
- **Identity & Best Mod:** *Starlight Ion Flow Circuit* — First Easy Starlight map; sweeping `500 km/h` induction rail feeding a high-banked U-trough and rim-surfing lunar crater infield. *(Best Mod: Stock / Nitro)*
- **Ordered Elements:**

| # | Element (`feature`) | Len (m) | Stns | Width / Wall (m) | Curve & Banking | Elevation `y` (m) | Special Params & Checkpoints |
| :-: | :--- | :---: | :---: | :---: | :--- | :---: | :--- |
| 1 | `finish_basin` → `normal` | 150 | 2 | `34 / 24` | Straight → `15° L`, `bank 4°` | `0 → +2` | Start/Finish at stn 0; immediate left entry |
| 2 | `ion_conduit` | 540 | 5 | `36 / 26` | Sweeping `55° L` arc, `bank 6°` | `+2 → +18` | `0%/s` heat; climbs onto crater ridge; **CP 1** on exit (`normal` stn, 100 m past rail) |
| 3 | `half_pipe` | 340 | 3 | `34 / 28` | `135° L` U-trough hairpin, `bank 14°` | `+18 → +22` | Carry high rail speed up curved walls; **CP 2** on exit (`normal`, 90 m) |
| 4 | `normal` *(downhill ramp)* | 170 | 2 | `36→56 / 26` | `35° R` kidney kink, `bank -8°` | `+22 → +4` | Smooth widening into crater basin |
| 5 | `lunar_craters` | 440 | 4 | `62 / 26` | Inward `70° R` then `45° L` S-arc, `bank 0°` | `+4 → -2` | Hard ejecta rims (`~435 km/h`) + micro-hop boosts; **CP 3** after 100 m taper to `36 m` |
| 6 | `normal` → `finish_basin` | 320 | 3 | `36→34 / 24` | `110° L` banked sweeper, `bank 10° → 0°` | `-2 → 0` | Clean closure onto Start/Finish (`CP 4` at stn `N-1`, 90 m before line) |

---

#### Map 27 — Mirage Delta Rally
- **File / ID:** `src/maps/map27_mirage_delta.ts` | `id: 'map27_mirage_delta'`
- **Meta:** Easy • `desert` • Point-to-Point • `~78°/km`, `56 m` drop • **2,720 m** • **Target Medals:** Gold `28.5 s`, Silver `33.0 s`, Bronze `67.0 s` (`2.35×`)
- **Identity & Best Mod:** *Wide-Open Braided Route Discovery* — Winding Baja canyon rally where curved entries and gentle off-center exits turn braided gravel channels and sweeping sand dunes into continuous line-reading. *(Best Mod: Stock)*
- **Ordered Elements:**

| # | Element (`feature`) | Len (m) | Stns | Width / Wall (m) | Curve & Banking | Elevation `y` (m) | Special Params & Checkpoints |
| :-: | :--- | :---: | :---: | :---: | :--- | :---: | :--- |
| 1 | `normal` → `rock_arch_sequence` | 340 | 4 | `32 / 24` | Immediate `40° R` bend, `bank -10°` | `0 → -14` | Sunlit arches angling diagonally into delta; **CP 1** at exit |
| 2 | `delta_fan` | 580 | 5 | `80→165→170→120 / 16` | Gentle `45° L` arc, `bank 0°` | `-14 → -22` | `entryOffsetFrac: -0.35`, `exitOffsetFrac: 0.35`; 6 gravel/silt braided lanes (`~455 km/h` gravel) |
| 3 | `normal` *(curved exit taper)* | 190 | 2 | `120→74→38 / 22` | `35° R` berm, `bank -10°` | `-22 → -26` | Smooth taper; **CP 2** at `38 m` |
| 4 | `water_ford` | 240 | 3 | `36 / 22` | `40° L` oasis curve, `bank 8°` | `-26 → -30` | Placed *before* dunes/finish so exit stays fast! Cools engines `-26%/s` |
| 5 | `dune_sea` | 560 | 5 | `130→160→125 / 14` | Sweeping `60°` S-bend, `bank 0°` | `-30 → -42` | `entryOffsetFrac: -0.30`, `exitOffsetFrac: 0.30`; firm snaking crests (`~435 km/h`) + flare hops |
| 6 | `normal` *(curved taper)* | 180 | 2 | `125→68→36 / 24` | `45° R` banked sweeper, `bank -12°` | `-42 → -48` | **CP 3** at `36 m` |
| 7 | `normal` *(desert berm sprint)* | 350 | 3 | `34 / 24` | `50° L` fast downhill sweeper, `bank 12°` | `-48 → -56` | High-speed `450+ km/h` sprint; **CP 4** before finish basin |
| 8 | `finish_basin` | 280 | 3 | `36 / 22` | `15° R` flat-out finish | `-56 → -56` | Fast sunlit canyon finish |

---

#### Map 28 — Alpine Ski Jump
- **File / ID:** `src/maps/map28_alpine_ski_jump.ts` | `id: 'map28_alpine_ski_jump'`
- **Meta:** Easy • `glacier` • Point-to-Point • `~72°/km`, `122 m` drop • **2,860 m** • **Target Medals:** Gold `27.5 s`, Silver `32.0 s`, Bronze `65.0 s` (`2.36×`)
- **Identity & Best Mod:** *Beginner-Safe Mountain Airtime* — Progressive no-flare-safe ski jumps paired with curving snowcross rollers and a compression gully: impossible for beginners to wreck on landings, `620+ km/h` ceiling with flares. *(Best Mod: Stock)*
- **Ordered Elements:**

| # | Element (`feature`) | Len (m) | Stns | Width / Wall (m) | Curve & Banking | Elevation `y` (m) | Special Params & Checkpoints |
| :-: | :--- | :---: | :---: | :---: | :--- | :---: | :--- |
| 1 | `normal` *(summit S-chute)* | 320 | 3 | `32→36 / 26` | `45° L` then straighten onto lip, `bank 10°→0°` | `0 → -16` | Immediate downhill flow aligning straight for jump 1 |
| 2 | `kicker_ramp` *(Jump #1 — No-Flare Safe)* | 380 | 4 | `44 / 32` | Dead-straight sightline, `bank 0°` | `-16 → -30 → -56 → -80` | Progressive beginner catch (`-14 → -26 → -24 m`); blue 20 m markers; **CP 1** on 120 m runout (`y = -84`) |
| 3 | `normal` → `kicker_rollers` | 560 | 5 | `34 / 26` | `50° R` berm into `30° L` curving roller valley, `bank -10°→4°` | `-84 → -88` | 120 m turn + 440 m `kicker_rollers` (`1.6 m` lips every 210 m); **CP 2** on exit |
| 4 | `normal` → `compression_dip` | 350 | 4 | `34 / 26` | `65° L` glacial berm (`200 m`, `bank 14°`) → straight `compression_dip` (`150 m`, level) | `-88 → -90` | Smooth `12 m` V-gully compression & rim hop; **CP 3** after exit (`100 m` runout) |
| 5 | `kicker_ramp` *(Jump #2 — Stadium Finale)* | 400 | 4 | `46 / 32` | Straight launch, `bank 0°` | `-90 → -102 → -114 → -122` | Gentle `-12 → -12 → -8 m` Easy stadium catch; zero non-flare wreck |
| 6 | `normal` → `finish_basin` | 350 | 3 | `40→36 / 24` | `35° R` sweeping alpine stadium curve, `bank -8°` | `-122 → -122` | **CP 4** entering basin; exhilarating boosted finish |

---

#### Map 29 — Sunburst Mesa Arena
- **File / ID:** `src/maps/map29_sunburst_mesa.ts` | `id: 'map29_sunburst_mesa'`
- **Meta:** Easy • `desert_geode` • Point-to-Point • `~82°/km`, `58 m` drop • **2,780 m** • **Target Medals:** Gold `29.0 s`, Silver `33.5 s`, Bronze `68.0 s` (`2.34×`)
- **Identity & Best Mod:** *Crystal Route-Choice Arenas* — Two clean wide-track decision arenas entered off canyon bends where the braver line (spire-topped mesa / tight outer rim vs boulder bowl) saves `~0.4–0.8 s`. *(Best Mod: Stock)*
- **Ordered Elements:**

| # | Element (`feature`) | Len (m) | Stns | Width / Wall (m) | Curve & Banking | Elevation `y` (m) | Special Params & Checkpoints |
| :-: | :--- | :---: | :---: | :---: | :--- | :---: | :--- |
| 1 | `normal` → `cave` | 440 | 5 | `32→30 / 28` | `45° R` downhill geode cavern, `bank -10°` | `0 → -16` | Crystal tunnel opening onto canyon overlook; **CP 1** at cave exit |
| 2 | `normal` *(lead-in bend)* | 180 | 2 | `34→52 / 24` | `35° L` bend, `bank 8°` | `-16 → -20` | Sets up diagonal off-center entry into mesa |
| 3 | `island_split` | 450 | 4 | `100→160→160→100 / 16` | Gentle `20° R` arc, `bank 0°` | `-20 → -30` | `entryOffsetFrac: 0.35`, `exitOffsetFrac: -0.35`; central `9 m` ramp mesa w/ jagged crystal spires vs wide clear side channels |
| 4 | `normal` *(banked S-connector)* | 340 | 3 | `72→36 / 26` | `55° R` banked bend (`bank -12°`) → `35° L` lead-in kink (`bank 8°`) | `-30 → -38` | **CP 2** mid-connector; prevents straight-lining into bowl |
| 5 | `bowl_arena` | 460 | 4 | `64 base (auto-flared) / 22` | Straight centerline entered off `35° L` kink | `-38 → -44` | `entryOffsetFrac: -0.35`, `exitOffsetFrac: 0.35`; NO checkpoint inside; `11.5 m` high-grip (`1.48×`) outer rims vs `10 m`-deep boulder slalom |
| 6 | `normal` *(geode sweeper)* | 530 | 5 | `36→34 / 24` | `65° R` then `45° L` flowing downhill berms, `bank -12°/+10°` | `-44 → -58` | **CP 3** at 120 m past bowl exit; **CP 4** before final sweeper |
| 7 | `finish_basin` | 380 | 3 | `36 / 22` | `20° L` flat-out geode finish | `-58 → -58` | Wide crystal canyon finish |

---

#### Map 30 — Frosted Tarn Circuit
- **File / ID:** `src/maps/map30_frosted_tarn_loop.ts` | `id: 'map30_frosted_tarn_loop'`
- **Meta:** Easy • `glacier` • **3-Lap Loop (`isLoop: true, laps: 3`, CW, Pure — No Fork)** • Kidney-Oval GP (`26 m` relief) • **1,920 m/lap** (5,760 m total) • **Target Medals:** Gold `67.0 s` (`22.3 s/lap`), Silver `77.0 s`, Bronze `158.0 s` (`2.36×`)
- **Identity & Best Mod:** *Forgiving Black-Ice Drift Circuit* — Safe, wide (`48–50 m`) Easy introduction to black-ice (`0.35×` grip, `441 km/h`) drift steering, paired with a visible-runout mid-lap `humpback_crest` airtime crest. *(Best Mod: Stock / Nitro)*
- **Ordered Elements:**

| # | Element (`feature`) | Len (m) | Stns | Width / Wall (m) | Curve & Banking | Elevation `y` (m) | Special Params & Checkpoints |
| :-: | :--- | :---: | :---: | :---: | :--- | :---: | :--- |
| 1 | `finish_basin` → `normal` | 150 | 2 | `36 / 22` | Straight → `20° R`, `bank -6°` | `0 → -4` | Start/Finish at stn 0; smooth downhill launch |
| 2 | `ice_sheet` *(Lake Turn #1)* | 380 | 4 | `48 / 22` | Sweeping `115° R` black-ice lake, `bank -6°` | `-4 → -12` | Wide forgiving `0.35×`-grip drift introduction (`~441 km/h`); **CP 1** on exit (`normal`, 100 m) |
| 3 | `normal` → `water_ford` | 300 | 3 | `38 / 24` | `45° L` climbing meltwater S-kink, `bank 8°` | `-12 → +6` | High-grip snow + shallow meltwater climbing onto ridge |
| 4 | `humpback_crest` | 165 | 2 | `38 / 24` | Straight crest over ridge peak, `bank 0°` | `+6 → +14 → +6` | `5.6 m` floaty per-lap flare jump! |
| 5 | `normal` *(visible catch runout)* | 200 | 2 | `40 / 24` | Straight `170 m` wide landing runout → `25° R` | `+6 → -6` | Zero blind-crest crash risk; **CP 2** at end of runout |
| 6 | `ice_sheet` *(Lake Turn #2)* | 380 | 4 | `50 / 22` | Sweeping `135° R` wide glacial bowl, `bank -8°` | `-6 → -4` | Second, slightly tighter black-ice drift teaching early turn-in; **CP 3** on exit |
| 7 | `normal` → `finish_basin` | 345 | 3 | `38→36 / 22` | `65° R` banked snow berm climbing to line, `bank -10°→0°` | `-4 → 0` | **CP 4** at stn `N-1` (90 m before line) |

---

#### Map 31 — Crater Hop Basin
- **File / ID:** `src/maps/map31_crater_hop_basin.ts` | `id: 'map31_crater_hop_basin'`
- **Meta:** Easy • `badlands` • Point-to-Point • `~76°/km`, `52 m` drop • **2,640 m** • **Target Medals:** Gold `27.0 s`, Silver `31.5 s`, Bronze `64.0 s` (`2.37×`)
- **Identity & Best Mod:** *Crest-Dip-Crater Rhythm Sprint* — First Easy Badlands track; snappy vertical rollercoaster combining blind-crest airtime, V-gully compression, and bent-entry meteoric crater bypass lanes. *(Best Mod: Stock)*
- **Ordered Elements:**

| # | Element (`feature`) | Len (m) | Stns | Width / Wall (m) | Curve & Banking | Elevation `y` (m) | Special Params & Checkpoints |
| :-: | :--- | :---: | :---: | :---: | :--- | :---: | :--- |
| 1 | `normal` *(quick curve)* | 220 | 2 | `34 / 24` | Immediate `35° L` bend straightening, `bank 8°` | `0 → -6` | Decision within 3 s of start |
| 2 | `humpback_crest` | 165 | 2 | `36 / 24` | Straight crest, `bank 0°` | `-6 → -10` | `5.6 m` crest launch into `170 m` visible wide runout |
| 3 | `normal` *(catch + bend)* | 310 | 3 | `36 / 24` | `170 m` visible landing → `55° R` berm (`bank -12°`) | `-10 → -20` | **CP 1** mid-runout |
| 4 | `compression_dip` | 155 | 2 | `34 / 26` | Straight level rims, `bank 0°` | `-20 → -20` | `12 m`-deep V-gully hard compression & exit pop |
| 5 | `normal` → `tabletop_jump` | 420 | 4 | `34 / 24` | `50° L` bend (`200 m`) → `tabletop_jump` (`220 m`) | `-20 → -28` | **CP 2** before tabletop; smooth `+8.5 m` plateau hop |
| 6 | `normal` *(approach curve)* | 240 | 2 | `36→52 / 24` | `40° R` bend feeding off-axis into crater, `bank -10°` | `-28 → -34` | **CP 3** before widening |
| 7 | `crater_crossing` | 195 | 2 | `72 / 22` | Straight plaza entered off `40° R` bend, `bank 0°` | `-34 → -38` | Central `22 m` spire bowl vs smooth `12 m` outer slate bypass lanes (`0.94×` drag, `1.12×` grip) |
| 8 | `sand_dunes` → `finish_basin` | 535 | 5 | `36 / 22` | `65° L` rolling badlands dunes (`300 m`) → `finish_basin` (`235 m`) | `-38 → -52` | **CP 4** entering finale; fast downhill dune sprint |

---

#### Map 32 — Ember Creek Run
- **File / ID:** `src/maps/map32_ember_creek_run.ts` | `id: 'map32_ember_creek_run'`
- **Meta:** Easy • `volcanic` • Point-to-Point • `~78°/km`, `48 m` drop • **2,740 m** • **Target Medals:** Gold `27.0 s`, Silver `31.5 s`, Bronze `64.0 s` (`2.37×`)
- **Identity & Best Mod:** *Volcanic Heat-and-Cool Introduction* — First Easy Volcanic track; teaches thermal speed-vs-cooling rhythm (`thermal_stream` ×2 + cooling `asymmetric_fork` blue groove) with zero lava death traps. *(Best Mod: Cooled / Stock)*
- **Ordered Elements:**

| # | Element (`feature`) | Len (m) | Stns | Width / Wall (m) | Curve & Banking | Elevation `y` (m) | Special Params & Checkpoints |
| :-: | :--- | :---: | :---: | :---: | :--- | :---: | :--- |
| 1 | `normal` *(caldera launch)* | 220 | 2 | `34 / 26` | `30° R` downhill basalt bend, `bank -8°` | `0 → -8` | Quick volcanic opening onto glowing crust |
| 2 | `thermal_stream` *(Run #1 — Gentle)* | 440 | 4 | `38 / 24` | Sweeping `35° L` curve, `bank 4°` | `-8 → -16` | Blazing `482 km/h` crust (`+20%/s`) vs meandering `7.2 m` creek (`-36%/s`); **CP 1** on exit |
| 3 | `normal` → `water_ford` | 380 | 4 | `36 / 26` | `75° R` banked basalt corner (`200 m`, `bank -14°`) → cooling `water_ford` (`180 m`) | `-16 → -24` | Full engine flush breather before Run #2 |
| 4 | `thermal_stream` *(Run #2 — S-Curve)* | 460 | 4 | `38 / 24` | Sweeping `50°` S-bend, `bank 6°/-6°` | `-24 → -34` | Faster curvy thermal crust; **CP 2** on exit |
| 5 | `asymmetric_fork` | 380 | 4 | `44 / 26` | `45° L` sweeping basalt split, `bank 8°` | `-34 → -40` | Tight fast blue left groove cools at `-26%/s` vs wide right channel — instant post-thermal payoff! **CP 3** on exit |
| 6 | `normal` *(volcanic berms)* | 480 | 4 | `34 / 26` | `60° R` then `40° L` banked canyon sweepers, `bank -12°/+10°` | `-40 → -48` | **CP 4** entering finale |
| 7 | `finish_basin` | 380 | 3 | `36 / 24` | `15° R` fast basalt sprint | `-48 → -48` | Clean volcanic finish |

---

#### Map 33 — Cloudcrest Glide Split
- **File / ID:** `src/maps/map33_cloudcrest_glide_split.ts` | `id: 'map33_cloudcrest_glide_split'`
- **Meta:** Easy • `skyway` • Point-to-Point • **1 Friendly Zero-Hazard Fork (`fork_glide_ladder`)** • `~75°/km`, `64 m` drop • **2,820 m** • **Target Medals:** Gold `29.5 s`, Silver `34.5 s`, Bronze `69.5 s` (`2.36×`)
- **Identity & Best Mod:** *Skyway Glide vs. Cascade Introduction* — Welcoming aerial skyway track pairing standalone `kicker_rollers` and a sky-plaza `crater_crossing` with Podmania's zero-abyss `fork_glide_ladder` (Flying glides vs Stock cascades!). *(Best Mod: Flying / Stock)*
- **Ordered Elements:**

| # | Element (`feature`) | Len (m) | Stns | Width / Wall (m) | Curve & Banking | Elevation `y` (m) | Special Params & Checkpoints |
| :-: | :--- | :---: | :---: | :---: | :--- | :---: | :--- |
| 1 | `normal` → `bridge_deck` | 320 | 3 | `34 / 16` | Immediate `35° L` wide sunlit viaduct, `bank 6°` | `0 → -6` | Generous `34 m` Easy viaduct; **CP 1** on exit (`normal` stn, 110 m before fork) |
| 2 | **FORK: `fork_glide_ladder`** | ~910 | Main 9 / Br 8 | `28–36 / 26` | **Main (`flying`, emerald):** `fork_mouth` → `glide_valley` (`480 m`, `-22 m` rough `3.0×`-drag floor) → `fork_mouth` (`~900 m`). **Branch (`none`, slate):** `fork_mouth` → `stepped_cascade` (`460 m`, 4 terrace drops for Stock flares) → `fork_mouth` (`~910 m`). | `-6 → -30` | NO checkpoint inside fork; routes split `±75 m` laterally, rejoin cleanly at `toStation` |
| 3 | `normal` *(post-fork buffer)* | 240 | 2 | `34 / 24` | `40° R` banked recovery curve, `bank -10°` | `-30 → -36` | **CP 2** at **240 m past merge** (`>= 80 m` verified!) |
| 4 | `kicker_rollers` | 420 | 4 | `36 / 24` | Sweeping `35° L` sunlit skyway rollers, `bank 4°` | `-36 → -44` | Standalone rhythmic roller hops (`1.6 m` lips); **CP 3** on exit |
| 5 | `normal` → `crater_crossing` | 380 | 4 | `36→72 / 22` | `40° R` bend (`185 m`) into `crater_crossing` sky-plaza (`195 m`) | `-44 → -52` | Bent-entry outer-slate bypass vs spire center |
| 6 | `half_pipe` → `finish_basin` | 550 | 5 | `34→36 / 26` | `55° L` skyway `half_pipe` (`270 m`, `bank 12°`) → `finish_basin` (`280 m`) | `-52 → -64` | **CP 4** entering basin; downhill boosted finish |

---

#### Map 34 — Twin-Canyon Crossroads
- **File / ID:** `src/maps/map34_twin_canyon_crossroads.ts` | `id: 'map34_twin_canyon_crossroads'`
- **Meta:** Easy • `desert_geode` • Point-to-Point • **1 Friendly Zero-Hazard Fork (`fork_switchback_kickers`)** • `~80°/km`, `50 m` relief • **2,840 m** • **Target Medals:** Gold `30.5 s`, Silver `35.5 s`, Bronze `72.0 s` (`2.36×`)
- **Identity & Best Mod:** *Beginner's Split-Route Fork Showcase* — Zero-abyss, zero-hazard introduction to Nitro vs. Stock split-route signposting (`fork_switchback_kickers`), framed by sunlit geode arches and rolling sand dunes. *(Best Mod: Nitro / Stock)*
- **Ordered Elements:**

| # | Element (`feature`) | Len (m) | Stns | Width / Wall (m) | Curve & Banking | Elevation `y` (m) | Special Params & Checkpoints |
| :-: | :--- | :---: | :---: | :---: | :--- | :---: | :--- |
| 1 | `normal` → `rock_arch_sequence` | 400 | 4 | `32 / 26` | `40° L` sunlit crystal arches, `bank 8°` | `0 → -12` | Straightens into color-coded splitter totem; **CP 1** 110 m before fork mouth |
| 2 | **FORK: `fork_switchback_kickers`** | ~960 | Main 8 / Br 10 | `28–34 / 28` | **Main (`nitro`, orange):** `~905 m` short climbing S-switchback (`+24 m` climb, `±12°` bank). **Branch (`none`, slate):** `~1,040 m` wide sweeping valley with 4 stations of `kicker_rollers` (`440 m`, Stock flare chains). | `-12 → +12 → -12` | NO checkpoint inside fork; splitter totem tints Left Orange / Right Slate |
| 3 | `normal` *(post-fork buffer)* | 250 | 2 | `34 / 26` | `50° R` sweeping geode berm, `bank -12°` | `-12 → -22` | **CP 2** at **250 m past merge** |
| 4 | `tabletop_jump` → `normal` | 480 | 5 | `34 / 26` | `tabletop_jump` (`210 m`) → `65° L` banked canyon curve (`270 m`, `bank 14°`) | `-22 → -34` | **CP 3** on exit of curve |
| 5 | `sand_dunes` | 420 | 4 | `36 / 24` | Sweeping `45° R` rolling geode dunes, `bank -6°` | `-34 → -44` | Playful rhythmic crest hops; **CP 4** on exit |
| 6 | `finish_basin` | 330 | 3 | `36 / 22` | `20° L` downhill sprint | `-44 → -50` | Clean finish basin |

---

### TIER 2: MEDIUM (+8 Maps: Maps 35–42 → 15 Medium Total)
*Steeper wide offsets (`±0.45–0.55`), 3D Figure-8 Suzuka GP, first Loop-with-Fork, introductory tech elements (`chicane_apron`, `pinch_chicane`, `gully_dropin`, `debris_field_slalom`, `barrier_hurdle`, `obsidian_trench`, `magma_wall_bend`, `cliff_shelf`, `crosswind_zone` 3×), direct Mod-vs-Mod & Risk-Reward forks. `Bronze ≈ 2.45× Gold` (`Silver ≈ 1.16× Gold`).*

---

#### Map 35 — Redrock Apex Grand Prix
- **File / ID:** `src/maps/map35_redrock_apex_gp.ts` | `id: 'map35_redrock_apex_gp'`
- **Meta:** Medium • `desert` • **3-Lap Loop (`isLoop: true, laps: 3`, CCW, Pure — No Fork, Suzuka 3D Figure-8 Overpass)** • `40 m` elevation range • **2,060 m/lap** (6,180 m total) • **Target Medals:** Gold `74.0 s` (`24.7 s/lap`), Silver `86.0 s`, Bronze `181.0 s` (`2.45×`)
- **Identity & Best Mod:** *3D Figure-8 Overpass Technical GP* — Tight, exhilarating `~24.7 s/lap` Suzuka-style Figure-8 desert circuit with a `40 m`-high viaduct overpass, visible-landing mid-lap crest, steep-walled S-chicane, and underpass cooling groove. *(Best Mod: Nitro / Stock)*
- **Ordered Elements:**

| # | Element (`feature`) | Len (m) | Stns | Width / Wall (m) | Curve & Banking | Elevation `y` (m) | Special Params & Checkpoints |
| :-: | :--- | :---: | :---: | :---: | :--- | :---: | :--- |
| 1 | `finish_basin` | 150 | 2 | `34 / 24` | Straight launch into Turn 1 | `0 → 0` | Start/Finish at stn 0 |
| 2 | `wallride_bowl` | 320 | 3 | `36 / 30` | `105° L` climbing stadium bowl, `bank 22°` | `0 → +22` | High-grip (`1.55×`) climb onto skybridge; **CP 1** at exit |
| 3 | `bridge_deck` *(Overpass)* | 260 | 3 | `30 / 16` | Gentle `20° L` viaduct crossing `40 m` ABOVE Segment 6 | `+22 → +26` | Open-edge skybridge crossing cleanly above `y = -14 m` lower underpass |
| 4 | `humpback_crest` → `normal` | 325 | 3 | `34 / 24` | Downhill `humpback_crest` (`155 m`) → **`170 m` straight visible runout** | `+26 → +4` | Clean `170 m` camera-recovery catch zone before chicane! **CP 2** mid-runout |
| 5 | `chicane_apron` | 340 | 3 | `32 / 20` | Straight `14 m` S-chicane corridor w/ `20 m` walls | `+4 → -6` | Tight wall-to-wall reverse-thrust / differential flicks |
| 6 | `normal` *(180° Hairpin & Underpass)* | 340 | 4 | `28 / 18` | Descending `180° R` banked U-turn (`bank -14°`) → straight passing **beneath** Segment 3 (`wallHeight: 18`!) | `-6 → -14` | **CP 3 INSIDE hairpin exit (`y = -14`)** so Figure-8 crossing never skips half the lap! |
| 7 | `asymmetric_fork` → `finish_basin` | 325 | 4 | `44→34 / 24` | Climbing `75° L` `asymmetric_fork` (`235 m`, `-26%/s` blue left groove) → `finish_basin` (`90 m`) | `-14 → 0` | **CP 4** at stn `N-1` (90 m before line) |

---

#### Map 36 — Scrapyard Split Circuit *(Loop Fork #1 of 4)*
- **File / ID:** `src/maps/map36_scrapyard_split_loop.ts` | `id: 'map36_scrapyard_split_loop'`
- **Meta:** Medium • `badlands` • **3-Lap Loop (`isLoop: true, laps: 3`, CW, WITH FORK: `fork_gauntlet_bypass`)** • `24 m` elevation range • **2,150 m/lap** (6,450 m total) • **Target Medals:** Gold `78.0 s` (`26.0 s/lap`), Silver `91.0 s`, Bronze `191.0 s` (`2.45×`)
- **Identity & Best Mod:** *Per-Lap Risk-Reward Hurdle Loop* — Every lap forces a live split-second hull vs. time decision on the backstretch: thread the crimson `barrier_hurdle` blast-wall gauntlet (`~1.8 s/lap` faster) or bail onto the lime banked `water_ford` sweep to cool & survive! *(Best Mod: Nitro / Stock)*
- **Ordered Elements:**

| # | Element (`feature`) | Len (m) | Stns | Width / Wall (m) | Curve & Banking | Elevation `y` (m) | Special Params & Checkpoints |
| :-: | :--- | :---: | :---: | :---: | :--- | :---: | :--- |
| 1 | `finish_basin` → `normal` | 160 | 2 | `32 / 24` | Straight → `35° R`, `bank -8°` | `0 → -2` | Start/Finish at stn 0 |
| 2 | `pinch_chicane` | 320 | 3 | `30 / 28` | Alternating `16 m` canyon bulges every 110 m, `bank 0°` | `-2 → -8` | NO checkpoint inside; crisp L-R opener |
| 3 | `normal` *(Turn 2 climb)* | 220 | 2 | `32 / 26` | `85° R` banked badlands corner climbing onto ridge, `bank -14°` | `-8 → +8` | **CP 1** at 110 m before `fromStation` (`fromStation = 6`) |
| 4 | **FORK: `fork_gauntlet_bypass`** | ~870 | Main 8 / Br 7 | `30–36 / 26` | **Main (`risky`, crimson):** `~860 m` downhill `barrier_hurdle` corridor (5 stations, staggered blast walls & jump ramps). **Branch (`safe`, lime):** `~950 m` wide `34 m` banked `water_ford` canyon arc (`-26%/s` cooling, zero walls). | `+8 → -10` | `fromStation: 6, toStation: 14`; NO checkpoint inside fork; `>= 140 m` lateral clearance from frontstretch |
| 5 | `normal` *(post-merge turn)* | 240 | 2 | `32 / 26` | `80° R` sweeping canyon bend, `bank -12°` | `-10 → -6` | **CP 2** at **240 m past merge** |
| 6 | `tabletop_jump` → `normal` → `finish_basin` | 340 | 4 | `32 / 24` | Climbing `tabletop_jump` (`180 m`, mid-lap flare hop!) → `70° R` sweeper (`160 m`) into line | `-6 → 0` | **CP 3** at stn `N-1` (90 m before line) |

---

#### Map 37 — Obsidian Conduit Run
- **File / ID:** `src/maps/map37_obsidian_conduit.ts` | `id: 'map37_obsidian_conduit'`
- **Meta:** Medium • `starlight` • Point-to-Point • `~76°/km`, `82 m` drop • **3,050 m** • **Target Medals:** Gold `30.5 s`, Silver `35.5 s`, Bronze `75.0 s` (`2.46×`)
- **Identity & Best Mod:** *500 km/h Orbital Rail-to-Kicker Fullspeed* — Focused, clutter-free Starlight Fullspeed showcase: hold the zero-heat `ion_conduit` rail to `500 km/h` → launch off a massive ski-jump `kicker_ramp` → carry `620+ km/h` flat-out around a banked `wallride_bowl` → dive through a pitch-dark `obsidian_trench` S-bend to the finish! *(Best Mod: Stock)*
- **Ordered Elements:**

| # | Element (`feature`) | Len (m) | Stns | Width / Wall (m) | Curve & Banking | Elevation `y` (m) | Special Params & Checkpoints |
| :-: | :--- | :---: | :---: | :---: | :--- | :---: | :--- |
| 1 | `normal` → `bridge_deck` | 340 | 3 | `30 / 16` | Immediate `45° R` curved starlight viaduct, `bank -8°` | `0 → -10` | Dramatic midnight opener; **CP 1** straightening onto rail |
| 2 | `ion_conduit` | 800 | 8 | `34 / 28` | Sweeping `50°` S-curve straightening on final 2 stations, `bank 5°/-5°→0°` | `-10 → -16` | Full 2× induction rail (`~500 km/h`, `0%/s` heat, `1.65×` grip) |
| 3 | `kicker_ramp` | 360 | 3 | `44 / 34` | Straight orbital launch, `bank 0°` | `-16 → -40 → -64` | `4.2 m` (`19°`) ski-jump lip → `-48 m` steep matched catch slope for massive 2.5 s flight! |
| 4 | `wallride_bowl` | 340 | 3 | `38 / 32` | `75° L` banked stadium wallride, `bank 24°` | `-64 → -68` | Carries `620+ km/h` flare boost flat-out (`1.55×` grip)! **CP 2** on 120 m settling exit |
| 5 | `normal` *(lead-in bend)* | 220 | 2 | `32→28 / 34` | `40° R` canyon descent, `bank -10°` | `-68 → -74` | Transitions into tall obsidian walls |
| 6 | `obsidian_trench` | 440 | 4 | `28 / 38` | Pitch-dark `65°` L-R S-bend, `bank 8°/-8°` | `-74 → -78` | `0.24×`-lit canyon, slick `0.78×` grip, navigated by indigo floor veins & beacons; **CP 3** on exit |
| 7 | `normal` → `finish_basin` | 550 | 5 | `32→34 / 26` | `55° L` sweeping starlit descent (`300 m`, `bank 12°`) → `finish_basin` (`250 m`) | `-78 → -82` | **CP 4** entering basin; blazing midnight sprint finish |

---

#### Map 38 — Sandstone Funnel Rally
- **File / ID:** `src/maps/map38_sandstone_funnel.ts` | `id: 'map38_sandstone_funnel'`
- **Meta:** Medium • `desert` • Point-to-Point • `~80°/km`, `58 m` drop • **2,950 m** • **Target Medals:** Gold `31.5 s`, Silver `36.5 s`, Bronze `77.5 s` (`2.46×`)
- **Identity & Best Mod:** *Sharp Off-Axis Wide-Track Mastery* — Steps up Easy's wide-open arenas to steeper `±0.50–0.55` off-center entries/exits and finishes with the `170 → 22 m` stone-gate `funnel_narrows` boulder squeeze! *(Best Mod: Stock)*
- **Ordered Elements:**

| # | Element (`feature`) | Len (m) | Stns | Width / Wall (m) | Curve & Banking | Elevation `y` (m) | Special Params & Checkpoints |
| :-: | :--- | :---: | :---: | :---: | :--- | :---: | :--- |
| 1 | `normal` *(canyon entry)* | 240 | 2 | `32 / 24` | Immediate `45° R` bend, `bank -10°` | `0 → -8` | Feeds diagonally into delta left side |
| 2 | `delta_fan` | 560 | 5 | `80→165→170→115 / 16` | Sweeping `50° L` desert delta, `bank 0°` | `-8 → -16` | `entryOffsetFrac: -0.50`, `exitOffsetFrac: 0.50`; requires active cross-channel switching |
| 3 | `normal` *(curved taper)* | 210 | 2 | `115→66→36 / 24` | `45° R` banked turn, `bank -12°` | `-16 → -22` | **CP 1** at `36 m` |
| 4 | `island_split` | 450 | 4 | `100→160→160→100 / 16` | `25° L` wide mesa basin, `bank 0°` | `-22 → -30` | `entryOffsetFrac: 0.50`, `exitOffsetFrac: -0.50`; steeper diagonal line across central rock-spire mesa |
| 5 | `normal` *(S-bend setup)* | 340 | 3 | `66→34 / 24` | `60° R` then `40° L` berm, `bank -12°/+10°` | `-30 → -38` | **CP 2** before funnel entry |
| 6 | `funnel_narrows` | 460 | 4 | `165 / 18→22` | Straight wide basin entered off `40° L` bend | `-38 → -46` | `entryOffsetFrac: -0.50`, `exitOffsetFrac: 0.55`; diagonal boulder weave into `22 m` stone gate (holds 70 m!) |
| 7 | `normal` *(narrow gate exit)* | 380 | 4 | `24→34 / 26` | `55° R` banked exit berm, `bank -12°` | `-46 → -54` | **CP 3** at 110 m past gate; **CP 4** before finish |
| 8 | `finish_basin` | 310 | 3 | `36 / 22` | `20° L` fast sandstone sprint | `-54 → -58` | Clean desert finish |

---

#### Map 39 — Amethyst Dune Split
- **File / ID:** `src/maps/map39_amethyst_dune_split.ts` | `id: 'map39_amethyst_dune_split'`
- **Meta:** Medium • `desert_geode` • Point-to-Point • **1 Split-Route Fork (`fork_switchback_kickers`)** • `~82°/km`, `60 m` relief • **2,920 m** • **Target Medals:** Gold `31.5 s`, Silver `36.5 s`, Bronze `77.5 s` (`2.46×`)
- **Identity & Best Mod:** *High-Speed Crest Dunes & Switchback/Kicker Duel* — Pairs sharper off-axis `dune_sea` crest-hopping with a mid-race Nitro-vs-Stock `fork_switchback_kickers` split through sparkling amethyst gorges. *(Best Mod: Nitro / Stock)*
- **Ordered Elements:**

| # | Element (`feature`) | Len (m) | Stns | Width / Wall (m) | Curve & Banking | Elevation `y` (m) | Special Params & Checkpoints |
| :-: | :--- | :---: | :---: | :---: | :--- | :---: | :--- |
| 1 | `normal` → `cave` | 360 | 4 | `32→28 / 28` | `45° L` curving crystal cavern, `bank 10°` | `0 → -12` | Immediate geode ambience; **CP 1** on exit |
| 2 | `dune_sea` | 540 | 5 | `130→160→160→120 / 14` | Sweeping `55° R` crystal-sand dune sea, `bank 0°` | `-12 → -22` | `entryOffsetFrac: -0.50`, `exitOffsetFrac: 0.45`; diagonal crest-to-crest flare chains |
| 3 | `normal` *(taper to fork)* | 260 | 3 | `120→64→28 / 26` | `40° L` tightening approach, `bank 10°` | `-22 → -26` | **CP 2** at 110 m before `fromStation` |
| 4 | **FORK: `fork_switchback_kickers`** | ~960 | Main 8 / Br 10 | `28–34 / 28` | **Main (`nitro`, orange):** `~905 m` climbing S-switchback (`+24 m` peak, tight apexes). **Branch (`none`, slate):** `~1,040 m` wide sweeping `kicker_rollers` valley (`440 m` rollers). | `-26 → -2 → -26` | NO checkpoint inside fork |
| 5 | `normal` *(post-fork buffer)* | 250 | 2 | `32 / 26` | `55° R` downhill banked canyon bend, `bank -14°` | `-26 → -38` | **CP 3** at **250 m past merge** |
| 6 | `normal` → `finish_basin` | 550 | 5 | `32→36 / 24` | `50° L` flowing downhill S-sweeper (`280 m`) → `finish_basin` (`270 m`) | `-38 → -52` | **CP 4** entering finish basin |

---

#### Map 40 — Cinder Ridge Matchup
- **File / ID:** `src/maps/map40_cinder_ridge_matchup.ts` | `id: 'map40_cinder_ridge_matchup'`
- **Meta:** Medium • `volcanic` • Point-to-Point • **1 Direct Mod-vs-Mod Fork (`fork_climb_furnace`)** • `~84°/km`, `68 m` relief • **2,880 m** • **Target Medals:** Gold `33.0 s`, Silver `38.5 s`, Bronze `81.0 s` (`2.45×`)
- **Identity & Best Mod:** *Nitro Climb vs. Cooled Furnace Duel* — Introduces direct Mod-vs-Mod forks (`fork_climb_furnace`) alongside an introductory `105°` `magma_wall_bend` and a `gully_dropin` trench! *(Best Mod: Nitro / Cooled)*
- **Ordered Elements:**

| # | Element (`feature`) | Len (m) | Stns | Width / Wall (m) | Curve & Banking | Elevation `y` (m) | Special Params & Checkpoints |
| :-: | :--- | :---: | :---: | :---: | :--- | :---: | :--- |
| 1 | `normal` *(basalt bend)* | 220 | 2 | `30 / 28` | `35° L` bend into molten cliff, `bank 8°` | `0 → -6` | Quick launch into volcanic heat |
| 2 | `magma_wall_bend` | 360 | 4 | `30 / 28` | Introductory `105° L` sweeping molten bend, `bank 6°` | `-6 → -14` | Inner wall radiates `+55%/s` near turbine (`13.5 m` reach); **CP 1** on exit |
| 3 | `water_ford` *(cooling kink)* | 240 | 2 | `34 / 24` | `30° R` shallow volcanic spring, `bank -6°` | `-14 → -18` | Resets heat before fork; **CP 2** 110 m before `fromStation` |
| 4 | **FORK: `fork_climb_furnace`** | ~920 | Main 8 / Br 7 | `28–30 / 28` | **Main (`nitro`, orange):** `~895 m` steep climbing S-switchback (`+24 m` climb). **Branch (`cooled`, cyan):** `~945 m` sweeping superheated `vent_floor` furnace bore (`+24%/s` heat, fast basalt). | `-18 → +6 → -18` | NO checkpoint inside fork; verified Nitro vs Cooled head-to-head |
| 5 | `normal` *(post-fork buffer)* | 260 | 2 | `30 / 28` | `50° R` settling canyon bend, `bank -10°` | `-18 → -24` | **CP 3** at **260 m past merge** |
| 6 | `gully_dropin` | 210 | 2 | `28 / 28` | Straight level rims (`10 m` trench drop, narrows to `18 m`), `bank 0°` | `-24 → -24` | NO checkpoint inside; crisp Medium trench introduction |
| 7 | `normal` → `finish_basin` | 670 | 6 | `30→34 / 26` | `65° L` then `35° R` fast downhill basalt curves (`390 m`) → `finish_basin` (`280 m`) | `-24 → -44` | **CP 4** after gully runout; blazing downhill finale |

---

#### Map 41 — Crystal Ledge Switchback
- **File / ID:** `src/maps/map41_crystal_ledge_switchback.ts` | `id: 'map41_crystal_ledge_switchback'`
- **Meta:** Medium • `desert_geode` • Point-to-Point • **1 Direct Mod-vs-Mod Fork (`fork_glide_switchback`) + 3× Crosswind (Right)** • `~80°/km`, `72 m` drop • **3,020 m** • **Target Medals:** Gold `33.5 s`, Silver `39.0 s`, Bronze `82.0 s` (`2.45×`)
- **Identity & Best Mod:** *Crosswind Ledge & Flying-vs-Nitro Duel* — Introduces 3×-length right-blowing `crosswind_zone` and generous `26 m` `cliff_shelf` ledges, funneling straight into the Flying-vs-Nitro `fork_glide_switchback`! *(Best Mod: Flying / Nitro)*
- **Ordered Elements:**

| # | Element (`feature`) | Len (m) | Stns | Width / Wall (m) | Curve & Banking | Elevation `y` (m) | Special Params & Checkpoints |
| :-: | :--- | :---: | :---: | :---: | :--- | :---: | :--- |
| 1 | `normal` *(walled entry collar)* | 160 | 2 | `32 / 26` | Straight → `15° L` walled collar | `0 → -4` | Clean entry before wind onset |
| 2 | `crosswind_zone` *(3× Right Gale)* | 810 | 8 | `34 / 14` | Gentle `30°` right-to-S exposed crystal ridge, `bank 0°` | `-4 → -18` | `windDir: 1` (RIGHT, `52–92 m/s²` + rightward yaw); generous `34 m` Medium width |
| 3 | `normal` *(walled exit collar)* | 140 | 2 | `32→26 / 34` | Straightening into cliff face, `bank 4°` | `-18 → -20` | **CP 1** inside safe walled collar |
| 4 | `cliff_shelf` | 420 | 4 | `26 / 44` | Sweeping `65° L` cliff ledge, `bank 6°` | `-20 → -30` | `shelfOpenSide: 'right'`; generous `26 m` width tilted `6°` toward safe left wall; **CP 2** 110 m before fork |
| 5 | **FORK: `fork_glide_switchback`** | ~960 | Main 8 / Br 8 | `28–36 / 28` | **Main (`flying`, emerald):** `~1,000 m` sweeping `glide_valley` aerial canyon. **Branch (`nitro`, orange):** `~925 m` tight climbing hairpin switchback. | `-30 → -54` | NO checkpoint inside fork |
| 6 | `normal` *(post-fork buffer)* | 240 | 2 | `32 / 26` | `45° R` banked crystal bend, `bank -12°` | `-54 → -64` | **CP 3** at **240 m past merge** |
| 7 | `finish_basin` | 290 | 3 | `34 / 24` | `20° L` downhill finish | `-64 → -72` | Fast crystal finish |

---

#### Map 42 — Wreckage Canyon Slalom
- **File / ID:** `src/maps/map42_wreckage_canyon_slalom.ts` | `id: 'map42_wreckage_canyon_slalom'`
- **Meta:** Medium • `badlands` • Point-to-Point • `~82°/km`, `58 m` drop • **2,820 m** • **Target Medals:** Gold `31.5 s`, Silver `36.5 s`, Bronze `77.5 s` (`2.46×`)
- **Identity & Best Mod:** *Wreckage Weave & Blast-Wall Sprint (Nitro Territory!)* — Low-air, pure differential-steering agility sprint introducing `debris_field_slalom` (5 forced lateral path changes) and a Medium-tuned `barrier_hurdle` corridor. *(Best Mod: Nitro / Stock)*
- **Ordered Elements:**

| # | Element (`feature`) | Len (m) | Stns | Width / Wall (m) | Curve & Banking | Elevation `y` (m) | Special Params & Checkpoints |
| :-: | :--- | :---: | :---: | :---: | :--- | :---: | :--- |
| 1 | `normal` → `half_pipe` | 380 | 4 | `34 / 28` | Immediate `50° L` banked U-trough entry, `bank 12°` | `0 → -12` | Fast canyon drop straightening into wreckage; **CP 1** on exit |
| 2 | `debris_field_slalom` | 500 | 5 | `36 / 26` | Gentle `20° R` arc, `bank 0°` | `-12 → -22` | 6 staggered turbine-wreckage barriers forcing **5 mandatory weaves** through `~10.5 m` ember lanes; **CP 2** on exit |
| 3 | `normal` *(flow breather S-bend)* | 440 | 4 | `34 / 26` | `65° R` then `45° L` banked canyon berms, `bank -14°/+12°` | `-22 → -34` | High-speed rhythm breather resetting alignment |
| 4 | `barrier_hurdle` *(Medium Corridor)* | 600 | 6 | `38 / 26` | Gentle `15° L` sightline, `bank 0°` | `-34 → -44` | 4 staggered blast-wall hurdles with terrain launch ramps & generous `38 m` bypass width; **CP 3** at 100 m before hurdles |
| 5 | `normal` *(agility exit)* | 540 | 5 | `32 / 26` | `70° R` then `45° L` crisp badlands S-bends, `bank -14°/+12°` | `-44 → -54` | **CP 4** right after hurdles; rewards Nitro exit punch |
| 6 | `finish_basin` | 360 | 3 | `36 / 24` | `20° R` downhill sprint | `-54 → -58` | Fast canyon finish |

---

### TIER 3: HARD (+9 Maps: Maps 43–51 → 15 Hard Total)
*Includes 2 Fork Loops (Maps 43 & 44), **Drop Shortcut #1** (Map 50), first Glacier `ice_bridge` + `split_grip_curve` (Map 45), front-loaded `precision_gate` (Map 47) & `overhang_gate` (Map 48) with generous sightlines, 3× dual-direction crosswinds. `Bronze ≈ 2.55× Gold` (`Silver ≈ 1.16× Gold`).*

---

#### Map 43 — Caldera Thermal Circuit *(Loop Fork #2 of 4)*
- **File / ID:** `src/maps/map43_caldera_thermal_loop.ts` | `id: 'map43_caldera_thermal_loop'`
- **Meta:** Hard • `volcanic` • **3-Lap Loop (`isLoop: true, laps: 3`, CW, WITH FORK: `fork_climb_furnace`)** • Hammerhead GP (`30 m` relief) • **2,120 m/lap** (6,360 m total) • **Target Medals:** Gold `79.0 s` (`26.3 s/lap`), Silver `92.0 s`, Bronze `202.0 s` (`2.56×`)
- **Identity & Best Mod:** *Pure Heat-Economy Volcanic Circuit (Cooled vs. Nitro Crown!)* — Zero instant-wreck overhangs and zero Stock jump chains! Pure thermal discipline every lap: `482 km/h` `thermal_stream` → `150°` `magma_wall_bend` (`+55%/s`) → `fork_climb_furnace` with `10 s` Coolant/Nitro tanks refilling every lap! *(Best Mod: Cooled / Nitro)*
- **Ordered Elements:**

| # | Element (`feature`) | Len (m) | Stns | Width / Wall (m) | Curve & Banking | Elevation `y` (m) | Special Params & Checkpoints |
| :-: | :--- | :---: | :---: | :---: | :--- | :---: | :--- |
| 1 | `finish_basin` → `wallride_bowl` | 360 | 4 | `32 / 30` | Short `120 m` launch → `90° R` climbing bowl (`240 m`, `bank -22°`) | `0 → +20` | Fast launch onto upper caldera rim; **CP 1** on exit |
| 2 | `thermal_stream` | 420 | 4 | `36 / 26` | Sweeping `35° R` ridge run, `bank -4°` | `+20 → +24` | Blazing `482 km/h` crust (`+20%/s`) vs meandering `7.2 m` creek (`-36%/s`) |
| 3 | `magma_wall_bend` | 380 | 4 | `28 / 28` | Sharp `150° R` glowing molten caldera hairpin, `bank -8°` | `+24 → +12` | Cooks right turbine (`+55%/s`!) right before fork; **CP 2** at 100 m before `fromStation` (`fromStation = 12`) |
| 4 | **FORK: `fork_climb_furnace`** | ~820 | Main 7 / Br 7 | `28–30 / 28` | **Main (`nitro`, orange):** `~800 m` climbing S-switchback (`+18 m` peak). **Branch (`cooled`, cyan):** `~840 m` sweeping superheated `vent_floor` bore (`+24%/s`). | `+12 → -6` | `fromStation: 12, toStation: 19`; NO checkpoint inside fork; `>= 130 m` clear of Turn 1 |
| 5 | `normal` → `finish_basin` | 340 | 4 | `30→32 / 26` | `85° R` fast banked basalt return (`240 m`, `bank -14°`) → `finish_basin` (`100 m`) | `-6 → 0` | **CP 3** at **210 m past merge** (`stn N-1`, 100 m before line); pure flat/banked speed! |

---

#### Map 44 — Starlight Conduit Circuit *(Loop Fork #3 of 4)*
- **File / ID:** `src/maps/map44_starlight_conduit_loop.ts` | `id: 'map44_starlight_conduit_loop'`
- **Meta:** Hard • `starlight` • **3-Lap Loop (`isLoop: true, laps: 3`, CCW, WITH FORK: `fork_glide_switchback`)** • Folded Crescent GP (`30 m` relief) • **2,120 m/lap** (6,360 m total) • **Target Medals:** Gold `75.0 s` (`25.0 s/lap`), Silver `87.0 s`, Bronze `192.0 s` (`2.56×`)
- **Identity & Best Mod:** *Midnight Ion, Obsidian & Aerial-vs-Nitro Loop* — `500 km/h` induction rail feeding directly into a pitch-dark `obsidian_trench` S-bend and a thrilling per-lap `fork_glide_switchback` duel pitting Flying's mid-air propulsion against Nitro's refilling `10 s` lap tank! *(Best Mod: Flying / Nitro)*
- **Ordered Elements:**

| # | Element (`feature`) | Len (m) | Stns | Width / Wall (m) | Curve & Banking | Elevation `y` (m) | Special Params & Checkpoints |
| :-: | :--- | :---: | :---: | :---: | :--- | :---: | :--- |
| 1 | `finish_basin` | 130 | 2 | `32 / 26` | Straight launch into rail mouth | `0 → 0` | Start/Finish at stn 0 |
| 2 | `ion_conduit` | 520 | 5 | `34 / 28` | Sweeping `65° L` climbing induction arc, `bank 6°` | `0 → +18` | `~500 km/h`, `0%/s` heat; **CP 1** on exit (`normal`, 90 m) |
| 3 | `obsidian_trench` | 360 | 4 | `26 / 40` | Pitch-dark `85° L` slick (`0.78×`) S-bend, `bank 10°/-8°` | `+18 → +16` | Read strictly by glowing indigo floor edge veins & pylons; **CP 2** at 110 m before `fromStation` |
| 4 | **FORK: `fork_glide_switchback`** | ~850 | Main 8 / Br 8 | `28–36 / 28` | **Main (`flying`, emerald):** `~880 m` sweeping `glide_valley` canyon. **Branch (`nitro`, orange):** `~820 m` tight climbing hairpin sprint. | `+16 → -8` | `fromStation: 11, toStation: 19`; NO checkpoint inside fork; `>= 140 m` clear of frontstretch |
| 5 | `wallride_bowl` → `finish_basin` | 260 | 3 | `34→32 / 30` | `110° L` climbing banked starlight bowl (`170 m`, `bank 20°`) → `finish_basin` (`90 m`) | `-8 → 0` | **CP 3** at **200 m past merge** (`stn N-1`, 90 m before line) |

---

#### Map 45 — Black-Ice Glacier Descent
- **File / ID:** `src/maps/map45_black_ice_descent.ts` | `id: 'map45_black_ice_descent'`
- **Meta:** Hard • `glacier` • Point-to-Point • `~82°/km`, `92 m` drop • **3,080 m** • **Target Medals:** Gold `33.5 s`, Silver `39.0 s`, Bronze `85.5 s` (`2.55×`)
- **Identity & Best Mod:** *Black-Ice Bridge & Split-Grip Razor* — Pure glacier grip mastery: drift `441 km/h` `ice_sheet` onto a front-loaded collinear `13 m` `ice_bridge`, then master the glacier-exclusive sharp flat `105°` left `split_grip_curve` (must hold the `1.90×` outer right basalt lane or wash into the outer wall!). *(Best Mod: Stock / Nitro)*
- **Ordered Elements:**

| # | Element (`feature`) | Len (m) | Stns | Width / Wall (m) | Curve & Banking | Elevation `y` (m) | Special Params & Checkpoints |
| :-: | :--- | :---: | :---: | :---: | :--- | :---: | :--- |
| 1 | `cave` → `normal` *(entry collar)* | 380 | 4 | `28 / 28` | Blue-ice tunnel (`190 m`, `25° R`) → **2 collinear straight `normal` stations (`190 m`, `0.0°` bend!)** | `0 → -16` | **CP 1** at start of collinear straight collar (`190 m` before bridge) |
| 2 | `ice_bridge` *(Sector 1 Gate)* | 310 | 3 | `13 / 14` | **Dead-straight (`0.0°` spline curvature!)**, `bank 0°` | `-16 → -16` | Glassy `0.38×`-grip viaduct (`~441 km/h`, bottomless abyss both sides); early at ~9 s! |
| 3 | `normal` *(collinear exit runway)* | 190 | 2 | `28→36 / 24` | **2 collinear straight `normal` stations (`190 m`, `0.0°` bend!)** | `-16 → -20` | Zero Catmull-Rom pre-bend on ice deck! **CP 2** at end of runway (`390–430 km/h` entry!) |
| 4 | `split_grip_curve` *(Glacier-Only)* | 310 | 5 | `38 / 24` | **Sharp flat `105° L` corner (`R ≈ 140 m`, `bankingDeg: 0`)** | `-20 → -20` | Inside half = `0.10×` ice wall-wash trap; outside half = `1.90×` basalt! Must ride outer basalt to clear |
| 5 | `normal` *(walled chute)* | 160 | 2 | `32 / 28` | Straight walled chute straightening exit | `-20 → -28` | Safe icy exit transition |
| 6 | `ice_sheet` | 480 | 5 | `46 / 24` | Sweeping `95° R` descending black-ice glacier lake, `bank -6°` | `-28 → -52` | High-speed `441 km/h` glacial drift; **CP 3** on exit |
| 7 | `off_camber` → `normal` | 580 | 5 | `30 / 26` | Crowned `65° L` `off_camber` (`280 m`, `bank -10°`) → `55° R` downhill glacier berm (`300 m`, `bank -14°`) | `-52 → -78` | **CP 4** after `off_camber` |
| 8 | `water_ford` → `finish_basin` | 670 | 6 | `34 / 24` | Meltwater cooling bend (`250 m`, `35° L`) → downhill `finish_basin` (`420 m`) | `-78 → -92` | Fast alpine stadium finish |

---

#### Map 46 — Tempest Ridge Gauntlet
- **File / ID:** `src/maps/map46_tempest_ridge.ts` | `id: 'map46_tempest_ridge'`
- **Meta:** Hard • `badlands` • Point-to-Point • **1 Risk-Reward Fork (`fork_gauntlet_bypass`) + 3× Crosswind (Right)** • `~82°/km`, `72 m` drop • **3,120 m** • **Target Medals:** Gold `34.0 s`, Silver `39.5 s`, Bronze `87.0 s` (`2.56×`)
- **Identity & Best Mod:** *3×-Length Crosswind & Hurdle Risk-Run (Nitro Crown!)* — Strips away all kitchen-sink clutter from old Map 35! Pure wind-crabbing + canyon agility: `855 m` right-blowing hurricane ridge → `pinch_chicane` → `fork_gauntlet_bypass` (crimson `800 m` blast-wall gauntlet vs lime banked water sweep)! *(Best Mod: Nitro / Stock)*
- **Ordered Elements:**

| # | Element (`feature`) | Len (m) | Stns | Width / Wall (m) | Curve & Banking | Elevation `y` (m) | Special Params & Checkpoints |
| :-: | :--- | :---: | :---: | :---: | :--- | :---: | :--- |
| 1 | `normal` *(walled entry collar)* | 120 | 2 | `32 / 26` | Straight walled lead-in | `0 → -2` | Immediate wind entry within 3 s |
| 2 | `crosswind_zone` *(3× Right Gale)* | 855 | 9 | `32 / 14` | Mild `35°` right-to-S exposed badlands ridge, `bank 0°` | `-2 → -22` | `windDir: 1` (RIGHT, `52–92 m/s²` + rightward yaw); subtle blowing dust puffs |
| 3 | `normal` *(walled exit collar)* | 120 | 2 | `30 / 28` | Clean straight release | `-22 → -26` | **CP 1** inside walled collar |
| 4 | `pinch_chicane` | 340 | 3 | `30 / 28` | Alternating `16 m` canyon bulges, `bank 0°` | `-26 → -34` | NO checkpoint inside; flick straight out of crosswind |
| 5 | `normal` *(approach turn)* | 220 | 2 | `30 / 26` | `50° L` banked bend straightening into fork, `bank 12°` | `-34 → -40` | **CP 2** at 110 m before `fromStation` |
| 6 | **FORK: `fork_gauntlet_bypass`** | ~880 | Main 8 / Br 7 | `30–36 / 26` | **Main (`risky`, crimson):** `~865 m` downhill `barrier_hurdle` gauntlet (all 5 archetypes: single, twin-wing `8.2 m` slit, `5.6 m` island, staggered ramps). **Branch (`safe`, lime):** `~955 m` wide `34 m` obstacle-free banked `water_ford` sweep. | `-40 → -56` | NO checkpoint inside fork; Risky saves `~1.8–2.4 s` |
| 7 | `normal` *(post-fork buffer)* | 260 | 2 | `32 / 26` | `55° R` fast banked canyon curve, `bank -14°` | `-56 → -66` | **CP 3** at **260 m past merge** |
| 8 | `finish_basin` | 325 | 3 | `34 / 24` | `20° L` downhill finish sprint | `-66 → -72` | Fast badlands finish |

---

#### Map 47 — Eclipse Precision Rift
- **File / ID:** `src/maps/map47_eclipse_precision_rift.ts` | `id: 'map47_eclipse_precision_rift'`
- **Meta:** Hard • `starlight` • Point-to-Point • `~76°/km`, `64 m` drop • **3,040 m** • **Target Medals:** Gold `32.5 s`, Silver `38.0 s`, Bronze `83.0 s` (`2.55×`)
- **Identity & Best Mod:** *Sighted Precision Narrows & Twin Void Spans* — Fixes the old plan's 0.95 s dark-to-gate trap: Sector 1 opens with a **well-lit `200 m` straight** into off-center `precision_gate` (`6.2 m` throat at ~9 s for snappy retries!), followed by a curving `lunar_craters` breather and a `1,000 m` `rock_bridge_pair` span! *(Best Mod: Stock / Flying)*
- **Ordered Elements:**

| # | Element (`feature`) | Len (m) | Stns | Width / Wall (m) | Curve & Banking | Elevation `y` (m) | Special Params & Checkpoints |
| :-: | :--- | :---: | :---: | :---: | :--- | :---: | :--- |
| 1 | `normal` *(lit sighting straight)* | 200 | 2 | `32 / 26` | `15° R` kink at launch → **`200 m` well-lit straight** | `0 → -6` | `~1.8 s` clear sightline into opening; **CP 1** at 100 m before gate |
| 2 | `precision_gate` *(Sector 1 Gate)* | 400 | 4 | `140 → 6.2 / 26` | Straight wide basin closing sharply to `6.2 m` slim throat (`40 m` long) | `-6 → -14` | `entryOffsetFrac: -0.45`, `exitOffsetFrac: 0.45`; NO checkpoint inside; front-loaded at ~9 s! |
| 3 | `normal` *(exhale + bend)* | 280 | 3 | `30→58 / 26` | **`140 m` clean normal exhale** → `60° L` banked sweeper (`bank 14°`) | `-14 → -24` | **CP 2** at 140 m past throat |
| 4 | `lunar_craters` *(flow breather)* | 480 | 4 | `62 / 26` | Curving `65° R` lunar crater plain, `bank 0°` | `-24 → -34` | High-speed ejecta rim surfing + playful hops between the two precision set-pieces |
| 5 | `normal` *(bridge sighting straight)* | 200 | 2 | `56→28 / 24` | `40° L` taper → **`110 m` straight sighting approach** | `-34 → -38` | **CP 3** at 110 m before twin bridges |
| 6 | `rock_bridge_pair` | 1,000 | 10 | `28 / 22` | Gentle `2°`/stn arc (`20°` total) over starlit void | `-38 → -52` | 5 deterministic randomized split segments (amber broken / emerald intact beacons, 4+ side changes); NO checkpoint inside |
| 7 | `normal` → `finish_basin` | 480 | 4 | `32→36 / 24` | `50° R` banked starlit sweeper (`220 m`, `bank -12°`) → `finish_basin` (`260 m`) | `-52 → -64` | **CP 4** on bridge exit |

---

#### Map 48 — Nebula Corkscrew Viaduct
- **File / ID:** `src/maps/map48_nebula_corkscrew.ts` | `id: 'map48_nebula_corkscrew'`
- **Meta:** Hard • `starlight` • Point-to-Point • **Full Corkscrew Mastery (No Shortcut) + 3× Crosswind (Left)** • `~92°/km`, `96 m` drop • **3,020 m** • **Target Medals:** Gold `32.5 s`, Silver `38.0 s`, Bronze `83.0 s` (`2.55×`)
- **Identity & Best Mod:** *Inward-Banked Corkscrew & Left-Gale Viaduct* — Front-loads `overhang_gate` early in Sector 1 (with `150 m` clear sightline!), then delivers a pure full-360° inward-banked `banked_corkscrew` descent (with a mid-spiral checkpoint so everyone masters the full `-28°` spiral!) into an `855 m` opposing left-blowing crosswind ridge! *(Best Mod: Stock / Flying)*
- **Ordered Elements:**

| # | Element (`feature`) | Len (m) | Stns | Width / Wall (m) | Curve & Banking | Elevation `y` (m) | Special Params & Checkpoints |
| :-: | :--- | :---: | :---: | :---: | :--- | :---: | :--- |
| 1 | `normal` *(braking bend + sightline)* | 310 | 3 | `30 / 26` | `75° L` bend (`160 m`) → **`150 m` clear forward sightline** | `0 → -6` | **CP 1** at corner exit (`150 m` before crest); orange overhang beacons visible for `~1.7 s`! |
| 2 | `overhang_gate` *(Sector 1 Gate)* | 200 | 2 | `30 / 28` | Straight `3.9 m` crest under `7.9 m` low rock brow | `-6 → -10` | Lift briefly before crest to thread cleanly under fatal brow; early at ~9 s! |
| 3 | `bridge_deck` *(corkscrew approach)* | 230 | 2 | `26 / 16` | `40° R` sweeping starlight viaduct, `bank -10°` | `-10 → -16` | **CP 2** on approach |
| 4 | `banked_corkscrew` *(Full 360° Spiral)* | 580 | 7 | `26 / 18` | Steady `360° R` inward-banked spiral (`R = 88 m`, `bank -28°`) | `-16 → -64` | `-8 m`/station descent (`-48 m` total); **CP 3 at 180° mid-spiral (`y = -40`)** so full spiral is raced cleanly (saving the Drop Shortcut for Expert Map 53!) |
| 5 | `normal` *(walled wind collar)* | 160 | 2 | `30 / 26` | Straightening off spiral into walled collar | `-64 → -68` | Clean alignment before gale |
| 6 | `crosswind_zone` *(3× Left Gale)* | 855 | 9 | `32 / 14` | Opposing **`50° R` sweeping ridge**, `bank 0°` | `-68 → -86` | `windDir: -1` (LEFT, `52–92 m/s²` + leftward yaw fighting your right-hand turn!) |
| 7 | `normal` *(exit collar)* → `finish_basin` | 685 | 6 | `32→36 / 24` | `120 m` walled collar (**CP 4**) → `45° L` downhill sweeper (`280 m`) → `finish_basin` (`285 m`) | `-86 → -96` | Fast midnight finish |

---

#### Map 49 — Geothermal Rift Split
- **File / ID:** `src/maps/map49_geothermal_rift_split.ts` | `id: 'map49_geothermal_rift_split'`
- **Meta:** Hard • `volcanic` • Point-to-Point • **1 Direct Mod-vs-Mod Fork (`fork_thermal_glide`)** • `~84°/km`, `76 m` drop • **2,880 m** • **Target Medals:** Gold `31.0 s`, Silver `36.0 s`, Bronze `79.0 s` (`2.55×`)
- **Identity & Best Mod:** *Thermal vs. Glide Crater Rim* — High-stakes Cooled-vs-Flying showdown (`fork_thermal_glide`) flowing directly onto an inside-abyss volcanic `rim_road` and an off-axis `funnel_narrows` boulder squeeze! *(Best Mod: Cooled / Flying)*
- **Ordered Elements:**

| # | Element (`feature`) | Len (m) | Stns | Width / Wall (m) | Curve & Banking | Elevation `y` (m) | Special Params & Checkpoints |
| :-: | :--- | :---: | :---: | :---: | :--- | :---: | :--- |
| 1 | `normal` *(volcanic launch)* | 260 | 3 | `30 / 28` | `40° L` descending canyon bend, `bank 10°` | `0 → -10` | **CP 1** at 110 m before `fromStation` |
| 2 | **FORK: `fork_thermal_glide`** | ~900 | Main 7 / Br 8 | `28–36 / 28` | **Main (`cooled`, cyan):** `~880 m` descending superheated `vent_floor` bore (`+24%/s` heat). **Branch (`flying`, emerald):** `~895 m` aerial `glide_valley` canyon (`-22 m` `3.0×`-drag floor). | `-10 → -34` | NO checkpoint inside fork; neck-and-neck (`~0.05 s`) Cooled vs Flying battle! |
| 3 | `normal` *(post-fork buffer)* | 250 | 2 | `28 / 38` | `45° R` tightening toward crater rim, `bank -8°` | `-34 → -40` | **CP 2** at **250 m past merge** |
| 4 | `rim_road` | 440 | 4 | `24 / 44` | `115° L` volcanic caldera rim ledge (`R ≈ 140 m`, `bank 7°` auto-inward) | `-40 → -48` | Rock wall outside, open lava abyss on inside of bend! **CP 3** on exit |
| 5 | `normal` *(kink into funnel)* | 180 | 2 | `28→50 / 26` | `35° R` lead-in bend, `bank -8°` | `-48 → -52` | Off-axis angle into stone gate |
| 6 | `funnel_narrows` | 460 | 4 | `165 / 18→22` | Straight wide caldera floor closing to `22 m` gate | `-52 → -62` | `entryOffsetFrac: 0.50`, `exitOffsetFrac: -0.55`; early line commitment around boulders |
| 7 | `normal` → `finish_basin` | 390 | 4 | `24→34 / 26` | `45° L` narrow gate exit (**CP 4** at 110 m past gate) → `finish_basin` (`240 m`) | `-62 → -76` | Blazing downhill volcanic finish |

---

#### Map 50 — Cloudleap Chasm *(DROP SHORTCUT #1 — Jump-with-a-Gap!)*
- **File / ID:** `src/maps/map50_cloudleap_chasm.ts` | `id: 'map50_cloudleap_chasm'`
- **Meta:** Hard • `skyway` • Point-to-Point • **DROP SHORTCUT #1 (Jump-with-a-Gap Drop!)** • `~86°/km`, `78 m` drop • **3,040 m** *(standard)* • **Target Medals:** Gold `33.5 s` *(calibrated to very good standard non-shortcut run!)*, Silver `39.0 s`, Bronze `85.5 s` (`2.55×`)
- **Identity & Best Mod:** *Skyway Gap Leap & Secret Lower-Deck Drop* — Home of **Drop Shortcut #1**: launch off a skyway `gap_ramp` over an `88 m` `void_gap` — jump straight onto the upper `landing_slope` and carve the scenic `cliff_shelf` switchback (standard route), OR angle `~18°` right off the lip across the open void to plummet `46 m` directly onto the gleaming lower `34 m` `bridge_deck` (`~2.5–3.2 s` saved!) before a high-speed off-axis `bowl_arena` finale! *(Best Mod: Flying / Stock)*
- **Ordered Elements:**

| # | Element (`feature`) | Len (m) | Stns | Width / Wall (m) | Curve & Banking | Elevation `y` (m) | Special Params & Checkpoints |
| :-: | :--- | :---: | :---: | :---: | :--- | :---: | :--- |
| 1 | `normal` → `bridge_deck` | 480 | 5 | `32→28 / 16` | `45° L` downhill skyway chute straightening for final `220 m` | `0 → -12` | **CP 1** at `~450 m` before `gap_ramp` lip (downhill-assisted: `0 km/h` respawn hits `385+ km/h` cleanly!) |
| 2 | `gap_ramp` → `void_gap` | 210 | 2 | `28 / 16` | Straight takeoff (`gap_ramp` `110 m`, `+2.8 m` `8°` lip) → `void_gap` (`voidGapLengthM: 88`) | `-12 → -12` | **DROP SHORTCUT #1 LAUNCH:** Aiming `~18° R` off lip sails `199 m` while `y > -26` (`-14 m` rel), arriving directly over Segment 5's `34 m` lower `bridge_deck` (`y = -58 m`), touchdown at `~278 m`! **ZERO CPs between CP 1 and CP 2!** |
| 3 | `landing_slope` *(Standard Route)* | 140 | 2 | `36 / 18` | Straight upper catch deck (`0°` heading, `65 m` left of lower deck) | `-22 → -28` | Clean standard landing (`0%` chance of accidental shortcut) |
| 4 | `cliff_shelf` *(Standard Switchback)* | 580 | 6 | `24 / 44` | Sweeping `200° R` descending cloud-cliff hairpin, `bank -6°` | `-28 → -58` | `shelfOpenSide: 'left'` (outer rock wall, open inner abyss); winds back forward underneath & right of Segment 2! |
| 5 | `bridge_deck` *(Lower Catch Deck)* | 380 | 4 | `34 / 14` | Straight/gentle `10°` lower skyway deck aligned along `18° R` chord from Segment 2 lip (`lat +55..+92 m`, `fwd 180..300 m`) | `-58 → -58` | **`46 m` below Segment 2 (`wallHeight: 14`)**; receives both standard switchback and Shortcut #1 drop! **CP 2 at 140 m PAST touchdown zone** |
| 6 | `normal` *(bent arena setup)* | 250 | 2 | `34 / 24` | `45° L` banked bend feeding off-axis into bowl, `bank 12°` | `-58 → -64` | High-speed setup into off-axis bowl |
| 7 | `bowl_arena` | 460 | 4 | `64 base / 22` | Straight centerline entered off `45° L` bend | `-64 → -70` | `entryOffsetFrac: -0.55`, `exitOffsetFrac: 0.55`; NO checkpoint inside; tight `11.5 m` outer rims vs `10 m` boulder slalom |
| 8 | `normal` → `finish_basin` | 540 | 5 | `34→36 / 22` | `40° R` skyway sweeper (**CP 3** 120 m past bowl) → `finish_basin` (`300 m`) | `-70 → -78` | Blazing high-altitude finish |

---

#### Map 51 — Acid Trench Risk-Run
- **File / ID:** `src/maps/map51_acid_trench_risk_run.ts` | `id: 'map51_acid_trench_risk_run'`
- **Meta:** Hard • `badlands` • Point-to-Point • **1 Risk-Reward Fork (`fork_hazard_cut`)** • `~84°/km`, `56 m` drop • **2,950 m** • **Target Medals:** Gold `33.0 s`, Silver `38.5 s`, Bronze `84.0 s` (`2.55×`)
- **Identity & Best Mod:** *Acid Trench Risk-Reward Agility* — Relentless low-air Badlands technical run combining `debris_field_slalom` (5 forced weaves), `fork_hazard_cut` (crimson gully + acid-pit ledge + off-camber cut vs lime cooling high road), and steep-walled `chicane_apron`! *(Best Mod: Nitro / Cooled)*
- **Ordered Elements:**

| # | Element (`feature`) | Len (m) | Stns | Width / Wall (m) | Curve & Banking | Elevation `y` (m) | Special Params & Checkpoints |
| :-: | :--- | :---: | :---: | :---: | :--- | :---: | :--- |
| 1 | `normal` *(badlands launch)* | 220 | 2 | `32 / 26` | `35° R` accelerating curve, `bank -10°` | `0 → -8` | Straightens into wreckage |
| 2 | `debris_field_slalom` | 500 | 5 | `34 / 26` | Gentle `20° L` arc, `bank 0°` | `-8 → -18` | 6 staggered turbine husks forcing 5 weaves; **CP 1** at 110 m before `fromStation` |
| 3 | **FORK: `fork_hazard_cut`** | ~780 | Main 7 / Br 7 | `24–34 / 26` | **Main (`risky`, crimson):** `~755 m` `gully_dropin` (`18 m` trench) + `hazard_pit` (`26 m` acid ledges) + slick `24 m` `off_camber` (`bank -10°`). **Branch (`safe`, lime):** `~835 m` wide `34 m` banked `water_ford` high road (`-26%/s`). | `-18 → -26` | NO checkpoint inside fork; Risky saves `~1.5–2.6 s` |
| 4 | `normal` *(post-fork buffer)* | 260 | 2 | `32 / 26` | `60° L` sweeping recovery bend, `bank 12°` | `-26 → -34` | **CP 2** at **260 m past merge** |
| 5 | `chicane_apron` | 380 | 4 | `32 / 20` | Straight `14 m` S-chicane w/ sheer `20 m` walls & striped kerbs | `-34 → -40` | Crisp reverse-thrust / differential flicks; **CP 3** on exit |
| 6 | `normal` → `finish_basin` | 810 | 7 | `30→34 / 26` | `75° R` then `50° L` fast banked canyon bends (`490 m`, `bank -14°/+12°`) → `finish_basin` (`320 m`) | `-40 → -56` | **CP 4** entering finale; rewards clean Nitro exit |

---

### TIER 4: EXPERT (+9 Maps: Maps 52–60 → 15 Expert Total)
*Includes Pure Glacier Razor Loop (Map 52), **Drop Shortcut #2** (Map 53), Expert Risk-Reward Loop (Map 54), 2 front-loaded `cave_mouth_jump` sprints (Maps 55 & 56), 2nd lit `precision_gate` (Map 57), fiery Volcanic & Glacier Expert forks (Maps 58 & 59), and the 60th-map ceremonial Starlight Continental Marathon (Map 60). `Bronze ≈ 2.65× Gold` (`Silver ≈ 1.16× Gold`).*

---

#### Map 52 — Frostbite Razor Loop
- **File / ID:** `src/maps/map52_frostbite_razor_loop.ts` | `id: 'map52_frostbite_razor_loop'`
- **Meta:** Expert • `glacier` • **3-Lap Loop (`isLoop: true, laps: 3`, CW, Pure — No Fork)** • Folded Hourglass GP (`28 m` relief) • **2,140 m/lap** (6,420 m total) • **Target Medals:** Gold `79.0 s` (`26.3 s/lap`), Silver `92.0 s`, Bronze `210.0 s` (`2.66×`)
- **Identity & Best Mod:** *Pure Glacier Ice Razor Circuit* — Streamlined from old Map 38 (`132 s`, 9 gimmicks) into an iconic, razor-sharp `~26.3 s/lap` pure ice mastery loop: `ice_sheet` → collinear `13 m` `ice_bridge` → `110°` sharp left `split_grip_curve` → climbing `rim_road` → visible-runout `humpback_crest`! *(Best Mod: Stock / Nitro)*
- **Ordered Elements:**

| # | Element (`feature`) | Len (m) | Stns | Width / Wall (m) | Curve & Banking | Elevation `y` (m) | Special Params & Checkpoints |
| :-: | :--- | :---: | :---: | :---: | :--- | :---: | :--- |
| 1 | `finish_basin` | 150 | 2 | `30 / 24` | Straight subzero launch | `0 → 0` | Start/Finish at stn 0 |
| 2 | `ice_sheet` | 320 | 3 | `46 / 22` | Sweeping `95° R` black-ice drift descending, `bank -6°` | `0 → -14` | Fast `441 km/h` glacier opening |
| 3 | `normal` *(collinear entry collar)* | 180 | 2 | `28 / 24` | **2 collinear straight stations (`0.0°` bend!)** | `-14 → -14` | Squares pod onto ice span; **CP 1** at start of collar |
| 4 | `ice_bridge` | 280 | 3 | `13 / 14` | **Dead-straight (`0.0°` spline curvature!)**, `bank 0°` | `-14 → -14` | Single high-wire abyss span per lap (`0.38×` grip, `~441 km/h`) |
| 5 | `normal` *(collinear exit runway)* | 180 | 2 | `28→36 / 24` | **2 collinear straight stations (`0.0°` bend!)** | `-14 → -14` | Zero pre-bend on bridge! **CP 2** at end of runway (`400–435 km/h` entry!) |
| 6 | `split_grip_curve` *(Glacier-Only)* | 300 | 5 | `36 / 24` | **Sharp flat `110° L` corner (`R ≈ 138 m`, `bankingDeg: 0`)** | `-14 → -14` | Must ride outer right `1.90×` basalt; `0.10×` inside ice washes into outer wall! |
| 7 | `normal` *(walled chute)* | 120 | 2 | `28 / 32` | Straight walled chute settling exit | `-14 → -10` | Safe transition from icy corner exit |
| 8 | `rim_road` | 300 | 3 | `24 / 44` | `95° L` climbing inside-abyss crater rim (`bank 7°`) | `-10 → +10` | Open abyss inside bend; **CP 3** at exit |
| 9 | `humpback_crest` → `normal` → `finish_basin` | 310 | 4 | `32→30 / 24` | `humpback_crest` (`150 m`, peak `+14 m`) → **`160 m` visible descending runout** (`bank -8°→0°`) into line | `+10 → +14 → 0` | Per-lap flare boost with clean visibility; **CP 4** at stn `N-1` (90 m before line) |

---

#### Map 53 — Helix Drop Sanctuary *(DROP SHORTCUT #2 — Corkscrew Drop!)*
- **File / ID:** `src/maps/map53_helix_drop_sanctuary.ts` | `id: 'map53_helix_drop_sanctuary'`
- **Meta:** Expert • `skyway` • Point-to-Point • **DROP SHORTCUT #2 (Corkscrew Mid-Spiral Drop!)** • `~92°/km`, `98 m` drop • **2,950 m** *(standard)* • **Target Medals:** Gold `34.0 s` *(calibrated to very good standard full-corkscrew run!)*, Silver `39.5 s`, Bronze `90.0 s` (`2.65×`)
- **Identity & Best Mod:** *Inward-Banked Corkscrew & Precision Inner-Edge Drop* — Front-loads `overhang_gate` early in Sector 1 (never at the end!), then showcases **Drop Shortcut #2**: drive the opening `~200°` of the descending `-26°` `banked_corkscrew`, then either carve the full spiral + S-ramp (standard route) OR drop off the inner open edge `40 m` down onto the co-aligned `22 m` lower exit `bridge_deck` (`~2.5–3.5 s` saved!) into a blazing `520+ km/h` crest finale! *(Best Mod: Flying / Stock)*
- **Ordered Elements:**

| # | Element (`feature`) | Len (m) | Stns | Width / Wall (m) | Curve & Banking | Elevation `y` (m) | Special Params & Checkpoints |
| :-: | :--- | :---: | :---: | :---: | :--- | :---: | :--- |
| 1 | `normal` *(skyway corner + sightline)* | 300 | 3 | `30 / 26` | `85° L` skyway bend (`150 m`) → **`150 m` clear forward sightline** | `0 → -6` | **CP 1** at corner exit (`150 m` before overhang); `~1.7 s` clear read of orange brow beacons |
| 2 | `overhang_gate` *(Sector 1 Gate)* | 200 | 2 | `30 / 28` | Straight `3.9 m` crest under `7.9 m` fatal low brow | `-6 → -10` | Front-loaded at ~9 s (fast resets!); lift cleanly before crest |
| 3 | `bridge_deck` *(corkscrew entry)* | 220 | 2 | `26 / 16` | `35° R` open-edge viaduct, `bank -10°` | `-10 → -12` | **CP 2** at `130 m` before corkscrew entry (**ZERO CPs between CP 2 and CP 3!**) |
| 4 | `banked_corkscrew` *(The Sanctuary)* | 600 | 7 | `26 / 18` | Descending `360° R` inward-banked spiral (`R = 95 m`, `bank -26°`, `-8 m`/stn) | `-12 → -60` | **DROP SHORTCUT #2 LAUNCH at `~200°` (`y = -32 m`):** Cutting off inner edge stays `y > -46` (`-14 m` rel) for `0.86 s` (`~78 m`), entering directly over Segment 6's co-aligned `22 m` lower `bridge_deck` (`y = -72 m`, `40 m` below), touching down at `~142 m`! |
| 5 | `bridge_deck` *(Standard Lower Ramp)* | 260 | 3 | `24 / 14` | Descending `75° R→L` S-ramp joining lower viaduct (`~3.0 s` extra vs drop) | `-60 → -72` | Standard route smoothly continues from `360°` corkscrew exit |
| 6 | `bridge_deck` *(Lower Catch Viaduct)* | 340 | 4 | `22→30 / 14` | Co-aligned within `~12°` of Segment 4's `200°` inner-drop chord (`wallHeight: 14`) | `-72 → -74` | Catches both standard route & Shortcut #2 drop (`40 m` below upper corkscrew!); **CP 3 at `135 m` PAST touchdown zone** |
| 7 | `humpback_crest` → `normal` *(Speed Finale)* | 640 | 6 | `32 / 24` | `35° L` bend (`180 m`) → downhill `humpback_crest` (`160 m`, `-14 m` drop) → `300 m` visible wide runout | `-74 → -94` | Exhilarating `520+ km/h` boosted downhill climax! **CP 4** entering basin |
| 8 | `finish_basin` | 390 | 3 | `36 / 22` | `20° R` sweeping cloud finish | `-94 → -98` | Clean high-speed finish |

---

#### Map 54 — Crystal Abyss Circuit *(Loop Fork #4 of 4)*
- **File / ID:** `src/maps/map54_crystal_abyss_loop.ts` | `id: 'map54_crystal_abyss_loop'`
- **Meta:** Expert • `desert_geode` • **3-Lap Loop (`isLoop: true, laps: 3`, CCW, WITH FORK: `fork_abyss_shortcut`)** • Angular GP (`26 m` relief) • **2,100 m/lap** (6,300 m total) • **Target Medals:** Gold `77.0 s` (`25.7 s/lap`), Silver `90.0 s`, Bronze `204.0 s` (`2.65×`)
- **Identity & Best Mod:** *3-Lap Razor Bridge Risk-Reward Loop* — First-ever Expert `desert_geode` map! Three tense `~25.7 s/lap` laps pairing steep-walled `chicane_apron` with `fork_abyss_shortcut` — thread the narrow `15 m`/`22 m` crumbling crystal viaduct three times in a row for #1, or bail onto the safe lime `water_ford` arc! *(Best Mod: Nitro / Stock)*
- **Ordered Elements:**

| # | Element (`feature`) | Len (m) | Stns | Width / Wall (m) | Curve & Banking | Elevation `y` (m) | Special Params & Checkpoints |
| :-: | :--- | :---: | :---: | :---: | :--- | :---: | :--- |
| 1 | `finish_basin` → `normal` | 150 | 2 | `32 / 24` | Straight → `25° L`, `bank 6°` | `0 → -2` | Start/Finish at stn 0 |
| 2 | `chicane_apron` | 320 | 3 | `32 / 20` | Straight `14 m` S-chicane w/ sheer `20 m` crystal walls | `-2 → -8` | Technical wall-to-wall flicks |
| 3 | `normal` *(approach corner)* | 220 | 2 | `30 / 26` | `90° L` banked canyon corner climbing onto chasm rim, `bank 14°` | `-8 → +10` | **CP 1** at 110 m before `fromStation` (`fromStation = 6`) |
| 4 | **FORK: `fork_abyss_shortcut`** | ~815 | Main 8 / Br 7 | `15–34 / 14–26` | **Main (`risky`, crimson):** `~805 m` straight `15 m` `bridge_deck` + `22 m` `crumbling_bridge` center-spine cut over bottomless chasm (walled entry/exit collars). **Branch (`safe`, lime):** `~900 m` wide `34 m` banked `water_ford` canyon sweep (`-26%/s`). | `+10 → +10` | `fromStation: 6, toStation: 14`; NO checkpoint inside fork; Risky saves `~1.4–1.8 s/lap` |
| 5 | `normal` *(post-merge hairpin)* | 250 | 2 | `30 / 26` | `100° L` descending banked crystal turn, `bank 16°` | `+10 → -12` | **CP 2** at **250 m past merge** |
| 6 | `tabletop_jump` → `normal` → `finish_basin` | 345 | 4 | `32 / 24` | Climbing `tabletop_jump` (`175 m`, per-lap flare hop!) → `65° L` sweeper (`170 m`) to line | `-12 → 0` | **CP 3** at stn `N-1` (90 m before line) |

---

#### Map 55 — Abyssal Needle
- **File / ID:** `src/maps/map55_abyssal_needle.ts` | `id: 'map55_abyssal_needle'`
- **Meta:** Expert • `badlands` • Point-to-Point • **1 Split-Route Fork (`fork_cavern_shelf`) + Front-Loaded `cave_mouth_jump`** • `~88°/km`, `82 m` drop • **2,980 m** • **Target Medals:** Gold `33.0 s`, Silver `38.5 s`, Bronze `87.5 s` (`2.65×`)
- **Identity & Best Mod:** *Front-Loaded Cave-Mouth Needle & Cavern/Shelf Split* — Applies Review 1–3's #1 fix: moves `cave_mouth_jump` right into **Sector 1 (~9 s in!)** with a standstill-calibrated checkpoint (`~35 m` before span = `~101 m` to ramp lip → `~260 km/h` dead-center!), then opens into `fork_cavern_shelf` and a huge chasm plunge finale! *(Best Mod: Cooled / Stock)*
- **Ordered Elements:**

| # | Element (`feature`) | Len (m) | Stns | Width / Wall (m) | Curve & Banking | Elevation `y` (m) | Special Params & Checkpoints |
| :-: | :--- | :---: | :---: | :---: | :--- | :---: | :--- |
| 1 | `normal` *(quick bend + sighting straight)* | 300 | 3 | `28 / 28` | `120° R` canyon bend (`160 m`) → **`140 m` straight level sightline** | `0 → 0` | **CP 1 placed `35 m` BEFORE `featSpanStart` (`101 m` before ramp lip!)**: live runs get `1.7 s` sightline to feather into `245–265 km/h`; `0 km/h` respawn hits `~260 km/h` dead-center! |
| 2 | `cave_mouth_jump` *(Sector 1 Gate)* | 380 | 4 | `28 / 28` | Dead-straight level span (`34 m` marked + `32 m` `+4.5 m` ramp + `90 m` chasm + `224 m` cavern runout) | `0 → 0` | Thread the `9.5 m` beacon-framed cliff portal at `230–275 km/h` (sweet spot `245–265 km/h`); NO checkpoint inside! |
| 3 | `normal` *(cavern exit)* | 240 | 2 | `28 / 28` | `50° L` descending bend straightening into fork, `bank 10°` | `0 → -14` | **CP 2** at 110 m before `fromStation` |
| 4 | **FORK: `fork_cavern_shelf`** | ~900 | Main 8 / Br 7 | `24–32 / 28–44` | **Main (`cooled`, cyan):** `~875 m` pitch-dark geothermal `cave` + `stalactite_corridor` + superheated `vent_floor`. **Branch (`none`, slate):** `~930 m` sunlit outer `cliff_shelf` (`shelfOpenSide: 'right'`) + `kicker_rollers` boost chains. | `-14 → -28` | NO checkpoint inside fork; Cooled vs Stock + cliff-edge risk |
| 5 | `normal` *(post-fork buffer)* | 260 | 2 | `30 / 28` | `65° R` sweeping badlands turn, `bank -14°` | `-28 → -40` | **CP 3** at **260 m past merge** |
| 6 | `jump_lip` → `chasm_floor` → `landing_slope` | 480 | 4 | `30→36 / 30` | Straight canyon plunge (`+5 m` lip → `-34 m` chasm drop) | `-40 → -74` | Heroic late-run flare jump! **CP 4** at landing runout |
| 7 | `normal` → `finish_basin` | 420 | 4 | `34→36 / 24` | `40° L` boosted finish sweeper | `-74 → -82` | Blazing `550+ km/h` canyon finish |

---

#### Map 56 — Sunscorch Needle Run
- **File / ID:** `src/maps/map56_sunscorch_needle.ts` | `id: 'map56_sunscorch_needle'`
- **Meta:** Expert • `desert` • Point-to-Point • **1 Split-Route Fork (`fork_twin_gaps`) + 2nd Front-Loaded `cave_mouth_jump`** • `~84°/km`, `78 m` drop • **3,040 m** • **Target Medals:** Gold `33.5 s`, Silver `39.0 s`, Bronze `89.0 s` (`2.66×`)
- **Identity & Best Mod:** *Desert Cliff-Portal Needle & Twin-Gaps Showdown* — First-ever Expert `desert` map! Second appearance of `cave_mouth_jump` (early Sector 1, left-hand sandstone canyon approach into sunlit cliff mouth!), flowing into `fork_twin_gaps` and a fast `gully_dropin` trench finale! *(Best Mod: Nitro / Flying)*
- **Ordered Elements:**

| # | Element (`feature`) | Len (m) | Stns | Width / Wall (m) | Curve & Banking | Elevation `y` (m) | Special Params & Checkpoints |
| :-: | :--- | :---: | :---: | :---: | :--- | :---: | :--- |
| 1 | `normal` *(left bend + sightline)* | 310 | 3 | `28 / 28` | `110° L` sandstone bend (`165 m`) → **`145 m` straight level sightline** | `0 → 0` | **CP 1 placed `35 m` BEFORE `featSpanStart` (`101 m` to ramp lip)**: zero-softlock standstill respawn! |
| 2 | `cave_mouth_jump` *(Sector 1 Gate)* | 380 | 4 | `28 / 28` | Dead-straight level span across sunlit sandstone chasm | `0 → 0` | `230–275 km/h` cliff portal window; early at ~9.5 s; NO checkpoint inside! |
| 3 | `normal` *(desert exit curve)* | 260 | 2 | `30 / 26` | `55° R` fast sandstone curve, `bank -12°` | `0 → -14` | **CP 2** at 110 m before `fromStation` |
| 4 | **FORK: `fork_twin_gaps`** | ~950 | Main 8 / Br 9 | `28–38 / 26` | **Main (`nitro`, orange — also favors Flying):** `~905 m` steep `+26 m` climb → `gap_ramp` + `118 m` `void_gap` → `landing_slope`. **Branch (`none`, slate — Stock/Cooled):** `~1,000 m` diagonal full-speed runway → `gap_ramp` + `124 m` downhill `void_gap` → `38 m` landing runout. | `-14 → -28` | NO checkpoint inside fork; verified uphill Nitro/Flying cut vs full-speed Stock/Cooled runway |
| 5 | `normal` *(post-fork buffer)* | 280 | 3 | `30 / 26` | `60° L` banked desert curve, `bank 12°` | `-28 → -42` | **CP 3** at **280 m past merge** |
| 6 | `gully_dropin` | 220 | 2 | `28 / 28` | Straight level rims (`10 m` trench, tightens to `18 m`), `bank 0°` | `-42 → -42` | NO checkpoint inside; commit line into narrow sandstone trench |
| 7 | `normal` → `finish_basin` | 640 | 6 | `30→36 / 24` | `50° R` downhill sandstone sweeper (**CP 4** 110 m past gully) → `finish_basin` (`320 m`) | `-42 → -70` | High-speed sunlit finish |

---

#### Map 57 — Obsidian Razor Narrows
- **File / ID:** `src/maps/map57_obsidian_razor_narrows.ts` | `id: 'map57_obsidian_razor_narrows'`
- **Meta:** Expert • `starlight` • Point-to-Point • **1 Direct Mod-vs-Mod Fork (`fork_thermal_glide`) + 2nd Lit `precision_gate`** • `~84°/km`, `72 m` drop • **2,960 m** • **Target Medals:** Gold `32.5 s`, Silver `38.0 s`, Bronze `86.0 s` (`2.65×`)
- **Identity & Best Mod:** *Sighted Midnight Narrows & Thermal-Glide Rift* — Second appearance of `precision_gate` (front-loaded in Sector 1 with a **`200 m` well-lit straight** — zero dark-to-slit blind trap!), followed by Cooled-vs-Flying `fork_thermal_glide` and a blistering pitch-dark `obsidian_trench` finale! *(Best Mod: Cooled / Flying)*
- **Ordered Elements:**

| # | Element (`feature`) | Len (m) | Stns | Width / Wall (m) | Curve & Banking | Elevation `y` (m) | Special Params & Checkpoints |
| :-: | :--- | :---: | :---: | :---: | :--- | :---: | :--- |
| 1 | `normal` *(lit sighting straight)* | 210 | 2 | `32 / 26` | Slight `10° L` start → **`200 m` well-lit straight** | `0 → -6` | **CP 1** at 100 m before opening; full `1.8 s` sightline! |
| 2 | `precision_gate` *(Sector 1 Gate)* | 400 | 4 | `140 → 6.2 / 26` | Sharp off-axis closing canyon into `6.2 m` slim throat (`40 m`) | `-6 → -14` | `entryOffsetFrac: 0.45`, `exitOffsetFrac: -0.50` (opposite diagonal from Map 47!); NO checkpoint inside |
| 3 | `normal` *(exhale + approach)* | 280 | 3 | `28 / 28` | `150 m` clean exhale → `55° R` bend, `bank -12°` | `-14 → -22` | **CP 2** at 110 m before `fromStation` |
| 4 | **FORK: `fork_thermal_glide`** | ~900 | Main 7 / Br 8 | `28–36 / 28` | **Main (`cooled`, cyan):** `~880 m` superheated `vent_floor` descent. **Branch (`flying`, emerald):** `~895 m` aerial `glide_valley` canyon. | `-22 → -46` | NO checkpoint inside fork |
| 5 | `normal` *(post-fork buffer)* | 260 | 2 | `28 / 38` | `50° L` banked starlight bend, `bank 12°` | `-46 → -54` | **CP 3** at **260 m past merge** |
| 6 | `obsidian_trench` | 480 | 5 | `25 / 42` | Pitch-dark `85°` L-R tightening obsidian S-bends, `bank 9°/-9°` | `-54 → -64` | Slick `0.78×` grip navigated strictly by indigo floor edge veins & beacons! **CP 4** on exit |
| 7 | `normal` → `finish_basin` | 430 | 4 | `30→34 / 26` | `35° R` fast midnight descent (`180 m`) → `finish_basin` (`250 m`) | `-64 → -72` | Clean Starlight finish |

---

#### Map 58 — Magma Trench Reckoning
- **File / ID:** `src/maps/map58_magma_trench_reckoning.ts` | `id: 'map58_magma_trench_reckoning'`
- **Meta:** Expert • `volcanic` • Point-to-Point • **1 Risk-Reward Fork (`fork_hazard_cut`)** • `~86°/km`, `68 m` drop • **2,980 m** • **Target Medals:** Gold `33.5 s`, Silver `39.0 s`, Bronze `89.0 s` (`2.66×`)
- **Identity & Best Mod:** *Molten Magma, Blast-Walls & Hazard-Cut Crucible* — Intense volcanic tech sprint pairing a searing `140°` `magma_wall_bend`, a tight `650 m` `barrier_hurdle` blast-wall gauntlet, and `fork_hazard_cut` (crimson lava ledges + off-camber vs lime cooling water detour)! *(Best Mod: Cooled / Nitro)*
- **Ordered Elements:**

| # | Element (`feature`) | Len (m) | Stns | Width / Wall (m) | Curve & Banking | Elevation `y` (m) | Special Params & Checkpoints |
| :-: | :--- | :---: | :---: | :---: | :--- | :---: | :--- |
| 1 | `normal` *(caldera launch)* | 220 | 2 | `28 / 28` | `40° R` accelerating volcanic chute, `bank -10°` | `0 → -8` | Quick launch into magma heat |
| 2 | `magma_wall_bend` | 380 | 4 | `27 / 30` | Tight `140° R` molten lava-wall hairpin, `bank -8°` | `-8 → -18` | Intense `+55%/s` inner turbine heating (`13.5 m` reach); **CP 1** on exit |
| 3 | `barrier_hurdle` *(Expert Gauntlet)* | 650 | 7 | `34 / 28` | Slight `15° L` bend, `bank 0°` | `-18 → -30` | Tighter `34 m` Expert blast-wall gauntlet cycling all 5 archetypes (twin-wing `8.2 m` slits, `5.6 m` islands, ramps) |
| 4 | `normal` *(fork setup)* | 230 | 2 | `28 / 28` | `55° L` banked turn into fork, `bank 12°` | `-30 → -36` | **CP 2** at 110 m before `fromStation` |
| 5 | **FORK: `fork_hazard_cut`** | ~780 | Main 7 / Br 7 | `24–34 / 26` | **Main (`risky`, crimson):** `~755 m` `gully_dropin` + `hazard_pit` narrow molten perimeter ledges + slick `24 m` `off_camber`. **Branch (`safe`, lime):** `~835 m` wide `34 m` cooling `water_ford` detour. | `-36 → -48` | NO checkpoint inside fork; huge late-race heat/hull tension after magma + hurdles! |
| 6 | `normal` *(post-fork buffer)* | 260 | 2 | `30 / 28` | `60° R` banked basalt sweeper, `bank -14°` | `-48 → -58` | **CP 3** at **260 m past merge** |
| 7 | `normal` → `finish_basin` | 460 | 4 | `30→34 / 26` | `45° L` fast downhill volcanic berm (`210 m`) → `finish_basin` (`250 m`) | `-58 → -68` | Fast basalt finish |

---

#### Map 59 — Crevasse Twin-Span
- **File / ID:** `src/maps/map59_crevasse_twin_span.ts` | `id: 'map59_crevasse_twin_span'`
- **Meta:** Expert • `glacier` • Point-to-Point • **1 Split-Route Fork (`fork_glide_ladder`) + Glacier `split_grip_curve` & `rock_bridge_pair`** • `~84°/km`, `84 m` drop • **3,200 m** • **Target Medals:** Gold `35.0 s`, Silver `40.5 s`, Bronze `93.0 s` (`2.66×`)
- **Identity & Best Mod:** *Twin Void Spans, Razor Split-Grip & Glacial Glide Fork* — Front-loads a thrilling `980 m` `rock_bridge_pair` over a subzero glacial crevasse, sweeps into Expert's sharpest `115°` flat left `split_grip_curve` (**glacier-only!**), and closes with `fork_glide_ladder` (Flying glides the glacier trough vs Stock cascades down ice terraces)! *(Best Mod: Flying / Stock)*
- **Ordered Elements:**

| # | Element (`feature`) | Len (m) | Stns | Width / Wall (m) | Curve & Banking | Elevation `y` (m) | Special Params & Checkpoints |
| :-: | :--- | :---: | :---: | :---: | :--- | :---: | :--- |
| 1 | `normal` *(glacial sighting straight)* | 240 | 2 | `28 / 26` | `20° L` start → **`130 m` straight sighting approach** | `0 → -6` | **CP 1** at 110 m before twin spans |
| 2 | `rock_bridge_pair` *(Sector 1 Gate)* | 980 | 10 | `28 / 22` | Gentle `2°`/stn arc over icy crevasse | `-6 → -20` | 5 randomized split spans (amber broken / emerald intact beacons, 4–5 side changes); NO checkpoint inside |
| 3 | `normal` *(settling runway)* | 220 | 2 | `30→36 / 24` | Straight-to-gentle `15° R` glacier runout | `-20 → -26` | **CP 2** entering split-grip at `~410–440 km/h` |
| 4 | `split_grip_curve` *(Glacier-Only)* | 310 | 5 | `36 / 24` | **Sharpest flat `115° L` corner (`R ≈ 135 m`, `bankingDeg: 0`)** | `-26 → -26` | Inside `0.10×` ice slams straight into outer right wall; `1.90×` outer right basalt carves cleanly! |
| 5 | `normal` *(walled chute → fork)* | 260 | 3 | `30 / 28` | `140 m` walled exit chute → `35° R` into fork mouth | `-26 → -34` | **CP 3** at 110 m before `fromStation` |
| 6 | **FORK: `fork_glide_ladder`** | ~900 | Main 8 / Br 8 | `28–36 / 26` | **Main (`flying`, emerald):** `~895 m` `glide_valley` subzero trough. **Branch (`none`, slate):** `~895 m` `stepped_cascade` ice ladder (Stock `615+ km/h` boost chain!). | `-34 → -62` | NO checkpoint inside fork |
| 7 | `normal` → `finish_basin` | 290 | 3 | `32→36 / 24` | **CP 4 at `200 m` past merge** → `45° R` downhill glacial finish (`90 m` + `200 m` basin) | `-62 → -84` | Blazing downhill finish! |

---

#### Map 60 — Supernova Crucible *(60th-Map Grand Continental Marathon Finale)*
- **File / ID:** `src/maps/map60_supernova_crucible.ts` | `id: 'map60_supernova_crucible'`
- **Meta:** Expert • `starlight` • **3+ Min Grand Continental Marathon (3 Spaced Forks, Zero Late-Run Binary Death Traps!)** • `~84°/km`, `158 m` drop • **~11,600 m** • **Target Medals:** Gold `136.0 s`, Silver `158.0 s`, Bronze `360.0 s` (`2.65×`)
- **Identity & Best Mod:** *60th-Map Starlight Continental Marathon* — Celebratory 4-sector grand odyssey uniting Podmania's greatest terrain hits with **11 evenly spaced checkpoints (~10–12 s apart)**, **3 spaced-out signature forks (~3.5 km apart)**, and **ZERO 1-meter binary insta-wreck traps (`precision_gate`, `overhang_gate`, `cave_mouth_jump` stay strictly on short sprints!)** so marathon attempts stay thrilling from start to finish! *(Best Mod: All-Rounder — Stock / Cooled / Flying / Nitro all competitive across 4 sectors!)*
- **Ordered Elements (4 Escalating Sectors):**

| Sector & # | Element (`feature`) | Len (m) | Stns | Width / Wall (m) | Curve & Banking | Elevation `y` (m) | Special Params & Checkpoints |
| :--- | :--- | :---: | :---: | :---: | :--- | :---: | :--- |
| **S1.1** | `normal` → `ion_conduit` | 940 | 9 | `34 / 28` | `35° L` banked opener (`140 m`) → `800 m` sweeping S-curve `ion_conduit` (`0%/s` heat) | `0 → -14` | Immediate turn at launch; builds `~500 km/h` |
| **S1.2** | `kicker_ramp` → `wallride_bowl` | 720 | 6 | `46→38 / 34` | Straight orbital `kicker_ramp` (`380 m`, `-46 m` plunge) → `65° R` `wallride_bowl` (`340 m`, `bank -24°`) | `-14 → -64` | Carry `640+ km/h` flare boost around bowl! **CP 1** on exit (`~1,660 m`) |
| **S1.3** | `crosswind_zone` *(3× Left Gale)* | 820 | 8 | `32 / 14` | `100 m` collars + `820 m` `windDir: -1` LEFT gale on opposing `45° R` ridge | `-64 → -78` | **CP 2** in exit collar (`~2,680 m`, 110 m before Fork 1) |
| **S1.4** | **FORK 1: `fork_cavern_shelf`** | ~910 | M8 / B7 | `24–32 / 28–44` | **Main (`cooled`):** `cave` + `stalactite_corridor` + `vent_floor`. **Branch (`none`):** `cliff_shelf` (`right`) + `kicker_rollers`. | `-78 → -86` | NO checkpoint inside fork; **CP 3** at `240 m` past merge (`~3,830 m`) |
| **S2.1** | `rim_road` → `crater_crossing` | 780 | 7 | `24→72 / 44–22` | `120° L` inside-abyss `rim_road` (`460 m`, `bank 7°`) → `35° R` kink (`120 m`) → `crater_crossing` (`200 m`) | `-86 → -98` | **CP 4** after crater (`~4,610 m`) |
| **S2.2** | `lunar_craters` → `normal` | 740 | 7 | `62→30 / 26` | Sweeping `65° R` `lunar_craters` (`500 m`) → `240 m` taper to fork | `-98 → -106` | **CP 5** at 110 m before Fork 2 (`~5,350 m`) |
| **S2.3** | **FORK 2: `fork_twin_gaps`** | ~950 | M8 / B9 | `28–38 / 26` | **Main (`nitro`/Flying):** `+26 m` climb → `gap_ramp` + `118 m` `void_gap`. **Branch (`none`/Cooled):** full-speed runway → `gap_ramp` + `124 m` downhill `void_gap`. | `-106 → -116` | NO checkpoint inside fork; **CP 6** at `260 m` past merge (`~6,560 m`) |
| **S3.1** | `funnel_narrows` → `normal` | 740 | 7 | `165→24→34 / 20–26` | `35° L` kink → `funnel_narrows` (`460 m`, `entry 0.45 / exit -0.50`) → `280 m` banked exit | `-116 → -124` | **CP 7** at `120 m` past stone gate (`~7,300 m`) |
| **S3.2** | `debris_field_slalom` → `asymmetric_fork` | 880 | 9 | `34→44 / 26` | `debris_field_slalom` (`500 m`, 5 weaves) → `40° L` `asymmetric_fork` (`380 m`, cooling `-26%/s` blue groove) | `-124 → -132` | **CP 8** at 110 m before Fork 3 (`~8,180 m`) |
| **S3.3** | **FORK 3: `fork_abyss_shortcut`** | ~830 | M8 / B7 | `15–34 / 14–26` | **Main (`risky`, crimson):** `15 m` `bridge_deck` + `22 m` `crumbling_bridge`. **Branch (`safe`, lime):** `34 m` banked `water_ford` detour. | `-132 → -132` | High-stakes Sector 3 risk call! **CP 9** at `250 m` past merge (`~9,260 m`) |
| **S4.1** | `barrier_hurdle` *(Finale Gauntlet)* | 660 | 7 | `36 / 26` | Gentle `20° R` blast-wall gauntlet (cycling all 5 archetypes) | `-132 → -138` | **CP 10** after hurdles (`~9,920 m`, **`>= 950 m` before final `void_gap` lip!**) |
| **S4.2** | `normal` → `ion_conduit` → `jump_lip` → `void_gap` → `landing_slope` → `finish_basin` | 1,680 | 15 | `34→42→38 / 28` | `150 m` downhill chute → `800 m` sweeping `ion_conduit` (`0%/s` heat) → `+5.5 m` `jump_lip` (`75 m`) → **`90 m` `void_gap`** → `-20 m` `landing_slope` (`180 m`, `42 m` wide) → curving `finish_basin` (`385 m`) | `-138 → -158` | **CP 11** at `~560 m` before `jump_lip` (soft-lock-free from `0 km/h` respawn!); heroic `180 m` starlight finale leap! |

---

## Proposed Changes

### 1. New Map Definitions (`src/maps/`)
#### [NEW] `src/maps/map26_astral_basin_loop.ts` – `src/maps/map60_supernova_crucible.ts` (35 files)
- Create all 35 `MapDefinition` modules following the exact TypeScript interfaces in [types.ts](file:///c:/Users/Admin/Projekty/podmania/src/types.ts) and fork builder pattern from [devTestMaps.ts](file:///c:/Users/Admin/Projekty/podmania/src/maps/dev/devTestMaps.ts).
- All 35 maps use deterministic 3D station geometry (`pos`, `canyonWidth`, `wallHeight`, `bankingDeg`, `feature`, `checkpoint`, plus `entryOffsetFrac`, `exitOffsetFrac`, `windDir`, `shelfOpenSide`, `voidGapLengthM`, and `forks` where specified).
- Keep all 25 existing base maps (`map1_*.ts` – `map25_*.ts`) **100% untouched**.

---

### 2. Map Registry (`src/maps/`)
#### [MODIFY] [mapRegistry.ts](file:///c:/Users/Admin/Projekty/podmania/src/maps/mapRegistry.ts)
- Import all 35 new map constants (`MAP26_ASTRAL_BASIN_LOOP` – `MAP60_SUPERNOVA_CRUCIBLE`).
- Append them inside `MAP_REGISTRY` grouped cleanly into the four existing difficulty sections so each tier lists **15 maps** in progressive order:
  - **Easy (15):** Original 6 (`1, 6, 7, 8, 9, 10`) + New 9 (`26–34`)
  - **Medium (15):** Original 7 (`3, 4, 11, 12, 13, 14, 15`) + New 8 (`35–42`)
  - **Hard (15):** Original 6 (`2, 5, 16, 17, 18, 19`) + New 9 (`43–51`)
  - **Expert (15):** Original 6 (`20, 21, 22, 23, 24, 25`) + New 9 (`52–60`)
- Verify UI auto-adaptation: [HudController.ts](file:///c:/Users/Admin/Projekty/podmania/src/ui/HudController.ts#L1055-L1250) already derives tier counts, star totals (`15 * 3 = 45` per tier, `180` total), leaderboard map dropdowns, and `.map-grid` responsive CSS cards dynamically from `MAP_REGISTRY`.

---

### 3. Cloud Leaderboard Validation Rules (`firebase/`)
#### [MODIFY] [firestore.rules](file:///c:/Users/Admin/Projekty/podmania/firebase/firestore.rules)
- Update line 18 in `isValidPlayerEntry`:
```diff
           && entry.maps is map
-          && entry.maps.size() <= 50;
+          && entry.maps.size() <= 100;
```
- Prevents Firestore write rejections once players record times on more than 50 of the 60 playable tracks.

---

### 4. Documentation (`docs/`)
#### [MODIFY] [terrain-elements-catalog.md](file:///c:/Users/Admin/Projekty/podmania/docs/terrain-elements-catalog.md)
- Update the **Maps Reference (Categorized by Difficulty)** section to list all 60 playable maps (15 per difficulty).
- Add a **"Maps Where It Appears"** column to all New Elements / Wide-Track / Split Routes / Technique / Starlight tables reflecting all 35 new maps.

---

## Verification Plan

### Automated Build & Headless Physics Verification
All verification scripts will run against the real `TrackBuilder`, `PodPhysics`, and `CheckpointSystem` (placed temporarily in the scratch directory `<Artifact Directory>/scratch/` so no stray test files pollute the repo):

1. **TypeScript & Production Bundle Build:**
   - Run `npm run build` (`tsc --noEmit && vite build`) and confirm **0 errors / 0 warnings**.
2. **Comprehensive Headless Geometry, Coverage & Physics Audit (All 60 Playable Maps + 8 Dev Maps):**
   - **Zero NaN Vertices & Clean Mesh Build:** Instantiate `new TrackBuilder(map)` for all 68 maps (25 base + 35 new + 8 dev maps); assert zero NaN/Infinity coordinates in slices, meshes, and branches.
   - **100% `>= 2×` Coverage Audit:** Programmatically verify every active new `TrackFeature` (all 34 new features including the 5 fork sub-features) AND every `ForkElementId` (all 10 forks) appears on **`>= 2` distinct maps** across Maps 26–60; assert `crosswind_zone` `windDir: 1` (`>= 2×`), `windDir: -1` (`>= 2×`), and `asymmetric_fork` (`>= 2×`); assert **`0` occurrences** of `silt_trench`, `funnel_squeeze`, `double_apex`, and removed legacy elements; assert `split_grip_curve` appears **only** on `glacier` maps.
   - **Roster & Metadata Audit:** Confirm `MAP_REGISTRY.length === 60`, exactly `15` maps per difficulty tier, unique `id`s, zero changes to Maps 1–25, and `Bronze / Gold` ratios match tier targets (`2.35×` / `2.45×` / `2.55×` / `2.65×`).
   - **Track Geometry & Curvature Audit:** Verify P2P heading change (`65–110°/km`), elevation relief, loop closure smoothness (`isLoop: true`), lateral separation (`>= 120 m`) on all loops and forks, `0.0°` curvature across every `ice_bridge` span (Maps 45 & 52), and `>= 38 m` vertical clearance + zero ceilinged-feature overlap at all 3D crossings (Maps 35, 50, 53).
   - **Checkpoint & Respawn Safety Audit:**
     - Verify every post-fork checkpoint's built `cp.distance` is **`>= 80 m` past the fork merge** on all 19 fork maps (including all 4 fork loops: Maps 36, 43, 44, 54!).
     - Verify **zero checkpoints** inside `pinch_chicane`, `gully_dropin`, `bowl_arena`, `rock_bridge_pair`, `precision_gate`, `cave_mouth_jump`, any fork, or between the upper drop-off and lower catch zone of Maps 50 & 53.
     - Simulate **`0 km/h` standstill checkpoint respawn** on every `void_gap` (Maps 50, 56, 60) and `cave_mouth_jump` (Maps 55, 56), confirming 100% soft-lock-free clearance!
     - Simulate **non-flaring Stock runs** on Easy Map 28 (`Alpine Ski Jump`), confirming both `kicker_ramp` landings survive cleanly without wrecking.
     - Simulate **`split_grip_curve`** on glacier Maps 45, 52, and 59, confirming icy inside washes wide while outer basalt carves cleanly.
   - **Drop Shortcut Physics Verification (Maps 50 & 53):**
     - Headlessly simulate both **Drop Shortcut #1** (Map 50 `~18° R` off `gap_ramp` onto lower `bridge_deck`) and **Drop Shortcut #2** (Map 53 inner-edge cut at `~200°` of `banked_corkscrew` onto lower `bridge_deck`) at 120 Hz: confirm `isAboveLowerTrack` keeps the pod alive for every tick below `-14 m`, touchdown + flare grants `0%` hull damage, checkpoints register cleanly to finish, and time saved is `~2.5–3.5 s`!
   - **4-Mod Autopilot + Flare Medal Calibration:**
     - Run a 120 Hz flaring autopilot across all 35 maps (standard non-shortcut routes, testing Stock, Nitro, Cooled, and Flying on fork maps & loops) to calibrate **Gold** medals to crisp, very good non-shortcut runs (`~0.95–1.08×` clean flaring autopilot pace, matching the original 25 maps' `0.88–1.21×` envelope!), then set `Silver = round(Gold * 1.16)` and `Bronze = round(Gold * tierRatio)`.

### Manual Verification (Post-Implementation)
- Launch `npm run dev` and open the track select wizard: verify all 4 difficulty cards show `15` tracks (`45` max stars each, `180` total), `.map-grid` scrolls and renders cleanly on desktop & narrow viewports, and leaderboard dropdowns list all 60 tracks.
- Playtest key showcase tracks live in the browser:
  - **Easy:** Map 26 (Starlight loop), Map 28 (no-flare Alpine Ski Jump), Map 33/34 (friendly forks).
  - **Medium:** Map 35 (Suzuka Figure-8 overpass), Map 36 (3-lap Risk-Reward Hurdle Loop), Map 37 (500 km/h Ion Rail-to-Kicker).
  - **Hard:** Map 43 (Volcanic Fork Loop), Map 45 (Ice Bridge + Split-Grip), Map 50 (**Drop Shortcut #1** — verify both standard route & gap drop!).
  - **Expert:** Map 52 (Frostbite Razor Loop), Map 53 (**Drop Shortcut #2** — verify both full corkscrew & inner-edge drop!), Map 55 (front-loaded Cave-Mouth Jump), Map 60 (Supernova Crucible marathon).
- Remember to deploy updated [firestore.rules](file:///c:/Users/Admin/Projekty/podmania/firebase/firestore.rules) to Firebase so players completing >50 maps can save all 60 records cleanly.
