/**
 * Gameplay lane layouts shared by the terrain mesh, the surface textures, the pod physics and
 * the VFX: silt ribbon, thermal stream and ion conduit centrelines, the asymmetric fork divider
 * and the lunar crater field. Pure functions with no rendering dependencies.
 */

export const SILT_RIBBON_HALF_WIDTH = 4.8;
export const THERMAL_STREAM_HALF_WIDTH = 3.6;
export const ION_CONDUIT_HALF_WIDTH = 3.2;
export const ASYM_FORK_DIVIDER_X = -3.5;

export function getSiltRibbonCenter(distance: number, halfW: number): number {
  return Math.sin(distance * 0.045) * halfW * 0.42;
}

export function getThermalStreamCenter(distance: number, halfW: number): number {
  return Math.sin(distance * 0.022) * halfW * 0.45;
}

export function getIonConduitCenter(distance: number, halfW: number): number {
  return Math.sin(distance * 0.018) * halfW * 0.36;
}

// ---- Lunar Crater Ridges layout (shared by terrain mesh, physics & VFX) ----
const LUNAR_CRATER_ROW_M = 62;
const LUNAR_CRATER_MARGIN_M = 28;

function craterHash(a: number, b: number): number {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/**
 * Samples the shallow dust-filled impact craters and raised ejecta rims of `lunar_craters`.
 * Each row places 2 off-center craters with staggered lateral shifts so a firm slate ridge
 * always weaves between them.
 */
export function getLunarCraterSample(
  distance: number,
  lateral: number,
  halfW: number,
  spanStart: number,
  spanEnd: number
): { height: number; dustFactor: number; rimFactor: number } {
  let height = 0;
  let dustFactor = 0;
  let rimFactor = 0;
  const k0 = Math.round(distance / LUNAR_CRATER_ROW_M);
  for (let k = k0 - 1; k <= k0 + 1; k++) {
    const rowDist = k * LUNAR_CRATER_ROW_M;
    if (rowDist < spanStart + LUNAR_CRATER_MARGIN_M || rowDist > spanEnd - LUNAR_CRATER_MARGIN_M) {
      continue;
    }
    const radius = Math.min(halfW * 0.38, 10.5 + craterHash(k, 5) * 3.2);
    const spread = halfW * (0.48 + craterHash(k, 7) * 0.14);
    const shift = (craterHash(k, 9) - 0.5) * halfW * 0.34;
    const lats = [shift - spread, shift + spread];
    for (let h = 0; h < lats.length; h++) {
      const da = distance - rowDist - (h === 0 ? -7 : 7);
      const dl = lateral - lats[h];
      const r = Math.hypot(da, dl) / radius;
      if (r < 1) {
        const bowl = 1 - r * r;
        height -= 3.4 * bowl * bowl;
        const dT = Math.min(1, Math.max(0, 1 - r / 0.88));
        dustFactor = Math.max(dustFactor, dT * dT * (3 - 2 * dT));
      }
      const rim = Math.exp(-Math.pow(((r - 1) * radius) / 3.4, 2));
      height += rim * 1.45;
      rimFactor = Math.max(rimFactor, rim);
    }
  }
  return { height, dustFactor, rimFactor };
}
