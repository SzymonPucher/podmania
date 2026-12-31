import * as THREE from 'three';
import type {
  GroundSample,
  MapBiome,
  MapDefinition,
  TrackFeature,
  TrackForkDef,
  TrackStationDef,
} from '../types';
import { getTerrainLabel } from '../maps/featureLabels';
import type {
  CheckpointMarkerData,
  CrystalAnchor,
  Obstacle,
  SampledSlice,
  Tri2D,
  WallCollisionMode,
  WallCollisionOptions,
  WallCollisionResult,
} from './track/trackTypes';
import {
  CELL_SIZE,
  fbm2D,
  hash2D,
  lerp,
  MAX_CAVE_LIGHTS,
  OBSTACLE_CELL_SIZE,
  packCellKey,
  SLICE_CELL_SIZE,
  SLICE_GRID_PAD,
} from './track/trackMath';
import {
  FEATURE_ALIASES,
  getOpenEdge,
  isOnOpenSide,
  isVoidSlice,
  KILL_ZONE_DEPTH_M,
  LOWER_TRACK_MIN_DROP_M,
  WALL_HITBOX_SLAB_DEPTH_M,
  WALL_HITBOX_UNDERSIDE_M,
  type RockSpanLayout,
} from './track/featureShapes';
import {
  buildForkChasmFloor,
  buildForkPylons,
  computeForkReach,
  markForkPartner,
} from './track/forkBuilder';
import { computeFeatureProfiles } from './track/featureProfiles';
import { buildTerrainMesh } from './track/terrainMesh';
import { buildCaveCeilings } from './track/elements/caves';
import { buildDecorativeProps, buildFeatureProps } from './track/elements/featureProps';
import { shapeCorridor } from './track/shapeCorridor';
import { BiomeLandscape } from './track/biomeLandscape';
import { DustveilLandscape } from './track/dustveil/landscape';
import type { RockKit } from './track/dustveil/kit';

/** Station properties interpolated at one point along the spline. */
interface StationProps {
  canyonWidth: number;
  wallHeight: number;
  bankingDeg: number;
  feature: TrackFeature;
  voidGapLengthM?: number;
  shelfOpenSide?: 'left' | 'right';
  windDir?: 1 | -1;
  entryOffsetFrac?: number;
  exitOffsetFrac?: number;
}

/** Builds one sampled slice from its spline sample and the interpolated station properties. */
function makeSlice(
  distance: number,
  center: THREE.Vector3,
  tangent: THREE.Vector3,
  props: StationProps
): SampledSlice {
  const horizTan = new THREE.Vector3(tangent.x, 0, tangent.z).normalize();
  const right = new THREE.Vector3(-horizTan.z, 0, horizTan.x).normalize();
  return {
    distance,
    center,
    spineX: center.x,
    spineZ: center.z,
    tangent,
    right,
    canyonWidth: props.canyonWidth,
    wallHeight: props.wallHeight,
    bankingRad: THREE.MathUtils.degToRad(props.bankingDeg),
    feature: FEATURE_ALIASES[props.feature] ?? props.feature,
    ...(FEATURE_ALIASES[props.feature] ? { variant: props.feature } : {}),
    voidGapLengthM: props.voidGapLengthM,
    ...(props.windDir !== undefined ? { windDir: props.windDir } : {}),
    ...(props.entryOffsetFrac !== undefined ? { entryOffsetFrac: props.entryOffsetFrac } : {}),
    ...(props.exitOffsetFrac !== undefined ? { exitOffsetFrac: props.exitOffsetFrac } : {}),
    ...(props.feature === 'cliff_shelf'
      ? { shelfOpenSign: props.shelfOpenSide === 'left' ? -1 : 1 }
      : {}),
  };
}

export class TrackBuilder {
  public readonly group = new THREE.Group();
  public readonly landscape?: DustveilLandscape | BiomeLandscape;
  readonly rockKit?: RockKit;
  public readonly slices: SampledSlice[] = [];
  public readonly checkpoints: CheckpointMarkerData[] = [];
  public readonly startSlice!: SampledSlice;
  public readonly totalLength: number;
  public readonly biome: MapBiome;
  public readonly sculptedWalls: boolean;
  /** Remastered starlight surfaces. */
  public readonly lunar: boolean;
  public readonly isLoop: boolean;
  /** @internal Shared with the builders in ./track/. */
  readonly sliceStepM: number;
  /** Split-route forks: the other route of each fork (empty for maps without forks). */
  public readonly branches: TrackBuilder[] = [];
  /** Set on a branch route: the fork it belongs to. */
  public forkDef: TrackForkDef | null = null;
  /**
   * Kill zone: a flat, invisible plane KILL_ZONE_DEPTH_M below the lowest point of the track
   * (all routes). Any pod below it is wrecked. Set on the main track once every route exists.
   */
  public killPlaneY = -Infinity;
  /** Squared distance metric of the last findNearestSliceIndex() call. */
  private lastNearestD2 = 0;
  /** Parent main track when this TrackBuilder represents a split-route fork branch. */
  /** @internal Shared with the builders in ./track/. */
  readonly parentTrack: TrackBuilder | null = null;
  /** Temporary reference to built terrain vertex positions for fork prow height queries. */
  /** @internal Shared with the builders in ./track/. */
  terrainMeshPositions: Float32Array | null = null;

  /** @internal Shared with the builders in ./track/. */
  readonly groundGrid = new Map<number, Tri2D[]>();
  /** @internal Shared with the builders in ./track/. */
  readonly ceilingGrid = new Map<number, Tri2D[]>();
  /** @internal Shared with the builders in ./track/. */
  readonly rampGrid = new Map<number, Tri2D[]>();
  private readonly sliceGrid = new Map<number, number[]>();
  private readonly obstacleGrid = new Map<number, number[]>();
  private readonly obstacles: Obstacle[] = [];
  /** Rock Bridge Pair layouts, keyed by the span's start distance. */
  /** @internal Shared with the builders in ./track/. */
  readonly rockSpanLayouts = new Map<number, RockSpanLayout>();

  /** @internal Shared with the builders in ./track/. */
  readonly caveAnchors: CrystalAnchor[] = [];
  private readonly caveLights: THREE.PointLight[] = [];
  /** @internal Shared with the builders in ./track/. */
  readonly animatedShaderMaterials: THREE.ShaderMaterial[] = [];
  private readonly disposableGeometries: THREE.BufferGeometry[] = [];
  private readonly disposableMaterials: THREE.Material[] = [];

  /** @internal Shared with the builders in ./track/. */
  readonly dummyObj = new THREE.Object3D();
  /** @internal Shared with the builders in ./track/. */
  readonly tmpCol = new THREE.Color();

  // Reusable scratch arrays for finding nearest cave lights without per-frame allocations
  private readonly nearestLightIdx = new Int32Array(MAX_CAVE_LIGHTS);
  private readonly nearestLightDistSq = new Float64Array(MAX_CAVE_LIGHTS);

