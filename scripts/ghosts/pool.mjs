import os from 'node:os';
import { rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Worker } from 'node:worker_threads';
import { bundleSim } from './bundle.mjs';
import './domStub.mjs';

export const RECIPES = fileURLToPath(new URL('./recipes.json', import.meta.url));
export const TAPES = fileURLToPath(new URL('../../public/ghosts/', import.meta.url));

/** Runs `jobs(game)` on worker threads, half the CPU's by default, at low priority. */
export async function runPool(jobs, onResult) {
  os.setPriority(os.constants.priority.PRIORITY_LOW);
  const file = await bundleSim();
  const bundle = pathToFileURL(file).href;
  const queue = jobs(await import(bundle));
  const size = Math.min(queue.length, Number(process.env.GHOST_WORKERS) || Math.max(1, os.cpus().length >> 1));
  try {
    await Promise.all(
      Array.from({ length: size }, async () => {
        const worker = new Worker(new URL('./worker.mjs', import.meta.url), { workerData: { bundle } });
        while (queue.length > 0) {
          const job = queue.shift();
          onResult(
            await new Promise((resolve, reject) => {
              worker.once('message', resolve);
              worker.once('error', reject);
              worker.postMessage(job);
            })
          );
          worker.removeAllListeners('error');
        }
        await worker.terminate();
      })
    );
  } finally {
    rmSync(file, { force: true });
  }
}
