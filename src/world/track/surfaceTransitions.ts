import type { SampledSlice } from './trackTypes';
import { lerp, smooth01 } from './trackMath';

/** Keep the collision triangles and feature tags exact. Only filter the two
 * shading attributes, along corresponding road columns across a boundary. */
export function blendRoadShading(
  slices: readonly SampledSlice[], loop: boolean, step: number, cols: number, edge: number,
  colors: Float32Array, normals: Float32Array,
): void {
  const count = slices.length - (loop ? 1 : 0);
  const mid = (cols - 1) / 2;
  const radius = Math.max(2, Math.ceil(22 / step));
  const index = (i: number) => loop ? ((i % count) + count) % count : Math.min(count - 1, Math.max(0, i));
  const influence = new Float32Array(count);
  for (let i = loop ? 0 : 1; i < count; i++) {
    const prev = slices[index(i - 1)], next = slices[i];
    if ((prev.variant ?? prev.feature) === (next.variant ?? next.feature)) continue;
    for (let k = -radius; k < radius; k++) {
      const row = index(i + k);
      const strength = 1 - smooth01((Math.abs(k + .5) - 1.5) / (radius - 1.5));
      influence[row] = Math.max(influence[row], strength);
    }
  }

  // Read unfiltered neighbours throughout, including across chunk boundaries.
  // A wider kernel for pigment than for lighting keeps the ramp profiles legible.
  const source = colors.slice(), lighting = normals.slice();
  for (let r = 0; r < count; r++) {
    if (!influence[r]) continue;
    for (let c = mid - edge; c <= mid + edge; c++) {
      let red = 0, green = 0, blue = 0, sum = 0;
      let nx = 0, ny = 0, nz = 0;
      for (let k = -radius; k <= radius; k++) {
        const j = (index(r + k) * cols + c) * 3;
        const w = 1 - smooth01(Math.abs(k) / (radius + 1));
        sum += w;
        red += source[j] * w;
        green += source[j + 1] * w;
        blue += source[j + 2] * w;
        const light = Math.max(0, 1 - Math.abs(k) / 4);
        nx += lighting[j] * light;
        ny += lighting[j + 1] * light;
        nz += lighting[j + 2] * light;
      }
      const j = (r * cols + c) * 3;
      const t = influence[r];
      colors[j] = lerp(source[j], red / sum, t);
      colors[j + 1] = lerp(source[j + 1], green / sum, t);
      colors[j + 2] = lerp(source[j + 2], blue / sum, t);
      const length = Math.hypot(nx, ny, nz) || 1;
      nx = lerp(lighting[j], nx / length, t);
      ny = lerp(lighting[j + 1], ny / length, t);
      nz = lerp(lighting[j + 2], nz / length, t);
      const scale = 1 / (Math.hypot(nx, ny, nz) || 1);
      normals[j] = nx * scale;
      normals[j + 1] = ny * scale;
      normals[j + 2] = nz * scale;
    }
  }
  if (loop) {
    for (const attr of [colors, normals]) {
      attr.copyWithin(count * cols * 3, 0, cols * 3);
    }
  }
}

/** Fade the painted effect within the active region, never beyond its limits. */
export function surfaceFade(row: number, rows: number, step: number): number {
  const distance = Math.min(row, rows - 1 - row) * step;
  return smooth01(distance / Math.min(24, Math.max(step, (rows - 1) * step * .5)));
}