  /**
   * @param branchOf set only when building the second route of a split-route fork: the slices
   *   are built here, and the parent track finishes the meshes once both routes exist.
   * @param branchGuides optional prev/next main-track positions so a branch's Catmull-Rom tangents
   *   leave and rejoin the main track smoothly without corner kinks at the fork mouth/merge.
   */
  constructor(
    map: MapDefinition,
    branchOf?: TrackBuilder,
    branchGuides?: {
      prevPos?: [number, number, number];
      nextPos?: [number, number, number];
    },
    rockKit?: RockKit
  ) {
    this.rockKit = rockKit;
    this.biome = map.biome ?? 'desert';
    this.sculptedWalls = !!map.sculptedWalls;
    this.lunar = !!map.lunarDetail;
    this.isLoop = Boolean(map.isLoop);
    this.parentTrack = branchOf ?? null;

    const hasPrevGuide = !this.isLoop && Boolean(branchGuides?.prevPos);
    const hasNextGuide = !this.isLoop && Boolean(branchGuides?.nextPos);
    const curvePoints: THREE.Vector3[] = [];
    if (hasPrevGuide && branchGuides?.prevPos) {
      curvePoints.push(new THREE.Vector3(...branchGuides.prevPos));
    }
    for (const s of map.stations) {
      curvePoints.push(new THREE.Vector3(...s.pos));
    }
    if (hasNextGuide && branchGuides?.nextPos) {
      curvePoints.push(new THREE.Vector3(...branchGuides.nextPos));
    }

    const curve = new THREE.CatmullRomCurve3(curvePoints, this.isLoop, 'catmullrom', 0.35);
    // High arc-length LUT resolution so feature & checkpoint alignment stays sub-meter accurate on long tracks
    curve.arcLengthDivisions = Math.max(400, curvePoints.length * 12);

    let approxLen: number;
    let numSlices: number;

    if (hasPrevGuide || hasNextGuide) {
      // Sample strictly over [tStart, tEnd] (from `fromStation` to `toStation`) while inheriting
      // smooth incoming/outgoing tangents from the guide points.
      const totalSegs = curvePoints.length - 1;
      const tStart = hasPrevGuide ? 1 / totalSegs : 0;
      const tEnd = hasNextGuide ? (totalSegs - 1) / totalSegs : 1;
      const lutSteps = Math.max(400, map.stations.length * 40);
      const cumLen = new Float64Array(lutSteps + 1);
      const prevPt = curve.getPoint(tStart);
      const curPt = new THREE.Vector3();
      for (let k = 1; k <= lutSteps; k++) {
        const t = tStart + ((tEnd - tStart) * k) / lutSteps;
        curve.getPoint(t, curPt);
        cumLen[k] = cumLen[k - 1] + curPt.distanceTo(prevPt);
        prevPt.copy(curPt);
      }
      approxLen = Math.max(1, cumLen[lutSteps]);
      const stepM = approxLen > 6000 ? 4.8 : 4.0;
      numSlices = Math.max(120, Math.round(approxLen / stepM));
      this.totalLength = approxLen;
      this.sliceStepM = approxLen / numSlices;

      let lutCursor = 0;
      for (let i = 0; i <= numSlices; i++) {
        const u = i / numSlices;
        const targetDist = u * approxLen;
        while (lutCursor < lutSteps - 1 && cumLen[lutCursor + 1] < targetDist) {
          lutCursor++;
        }
        const segD = Math.max(1e-6, cumLen[lutCursor + 1] - cumLen[lutCursor]);
        const frac = THREE.MathUtils.clamp((targetDist - cumLen[lutCursor]) / segD, 0, 1);
        const tLocal = (lutCursor + frac) / lutSteps;
        const tCurve = tStart + (tEnd - tStart) * tLocal;
        const center = curve.getPoint(tCurve);
        const tangent = curve.getTangent(tCurve).normalize();
        const stationProps = this.interpolateStationProps(map.stations, tLocal);

        this.slices.push(makeSlice(targetDist, center, tangent, stationProps));
      }
    } else {
      approxLen = curve.getLength();
      const stepM = approxLen > 6000 ? 4.8 : 4.0;
      numSlices = Math.max(120, Math.round(approxLen / stepM));
      this.totalLength = approxLen;
      this.sliceStepM = approxLen / numSlices;

      // Sample spline slices
      for (let i = 0; i <= numSlices; i++) {
        const u = i / numSlices;
        const uSample = this.isLoop && i === numSlices ? 0 : u;
        const center = curve.getPointAt(uSample);
        const tangent = curve.getTangentAt(uSample).normalize();

        // Map arc-length fraction uSample back to uniform spline parameter tCurve so station features
        // never drift off their intended geometry on tracks with variable station spacing (e.g. Starlight).
        const tCurve = curve.getUtoTmapping(uSample, uSample * approxLen);
        const stationProps = this.interpolateStationProps(map.stations, tCurve);

        this.slices.push(makeSlice(u * approxLen, center, tangent, stationProps));
      }
    }

    computeFeatureProfiles(this);
    this.buildSliceSpatialGrid();
    this.startSlice = this.slices[2];
    if (branchOf) return;
    this.buildCheckpointList(map.stations, curve, approxLen);
    if (this.sculptedWalls) shapeCorridor(this);
    if (map.forks && map.forks.length > 0) {
      this.buildForkBranches(map, map.forks);
    }
    this.killPlaneY = this.computeKillPlaneY();
    if (map.dustveil) {
      this.landscape = new DustveilLandscape(this, map.dustveil, rockKit);
      this.initCaveLightPool();
    } else {
      this.finishBuild();
      if (this.sculptedWalls || this.lunar) this.landscape = new BiomeLandscape(this);
    }
    if (this.branches.length > 0) {
      buildForkPylons(this);
      buildForkChasmFloor(this);
      this.terrainMeshPositions = null;
      for (const b of this.branches) b.terrainMeshPositions = null;
    }
  }

  private finishBuild(): void {
    buildTerrainMesh(this);
    buildCaveCeilings(this);
    this.initCaveLightPool();
    buildFeatureProps(this);
    if (!this.sculptedWalls) buildDecorativeProps(this);
  }

  /** Split-route forks: builds the second route of each fork and marks where the routes meet. */
  private buildForkBranches(map: MapDefinition, forks: TrackForkDef[]): void {
    for (const fork of forks) {
      const from = map.stations[fork.fromStation];
      const to = map.stations[fork.toStation];
      const prevStation = fork.fromStation > 0 ? map.stations[fork.fromStation - 1] : undefined;
      const nextStation =
        fork.toStation + 1 < map.stations.length ? map.stations[fork.toStation + 1] : undefined;
      const stations: TrackStationDef[] = [
        { ...from, feature: 'fork_mouth', checkpoint: false },
        ...fork.stations.map((st) => ({ ...st, checkpoint: false })),
        { ...to, feature: 'fork_mouth', checkpoint: false },
      ];
      const branch = new TrackBuilder(
        { ...map, isLoop: false, laps: undefined, forks: undefined, stations },
        this,
        { prevPos: prevStation?.pos, nextPos: nextStation?.pos },
        this.rockKit
      );
      branch.forkDef = fork;
      this.branches.push(branch);

      // Which side of the main track the branch runs on (seen from the main track)
      const mid = branch.slices[Math.floor(branch.slices.length / 2)];
      const mainNear = this.slices[this.findNearestSliceIndex(mid.center.x, mid.center.z, mid.center.y)];
      const branchSide =
        Math.sign(
          (mid.center.x - mainNear.center.x) * mainNear.right.x +
            (mid.center.z - mainNear.center.z) * mainNear.right.z
        ) || 1;
      const fromSlice = this.slices[this.findNearestSliceIndex(from.pos[0], from.pos[2], from.pos[1])];
      const toSlice = this.slices[this.findNearestSliceIndex(to.pos[0], to.pos[2], to.pos[1])];
      markForkPartner(this, branch, branchSide, fromSlice.distance - 55, toSlice.distance + 55);
      markForkPartner(branch, this, -branchSide);
    }
    computeForkReach(this);
    for (const branch of this.branches) computeForkReach(branch);
    for (const branch of this.branches) {
      branch.finishBuild();
      this.group.add(branch.group);
    }
  }

  /** Lowest track surface point over every route, minus KILL_ZONE_DEPTH_M. */
  private computeKillPlaneY(): number {
    let lowest = Infinity;
    for (const t of [this as TrackBuilder, ...this.branches]) {
      for (const s of t.slices) {
        lowest = Math.min(lowest, s.center.y + Math.min(0, s.stepOffset ?? 0));
      }
    }
    return lowest - KILL_ZONE_DEPTH_M;
  }

  /**
   * True when another, lower part of the track (any route) lies directly under (x, z), below
   * the pod and clearly below `from` (the section the pod fell off). A pod falling there can
   * land on that lower section, so the "fell off this section" wreck must not fire yet.
   */
  public isAboveLowerTrack(x: number, y: number, z: number, from: SampledSlice): boolean {
    if (this.isAboveLowerTrackLocal(x, y, z, from)) return true;
    for (let i = 0; i < this.branches.length; i++) {
      if (this.branches[i].isAboveLowerTrackLocal(x, y, z, from)) return true;
    }
    return false;
  }

