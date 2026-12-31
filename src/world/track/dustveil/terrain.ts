import * as THREE from 'three';
import type { TrackBuilder } from '../../TrackBuilder';
import { CHUNK_SLICES, fbm2D, lerp, smooth01 } from '../trackMath';
import type { SampledSlice } from '../trackTypes';
import type { RockKit } from './kit';

export const SUN = new THREE.Vector3(-91, 81, -42);
export const SANDSTONE = 0xffae76;
const FLOOR_STEPS = 28;
const BANK_STEPS = 4;
const BANK_COLS = 12;
const FACE_STEPS = 38;
// Metres out from the last sculpted point. The crown shares the wall mesh
// so its edge, lighting and visibility always agree with the cliff below.
const RIM_OFFSETS = [.8, 2.4, 5, 10, 17, 26, 38, 51];
const WALL_COLS = FACE_STEPS + 1 + RIM_OFFSETS.length;

export interface Pillar {
  foot: THREE.Vector3;
  radius: number;
  height: number;
}

export function floorY(s: SampledSlice, d: number): number {
  const edge = 2 * d / s.canyonWidth;
  const bank = Math.tan(s.bankingRad) * d;
  return s.center.y + bank + (s.feature === 'cliff_drop' ? 0 : 1.4 * edge * edge);
}

// Low, windblown banks and occasional rockfalls. Fragments and the surface
// share the same envelope, including in the procedural fallback.
function bankProfile(s: SampledSlice, side: number) {
  const t = s.distance;
  const mass = smooth01(.48 + 1.05 * fbm2D(t / 17, side * 4) + .28 * fbm2D(t / 5, side * 49));
  const width = s.canyonWidth * BANK_STEPS / FLOOR_STEPS;
  const spread = Math.min(width, 1.25 + 4.7 * mass);
  const height = .54 + 1.68 * mass + .32 * fbm2D(t * .22, side * 21);
  return { mass, width, spread, height };
}

type Profile = ReturnType<typeof bankProfile>;

function bankRise(inset: number, profile: Profile): number {
  const t = Math.max(0, 1 - inset / profile.spread);
  return profile.height * (1 - Math.sqrt(Math.max(0, 1 - t * t)));
}

// One greyscale atlas for both edges. Bake soft contact shade once while
// placing the scree, including on the side facing away from the sun.
function contactMap(material: THREE.MeshStandardMaterial, length: number) {
  const width = 64, height = 4096;
  const data = new Uint8Array(2 * width * height).fill(255);
  const map = new THREE.DataTexture(data, width * 2, height, THREE.RedFormat);
  map.channel = 1;
  map.minFilter = map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  material.aoMap = map;
  material.addEventListener('dispose', () => map.dispose());
  return (side: number, along: number, fraction: number, bankWidth: number, radius: number) => {
    if (radius < .22) return;
    const offset = side < 0 ? 0 : width;
    const cx = fraction * width - .5, cy = along * height - .5;
    const rx = 2 * radius * width / bankWidth, ry = Math.max(1, 2 * radius * height / length);
    // Leave the outer texels clear at the wall and floor joins.
    for (let y = Math.max(0, Math.ceil(cy - ry)); y <= Math.min(height - 1, cy + ry); y++) {
      for (let x = Math.max(1, Math.ceil(cx - rx)); x <= Math.min(width - 2, cx + rx); x++) {
        const d2 = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
        const index = y * width * 2 + offset + x;
        data[index] = Math.min(data[index], 56 + 199 * smooth01(d2));
      }
    }
  };
}

