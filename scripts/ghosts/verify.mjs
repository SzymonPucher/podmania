/**
 * Drives every ghost again with the current physics and maps and checks that it is still a clean run
 * in exactly the gold time, and that the recording in public/ghosts shows that run.
 */
import { existsSync, readFileSync } from 'node:fs';
import { RECIPES, runPool, TAPES } from './pool.mjs';

const recipes = JSON.parse(readFileSync(RECIPES, 'utf8'));
const problems = [];
let checked = 0;
await runPool(
  ({ MAP_REGISTRY }) =>
    MAP_REGISTRY.flatMap(({ id }) => {
      if (recipes[id]) return [{ id, known: recipes[id] }];
      problems.push(`${id}: no ghost`);
      return [];
    }),
  (r) => {
    checked++;
    const file = `${TAPES}${r.id}.bin`;
    if (r.error) problems.push(`${r.id}: ${r.error}`);
    else if (!existsSync(file) || !readFileSync(file).equals(Buffer.from(r.bytes))) {
      problems.push(`${r.id}: the recording differs from the run`);
    } else if (r.driftM > 0.5) problems.push(`${r.id}: the recording strays ${r.driftM.toFixed(2)} m`);
  }
);
console.log(`${checked} ghosts driven, ${problems.length} problems`);
for (const p of problems) console.log(`  ${p}`);
if (problems.length > 0) {
  console.log('Run "npm run ghosts:build" to record the ones above again.');
  process.exitCode = 1;
}
