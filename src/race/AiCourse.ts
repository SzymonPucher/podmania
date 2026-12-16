import type { ForkRouteHint } from '../types';
import type { TrackBuilder } from '../world/TrackBuilder';
import { AiRoute, LINE_STANDARD, type AiLineProfile } from './AiRoute';

/** A split-route fork as the AI sees it: the branch route and where it leaves / rejoins the main loop. */
export interface AiFork {
  readonly index: number;
  readonly id: string;
  readonly branch: AiRoute;
  /** Main-route slice indices where the branch splits off and merges back. */
  readonly fromIdx: number;
  readonly toIdx: number;
  /** Main-route distance covered between the split and the merge (m). */
  readonly mainLength: number;
  readonly mainFavors: ForkRouteHint;
  readonly branchFavors: ForkRouteHint;
}

/** Route choice per fork: 0 undecided, 1 main, 2 branch. */
export const FORK_UNDECIDED = 0;
export const FORK_MAIN = 1;
export const FORK_BRANCH = 2;

/** Where a pod is on the course. `route` is -1 on the main loop, otherwise a fork index. */
export interface CourseNav {
  route: number;
  idx: number;
  /** Main-loop-equivalent distance driven since the start line (m, unwrapped across laps). */
  progress: number;
  /** Route choice per fork (see FORK_*). */
  plan: Uint8Array;
}

export function createNav(forkCount: number): CourseNav {
  return { route: -1, idx: 0, progress: 0, plan: new Uint8Array(forkCount) };
}

/** A point on a racing line some distance ahead of a pod. */
export interface LinePoint {
  route: AiRoute;
  idx: number;
  x: number;
  z: number;
  /** Slice right vector, for lateral shifts. */
  rx: number;
  rz: number;
  offset: number;
  speed: number;
  /** Line heading (pod yaw convention). */
  heading: number;
}

/**
 * The whole course for AI drivers: the main loop and every fork branch, analysed once per race.
 * It walks racing lines across fork splits / merges and keeps progress comparable between routes.
 */
export class AiCourse {
  public readonly main: AiRoute;
  public readonly forks: AiFork[] = [];

  constructor(public readonly track: TrackBuilder) {
    this.main = new AiRoute(track, track);
    const main = this.main;
    const std = main.lines[LINE_STANDARD];
    for (let b = 0; b < track.branches.length; b++) {
      const br = track.branches[b];
      const s0 = br.slices[0];
      const s1 = br.slices[br.slices.length - 1];
      const fromIdx = main.nearestIndexFull(s0.center.x, s0.center.y, s0.center.z);
      const toIdx = main.nearestIndexFull(s1.center.x, s1.center.y, s1.center.z);
      // Only the merge is pinned to the main line: the branch's own line starts on its side of
      // the split, so pods heading into it cross over before the divider instead of into it.
      const branch = new AiRoute(br, track, {
        endX: std.lx[toIdx],
        endZ: std.lz[toIdx],
      });
      let mainLength = main.dist[toIdx] - main.dist[fromIdx];
      if (mainLength < 0) mainLength += main.totalLength;
      const def = br.forkDef;
      this.forks.push({
        index: b,
        id: def?.id ?? `fork_${b}`,
        branch,
        fromIdx,
        toIdx,
        mainLength: Math.max(1, mainLength),
        mainFavors: def?.mainFavors ?? 'safe',
        branchFavors: def?.branchFavors ?? 'risky',
      });
    }
  }

  public get lapLength(): number {
    return this.main.totalLength;
  }

  public routeOf(nav: CourseNav): AiRoute {
    return nav.route < 0 ? this.main : this.forks[nav.route].branch;
  }

  /** Main-loop distance (m, wrapped) of a pod, mapping branch positions onto the main loop. */
  public mainDistance(nav: CourseNav): number {
    if (nav.route < 0) return this.main.dist[nav.idx];
    const f = this.forks[nav.route];
    const frac = f.branch.dist[nav.idx] / Math.max(1, f.branch.totalLength);
    return (this.main.dist[f.fromIdx] + frac * f.mainLength) % this.main.totalLength;
  }

  /** Main-loop metres from main slice `fromIdx` forward to `toIdx` (0..L). */
  private forwardDist(fromIdx: number, toIdx: number): number {
    let d = this.main.dist[toIdx] - this.main.dist[fromIdx];
    if (d < 0) d += this.main.totalLength;
    return d;
  }

  /** Main-loop metres from a pod on the main loop forward to fork `fi`'s split. */
  public forkDistance(nav: CourseNav, fi: number): number {
    return this.forwardDist(nav.idx, this.forks[fi].fromIdx);
  }

  /**
   * Fork the pod reaches next on the main loop within `within` metres, or -1. Returns the
   * distance to the split in `outDist[0]`.
   */
  public nextFork(nav: CourseNav, within: number, outDist?: number[]): number {
    if (nav.route >= 0 || this.forks.length === 0) return -1;
    let best = -1;
    let bestD = within;
    for (const f of this.forks) {
      const d = this.forwardDist(nav.idx, f.fromIdx);
      if (d <= bestD) {
        bestD = d;
        best = f.index;
      }
    }
    if (outDist) outDist[0] = bestD;
    return best;
  }

