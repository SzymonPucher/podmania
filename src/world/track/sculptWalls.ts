import { applyStarlightSeams } from './starlightSeams';
import { carveGlacier } from './glacierFace';
import * as THREE from 'three';
import type { TrackBuilder } from '../TrackBuilder';
import { CHUNK_SLICES, fbm2D, lerp, smooth01 } from './trackMath';
import { archLayout, type CliffStrip } from './cliffArches';
import { blendSediment, SUN } from './dustveil/terrain';

// Shadow, exposed stone, mineral inclusions and dry road. All shades are
// modulated by relief, sky visibility and the baked sediment maps.
export const strata = {
  desert: [0x86413e, 0xffae72, 0xffdb94, 0xf6bf81],
  volcanic: [0x342b42, 0x918899, 0xff5223, 0x776979],
  glacier: [0x739ab9, 0xe7f5ff, 0xb4d5e8, 0xb5e0fc],
  desert_geode: [0x10252d, 0x419589, 0xffc44d, 0x65bca1],
  badlands: [0x672e30, 0xef8951, 0xffcb89, 0xd5905f],
  skyway: [0x525583, 0xffedd4, 0xffc478, 0xadc2db],
  starlight: [0x242435, 0x9390a4, 0x45e6eb, 0x84808e],
};

const FACE = 36;
const BANK = 4;
const WIDTH = BANK + FACE + 9;

/** The road retains its original tessellation. Each side has its own dense,
 * continuous cross section from the first outboard vertex to the underside. */
