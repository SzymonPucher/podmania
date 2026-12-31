import * as THREE from 'three';
import type { SampledSlice } from './trackTypes';
import { fbm2D, lerp, smooth01, valueNoise2D } from './trackMath';

interface Surface {
  pos: Float32Array;
  color: Float32Array;
  sediment: Float32Array;
  uv: Float32Array;
}

// Extra samples run along the face only after the ground grid has been built.
// The base and the top follow the course, including banked turns and jumps.
export function carveGlacier(slices: SampledSlice[], side: number, src: Surface,
                             width: number, bank: number, crest: number, steps: number) {
  const last = (slices.length - 1) * steps;
  const count = (last + 1) * width;
  const pos = new Float32Array(count * 3);
  const color = new Float32Array(count * 3);
  const sediment = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  const indices = new Uint32Array(last * (width - 1) * 6);
  const offsets: number[] = [];
  const snow = new THREE.Color(0xe4f2fa);
  const ice = new THREE.Color(0xb1ccdc);
  const blue = new THREE.Color(0x315e80);
  const tint = new THREE.Color();
  let cursor = 0;
  for (let r = 0; r <= last; r++) {
    const row = Math.min(Math.floor(r / steps), slices.length - 2);
    const f = r / steps - row;
    const a = slices[row], b = slices[row + 1];
    const t = lerp(a.distance, b.distance, f) + side * 501;
    const dx = side * lerp(a.right.x, b.right.x, f);
    const dz = side * lerp(a.right.z, b.right.z, f);
    const base = r * width;
    if (r % steps === 0) offsets.push(cursor);
    const copy = (from: Float32Array, to: Float32Array, size: number) => {
      const start = row * width * size;
      for (let j = 0; j < width * size; j++) {
        to[base * size + j] = lerp(from[start + j], from[start + width * size + j], f);
      }
    };
    copy(src.pos, pos, 3);
    copy(src.color, color, 3);
    copy(src.sediment, sediment, 3);
    copy(src.uv, uv, 2);
    const foot = (base + bank) * 3;
    const y = pos[foot + 1];
    const height = pos[(base + crest) * 3 + 1] - y;
    const drift = fbm2D(t / 19, side * 7);
    const lean = fbm2D(t / 11, side * 13);
    // Wrap one texture across the curved snow apron and the vertical ice.
    for (let k = 0; k <= bank; k++) {
      const v = base + k;
      const inset = Math.hypot(pos[v*3] - pos[foot], pos[v*3+2] - pos[foot+2]);
      uv[v*2] = t / 9;
      uv[v*2+1] = (inset + y - pos[v*3+1] - drift * 1.2) / 14;
      tint.fromArray(color, v * 3).lerp(snow, .84 * smooth01(k / bank));
      tint.toArray(color, v * 3);
    }
    for (let k = bank + 1; k < width; k++) {
      const v = base + k;
      const u = Math.min(1, (k - bank) / (crest - bank));
      const h = height * u;
      // Fractures follow the flow of the ice. Snow buries them at the foot.
      const grit = valueNoise2D(t * 1.77, h * 1.25) - .5;
      const flow = t + lean * u * 2 + .76 * fbm2D(t * .22, h * .14) + .17 * grit;
      const fault = Math.abs(fbm2D(flow / 4.3, side * 23));
      const crack = (1 - smooth01(fault * 5)) ** 2;
      const flute = 1 - Math.abs(2 * valueNoise2D(flow * .64, h * .057) - 1);
      const exposed = smooth01((u - .17 + .32 * drift + .1 * grit) / .42);
      const frost = smooth01((u - .87 + .09 * grit) * 8);
      const shoulder = 1 - (1 - smooth01(u * 4)) ** 2;
      const depth = (.62 + .64 * drift + .42 * u + .13 * grit
        + exposed * (3.25 * crack + 1.13 * flute + .31 * grit) + 1.25 * frost) * shoulder;
      const rim = Math.max(0, k - crest);
      const run = depth + 53 * (rim / (width - 1 - crest)) ** 1.6;
      pos[v*3] = pos[foot] + dx * run;
      pos[v*3+2] = pos[foot+2] + dz * run;
      // Break up the silhouette between authored crest samples.
      const notch = 4 * f * (1 - f) * (grit * .66 - 1.65 * crack - .45 * flute);
      if (rim > 0) pos[v*3+1] = y + height - Math.min(4, rim) * 1.2;
      pos[v*3+1] += notch * smooth01((u - .73) * 3.7);
      uv[v*2] = t / 9;
      uv[v*2+1] = -(h + run * .5 + drift * 1.2) / 14;
      tint.copy(snow).lerp(ice, exposed).lerp(blue, exposed * (.77 * crack + .25 * flute))
        .lerp(snow, frost * (1 - .65 * crack))
        .multiplyScalar(1.02 + .27 * grit + .18 * drift);
      tint.toArray(color, v * 3);
    }
    if (r === last) continue;
    for (let k = 0; k < width - 1; k++) {
      const v = base + k;
      const next = v + width;
      indices[cursor++] = v;
      indices[cursor++] = side > 0 ? v + 1 : next;
      indices[cursor++] = side > 0 ? next : v + 1;
      indices[cursor++] = v + 1;
      indices[cursor++] = side > 0 ? next + 1 : next;
      indices[cursor++] = side > 0 ? next : next + 1;
    }
  }
  return { pos, color, sediment, uv, indices, offsets };
}