  /**
   * Point on the racing line `ahead` metres along the pod's planned route (crossing into a
   * chosen branch or back onto the main loop as needed).
   */
  public lineAhead(nav: CourseNav, ahead: number, profile: AiLineProfile, out: LinePoint): LinePoint {
    let r: AiRoute;
    let d: number;
    if (nav.route < 0) {
      r = this.main;
      d = this.main.dist[nav.idx] + ahead;
      // A planned branch split within reach: continue the walk on the branch.
      let taken = -1;
      let splitAt = Infinity;
      for (const f of this.forks) {
        if (nav.plan[f.index] !== FORK_BRANCH) continue;
        const toSplit = this.forwardDist(nav.idx, f.fromIdx);
        if (toSplit <= ahead && toSplit < splitAt) {
          splitAt = toSplit;
          taken = f.index;
        }
      }
      if (taken >= 0) {
        const f = this.forks[taken];
        r = f.branch;
        d = ahead - splitAt;
        if (d > r.totalLength) {
          d = this.main.dist[f.toIdx] + (d - r.totalLength);
          r = this.main;
        }
      }
    } else {
      const f = this.forks[nav.route];
      r = f.branch;
      d = r.dist[nav.idx] + ahead;
      if (d > r.totalLength) {
        d = this.main.dist[f.toIdx] + (d - r.totalLength);
        r = this.main;
      }
    }
    const idx = r.indexAtDistance(d);
    const line = r.lines[profile];
    out.route = r;
    out.idx = idx;
    out.x = line.lx[idx];
    out.z = line.lz[idx];
    out.rx = r.rx[idx];
    out.rz = r.rz[idx];
    out.offset = line.offset[idx];
    out.speed = line.targetSpeed[idx];
    out.heading = line.heading[idx];
    return out;
  }

  /**
   * Updates where a pod is (route, slice, progress) from its world position. Handles fork
   * splits (the pod may take either route, whatever its plan) and merges.
   */
  public locate(nav: CourseNav, x: number, y: number, z: number): void {
    const main = this.main;
    if (nav.route < 0) {
      const ni = main.nearestIndex(x, y, z, nav.idx);
      nav.progress += main.deltaDistance(nav.idx, ni);
      nav.idx = ni;
      // Entered a branch?
      for (const f of this.forks) {
        const intoFork = this.forwardDist(f.fromIdx, ni);
        if (intoFork > f.mainLength + 20 && intoFork < main.totalLength - 30) continue;
        const b = f.branch;
        const bi = b.nearestIndexFull(x, y, z);
        const rB = this.corridorRatio(b, bi, x, z);
        const rM = this.corridorRatio(main, ni, x, z);
        // A pod that planned the branch commits as soon as it is past the split and inside the
        // branch; anyone else only once it is clearly more inside the branch than the main route.
        const planned =
          nav.plan[f.index] === FORK_BRANCH && (intoFork < 90 || intoFork > main.totalLength - 4);
        const entered = planned ? rB < 1.0 : rB < 1.0 && rB < rM - 0.15;
        if (entered && bi < b.count - 4) {
          // Progress continues at the branch's equivalent of the main distance driven into the fork.
          const frac = b.dist[bi] / Math.max(1, b.totalLength);
          const mainInto = intoFork > main.totalLength * 0.5 ? intoFork - main.totalLength : intoFork;
          nav.progress += frac * f.mainLength - mainInto;
          nav.route = f.index;
          nav.idx = bi;
          nav.plan[f.index] = FORK_BRANCH;
          return;
        }
      }
      return;
    }
    const f = this.forks[nav.route];
    const b = f.branch;
    const bi = b.nearestIndex(x, y, z, nav.idx);
    const scale = f.mainLength / Math.max(1, b.totalLength);
    const nearEnd = bi >= b.count - 3;
    let backOnMain = nearEnd;
    let mi = -1;
    if (!backOnMain) {
      // Pushed back onto the main route (only where the floors still overlap)?
      mi = main.nearestIndex(x, y, z, f.fromIdx);
      const rB = this.corridorRatio(b, bi, x, z);
      const rM = this.corridorRatio(main, mi, x, z);
      if (rM < 1.0 && rM < rB - 0.3) backOnMain = true;
    }
    if (backOnMain) {
      if (mi < 0) mi = main.nearestIndex(x, y, z, f.toIdx);
      const startDist = main.dist[f.fromIdx];
      const mainInto = (main.dist[mi] - startDist + main.totalLength) % main.totalLength;
      const branchInto = b.dist[nav.idx] * scale;
      nav.progress += mainInto - branchInto;
      nav.route = -1;
      nav.idx = mi;
      return;
    }
    nav.progress += (b.dist[bi] - b.dist[nav.idx]) * scale;
    nav.idx = bi;
  }

  /** |lateral| / half width of a position relative to a route slice (inf when far along it). */
  private corridorRatio(r: AiRoute, i: number, x: number, z: number): number {
    const dx = x - r.cx[i];
    const dz = z - r.cz[i];
    const along = Math.abs(dx * r.rz[i] - dz * r.rx[i]);
    if (along > 12) return Infinity;
    return Math.abs(dx * r.rx[i] + dz * r.rz[i]) / Math.max(1, r.halfWidth[i]);
  }

  /** Places a nav at a main-loop slice with the given unwrapped progress. */
  public resetNav(nav: CourseNav, idx: number, progress: number): void {
    nav.route = -1;
    nav.idx = idx;
    nav.progress = progress;
    nav.plan.fill(FORK_UNDECIDED);
  }
}
