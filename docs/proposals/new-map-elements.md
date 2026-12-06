# Proposal: New Map Elements (v1, for discussion)

Status: **proposal only, nothing implemented.** Builds on the 34 elements in
[terrain-elements-catalog.md](../terrain-elements-catalog.md).

## Ground rules for implementation

- No existing map (the 25 in `src/maps/`) and no existing `TrackFeature` is changed.
- Each new element is a **new** `TrackFeature` id with its own new branch in
  `TrackBuilder.ts` / `PodPhysics.ts`. Existing branches stay byte-for-byte the same.
- Before merging, a regression check confirms the 25 existing maps produce identical
  track geometry and physics (e.g. a hash of generated slices per map, before vs after).
- New elements are first shown in a test map or new maps only.

## Gaps in the current set

The current 34 elements cover terrain shape (drops, dunes, pipes, bowls), surfaces
(scree, silt, water, acid) and static obstacles very well. What is missing:

1. **Nothing moves or changes over time.** Every element is static.
2. **Few ways to gain speed** besides gravity and the landing vector boost.
3. **Few one-sided exposures.** Bridges are open on both sides; nothing has a wall on one side and a void on the other.
4. **Visibility is always clear** (except dark caves).
5. **No grip extremes.** The lowest grip is ~0.68 (silt); there is no true slide surface.
6. **The `starlight` biome has no signature mechanic.**

## Proposed elements

Cost: **S** = terrain shape + physics multipliers in existing patterns.
**M** = new meshes or a new physics rule. **L** = new tech (time-driven objects).

| # | Element (`id`) | One-liner | Biomes | Difficulty | Cost |
|---|---|---|---|---|---|
| 1 | Cliffside Shelf (`cliff_shelf`) | Road carved into a cliff face: rock wall on one side, open void on the other | all | Medium+ | S |
| 2 | Black Ice Sheet (`ice_sheet`) | Glassy frozen lake with very low lateral grip and low drag | glacier | Medium+ | S |
| 3 | Sinkhole Field (`sinkhole_field`) | Wide plain with void holes punched through the middle of the track | badlands, desert, volcanic | Hard+ | M |
| 4 | Ski-Jump Kicker (`kicker_ramp`) | Short, steep kicker that launches onto a long marked downslope | glacier, skyway | Easy+ | S |
| 5 | Boost Pad Strip (`boost_strip`) | Glowing chevron pads on one lane that add speed but also engine heat | skyway, starlight | Easy+ | M |
| 6 | Thermal Updraft (`updraft_vent`) | Volcanic vent column that lifts airborne pods, carrying them over a long gap | volcanic | Hard+ | M |
| 7 | Low-Gravity Anomaly (`low_grav_zone`) | Shimmering zone where gravity drops to ~40%: floaty, long jumps | starlight | Medium+ | S |
| 8 | Waterfall Curtain (`waterfall_curtain`) | Drive through a thundering waterfall: brief whiteout, strong cooling, drag | glacier, desert (oasis) | Easy+ | M |
| 9 | Dust Storm Whiteout (`dust_storm`) | Thick sand-storm fog with turbulence; course reading by marker pylons only | desert, badlands | Medium+ | M |
| 10 | Crystal Thicket (`crystal_thicket`) | Field of crystal clusters that shatter on contact: speed loss, no wreck | desert_geode, starlight | Medium | M |
| 11 | Mag-Rail Lane (`mag_rail`) | Glowing guide rail that locks the pod to a lane and adds speed, but you must commit | skyway, starlight | Medium+ | M |
| 12 | Steam Geyser Field (`geyser_field`) | Floor vents erupt on a fixed rhythm and pop pods into the air | volcanic, glacier | Hard+ | L |
| 13 | Rockfall Gully (`rockfall_zone`) | Boulders tumble from the walls on a fixed rhythm, telegraphed by shadows | badlands, desert | Hard+ | L |
| 14 | Rotor Gate (`rotor_gate`) | Giant slowly spinning turbine blades across the track; time your pass | skyway, volcanic | Expert | L |

## Details

### 1. Cliffside Shelf (`cliff_shelf`)
- **Looks like:** a ledge road cut into a sheer cliff. Inner side: a tall rock wall with
  overhangs. Outer side: no wall, low warning pylons, huge drop.
- **Plays like:** the inner wall is safe to scrape, the outer edge is a wreck (abyss fall).
  Banking toward the wall rewards hugging it; a wide line is fast but risky.
- **Station knob:** `bankingDeg` sign picks which side is the wall.
- **Physics:** reuses the abyss-fall check, with walls built only on one side. Grip 1.1.

### 2. Black Ice Sheet (`ice_sheet`)
- **Looks like:** a polished blue-black frozen lake with cracks and reflections.
- **Plays like:** grip ~0.45 and drag ~0.85. Pods carry speed but slide wide; you have to
  steer early and use differential thrust to rotate. The lowest-grip surface in the game.
- **Physics:** new `terrainDragMult` / `terrainGripMult` branch (same pattern as `water_ford`).

