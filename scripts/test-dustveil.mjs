/** Regression checks with real Three geometry and the production physics, no GPU required.
 * Run from the repository root with node scripts/test-dustveil.mjs.
 */
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { Raycaster, Vector3 } from 'three';

const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
});
try {
  const { MAP1_DUSTVEIL_REMASTERED: map } = await vite.ssrLoadModule('/src/maps/map1_dustveil_remastered.ts');
  const { TrackBuilder } = await vite.ssrLoadModule('/src/world/TrackBuilder.ts');
  const { POD_CONFIG } = await vite.ssrLoadModule('/src/pod/PodConfig.ts');
  const { PodPhysics } = await vite.ssrLoadModule('/src/pod/PodPhysics.ts');
  const { CheckpointSystem } = await vite.ssrLoadModule('/src/world/CheckpointSystem.ts');
  const { runAiHarness } = await vite.ssrLoadModule('/src/race/AiHarness.ts');
  const { AiDriver, Rng } = await vite.ssrLoadModule('/src/race/AiDriver.ts');
  const { AiCourse, createNav } = await vite.ssrLoadModule('/src/race/AiCourse.ts');
  const { getRival } = await vite.ssrLoadModule('/src/race/RivalRoster.ts');
  const track = new TrackBuilder(map);
  const checkpoints = new CheckpointSystem(track);
  const radius = POD_CONFIG.wallCollisionRadius;
  const [cp1, cp2] = track.checkpoints;
  assert.equal(track.checkpoints.length, 6);
  assert(track.checkpoints.at(-1).isFinish);
  assert(track.checkpoints.every((gate, i, gates) => !i || gate.distance > gates[i-1].distance));
  const rows = track.slices;
  const basin = rows.filter(s => s.distance > cp1.distance && s.distance < cp2.distance);
  const width = Math.max(...basin.map(s => s.canyonWidth));
  assert(width >= 70 && width <= 90);
  const [base] = track.getObstacles();
  const pivot = track.findNearestSlice(base.x, base.z, base.y);
  const gap = pivot.canyonWidth / 2 + map.dustveil.offset - base.radius - 2 * radius;
  console.log({ width, gap, pivot: pivot.distance });
  assert(gap >= 12 && gap <= 16);
  // From CP1 both exits must be visible at hover height, with the landmark
  // still blocking the direct line. This also covers a missing GLB.
  track.group.updateMatrixWorld(true);
  const eye = cp1.position.clone();
  eye.y += 2.2;
  track.update(eye, 0);
  const visible = track.group.children.filter(mesh => mesh.visible);
  for (const offset of [-29, map.dustveil.offset, 0]) {
    const target = track.groundPointOnSlice(pivot, offset);
    const behindRock = offset === map.dustveil.offset;
    target.y += behindRock ? 25 : 2.4;
    const length = eye.distanceTo(target);
    assert(length > 1.5 * (400 / 3.6));
    const ray = new Raycaster(eye, target.sub(eye).normalize(), 0, length);
    const hit = ray.intersectObjects(visible, false)[0];
    assert.equal(hit?.object.name, behindRock ? 'dustveil-tower' : undefined);
  }
  // An inside edge can fold over itself when a wide bend is altered.
  const a = new Vector3(), b = new Vector3(), c = new Vector3();
  for (const mesh of track.group.children.filter(m => m.name === 'dustveil-sand')) {
    const geo = mesh.geometry;
    const pos = geo.getAttribute('position');
    for (let i = 0; i < geo.index.count; i += 3) {
      a.fromBufferAttribute(pos, geo.index.getX(i));
      b.fromBufferAttribute(pos, geo.index.getX(i + 1));
      c.fromBufferAttribute(pos, geo.index.getX(i + 2));
      assert(b.sub(a).cross(c.sub(a)).y > 0, 'Folded floor at ' + a.toArray());
    }
  }
  // Both ends of every bank row must match a *drawn* vertex, including
  // at chunk boundaries. Coinciding positions alone still leave a light seam.
  const joins = new Map();
  const vertexKey = (p, i) => [p.getX(i), p.getY(i), p.getZ(i)].join(',');
  for (const { geometry: g } of track.group.children.filter(m => m.name === 'dustveil-bank')) {
    const { position, sediment, uv, color, normal } = g.attributes;
    const stride = Math.max(g.index.getX(1), g.index.getX(2));
    for (let i = 0; i < position.count; i += stride) {
      for (const j of [i, i + stride - 1]) {
        const sand = j === i;
        assert(sand ? sediment.getZ(j) >= 1.7 : sediment.getZ(j) <= -.7);
        joins.set(vertexKey(position, j), { sand, j, color, normal, uv: sand ? sediment : uv });
      }
    }
  }
  assert.equal(joins.size, rows.length * 4);
  for (const { name, geometry: g } of track.group.children) {
    if (name !== 'dustveil-sand' && name !== 'dustveil-rock') continue;
    for (const i of new Set(g.index.array)) {
      const key = vertexKey(g.attributes.position, i);
      const match = joins.get(key);
      if (!match) continue;
      assert.equal(match.sand, name === 'dustveil-sand');
      for (const attr of ['normal', 'color', 'uv']) {
        const ref = g.attributes[attr];
        for (let c = 0; c < ref.itemSize; c++) {
          assert(Math.abs(ref.getComponent(i, c) - match[attr].getComponent(match.j, c)) < 1e-5,
            'Mismatched ' + attr + ' at ' + key);
        }
      }
      joins.delete(key);
    }
  }
  assert.equal(joins.size, 0, 'Unmatched terrain edges');
  // The added terrain is scenery. Check the original 38 wall segments
  // continue into upward-facing shelves on both sides, even in the hairpin.
  const desert = track.group.getObjectByName('dustveil-desert');
  assert(desert?.isMesh);
  const down = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
  function desertHeight(at) {
    down.ray.origin.set(at.x, 200, at.z);
    const hit = down.intersectObject(desert, false)[0];
    assert(hit, 'Missing desert at ' + at.toArray());
    return hit.point.y;
  }
  let rimSegments = 0;
  for (const { geometry: g } of track.group.children.filter(m => m.name === 'dustveil-rock')) {
    const p = g.attributes.position;
    const cols = Math.max(g.index.getX(1), g.index.getX(2));
    if (cols <= 39) continue; // Cave portals
    for (let row = 0; row < p.count / cols - 1; row++) {
      rimSegments++;
      for (let col = 38; col < cols - 1; col++) {
        const k = 6 * (row * (cols - 1) + col);
        for (const i of [k, k + 3]) {
          a.fromBufferAttribute(p, g.index.getX(i));
          b.fromBufferAttribute(p, g.index.getX(i + 1));
          c.fromBufferAttribute(p, g.index.getX(i + 2));
          assert(b.sub(a).cross(c.sub(a)).y > 0, 'Folded shelf at ' + a.toArray());
        }
      }
      if (row % 12 === 0) {
        a.fromBufferAttribute(p, (row + 1) * cols - 1);
        assert(a.y < desertHeight(a), 'Exposed end of shelf at ' + a.toArray());
      }
    }
  }
  assert.equal(rimSegments, 2 * (rows.length - 1));
  const point = new Vector3();
  for (let i = 1; i < rows.length - 1; i++) {
    const row = rows[i];
    for (const fraction of [-.8, 0, .8]) {
      point.copy(row.center).addScaledVector(row.right, row.canyonWidth * fraction / 2);
      const ground = track.sampleGround(point.x, point.y + 10, point.z);
      assert(ground.found, 'No floor at ' + row.distance);
      if (i % 6 === 0) assert(desertHeight(point) < ground.groundY, 'Desert clips the course at ' + row.distance);
      if (row.feature === 'cave' && rows[i - 1].feature === 'cave' && rows[i + 1].feature === 'cave') {
        const roof = track.sampleCeiling(point.x, point.z);
        assert(roof !== null && roof - ground.groundY > 6, 'Missing or low cave at ' + row.distance);
      }
    }
  }
  for (const [i, cp] of track.checkpoints.entries()) {
    const snap = checkpoints.teleportTo(i);
    const before = snap.pos.clone();
    track.resolveWallAndCeilingCollision(snap.pos, cp.tangent.clone(), radius);
    assert(snap.pos.distanceTo(before) < .001, 'Unsafe respawn ' + cp.index);
  }
  const impact = track.resolveWallAndCeilingCollision(
    new Vector3(base.x - base.radius, base.y + 2, base.z), new Vector3(100, 0, 0), radius);
  assert.equal(impact.hitKind, 'object');
  // Fly both lines with engine commands only. After the CP1 reset the same
  // controller aims half a second ahead, shifting its aim left for the cut.
  function steer(st, cut, nitro, throttle) {
    const here = track.findNearestSlice(st.pos.x, st.pos.z, st.pos.y);
    const aim = here.distance + Math.max(30, st.speedMs * .55);
    const ahead = rows[Math.round(aim / track.sliceStepM)];
    const d = ahead.distance - pivot.distance;
    const offset = cut ? -29 * Math.exp(-((d / 119) ** 2)) : 0;
    const target = ahead.center.clone().addScaledVector(ahead.right, offset);
    const yaw = Math.atan2(st.pos.x - target.x, st.pos.z - target.z);
    const diff = Math.max(-1.5, Math.min(1.5, (yaw - st.yaw) * 5.8 - .85 * st.omegaYaw));
    return {
      targetLeft: throttle - Math.max(0, diff),
      targetRight: throttle + Math.min(0, diff),
      spaceHeld: nitro && d > -106 && d < 174,
    };
  }
  function fly(cut, nitro) {
    const pod = new PodPhysics();
    pod.setModification(nitro ? 'nitro' : 'none');
    const snap = checkpoints.teleportTo(0);
    pod.resetToPose(snap.pos, snap.yaw, 0);
    const st = pod.state;
    st.vel.copy(cp1.tangent).multiplyScalar(95);
    st.speedMs = 95;
    let length = 0, margin = Infinity, onLeft, boosted = false;
    for (let tick = 1; tick <= 1200; tick++) {
      const prev = st.pos.clone();
      pod.step(1 / 120, steer(st, cut, nitro, .85), track, true, true);
      boosted ||= st.nitroActive;
      const gap = Math.hypot(st.pos.x - base.x, st.pos.z - base.z) - base.radius - radius;
      if (gap < margin) {
        margin = gap;
        onLeft = st.pos.clone().sub(pivot.center).dot(pivot.right) < map.dustveil.offset;
      }
      length += prev.distanceTo(st.pos);
      if (checkpoints.update(st.pos, tick * 1000 / 120).crossedCp === 2) {
        assert.equal(onLeft, cut);
        assert.equal(boosted, nitro);
        assert(margin > 1 && st.hullIntegrity > 90);
        return { cut, nitro, length, seconds: tick / 120, margin };
      }
    }
    assert.fail('Missed CP2');
  }
  const paths = [];
  for (const nitro of [false, true]) {
    const outside = fly(false, nitro), inside = fly(true, nitro);
    assert(inside.length < outside.length && inside.seconds < outside.seconds);
    paths.push(outside, inside);
  }
  console.table(paths);
  const q = track.landscape.quality;
  q.sample(.1);
  assert.equal(q.level, 0);
  for (let i = 0; i < 250; i++) q.sample(.04);
  assert.equal(q.level, 3);
  assert.deepEqual(fly(true, true), paths[3]);
  for (let i = 0; i < 2000; i++) q.sample(1 / 60);
  assert.equal(q.level, 0);
  for (let i = 0; i < 600; i++) q.sample(.025, 25);
  assert.equal(q.level, 0);

  // Follow the standard pilot outside the split to cover takeoffs, landings,
  // the hairpin and the actual checkpoint crossing logic after every restart.
  const course = new AiCourse(track);
  function completeCourse(mod, start, cut) {
    const pilot = new AiDriver(getRival('brakka').traits, mod, track.biome, new Rng(55450));
    const pod = new PodPhysics();
    pod.setModification(mod);
    const st = pod.state;
    checkpoints.reset(track.startSlice.center, 0);
    const snap = checkpoints.teleportTo(start);
    pod.resetToPose(snap.pos, snap.yaw, 0);
    const nav = createNav(0);
    const idx = course.main.nearestIndexFull(st.pos.x, st.pos.y, st.pos.z);
    course.resetNav(nav, idx, rows[idx].distance);
    for (let tick = 1; tick <= 9000; tick++) {
      course.locate(nav, st.pos.x, st.pos.y, st.pos.z);
      pilot.update(st, course, nav, 1 / 120);
      const d = rows[nav.idx].distance;
      const input = d > cp1.distance - 7 && d < cp2.distance - 108
        ? steer(st, cut, false, .78) : pilot.input;
      pod.step(1 / 120, input, track, true, true);
      assert(st.hullIntegrity > 0, 'Wreck at ' + d + ' m, ' + mod);
      if (checkpoints.update(st.pos, tick * 1000 / 120).finished) {
        assert.equal(checkpoints.getSplits().length, 5 - start);
        return;
      }
    }
    assert.fail('Failed to finish with ' + mod + ' from gate ' + start);
  }
  for (const mod of ['none', 'nitro', 'cooled', 'flying']) {
    completeCourse(mod, -1, true);
    for (let start = -1; start < 5; start++) completeCourse(mod, start, false);
  }
  console.log('Passed both complete routes and five checkpoint restarts for all four loadouts.');
  checkpoints.dispose();
  track.dispose();

  const { racers } = await runAiHarness({ mapId: map.id, seed: 7, maxSeconds: 75 }, () => map);
  console.table(racers.map(({ id, finishedMs, wrecks }) => ({ id, finishedMs, wrecks })));
  assert.equal(racers.length, 7);
  assert(racers.every(r => r.finishedMs !== null && r.wrecks === 0));
} finally {
  await vite.close();
}