  private isAboveLowerTrackLocal(x: number, y: number, z: number, from: SampledSlice): boolean {
    const candidates = this.sliceGrid.get(
      packCellKey(Math.floor(x / SLICE_CELL_SIZE), Math.floor(z / SLICE_CELL_SIZE))
    );
    if (!candidates) return false;
    const maxAlong = this.sliceStepM * 0.75;
    for (let i = 0; i < candidates.length; i++) {
      const s = this.slices[candidates[i]];
      if (s.center.y > from.center.y - LOWER_TRACK_MIN_DROP_M) continue;
      if (y < s.center.y - 3) continue;
      const rx = x - s.center.x;
      const rz = z - s.center.z;
      const lat = Math.abs(rx * s.right.x + rz * s.right.z);
      if (lat > s.canyonWidth * 0.5 + 4) continue;
      // Horizontal tangent is the right vector turned 90 degrees
      const along = Math.abs(rx * s.right.z - rz * s.right.x);
      if (along <= maxAlong) return true;
    }
    return false;
  }

  /** Returns the active TrackFeature (or variant) at the given world position. */
  public getTerrainAt(x: number, y: number, z: number): TrackFeature {
    let bestBuilder: TrackBuilder = this;
    let bestIdx = this.findNearestSliceIndex(x, z, y);
    let bestD2 = this.lastNearestD2;
    for (let i = 0; i < this.branches.length; i++) {
      const b = this.branches[i];
      const idx = b.findNearestSliceIndex(x, z, y);
      if (b.lastNearestD2 < bestD2) {
        bestD2 = b.lastNearestD2;
        bestBuilder = b;
        bestIdx = idx;
      }
    }
    const s = bestBuilder.slices[bestIdx];
    return s ? (s.variant ?? s.feature) : 'normal';
  }

  public sampleGround(x: number, y: number, z: number): GroundSample {
    if (this.branches.length === 0) return this.sampleGroundLocal(x, y, z);
    // Split-route fork: union of all routes' ground
    const maxSnapUp = y + 4.8;
    let best: GroundSample | null = null;
    let lowest: GroundSample | null = null;
    let fallback: GroundSample | null = null;
    let fallbackD2 = Infinity;
    const consider = (b: TrackBuilder): void => {
      const g = b.sampleGroundLocal(x, y, z);
      if (g.found) {
        if (g.groundY <= maxSnapUp) {
          if (!best || g.groundY > best.groundY) best = g;
        } else if (!lowest || g.groundY < lowest.groundY) {
          lowest = g;
        }
      } else if (b.lastNearestD2 < fallbackD2) {
        fallbackD2 = b.lastNearestD2;
        fallback = g;
      }
    };
    consider(this);
    for (let i = 0; i < this.branches.length; i++) consider(this.branches[i]);
    return best ?? lowest ?? fallback!;
  }

  /** Zero-allocation ground height probe (returns null if no road/ramp triangle covers (x, z)). */
  public sampleGroundY(x: number, y: number, z: number): number | null {
    const maxSnapUp = y + 4.8;
    let bestBelow = -Infinity;
    let lowestFallback = Infinity;
    const probe = (tb: TrackBuilder): void => {
      const cx = Math.floor(x / CELL_SIZE);
      const cz = Math.floor(z / CELL_SIZE);
      const key = packCellKey(cx, cz);
      const scan = (tris: Tri2D[] | undefined): void => {
        if (!tris) return;
        for (let i = 0; i < tris.length; i++) {
          const yHit = tb.barycentricY(x, z, tris[i]);
          if (yHit === null) continue;
          if (yHit <= maxSnapUp) {
            if (yHit > bestBelow) bestBelow = yHit;
          } else if (yHit < lowestFallback) {
            lowestFallback = yHit;
          }
        }
      };
      scan(tb.groundGrid.get(key));
      scan(tb.rampGrid.get(key));
    };
    probe(this);
    for (let i = 0; i < this.branches.length; i++) probe(this.branches[i]);
    if (bestBelow > -Infinity) return bestBelow;
    if (lowestFallback < Infinity) return lowestFallback;
    return null;
  }

  private sampleGroundLocal(x: number, y: number, z: number): GroundSample {
    const cx = Math.floor(x / CELL_SIZE);
    const cz = Math.floor(z / CELL_SIZE);
    const key = packCellKey(cx, cz);
    const maxSnapUp = y + 4.8;

    let bestBelow: GroundSample | null = null;
    let lowestFallback: GroundSample | null = null;

    const considerList = (tris: Tri2D[] | undefined): void => {
      if (!tris) return;
      for (let i = 0; i < tris.length; i++) {
        const t = tris[i];
        const yHit = this.barycentricY(x, z, t);
        if (yHit === null) continue;
        if (yHit <= maxSnapUp) {
          if (!bestBelow || yHit > bestBelow.groundY) {
            bestBelow = {
              groundY: yHit,
              normal: new THREE.Vector3(t.nx, t.ny, t.nz),
              found: true,
            };
          }
        } else if (!lowestFallback || yHit < lowestFallback.groundY) {
          lowestFallback = {
            groundY: yHit,
            normal: new THREE.Vector3(t.nx, t.ny, t.nz),
            found: true,
          };
        }
      }
    };

    considerList(this.groundGrid.get(key));
    considerList(this.rampGrid.get(key));

    if (bestBelow) return bestBelow;
    if (lowestFallback) return lowestFallback;

    // Fallback: nearest slice center (or deep abyss if off the edge of an open-edge section / void_gap)
    const nearest = this.slices[this.findNearestSliceIndex(x, z, y)];
    const relX = x - nearest.center.x;
    const relZ = z - nearest.center.z;
    const signedLat = relX * nearest.right.x + relZ * nearest.right.z;
    const latDist = Math.abs(signedLat);
    const halfW = nearest.canyonWidth * 0.5;
    const edge = getOpenEdge(nearest);
    const openEdgeDrop =
      isVoidSlice(nearest) ||
      // Off the outer edge of the canyon rim (only reachable by flying over a wall): open sky below
      latDist > halfW + 6.0 ||
      // Rock Bridge Pair: everything off the spans' own rock is the open chasm
      nearest.variant === 'rock_bridge_pair' ||
      (edge !== null && latDist > halfW + edge.marginM && isOnOpenSide(edge, signedLat));
    if (openEdgeDrop) {
      return {
        groundY: nearest.center.y - 90,
        normal: new THREE.Vector3(0, 1, 0),
        found: false,
      };
    }
    return {
      groundY: nearest.center.y,
      normal: new THREE.Vector3(0, 1, 0),
      found: false,
    };
  }

  public sampleCeiling(x: number, z: number): number | null {
    let lowest = this.sampleCeilingLocal(x, z);
    for (let i = 0; i < this.branches.length; i++) {
      const c = this.branches[i].sampleCeilingLocal(x, z);
      if (c !== null && (lowest === null || c < lowest)) lowest = c;
    }
    return lowest;
  }

  private sampleCeilingLocal(x: number, z: number): number | null {
    const cx = Math.floor(x / CELL_SIZE);
    const cz = Math.floor(z / CELL_SIZE);
    const tris = this.ceilingGrid.get(packCellKey(cx, cz));
    if (!tris) return null;
    let lowestY: number | null = null;
    for (let i = 0; i < tris.length; i++) {
      const yHit = this.barycentricY(x, z, tris[i]);
      if (yHit !== null && (lowestY === null || yHit < lowestY)) {
        lowestY = yHit;
      }
    }
    return lowestY;
  }

  public resolveWallAndCeilingCollision(
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    radius: number,
    headOnSpeedMs = 200 / 3.6,
    headOnCosThreshold = 0.78,
    options?: WallCollisionOptions
  ): WallCollisionResult {
    if (this.branches.length === 0) {
      return this.resolveWallAndCeilingCollisionLocal(
        pos, vel, radius, headOnSpeedMs, headOnCosThreshold, options
      );
    }
    // Split-route fork: the pod only hits a wall when it is outside every route's corridor,
    // so collide against the route it is most inside of.
    let chosen: TrackBuilder = this;
    let bestOver = this.corridorOverflow(pos, radius);
    for (let i = 0; i < this.branches.length; i++) {
      const over = this.branches[i].corridorOverflow(pos, radius);
      if (over < bestOver) {
        bestOver = over;
        chosen = this.branches[i];
      }
    }
    return chosen.resolveWallAndCeilingCollisionLocal(
      pos, vel, radius, headOnSpeedMs, headOnCosThreshold, options
    );
  }

