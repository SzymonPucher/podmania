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
  const { TrackBuilder } = await vite.ssrLoadModule('/src/world/TrackBuilder.ts');
  const { CHUNK_SLICES } = await vite.ssrLoadModule('/src/world/track/trackMath.ts');
  const maps = MAP_REGISTRY.filter(m => m.sculptedWalls);
  assert.equal(maps.length, 7);
  assert.equal(new Set(maps.map(m => m.biome)).size, 7);
  for (const map of maps) {
    assert.equal(map.difficulty, 'easy');
    const before = new TrackBuilder({ ...map, sculptedWalls: false });
    const after = new TrackBuilder(map);
    assert.deepEqual(after.getObstacles(), before.getObstacles());
    assert.deepEqual(after.checkpoints, before.checkpoints);
    assert.equal(after.totalLength, before.totalLength);
    assert(after.group.getObjectByName('biome-outcrops').count > 0);
    const faces = after.group.children.filter(mesh => mesh.name === 'biome-cliff');
    assert.equal(faces.length, 2 * Math.ceil((after.slices.length - 1) / CHUNK_SLICES));
    for (const face of faces) {
      const { side, startRow, width, crest } = face.userData;
      const { position, normal, uv } = face.geometry.attributes;
      for (const attr of [position, normal, uv]) assert(attr.array.every(Number.isFinite));
      for (let r = 0; r < position.count / width; r++) {
        const row = after.slices[startRow + r];
        if (row.feature === 'bridge_deck') continue;
        assert.equal(position.getY(r * width + crest), side < 0 ? row.wallTopL : row.wallTopR);
      }
    }
    // Terrain chunks precede props. Compare all floor triangles, including the
    // vertex just beyond the road edge shared with the foot of the wall.
    let rows = 0;
    for (let k = 0; rows < after.slices.length - 1; k++) {
      const current = after.group.children[k].geometry.attributes.position;
      const original = before.group.children[k].geometry.attributes.position;
      const count = Math.min(CHUNK_SLICES, after.slices.length - 1 - rows);
      const cols = current.count / (count + 1);
      const mid = (cols - 1) / 2;
      const foot = Math.floor(mid * .55) + 1;
      for (let r = 0; r <= count; r++) {
        const start = 3 * (r * cols + mid - foot);
        const end = 3 * (r * cols + mid + foot + 1);
        assert.deepEqual(current.array.subarray(start, end), original.array.subarray(start, end));
      }
      rows += count;
    }
    let changed = 0;
    const contacts = [0, 0];
    for (const [i, s] of after.slices.entries()) {
      const old = before.slices[i];
      assert.deepEqual(s.center, old.center);
      assert.equal(s.canyonWidth, old.canyonWidth);
      assert.equal(s.feature, old.feature);
      assert(Number.isFinite(s.wallTopL) && Number.isFinite(s.wallTopR));
      if (s.wallTopL !== old.wallTopL) changed++;
      if (s.feature === 'bridge_deck') assert.equal(s.wallTopL, old.wallTopL);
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
      for (const f of [-.49, -.35, -.15, 0, .15, .35, .49]) {
        const d = s.canyonWidth * f;
        assert.equal(after.groundPointOnSlice(s, d).y, before.groundPointOnSlice(old, d).y, map.id + ' row ' + i);
      }
    }
    assert(changed > 0 && contacts.every(n => n > 0));
    if (map.isLoop) assert.equal(after.slices[0].wallTopL, after.slices.at(-1).wallTopL);
    console.log(map.name, changed, 'sculpted rows');
    before.dispose();
    after.dispose();
  }
} finally {
  await vite.close();
}
