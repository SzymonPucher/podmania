/** Small seeded PRNG: the same search always finds the same run. */
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

const MODS = ['none', 'nitro', 'cooled', 'flying'];
const PACES = [1, 1.25, 1.5, 1.9, 2.5];
const TICK_MS = 1000 / 120;
const MIN_REACTION = 12;
const MAX_REACTION = 60;
const pick = (rand, list) => list[Math.floor(rand() * list.length)];

export const baseRecipe = (mod, pace) => ({
  mod,
  pace,
  look: 1,
  heat: 96,
  nitro: 1,
  forks: {},
  reactionTicks: MIN_REACTION,
  cells: [],
});

/** Clean runs rank by time (a nearly wrecked pod costs some), failed ones by how far they got. */
export const score = (r) => (r.finishMs !== null ? 1e7 - r.finishMs - Math.max(0, 40 - r.hull) * 20 : r.progress + r.hull);

export function mutate(sim, cellM, recipe, run, rand) {
  const next = structuredClone(recipe);
  const count = Math.ceil(sim.lapLength / cellM);
  if (rand() < 0.2) {
    const forks = sim.forkIds;
    const knob = pick(rand, ['look', 'heat', 'nitro', 'pace', 'rate', ...(forks.length ? ['fork', 'fork'] : [])]);
    if (knob === 'look') next.look = 0.82 + rand() * 0.43;
    else if (knob === 'heat') next.heat = 85 + rand() * 15;
    else if (knob === 'nitro') next.nitro = rand();
    else if (knob === 'rate') next.shiftRate = pick(rand, [16, 30, 45]);
    else if (knob === 'pace') next.pace = Math.max(0.8, next.pace * (0.8 + rand() * 0.45));
    else next.forks[pick(rand, forks)] = pick(rand, ['main', 'branch']);
    return next;
  }
  // A failed run is repaired just before the place it ended; a clean one is improved anywhere
  const at = run.finishMs === null ? run.lapDist - rand() * rand() * 600 + 30 : rand() * sim.lapLength;
  const first = Math.floor(at / cellM);
  const cells = new Map(next.cells.map((c) => [c[0], c]));
  const speed = rand() < 0.65 ? pick(rand, run.finishMs === null ? [0.5, 0.65, 0.8, 0.9, 1.25] : [0.85, 1.15, 1.3, 1.6]) : 1;
  const shift = speed === 1 || rand() < 0.3 ? pick(rand, [-14, -9, -6, -3, 3, 6, 9, 14]) * (rand() < 0.1 ? 4 : 1) : 0;
  // Some jumps have to be taken slower than the driver likes: lift before the ramp
  const failed = run.finishMs === null;
  const cap = rand() < (failed ? 0.3 : 0.05) ? Math.round(45 + rand() * 75) : null;
  const uncap = !failed && rand() < 0.15;
  for (let k = 0, n = 1 + Math.floor(rand() * 5); k < n; k++) {
    const c = (first + k + count) % count;
    const [, s0, l0, c0] = cells.get(c) ?? [c, 1, 0];
    const limit = cap ?? (uncap && c0 ? Math.round(c0 * 1.12) : c0);
    const cell = [c, +Math.min(3, Math.max(0.3, s0 * speed)).toFixed(3), Math.max(-75, Math.min(75, l0 + shift))];
    if (limit && limit < 130) cell.push(limit);
    cells.set(c, cell);
  }
  next.cells = [...cells.values()].filter(([, s, l, cap]) => s !== 1 || l !== 0 || cap).sort((a, b) => a[0] - b[0]);
  return next;
}

export function improve(sim, cellM, gold, best, tries, rand, goalMs = 0) {
  for (let i = 0; i < tries && !(best.run.finishMs !== null && best.run.finishMs <= goalMs); i++) {
    const recipe = mutate(sim, cellM, best.recipe, best.run, rand);
    const run = sim.run(recipe, { maxMs: best.run.finishMs ?? gold * 1.8 });
    if (score(run) > score(best.run)) best = { recipe, run };
  }
  return best;
}

/**
 * Finds the fastest pod modification for a map: every mod drives the map at several speeds, then
 * gets its line and local speeds improved. Close calls and slow maps get more attempts.
 */
