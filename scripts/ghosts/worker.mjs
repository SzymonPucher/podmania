import { parentPort, workerData } from 'node:worker_threads';
import './domStub.mjs';
import { findBestMod, rng, tuneToGold } from './search.mjs';

const game = await import(workerData.bundle);
const { MAP_REGISTRY, GoldGhostSim, GhostTape, CELL_M, TAPE_HZ, FIXED_DT, encodeGhostTape, newGhostPose } = game;
const TICKS_PER_SAMPLE = Math.round(1 / (TAPE_HZ * FIXED_DT));
/** The tape runs on this long past the finish line. */
const TAIL_MS = 1500;

/** Signs of a collision: moved this much further in one tick than it was flying (m)... */
const PUSH_M = 0.25;
/** ...or changed its velocity by this much (m/s). */
const HIT_MS = 20;

/**
 * Drives a recipe once more, recording it, and measures how far the tape strays from the run. Right
 * where a collision throws the pod about in a single tick the tape rounds that off instead: those
 * moments don't count.
 */
function record(sim, recipe, gold) {
  const samples = [];
  const truth = [];
  const pushed = [];
  const vel = { x: 0, y: 0, z: 0 };
  const run = sim.run(recipe, {
    tailMs: TAIL_MS,
    onTick: (tick, st) => {
      const last = truth.at(-1);
      const step = last ? Math.hypot(st.pos.x - last[0], st.pos.y - last[1], st.pos.z - last[2]) : 0;
      const hit = last && st.vel.distanceTo(vel) > HIT_MS;
      if (hit || step > Math.hypot(vel.x, vel.y, vel.z) * FIXED_DT + PUSH_M) {
        for (let k = -2 * TICKS_PER_SAMPLE; k <= 2 * TICKS_PER_SAMPLE; k++) pushed[tick + k] = true;
      }
      Object.assign(vel, { x: st.vel.x, y: st.vel.y, z: st.vel.z });
      truth.push([st.pos.x, st.pos.y, st.pos.z]);
      if (tick % TICKS_PER_SAMPLE !== 0) return;
      samples.push({
        x: st.pos.x, y: st.pos.y, z: st.pos.z,
        yaw: st.yaw, pitch: st.pitch, roll: st.roll,
        left: st.pLeft, right: st.pRight,
        nitro: st.nitroActive, coolant: st.coolantActive,
      });
    },
  });
  if (run.finishMs === null) return { run, bytes: null, driftM: Infinity };
  const bytes = encodeGhostTape(recipe.mod, gold, run.finishMs, samples);
  const tape = GhostTape.decode(bytes.buffer);
  const pose = newGhostPose();
  let driftM = 0;
  for (let t = 0; t <= (samples.length - 1) * TICKS_PER_SAMPLE; t++) {
    if (pushed[t]) continue;
    const p = tape.poseAt(t * FIXED_DT * 1000, pose).pos;
    driftM = Math.max(driftM, Math.hypot(p.x - truth[t][0], p.y - truth[t][1], p.z - truth[t][2]));
  }
  return { run, bytes, driftM };
}

function build(id, known) {
  const map = MAP_REGISTRY.find((m) => m.id === id);
  const gold = map.medalsMs.gold;
  const sim = new GoldGhostSim(map);
  const rand = rng(gold * 31 + id.length * 7919 + 1);
  let bestMs = known?.bestMs;
  let recipe = known?.recipe;
  if (!recipe) {
    const entries = findBestMod(sim, CELL_M, gold, rand);
    bestMs = Object.fromEntries(entries.map((e) => [e.recipe.mod, e.run.finishMs && Math.round(e.run.finishMs)]));
    const top = entries[0].run.finishMs;
    if (top === null || top > gold) {
      return { id, gold, bestMs, error: `no clean run under gold (${JSON.stringify(entries[0].run)})` };
    }
    const tuned = tuneToGold(sim, CELL_M, gold, entries[0], rand);
    if (!tuned) return { id, gold, bestMs, error: 'could not tune to gold', fastest: entries[0].recipe };
    recipe = tuned.recipe;
  }
  const { run, bytes, driftM } = record(sim, recipe, gold);
  const exact = run.finishMs !== null && Math.round(run.finishMs) === gold;
  return {
    id, gold, bestMs, recipe, bytes, driftM,
    finishMs: run.finishMs, hull: run.hull,
    error: exact ? null : `finishes in ${run.finishMs} (${run.fail})`,
  };
}

parentPort.on('message', ({ id, known }) => {
  const t0 = performance.now();
  let result;
  try {
    result = build(id, known);
  } catch (err) {
    result = { id, error: String(err?.stack ?? err) };
  }
  parentPort.postMessage({ ...result, seconds: (performance.now() - t0) / 1000 });
});
