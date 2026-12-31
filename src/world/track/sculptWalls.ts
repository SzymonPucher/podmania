import * as THREE from 'three';
import type { TrackBuilder } from '../TrackBuilder';
import { CHUNK_SLICES, fbm2D, lerp, smooth01 } from './trackMath';
import { SUN } from './dustveil/terrain';

// Shadow, exposed stone, mineral inclusions and dry road. All shades are
// modulated by relief, sky visibility and the baked sediment maps.
export const strata = {
  desert: [0x86413e, 0xffae72, 0xffdb94, 0xf6bf81],
  volcanic: [0x342b42, 0x918899, 0xff5223, 0x776979],
  glacier: [0x145383, 0xd4faff, 0x66ecff, 0xb5e0fc],
  desert_geode: [0x73384f, 0xfda867, 0xd396ff, 0xffba86],
  badlands: [0x672e30, 0xef8951, 0xffcb89, 0xd5905f],
  skyway: [0x525583, 0xffedd4, 0xffc478, 0xadc2db],
  starlight: [0x28204b, 0x9184ce, 0x5cedff, 0x9387bd],
};

const FACE = 36;
const BANK = 4;
const WIDTH = BANK + FACE + 9;

/** The road retains its original tessellation. Each side has its own dense,
 * continuous cross section from the first outboard vertex to the underside. */
export function sculptWalls(ctx: TrackBuilder, cols: number, xyz: Float32Array,
                            rgb: Float32Array, deck: Float32Array) {
  const { slices, biome, rockKit } = ctx;
  const [shadow, rock, mineral, dust] = strata[biome].map(c => new THREE.Color(c));
  const mid = (cols - 1) / 2;
  const foot = Math.floor(mid * .55) + 1;
  const meshes: THREE.Mesh[] = [];
  const mat = ctx.trackMat(rockKit?.stone.clone() ?? new THREE.MeshStandardMaterial());
  mat.side = THREE.DoubleSide;
  mat.vertexColors = true;
  mat.normalScale.setScalar(.8);
  mat.roughness = biome === 'glacier' ? .38 : .92;
  const tint = new THREE.Color();
  const last = slices.length - 1;
  for (const side of [-1, 1]) {
    const pos = new Float32Array(slices.length * WIDTH * 3);
    const color = new Float32Array(pos.length);
    const uv = new Float32Array(slices.length * WIDTH * 2);
    const indices: number[] = [];
    for (let i = 0; i <= last; i++) {
      const row = slices[i];
      const start = i * cols + mid + side * foot;
      const x = xyz[start * 3], z = xyz[start * 3 + 2];
      const y = row.center.y + side * row.canyonWidth * .5 * Math.tan(row.bankingRad) + 1.4;
      const t = ctx.isLoop && i === last ? 0 : row.distance;
      const seed = side * 331;
      const mass = fbm2D(t / 49, seed);
      const fracture = fbm2D(t / 13, seed + 9);
      const facing = smooth01(.48 - .65 * side * SUN.dot(row.right) / SUN.y);
      const height = row.wallHeight * Math.max(.31, .62 + .5 * mass + .27 * fracture);
      const bankCols = Math.min(4, Math.floor(foot * .22));
      const weight = 1 - deck[i];
      const top = side < 0 ? 'wallTopL' : 'wallTopR';

      // Bake contact shade and the leeward shadow of the rim into the road.
      for (let c = side < 0 ? 0 : 1; c <= foot; c++) {
        const j = (start - side * (foot - c)) * 3;
        const inset = (1 - c / foot) * row.canyonWidth * .5;
        const drift = fbm2D(t / 27, inset * .7 + seed);
        const edge = smooth01(1 - inset / (5 + 2 * mass));
        const shade = smooth01((height * .63 * (1 - facing) - inset + drift + 2) / 5);
        tint.fromArray(rgb, j);
        if (biome === 'badlands' || !['water_ford', 'thermal_stream', 'ion_conduit', 'bridge_deck'].includes(row.feature)) {
          tint.lerp(dust, biome === 'badlands' ? .9 : .73);
        }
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
            vein = Math.max(0, 1 - Math.abs(crack + .13 * beds) * 4);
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
            vein = smooth01((.31 - Math.abs(crack + .21 * beds % 1)) * 4);
            break;
          case 'starlight':
            cut = 2 + 2.8 * Math.sin(t * .21 - h * .25) + crack + 2 * u;
            vein = .76 * Math.max(0, 1 - Math.abs(Math.sin(.41 * beds + .053 * t)) * 5);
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
        if (biome === 'glacier') tint.lerp(rock, smooth01((u - .78) * 6));
        if (k <= BANK) {
          // Follow the underlying road along a narrow talus apron. Its outer
          // edge rises into the cliff and its inner edge dies into the floor.
          const f = k / BANK;
          const inner = start - side * bankCols;
          const rise = f * f * (.65 + mass * .54 + y - xyz[start * 3 + 1]);
          for (let axis = 0; axis < 3; axis++) {
            const anchor = xyz[start * 3 + axis];
            pos[v * 3 + axis] = lerp(anchor, xyz[inner * 3 + axis], (1 - f) * weight);
          }
          pos[v * 3 + 1] += weight * (rise - .05);
          tint.fromArray(rgb, inner * 3).lerp(shadow, .65 * f);
        }
        if (!weight) tint.fromArray(rgb, old * 3);
        tint.toArray(color, v * 3);
        uv[v * 2] = side * row.distance / 14;
        const apron = Math.max(0, 1 - k / BANK) * bankCols * row.canyonWidth / (2 * foot);
        uv[v * 2 + 1] = -(y + .7 * h + .3 * beds + run * .48 - apron) / 12;
        if (i < last && k < WIDTH - 1) {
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
    const full = new THREE.BufferGeometry();
    full.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    full.setIndex(indices);
    full.computeVertexNormals();
    const stride = (WIDTH - 1) * 6;
    for (let i = 0; i < last; i += CHUNK_SLICES) {
      const end = Math.min(last, i + CHUNK_SLICES);
      const a = i * WIDTH, b = (end + 1) * WIDTH;
      const geo = ctx.trackGeo(new THREE.BufferGeometry());
      geo.setAttribute('position', new THREE.BufferAttribute(pos.subarray(a * 3, b * 3), 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(full.attributes.normal.array.subarray(a * 3, b * 3), 3));
      geo.setAttribute('color', new THREE.BufferAttribute(color.subarray(a * 3, b * 3), 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uv.subarray(a * 2, b * 2), 2));
      geo.setIndex(indices.slice(i * stride, end * stride).map(j => j - a));
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = 'biome-cliff';
      mesh.userData = { side, startRow: i, width: WIDTH, crest: BANK + FACE };
      mesh.receiveShadow = true;
      meshes.push(mesh);
    }
    full.dispose();
  }
  return { foot, meshes };
}
