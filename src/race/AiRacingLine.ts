import type { TrackBuilder } from '../world/TrackBuilder';
import type { SampledSlice } from '../world/track/trackTypes';

/** Lateral grip the speed profile assumes for corners (m/s^2). */
const AI_LATERAL_ACCEL = 30;
/** Deceleration the speed profile assumes when lifting / braking before a corner (m/s^2). */
const AI_BRAKE_ACCEL = 20;
const AI_MIN_SPEED = 24;
const AI_MAX_SPEED = 106;
/** Distance kept from the canyon edge by the smoothed racing line (m). */
const LINE_EDGE_MARGIN = 6;

/**
 * Racing line for AI opponents, derived once from the track's sampled slices.
 *
 * The line starts on the slice centres and is relaxed (multi-scale smoothing, clamped
 * inside the canyon width) toward a low-curvature path, which naturally cuts apexes.
 * A target-speed profile is then computed from the line's curvature with a backward
 * braking pass. All data lives in flat typed arrays indexed by slice.
 */
export class AiRacingLine {
  public readonly count: number;
  public readonly totalLength: number;
  public readonly isLoop: boolean;

  /** Slice centre, right vector, half width and distance along the track. */
  public readonly cx: Float32Array;
  public readonly cy: Float32Array;
  public readonly cz: Float32Array;
  public readonly rx: Float32Array;
  public readonly rz: Float32Array;
  public readonly halfWidth: Float32Array;
  public readonly dist: Float32Array;

  /** Lateral offset of the racing line from the slice centre (m, + = right). */
  public readonly offset: Float32Array;
  /** Target speed on the racing line (m/s). */
  public readonly targetSpeed: Float32Array;

  private readonly sliceIndex = new Map<SampledSlice, number>();

  constructor(track: TrackBuilder) {
    const slices = track.slices;
    this.isLoop = track.isLoop;
    const n = this.isLoop ? slices.length - 1 : slices.length;
    this.count = n;
    this.totalLength = track.totalLength;

    this.cx = new Float32Array(n);
    this.cy = new Float32Array(n);
    this.cz = new Float32Array(n);
    this.rx = new Float32Array(n);
    this.rz = new Float32Array(n);
    this.halfWidth = new Float32Array(n);
    this.dist = new Float32Array(n);
    this.offset = new Float32Array(n);
    this.targetSpeed = new Float32Array(n);

    for (let i = 0; i < n; i++) {
      const s = slices[i];
      this.sliceIndex.set(s, i);
      this.cx[i] = s.center.x;
      this.cy[i] = s.center.y;
      this.cz[i] = s.center.z;
      const rl = Math.hypot(s.right.x, s.right.z) || 1;
      this.rx[i] = s.right.x / rl;
      this.rz[i] = s.right.z / rl;
      this.halfWidth[i] = Math.max(2, s.canyonWidth * 0.5);
      this.dist[i] = s.distance;
    }
    if (this.isLoop) {
      // The closing slice duplicates slice 0; map it to the same index.
      this.sliceIndex.set(slices[slices.length - 1], 0);
    }

    this.relaxLine();
    this.buildSpeedProfile();
  }

  public wrap(i: number): number {
    const n = this.count;
    if (this.isLoop) return ((i % n) + n) % n;
    return Math.min(n - 1, Math.max(0, i));
  }

  /** Index of a slice returned by `TrackBuilder.findNearestSlice`, or -1 for branch slices. */
  public indexOfSlice(slice: SampledSlice): number {
    return this.sliceIndex.get(slice) ?? -1;
  }