  /** How far (m) the point is outside this route's corridor (negative = inside). */
  private corridorOverflow(pos: THREE.Vector3, radius: number): number {
    const c = this.sampleContinuousCorridor(pos.x, pos.z, pos.y);
    const relX = pos.x - c.centerX;
    const relZ = pos.z - c.centerZ;
    let over = Math.abs(relX * c.rightX + relZ * c.rightZ) - (c.canyonWidth * 0.5 - radius);
    // Past either end of a branch route (or of a non-loop track)
    const n = this.slices.length;
    const s = c.slice;
    if (!this.isLoop && (s === this.slices[0] || s === this.slices[n - 1])) {
      const along = relX * s.tangent.x + relZ * s.tangent.z;
      const beyond = s === this.slices[0] ? -along : along;
      if (beyond > this.sliceStepM) over += beyond;
    }
    // Routes stacked at different heights
    const dy = pos.y - c.centerY;
    if (dy < -30) over += -30 - dy;
    else if (dy > 70) over += dy - 70;
    return over;
  }

  private resolveWallAndCeilingCollisionLocal(
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    radius: number,
    headOnSpeedMs = 200 / 3.6,
    headOnCosThreshold = 0.78,
    options?: WallCollisionOptions
  ): WallCollisionResult {
    const corridor = this.sampleContinuousCorridor(pos.x, pos.z, pos.y);
    const slice = corridor.slice;
    const relX = pos.x - corridor.centerX;
    const relZ = pos.z - corridor.centerZ;
    const lateralDist = relX * corridor.rightX + relZ * corridor.rightZ;
    const maxOffset = corridor.canyonWidth * 0.5 - radius;

    let hitWall = false;
    let hitKind: 'none' | 'wall' | 'object' = 'none';
    let hitMode: WallCollisionMode = 'none';
    let hitPan = 0;
    let impactSpeed = 0;
    let impactAngleRad = 0;
    let tangentialSpeed = 0;
    let wallNormalX = 0;
    let wallNormalZ = 0;
    let wallSign = 0;
    let headOnWreck = false;

    const usePodPhysics = options?.usePodPhysics ?? false;

    // Allow falling off the open edges of elevated / open-edge sections (and don't snap back once already fallen off)
    const openEdge = getOpenEdge(slice);
    const openDropEdge =
      isVoidSlice(slice) ||
      (openEdge !== null && isOnOpenSide(openEdge, lateralDist)) ||
      (Math.abs(lateralDist) > corridor.canyonWidth * 0.5 && pos.y < corridor.centerY - 6.0);

    const useExactWall = this.sculptedWalls || this.usesExactPolylineWalls(corridor.i0);
    const slabDepth = options?.wallSlabDepthM ?? WALL_HITBOX_SLAB_DEPTH_M;

    if (!openDropEdge && (useExactWall || Math.abs(lateralDist) > maxOffset)) {
      let sign = 0;
      let outX = 0;
      let outZ = 0;
      let pushDist = 0;
      let touchesWall = false;

      if (useExactWall) {
        const polyHit = this.resolvePolylineWall(pos, radius, corridor, lateralDist, slabDepth);
        if (polyHit) {
          sign = polyHit.sign;
          outX = polyHit.outX;
          outZ = polyHit.outZ;
          pushDist = polyHit.pushDist;
          touchesWall = polyHit.touchesWall;
        }
      } else {
        sign = Math.sign(lateralDist) || 1;
        const excess = Math.abs(lateralDist) - maxOffset;

        // Compute outward wall normal (pointing into wall), including width tapers & curved-centerline shifts
        const fwdX = corridor.rightZ;
        const fwdZ = -corridor.rightX;
        const edgeSlope = corridor.halfWidthSlope + sign * corridor.centerShiftSlope;
        outX = corridor.rightX * sign - fwdX * edgeSlope;
        outZ = corridor.rightZ * sign - fwdZ * edgeSlope;
        const outLen = Math.hypot(outX, outZ);
        if (outLen > 1e-5) {
          outX /= outLen;
          outZ /= outLen;
        } else {
          outX = corridor.rightX * sign;
          outZ = corridor.rightZ * sign;
        }

        // Push pod smoothly out along the true inward wall normal (prevents sideways squeezing on steep closing cliffs)
        pushDist = excess * Math.abs(outX * corridor.rightX + outZ * corridor.rightZ);

        // The hitbox is only as tall as the visible wall face: a body above the wall top flies over
        // it, and one already well past the face (it came over the top) is outside the canyon.
        const wallTopY = sign < 0 ? slice.wallTopL : slice.wallTopR;
        const overWallTop = wallTopY !== undefined && pos.y - WALL_HITBOX_UNDERSIDE_M > wallTopY;
        const outsideCanyon = pushDist > slabDepth;
        touchesWall = !overWallTop && !outsideCanyon;
      }

      if (touchesWall) {
        pos.x -= outX * pushDist;
        pos.z -= outZ * pushDist;
      }

      const preHorizSpeed = Math.hypot(vel.x, vel.z);
      const vIntoWall = touchesWall ? vel.x * outX + vel.z * outZ : 0;

      if (vIntoWall > 0) {
        impactSpeed = vIntoWall;
        const sinAngle =
          preHorizSpeed > 1e-4
            ? THREE.MathUtils.clamp(vIntoWall / preHorizSpeed, 0, 1)
            : 1;
        impactAngleRad = Math.asin(sinAngle);
        const impactAngleDeg = THREE.MathUtils.radToDeg(impactAngleRad);

        const vTanX = vel.x - outX * vIntoWall;
        const vTanZ = vel.z - outZ * vIntoWall;
        tangentialSpeed = Math.hypot(vTanX, vTanZ);

        if (preHorizSpeed > headOnSpeedMs && sinAngle >= headOnCosThreshold) {
          headOnWreck = true;
        }

        wallNormalX = -outX;
        wallNormalZ = -outZ;
        wallSign = sign;
        hitWall = true;
        hitKind = 'wall';
        hitPan = sign * 0.72;

        if (!usePodPhysics || headOnWreck) {
          // Legacy debris / wreck deflection
          vel.x -= outX * vIntoWall * 1.25;
          vel.z -= outZ * vIntoWall * 1.25;
          vel.x *= 0.88;
          vel.z *= 0.88;
          hitMode = 'heavy_bounce';
        } else {
          const dt = options?.dt ?? 1 / 120;
          const bounceCooldownActive = options?.bounceCooldownActive ?? false;
          const glanceMaxAngleDeg = options?.glanceMaxAngleDeg ?? 40.0;
          const glanceBounceAngleRatio = THREE.MathUtils.clamp(
            options?.glanceBounceAngleRatio ?? 0.5,
            0,
            1
          );
          const slideMaxAngleDeg = options?.slideMaxAngleDeg ?? 8.0;
          const slideMinNormalSpeedMs = options?.slideMinNormalSpeedMs ?? 3.0;
          const slideFrictionPerSec = options?.slideFrictionPerSec ?? 0.14;
          const heavyDamping = options?.heavyDamping ?? 0.67;
          const heavyRestitution = options?.heavyRestitution ?? 0.35;

          if (
            bounceCooldownActive ||
            impactAngleDeg < slideMaxAngleDeg ||
            vIntoWall < slideMinNormalSpeedMs
          ) {
            // Smooth wall-slide along tangent with continuous dt-scaled friction
            const slideDrag = Math.exp(-slideFrictionPerSec * dt);
            vel.x = vTanX * slideDrag;
            vel.z = vTanZ * slideDrag;
            hitMode = 'slide';
          } else if (impactAngleDeg < glanceMaxAngleDeg) {
            // Reduced-angle bounce: outgoing angle is a fraction of collision angle with speed loss equal to impact angle %
            const speedLossFrac = THREE.MathUtils.clamp(
              impactAngleDeg / 100,
              0,
              glanceMaxAngleDeg / 100
            );
            const outSpeed = preHorizSpeed * (1 - speedLossFrac);
            const bounceAngleRad = impactAngleRad * glanceBounceAngleRatio;
            const tanLen = Math.hypot(vTanX, vTanZ);
            const tanDirX = tanLen > 1e-5 ? vTanX / tanLen : 0;
            const tanDirZ = tanLen > 1e-5 ? vTanZ / tanLen : 0;
            const cosOut = Math.cos(bounceAngleRad);
            const sinOut = Math.sin(bounceAngleRad);
            vel.x = (tanDirX * cosOut - outX * sinOut) * outSpeed;
            vel.z = (tanDirZ * cosOut - outZ * sinOut) * outSpeed;
            hitMode = 'glance_bounce';
          } else {
            // Steep non-fatal impact (>= 40°): damped rebound & stronger speed loss
            const reflX = vTanX - outX * vIntoWall * heavyRestitution;
            const reflZ = vTanZ - outZ * vIntoWall * heavyRestitution;
            vel.x = reflX * heavyDamping;
            vel.z = reflZ * heavyDamping;
            hitMode = 'heavy_bounce';
          }
        }
      }
    }

    const ceilingY = this.sampleCeiling(pos.x, pos.z);
    if (ceilingY !== null && pos.y + radius > ceilingY) {
      pos.y = ceilingY - radius;
      if (vel.y > 0) {
        impactSpeed = Math.max(impactSpeed, vel.y);
        vel.y = -vel.y * 0.25;
        hitWall = true;
        if (hitKind === 'none') {
          hitKind = 'wall';
          hitMode = 'ceiling';
        }
      }
    }

    // Interior pillar / obstacle collisions via O(1) spatial cell lookup (unchanged)
    const ox = Math.floor(pos.x / OBSTACLE_CELL_SIZE);
    const oz = Math.floor(pos.z / OBSTACLE_CELL_SIZE);
    const obsIndices = this.obstacleGrid.get(packCellKey(ox, oz));
    if (obsIndices) {
      for (let i = 0; i < obsIndices.length; i++) {
        const obs = this.obstacles[obsIndices[i]];
        if (pos.y > obs.y + obs.height || pos.y + radius < obs.y - 2.0) continue;
        const dx = pos.x - obs.x;
        const dz = pos.z - obs.z;
        const minDist = obs.radius + radius;
        const d2 = dx * dx + dz * dz;
        if (d2 < minDist * minDist && d2 > 1e-6) {
          const dist = Math.sqrt(d2);
          const nx = dx / dist;
          const nz = dz / dist;
          const push = minDist - dist;
          pos.x += nx * push;
          pos.z += nz * push;

          const preHorizSpeed = Math.hypot(vel.x, vel.z);
          const vInto = vel.x * nx + vel.z * nz;
          if (vInto < 0) {
            const normalImpact = -vInto;
            impactSpeed = Math.max(impactSpeed, normalImpact);
            if (
              preHorizSpeed > headOnSpeedMs &&
              normalImpact / preHorizSpeed >= headOnCosThreshold
            ) {
              headOnWreck = true;
            }
            vel.x -= nx * vInto * 1.3;
            vel.z -= nz * vInto * 1.3;
            vel.x *= 0.82;
            vel.z *= 0.82;
            hitWall = true;
            hitKind = 'object';
            const latProj = -(nx * corridor.rightX + nz * corridor.rightZ);
            hitPan = Math.max(-0.75, Math.min(0.75, latProj * 0.75));
          }
        }
      }
    }

    return {
      hitWall,
      hitKind,
      hitMode,
      hitPan,
      impactSpeed,
      impactAngleRad,
      tangentialSpeed,
      wallNormalX,
      wallNormalZ,
      wallSign,
      headOnWreck,
    };
  }

