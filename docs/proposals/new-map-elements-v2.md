# Proposal v2: More Map Elements (for discussion)

Status: **all 12 implemented** (see the New Elements section of `docs/terrain-elements-catalog.md`; try them with `?devmap=dev_terrain_gauntlet`).

Szymon picked the shape-and-physics elements from v1 (Cliffside Shelf, Black Ice, Sinkhole
Field, Ski-Jump Kicker) and passed on the moving, boosting and visual-effect ones. So every
idea below follows the same recipe:

- **Static terrain shape and/or surface physics only.** Nothing moves, nothing on a timer,
  no pickups or boost pads, no fog or screen effects.
- **Built from the existing systems:** the floor profile, `stepOffset`, banking, wall shape,
  grip/drag multipliers, the abyss and cliff-slam rules, and landing boosts.
- **Same rules as before:** each element is a new `TrackFeature` id with its own new code
  path, it is tried on the dev test track first, and the 25 existing maps are checked to
  build and play exactly as before.

## Summary

| # | Element (`id`) | One-liner | Fits | Difficulty |
|---|---|---|---|---|
| 1 | Knife-Edge Ridge (`knife_ridge`) | Track runs along a narrow crowned ridge top; both sides fall away down steep slopes | badlands, glacier, skyway | Hard+ |
| 2 | Mogul Field (`mogul_field`) | Wide field of staggered mounds (2D bumps), so line choice matters, not just speed | glacier, desert | Medium+ |
| 3 | Pressure Ridges (`pressure_ridges`) | Diagonal ice heaves cross the track at an angle and kick the pod sideways | glacier | Medium+ |
| 4 | Compression Dip (`compression_dip`) | Sharp V-shaped gully: steep dive, hard compression, launch off the far side | all | Medium+ |
| 5 | Step-Up Ledges (`step_up`) | Rising stairs of rock ledges. Jump up each step; too slow and you slam into the face | badlands, volcanic | Hard+ |
| 6 | Tilted Slab (`tilted_slab`) | A long straight whose whole floor leans sideways, so gravity drags you to the low side | all | Medium+ |
| 7 | Humpback Crest (`humpback_crest`) | A smooth rounded crest that makes the pod go light and float off it at speed | desert, skyway | Easy+ |
| 8 | Crater Crossing (`crater_crossing`) | Track dives into a round impact crater and climbs out over the far rim, which works as a kicker | volcanic, starlight | Medium+ |
| 9 | Camber Twist (`camber_twist`) | On a straight, the floor twists from hard left camber to hard right camber | skyway, glacier | Medium+ |
| 10 | Crevasse Field (`crevasse_field`) | Narrow cracks run across the track. Skim them at speed; if you're slow they snag you | glacier | Hard+ |
| 11 | Canyon Pinch Chicane (`pinch_chicane`) | Rock walls bulge in from alternate sides and force a quick left-right flick | badlands, desert | Medium+ |
| 12 | Rolling Terrace Hill (`terrace_hill`) | Long climb up contour-ploughed terraces (small steps uphill), then a blind crest | desert, badlands | Medium |

## Details

### 1. Knife-Edge Ridge (`knife_ridge`)
- **Shape:** a `12–16m` crowned ridge top. Beyond the edges, the ground falls away at about 40°
  on both sides into valleys `30–40m` below. There are no walls.
- **Play:** the crown sheds you to either side if you drift. Sliding down the flank costs a lot
  of time and, if you go deep enough, wrecks the pod. It's like the Cliffside Shelf but open on
  both sides, and less instantly fatal than a bridge deck.
- **Systems:** the floor crown (like `off_camber`), open edges on both sides, and the abyss rule
  at a shallower depth.

### 2. Mogul Field (`mogul_field`)
- **Shape:** staggered round mounds about 1.2m high, on a grid offset in both directions (unlike
  `whoops_section`, which repeats only along the track).
- **Play:** the straight line pounds the hull. Weaving through the troughs is smooth but longer.
  Light pods at speed skip from crest to crest.
- **Systems:** a 2D height function in the floor profile, plus mild grip and drag multipliers.

### 3. Pressure Ridges (`pressure_ridges`)
- **Shape:** low (about 1m), sharp ice heaves crossing the track at about 35° to the racing line,
  every `20–30m`.
