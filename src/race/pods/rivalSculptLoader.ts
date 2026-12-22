import type { RivalModelId } from '../RivalRoster';
import { registerRivalSculpt, RivalSculpt } from './RivalSculpt';

const FILES = import.meta.glob<string>('../../assets/models/rivals/*.glb', {
  query: '?url',
  import: 'default',
  eager: true,
});

const requests = new Map<RivalModelId, Promise<void>>();
/** Models that will not get any better by waiting: loaded, or failed for this session. */
const settled = new Set<RivalModelId>();

async function fetchSculpt(model: RivalModelId): Promise<void> {
  try {
    const url = FILES[`../../assets/models/rivals/${model}.glb`];
    if (!url) throw new Error('no model file');
    const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
      import('three/examples/jsm/loaders/GLTFLoader.js'),
      import('three/examples/jsm/libs/meshopt_decoder.module.js'),
    ]);
    const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
    registerRivalSculpt(model, new RivalSculpt(gltf.scene));
  } catch (err) {
    console.warn(`Rival pod "${model}" could not be loaded; using the simple pod instead.`, err);
  } finally {
    settled.add(model);
  }
}

export function rivalSculptsSettled(models: readonly RivalModelId[]): boolean {
  return models.every((m) => settled.has(m));
}

/** Loads the pods for one race. Gives up waiting after `timeoutMs`, leaving late pods on their simple look. */
export async function loadRivalSculpts(models: readonly RivalModelId[], timeoutMs: number): Promise<void> {
  const jobs = models.map((m) => {
    let job = requests.get(m);
    if (!job) requests.set(m, (job = fetchSculpt(m)));
    return job;
  });
  await Promise.race([Promise.all(jobs), new Promise((resolve) => window.setTimeout(resolve, timeoutMs))]);
}