export function findBestMod(sim, cellM, gold, rand) {
  let entries = MODS.map((mod) => {
    const runs = PACES.map((pace) => {
      const recipe = baseRecipe(mod, pace);
      return { recipe, run: sim.run(recipe, { maxMs: gold * 1.8 }) };
    });
    return runs.reduce((a, b) => (score(b.run) > score(a.run) ? b : a));
  });
  const rank = () => entries.sort((a, b) => score(b.run) - score(a.run));
  const quick = () => entries[0].run.finishMs !== null && entries[0].run.finishMs < gold * 0.9;
  rank();
  const tries = quick() ? 10 : 40;
  entries = entries.map((e) => improve(sim, cellM, gold, e, tries, rand));
  rank();
  if (!quick()) {
    const top = entries.slice(0, 2).map((e) => improve(sim, cellM, gold, e, 60, rand));
    entries = [...top, ...entries.slice(2)];
    rank();
  }
  for (let round = 0; round < 6; round++) {
    const best = entries[0].run.finishMs;
    if (best !== null && best <= gold * (round === 0 ? 0.985 : 0.995)) break;
    // What works for the leading mod is worth a try with the others
    entries = entries.map((e) => {
      const recipe = { ...entries[0].recipe, mod: e.recipe.mod };
      const run = sim.run(recipe, { maxMs: gold * 1.8 });
      return score(run) > score(e.run) ? { recipe, run } : e;
    });
    rank();
    const top = entries.slice(0, 2).map((e) => improve(sim, cellM, gold, e, 250, rand, gold * 0.97));
    entries = [...top, ...entries.slice(2)];
    rank();
  }
  return entries;
}

/**
 * Slows a run down until it finishes in exactly the gold time (to the millisecond the game shows).
 * Only the driver's pace and reaction time change; the physics are never touched.
 */
export function tuneToGold(sim, cellM, gold, best, rand, tries = 400) {
  const drive = (base, pace, reactionTicks = MIN_REACTION) => {
    const recipe = { ...base, pace, reactionTicks };
    return { recipe, run: sim.run(recipe, { maxMs: gold * 1.3 }) };
  };
  const target = gold - (MAX_REACTION - MIN_REACTION) * TICK_MS * 0.5;
  const top = best.recipe.pace;
  const seen = [best];
  for (let k = 0; k <= 14; k++) seen.push(drive(best.recipe, top * Math.pow(0.7 / top, k / 14)));
  // The untouched driver may survive a slower pace that the improved line does not
  for (let k = 0; k <= 8; k++) seen.push(drive(baseRecipe(best.recipe.mod, 1), 0.85 + k * 0.1));
  let found = null;
  for (let i = 0; i < tries; i++) {
    const clean = seen.filter((s) => s.run.finishMs !== null);
    // The closest clean run is refined first; now and then another one, in case it is a dead end
    clean.sort((a, b) => Math.abs(a.run.finishMs - target) - Math.abs(b.run.finishMs - target));
    const from = clean[Math.min(clean.length - 1, Math.floor(rand() * rand() * 6))];
    const off = Math.abs(from.run.finishMs - target) / gold;
    let base = from.recipe;
    let spread = Math.min(0.2, Math.max(0.004, off * 4));
    if (rand() < 0.5) {
      // Ease off (or push) on one stretch only, for runs that do not survive another overall pace
      const first = Math.floor(rand() * (sim.lapLength / cellM));
      const cells = new Map(base.cells.map((c) => [c[0], c]));
      const factor = from.run.finishMs < target ? 0.7 + rand() * 0.28 : 1.02 + rand() * 0.2;
      const end = Math.min(sim.lapLength / cellM, first + 1 + Math.floor(rand() * rand() * 25));
      // A pod that is flat out ignores a lower corner speed: hold it to a top speed instead
      const cap = from.run.finishMs < target && rand() < 0.4 ? Math.round(45 + rand() * 75) : null;
      for (let c = first; c < end; c++) {
        const [, speed, shift, limit] = cells.get(c) ?? [c, 1, 0];
        const cell = cap ? [c, speed, shift, cap] : [c, +Math.max(0.3, speed * factor).toFixed(3), shift];
        if (!cap && limit) cell.push(limit);
        cells.set(c, cell);
      }
      base = { ...base, cells: [...cells.values()].sort((a, b) => a[0] - b[0]) };
      spread = 0;
    }
    const s = drive(base, from.recipe.pace * (1 + (rand() - 0.5) * spread));
    seen.push(s);
    if (s.run.finishMs === null) continue;
    const ticks = Math.round((gold - s.run.finishMs) / TICK_MS);
    const rest = gold - s.run.finishMs - ticks * TICK_MS;
    if (ticks < 0 || ticks > MAX_REACTION - MIN_REACTION || Math.abs(rest) > 0.45) continue;
    const exact = drive(s.recipe, s.recipe.pace, MIN_REACTION + ticks);
    if (exact.run.finishMs === null || Math.abs(exact.run.finishMs - gold) >= 0.5) continue;
    if (!found || exact.run.hull > found.run.hull + 1) found = exact;
    if (found.run.hull > 60 || i > tries * 0.4) break;
  }
  return found;
}