- **Play:** each heave gives a sideways nudge because the pod rides up an angled face. Hit them
  square by setting your heading, or get pushed toward the wall.
- **Systems:** floor height only. The sideways kick comes naturally from the existing slope
  physics.

### 4. Compression Dip (`compression_dip`)
- **Shape:** a short, steep V. About 12m down over 30m, a tight curved bottom, then 12m up over 30m.
- **Play:** a big compression at the bottom and a launch off the exit lip. Carry too much speed
  and the exit throws you high. Too little and you crawl out.
- **Systems:** `stepOffset` profile over the span, like `tabletop_jump`.

### 5. Step-Up Ledges (`step_up`)
- **Shape:** 3–4 vertical rock steps, each `2.5–3.5m` high, rising up the track every `30–40m`.
- **Play:** the reverse of `stepped_cascade`. You need speed and a slight hop to get onto each
  ledge. Arrive too slow or too low and you hit the step face (heavy bounce or wreck). This is
  a real uphill challenge, which the game doesn't have yet.
- **Systems:** `stepOffset` stairs plus the existing cliff-slam check. Each step face needs a
  short kicker ramp in front of it so the ledges can be cleared at speed.

### 6. Tilted Slab (`tilted_slab`)
- **Shape:** a long straight where the whole floor leans `10–14°` to one side, with no turn.
  Optionally there's a low lip, or an open drop, on the low side.
- **Play:** you constantly counter-steer uphill. The low side pulls you toward the wall or edge.
  Banking on curves feels natural, but this one makes even a straight a fight.
- **Systems:** fixed banking applied on a straight, plus an optional open edge on the low side
  (like the shelf).

### 7. Humpback Crest (`humpback_crest`)
- **Shape:** a smooth convex crest, about 5m high over 60m, with a blind top.
- **Play:** at high speed the pod goes light and floats off the crest. Below the limit it stays
  planted. It rewards lifting off the throttle at the top and punishes blind full throttle
  into whatever comes next.
- **Systems:** `stepOffset` profile only.

### 8. Crater Crossing (`crater_crossing`)
- **Shape:** the track widens into a round bowl about 70m across and 10m deep. The exit rim is
  raised.
- **Play:** dive in, carry speed across the floor, and the far rim launches you. You can also
  take a fast line around the bowl wall instead of straight through.
- **Systems:** a radial floor profile in the terrain mesh over a wide span.

### 9. Camber Twist (`camber_twist`)
- **Shape:** on a straight, the banking rotates smoothly from about +25° to about −25° over
  `60–80m`, like a flattened corkscrew.
- **Play:** the grip direction flips under you. You must re-center as the floor rolls, or you
  get thrown toward one wall.
- **Systems:** a per-slice banking profile computed over the span.

### 10. Crevasse Field (`crevasse_field`)
- **Shape:** narrow cracks (`2.5–4m` wide) running across the track, `15–25m` apart and
  bottomless.
- **Play:** at speed the pod skims straight over them. A slow pod, or one that crosses a crack
  at a shallow angle, drops a nose in, which gives a heavy hit or a fall. A good contrast to the
  Sinkhole Field: it rewards commitment rather than line choice.
- **Systems:** the same hole-mask approach as the Sinkhole Field, using stripes instead of circles.

### 11. Canyon Pinch Chicane (`pinch_chicane`)
- **Shape:** the canyon walls bulge inward from alternate sides. The track narrows to about 14m
  at each pinch, `40m` apart.
- **Play:** a quick left-right-left flick at speed, set entirely by the rock walls, with no
  obstacles placed on the track. Clean exits matter.
- **Systems:** a lateral wall offset per slice in the terrain mesh, with matching changes to the
  wall-collision width.

### 12. Rolling Terrace Hill (`terrace_hill`)
- **Shape:** a long uphill run made of shallow terraces, each `0.8m` high and `12m` long, ending in
  a blind crest.
- **Play:** a rhythmic uphill section that saps speed. The right throttle rhythm keeps you
  skimming; the wrong one stalls you. The blind crest at the top makes you commit.
- **Systems:** `stepOffset` stairs, like `stepped_cascade` but going up and smaller.

## Suggested next batch

**Knife-Edge Ridge, Compression Dip, Step-Up Ledges and Camber Twist.** They are the most
distinct from what exists and fill the biggest gaps (no climbing challenges, no straights that
fight you). All of them are shape-only.