  private usesExactPolylineWalls(i0: number): boolean {
    const lo = Math.max(0, i0 - 3);
    const hi = Math.min(this.slices.length - 1, i0 + 3);
    for (let k = lo; k <= hi; k++) {
      const f = this.slices[k].feature;
      if (f === 'precision_gate' || f === 'chicane_apron') return true;
    }
    return false;
  }

  /**
   * Exact 2D circle-vs-wall-polyline collision for sculpted walls and sharp shifted spans
   * (`precision_gate`, `chicane_apron`), testing the pod directly against the visual floor
   * edge segments `L_k -> L_{k+1}` and `R_k -> R_{k+1}`.
   */
  private resolvePolylineWall(
    pos: THREE.Vector3,
    radius: number,
    corridor: {
      i0: number;
      slice: SampledSlice;
      canyonWidth: number;
    },
    lateralDist: number,
    wallSlabDepthM: number
  ): {
    touchesWall: boolean;
    sign: number;
    outX: number;
    outZ: number;
    pushDist: number;
  } | null {
    const limit = this.isLoop ? this.slices.length - 1 : this.slices.length;
    if (limit < 2) return null;
    const halfW = corridor.canyonWidth * 0.5;
    const wrap = this.isLoop && this.sculptedWalls;
    const kMin = wrap ? corridor.i0 - 6 : Math.max(0, corridor.i0 - 6);
    const kMax = wrap ? corridor.i0 + 6 : Math.min(limit - 2, corridor.i0 + 6);

    let bestPen = 0;
    let bestSign = 0;
    let bestOutX = 0;
    let bestOutZ = 0;
    let bestPush = 0;
    let bestTouches = false;

    for (const side of [-1, 1] as const) {
      let minD2 = Infinity;
      let bestQX = 0;
      let bestQZ = 0;
      let bestSegOutX = 0;
      let bestSegOutZ = 0;
      const top = side < 0 ? 'wallTopL' : 'wallTopR';
      let wallTopY = corridor.slice[top];

      for (let k = kMin; k <= kMax; k++) {
        const index = wrap ? (k + limit) % limit : k;
        const sA = this.slices[index];
        const sB = this.slices[index + 1];
        const hwA = sA.canyonWidth * 0.5;
        const hwB = sB.canyonWidth * 0.5;
        const ax = sA.center.x + sA.right.x * side * hwA;
        const az = sA.center.z + sA.right.z * side * hwA;
        const bx = sB.center.x + sB.right.x * side * hwB;
        const bz = sB.center.z + sB.right.z * side * hwB;

        const ex = bx - ax;
        const ez = bz - az;
        const eLenSq = ex * ex + ez * ez;
        const u =
          eLenSq > 1e-8
            ? THREE.MathUtils.clamp(((pos.x - ax) * ex + (pos.z - az) * ez) / eLenSq, 0, 1)
            : 0;
        const qx = ax + ex * u;
        const qz = az + ez * u;
        const dx = pos.x - qx;
        const dz = pos.z - qz;
        const d2 = dx * dx + dz * dz;
        if (d2 < minD2) {
          minD2 = d2;
          bestQX = qx;
          bestQZ = qz;
          const eLen = Math.sqrt(eLenSq) || 1;
          bestSegOutX = (-side * ez) / eLen;
          bestSegOutZ = (side * ex) / eLen;
          wallTopY = this.sculptedWalls
            ? lerp(sA[top]!, sB[top]!, u)
            : (u < 0.5 ? sA : sB)[top];
        }
      }

      const dist = Math.sqrt(minD2);
      const isPast = this.sculptedWalls
        ? (pos.x - bestQX) * bestSegOutX + (pos.z - bestQZ) * bestSegOutZ > 0
        : side * lateralDist > halfW;
      if (!isPast && dist >= radius) continue;

      const pen = isPast ? dist + radius : radius - dist;
      if (pen <= bestPen) continue;

      let outX: number;
      let outZ: number;
      if (dist > 1e-4) {
        if (isPast) {
          outX = (pos.x - bestQX) / dist;
          outZ = (pos.z - bestQZ) / dist;
        } else {
          outX = (bestQX - pos.x) / dist;
          outZ = (bestQZ - pos.z) / dist;
        }
      } else {
        outX = bestSegOutX;
        outZ = bestSegOutZ;
      }

      const overWallTop = wallTopY !== undefined && pos.y - WALL_HITBOX_UNDERSIDE_M > wallTopY;
      const outsideCanyon = isPast && dist > wallSlabDepthM;

      bestPen = pen;
      bestSign = side;
      bestOutX = outX;
      bestOutZ = outZ;
      bestPush = pen;
      bestTouches = !overWallTop && !outsideCanyon;
    }

    if (bestSign === 0) return null;
    return {
      touchesWall: bestTouches,
      sign: bestSign,
      outX: bestOutX,
      outZ: bestOutZ,
      pushDist: bestPush,
    };
  }

  public findNearestSlice(x: number, z: number, y?: number): SampledSlice {
    const idx = this.findNearestSliceIndex(x, z, y);
    if (this.branches.length === 0) return this.slices[idx];
    let best = this.slices[idx];
    let bestD2 = this.lastNearestD2;
    for (let i = 0; i < this.branches.length; i++) {
      const b = this.branches[i];
      const bi = b.findNearestSliceIndex(x, z, y);
      if (b.lastNearestD2 < bestD2) {
        bestD2 = b.lastNearestD2;
        best = b.slices[bi];
      }
    }
    return best;
  }