  /** Index whose distance along the track is closest to `d` (m). */
  public indexAtDistance(d: number): number {
    const L = this.totalLength;
    const dd = this.isLoop ? ((d % L) + L) % L : d;
    let lo = 0;
    let hi = this.count - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.dist[mid] < dd) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }

  /** Nearest slice index searched in a window around `hint` (cheap per-step tracking). */
  public nearestIndex(x: number, z: number, hint: number): number {
    let best = hint;
    let bestD2 = Infinity;
    for (let k = -12; k <= 40; k++) {
      const i = this.wrap(hint + k);
      const dx = x - this.cx[i];
      const dz = z - this.cz[i];
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = i;
      }
    }
    const hw = this.halfWidth[best] + 12;
    if (bestD2 <= hw * hw) return best;
    // Lost (respawn, big shortcut): fall back to a full scan.
    for (let i = 0; i < this.count; i++) {
      const dx = x - this.cx[i];
      const dz = z - this.cz[i];
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = i;
      }
    }
    return best;
  }

  /** Signed lateral offset of a world position from the slice centre (m, + = right). */
  public lateralOf(i: number, x: number, z: number): number {
    return (x - this.cx[i]) * this.rx[i] + (z - this.cz[i]) * this.rz[i];
  }

  /** Signed distance between two slice distances along the track, wrapped for loops. */
  public deltaDistance(fromIdx: number, toIdx: number): number {
    let d = this.dist[toIdx] - this.dist[fromIdx];
    if (this.isLoop) {
      const L = this.totalLength;
      if (d > L * 0.5) d -= L;
      else if (d < -L * 0.5) d += L;
    }
    return d;
  }

  private relaxLine(): void {
    const n = this.count;
    const px = new Float32Array(n);
    const pz = new Float32Array(n);
    const lim = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      px[i] = this.cx[i];
      pz[i] = this.cz[i];
      lim[i] = Math.max(0, Math.min(this.halfWidth[i] - LINE_EDGE_MARGIN, this.halfWidth[i] * 0.45));
    }
    const off = this.offset;
    const strides = [24, 12, 6, 3, 1];
    for (const stride of strides) {
      if (stride * 2 >= n) continue;
      for (let iter = 0; iter < 120; iter++) {
        for (let i = 0; i < n; i++) {
          if (!this.isLoop && (i < stride || i >= n - stride)) continue;
          const a = this.wrap(i - stride);
          const b = this.wrap(i + stride);
          const mx = (px[a] + px[b]) * 0.5;
          const mz = (pz[a] + pz[b]) * 0.5;
          const d = (mx - px[i]) * this.rx[i] + (mz - pz[i]) * this.rz[i];
          const o = Math.max(-lim[i], Math.min(lim[i], off[i] + d * 0.5));
          off[i] = o;
          px[i] = this.cx[i] + this.rx[i] * o;
          pz[i] = this.cz[i] + this.rz[i] * o;
        }
      }
    }
  }

  private buildSpeedProfile(): void {
    const n = this.count;
    const v = this.targetSpeed;
    const span = 5;
    for (let i = 0; i < n; i++) {
      const a = this.wrap(i - span);
      const b = this.wrap(i + span);
      const ax = this.cx[a] + this.rx[a] * this.offset[a];
      const az = this.cz[a] + this.rz[a] * this.offset[a];
      const ix = this.cx[i] + this.rx[i] * this.offset[i];
      const iz = this.cz[i] + this.rz[i] * this.offset[i];
      const bx = this.cx[b] + this.rx[b] * this.offset[b];
      const bz = this.cz[b] + this.rz[b] * this.offset[b];
      const h1 = Math.atan2(ix - ax, iz - az);
      const h2 = Math.atan2(bx - ix, bz - iz);
      let dh = h2 - h1;
      while (dh > Math.PI) dh -= Math.PI * 2;
      while (dh < -Math.PI) dh += Math.PI * 2;
      const len = Math.hypot(ix - ax, iz - az) + Math.hypot(bx - ix, bz - iz);
      const kappa = Math.abs(dh) / Math.max(1, len);
      const vMax = kappa > 1e-5 ? Math.sqrt(AI_LATERAL_ACCEL / kappa) : AI_MAX_SPEED;
      v[i] = Math.max(AI_MIN_SPEED, Math.min(AI_MAX_SPEED, vMax));
    }
    // Backward braking pass (twice around for loops so the wrap-around is consistent).
    const passes = this.isLoop ? 2 : 1;
    for (let p = 0; p < passes; p++) {
      for (let k = n - 2; k >= -1; k--) {
        const i = this.wrap(k);
        const next = this.wrap(k + 1);
        if (!this.isLoop && k < 0) break;
        const ds = Math.max(0.1, Math.abs(this.deltaDistance(i, next)));
        const reachable = Math.sqrt(v[next] * v[next] + 2 * AI_BRAKE_ACCEL * ds);
        if (reachable < v[i]) v[i] = reachable;
      }
    }
  }
}