### 3. Sinkhole Field (`sinkhole_field`)
- **Looks like:** a wide (40–60m) cracked plain with 4–8 round, dark void holes
  (8–14m across) scattered inside the track, not just at the edges.
- **Plays like:** a slalom where the obstacles are holes, not rocks. You can jump a hole at
  speed, but if you clip one you fall through. It combines `pillar_slalom` with `void_gap`.
- **Tech:** ground sampling needs to return "no ground" inside the hole circles, plus the abyss check.

### 4. Ski-Jump Kicker (`kicker_ramp`)
- **Looks like:** a short, steep (~25°) kicker lip followed by a long downslope with painted
  distance markers (40m / 60m / 80m).
- **Plays like:** made for the landing vector boost. Cut the engines for 1s, land on the slope
  and get a strong boost. Unlike `tabletop_jump` (flat top) or `void_gap` (death if short),
  landing short is safe but slow, and landing long is the fast line.

### 5. Boost Pad Strip (`boost_strip`)
- **Looks like:** a row of glowing chevron pads on one side of the track.
- **Plays like:** each pad gives about +6 m/s for 0.6s and adds ~+12% engine heat. Chaining all
  pads is fastest but risks overheating before the next section. The pads sit off the racing line.
- **Interplay:** a natural pair with Cooled Engines; a hazard for Nitro users who already run hot.

### 6. Thermal Updraft (`updraft_vent`)
- **Looks like:** a lava fissure below a gap, with a visible column of heat shimmer and embers.
- **Plays like:** while airborne inside the column, pods get an upward force (about +60% of
  gravity) and slight heat gain. Hitting the column center lets you clear a gap that is too long
  to jump normally. Missing the column means a fall.
- **Tech:** a lateral-position test on the slice (like `silt_trench`), plus vertical acceleration when airborne.

### 7. Low-Gravity Anomaly (`low_grav_zone`)
- **Looks like:** violet shimmer, floating rock fragments, and starfield distortion.
- **Plays like:** gravity is ~40% inside the zone. Every bump becomes a long hop, and air time is
  huge, so the mid-air thrust overload rule matters more. Steering in the air is key.
- **Why:** gives the `starlight` biome a signature mechanic.

### 8. Waterfall Curtain (`waterfall_curtain`)
- **Looks like:** a wall of falling water spanning the canyon, with spray and a rainbow.
- **Plays like:** a 0.5s screen splash or whiteout, strong engine cooling (stronger than a ford),
  and a short drag spike. It is a planned "cooling station" before a hot section.

### 9. Dust Storm Whiteout (`dust_storm`)
- **Looks like:** dense ochre fog (view distance ~60m) with blowing particles; tall beacon
  pylons mark the bends.
- **Plays like:** small random-feeling but deterministic lateral buffets (weaker than
  `crosswind_zone`). The challenge is reading the track, not handling it.
- **Tech:** scene fog density blended by track distance, plus particles.

### 10. Crystal Thicket (`crystal_thicket`)
- **Looks like:** clusters of tall glowing geode crystals across the floor.
- **Plays like:** crystals **shatter** when hit, costing ~15–25% speed and a little hull, but
  never wrecking. A clean weave is fastest; smashing through is a safe, slow fallback.
- **Tech:** a new breakable obstacle type with a shatter VFX; the state resets on restart.

### 11. Mag-Rail Lane (`mag_rail`)
- **Looks like:** a glowing magnetic strip along one lane, with arc-light sparks.
- **Plays like:** while over the rail, lateral grip is very high and drag is low (fast). Steering
  away from the rail needs a firm input to break the lock, so you have to commit to the rail's line.

### 12. Steam Geyser Field (`geyser_field`)
- **Looks like:** a grid of steaming floor vents; each one rumbles and glows before erupting.
- **Plays like:** an erupting vent launches the pod upward (useful or ruinous). Eruptions follow
  a fixed cycle based on the race clock, so every run is the same and leaderboards stay fair.
- **Tech (new):** the first time-driven element. Needs a clock-driven state that resets on
  restart and checkpoint respawn.

### 13. Rockfall Gully (`rockfall_zone`)
- **Looks like:** a narrow gully with crumbling walls. Shadows grow on the floor before boulders
  land, roll a short way, then shatter.
- **Plays like:** read the shadows and time your line. A hit is an `object_collision`
  (damage, no instant wreck). The timing is fixed by the race clock.

### 14. Rotor Gate (`rotor_gate`)
- **Looks like:** an industrial turbine housing with 3 huge blades sweeping slowly across the track.
- **Plays like:** pass through the open sector. Fast pods catch the first gap; slower ones wait
  or hit a blade, which heavily damages the hull. A signature Expert-tier set piece.

## Suggested first batch

Five elements that are cheap, distinct, and fill clear gaps without new tech:
**Cliffside Shelf, Black Ice Sheet, Ski-Jump Kicker, Low-Gravity Anomaly, Boost Pad Strip.**
Then a second batch with the medium-cost visual pieces (Waterfall Curtain, Dust Storm,
Crystal Thicket, Sinkhole Field). The time-driven elements (Geyser, Rockfall, Rotor Gate)
come last, once the clock-driven system is built and tested.