  /** @internal Shared with the builders in ./track/. */
  findNearestSliceIndex(x: number, z: number, y?: number): number {
    const cx = Math.floor(x / SLICE_CELL_SIZE);
    const cz = Math.floor(z / SLICE_CELL_SIZE);
    const candidates = this.sliceGrid.get(packCellKey(cx, cz));

    if (candidates && candidates.length > 0) {
      let bestIdx = candidates[0];
      let bestD2 = Infinity;
      for (let i = 0; i < candidates.length; i++) {
        const idx = candidates[i];
        const s = this.slices[idx];
        const dx = x - s.spineX;
        const dz = z - s.spineZ;
        const dy = y !== undefined ? y - s.center.y : 0;
        const d2 = dx * dx + dz * dz + dy * dy * 3.5;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestIdx = idx;
        }
      }
      // Only accept the local grid hit when guaranteed closer than any slice omitted outside SLICE_GRID_PAD
      if (bestD2 <= SLICE_GRID_PAD * SLICE_GRID_PAD) {
        this.lastNearestD2 = bestD2;
        return bestIdx;
      }
    }

    let bestIdx = 0;
    let bestD2 = Infinity;
    const limit = this.isLoop ? this.slices.length - 1 : this.slices.length;
    for (let i = 0; i < limit; i++) {
      const s = this.slices[i];
      const dx = x - s.spineX;
      const dz = z - s.spineZ;
      const dy = y !== undefined ? y - s.center.y : 0;
      const d2 = dx * dx + dz * dz + dy * dy * 3.5;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestIdx = i;
      }
    }
    this.lastNearestD2 = bestD2;
    return bestIdx;
  }

  private sampleContinuousCorridor(
    x: number,
    z: number,
    y?: number
  ): {
    i0: number;
    slice: SampledSlice;
    centerX: number;
    centerY: number;
    centerZ: number;
    rightX: number;
    rightZ: number;
    canyonWidth: number;
    halfWidthSlope: number;
    centerShiftSlope: number;
    alongDist: number;
  } {
    const limit = this.isLoop ? this.slices.length - 1 : this.slices.length;
    const idx = this.findNearestSliceIndex(x, z, y);
    const s = this.slices[idx];

    if (limit < 2) {
      return {
        i0: idx,
        slice: s,
        centerX: s.center.x,
        centerY: s.center.y,
        centerZ: s.center.z,
        rightX: s.right.x,
        rightZ: s.right.z,
        canyonWidth: s.canyonWidth,
        halfWidthSlope: 0,
        centerShiftSlope: 0,
        alongDist: s.distance,
      };
    }

    const prevIdx = idx > 0 ? idx - 1 : this.isLoop ? limit - 1 : -1;
    const nextIdx = idx < limit - 1 ? idx + 1 : this.isLoop ? 0 : -1;

    const dx = x - s.spineX;
    const dz = z - s.spineZ;
    const fwdDot = dx * s.tangent.x + dz * s.tangent.z;

    let i0 = idx;
    let i1 = idx;
    if (fwdDot >= 0 && nextIdx >= 0) {
      i0 = idx;
      i1 = nextIdx;
    } else if (prevIdx >= 0) {
      i0 = prevIdx;
      i1 = idx;
    } else if (nextIdx >= 0) {
      i0 = idx;
      i1 = nextIdx;
    }

    const s0 = this.slices[i0];
    const s1 = this.slices[i1];
    const spineSegX = s1.spineX - s0.spineX;
    const spineSegZ = s1.spineZ - s0.spineZ;
    const spineSegLenSq = spineSegX * spineSegX + spineSegZ * spineSegZ;
    const t =
      spineSegLenSq > 1e-6
        ? THREE.MathUtils.clamp(
            ((x - s0.spineX) * spineSegX + (z - s0.spineZ) * spineSegZ) / spineSegLenSq,
            0,
            1
          )
        : 0;

    const centerX = lerp(s0.center.x, s1.center.x, t);
    const centerY = lerp(s0.center.y, s1.center.y, t);
    const centerZ = lerp(s0.center.z, s1.center.z, t);

    let rightX = lerp(s0.right.x, s1.right.x, t);
    let rightZ = lerp(s0.right.z, s1.right.z, t);
    const rightLen = Math.hypot(rightX, rightZ);
    if (rightLen > 1e-5) {
      rightX /= rightLen;
      rightZ /= rightLen;
    } else {
      rightX = s.right.x;
      rightZ = s.right.z;
    }

    const canyonWidth = lerp(s0.canyonWidth, s1.canyonWidth, t);
    const segX = s1.center.x - s0.center.x;
    const segZ = s1.center.z - s0.center.z;
    const fwdX = rightZ;
    const fwdZ = -rightX;
    const fwdLen = Math.abs(spineSegX * fwdX + spineSegZ * fwdZ);
    const isSharpWalled =
      s0.feature === 'precision_gate' ||
      s1.feature === 'precision_gate' ||
      s0.feature === 'chicane_apron' ||
      s1.feature === 'chicane_apron';
    const maxSlope = isSharpWalled ? 20.0 : 0.5;
    const maxShiftSlope = isSharpWalled ? 20.0 : 0.65;
    const halfWidthSlope =
      fwdLen > 1e-3
        ? THREE.MathUtils.clamp(
            ((s1.canyonWidth - s0.canyonWidth) * 0.5) / fwdLen,
            -maxSlope,
            maxSlope
          )
        : 0;
    const centerShiftSlope =
      fwdLen > 1e-3
        ? THREE.MathUtils.clamp(
            (segX * rightX + segZ * rightZ) / fwdLen,
            -maxShiftSlope,
            maxShiftSlope
          )
        : 0;
    const alongDist = lerp(s0.distance, s1.distance, t);

    return {
      i0,
      slice: t < 0.5 ? s0 : s1,
      centerX,
      centerY,
      centerZ,
      rightX,
      rightZ,
      canyonWidth,
      halfWidthSlope,
      centerShiftSlope,
      alongDist,
    };
  }

  public update(podPos: THREE.Vector3, elapsedTime: number): void {
    this.landscape?.update(podPos);
    for (let i = 0; i < this.branches.length; i++) {
      this.branches[i].update(podPos, elapsedTime);
    }
    for (let i = 0; i < this.animatedShaderMaterials.length; i++) {
      this.animatedShaderMaterials[i].uniforms.uTime.value = elapsedTime;
    }

    if (this.caveAnchors.length === 0 || this.caveLights.length === 0) return;

    const lightCount = this.caveLights.length;
    const maxDistSq = 120 * 120;
    for (let k = 0; k < lightCount; k++) {
      this.nearestLightIdx[k] = -1;
      this.nearestLightDistSq[k] = maxDistSq;
    }

    for (let i = 0; i < this.caveAnchors.length; i++) {
      const a = this.caveAnchors[i].pos;
      const dx = a.x - podPos.x;
      const dy = a.y - podPos.y;
      const dz = a.z - podPos.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= this.nearestLightDistSq[lightCount - 1]) continue;

      // Insert sorted into active pool
      let slot = lightCount - 1;
      while (slot > 0 && d2 < this.nearestLightDistSq[slot - 1]) {
        this.nearestLightDistSq[slot] = this.nearestLightDistSq[slot - 1];
        this.nearestLightIdx[slot] = this.nearestLightIdx[slot - 1];
        slot--;
      }
      this.nearestLightDistSq[slot] = d2;
      this.nearestLightIdx[slot] = i;
    }

    for (let k = 0; k < lightCount; k++) {
      const idx = this.nearestLightIdx[k];
      const light = this.caveLights[k];
      if (idx < 0) {
        light.intensity = 0;
        continue;
      }
      const anchor = this.caveAnchors[idx];
      const dist = Math.sqrt(this.nearestLightDistSq[k]);
      const fade = THREE.MathUtils.clamp(1 - dist / 120, 0, 1);
      const pulse = 1 + 0.16 * Math.sin(elapsedTime * 2.6 + idx * 1.7);
      light.position.copy(anchor.pos);
      light.color.copy(anchor.color);
      light.intensity = 15 * fade * fade * pulse;
    }
  }

  public dispose(): void {
    this.landscape?.dispose();
    for (let i = 0; i < this.branches.length; i++) {
      this.branches[i].dispose();
    }
    // Shared cached textures from BiomeTextures.ts are intentionally kept alive across map switches.
    for (let i = 0; i < this.disposableGeometries.length; i++) {
      this.disposableGeometries[i].dispose();
    }
    this.disposableGeometries.length = 0;

    for (let i = 0; i < this.disposableMaterials.length; i++) {
      this.disposableMaterials[i].dispose();
    }
    this.disposableMaterials.length = 0;

    for (let i = 0; i < this.caveLights.length; i++) {
      this.caveLights[i].dispose();
    }
    this.caveLights.length = 0;
    this.animatedShaderMaterials.length = 0;
  }

  /** @internal Shared with the builders in ./track/. */
  trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.disposableGeometries.push(geo);
    return geo;
  }

  /** @internal Shared with the builders in ./track/. */
  trackMat<T extends THREE.Material>(mat: T): T {
    this.disposableMaterials.push(mat);
    return mat;
  }

  /**
   * Solid obstacles (rocks, pillars, wreckage, hurdle walls) registered on this route only, not on
   * its fork branches. Read-only view for the AI lane analysis.
   */
  public getObstacles(): readonly Obstacle[] {
    return this.obstacles;
  }

  /** @internal Shared with the builders in ./track/. */
  registerObstacle(obs: Obstacle): void {
    const idx = this.obstacles.length;
    this.obstacles.push(obs);
    const pad = obs.radius + 6.0;
    const minX = Math.floor((obs.x - pad) / OBSTACLE_CELL_SIZE);
    const maxX = Math.floor((obs.x + pad) / OBSTACLE_CELL_SIZE);
    const minZ = Math.floor((obs.z - pad) / OBSTACLE_CELL_SIZE);
    const maxZ = Math.floor((obs.z + pad) / OBSTACLE_CELL_SIZE);
    for (let gx = minX; gx <= maxX; gx++) {
      for (let gz = minZ; gz <= maxZ; gz++) {
        const key = packCellKey(gx, gz);
        let list = this.obstacleGrid.get(key);
        if (!list) {
          list = [];
          this.obstacleGrid.set(key, list);
        }
        list.push(idx);
      }
    }
  }

  private buildSliceSpatialGrid(): void {
    const limit = this.isLoop ? this.slices.length - 1 : this.slices.length;
    for (let i = 0; i < limit; i++) {
      const s = this.slices[i];
      const shift = Math.hypot(s.center.x - s.spineX, s.center.z - s.spineZ);
      const pad = s.canyonWidth * 0.5 + shift + SLICE_GRID_PAD;
      const minX = Math.floor((s.spineX - pad) / SLICE_CELL_SIZE);
      const maxX = Math.floor((s.spineX + pad) / SLICE_CELL_SIZE);
      const minZ = Math.floor((s.spineZ - pad) / SLICE_CELL_SIZE);
      const maxZ = Math.floor((s.spineZ + pad) / SLICE_CELL_SIZE);
      for (let gx = minX; gx <= maxX; gx++) {
        for (let gz = minZ; gz <= maxZ; gz++) {
          const key = packCellKey(gx, gz);
          let list = this.sliceGrid.get(key);
          if (!list) {
            list = [];
            this.sliceGrid.set(key, list);
          }
          list.push(i);
        }
      }
    }
  }

  private initCaveLightPool(): void {
    if (this.caveAnchors.length === 0) return;
    const poolCount = Math.min(MAX_CAVE_LIGHTS, this.caveAnchors.length);
    for (let i = 0; i < poolCount; i++) {
      const pt = new THREE.PointLight(0xffffff, 0, 38, 1.4);
      pt.matrixAutoUpdate = true;
      this.caveLights.push(pt);
      this.group.add(pt);
    }
  }

  /** @internal Shared with the builders in ./track/. */
  createInstancedMesh(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    matrices: THREE.Matrix4[],
    colors?: THREE.Color[],
    castShadow = false,
    receiveShadow = false
  ): THREE.InstancedMesh | null {
    if (matrices.length === 0) return null;
    const im = new THREE.InstancedMesh(geo, mat, matrices.length);
    for (let i = 0; i < matrices.length; i++) {
      im.setMatrixAt(i, matrices[i]);
      if (colors) {
        im.setColorAt(i, colors[i]);
      }
    }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) {
      im.instanceColor.needsUpdate = true;
    }
    im.frustumCulled = false;
    im.matrixAutoUpdate = false;
    im.castShadow = castShadow;
    im.receiveShadow = receiveShadow;
    this.group.add(im);
    return im;
  }

  private interpolateStationProps(
    stations: TrackStationDef[],
    u: number
  ): StationProps {
    if (this.isLoop) {
      const n = stations.length;
      const wrappedU = ((u % 1) + 1) % 1;
      const fIdx = wrappedU * n;
      const i0 = Math.floor(fIdx) % n;
      const i1 = (i0 + 1) % n;
      const t = fIdx - Math.floor(fIdx);
      const s0 = stations[i0];
      const s1 = stations[i1];
      const active = t < 0.5 ? s0 : s1;
      return {
        canyonWidth: lerp(s0.canyonWidth, s1.canyonWidth, t),
        wallHeight: lerp(s0.wallHeight, s1.wallHeight, t),
        bankingDeg: lerp(s0.bankingDeg, s1.bankingDeg, t),
        feature: active.feature ?? 'normal',
        voidGapLengthM: active.voidGapLengthM,
        shelfOpenSide: active.shelfOpenSide,
        windDir: active.windDir,
        entryOffsetFrac: active.entryOffsetFrac,
        exitOffsetFrac: active.exitOffsetFrac,
      };
    }

    const fIdx = u * (stations.length - 1);
    const i0 = Math.min(stations.length - 1, Math.floor(fIdx));
    const i1 = Math.min(stations.length - 1, i0 + 1);
    const t = fIdx - i0;
    const s0 = stations[i0];
    const s1 = stations[i1];
    const active = t < 0.5 ? s0 : s1;

    return {
      canyonWidth: lerp(s0.canyonWidth, s1.canyonWidth, t),
      wallHeight: lerp(s0.wallHeight, s1.wallHeight, t),
      bankingDeg: lerp(s0.bankingDeg, s1.bankingDeg, t),
      feature: active.feature ?? 'normal',
      voidGapLengthM: active.voidGapLengthM,
      shelfOpenSide: active.shelfOpenSide,
      windDir: active.windDir,
      entryOffsetFrac: active.entryOffsetFrac,
      exitOffsetFrac: active.exitOffsetFrac,
    };
  }

  private buildCheckpointList(
    stations: TrackStationDef[],
    curve: THREE.CatmullRomCurve3,
    totalLen: number
  ): void {
    let cpIdx = 1;
    if (this.isLoop) {
      stations.forEach((st, idx) => {
        if (idx === 0 || !st.checkpoint) return;
        const tStation = idx / stations.length;
        const pos = curve.getPoint(tStation);
        const tangent = curve.getTangent(tStation).normalize();
        const nearSlice = this.slices[this.findNearestSliceIndex(pos.x, pos.z, pos.y)];
        this.checkpoints.push({
          index: cpIdx++,
          position: pos,
          tangent,
          canyonWidth: st.canyonWidth,
          distance: nearSlice.distance,
          isFinish: false,
        });
      });

      const fPos = curve.getPoint(0);
      const fTan = curve.getTangent(0).normalize();
      this.checkpoints.push({
        index: cpIdx,
        position: fPos,
        tangent: fTan,
        canyonWidth: stations[0].canyonWidth,
        distance: totalLen,
        isFinish: true,
      });
      return;
    }

    stations.forEach((st, idx) => {
      if (!st.checkpoint) return;
      const tStation = idx / (stations.length - 1);
      const pos = curve.getPoint(tStation);
      const tangent = curve.getTangent(tStation).normalize();
      const nearSlice = this.slices[this.findNearestSliceIndex(pos.x, pos.z, pos.y)];
      let cpName = st.checkpointName;
      let cpFeature: TrackFeature | undefined;
      for (let k = idx + 1; k < stations.length; k++) {
        const f = stations[k].feature;
        if (f && f !== 'normal') {
          cpFeature = f;
          if (!cpName) {
            cpName = getTerrainLabel(f);
          }
          break;
        }
      }
      this.checkpoints.push({
        index: cpIdx++,
        position: pos,
        tangent,
        canyonWidth: st.canyonWidth,
        distance: nearSlice.distance,
        isFinish: false,
        name: cpName,
        feature: cpFeature,
      });
    });

    // Finish gate near last station
    const finishT = (stations.length - 1.5) / (stations.length - 1);
    const fPos = curve.getPoint(finishT);
    const fTan = curve.getTangent(finishT).normalize();
    const nearFinish = this.slices[this.findNearestSliceIndex(fPos.x, fPos.z, fPos.y)];
    this.checkpoints.push({
      index: cpIdx,
      position: fPos,
      tangent: fTan,
      canyonWidth: stations[stations.length - 1].canyonWidth,
      distance: nearFinish.distance,
      isFinish: true,
    });
  }

  /** @internal Shared with the builders in ./track/. */
  createRockVariants(): THREE.BufferGeometry[] {
    return [0, 1, 2].map((variant) => {
      const geo = this.trackGeo(new THREE.DodecahedronGeometry(1, this.sculptedWalls ? 3 : 1));
      const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
      for (let v = 0; v < posAttr.count; v++) {
        const vx = posAttr.getX(v);
        const vy = posAttr.getY(v);
        const vz = posAttr.getZ(v);
        const n = this.sculptedWalls
          ? .98 + .23 * fbm2D(vx * 3.1 + variant * 17, vz * 3.1 + vy * 2.3)
          : 0.72 + hash2D(vx * 3.1 + variant * 17, vz * 3.1 + vy * 2.3) * 0.52;
        posAttr.setXYZ(v, vx * n, vy * (vy > 0 ? n * 1.15 : 0.85), vz * n);
      }
      geo.computeVertexNormals();
      return geo;
    });
  }

  private createRockBatchCollector(): {
    rockGeos: THREE.BufferGeometry[];
    batches: [THREE.Matrix4[], THREE.Matrix4[], THREE.Matrix4[]];
    colors: [THREE.Color[], THREE.Color[], THREE.Color[]];
  } {
    return {
      rockGeos: this.createRockVariants(),
      batches: [[], [], []],
      colors: [[], [], []],
    };
  }

  private sharedRockCollector: ReturnType<TrackBuilder['createRockBatchCollector']> | null = null;

  private getRockCollector(): ReturnType<TrackBuilder['createRockBatchCollector']> {
    if (!this.sharedRockCollector) {
      this.sharedRockCollector = this.createRockBatchCollector();
    }
    return this.sharedRockCollector;
  }

  /** @internal Shared with the builders in ./track/. */
  flushRockCollector(): void {
    if (!this.sharedRockCollector) return;
    const rockMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.rockKit?.weathered.map ?? null,
        normalMap: this.rockKit?.weathered.normalMap ?? null,
        flatShading: true,
        roughness: 0.93,
      })
    );
    if (this.sculptedWalls && this.biome === 'desert_geode') {
      // Strata run through the whole boulder, including across UV seams.
      rockMat.roughness = .52;
      rockMat.onBeforeCompile = shader => {
        shader.vertexShader = 'varying vec3 vMineral;\n' + shader.vertexShader.replace(
          '#include <begin_vertex>', '#include <begin_vertex>\nvMineral = position;'
        );
        shader.fragmentShader = 'varying vec3 vMineral;\n' + shader.fragmentShader.replace(
          '#include <emissivemap_fragment>', `
          #include <emissivemap_fragment>
          vec3 q = vMineral;
          float bed = q.y + .09*sin(q.z*6.+q.x*3.) + .037*sin(q.x*12.-q.z*8.);
          float vein = abs(sin(6.*bed+.07*sin(46.*q.x)));
          float seam = 1.-smoothstep(.01,.09+fwidth(vein)*.45,vein);
          diffuseColor.rgb += vec3(.019,.085,.076)*(.7+.4*q.y+.25*sin(45.*bed));
          totalEmissiveRadiance += vec3(.89,.38,.035)*seam*(.52+.44*sin(9.*bed+q.x*3.));
        `);
      };
    }
    const { rockGeos, batches, colors } = this.sharedRockCollector;
    for (let v = 0; v < 3; v++) {
      if (batches[v].length > 0) {
        this.createInstancedMesh(rockGeos[v], rockMat, batches[v], colors[v], true, true);
      }
    }
    this.sharedRockCollector = null;
  }

  /** @internal Shared with the builders in ./track/. */
  pushRockInstance(
    variant: number,
    pos: THREE.Vector3,
    rot: THREE.Euler,
    scale: THREE.Vector3,
    colorHex: number,
    shadeJitter = 0
  ): void {
    const collector = this.getRockCollector();
    this.dummyObj.position.copy(pos);
    this.dummyObj.rotation.copy(rot);
    this.dummyObj.scale.copy(scale);
    this.dummyObj.updateMatrix();
    collector.batches[variant].push(this.dummyObj.matrix.clone());

    const col = new THREE.Color(colorHex);
    if (shadeJitter !== 0) {
      col.offsetHSL(0, 0, shadeJitter);
    }
    collector.colors[variant].push(col);
  }

  /** Index of the first slice at or after track distance `dist` (searching from `from`). */
  /** @internal Shared with the builders in ./track/. */
  sliceIndexAtDistance(dist: number, from: number): number {
    let k = Math.max(0, from);
    while (k < this.slices.length - 1 && this.slices[k + 1].distance <= dist) k++;
    return k;
  }

  /** World position on a slice at lateral offset `d`, with y snapped to the built terrain. */
  /** @internal Shared with the builders in ./track/. */
  groundPointOnSlice(s: SampledSlice, d: number): THREE.Vector3 {
    const wx = s.center.x + s.right.x * d;
    const wz = s.center.z + s.right.z * d;
    const wy = this.sampleGround(wx, s.center.y + 20, wz).groundY;
    return new THREE.Vector3(wx, wy, wz);
  }

  /** @internal Shared with the builders in ./track/. */
  insertTriIntoGrid(
    grid: Map<number, Tri2D[]>,
    positions: Float32Array,
    ia: number,
    ib: number,
    ic: number
  ): void {
    const ax = positions[ia * 3];
    const ay = positions[ia * 3 + 1];
    const az = positions[ia * 3 + 2];
    const bx = positions[ib * 3];
    const by = positions[ib * 3 + 1];
    const bz = positions[ib * 3 + 2];
    const cx = positions[ic * 3];
    const cy = positions[ic * 3 + 1];
    const cz = positions[ic * 3 + 2];

    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;
    if (ny < 0) {
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }

    const tri: Tri2D = { ax, ay, az, bx, by, bz, cx, cy, cz, nx, ny, nz };
    const minX = Math.floor(Math.min(ax, bx, cx) / CELL_SIZE);
    const maxX = Math.floor(Math.max(ax, bx, cx) / CELL_SIZE);
    const minZ = Math.floor(Math.min(az, bz, cz) / CELL_SIZE);
    const maxZ = Math.floor(Math.max(az, bz, cz) / CELL_SIZE);

    for (let gx = minX; gx <= maxX; gx++) {
      for (let gz = minZ; gz <= maxZ; gz++) {
        const key = packCellKey(gx, gz);
        let list = grid.get(key);
        if (!list) {
          list = [];
          grid.set(key, list);
        }
        list.push(tri);
      }
    }
  }

  private barycentricY(x: number, z: number, t: Tri2D): number | null {
    const v0x = t.cx - t.ax;
    const v0z = t.cz - t.az;
    const v1x = t.bx - t.ax;
    const v1z = t.bz - t.az;
    const v2x = x - t.ax;
    const v2z = z - t.az;

    const dot00 = v0x * v0x + v0z * v0z;
    const dot01 = v0x * v1x + v0z * v1z;
    const dot02 = v0x * v2x + v0z * v2z;
    const dot11 = v1x * v1x + v1z * v1z;
    const dot12 = v1x * v2x + v1z * v2z;

    const denom = dot00 * dot11 - dot01 * dot01;
    if (Math.abs(denom) < 1e-8) return null;
    const inv = 1 / denom;
    const u = (dot11 * dot02 - dot01 * dot12) * inv;
    const v = (dot00 * dot12 - dot01 * dot02) * inv;

    if (u >= -0.002 && v >= -0.002 && u + v <= 1.004) {
      return t.ay + u * (t.cy - t.ay) + v * (t.by - t.ay);
    }
    return null;
  }
}
