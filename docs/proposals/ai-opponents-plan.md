# Race against AI opponents on loop maps: plan and feasibility

Branch: `feature/ai-opponents-plan` (from `origin/main`, 2026-12-11). Plan only, no code yet.

## Verdict

**Feasible, and a good fit for this codebase.** It is not a small feature, but nothing in it is a research problem, and the browser is not the bottleneck.

Why it is feasible:

- `PodPhysics` is already a self-contained class (`src/pod/PodPhysics.ts`). Each instance owns its own state and steps with `step(dt, input, track, allowDrive)`. An AI pod is "another `PodPhysics` fed a computed `InputSnapshot`", so opponents drive with exactly the same physics as the player. That makes the race fair and saves writing a second, fake physics model.
- The track already exposes what an AI needs: `TrackBuilder.slices` (`SampledSlice`: `distance`, `center`, `tangent`, `right`, `canyonWidth`, `feature`, fork info) and `findNearestSlice()` backed by a spatial grid. That is the skeleton of a racing line and a progress measure.
- Physics is cheap. The perf review (`reviews/terrain-elements-code-performance-review.md`) measured a step at ~5–6 µs on original maps and 14–21 µs on fork maps (server CPU; phones 3–5x slower). Seven opponents at 120 Hz on a phone is roughly 0.3–1.5 ms per 60 fps frame. Acceptable, and fixing the review's P1 (fork maps' linear scans) makes it much smaller.

What is genuinely hard (where the time goes):

1. **Driving these pods well.** Steering is differential thrust on two engines (`targetLeft` / `targetRight`), with engine heat and overheat, airtime, landing damping / vector boost, hull damage and wrecks. A naive "follow the centre line" bot will overheat, overshoot jumps or wreck. Getting AI that is fast *and* survives every element on all 12 loop maps is the bulk of the work and needs per-map tuning and playtesting.
2. **Rendering cost of extra pods**, not physics. One pod is ~91 meshes and 28 materials (`PodMeshBuilder.ts`) plus a `PointLight` (`damperLight`). Seven full-detail opponents would add ~640 draw calls, and every extra point light makes every lit material more expensive. Opponents need a cheap, merged mesh and no per-pod lights.
3. **`main.ts` assumes one pod.** One `physics`, one `podMesh`, one `podVfx`, one `disassembly`, one `CheckpointSystem` progress state. A wreck ends the race. That needs a "racer" abstraction before anything else.

Honest effort estimate: an MVP (opponents that lap a loop map without collisions) is a solid chunk of work, roughly the size of the 60-map expansion. Full racing with collisions, overtaking behaviour, difficulty levels and polish across all 12 loop maps is about 2–3x that. A cheaper stepping stone, **ghost racing** (race a replay of your own best lap), delivers much of the "racing someone" feel for ~15% of the cost and builds pieces the AI needs anyway (see Phase 0).

## Scope

- Loop maps only (12 today, all `isLoop: true`, `laps: 3`): 7, 11, 17, 24, 26, 30, 35, 36 (has forks), 43, 44, 52, 54.
- A new mode, "Race vs AI", picked in setup with opponent count (1–7) and difficulty (Easy / Medium / Hard).
- Single player only. No networking.

## Phases

### Phase 0 (optional but recommended): ghost of your best lap

- Record the player's pod pose (`pos`, `yaw`, `pitch`, `roll`, throttles) every physics step or every 2nd step during a lap; store the best lap per map (localStorage, ~200 KB per map at 60 Hz, compressible).
- Replay it as a translucent, non-colliding pod.
- Value: an immediate "race someone" mode, and **recorded laps become reference racing lines** for the AI in Phase 2. Szymon's own fast laps already handle every jump and element correctly, which is the hardest thing to generate automatically.

### Phase 1: multi-racer architecture (refactor, no visible change)