// Sample the rendered bank triangles for the debris, independently of the
// smooth flight surface. Only needed while placing instances at load time.
function bankSurface(positions: Float32Array, profiles: Profile[], side: number, shade: ReturnType<typeof contactMap>) {
  const tmp = new THREE.Vector3();
  function anchor(out: THREE.Vector3, row: number, along: number, inset: number, radius: number) {
    const width = profiles[row].width;
    const fraction = Math.min(1, inset / width);
    shade(side, (row + along) / (profiles.length - 1), fraction, width, radius);
    const u = 1 - Math.sqrt(fraction);
    const col = u * (BANK_COLS - 1);
    const j = Math.min(BANK_COLS - 2, Math.floor(col));
    const a = row * BANK_COLS + j;
    const x = col - j, y = along;
    const upper = x + y > 1;
    out.fromArray(positions, (upper ? a + BANK_COLS + 1 : a) * 3).multiplyScalar(Math.abs(1 - x - y));
    out.addScaledVector(tmp.fromArray(positions, (a + 1) * 3), upper ? 1 - y : x);
    out.addScaledVector(tmp.fromArray(positions, (a + BANK_COLS) * 3), upper ? 1 - x : y);
  }
  return { profiles, anchor };
}

// Only the banks need both texture sets. Keep the two tangent frames separate
// so the sand grain continues across the join even on the opposite bank.
export function blendSediment(mat: THREE.MeshStandardMaterial, sand: THREE.MeshStandardMaterial): void {
  mat.onBeforeCompile = shader => {
    shader.uniforms.sandMap = { value: sand.map };
    shader.uniforms.sandNormal = { value: sand.normalMap };
    shader.uniforms.sandScale = { value: sand.normalScale };
    shader.vertexShader = `
      attribute vec3 sediment;
      varying vec3 vSediment;
    ` + shader.vertexShader.replace('#include <uv_vertex>', `
      #include <uv_vertex>
      vSediment = sediment;
    `);
    shader.fragmentShader = `
      varying vec3 vSediment;
      uniform sampler2D sandMap, sandNormal;
      uniform vec2 sandScale;
    ` + shader.fragmentShader.replace('#include <map_fragment>', `
      vec4 grains = texture2D(sandMap, vSediment.xy);
      vec4 bed = texture2D(map, vMapUv);
      float dust = smoothstep(0., 1., vSediment.z + .7 * (grains.r - bed.r - .1));
      diffuseColor *= mix(bed, grains, dust);
    `).replace('#include <normal_fragment_maps>', `
      mat3 sandFrame = getTangentFrame(-vViewPosition, normal, vSediment.xy);
      vec3 grainNormal = texture2D(sandNormal, vSediment.xy).xyz * 2. - 1.;
      grainNormal.xy *= sandScale * faceDirection;
      #include <normal_fragment_maps>
      normal = normalize(mix(normal, normalize(sandFrame * grainNormal), dust));
    `);
  };
}

