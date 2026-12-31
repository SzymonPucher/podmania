import * as THREE from 'three';
import type { MapBiome } from '../../types';
import type { TrackBuilder } from '../TrackBuilder';
import { hash2D, lerp, smooth01 } from './trackMath';

interface Geology {
  base: number;
  cap: number;
  seam: number;
  beds: number;
  relief: number;
  // Radius at successive heights of the skyline formations, from foot to crown.
  profile: [number, number][];
  sides: number;
  slenderness: number;
}

const geology: Record<MapBiome, Geology> = {
  desert: {
    base: 0x98482c, cap: 0xffcd86, seam: 0xf59652, beds: 5, relief: .2,
    profile: [[0, 1], [.28, .76], [.64, .69], [.71, .8], [.94, .72], [1, .53]],
    sides: 10, slenderness: 1.5,
  },
  volcanic: {
    base: 0x292639, cap: 0x80727a, seam: 0xff6122, beds: 2, relief: .32,
    profile: [[0, 1], [.9, .92], [1, .74]], sides: 6, slenderness: 4,
  },
  glacier: {
    base: 0x266098, cap: 0xf1ffff, seam: 0x77f6ff, beds: 3, relief: .32,
    profile: [[0, 1], [.56, .73], [.85, .42], [1, .08]], sides: 5, slenderness: 3,
  },
  desert_geode: {
    base: 0x763e44, cap: 0xffc694, seam: 0xe68aff, beds: 4, relief: .25,
    profile: [[0, .74], [.72, .82], [1, .01]], sides: 6, slenderness: 3.6,
  },
  badlands: {
    base: 0x66332d, cap: 0xe49859, seam: 0xffc97e, beds: 7, relief: .26,
    profile: [[0, 1], [.36, .51], [.78, .35], [.83, .67], [.97, .65], [1, .52]],
    sides: 8, slenderness: 2.5,
  },
  skyway: {
    base: 0x536889, cap: 0xfff5dc, seam: 0xffce70, beds: 3, relief: .18,
    profile: [[0, .03], [.55, .62], [.83, 1], [.96, .93], [1, .7]],
    sides: 7, slenderness: 1.7,
  },
  starlight: {
    base: 0x29244e, cap: 0x8977cc, seam: 0x64edff, beds: 2, relief: .24,
    profile: [[0, .04], [.4, .94], [.63, 1], [1, .12]], sides: 5, slenderness: 2,
  },
};

/** Reshape only the outside strips, before normals and ground triangles are built. */
export function sculptWalls(
  ctx: TrackBuilder, cols: number, xyz: Float32Array, rgb: Float32Array,
  uv: Float32Array, deckBlend: Float32Array,
): void {
  const style = geology[ctx.biome];
  const base = new THREE.Color(style.base);
  const cap = new THREE.Color(style.cap);
  const seam = new THREE.Color(style.seam);
  const color = new THREE.Color();
  const original = new THREE.Color();
  const middle = (cols - 1) / 2;
  // Leave the entire last road triangle intact, including its outboard vertex.
  const foot = Math.floor(middle * .55) + 1;
  const faceSteps = Math.min(7, middle - foot - 2);
  const rows = ctx.slices;
  for (let r = 0; r < rows.length; r++) {
    const s = rows[r];
    const weight = 1 - deckBlend[r];
    if (!weight) continue;
    // Wind-scoured streaks along the shoulders. Keep feature markings and overlays intact.
    if (s.feature === 'normal' || s.feature === 'finish_basin') {
      for (let c = 1 - foot; c < foot; c++) {
        const j = (r * cols + middle + c) * 3;
        const shoulder = smooth01(Math.abs(c) / foot);
        const drift = Math.sin(c * 1.7 + xyz[j] * .041 + xyz[j + 2] * .028);
        color.fromArray(rgb, j).lerp(base, shoulder * .28 * weight);
        color.multiplyScalar(1 + weight * (.055 * drift - .16 * shoulder ** 3));
        color.toArray(rgb, j);
      }
    }
    for (const side of [-1, 1]) {
      const start = r * cols + middle + side * foot;
      const x = xyz[start * 3], y = xyz[start * 3 + 1], z = xyz[start * 3 + 2];
      const wave = Math.sin(x * .042 + z * .063) + .5 * Math.cos(x * .16 - z * .09);
      const fluting = hash2D(Math.floor(x / 8), Math.floor(z / 8));
      const shape = ctx.biome === 'volcanic' ? 2 * fluting - 1 : wave;
      const height = s.wallHeight * (1 + style.relief * shape);
      let faceTop = y;
      for (let k = 1; k <= middle - foot; k++) {
        const v = start + side * k;
        const j = v * 3;
        const h = Math.min(1, k / faceSteps);
        const outer = (k - faceSteps) / (middle - foot - faceSteps);
        if (k <= faceSteps) {
          // The contact face runs straight up from the road edge. Fold the upper
          // layers back slightly, keeping the lip within a fraction of a metre.
          const setback = h * h * (.16 + .26 * fluting);
          xyz[j] = lerp(xyz[j], x + side * s.right.x * setback, weight);
          xyz[j + 2] = lerp(xyz[j + 2], z + side * s.right.z * setback, weight);
          xyz[j + 1] = lerp(xyz[j + 1], y + h * height, weight);
          faceTop = Math.max(faceTop, xyz[j + 1]);
        } else {
          // A broken terrace continues into the existing rim and underside.
          const slope = smooth01(outer);
          const shelf = y + height + 2 * Math.sin(outer * 10 + wave) * (1 - slope);
          xyz[j + 1] = lerp(xyz[j + 1], shelf, weight * (1 - slope));
        }
        const bed = Math.sin(h * style.beds * Math.PI + wave * .68);
        color.copy(base).lerp(cap, .08 + .78 * h * h);
        color.lerp(seam, Math.pow(Math.max(0, bed), 4) * .52);
        color.multiplyScalar((.83 + .19 * fluting) * (k === faceSteps ? 1.18 : 1));
        if (outer > 0) color.multiplyScalar(.88 + .15 * Math.cos(13 * outer));
        if (weight < 1) color.lerp(original.fromArray(rgb, j), 1 - weight);
        color.toArray(rgb, j);
        // Unwrap by height so that the ground texture also resolves on vertical faces.
        uv[v * 2] += side * weight * h * height / 16;
      }
      const top = side < 0 ? 'wallTopL' : 'wallTopR';
      s[top] = faceTop;
    }
  }
}

