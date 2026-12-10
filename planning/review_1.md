# Racing Game Fun, Competitive Leaderboard Psychology & Audit of Podmania's 15-Map Expansion

This report synthesizes game-design research from **Trackmania** (Nadeo's *Trackmania Nations Forever* / *Trackmania 2020*, Florent "Hylis" Castelnérac's design philosophy, official Campaigns, TOTD/COTD curation standards, and competitive hunting culture) alongside adjacent time-attack icons (*Mario Kart Time Trials*, *Neon White*, *Trials*, and *F-Zero*), then audits [expansion_15_maps_plan.md](file:///c:/Users/Admin/Projekty/podmania/expansion_15_maps_plan.md) against both the research and Podmania's actual engine code ([PodPhysics.ts](file:///c:/Users/Admin/Projekty/podmania/src/pod/PodPhysics.ts), [PodConfig.ts](file:///c:/Users/Admin/Projekty/podmania/src/pod/PodConfig.ts), [TrackBuilder.ts](file:///c:/Users/Admin/Projekty/podmania/src/world/TrackBuilder.ts), [LeaderboardService.ts](file:///c:/Users/Admin/Projekty/podmania/src/core/LeaderboardService.ts), [Scoring.ts](file:///c:/Users/Admin/Projekty/podmania/src/core/Scoring.ts), [ChaseCamera.ts](file:///c:/Users/Admin/Projekty/podmania/src/world/ChaseCamera.ts), and [main.ts](file:///c:/Users/Admin/Projekty/podmania/src/main.ts)).

---

## Part 1: What Makes Trackmania & Time-Attack Leaderboard Racers Wildly Successful

Time-attack racing games do not rely on AI traffic, rubber-banding, or narrative hooks. Instead, they turn **deterministic physics into a high-speed puzzle** and **a track leaderboard into an endless King-of-the-Hill arena**. Their long-term retention rests on **8 interlocking pillars**:

```mermaid
flowchart LR
  A["100% Determinism & Deep Physics"] --> B["Continuous Risk-Reward Curves"]
  B --> C["Flow State & Cohesive Map Identity"]
  C --> D["Bite-Sized Run Length & Zero-Friction Reset"]
  D --> E["High-Frequency Micro-Feedback (Ghosts & Splits)"]
  E --> F["Tiered Goals (Medals -> Rival -> #1 Crown)"]
  F -->|"Zeigarnik Effect: 'Just 0.05s more!'"| D
```

### 1. Zero-Friction Iteration ("100 Attempts per Hour")
In traditional racers, crashing triggers a slow wreck animation, menu fade, and grid countdown—killing flow. Trackmania maps **Instant Restart** and **Checkpoint Respawn** to a single keypress with sub-second turnaround.
- **Why it drives leaderboard obsession:** Shaving `0.10 s` off a #1 record often takes 40–200 attempts. Every extra second of dead time between failure and driving again multiplies player fatigue and directly lowers how long people hunt a track.
- **Run duration math:** Trackmania's Track of the Day (TOTD) sweet spot is **35–55 seconds** (and its viral *Weekly Shorts* hit **15–30 seconds**). Short tracks dramatically lower the emotional cost of resetting on a small error and keep players locked in *"just one more run"* loops.

### 2. Continuous Performance Curves (Not Binary "Single Points of Failure")
One of the most cited principles in Trackmania mapping is avoiding **Single Points of Failure (SPOFs)**—obstacles where a tiny error destroys the entire run with no middle ground.
- **Bad for hunting (Binary):** Hit a `230–275 km/h` speed window or explode instantly; thread a `±1 m` slit at 420 km/h or insta-wreck into a sheer wall. These create **artificial speed caps** (punishing players for carrying *too much* momentum) and turn WR hunting into frustration.
- **Great for hunting (Continuous):** Driving a corner at 10/10 vs. 9/10 vs. 8/10 produces a smooth spectrum of outcomes (`0.00 s` vs. `+0.15 s` vs. `+0.45 s`). Risky lines (cutting tighter over an apex, holding full throttle longer, chaining a cleaner flare boost) reward precision incrementally without killing 90% of attempts.

### 3. Cohesive Map Identity vs. "Kitchen-Sink Gimmick Spam"
Top Trackmania mappers enforce the **Rule of 1–2 Core Mechanics**: a great track can be pitched in one sentence (*Fullspeed*, *Tech*, *Ice*, *Dirt*, *Nascar*, *Speedfun*).
- **Why it works:** Entering Csikszentmihalyi's **Flow State** requires rhythmic muscle memory. Repeating and escalating 1–2 complementary mechanics (Intro → Twist → Climax) lets players *feel* themselves getting faster every run.
- **The Trap:** Cramming 6–9 unrelated mechanics into one track ("kitchen-sink mapping") forces constant mental context-switching, fragments muscle memory, and ensures that players who love Style A hate the map because Style B interrupts it every 6 seconds.

### 4. Low Floor, Infinite Ceiling & Graduated Onboarding (Nadeo's Campaign Curve)
Nadeo's seasonal campaigns (White → Green → Blue → Red → Black) function as an **implicit curriculum**:
- **Easy/Medium tracks** safely introduce core physics behaviors (drifting, ice slip, landings, surface transitions) with wide margins so beginners finish happily on Run 1.
- **Hard/Expert tracks** combine those *already-understood* mechanics at tighter margins and higher speeds—so difficulty feels earned rather than like blind trial-and-error.

### 5. Clean Sightlines & Anticipation at Top Speed
At 400–650 km/h (`110–180 m/s`), players cannot react—they must **anticipate**.
- Tracks must avoid blind turns immediately behind crests, un-signposted drops, or sudden lighting transitions into narrow gaps.
- Scenery, contrasting surface colors, and lighting exist primarily as **functional sightline framing** before decoration.

### 6. Pure Determinism & Zero Unfair RNG
Competitive WR hunters demand total agency: *if I missed that jump by 20 cm, it must be 100% my input*. True randomness (unpredictable gusts, random obstacle patterns per run, or erratic physics bounces) poisons leaderboard integrity.

### 7. Bounded Risk-Reward & Healthy Shortcuts
In competitive time-attack, **a shortcut that saves 5–10 seconds is never "optional"—it becomes the mandatory WR route.**
- **Great shortcuts (`0.5–2.5 s` saved):** Tighter lines, daring jumps, or late-section risk plays that enhance the track's core identity and reward mastery without deleting the map.
- **Destructive shortcuts (`5–10 s` saved):** Cuts that skip entire signature set-pieces or split-route forks reduce a handcrafted racecourse to a single pass/fail jump check, causing leaderboard hunters to bypass half the track.

### 8. The Competitive Leaderboard Psychology Engine (Fighting for #1)
When players compete to **hold the #1 spot on a track**, retention is powered by five psychological triggers:
1. **Tiered Milestones (Scalable Hills):** Bronze / Silver / Gold get everyone hooked, while an elite **4th Tier (Author / Apex Medal)** keeps skilled players grinding even when #1 feels out of reach.
2. **Proximity Rivalries (Ego Protection):** Showing *"0.18 s behind #3 Alex"* motivates 10× harder than *"Rank #421 — 6.4 s behind WR."*
3. **Visual Proof via Ghosts:** A leaderboard number tells you *how fast* #1 went; a **Ghost Car** shows you *how it's physically possible*—demystifying lines, braking points, and routes.
4. **Live Split Deltas & Sum-of-Best:** Sector splits create dopamine hits every 8–12 seconds; knowing your best sectors add up to faster than #1 weaponizes the **Zeigarnik effect** (unresolved tension that pulls you back for one more run).
5. **King-of-the-Hill Defense & Takeover Loops:** Visible track crowns and *"Player X beat your #1 on Track Y by 0.04 s"* alerts turn solo time-trials into an ongoing social rivalry.

---

## Part 2: Codebase-Grounded Audit of `expansion_15_maps_plan.md`

### What the Expansion Plan Already Nails
Before critiquing, it is important to recognize how much solid engineering [expansion_15_maps_plan.md](file:///c:/Users/Admin/Projekty/podmania/expansion_15_maps_plan.md) already gets right—verified directly against the codebase:

- **100% Spatial Determinism:** Verified in [TrackBuilder.ts](file:///c:/Users/Admin/Projekty/podmania/src/world/TrackBuilder.ts#L209-L315) that `getCrosswindAccel(slice)` (`72 + 20 * sin(distance * 0.028)`), `rock_bridge_pair` (`rockPairBrokenSide` via `hash2D`), and `delta_fan` channel selection are all **strictly deterministic by track position**. Hunters can build pure muscle memory with zero RNG frustration.
- **TOTD-Grade Respawnability:** Enforcing `0 km/h` standstill respawn clearance across `void_gap` leaps (`+5.5 m` lip, `85–92 m` cap, `>= 600 m` downhill run-up) and hairpin-exit checkpoints (`135–160 m` before `cave_mouth_jump`) eliminates soft-locks.
- **Corner-Set Speed Windows:** Using real hairpins/corners (rather than artificial flat-straight brake checks) ahead of `overhang_gate` and `cave_mouth_jump` respects racing flow.
- **No Flat Drag Strips & Off-Axis Wide Elements:** Enforcing `65–110°/km` heading change, curving linear elements, and configuring `entryOffsetFrac` / `exitOffsetFrac` on wide arenas ensures continuous steering engagement.
- **Beginner-Safe Floor / Pro Ceiling on Easy:** Map 28's progressive `kicker_ramp` catch-slope protects non-flaring newcomers while preserving `650+ km/h` pro boost chains.

---

### The 8 Major Gaps & Improvement Opportunities

> [!WARNING]
> Several core constraints in [expansion_15_maps_plan.md](file:///c:/Users/Admin/Projekty/podmania/expansion_15_maps_plan.md) actively fight against competitive #1 leaderboard hunting—most notably **long 3-lap loops with instant-wreck traps**, **kitchen-sink element packing**, **map-skipping drop shortcuts**, **late-run binary death checks**, and **global scoring distortion**.

#### Issue 1 (Critical): The "34/34 Coverage + 65–75% New Elements per Map" Quota Causes Kitchen-Sink Maps
Trying to cram all 34 new elements into 15 maps—and filling 65–75% of every map with new gimmicks—breaks Trackmania's **Rule of 1–2 Core Mechanics**:
- **Map 35 (Tempest Gorge, 47 s)** stacks **6 unrelated mechanics**: `855 m crosswind_zone` → `gully_dropin` → `debris_field_slalom` → `humpback_crest` → `pinch_chicane` → `precision_gate` (`6.2 m` slit) → `800 m barrier_hurdle`.
- **Map 38 (Frostbite Razor Loop)** stacks **9 distinct hazards/gimmicks on every single lap**: `ice_sheet` + `chicane_apron` + `13 m ice_bridge` + `split_grip_curve` + `rim_road` + `humpback_crest` + `180° hairpin` + `stalactite_corridor` + `crumbling_bridge`.
- **Map 31 (Obsidian Conduit)** interrupts its exhilarating `ion_conduit` → `kicker_ramp` → `wallride_bowl` Fullspeed dream combo with unrelated `barrier_hurdle`, `obsidian_trench`, and `crater_crossing`.
- **Impact:** Players cannot settle into a mechanical flow state. Worse, favorite mechanics (like `split_grip_curve` or `ion_conduit` rail surfing) get diluted instead of getting room to breathe and escalate.

#### Issue 2 (Critical): The 4 New 3-Lap Loops Are 67%–117% Longer Than Base Loops AND Repeat Instant-Wreck Traps 3 Times
Comparing base Maps 1–25 ([mapRegistry.ts](file:///c:/Users/Admin/Projekty/podmania/src/maps/mapRegistry.ts)) against the expansion plan reveals massive length inflation on loops and Hard/Medium sprints:

| Track Category | Base Game (Maps 1–25) Gold | Expansion Plan (Maps 26–40) Gold | Hunting Impact |
| :--- | :---: | :---: | :--- |
| **Easy 3-Lap Loop** | `67 s` (~22 s/lap, Map 7) | **`112 s`** (~37 s/lap, Map 26) | **+67% longer**; fewer resets/hr |
| **Medium 3-Lap Loop** | `68 s` (~23 s/lap, Map 11) | **`130 s`** (~43 s/lap, Map 30) | **+91% longer**; heavier choke cost |
| **Hard 3-Lap Loop** | `76 s` (~25 s/lap, Map 17) | **`165 s`** (~55 s/lap, Map 33) | **+117% longer** + fatal `overhang_gate` ×3 laps! |
| **Expert 3-Lap Loop** | `172 s` *(explicit Marathon, Map 24)* | **`132 s`** (~44 s/lap, Map 38) | 3 abyss checks + 9 gimmicks ×3 laps! |
| **Medium–Expert P2P Sprints** | `29–39 s` *(median 34 s)* | **`43–56 s`** *(except Map 37)* | **Zero** crisp `28–38 s` Hard/Medium sprints |

- **Compound Choke Math:** When hunting #1, checkpoint respawning from `0 km/h` ruins your time, so hunters *always* hit Full Restart (`R`). If an Expert loop has three 85%-consistent lethal spots per lap, surviving all 3 laps cleanly at WR pace has only a `(0.85^3)^3 ≈ 23%` survival rate—and every Lap 3 crash throws away **90–145 seconds**!
- **Mod Tank Synergy Lost:** In [main.ts](file:///c:/Users/Admin/Projekty/podmania/src/main.ts#L1237-L1240), Nitro and Coolant (`10 s` tanks) **fully refill every lap**. On snappy `23–30 s` laps (Maps 7/11/17), `10 s` covers 35–43% of the lap, making tactical lap-burn planning exhilarating. On a `55 s` lap (Map 33), tank cadence feels diluted.

#### Issue 3 (Critical): Map-Skipping Drop Shortcuts (Maps 34, 37, 40) Invalidate Signature Content on the Leaderboard
Because a `4–9 second` shortcut is **mandatory** for anyone hunting top ranks, the current shortcut placements accidentally erase the maps' best features:
- **Map 34 (Black-Ice Descent):** The `48 m` `cliff_shelf` drop saves **`6–7 s`** (`56 s → 49 s`) and **completely skips Sector 3 (`fork_glide_ladder`)**. Nobody competing on Map 34's leaderboard will ever drive the fork!
- **Map 37 (Helix Drop Sanctuary):** Map 37 is the **only map in all 40 tracks** using `banked_corkscrew` (Section 6, Row 13)—yet the `50 m` skewed drop shortcut (`4–5 s` faster) jumps directly off the entry viaduct and **skips 100% of the corkscrew**!
- **Map 40 (Supernova Crucible):** Placing a `52 m` `-100 m`-abyss precision drop saving **`8–9 s`** at the **2:00 mark** of a 2:20 marathon creates maximum late-run choke pain.
- **Medal Ambiguity:** Dual Gold targets (`56 s` standard / `49 s` drop) force an awkward choice—either standard drivers can't earn Gold, or shortcut users trivialize Gold by 7 seconds.

#### Issue 4 (Critical): Late-Run Binary Death Checks & Ultra-Tight Sightlines Punish Hunting Momentum
In [PodConfig.ts](file:///c:/Users/Admin/Projekty/podmania/src/pod/PodConfig.ts#L88-L89) and [PodPhysics.ts](file:///c:/Users/Admin/Projekty/podmania/src/pod/PodPhysics.ts#L1291-L1365), impacting `overhang_gate`, `cave_mouth_jump` brow/cliff, or a sheer wall at `> 200 km/h` (`>= 51.3°`) causes an **instant wreck** (`hullIntegrity = 0`).
- **Back-Loaded Binary Traps:**
  - **Map 37** puts fatal `overhang_gate` in **Sector 3** (4 seconds from the finish, *after* the skewed 50 m drop and 855 m opposing crosswind!). Carrying 8 km/h too much exit speed on a WR pace run kills the entire run right before the line.
  - **Map 39** buries its signature `cave_mouth_jump` (`230–275 km/h` strict window) **~28 seconds into Sector 2**, after `debris_field_slalom`, a full fork, `pinch_chicane`, and `gully_dropin`. Hunters trying to master the Needle must grind 25 seconds of lead-in on every single reset!
- **Sub-Second Sightlines into `precision_gate` (`6.2 m` = `±1.0 m` margin!):**
  - On **Maps 36 & 40**, a `110 m` straight separates pitch-dark `obsidian_trench` (`0.24×` lit, `417 km/h = 116 m/s`) from an off-center `precision_gate` (`140 m` opening closing sharply to `6.2 m`—leaving only `1.0 m` clearance on each side of the `4.2 m`-wide pod!). **`110 m / 116 m/s = 0.95 seconds`** to adapt from darkness, read the off-center throat, and align with discrete twin-turbine keys ([KeyBindings.ts](file:///c:/Users/Admin/Projekty/podmania/src/core/KeyBindings.ts#L3-L17))!
- **Blind Crest Landings (`ChaseCamera.ts`):**
  - Verified in [ChaseCamera.ts](file:///c:/Users/Admin/Projekty/podmania/src/world/ChaseCamera.ts#L44-L56): ascending a `5.6 m` `humpback_crest` pushes `dropLook` upward (`+2.5`), pointing the camera skyward and hiding the immediate landing zone. Placing `chicane_apron` (Map 30) or a `180°` hairpin (Map 38) right after a `humpback_crest` creates blind-landing crashes.

#### Issue 5 (High): Combined 4-Mod Leaderboard Meta Is Heavily Skewed Toward Stock Pod
In [LeaderboardService.ts](file:///c:/Users/Admin/Projekty/podmania/src/core/LeaderboardService.ts#L391-L423), all 4 pod modifications (**Stock, Nitro, Cooled, Flying**) compete on **one combined track leaderboard**.
- **Uncapped Vector Boost Dominance:** Stock gets **100% Vector Landing Boost** (chaining up to `600–720 km/h`) vs. Cooled `50%`, Nitro `30%`, Flying `0%` ([PodConfig.ts](file:///c:/Users/Admin/Projekty/podmania/src/pod/PodConfig.ts#L59-L61)). Because the expansion mandates airborne landing-boost opportunities on **every 3-lap loop** and puts jump chains on **13 of 15 maps**, Stock will sweep ~80%+ of #1 crowns!
- **Dual-Fork Parity Trap (Maps 32 & 39):** On Map 32, Fork 1 favors Nitro vs. Stock and Fork 2 favors Flying vs. Stock. Stock wins *both* branches, while Nitro loses Fork 2 and Flying loses Fork 1—meaning Stock still dominates the full-track leaderboard unless full-track (not just per-fork!) 4-mod times are balanced.
- **No Signature Crowns for Nitro, Cooled, or Flying:** There is no pure flat/low-air technical acceleration sprint where **Nitro** reigns supreme, and even volcanic **Map 33** gives Stock a `stepped_cascade` boost chain every lap instead of letting **Cooled** own a pure heat-economy circuit.

#### Issue 6 (High): Abrupt Onboarding Cliff Between Medium and Hard/Expert
Auditing Section 6 by tier shows **Easy + Medium only introduce 12 of the 34 new elements**, dumping **22 new mechanics simultaneously into Hard and Expert**:
- `ice_sheet`, `split_grip_curve`, `thermal_stream`, `magma_wall_bend`, `crosswind_zone` (3×), `debris_field_slalom`, `gully_dropin`, `pinch_chicane`, `cliff_shelf`, `rim_road`, and `ice_bridge` all have **zero Easy or Medium introductions**.
- Most glaring: `split_grip_curve` deliberately *inverts* racing instinct (inside apex = `0.10×` ice wall-wash trap; outside lane = `1.90×` basalt), yet players encounter it for the very first time at **440 km/h off a ski jump on Hard Map 34**!

#### Issue 7 (High — Codebase Discovery): `Scoring.ts` Bronze/Gold Ratios Accidentally Devalue Hard & Expert Maps on the Global Leaderboard
Inspecting [Scoring.ts](file:///c:/Users/Admin/Projekty/podmania/src/core/Scoring.ts#L28-L37) revealed that Global Leaderboard points use:
$$\text{Score} = \max\!\left(500,\; \text{round}\!\left(100000 \times \left(\frac{\text{bronzeMs}}{\text{timeMs}}\right)^{1.6}\right)\right)$$

Because global points scale with `(bronze / time)^1.6`, inconsistent `bronze / gold` ratios in the expansion plan severely skew global standings:

| Map in Plan | Tier | Gold | Bronze | Ratio (`Bronze / Gold`) | Global Pts at Gold |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Map 28** (Alpine Ski Jump) | Easy | `29 s` | `66 s` | **`2.28×`** | **`374,000 pts`** |
| **Map 27** (Mirage Delta) | Easy | `30 s` | `68 s` | **`2.27×`** | **`371,500 pts`** |
| **Map 34** (Black-Ice, Shortcut) | Hard | `49 s` | `110 s` | **`2.24×`** | **`363,700 pts`** *(vs. 293k std)* |
| **Map 26** (Astral Basin Loop) | Easy | `112 s` | `200 s` | **`1.79×`** | **`253,800 pts`** |
| **Map 33** (Caldera Loop) | Hard | `165 s` | `285 s` | **`1.73×`** | **`240,200 pts`** |
| **Map 38** (Frostbite Loop) | Expert | `132 s` | `230 s` | **`1.74×`** | **`242,500 pts`** |

> [!IMPORTANT]
> Under the planned medal times, earning Gold on **Easy Map 28** awards **+134,000 MORE Global Leaderboard points (+56%)** than surviving Gold on **Hard 3-lap Map 33** or **Expert 3-lap Map 38**! Simply standardizing `bronze / gold` ratios by tier (e.g., Easy `~2.00×`, Medium `~2.15×`, Hard `~2.30×`, Expert `~2.45×`) fixes this distortion cleanly with zero code changes—or updating `Scoring.ts` to compute points from `goldMs` rather than `bronzeMs` fixes it permanently across all 40 maps.

#### Issue 8 (Medium): Under-Utilizing Podmania's Unique Control Depth
Unlike standard WASD racers, Podmania uses **independent twin-turbine differential throttles** (`-30% / 30% / 70% / 100%` left & right, [KeyBindings.ts](file:///c:/Users/Admin/Projekty/podmania/src/core/KeyBindings.ts#L3-L17)) plus **mid-air coast-and-flare timing**.
- Tracks that rely heavily on single-pixel straight-line slots (`precision_gate` at `±1.0 m`) fight against discrete keyboard throttle steps.
- Conversely, tracks featuring **wide flowing S-bends, asymmetric differential heating (`magma_wall_bend`), multi-line surface surfing (`delta_fan`, `dune_sea`, `lunar_craters`), wide drift-angle curves (`ice_sheet`, `split_grip_curve`), and rhythmic flare-chains** celebrate Podmania's unique twin-turbine feel and stay rewarding on keyboard, gamepad, and touch alike!

---

## Part 3: Concrete Improvements to `expansion_15_maps_plan.md`

### A. Revised Architectural Guardrails (Add to Section 1 of the Plan)
1. **The Rule of 1–2 Core Mechanics per Map:** Every map must have a clear **1-sentence Trackmania archetype** (Speedfun/Boost-Chain, Wide Route Discovery, Tech/Agility, Low-Grip Ice, Thermal Economy, Mod-Strategy Fork, or Endurance Boss) and cap itself to **2–3 complementary new elements** (never 6–9 unrelated gimmicks). Maintain **34/34 coverage** by distributing elements intentionally instead of stacking them.
2. **Tighten Track Length & Loop Targets for High-Attempt Hunting:**
   - **3-Lap Loops (Maps 26, 30, 33, 38):** **`70–95 s` total Gold (`23–32 s/lap`, ~1,850–2,350 m/lap)**—matching base Maps 7/11/17 (`67–76 s`) and maximizing Nitro/Coolant per-lap tank synergy.
   - **Medium–Expert P2P Sprints:** **`32–45 s` Gold** (include at least **one crisp 32–36 s sprint** in Hard and Expert for rapid WR hunting).
   - **Reserve `135–145 s` exclusively for Map 40** (the ceremonial 40th marathon).
3. **Front-Load Binary Risk, Back-Load Flow:** Never put instant-wreck speed caps (`overhang_gate`, `cave_mouth_jump`) or `±1 m` gates in the final sector of a long run or inside a 3-lap loop. Place high-mortality set-pieces in **Sector 1 (first 10–15 s)** so hunters iterate fast, and end tracks with exhilarating high-speed line optimization.
4. **Bound Drop Shortcuts to `1.5–3.0 s` Without Skipping Signature Features:** Never let a drop shortcut skip an entire fork (Map 34) or an entire unique set-piece (Map 37's `banked_corkscrew`), and always calibrate Gold to the **standard clean route**.
5. **Sightline & Blind-Crest Minimums:** Enforce **`>= 180–200 m`** lit sighting approach before `precision_gate` (especially after `obsidian_trench`), and **`>= 140–180 m`** wide visible catch-zone after every `humpback_crest` before tight chicanes or hairpins.
6. **Full-Track 4-Mod Meta Diversity:** Explicitly design **1–2 Nitro-favored Tech sprints**, **1 Cooled-favored Thermal circuit**, **1 Flying-favored Sky-Glide track**, and verify **full-track 4-mod parity** (not just per-fork parity) on Maps 32 & 39.
7. **Smooth the Curriculum Curve:** Introduce wide, forgiving previews of `ice_sheet`, `gully_dropin`, and `thermal_stream` (or `split_grip_curve`) in Easy/Medium before Hard/Expert weaponize them.
8. **Tier-Consistent `Bronze / Gold` Medal Ratios:** Use consistent ratios per tier (e.g., Easy `2.0×`, Medium `2.15×`, Hard `2.3×`, Expert `2.45×`) so Global Leaderboard scores reward harder maps fairly.

---

### B. Map-by-Map Upgrade Plan (Maps 26–40 — Maintaining 100% 34/34 Coverage)

| Map | Current Plan Issue(s) | Recommended Upgrade | Target Archetype & New Gold |
| :--- | :--- | :--- | :--- |
| **26. Astral Basin Loop** *(Easy, `starlight`)* | `112 s` (~37 s/lap) is +67% longer than Easy base loop (67 s). | Shrink lap to ~2,050 m (`~500 m ion_conduit` → `half_pipe` → `humpback_crest` w/ wide landing → `lunar_craters`). | Starlight Flow Circuit • **`~74–78 s`** (`~25 s/lap`) • *Stock / Nitro* |
| **27. Mirage Delta Rally** *(Easy, `desert`)* | Already S-tier! Minor momentum dip if `water_ford` sits at the very end after `humpback_crest`. | Swap `water_ford` **before** `humpback_crest` so the track finishes on a `550+ km/h` boosted desert sprint. Keep strong gravel-vs-silt color contrast. | Wide Route Discovery • **`~29–30 s`** • *Stock* |
| **28. Alpine Ski Jump** *(Easy, `glacier`)* | Already S-tier! Missed chance to introduce `ice_sheet` safely on Easy. | Turn Sector 3's wide banked curve into a forgiving `50 m`-wide **`ice_sheet`** bowl so players learn black-ice drift safely before Hard Map 34. | Speedfun / Airtime • **`~29–30 s`** • *Stock* |
| **29. Sunburst Mesa Arena** *(Easy, `desert_geode`)* | Risk/reward between `bowl_arena` inner slalom vs. `11.5 m` rim must be calibrated so the harder path is faster. | Headlessly verify the riskier `bowl_arena` line saves **`0.5–1.0 s`** over the safe line (and same for spire-topped `island_split` mesa vs. side channels). | Risk-Reward Choice Arena • **`~30–32 s`** • *Stock* |
| **30. Redrock Apex GP** *(Med, `badlands` Loop)* | `130 s` (+91% vs. base Med loop); blind `humpback_crest` landing right into steep-walled `chicane_apron`. | Tighten Suzuka Fig-8 to ~2,100 m/lap (`~84 s` total); add `150 m` straight sighting runout between `humpback_crest` and `chicane_apron`. | 3D Technical GP • **`~82–86 s`** (`~28 s/lap`) • *Nitro / Stock* |
| **31. Obsidian Conduit** *(Med, `starlight`)* | Kitchen-sink bloat (5 unrelated gimmicks in 43 s); `barrier_hurdle` kills the `650 km/h` rail-to-wallride flow. | Remove `barrier_hurdle` (belongs on Map 35!). Focus purely on **`ion_conduit` → `kicker_ramp` → `wallride_bowl` → `obsidian_trench` → `crater_crossing`**. | Starlight Fullspeed • **`~34–38 s`** • *Stock* |
| **32. Twin-Valley Crossroads** *(Med, `desert_geode`)* | 49 s feels slightly bloated; Stock wins *both* forks while Nitro/Flying each lose one fork. | Tighten connectors to **~38–42 s**; balance full-track 4-mod times (e.g., widen `glide_valley` payoff for Flying + add tight exit acceleration for Nitro) so 3+ mods finish within `~0.8 s`. | Mod-Strategy Showcase • **`~38–42 s`** • *Multi-Mod* |
| **33. Caldera Thermal Loop** *(Hard, `volcanic` Loop)* | **Biggest rework needed:** `165 s` (nearly a marathon!), instant-wreck `overhang_gate` repeated 3×, and `stepped_cascade` lets Stock out-boost Cooled. | Shrink to **~88–94 s** (`~30 s/lap`); **remove `overhang_gate`** from the loop; replace `stepped_cascade` with a fast flat/banked volcanic descent so pure thermal management (`thermal_stream` + `magma_wall_bend` + `fork_furnace_meltwater`) shines! | Heat-Economy Circuit • **`~88–94 s`** (`~30 s/lap`) • ***Cooled*** / *Stock* |
| **34. Black-Ice Descent** *(Hard, `glacier`)* | `48 m` cliff drop saves `6–7 s` and **skips the entire `fork_glide_ladder`**; `split_grip_curve` has no gentle intro; 56 s is long. | Place **`fork_glide_ladder` BEFORE** `split_grip_curve` → `cliff_shelf`, and let the `cliff_shelf` drop skip only a tight hairpinned lower loop (`~2.0–2.5 s` saved, preserving the fork!). Trim to **~42–45 s**; calibrate Gold to standard route. | Alpine Ice & Precision Drop • **`~42–45 s`** • *Flying / Stock* |
| **35. Tempest Gorge** *(Hard, `badlands`)* | **Most kitchen-sink map** (6 unrelated mechanics in 47 s). | **Remove `precision_gate`** (already on Map 36/40) and trim fluff; make it a tight, low-air **Crosswind & Slalom Agility Sprint** (`crosswind_zone` → `gully_dropin` → `debris_field_slalom` → `pinch_chicane` → `barrier_hurdle`) where **Nitro's** rapid weave-acceleration shines! | Crosswind Agility Tech • **`~38–42 s`** • ***Nitro*** / *Stock* |
| **36. Eclipse Monolith Rift** *(Hard, `starlight`)* | 4 lethal/binary sections back-to-back; `110 m` (0.95 s!) sightline from pitch-dark `obsidian_trench` into `6.2 m` `precision_gate`. | Extend sighting straight before `precision_gate` to **`180–200 m`**; insert curving `lunar_craters` breather *between* `void_gap` and `rock_bridge_pair`; shorten `rock_bridge_pair` to `~850–950 m` (4–5 crisp segments). | Midnight Precision Gauntlet • **`~43–46 s`** • *Stock / Flying* |
| **37. Helix Drop Sanctuary** *(Expert, `skyway`)* | Skewed `50 m` drop **skips 100% of the only `banked_corkscrew` in the game**; fatal `overhang_gate` sits at the very end (choke trap!). | (1) Move corner-set **`overhang_gate` to Sector 1** (~10 s in, fast retries!); (2) Require driving **~240–270° of `banked_corkscrew`** before the inner-edge drop shortcut opens (`~2.0–2.5 s` cut!); (3) Finish on `crosswind_zone` (`windDir: -1`) → downhill `humpback_crest` `550+ km/h` sprint! | Skyway Corkscrew & Wind • **`~34–38 s`** • ***Flying*** / *Stock* |
| **38. Frostbite Razor Loop** *(Expert, `glacier` Loop)* | `132 s` + **9 gimmicks per lap** + blind `humpback_crest` into `180°` hairpin + 3 abyss death traps ×3 laps! | Shrink to **~85–92 s** (`~29 s/lap`) and cut `chicane_apron`, `stalactite_corridor`, and `crumbling_bridge`! Pure iconic **Ice Razor Circuit**: `ice_sheet` → collinear `ice_bridge` → `split_grip_curve` → `rim_road` → visible-runout `humpback_crest` → sweeping return. | Pure Ice Mastery Loop • **`~85–92 s`** (`~29 s/lap`) • *Stock / Nitro* |
| **39. Abyssal Needle** *(Expert, `badlands`)* | Signature `cave_mouth_jump` is buried 28 s deep in Sector 2 (tedious resets); overloaded with 2 forks + 5 extra elements (53 s). | **Front-load `cave_mouth_jump` into Sector 1** (fast opener → `170°` hairpin → `160 m` sightline → Needle at **~12 s**!), then flow into `fork_cavern_shelf` → `fork_twin_gaps` → chasm finale (cutting `gully_dropin` or `debris_field_slalom` to hit **~40–44 s**). Verify full-track 4-mod parity! | Needle Precision & Dual-Fork • **`~40–44 s`** • *Multi-Mod* |
| **40. Supernova Crucible** *(Expert, `starlight` Marathon)* | `52 m` drop shortcut (`8–9 s` cut) sits at the **2:00 mark**; `110 m` dark-to-`precision_gate` sightline; `bronze/gold` ratio too low. | Move descending `spiral_helix` drop shortcut earlier (**Sector 2**, ~45–55 s in, bounded to `~3–4 s` save); give `precision_gate` a **`200 m` lit sightline** (or cut it from the marathon so 1-meter clips don't ruin 2-minute runs); set `bronze >= 2.4× gold` for fair Global Score prestige. | 40th-Map Endurance Boss • **`~135–142 s`** • *Stock / Cooled* |

> [!TIP]
> **100% Coverage Verification:** Every single one of the **34 / 34 active new elements** (plus both `crosswind_zone` directions, off-center wide entries/exits, and glacier-exclusive `split_grip_curve` on Maps 34 & 38) remains **100% covered** under this cleaner, higher-flow allocation!

---

## Part 4: High-Leverage Systemic Upgrades That Multiply Replayability (Beyond Track Layouts)

Because your core hook is **players competing to hold #1 on track leaderboards**, auditing the live engine ([main.ts](file:///c:/Users/Admin/Projekty/podmania/src/main.ts), [LeaderboardService.ts](file:///c:/Users/Admin/Projekty/podmania/src/core/LeaderboardService.ts), [Scoring.ts](file:///c:/Users/Admin/Projekty/podmania/src/core/Scoring.ts), [HudController.ts](file:///c:/Users/Admin/Projekty/podmania/src/ui/HudController.ts)) revealed **6 high-ROI system upgrades** that will amplify engagement across all 40 maps far more than extra track gimmicks ever could:

| Priority | Missing Trackmania Pillar | Current Podmania State | Recommended Upgrade |
| :---: | :--- | :--- | :--- |
| **P0** | **Ghost Cars (PB & #1 WR)** | Zero ghost recording/playback in `src/`. Players cannot *see* how #1 went faster (especially crucial on wide arenas, forks, and drop shortcuts). | Record compact 15–20 Hz `(x, y, z, yaw, pitch, roll)` splines (~12–20 KB compressed per run). Render a translucent **PB Ghost** locally first, then optionally store the **#1 WR Ghost** per map in Firestore so everyone can race and learn from the #1 crown holder! |
| **P0** | **Instant Hunting Restart & Sector Practice** | Pressing `R` enforces a `2.4 s` countdown ([main.ts](file:///c:/Users/Admin/Projekty/podmania/src/main.ts#L498)) + `+5.0 s` false-start penalty if holding throttle; checkpoint teleport is locked to `isDevMap` ([main.ts](file:///c:/Users/Admin/Projekty/podmania/src/main.ts#L545)). | Add a **"Quick Restart" (`0.8 s` countdown or instant-go on throttle)** when retrying the same map, and unlock **Practice Mode checkpoint teleport** (unranked) on Expert/Hard tracks so hunters can drill `cave_mouth_jump` or `split_grip_curve` 20× in 2 minutes. |
| **P1** | **4th Tier: Author / Apex Medal** | Only 3 Mastery Stars (Bronze / Silver / Gold, with Gold near autopilot pace). Skilled players cap out at 3/3 Stars quickly. | Add an elite **4th Star / Apex Medal** (e.g., emerald/platinum icon) calibrated to a fast human flaring run—bridging the huge motivational chasm between casual Gold and #1 Global WR. |
| **P1** | **Rival Delta & Sum-of-Best Splits** | Splits only compare to your own PB ([main.ts](file:///c:/Users/Admin/Projekty/podmania/src/main.ts#L1221)); finish screen doesn't spotlight the exact next player to overtake. | Show **"Next Target: Beat #3 Alex (-0.214 s needed)"** on the finish screen and HUD, plus track local **Best Individual Sector Times ("Theoretical Best")** so players see *exactly* how much time is left on the table. |
| **P2** | **Per-Mod Leaderboard Filter** | One combined leaderboard mixes Stock, Nitro, Cooled, and Flying ([LeaderboardService.ts](file:///c:/Users/Admin/Projekty/podmania/src/core/LeaderboardService.ts#L391-L423)). | Keep the prestigious **Overall #1 Crown**, and add a simple `All | Stock | Nitro | Cooled | Flying` filter tab (saving per-mod PBs)—instantly turning 40 maps into **160 competitive record ladders** and making every pod modification deeply meaningful! |
| **P2** | **Global Score Formula Fix & Dethrone Alerts** | [Scoring.ts](file:///c:/Users/Admin/Projekty/podmania/src/core/Scoring.ts#L35) scales off `bronzeMs`, letting Easy maps outscore Hard/Expert loops by +50%; no takeover alerts when someone steals your #1. | Anchor `computeScore` to `goldMs` (with a small difficulty multiplier for Medium/Hard/Expert), and highlight **"Closest #1 to Steal"** & **"Recently Dethroned"** badges on the map select cards to fuel King-of-the-Hill rivalries! |

---

## Summary Verdict

[expansion_15_maps_plan.md](file:///c:/Users/Admin/Projekty/podmania/expansion_15_maps_plan.md) is **exceptionally strong on technical physics craft** (deterministic terrain, respawn safety, off-axis wide geometry, corner-set windows), **but it currently optimizes more for "showcasing all 34 new elements in spectacle set-pieces" than for "addictive Trackmania-style #1 leaderboard hunting."**

Applying the adjustments above—**shortening the 4 loops back to ~74–94 s, stripping kitchen-sink clutter into focused map identities, moving binary tricks early, bounding drop shortcuts so they don't skip signature forks/corkscrews, extending dark-to-narrow sightlines, balancing 4-mod leaderboard metas, and normalizing Bronze/Gold score ratios**—will turn Maps 26–40 from a fun one-time showcase into tracks players grind relentlessly for weeks to defend #1.