- Introduce a `Racer` object in a new `src/race/` folder: `{ physics: PodPhysics, mesh, controller, progress, isPlayer }`. The player is one racer whose controller is `InputManager`.
- Move the per-step logic in `main.ts` (~lines 1125–1280: step, landing/wall events, wreck checks, checkpoints) into a loop over racers. Keep player-only effects (camera trauma, HUD badges, full audio) gated on `isPlayer`.
- Progress per racer: `lap * trackLength + nearestSlice.distance`, with a guard so crossing the start/finish line counts only after the last checkpoint (reuse `CheckpointSystem`'s gate logic but with per-racer state instead of the single shared state).
- Start grid: spawn racers in a 2-wide staggered grid behind the start gate using `resetToPose` and the start slice's `right` vector.
- `TrackBuilder.findNearestSlice` writes `lastNearestD2` as shared scratch state. That is fine while racers step sequentially; note it so nobody parallelises it later.
- Do the perf review's **P1** (fork maps' full linear scans) first, since map 36 is a fork loop and opponents multiply the query cost.

### Phase 2: racing line and speed profile per map

- Build a racing line per loop map, offline or at map load:
  - Start from slice centres. Optimise a lateral offset per slice inside `canyonWidth` minus a safety margin (minimum-curvature smoothing, a few hundred iterations, done once at load in a few ms).
  - Or, preferred where available, use a recorded human lap from Phase 0, resampled to slice distances.
- Compute a target-speed profile from curvature (max lateral grip from `PodConfig`) and look-ahead braking.
- Mark "special" spans from `slice.feature`: jumps / void gaps (hold speed, straight line, no steering in air), cave jumps, kicker ramps, ice (lower grip), narrow slits (centre, slow down). These are the per-element rules the AI needs.
- Map 36 forks: pick a route per opponent (random or by difficulty) and follow that branch's slices.
- Store hand-tuned overrides per map in the map file (for example `aiHints: [{ fromM, toM, maxSpeedKmh, offset }]`) for the spots where automatic lines fail.

### Phase 3: AI driver (controller producing `InputSnapshot`)

- Pure-pursuit steering: look-ahead point on the racing line, scaled with speed. Error in heading → desired yaw rate → PID → differential thrust (`targetLeft` vs `targetRight`). Base throttle from the speed profile.
- Heat management: read `heatLeft` / `heatRight`; back off before overheat, as a good player does.
- Air: keep both engines balanced in the air, cut throttle for the damping window before landing (`timeToImpact`) to earn damped landings / vector boosts on higher difficulties.
- Modifications: give AI the default pod, or let Hard use nitro on long straights (`spaceHeld`).
- Recovery: if stuck (low speed for >2 s) or far off the line, reverse / re-aim; if that fails, reset to the line after 3 s.
- Wrecks: AI wrecks should not end the player's race. Respawn the opponent at the last slice it passed after ~2 s, with a short non-colliding "ghost" period. Use a cheap explosion effect for AI, not the full `PodDisassembly` per opponent.
- Build a headless test harness: run a map with N AI racers in fast-forward (no rendering) and log lap times, wrecks and stuck events. This is how tuning across 12 maps becomes practical instead of playtesting each by hand.

### Phase 4: pod-to-pod collisions

- New `PodCollisionSystem` run after all racers step each physics tick. 8 pods = 28 pairs, trivial cost.
- Shape: two or three spheres per pod (engines + cockpit) or one capsule along the pod's yaw; check vertical overlap too so a pod landing from a jump can hit one below.
- Response: positional separation plus an impulse on `state.vel` along the contact normal (restitution ~0.3), a yaw kick into `omegaYaw` from off-centre hits, small hull damage above an impact speed threshold. Reuse the existing `object_collision` event so sparks, camera trauma and impact audio already work for the player.
- `PodPhysics` needs a small public hook to apply an external impulse (and to reset its wall-bounce grace timers), since `rollVel`, `pitchVel` and the cockpit pendulum state are private.
- Tuning: collisions must feel physical without letting the AI wreck the player constantly. Cap damage from pod contacts, and make AI avoid contact on Easy.