/** One instanced draw for clustered basalt columns, ice spires, hoodoos or floating islands. */
export function buildOutcrops(ctx: TrackBuilder): void {
  const style = geology[ctx.biome];
  const { profile, sides } = style;
  const rings = profile.map(([h, radius]) => new THREE.Vector2(radius, h));
  rings.unshift(new THREE.Vector2(0, 0));
  rings.push(new THREE.Vector2(0, 1));
  const geo = ctx.trackGeo(new THREE.LatheGeometry(rings, sides));
  const colors: number[] = [];
  const cap = new THREE.Color(ctx.biome === 'desert_geode' ? style.seam : style.cap);
  for (let i = 0; i < geo.attributes.position.count; i++) {
    const h = geo.attributes.position.getY(i);
    new THREE.Color(style.base).lerp(cap, h ** 2).toArray(colors, 3 * i);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const mat = ctx.trackMat(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true }));
  const floating = ctx.biome === 'skyway' || ctx.biome === 'starlight';
  const cluster = ctx.biome === 'volcanic' ? 9 : 4;
  const transforms: THREE.Matrix4[] = [];
  const obj = new THREE.Object3D();
  for (let i = 8; i < ctx.slices.length - 4; i += 17) {
    const s = ctx.slices[i];
    if (s.feature === 'cave') continue;
    const side = hash2D(i, 8) < .5 ? -1 : 1;
    const distance = s.canyonWidth / 2 + (floating ? 65 : 28) + hash2D(i, 9) * 20;
    for (let k = 0; k < cluster; k++) {
      const radius = (ctx.biome === 'volcanic' ? 5 : 12) * (.6 + hash2D(i, k + 21));
      const height = radius * style.slenderness * (.85 + .8 * hash2D(i, k + 43));
      const along = (k - cluster / 2) * (ctx.biome === 'volcanic' ? 7 : 12);
      const x = s.center.x + side * s.right.x * distance + along * s.tangent.x;
      const z = s.center.z + side * s.right.z * distance + along * s.tangent.z;
      // Protect the opposite side of a bend and the return leg of the circuit.
      const tilt = ctx.biome === 'desert_geode' ? (k - 1.5) * .18 : 0;
      const clearance = radius + height * Math.abs(Math.sin(tilt)) + 6;
      if (ctx.slices.some(row =>
        (x - row.center.x) ** 2 + (z - row.center.z) ** 2 < (row.canyonWidth / 2 + clearance) ** 2
      )) continue;
      const y = s.center.y + (floating ? hash2D(i, 7) * 52 - 18 : s.wallHeight * .42);
      obj.position.set(x, y, z);
      obj.rotation.set(0, hash2D(i, k) * Math.PI, tilt);
      obj.scale.set(radius, height, radius);
      obj.updateMatrix();
      transforms.push(obj.matrix.clone());
    }
  }
  const mesh = new THREE.InstancedMesh(geo, mat, transforms.length);
  transforms.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.name = 'biome-outcrops';
  ctx.group.add(mesh);
}
