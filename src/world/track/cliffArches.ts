import * as THREE from 'three';
import type { TrackBuilder } from '../TrackBuilder';
import { fbm2D, lerp, smooth01 } from './trackMath';

export interface CliffStrip {
  pos: Float32Array;
  color: Float32Array;
  uv: Float32Array;
  normal: THREE.TypedArray;
}

// Remove matching windows from the two cliff faces. The arch starts on the
// perimeter of each window, with the same position, normals, tint and UVs.
export function archLayout(ctx: TrackBuilder, width: number, crest: number) {
  const starts = new Set<number>();
  const low = crest - 15, high = crest - 2;
  const ring: number[] = [];
  for (let r = -1; r < 1; r++) ring.push(r * width + low);
  for (let c = low; c < high; c++) ring.push(width + c);
  for (let r = 1; r > -1; r--) ring.push(r * width + high);
  for (let c = high; c > low; c--) ring.push(-width + c);
  const influence = new Float32Array(ctx.slices.length);
  for (let i = 9; i < ctx.slices.length - 4; i += 9) {
    if (ctx.slices[i].feature !== 'rock_arch_sequence') continue;
    starts.add(i);
    for (let r = i - 4; r <= i + 4; r++) influence[r] = smooth01(1 - Math.abs(i - r) / 5);
  }
  return {
    influence,
    cut: (r: number, c: number) => c >= low && c < high && (starts.has(r) || starts.has(r + 1)),
    build(left: CliffStrip, right: CliffStrip, mat: THREE.Material) {
      return Array.from(starts, i => span(ctx, i, ring.map(j => i * width + j), left, right, mat));
    },
  };
}

function span(ctx: TrackBuilder, row: number, ring: number[], left: CliffStrip, right: CliffStrip,
              mat: THREE.Material): THREE.Mesh {
  const steps = 40, count = ring.length;
  const pos = new Float32Array((steps + 1) * count * 3);
  const rgb = new Float32Array(pos.length);
  const uv = new Float32Array((steps + 1) * count * 2);
  const indices: number[] = [];
  const s = ctx.slices[row];
  const sky = ctx.biome === 'skyway';
  const rise = sky ? 8 : 10 + 2 * Math.sin(row);
  const wraps = Math.round((left.uv[ring[0] * 2] - right.uv[ring[0] * 2]) + s.canyonWidth / 13);
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const arc = Math.sin(Math.PI * t);
    const across = lerp(t, smooth01(t), .55);
    for (let j = 0; j < count; j++) {
      const v = k * count + j;
      const a = ring[j];
      const angle = j * Math.PI * 2 / count;
      const n = fbm2D(t * 9 + row, Math.cos(angle) * 2 + Math.sin(angle));
      const ripple = sky ? .18 * Math.sin(16 * Math.PI * t) : .68 * n;
      const offset = arc * (ripple + .65 * Math.sin(t * 6 + row));
      for (let axis = 0; axis < 3; axis++) {
        const src = a * 3 + axis, dst = v * 3 + axis;
        pos[dst] = lerp(left.pos[src], right.pos[src], across);
        rgb[dst] = lerp(left.color[src], right.color[src], t) * (1 + arc * (.33 * n - .16));
      }
      pos[v * 3] += offset * s.tangent.x;
      pos[v * 3 + 1] += arc * (rise + ripple);
      pos[v * 3 + 2] += offset * s.tangent.z;
      uv[v * 2] = lerp(left.uv[a * 2], right.uv[a * 2] + wraps, t);
      uv[v * 2 + 1] = lerp(left.uv[a * 2 + 1], right.uv[a * 2 + 1], t) - arc * .5;
      if (k === steps) continue;
      const b = k * count + (j + 1) % count;
      indices.push(v, b, v + count, b, b + count, v + count);
    }
  }
  const geo = ctx.trackGeo(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  for (const [k, wall] of [[0, left], [steps, right]] as const) {
    for (let j = 0; j < count; j++) {
      const a = ring[j] * 3;
      geo.attributes.normal.setXYZ(k * count + j, wall.normal[a], wall.normal[a + 1], wall.normal[a + 2]);
    }
  }
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'cliff-arch';
  mesh.userData = { row, count, steps, ring };
  mesh.receiveShadow = true;
  return mesh;
}