// Sweep an indexed grid. Keep the cross-section continuous when splitting it
// into independently culled chunks, including the normals on both sides.
function strip(
  ctx: TrackBuilder, start: number, end: number, cols: number, mat: THREE.Material,
  surface: 'sand' | 'rock' | 'roof' | 'bank' | 'outcrop', flip: boolean,
  write: (s: SampledSlice, i: number, u: number, p: THREE.Vector3, uv: THREE.Vector2,
          tint: THREE.Color, sediment: THREE.Vector3) => void,
  edges?: { floor: THREE.BufferAttribute, wall: THREE.BufferAttribute, floorColumn: number }
) {
  const n = (end - start + 1) * cols;
  const positions = new Float32Array(n * 3);
  const uvs = new Float32Array(n * 2);
  const colors = new Float32Array(n * 3);
  const layer = surface === 'bank' ? new Float32Array(n * 3) : null;
  const sediment = new THREE.Vector3();
  const indices: number[] = [];
  const p = new THREE.Vector3(), uv = new THREE.Vector2(), tint = new THREE.Color();
  const grid = surface === 'sand' ? ctx.groundGrid : surface === 'roof' ? ctx.ceilingGrid : null;
  for (let i = start; i <= end; i++) {
    for (let j = 0; j < cols; j++) {
      const a = (i - start) * cols + j;
      write(ctx.slices[i], i, j / (cols - 1), p, uv, tint, sediment);
      if (layer) sediment.toArray(layer, a * 3);
      p.toArray(positions, a * 3);
      uv.toArray(uvs, a * 2);
      tint.toArray(colors, a * 3);
      if (i === end || j === cols - 1) continue;
      const b = a + 1, d = a + cols, e = d + 1;
      if (flip) indices.push(a, d, b, b, d, e);
      else indices.push(a, b, d, b, e, d);
    }
  }
  if (grid) {
    for (let j = 0; j < indices.length; j += 3)
      ctx.insertTriIntoGrid(grid, positions, indices[j], indices[j + 1], indices[j + 2]);
  }

  const full = new THREE.BufferGeometry();
  full.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  full.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  full.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  if (layer) full.setAttribute('sediment', new THREE.BufferAttribute(layer, 3));
  full.setIndex(indices);
  full.computeVertexNormals();
  const normals = full.getAttribute('normal') as THREE.BufferAttribute;
  if (edges) {
    const uv1 = new THREE.BufferAttribute(new Float32Array(n * 2), 2);
    for (let i = 0; i <= end - start; i++) {
      normals.copyAt(i * cols, edges.floor, i * (FLOOR_STEPS + 1) + edges.floorColumn);
      normals.copyAt(i * cols + cols - 1, edges.wall, i * WALL_COLS);
      for (let j = 0; j < cols; j++) {
        const inset = (1 - j / (cols - 1)) ** 2;
        uv1.setXY(i * cols + j, (flip ? 0 : .5) + .5 * inset, i / (end - start));
      }
    }
    full.setAttribute('uv1', uv1);
  }
  // Keep the entire original collision floor. Replace its outer columns
  // visually with the curved banks, without overlapping coplanar triangles.
  const trim = surface === 'sand' ? BANK_STEPS : 0;
  const renderIndices = trim ? indices.filter((_, i) => {
    const col = Math.floor(i / 6) % (cols - 1);
    return col >= trim && col < cols - 1 - trim;
  }) : indices;
  for (let row = 0; row < end - start; row += CHUNK_SLICES) {
    const next = Math.min(row + CHUNK_SLICES, end - start);
    const geo = ctx.trackGeo(new THREE.BufferGeometry());
    for (const [name, attr] of Object.entries(full.attributes)) {
      const size = attr.itemSize;
      const values = attr.array.slice(row * cols * size, (next + 1) * cols * size);
      geo.setAttribute(name, new THREE.BufferAttribute(values, size));
    }
    const stride = (cols - 1 - trim * 2) * 6;
    geo.setIndex(renderIndices.slice(row * stride, next * stride).map(k => k - row * cols));
    const mesh = new THREE.Mesh(geo, mat);
    geo.computeBoundingSphere();
    mesh.name = 'dustveil-' + surface;
    mesh.receiveShadow = surface === 'sand' || surface === 'bank';
    ctx.group.add(mesh);
  }
  full.dispose();
  return { positions, normals };
}

function rockHeight(s: SampledSlice, side: number): number {
  const t = s.distance;
  const erosion = .83 + .28 * fbm2D(t / 58, 12 * side) + .13 * Math.sin(t / 27 + side);
  // Cut windows in opposite rims to frame the skyline and the landings.
  const window = smooth01((s.canyonWidth - 29) / 18);
  const low = window * (.5 + .5 * side * Math.cos(t / 114));
  return Math.max(s.feature === 'cave' ? 24 : 5, s.wallHeight * erosion * (1 - low * .65));
}

