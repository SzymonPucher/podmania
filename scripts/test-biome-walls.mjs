// node scripts/test-biome-walls.mjs - use production geometry without browser canvas textures.
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  plugins: [{
    name: 'headless-textures', enforce: 'pre',
    transform(code, id) {
      if (id.endsWith('/BiomeTextures.ts')) {
        return code.replace(/export function get\w+Textures\([^)]*\): SurfaceTextures \{/g, '$& return { map: null, roughnessMap: null, bumpMap: null };');
      }
    },
  }],
});
try {
  const { MAP_REGISTRY } = await vite.ssrLoadModule('/src/maps/mapRegistry.ts');
  const { getRemaster } = await vite.ssrLoadModule('/src/maps/remasters.ts');
  const { TrackBuilder } = await vite.ssrLoadModule('/src/world/TrackBuilder.ts');
  const { CHUNK_SLICES } = await vite.ssrLoadModule('/src/world/track/trackMath.ts');
  const { blendRoadShading, surfaceFade } = await vite.ssrLoadModule('/src/world/track/surfaceTransitions.ts');
  for (const loop of [false, true]) {
    const slices = Array.from({ length: loop ? 41 : 40 }, (_, i) =>
      ({ feature: i % 40 < 20 ? 'normal' : 'thermal_stream' }));
    const colors = new Float32Array(slices.length * 3);
    const normals = new Float32Array(colors.length);
    for (let r = 0; r < slices.length; r++) {
      const active = Number(slices[r].feature === 'thermal_stream');
      colors[3*r] = active;
      normals[3*r + active] = 1;
    }
    blendRoadShading(slices, loop, 4, 1, 0, colors, normals);
    assert.equal(colors[30], 0);
    assert.equal(colors[90], 1);
    for (let r = 16; r <= 24; r++) {
      const j = 3*r;
      assert(colors[j] > colors[j-3] && colors[j] - colors[j-3] < .2);
      assert(Math.abs(Math.hypot(...normals.slice(j, j+3)) - 1) < 1e-6);
    }
    if (loop) {
      assert(colors[0] > .3 && colors[0] < .5);
      for (const attr of [colors, normals]) assert.deepEqual(attr.slice(0, 3), attr.slice(-3));
    } else assert.equal(colors[0], 0);
  }
  assert.deepEqual([0, 3, 6, 9, 12].map(i => surfaceFade(i, 13, 4)), [0, .5, 1, .5, 0]);

  // The registry holds the originals. Remasters are only ever derived from them.
  for (const map of MAP_REGISTRY) {
    assert(!map.sculptedWalls && !map.lunarDetail && !map.dustveil, map.id);
    const remaster = getRemaster(map);
    if (!remaster) continue;
    assert.equal(remaster.id, map.id);
    assert.equal(remaster, getRemaster(map));
    assert.notEqual(remaster, map);
    if (map.id !== 'map1_dustveil') assert.equal(remaster.stations, map.stations);
  }
  const maps = MAP_REGISTRY.map(getRemaster).filter(m => m?.sculptedWalls);
  assert.equal(maps.length, 7);
  assert.equal(new Set(maps.map(m => m.biome)).size, 7);
  for (const map of maps) {
    assert.equal(map.difficulty, 'easy');
    const before = new TrackBuilder({ ...map, sculptedWalls: false, lunarDetail: false });
    const after = new TrackBuilder(map);
    assert.deepEqual(after.getObstacles(), before.getObstacles());
    const gates = track => track.checkpoints.map(({ canyonWidth, ...gate }) => gate);
    assert.deepEqual(gates(after), gates(before));
    for (const cp of after.checkpoints) {
      assert.equal(cp.canyonWidth, after.slices[Math.round(cp.distance / after.sliceStepM)].canyonWidth);
    }
    assert.equal(after.totalLength, before.totalLength);
    assert(after.group.getObjectByName('biome-outcrops').count > 0);
    const faces = after.group.children.filter(mesh => mesh.name === 'biome-cliff');
    assert.equal(faces.length, 2 * Math.ceil((after.slices.length - 1) / CHUNK_SLICES));
    for (const face of faces) {
      const { side, startRow, width, crest, steps } = face.userData;
      const { position, normal, uv } = face.geometry.attributes;
      for (const attr of [position, normal, uv]) assert(attr.array.every(Number.isFinite));
      for (let r = 0; r < position.count / width; r += steps) {
        const row = after.slices[startRow + r / steps];
        if (row.feature === 'bridge_deck') continue;
        assert.equal(position.getY(r * width + crest), side < 0 ? row.wallTopL : row.wallTopR);
      }
    }
    // Every arch rim must coincide with its cliff opening, even across chunks.
    const arches = after.group.children.filter(mesh => mesh.name === 'cliff-arch');
    assert.equal(arches.length, after.slices.filter((s, i) => s.feature === 'rock_arch_sequence' && i % 9 === 0).length);
    for (const arch of arches) {
      const { count, steps, ring } = arch.userData;
      for (const side of [-1, 1]) {
        for (let j = 0; j < count; j++) {
          const wall = faces.find(mesh => {
            const { width, startRow } = mesh.userData;
            const index = ring[j] - width * startRow;
            return mesh.userData.side === side && index >= 0 && index < mesh.geometry.attributes.position.count;
          });
          const v = ring[j] - wall.userData.width * wall.userData.startRow;
          const a = side < 0 ? j : steps * count + j;
          for (const key of ['position', 'color', 'normal']) {
            const src = wall.geometry.attributes[key].array;
            const dst = arch.geometry.attributes[key].array;
            assert.deepEqual(src.subarray(v * 3, v * 3 + 3), dst.subarray(a * 3, a * 3 + 3));
          }
        }
      }
    }
    if (map.biome === 'skyway') {
      assert(after.group.getObjectByName('skyway-fascia'));
      const { runAiHarness } = await vite.ssrLoadModule('/src/race/AiHarness.ts');
      const { racers } = await runAiHarness({
        mapId: map.id, seed: 7, rivals: ['juno'], laps: 1, maxSeconds: 60,
      }, () => map);
      assert(racers[0].finishedMs !== null);
      assert.equal(racers[0].wrecks, 0, 'Cloudspan tabletop approach and landing');
    }
    // Compare every unchanged road row, including takeoffs and the
    // vertex just beyond the road edge shared with the foot of the wall.
    let rows = 0;
    for (let k = 0; rows < after.slices.length - 1; k++) {
      const current = after.group.children[k].geometry.attributes.position;
      const original = before.group.children[k].geometry.attributes.position;
      const count = Math.min(CHUNK_SLICES, after.slices.length - 1 - rows);
      const cols = current.count / (count + 1);
      const mid = (cols - 1) / 2;
      const foot = Math.floor(mid * .55) + 1;
      const road = after.group.children[k].geometry;
      const edge = Math.min(...road.index.array);
      for (const face of faces.filter(f => f.userData.startRow === rows)) {
        const c = face.userData.side < 0 ? edge : cols - 1 - edge;
        for (let r = 0; r <= count; r++) {
          for (const key of ['position', 'normal', 'color']) {
            const v = (r * cols + c) * 3;
            const w = r * face.userData.steps * face.userData.width * 3;
            assert.deepEqual(road.attributes[key].array.subarray(v, v+3),
              face.geometry.attributes[key].array.subarray(w, w+3));
          }
        }
      }
      for (let r = 0; r <= count; r++) {
        if (after.slices[rows+r].canyonWidth !== before.slices[rows+r].canyonWidth) continue;
        const start = 3 * (r * cols + mid - foot);
        const end = 3 * (r * cols + mid + foot + 1);
        assert.deepEqual(current.array.subarray(start, end), original.array.subarray(start, end));
      }
      rows += count;
    }
    let changed = 0, narrow = 0, wide = 0;
    const contacts = [0, 0];
    for (const [i, s] of after.slices.entries()) {
      const old = before.slices[i];
      assert.deepEqual(s.center, old.center);
      const delta = s.canyonWidth - old.canyonWidth;
      if (delta < -.1) narrow++;
      if (delta > .1) wide++;
      assert(s.canyonWidth >= Math.min(21, old.canyonWidth));
      assert.equal(s.bankingRad, old.bankingRad);
      assert.equal(s.stepOffset, old.stepOffset);
      if (['tabletop_jump', 'half_pipe', 'island_split', 'crater_crossing', 'bowl_arena',
           'asymmetric_fork', 'lunar_craters', 'thermal_stream', 'ion_conduit'].includes(s.feature)) assert.equal(delta, 0);
      assert.equal(s.feature, old.feature);
      assert(Number.isFinite(s.wallTopL) && Number.isFinite(s.wallTopR));
      if (s.wallTopL !== old.wallTopL) changed++;
      if (s.feature === 'bridge_deck') assert(s.wallTopL < s.center.y + 10);
      if (s.feature === 'normal' && i > 0 && i < after.slices.length - 1) {
        for (const side of [-1, 1]) {
          const top = side < 0 ? s.wallTopL : s.wallTopR;
          const probe = y => {
            const pos = s.center.clone().addScaledVector(s.right, side * (s.canyonWidth / 2 - .25));
            pos.y = y;
            return after.resolveWallAndCeilingCollision(pos, s.right.clone().multiplyScalar(side * 10), 1).hitWall;
          };
          assert(probe(top - 2), map.id + ' missing wall at ' + i);
          assert(!probe(top + 3), map.id + ' invisible wall at ' + i);
          contacts[side < 0 ? 0 : 1]++;
        }
      }
      for (const f of delta ? [0] : [-.49, -.35, -.15, 0, .15, .35, .49]) {
        const d = s.canyonWidth * f;
        assert(Math.abs(after.groundPointOnSlice(s, d).y - before.groundPointOnSlice(old, d).y) < 1e-4, map.id + ' row ' + i);
      }
    }
    assert(changed > 0 && contacts.every(n => n > 0));
    if (map.isLoop) assert.equal(after.slices[0].wallTopL, after.slices.at(-1).wallTopL);
    console.log(map.name, { narrow, wide, rows });
    assert(narrow > wide && wide > 0);
    before.dispose();
    after.dispose();
  }
} finally {
  await vite.close();
}
