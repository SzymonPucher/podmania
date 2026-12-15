/**
 * Spatial-grid constants and small math/noise helpers used across the track builders.
 */
export const CELL_SIZE = 8;
export const SLICE_CELL_SIZE = 48;
export const SLICE_GRID_PAD = 64;
export const OBSTACLE_CELL_SIZE = 16;
export const CHUNK_SLICES = 48;
export const MAX_CAVE_LIGHTS = 4;

export function packCellKey(cx: number, cz: number): number {
  return (cx + 32768) * 65536 + (cz + 32768);
}

export function hash2D(x: number, z: number): number {
  const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

export function valueNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  const a = hash2D(ix, iz);
  const b = hash2D(ix + 1, iz);
  const c = hash2D(ix, iz + 1);
  const d = hash2D(ix + 1, iz + 1);

  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm2D(x: number, z: number): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 3; i++) {
    sum += amp * (valueNoise2D(x * freq, z * freq) * 2 - 1);
    freq *= 2.07;
    amp *= 0.5;
  }
  return sum;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}


export function smooth01(t: number): number {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
}