### Phase 5: racing behaviour (overtaking, defending)

- Awareness: each AI knows racers within ~40 m ahead and behind (progress-based, cheap).
- Overtaking: when a slower racer is ahead on the line, shift the target lateral offset to the side with more room, and only commit if the next ~100 m is not a narrow or special span.
- Defending (Medium/Hard): drift toward the inside on corner entry when someone is close behind.
- Avoid driving into a pod in front on jumps (don't launch directly behind someone).
- Optional: slipstream (small drag reduction when close behind another pod) to make overtakes happen on straights.

### Phase 6: difficulty and rubber-banding

- Difficulty knobs: speed-profile scale (e.g. 0.88 / 0.95 / 1.0), steering noise and reaction delay, heat safety margin, landing-skill chance, nitro usage.
- Per-opponent skill spread so the field strings out instead of driving as a train.
- Rubber-banding: mild and invisible. Scale an opponent's target speed by ±3–5% based on gap to the player, never above its difficulty ceiling, off on Hard. Strong rubber-banding feels unfair in a time-trial game whose players care about lines.

### Phase 7: rendering, audio, HUD

- Opponent mesh: a lower-detail version of the pod built from the same parts but merged into a few meshes (`BufferGeometryUtils.mergeGeometries`), shared materials, tinted per opponent. No per-opponent `PointLight`. Target ≤5 draw calls per opponent; LOD to a simpler mesh beyond ~150 m.
- VFX: thrust glow and sparks only for nearby opponents; reuse pools from `PodVFX`.
- Audio: engine sound for the 2 nearest opponents only, positional (panned / distance attenuated) through `AudioEngine`; impact sounds on contact.
- HUD: position (P3/8), lap counter per player, gap to the racer ahead/behind, a finish-order results screen.
- Camera: unchanged; maybe a short wobble on contact.

### Phase 8: leaderboard and progression implications

- **Keep AI races off the existing time leaderboards.** Collisions, slipstream and rubber-banding change lap times, so mixing them would break the time-trial leaderboard (`LeaderboardService.submitImprovedRecord`) and personal bests / checkpoint splits in `StorageManager`. Gate those calls on the mode.
- Store AI results separately (local): best finishing position per map and difficulty, wins count.
- If an online element is wanted later, a separate "wins vs Hard AI" board is safe; a time board for AI races is not.

## Risks

- **AI quality across varied maps** is the main schedule risk. Elements added in the 60-map expansion (forks, collapses, cave jumps, wide-open areas) each need an AI rule. Mitigation: start with 2–3 simpler loop maps (e.g. 7 Emerald Oasis, 11 Cinder Bowl), the headless test harness, and recorded reference laps.
- **Phones**: draw calls and overdraw from extra pods. Mitigation: merged opponent mesh, LOD, opponent count capped at 3 on touch devices by default.
- **Feel of collisions** in a physics model tuned for one pod against static walls. Needs a tuning pass with Szymon playing.
- **`main.ts` refactor** (1,471 lines) touches the race loop that everything depends on. Do it as its own PR with no behaviour change and check that times on a few maps match before/after.

## Suggested order and PRs

1. PR: perf review P1 fix (fork-map queries).
2. PR: ghost recording and replay (Phase 0). Shippable by itself.
3. PR: `Racer` refactor (Phase 1), no visible change.
4. PR: racing line + AI controller + headless harness on 2–3 maps, no collisions (Phases 2–3). First playable "Race vs AI" behind a dev flag.
5. PR: opponent mesh/LOD, HUD position, results screen, leaderboard gating (Phases 7–8).
6. PR: pod collisions (Phase 4).
7. PR: overtaking/defending, difficulty, rubber-banding (Phases 5–6), then roll out map by map to all 12 loop maps.