// A single low-resolution sheet beneath the mesas. Keep the inner grid
// regular, then spread its outer rows into the haze beyond the course.
function buildDesert(ctx: TrackBuilder, sand: THREE.MeshStandardMaterial) {
  const bounds = new THREE.Box3();
  for (const s of ctx.slices) bounds.expandByPoint(s.center);
  const step = 28;
  const margin = 10;
  const fringe = 8;
  const nx = Math.ceil((bounds.max.x - bounds.min.x) / step) + 2 * (margin + fringe);
  const nz = Math.ceil((bounds.max.z - bounds.min.z) / step) + 2 * (margin + fringe);
  const x0 = bounds.min.x - step * (margin + fringe);
  const z0 = bounds.min.z - step * (margin + fringe);
  const geo = ctx.trackGeo(new THREE.PlaneGeometry(1, 1, nx, nz));
  const { position, uv } = geo.attributes;
  const colors = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3);
  const sandstone = new THREE.Color(0xcf866b), dust = new THREE.Color(0xffc492);
  const tint = new THREE.Color();
  const stretch = (i: number, n: number) =>
    26 * (Math.max(0, i - n + fringe) ** 2 - Math.max(0, fringe - i) ** 2);
  const end = ctx.slices[ctx.slices.length - 1];
  // Align the grain with the last straight so the runout can fade into
  // the same sand without a visible change of texture direction.
  function sandAt(x: number, z: number, color: THREE.Color, tex: THREE.Vector2) {
    const hills = fbm2D(x / 190, z / 220);
    const wash = fbm2D(x / 63, z / 70);
    const dx = x - end.center.x, dz = z - end.center.z;
    tex.set((dx * end.right.x + dz * end.right.z) / 15 + .45 * wash,
      -end.distance / 19 - (dx * end.tangent.x + dz * end.tangent.z) / 25 + hills);
    color.copy(sandstone).lerp(dust, smooth01(.6 - hills + wash * .7)).multiplyScalar(.78 + .21 * wash);
    return 6 + 34 * hills + 10 * wash;
  }
  const tex = new THREE.Vector2();
  for (let j = 0; j <= nz; j++) {
    const z = z0 + step * j + stretch(j, nz);
    const valley = lerp(ctx.startSlice.center.y, end.center.y, smooth01((end.center.z + 1080 - z) / 650));
    for (let i = 0; i <= nx; i++) {
      const x = x0 + step * i + stretch(i, nx);
      const k = j * (nx + 1) + i;
      position.setXYZ(k, x, valley + sandAt(x, z, tint, tex), z);
      uv.setXY(k, tex.x, tex.y);
      colors.setXYZ(k, tint.r, tint.g, tint.b);
    }
  }
  // Carve below every slice, allowing a full cell diagonal so even the
  // steep drops have no triangles crossing the playable floor.
  for (const s of ctx.slices) {
    const cx = Math.round((s.center.x - x0) / step), cz = Math.round((s.center.z - z0) / step);
    const half = s.canyonWidth * .5;
    const bottom = s.center.y - Math.abs(Math.tan(s.bankingRad)) * half - 4;
    for (let j = cz - 8; j <= cz + 8; j++) {
      for (let i = cx - 8; i <= cx + 8; i++) {
        const k = j * (nx + 1) + i;
        const d = Math.hypot(position.getX(k) - s.center.x, position.getZ(k) - s.center.z);
        const limit = bottom + Math.max(0, d - half - step * Math.SQRT2) * .68;
        position.setY(k, Math.min(position.getY(k), limit));
      }
    }
  }
  geo.setAttribute('color', colors);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, sand);
  mesh.name = 'dustveil-desert';
  ctx.group.add(mesh);

  // The shelves and finish runout only sample the regular part of the grid.
  function heightAt(x: number, z: number) {
    const u = (x - x0) / step, v = (z - z0) / step;
    const i = Math.floor(u), j = Math.floor(v), a = j * (nx + 1) + i;
    const dx = u - i, dz = v - j;
    const b = position.getY(a + 1), c = position.getY(a + nx + 1);
    if (dx + dz <= 1) return position.getY(a) * (1 - dx - dz) + b * dx + c * dz;
    return position.getY(a + nx + 2) * (dx + dz - 1) + b * (1 - dz) + c * (1 - dx);
  }
  return { heightAt, sandAt };
}

