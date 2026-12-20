import type { ForkRouteHint } from '../types';
import type { TrackBuilder } from '../world/TrackBuilder';
import { AiRoute, cornerSpeed, LINE_HEATPROOF, LINE_STANDARD, type AiLineProfile } from './AiRoute';

/** Junction turns: pods swing from one line's heading to the other's over about this far (m). */
const JUNCTION_ARC_M = 68;
/** Where the headings either side of a junction are read (m from it). */
const JUNCTION_SAMPLE_M = 34;
const JUNCTION_MIN_SPEED = 58;
/** Pods bound for a branch drift over to its line across the last metres before the split... */
const SPLIT_LANE_M = 150;
/** ...and pods coming off one take this long to ease onto the main line after the merge. */
const MERGE_LANE_M = 120;
/** How far toward its own side of the main route a branch's line comes in (share of half width). */
const MERGE_LANE_SIDE = 0.4;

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
  /** Fastest speed for turning into the branch at the split, per line profile (m/s). */
  readonly entrySpeed: readonly [number, number];
  /** Lateral position on the main route (m) where the branch's line starts and where it ends. */
  readonly entryLat: readonly [number, number];
  readonly exitLat: number;
}

/** Route choice per fork: 0 undecided, 1 main, 2 branch. */
export const FORK_UNDECIDED = 0;
export const FORK_MAIN = 1;
export const FORK_BRANCH = 2;

/** Smooth 0..1 blend (flat at both ends). */
function ease(t: number): number {
  const k = Math.min(1, Math.max(0, t));
  return k * k * (3 - 2 * k);
}

/** Speed (m/s) for the turn between two line headings at a fork's split or merge. */
function junctionSpeed(fromHeading: number, toHeading: number): number {
  const a = toHeading - fromHeading;
  const turn = Math.abs(a - Math.round(a / (Math.PI * 2)) * (Math.PI * 2));
  if (turn < 0.05) return Infinity;
  return Math.max(JUNCTION_MIN_SPEED, cornerSpeed(turn / JUNCTION_ARC_M, 1));
}

/** Where a pod is on the course. `route` is -1 on the main loop, otherwise a fork index. */
export interface CourseNav {
  route: number;
  idx: number;
  /** Main-loop-equivalent distance driven since the start line (m, unwrapped across laps). */
  progress: number;
  /** Route choice per fork (see FORK_*). */
  plan: Uint8Array;
  /** Fork whose branch the pod just left for the main loop (-1 once it is back on the main line). */
  leftFork: number;
}

