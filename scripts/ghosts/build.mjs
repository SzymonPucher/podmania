/**
 * Finds the best pod modification for each time trial map, tunes a run to exactly the gold time and
 * records it for the game: npm run ghosts:build [-- map1 map7 ...]. Without arguments it builds
 * the maps whose ghost is missing or no longer valid (after a change to physics, a map or a medal).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { RECIPES, runPool, TAPES } from './pool.mjs';

const only = process.argv.slice(2);
const recipes = existsSync(RECIPES) ? JSON.parse(readFileSync(RECIPES, 'utf8')) : {};
mkdirSync(TAPES, { recursive: true });

const save = () => {
  const sorted = Object.keys(recipes).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  writeFileSync(RECIPES, `{\n${sorted.map((id) => `  ${JSON.stringify(id)}: ${JSON.stringify(recipes[id])}`).join(',\n')}\n}\n`);
};
const failed = [];
const report = (r) => {
  if (r.error) {
    failed.push(r.id);
    console.log(`FAIL ${r.id}: ${r.error} ${JSON.stringify(r.bestMs ?? {})} (${r.seconds.toFixed(0)}s)`);
    return;
  }
  recipes[r.id] = { goldMs: r.gold, bestMs: r.bestMs, recipe: r.recipe };
  writeFileSync(`${TAPES}${r.id}.bin`, r.bytes);
  save();
  console.log(
    `${r.id.padEnd(32)} ${r.recipe.mod.padEnd(6)} ${r.finishMs.toFixed(3)} ms = gold ${r.gold}` +
      `, hull ${r.hull.toFixed(0)}, drift ${r.driftM.toFixed(2)} m (${r.seconds.toFixed(0)}s)`
  );
};

const stale = [];
if (only.length === 0) {
  await runPool(
    ({ MAP_REGISTRY }) => MAP_REGISTRY.map((m) => ({ id: m.id, known: recipes[m.id] })).filter((j) => j.known),
    (r) => (r.error ? stale.push(r.id) : report(r))
  );
}
await runPool(
  ({ MAP_REGISTRY }) =>
    MAP_REGISTRY.map((m) => m.id)
      .filter((id) =>
        only.length > 0
          ? only.some((o) => id === o || id.startsWith(`${o}_`))
          : !recipes[id] || stale.includes(id)
      )
      .map((id) => ({ id })),
  report
);
if (failed.length > 0) {
  console.error(`${failed.length} maps without a ghost: ${failed.join(', ')}`);
  process.exitCode = 1;
}
