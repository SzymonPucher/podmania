import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Bundles the game's own simulation code for Node and returns the module's path. */
export async function bundleSim() {
  const dir = fileURLToPath(new URL('../../node_modules/.cache/ghosts/', import.meta.url));
  mkdirSync(dir, { recursive: true });
  const outfile = `${dir}sim-${process.pid}.mjs`;
  await build({
    entryPoints: [fileURLToPath(new URL('../../src/race/ghost/headless.ts', import.meta.url))],
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node20',
    outfile,
    define: { 'import.meta.env': '{}' },
    loader: { '.glb': 'empty' },
    plugins: [
      {
        name: 'vite-url',
        setup(b) {
          b.onResolve({ filter: /\?url$/ }, (a) => ({ path: a.path, namespace: 'url' }));
          b.onLoad({ filter: /.*/, namespace: 'url' }, () => ({ contents: 'export default ""' }));
        },
      },
    ],
    logLevel: 'error',
  });
  return outfile;
}