export function sculptWalls(ctx: TrackBuilder, cols: number, xyz: Float32Array,
                            rgb: Float32Array, roadUV: Float32Array, deck: Float32Array) {
  const { slices, biome, rockKit } = ctx;
  const [shadow, rock, mineral, dust] = strata[biome].map(c => new THREE.Color(c));
  const mid = (cols - 1) / 2;
  const foot = Math.floor(mid * .55) + 1;
  const bankCols = Math.min(BANK, Math.floor(foot * .22));
  const meshes: THREE.Mesh[] = [];
  const mat = ctx.trackMat(rockKit?.stone.clone() ?? new THREE.MeshStandardMaterial());
  mat.side = THREE.DoubleSide;
  mat.vertexColors = true;
  const steps = biome === 'glacier' ? 8 : 1;
  mat.normalScale.setScalar(biome === 'glacier' ? .42 : biome === 'starlight' ? .54 : .8);
  mat.roughness = biome === 'glacier' ? .72 : .92;
  const bank = ctx.trackMat(mat.clone());
  if (rockKit) {
    const grains = ctx.trackMat(rockKit.sand.clone());
    grains.normalScale.setScalar(biome === 'starlight' ? .57 : .45);
    blendSediment(bank, grains);
  }
  if (biome === 'starlight') applyStarlightSeams(bank, rockKit, true);
  const tint = new THREE.Color();
  const curb = new THREE.Color();
  const last = slices.length - 1;
  const repeatsPerMeter = ctx.isLoop ? Math.round(ctx.totalLength / 14) / ctx.totalLength : 1 / 14;
  // Feather the wet bed and the light falloff at a cave mouth over several rows.
  const blendSpan = (i: number, kind: string) => {
    let strength = 0;
    for (let k = -5; k <= 5; k++) {
      if (slices[i+k]?.feature === kind) strength += (6 - Math.abs(k)) / 36;
    }
    return strength;
  };
  const arches = archLayout(ctx, WIDTH, BANK + FACE);
  const strips: CliffStrip[] = [];
  const deckColor = new THREE.Color(0x768699);
  const pool = new THREE.Color(0x267d89);
  const edgeColor = new THREE.Color(0xffad48);
  for (const side of [-1, 1]) {
    const pos = new Float32Array(slices.length * WIDTH * 3);
    const color = new Float32Array(pos.length);
    const sediment = new Float32Array(pos.length);
    const uv = new Float32Array(slices.length * WIDTH * 2);
    const lunar = biome === 'starlight' ? new Float32Array(pos.length) : undefined;
    const indices: number[] = [];
    const offsets: number[] = [];
    for (let i = 0; i <= last; i++) {
      offsets.push(indices.length);
      const row = slices[i];
      const start = i * cols + mid + side * foot;
      const x = xyz[start * 3], z = xyz[start * 3 + 2];
      const y = row.center.y + side * row.canyonWidth * .5 * Math.tan(row.bankingRad) + 1.4;
      const t = ctx.isLoop && i === last ? 0 : row.distance;
      const seed = side * 331;
      const mass = fbm2D(t / 49, seed);
      const fracture = fbm2D(t / 13, seed + 9);
      const facing = smooth01(.48 - .65 * side * SUN.dot(row.right) / SUN.y);
      const natural = row.wallHeight * Math.max(.31, .62 + .5 * mass + .27 * fracture);
      const height = lerp(natural, 19 + 3 * mass, arches.influence[i]);

      const weight = lerp(1 - deck[i], 1, arches.influence[i]);
      const wet = blendSpan(i, 'water_ford');
      const cave = blendSpan(i, 'cave');
      const top = side < 0 ? 'wallTopL' : 'wallTopR';

      // Bake contact shade and the leeward shadow of the rim into the road.
      for (let c = side < 0 ? 0 : 1; c <= foot; c++) {
        const j = (start - side * (foot - c)) * 3;
        const inset = (1 - c / foot) * row.canyonWidth * .5;
        const drift = fbm2D(t / 27, inset * .7 + seed);
        const edge = smooth01(1 - inset / (5 + 2 * mass));
        const shade = smooth01((height * .63 * (1 - facing) - inset + drift + 2) / 5);
        tint.fromArray(rgb, j);
        if (biome === 'badlands' || !['thermal_stream', 'ion_conduit', 'bridge_deck'].includes(row.feature)) {
          tint.lerp(dust, biome === 'desert_geode' ? .98 : biome === 'badlands' ? .9 : .73);
        }
        if (wet > 0) {
          const shore = smooth01(wet + .17 * drift - .14 * edge);
          tint.lerp(dust, 1 - shore).lerp(pool, shore * .85);
        }
        if (biome === 'desert_geode') {
          // Silica collects in broad swirls on the flat, polished mineral bed.
          const patina = fbm2D(t / 34, side * c / foot * row.canyonWidth / 26);
          tint.multiplyScalar(.89 + .68 * patina);
        }
        tint.multiplyScalar(1 - .64 * cave);
        if (biome === 'skyway') {
          const metal = smooth01(deck[i]);
          tint.lerp(dust, .7).lerp(deckColor, metal);
          tint.lerp(edgeColor, metal * smooth01((c / foot - .84) * 10));
        }
        // Windblown dust gathers outside the polished pair of running lines.
        const lateral = (c / foot) * row.canyonWidth * .5;
        const wear = Math.exp(-((lateral - 2.5 - .65 * drift) ** 2) / 2.8);
        tint.multiplyScalar(1 - .13 * wear * weight - .33 * arches.influence[i]);
        tint.lerp(shadow, edge * .47 * weight);
        tint.multiplyScalar(1 + weight * (.17 * drift - .32 * edge - .34 * shade));
        tint.toArray(rgb, j);
      }

      for (let k = 0; k < WIDTH; k++) {
        const v = i * WIDTH + k;
        const u = THREE.MathUtils.clamp((k - BANK) / FACE, 0, 1);
        const h = lerp(.6 + mass * .54, height, u);
        const crack = fbm2D(t / 16 + seed, h / 8);
        const beds = h + 1.4 * Math.sin(t * .043 + side) + .67 * Math.sin(.085 * t + .18 * h) + crack;
        const ledge = .5 + .5 * Math.sin(beds * 1.48);
        const fold = .5 + .5 * Math.sin(beds * .62);
        let cut = 4 * fold + ledge ** 3 + 2 * crack;
        let vein = .24 * ledge ** 4;
        switch (biome) {
          case 'volcanic':
            cut = 2 + 3 * fracture + .6 * crack + .8 * Math.floor(u * 3);
            vein = smooth01(1 - Math.abs(crack + .24 * Math.sin(beds * .7)) * 5) * Math.max(0, .84 - .07 * h);
            break;
          case 'glacier':
            cut = 2 + 3 * Math.sin(t * .39 + h * .16) + 1.4 * crack + 3 * u;
            vein = smooth01(.72 - Math.abs(crack + .23 * Math.cos(.27 * beds)) * 3);
            break;
          case 'badlands':
            cut = .8 + Math.floor(u * 4) + 1.6 * Math.floor(fold * 1.35) + crack;
            vein = .62 * smooth01((ledge - .72) * 5);
            break;
          case 'desert_geode':
            cut += 3 * smooth01(.5 + crack * 2);
            vein = smooth01(1 - Math.abs(Math.sin(.56 * beds + 1.7 * crack)) * 4) * (.54 + .45 * fold);
            break;
          case 'starlight':
            cut = 2 + 2.8 * Math.sin(t * .21 - h * .25) + crack + 2 * u;
            vein = 0;
            if (lunar) {
              lunar[v*3] = t * repeatsPerMeter;
              lunar[v*3+1] = h;
              lunar[v*3+2] = smooth01((k - BANK) / 2) * (1 - smooth01((u - .91) / .09));
            }
            break;
          case 'skyway':
            cut = 1 + .6 * fold + 4 * u + 2 * crack;
            vein = .5 * ledge ** 5;
        }
        const rim = Math.max(0, (k - BANK - FACE) / 8);
        const depth = smooth01((h - 1) / 4) * THREE.MathUtils.clamp(cut * .68 + .46, .08, 5);
        const old = start + side * Math.round(Math.max(0, k - BANK) / (WIDTH - BANK - 1) * (mid - foot));
        const blend = weight * (1 - smooth01((rim - .65) / .35));
        const run = depth + 53 * rim ** 1.6;
        pos[v * 3] = lerp(xyz[old * 3], x + side * row.right.x * run, blend);
        pos[v * 3 + 1] = lerp(xyz[old * 3 + 1], y + h + rim * (5 + 5 * mass), blend);
        pos[v * 3 + 2] = lerp(xyz[old * 3 + 2], z + side * row.right.z * run, blend);
        if (k === BANK + FACE && weight) row[top] = pos[v * 3 + 1];
        const light = (.37 + .52 * facing + .43 * u) * (.8 + .26 * ledge - .24 * fold + .31 * crack);
        tint.copy(shadow).lerp(rock, .26 + .49 * u + .24 * facing).multiplyScalar(light);
        tint.lerp(mineral, vein);
        tint.multiplyScalar(1 - .36 * cave - .44 * wet * Math.exp(-h / 2));
        if (biome === 'glacier') tint.lerp(rock, smooth01((u - .78) * 6));
        if (k <= BANK) {
          // A single shared boundary with the road. No overlapping apron or
          // buried vertical strip between the last drivable row and the wall.
          const f = k / BANK;
          const inner = start - side * bankCols;
          const base = xyz[inner * 3 + 1];
          const rise = Math.max(.18, y + .6 + mass * .54 - base);
          const lip = xyz[start * 3 + 1];
          pos[v * 3] = lerp(xyz[inner * 3], x, f);
          pos[v * 3 + 1] = lerp(base, lip, f * (1 - weight)) + weight * f * f * rise;
          pos[v * 3 + 2] = lerp(xyz[inner * 3 + 2], z, f);
          tint.fromArray(rgb, inner * 3).lerp(shadow, (lunar ? .27 : .65) * f * weight);
          sediment[v * 3] = lerp(roadUV[inner * 2], roadUV[start * 2], f);
          sediment[v * 3 + 1] = roadUV[inner * 2 + 1];
          sediment[v * 3 + 2] = lunar ? 1.45 - .42 * f : 1.8 - 2.6 * f * weight;
        } else if (lunar) {
          // Carry the shoulder texture around the bend and up the rock face.
          // Wind deposits more dust on low ledges and in sheltered folds.
          const inner = start - side * bankCols;
          const rise = h - (.6 + mass * .54);
          const edge = curb.fromArray(rgb, inner * 3).lerp(shadow, .27);
          const cover = 1 - smooth01(rise / (6.2 + 2.4 * mass + 1.6 * crack));
          tint.lerp(dust, .22).lerp(edge, cover * .94);
          sediment[v * 3] = roadUV[start * 2] + side * (rise + run * .5) / 16;
          sediment[v * 3 + 1] = roadUV[start * 2 + 1];
          sediment[v * 3 + 2] = .18 + .85 * cover + (1 - cover) * (.16 * fold + .18 * crack);
        } else {
          sediment[v * 3 + 2] = -1;
          if (weight < 1) tint.lerp(curb.fromArray(rgb, old * 3), smooth01(1 - weight));
        }
        tint.toArray(color, v * 3);
        uv[v * 2] = side * row.distance * repeatsPerMeter;
        const apron = Math.max(0, 1 - k / BANK) * bankCols * row.canyonWidth / (2 * foot);
        uv[v * 2 + 1] = -(y + .7 * h + .3 * beds + run * .48 - apron) / 12;
        if (i < last && k < WIDTH - 1 && !arches.cut(i, k)) {
          const b = v + 1, d = v + WIDTH;
          if (side > 0) indices.push(v, b, d, b, d + 1, d);
          else indices.push(v, d, b, b, d, d + 1);
        }
      }
      // Sample the same cross section for the coarse ground grid outside the road.
      if (weight) for (let c = 1; c < mid - foot; c++) {
        const v = i * WIDTH + BANK + Math.round(c * (WIDTH - BANK - 1) / (mid - foot));
        xyz.set(pos.subarray(v * 3, v * 3 + 3), (start + side * c) * 3);
      }
    }
    // The collision grid above uses the authored cross section. On the visual
    // mesh, carry high half-pipe and ramp shoulders up into the lower cliff
    // instead of folding the first ledge back down through the bank.
    for (let r = 0; r <= last; r++) {
      if (deck[r] === 1) continue;
      const base = r * WIDTH;
      const toe = pos[(base + BANK) * 3 + 1];
      const first = pos[(base + BANK + 1) * 3 + 1];
      const crest = pos[(base + BANK + FACE) * 3 + 1];
      if (first >= toe || crest <= toe) continue;
      for (let k = 1; k < FACE; k++) {
        const v = base + BANK + k;
        const u = k / FACE;
        const lift = (toe - first + (crest - first) / (FACE - 1)) * (1 - u);
        pos[v * 3 + 1] += lift;
        uv[v * 2 + 1] -= lift / 12;
      }
    }
    const surface = { pos, color, sediment, uv, indices, offsets };
    const face = steps === 1 ? surface
      : carveGlacier(slices, side, surface, WIDTH, BANK, BANK + FACE, steps);
    const full = new THREE.BufferGeometry();
    full.setAttribute('position', new THREE.BufferAttribute(face.pos, 3));
    full.setIndex(Array.isArray(face.indices) ? face.indices : new THREE.BufferAttribute(face.indices, 1));
    full.computeVertexNormals();
    strips.push({ pos: face.pos, color: face.color, uv: face.uv, normal: full.attributes.normal.array });
    for (let i = 0; i < last; i += CHUNK_SLICES) {
      const end = Math.min(last, i + CHUNK_SLICES);
      const a = i * steps * WIDTH, b = (end * steps + 1) * WIDTH;
      const geo = ctx.trackGeo(new THREE.BufferGeometry());
      if (lunar) geo.setAttribute('lunar', new THREE.BufferAttribute(lunar.subarray(a * 3, b * 3), 3));
      geo.setAttribute('position', new THREE.BufferAttribute(face.pos.subarray(a * 3, b * 3), 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(full.attributes.normal.array.subarray(a * 3, b * 3), 3));
      geo.setAttribute('color', new THREE.BufferAttribute(face.color.subarray(a * 3, b * 3), 3));
      geo.setAttribute('sediment', new THREE.BufferAttribute(face.sediment.subarray(a * 3, b * 3), 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(face.uv.subarray(a * 2, b * 2), 2));
      const local = new Uint16Array(face.offsets[end] - face.offsets[i]);
      for (let k = 0; k < local.length; k++) local[k] = face.indices[face.offsets[i] + k] - a;
      geo.setIndex(new THREE.BufferAttribute(local, 1));
      const mesh = new THREE.Mesh(geo, bank);
      mesh.name = 'biome-cliff';
      mesh.userData = { side, startRow: i, steps, width: WIDTH, crest: BANK + FACE };
      mesh.receiveShadow = true;
      meshes.push(mesh);
    }
    full.dispose();
  }
  meshes.push(...arches.build(strips[0], strips[1], mat));
  // Chunk normals are subarrays of the full strips. Matching them here
  // also covers joins on a chunk boundary without position-based welding.
  const roadEdge = foot - bankCols;
  function joinShading(normals: Float32Array): void {
    for (const [j, strip] of strips.entries()) {
      for (let r = 0; r <= last; r++) {
        const src = (r * cols + mid + (j ? roadEdge : -roadEdge)) * 3;
        const dst = r * steps * WIDTH * 3;
        // Carry the road's filtered tint and lighting into the same bank
        // vertices, feathering the correction out before the cliff face.
        for (let k = BANK - 1; k > 0; k--) {
          const v = dst + k * 3;
          const weight = 1 - smooth01(k / BANK);
          for (let axis = 0; axis < 3; axis++) {
            const delta = rgb[src + axis] - strip.color[dst + axis];
            strip.color[v + axis] = Math.max(0, strip.color[v + axis] + delta * weight);
            strip.normal[v + axis] = lerp(strip.normal[v + axis], normals[src + axis], weight);
          }
          const length = Math.hypot(strip.normal[v], strip.normal[v+1], strip.normal[v+2]) || 1;
          for (let axis = 0; axis < 3; axis++) strip.normal[v + axis] /= length;
        }
        strip.color.set(rgb.subarray(src, src + 3), dst);
        strip.normal.set(normals.subarray(src, src + 3), dst);
        // Keep the subdivided snow apron on the same shading gradient as the road.
        for (let sub = 1; r > 0 && sub < steps; sub++) {
          const prev = dst - steps * WIDTH * 3;
          for (const attr of [strip.normal, strip.color]) {
            for (let c = 0; c < BANK * 3; c++) {
              attr[prev + sub * WIDTH * 3 + c] = lerp(attr[prev + c], attr[dst + c], sub / steps);
            }
          }
        }
      }
    }
  }
  return { foot: roadEdge, meshes, joinShading };
}