export function buildTerrain(ctx: TrackBuilder, pillar: Pillar, kit?: RockKit) {
  const firstMesh = ctx.group.children.length;
  const sand = ctx.trackMat(kit?.sand.clone() ?? new THREE.MeshStandardMaterial());
  sand.vertexColors = true;
  sand.roughness = 1;
  sand.normalScale.setScalar(.32);
  const rock = ctx.trackMat(kit?.stone.clone() ?? new THREE.MeshStandardMaterial());
  rock.vertexColors = true;
  rock.roughness = .96;
  rock.normalScale.setScalar(.68);
  rock.side = THREE.DoubleSide;
  const bank = ctx.trackMat(rock.clone());
  if (kit) blendSediment(bank, sand);
  const rows = ctx.slices;
  const last = rows.length - 1;
  const mouth = rows.findIndex(s => s.feature === 'cave');
  const exit = rows.findIndex((s, i) => i > mouth && s.feature !== 'cave') - 1;
  const outside = (i: number) => smooth01((Math.max(mouth - i, i - exit) + 2) / 6);
  for (const s of rows) {
    s.wallTopL = floorY(s, -s.canyonWidth / 2) + rockHeight(s, -1);
    s.wallTopR = floorY(s, s.canyonWidth / 2) + rockHeight(s, 1);
  }
  // Estimate sunlight from the facing rim in metres, not from the moving
  // shadow camera. This keeps the shadow under the same shelf at race speed.
  function daylight(s: SampledSlice, d: number, y: number): number {
    const slope = SUN.dot(s.right) / SUN.y;
    const top = slope < 0 ? s.wallTopL! : s.wallTopR!;
    const shade = (top - y) * Math.abs(slope) - (s.canyonWidth / 2 - Math.sign(slope) * d);
    return smooth01(.5 - shade / 5);
  }
  const warm = new THREE.Color(0xf4bc87);
  const cool = new THREE.Color(0x826d75);
  const strata = new THREE.Color(SANDSTONE);
  const recess = new THREE.Color(0x816f98);
  const base = new THREE.Color(0xb87556);
  const caveTint = new THREE.Color(0x9c92b6);

  function ground(s: SampledSlice, i: number, u: number, p: THREE.Vector3, uv: THREE.Vector2, tint: THREE.Color) {
    const d = (u - .5) * s.canyonWidth;
    p.copy(s.center).addScaledVector(s.right, d);
    p.y = floorY(s, d);
    const edge = Math.abs(u * 2 - 1);
    const ripple = fbm2D(d * .33, s.distance * .043);
    const drift = .17 * Math.sin(s.distance * .041) + .13 * ripple;
    uv.set(d / 9 + drift, -s.distance / 19);
    let lit = daylight(s, d, p.y);
    const dx = p.x - pillar.foot.x, dz = p.z - pillar.foot.z;
    if (Math.abs(dx) < 80 && Math.abs(dz) < 50) {
      const h = THREE.MathUtils.clamp(-(dx * SUN.x + dz * SUN.z) * SUN.y /
        (SUN.x ** 2 + SUN.z ** 2), 0, pillar.height);
      const r = Math.hypot(dx + h * SUN.x / SUN.y, dz + h * SUN.z / SUN.y);
      lit *= smooth01((r - pillar.radius * (1.1 - .73 * h / pillar.height)) / 3);
    }
    tint.copy(cool).lerp(warm, lit).lerp(caveTint, 1 - outside(i));
    const inset = (1 - edge) * s.canyonWidth * .5;
    const dust = smooth01(1 - inset / 5 + .31 * ripple);
    tint.lerp(base, dust * (.16 + .3 * lit));
    const wash = Math.sin(d * 2.1 + drift * 12) * .045 + fbm2D(d / 10, s.distance / 23) * .075;
    tint.multiplyScalar((.85 + .19 * ripple + wash) * (1 - .32 * dust));
  }
  const floor = strip(ctx, 0, last, FLOOR_STEPS + 1, sand, 'sand', false, ground);
  const desert = buildDesert(ctx, sand);
  const rimColor = new THREE.Color(0xe69362);
  // Fan out along a longer chord to avoid folding the outer rows across
  // one another on the insides of tight turns.
  const rimRight = rows.map((_, i) => {
    const a = rows[Math.max(i - 28, 0)].center, b = rows[Math.min(i + 28, last)].center;
    return new THREE.Vector3(a.z - b.z, 0, b.x - a.x).normalize();
  });

  const banks = new Map<number, ReturnType<typeof bankSurface>>();
  const shade = contactMap(bank, ctx.totalLength);
  for (const side of [-1, 1]) {
    const profiles = rows.map(s => bankProfile(s, side));
    function wall(s: SampledSlice, i: number, u: number, p: THREE.Vector3, uv: THREE.Vector2, tint: THREE.Color) {
      const t = s.distance;
      const border = side * s.canyonWidth / 2;
      const foot = floorY(s, border);
      const height = (side < 0 ? s.wallTopL! : s.wallTopR!) - foot;
      // Wind-carved cavities change depth and direction along the route.
      // Start on the physics boundary just above the bank.
      const start = profiles[i].height;
      const h = start + (height - start) * (u * .6 + u * u * .4);
      const drift = 1.8 * Math.sin(t * .059 + side) + 1.7 * Math.sin(t * .113 + h * .16);
      const beds = h + drift + .58 * fbm2D(t / 18, h / 8 + side * 66);
      const fold = .5 + .5 * Math.cos(.55 * beds + .82 * side);
      const shelf = .5 + .5 * Math.sin(1.61 * beds + .05 * t);
      const flute = fbm2D(t / 13 + 19 * side, h / 21);
      const depth = smooth01((h - Math.max(start, 1.2)) / 4) * (.7 + (1.7 + flute) * 2.48 * fold +
        .89 * shelf ** 3 + 2.4 * flute + .48 * u);
      const crown = smooth01((u - .88) / .12);
      const d = border + side * lerp(THREE.MathUtils.clamp(depth, 0, 7.7), 5 + 2.5 * flute, crown);
      p.copy(s.center).addScaledVector(s.right, d);
      p.y = foot + h;
      uv.set(side * t / 16, -(foot + beds * .74 + h * .26) / 13);
      const facing = smooth01(.45 - .66 * side * SUN.dot(s.right) / SUN.y);
      const open = outside(i);
      const sun = daylight(s, border, p.y) * (.29 + .71 * facing);
      const rim = smooth01((u - .53) * 2.1);
      tint.copy(recess).lerp(strata, .08 + sun * .68 + .24 * rim).lerp(base, .23 * (1 - open));
      tint.lerp(caveTint, .24 * (1 - open));
      const ledge = .58 + .28 * shelf - .25 * fold + .24 * flute;
      tint.multiplyScalar(ledge * (.72 + .49 * u + .45 * sun + .55 * rim) * (1 - .49 * Math.exp(-h)));
    }
    const cliff = strip(ctx, 0, last, WALL_COLS, rock, 'rock', side < 0, (s, i, u, p, uv, tint) => {
      const col = Math.round(u * (WALL_COLS - 1));
      wall(s, i, Math.min(1, col / FACE_STEPS), p, uv, tint);
      if (col <= FACE_STEPS) return;
      const run = RIM_OFFSETS[col - FACE_STEPS - 1];
      p.addScaledVector(rimRight[i], run * side);
      const ridge = fbm2D(p.x / 34, p.z / 39);
      const grit = fbm2D(p.x / 9, p.z / 10);
      const shelf = smooth01(run / 6);
      const fall = smooth01((run - 8 + 8 * ridge) / 35);
      const rise = (1 - Math.exp(-run / 1.7)) * (1.1 + 1.25 * ridge)
        + shelf * (4 * ridge + 1.9 * grit);
      const top = p.y;
      p.y = lerp(top + rise, desert.heightAt(p.x, p.z) - 4, fall);
      uv.x += shelf * (.35 * grit + .54 * ridge);
      uv.y -= (run + .45 * Math.abs(top - p.y)) / 12;
      tint.lerp(rimColor, .83 * shelf).multiplyScalar(1 + shelf * (.52 * grit + .43 * ridge - .2 * fall));
    });

    // Sample the very same UVs, positions and colours at both boundaries.
    // Concentrate vertices at the toe where the sand curves into a cliff.
    const rockTint = new THREE.Color(), sandUv = new THREE.Vector2();
    const floorColumn = side < 0 ? BANK_STEPS : FLOOR_STEPS - BANK_STEPS;
    const apron = strip(ctx, 0, last, BANK_COLS, bank, 'bank', side < 0, (s, i, u, p, uv, tint, sediment) => {
      const profile = profiles[i];
      const inset = profile.width * (1 - u) ** 2;
      const rise = bankRise(inset, profile);
      const rough = fbm2D(s.distance * .24, side * 18 + inset * 1.7);
      const exposure = 1 - inset / profile.spread + .46 * rough;
      wall(s, i, 0, p, uv, rockTint);
      ground(s, i, u === 0 ? floorColumn / FLOOR_STEPS : .5 + side * (.5 - inset / s.canyonWidth), p, sandUv, tint);
      p.y += rise;
      uv.y += (profile.height - rise + .5 * inset) / 13;
      sandUv.x += side * rise / 9;
      const blend = smooth01((exposure - .23) * 1.15 + .7 * rise / profile.height) * smooth01(u * 3);
      sediment.set(sandUv.x, sandUv.y, 1.75 - 2.5 * blend);
      tint.lerp(rockTint, blend).multiplyScalar(1 + (.79 * rough - .24 * profile.mass) * (4 * u * (1 - u)));
    }, { floor: floor.normals, wall: cliff.normals, floorColumn });
    banks.set(side, bankSurface(apron.positions, profiles, side, shade));
  }

  // Continue the sand behind the chequered gate so the end of the gameplay
  // spline never reads as a drop into empty sky.
  const end = rows[last];
  const dune = new THREE.Color(), duneUv = new THREE.Vector2();
  strip(ctx, 0, 9, FLOOR_STEPS + 1, sand, 'outcrop', false, (_s, i, u, p, uv, tint) => {
    ground(end, last, u, p, uv, tint);
    if (!i) return;
    const d = (u - .5) * (end.canyonWidth + 18 * i);
    const slope = p.y + i * (1.2 + fbm2D(i / 4, u * 7));
    p.copy(end.center).addScaledVector(end.right, d).addScaledVector(end.tangent, i * 19);
    const blend = smooth01(i / 8 + Math.abs(u * 2 - 1) ** 4 * smooth01(i / 2));
    p.y = lerp(slope, desert.heightAt(p.x, p.z) - 3, blend);
    desert.sandAt(p.x, p.z, dune, duneUv);
    tint.lerp(dune, smooth01(i / 4));
    uv.copy(duneUv);
  });

  // The actual ceiling triangles supply collision queries. Extend the arch
  // through the lateral folds so that a grazing camera cannot see a seam.
  function arch(s: SampledSlice, u: number, p: THREE.Vector3): void {
    const x = 2 * u - 1;
    const d = x * (s.canyonWidth / 2 + 8);
    p.copy(s.center).addScaledVector(s.right, d);
    p.y += 15.7 - 7 * x * x + 1.4 * Math.cos(x * 8 + s.distance * .09)
      + 1.6 * fbm2D(s.distance / 13, x * 5) + .23 * d * Math.tan(s.bankingRad);
  }
  strip(ctx, mouth, exit, 29, rock, 'roof', true, (s, _i, u, p, uv, tint) => {
    arch(s, u, p);
    uv.set(u * 3, -s.distance / 10);
    tint.setHex(0x936966);
  });
  for (const portal of [mouth, exit]) {
    // At the portals the cross section runs vertically instead of along the route.
    const s = rows[portal];
    strip(ctx, 0, 12, 29, rock, 'rock', portal === exit, (_s, i, u, p, uv, tint) => {
      arch(s, u, p);
      const rise = i / 12;
      p.y += rise * (17 + 5 * Math.sin(u * 4 + portal) + 4 * fbm2D(u * 7, portal));
      p.addScaledVector(s.tangent, (portal === exit ? 1 : -1) *
        (1 - Math.cos(rise * 10)) * (1.2 + fbm2D(u * 9, rise * 3)));
      uv.set(u * 3, -p.y / 11);
      tint.copy(base).lerp(strata, rise).multiplyScalar(.45 + .62 * rise);
    });
  }
  return { meshes: ctx.group.children.slice(firstMesh) as THREE.Mesh[], banks };
}