export function createNav(forkCount: number): CourseNav {
  return { route: -1, idx: 0, progress: 0, plan: new Uint8Array(forkCount), leftFork: -1 };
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
    for (let b = 0; b < track.branches.length; b++) {
      const br = track.branches[b];
      const s0 = br.slices[0];
      const s1 = br.slices[br.slices.length - 1];
      const fromIdx = main.nearestIndexFull(s0.center.x, s0.center.y, s0.center.z);
      const toIdx = main.nearestIndexFull(s1.center.x, s1.center.y, s1.center.z);
      // A branch comes in at an angle: its line ends on its own side of the main route, which
      // leaves the rest of the width to finish the turn instead of running into the far wall.
      const back = br.slices[Math.max(0, br.slices.length - 12)].center;
      const exitLat = Math.sign(main.lateralOf(toIdx, back.x, back.z)) * main.halfWidth[toIdx] * MERGE_LANE_SIDE;
      const exitPin = {
        endX: main.cx[toIdx] + main.rx[toIdx] * exitLat,
        endZ: main.cz[toIdx] + main.rz[toIdx] * exitLat,
      };
      const branch = new AiRoute(br, track, exitPin);
      const entrySpeed: [number, number] = [0, 0];
      const entryLat: [number, number] = [0, 0];
      for (const p of [LINE_STANDARD, LINE_HEATPROOF] as const) {
        const ml = main.lines[p];
        const bl = branch.lines[p];
        const last = branch.count - 1;
        const inIdx = branch.indexAtDistance(JUNCTION_SAMPLE_M);
        const outIdx = branch.indexAtDistance(branch.totalLength - JUNCTION_SAMPLE_M);
        entrySpeed[p] = junctionSpeed(
          ml.heading[main.indexAtDistance(main.dist[fromIdx] - JUNCTION_SAMPLE_M)],
          bl.heading[inIdx]
        );
        branch.capSpeed(p, 0, inIdx, entrySpeed[p]);
        entryLat[p] = main.lateralOf(fromIdx, bl.lx[0], bl.lz[0]);
        const exitSpeed = junctionSpeed(
          bl.heading[outIdx],
          ml.heading[main.indexAtDistance(main.dist[toIdx] + JUNCTION_SAMPLE_M)]
        );
        branch.capSpeed(p, branch.indexAtDistance(branch.totalLength - 8), last, exitSpeed);
      }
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
        entrySpeed,
        entryLat,
        exitLat,
      });
    }
  }

  public get lapLength(): number {
    return this.main.totalLength;
  }

  public routeOf(nav: CourseNav): AiRoute {
    return nav.route < 0 ? this.main : this.forks[nav.route].branch;
  }

  /** Main-loop distance (m, wrapped on loops) of a pod, mapping branch positions onto the main loop. */
  public mainDistance(nav: CourseNav): number {
    if (nav.route < 0) return this.main.dist[nav.idx];
    const f = this.forks[nav.route];
    const frac = f.branch.dist[nav.idx] / Math.max(1, f.branch.totalLength);
    const d = this.main.dist[f.fromIdx] + frac * f.mainLength;
    return this.main.isLoop ? d % this.main.totalLength : Math.min(this.main.totalLength, d);
  }

  /** Main-loop metres from main slice `fromIdx` forward to `toIdx` (Infinity if passed on open tracks). */
  private forwardDist(fromIdx: number, toIdx: number): number {
    let d = this.main.dist[toIdx] - this.main.dist[fromIdx];
    if (d < 0) {
      if (!this.main.isLoop) return Infinity;
      d += this.main.totalLength;
    }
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
    let curMainIdx = nav.idx;
    let remaining = ahead;
    if (nav.route < 0) {
      r = this.main;
      d = this.main.dist[nav.idx] + ahead;
    } else {
      const f = this.forks[nav.route];
      r = f.branch;
      d = r.dist[nav.idx] + ahead;
      if (d > r.totalLength) {
        remaining = d - r.totalLength;
        curMainIdx = f.toIdx;
        r = this.main;
        d = this.main.dist[f.toIdx] + remaining;
      }
    }
    // Walk across any planned branch split within reach (including back-to-back forks).
    for (let hop = 0; hop < 4 && r === this.main; hop++) {
      let taken = -1;
      let splitAt = Infinity;
      for (const f of this.forks) {
        if (nav.plan[f.index] !== FORK_BRANCH) continue;
        let toSplit = this.forwardDist(curMainIdx, f.fromIdx);
        // If we just nudged past the split marker before committing to the branch, stay aimed at it.
        if (hop === 0 && nav.route < 0 && toSplit > remaining) {
          const past = this.main.deltaDistance(f.fromIdx, curMainIdx);
          if (past >= 0 && past < 20) toSplit = -past;
        }
        if (toSplit <= remaining && toSplit < splitAt) {
          splitAt = toSplit;
          taken = f.index;
        }
      }
      if (taken < 0) break;
      const f = this.forks[taken];
      const intoBranch = remaining - splitAt;
      if (intoBranch > f.branch.totalLength) {
        remaining = intoBranch - f.branch.totalLength;
        curMainIdx = f.toIdx;
        r = this.main;
        d = this.main.dist[f.toIdx] + remaining;
      } else {
        r = f.branch;
        d = Math.max(0, intoBranch);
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
    if (r === this.main && this.forks.length > 0) this.junctionLane(nav, idx, profile, out);
    out.speed = line.targetSpeed[idx];
    out.heading = line.heading[idx];
    return out;
  }

  /**
   * Main-route points near a junction the pod uses: the line eases over to the branch's entry
   * before the split, and from the branch's exit back onto the main line after the merge.
   */
  private junctionLane(nav: CourseNav, idx: number, profile: AiLineProfile, out: LinePoint): void {
    const main = this.main;
    let lat = out.offset;
    const from = nav.route >= 0 ? nav.route : nav.leftFork;
    if (from >= 0) {
      const f = this.forks[from];
      const d = this.forwardDist(f.toIdx, idx);
      if (d < MERGE_LANE_M) lat += (f.exitLat - lat) * ease(1 - d / MERGE_LANE_M);
    }
    for (const f of this.forks) {
      if (nav.plan[f.index] !== FORK_BRANCH || f.index === from) continue;
      const d = this.forwardDist(idx, f.fromIdx);
      if (d < SPLIT_LANE_M) lat += (f.entryLat[profile] - lat) * ease(1 - d / SPLIT_LANE_M);
    }
    if (lat === out.offset || !main.isLaneFree(idx, lat)) return;
    out.x += (lat - out.offset) * out.rx;
    out.z += (lat - out.offset) * out.rz;
    out.offset = lat;
  }

  /** Signed unwrapped distance along main relative to fork `f`'s split. */
  private signedMainInto(f: AiFork, mainIdx: number, preferMerge = false): number {
    const main = this.main;
    let mainInto = main.dist[mainIdx] - main.dist[f.fromIdx];
    if (main.isLoop) {
      const L = main.totalLength;
      if (mainInto < -L * 0.5) mainInto += L;
      else if (mainInto > L * 0.5) mainInto -= L;
      if ((f.mainLength > L * 0.5 || preferMerge) && mainInto < -30) mainInto += L;
    }
    return mainInto;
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
      if (nav.leftFork >= 0 && this.forwardDist(this.forks[nav.leftFork].toIdx, ni) > MERGE_LANE_M) {
        const before = this.forwardDist(ni, this.forks[nav.leftFork].toIdx);
        if (before > MERGE_LANE_M) nav.leftFork = -1;
      }
      // Entered a branch?
      for (const f of this.forks) {
        const intoFork = this.signedMainInto(f, ni);
        if (intoFork < -30 || intoFork > f.mainLength + 20) continue;
        const b = f.branch;
        const estDist = Math.max(0, Math.min(b.totalLength, (intoFork / f.mainLength) * b.totalLength));
        const bi = b.nearestIndex(x, y, z, b.indexAtDistance(estDist));
        const rB = this.corridorRatio(b, bi, x, y, z);
        const rM = this.corridorRatio(main, ni, x, y, z);
        // A pod that planned the branch commits once it is near the split and inside the branch
        // corridor (with hysteresis against immediate bounce-back); anyone else only once it has
        // left the main route's corridor: both floors overlap at the split, and a racing line
        // along the far wall of the main route is still the main route.
        const planned = nav.plan[f.index] === FORK_BRANCH && intoFork >= -4 && intoFork < 90;
        const entered = rB < 1.0 && (planned ? rB < rM + 0.15 : rM > 1.0);
        if (entered && bi < b.count - 4) {
          // Progress continues at the branch's equivalent of the main distance driven into the fork.
          const frac = b.dist[bi] / Math.max(1, b.totalLength);
          nav.progress += frac * f.mainLength - intoFork;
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
    if (!backOnMain && bi < 30) {
      // Pushed back onto the main route (only in the split overlap zone where floors share space)?
      mi = main.nearestIndex(x, y, z, f.fromIdx);
      const rB = this.corridorRatio(b, bi, x, y, z);
      const rM = this.corridorRatio(main, mi, x, y, z);
      if (nav.plan[f.index] === FORK_BRANCH) {
        if (rB > 1.05 && rM < 0.85) backOnMain = true;
      } else if (rM < 1.0 && rM < rB - 0.3) {
        backOnMain = true;
      }
    }
    if (backOnMain) {
      if (mi < 0) mi = main.nearestIndex(x, y, z, f.toIdx);
      const mainInto = this.signedMainInto(f, mi, nearEnd);
      const branchInto = b.dist[nav.idx] * scale;
      nav.progress += mainInto - branchInto;
      nav.route = -1;
      nav.idx = mi;
      if (nearEnd) nav.leftFork = f.index;
      return;
    }
    nav.progress += (b.dist[bi] - b.dist[nav.idx]) * scale;
    nav.idx = bi;
  }

  /** |lateral| / half width of a position relative to a route slice (inf when far along/above it). */
  private corridorRatio(r: AiRoute, i: number, x: number, y: number, z: number): number {
    if (Math.abs(y - r.cy[i]) > 20) return Infinity;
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
    nav.leftFork = -1;
  }
}
