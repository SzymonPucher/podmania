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
import { BIOME_PALETTES, getBiomeGroundTextures } from './BiomeTextures';
import { getBlenderWorldProp } from './BlenderAssets';
import { enhanceTerrainMaterial } from './track/terrainShader';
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
import { buildCanyonDressing } from './track/elements/canyonDressing';
import { buildDecorativeProps, buildFeatureProps } from './track/elements/featureProps';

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
  public readonly slices: SampledSlice[] = [];
  public readonly checkpoints: CheckpointMarkerData[] = [];
  public readonly startSlice!: SampledSlice;
  public readonly totalLength: number;
  public readonly biome: MapBiome;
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
  /** Material of the canyon ribbon, shared with the rock ribs that grow out of its walls. */
  /** @internal Shared with the builders in ./track/. */
  terrainMaterial: THREE.MeshStandardMaterial | null = null;
  /** Where the flat floor ends and the wall starts to rise, as a fraction of the half canyon width. */
  /** @internal Shared with the builders in ./track/. */
  floorEdgeFrac = 1;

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
    }
  ) {
    this.biome = map.biome ?? 'desert';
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
    if (map.forks && map.forks.length > 0) {
      this.buildForkBranches(map, map.forks);
    }
    this.killPlaneY = this.computeKillPlaneY();
    this.finishBuild();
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
    buildDecorativeProps(this);
    buildCanyonDressing(this);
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
        { prevPos: prevStation?.pos, nextPos: nextStation?.pos }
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
    const branchCount = this.branches.length;
    if (branchCount === 0) return this.sampleGroundLocal(x, y, z);
    // Split-route fork: union of all routes' ground (zero closure allocations)
    const maxSnapUp = y + 4.8;
    let best: GroundSample | null = null;
    let lowest: GroundSample | null = null;
    let fallback: GroundSample | null = null;
    let fallbackD2 = Infinity;

    for (let bi = -1; bi < branchCount; bi++) {
      const b = bi < 0 ? this : this.branches[bi];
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
    }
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

    let bestBelowY = -Infinity;
    let bestBelowTri: Tri2D | null = null;
    let lowestFallbackY = Infinity;
    let lowestFallbackTri: Tri2D | null = null;

    for (let pass = 0; pass < 2; pass++) {
      const tris = pass === 0 ? this.groundGrid.get(key) : this.rampGrid.get(key);
      if (!tris) continue;
      for (let i = 0; i < tris.length; i++) {
        const t = tris[i];
        if (x < t.minX || x > t.maxX || z < t.minZ || z > t.maxZ) continue;
        const v2x = x - t.ax;
        const v2z = z - t.az;
        const dot02 = t.v0x * v2x + t.v0z * v2z;
        const dot12 = t.v1x * v2x + t.v1z * v2z;
        const u = (t.dot11 * dot02 - t.dot01 * dot12) * t.invDenom;
        if (u < -0.002) continue;
        const v = (t.dot00 * dot12 - t.dot01 * dot02) * t.invDenom;
        if (v < -0.002 || u + v > 1.004) continue;
        const yHit = t.ay + u * t.dyC + v * t.dyB;
        if (yHit <= maxSnapUp) {
          if (yHit > bestBelowY) {
            bestBelowY = yHit;
            bestBelowTri = t;
          }
        } else if (yHit < lowestFallbackY) {
          lowestFallbackY = yHit;
          lowestFallbackTri = t;
        }
      }
    }

    if (bestBelowTri !== null) {
      const tri = bestBelowTri as Tri2D;
      return {
        groundY: bestBelowY,
        normal: new THREE.Vector3(tri.nx, tri.ny, tri.nz),
        found: true,
      };
    }
    if (lowestFallbackTri !== null) {
      const tri = lowestFallbackTri as Tri2D;
      return {
        groundY: lowestFallbackY,
        normal: new THREE.Vector3(tri.nx, tri.ny, tri.nz),
        found: true,
      };
    }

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

    if (!openDropEdge && Math.abs(lateralDist) > maxOffset) {
      const sign = Math.sign(lateralDist) || 1;
      const excess = Math.abs(lateralDist) - maxOffset;

      // Compute outward wall normal (pointing into wall), including width tapers & curved-centerline shifts
      const fwdX = corridor.rightZ;
      const fwdZ = -corridor.rightX;
      const edgeSlope = corridor.halfWidthSlope + sign * corridor.centerShiftSlope;
      let outX = corridor.rightX * sign - fwdX * edgeSlope;
      let outZ = corridor.rightZ * sign - fwdZ * edgeSlope;
      const outLen = Math.hypot(outX, outZ);
      if (outLen > 1e-5) {
        outX /= outLen;
        outZ /= outLen;
      } else {
        outX = corridor.rightX * sign;
        outZ = corridor.rightZ * sign;
      }

      // Push pod smoothly out along the true inward wall normal (prevents sideways squeezing on steep closing cliffs)
      const pushDist = excess * Math.abs(outX * corridor.rightX + outZ * corridor.rightZ);

      // The hitbox is only as tall as the visible wall face: a body above the wall top flies over
      // it, and one already well past the face (it came over the top) is outside the canyon.
      const wallTopY = sign < 0 ? slice.wallTopL : slice.wallTopR;
      const overWallTop = wallTopY !== undefined && pos.y - WALL_HITBOX_UNDERSIDE_M > wallTopY;
      const outsideCanyon = pushDist > (options?.wallSlabDepthM ?? WALL_HITBOX_SLAB_DEPTH_M);
      const touchesWall = !overWallTop && !outsideCanyon;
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
        const dx = x - s.center.x;
        const dz = z - s.center.z;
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
      const dx = x - s.center.x;
      const dz = z - s.center.z;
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

    const dx = x - s.center.x;
    const dz = z - s.center.z;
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
    const segX = s1.center.x - s0.center.x;
    const segZ = s1.center.z - s0.center.z;
    const segLenSq = segX * segX + segZ * segZ;
    const t =
      segLenSq > 1e-6
        ? THREE.MathUtils.clamp(
            ((x - s0.center.x) * segX + (z - s0.center.z) * segZ) / segLenSq,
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
    const segLen = Math.sqrt(segLenSq);
    const maxSlope =
      s0.feature === 'precision_gate' || s1.feature === 'precision_gate' ? 8.0 : 0.5;
    const halfWidthSlope =
      segLen > 1e-3
        ? THREE.MathUtils.clamp(
            ((s1.canyonWidth - s0.canyonWidth) * 0.5) / segLen,
            -maxSlope,
            maxSlope
          )
        : 0;
    const centerShiftSlope =
      segLen > 1e-3
        ? THREE.MathUtils.clamp((segX * rightX + segZ * rightZ) / segLen, -0.65, 0.65)
        : 0;
    const alongDist = lerp(s0.distance, s1.distance, t);

    return {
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
      const pad = s.canyonWidth * 0.5 + SLICE_GRID_PAD;
      const minX = Math.floor((s.center.x - pad) / SLICE_CELL_SIZE);
      const maxX = Math.floor((s.center.x + pad) / SLICE_CELL_SIZE);
      const minZ = Math.floor((s.center.z - pad) / SLICE_CELL_SIZE);
      const maxZ = Math.floor((s.center.z + pad) / SLICE_CELL_SIZE);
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

  /**
   * @internal Adds small dressing that is drawn only near the camera. Farther away it would cover a pixel
   * or two, while its draw calls would still cost frame time.
   */
  addNearDetail(mesh: THREE.Mesh, bounds: THREE.Sphere, maxDistanceM: number): void {
    const lod = new THREE.LOD();
    lod.position.copy(bounds.center);
    lod.matrixAutoUpdate = false;
    lod.updateMatrix();
    mesh.position.copy(bounds.center).negate();
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    lod.addLevel(mesh, 0);
    lod.addLevel(new THREE.Object3D(), maxDistanceM + bounds.radius);
    this.group.add(lod);
  }

  /** @internal Shared with the builders in ./track/. */
  createInstancedMesh(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    matrices: THREE.Matrix4[],
    colors?: THREE.Color[],
    castShadow = false,
    receiveShadow = false,
    maxDistanceM = 0
  ): THREE.InstancedMesh | null {
    if (matrices.length === 0) return null;
    if (!geo.boundingBox) geo.computeBoundingBox();

    const buildBucketMesh = (
      bMatrices: THREE.Matrix4[],
      bColors: THREE.Color[] | undefined
    ): THREE.InstancedMesh => {
      const im = new THREE.InstancedMesh(geo, mat, bMatrices.length);
      for (let i = 0; i < bMatrices.length; i++) {
        im.setMatrixAt(i, bMatrices[i]);
        if (bColors) {
          im.setColorAt(i, bColors[i]);
        }
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) {
        im.instanceColor.needsUpdate = true;
      }
      im.computeBoundingBox();
      if (im.boundingBox && !im.boundingBox.isEmpty()) {
        im.boundingSphere = im.boundingBox.getBoundingSphere(new THREE.Sphere());
        im.frustumCulled = true;
      } else {
        im.frustumCulled = false;
      }
      im.matrixAutoUpdate = false;
      im.castShadow = castShadow;
      im.receiveShadow = receiveShadow;
      if (maxDistanceM > 0 && im.boundingSphere) {
        this.addNearDetail(im, im.boundingSphere, maxDistanceM);
      } else {
        this.group.add(im);
      }
      return im;
    };

    // Spatially bucket large or shadow-casting instance sets so Three.js frustum-culls
    // distant buckets out of both the tight sun shadow frustum and the main camera frustum.
    if (matrices.length <= 20) {
      return buildBucketMesh(matrices, colors);
    }

    // Large scenery uses big cells to save draw calls; near-only detail uses small ones to drop out early.
    const cellSize = castShadow ? 220 : maxDistanceM > 0 ? 320 : 900;
    const buckets = new Map<number, { mats: THREE.Matrix4[]; cols?: THREE.Color[] }>();
    for (let i = 0; i < matrices.length; i++) {
      const m = matrices[i];
      const e = m.elements;
      const gx = Math.floor(e[12] / cellSize);
      const gz = Math.floor(e[14] / cellSize);
      const key = packCellKey(gx, gz);
      let b = buckets.get(key);
      if (!b) {
        b = { mats: [], cols: colors ? [] : undefined };
        buckets.set(key, b);
      }
      b.mats.push(m);
      if (colors && b.cols) {
        b.cols.push(colors[i]);
      }
    }

    if (buckets.size <= 1) {
      return buildBucketMesh(matrices, colors);
    }

    let firstMesh: THREE.InstancedMesh | null = null;
    for (const b of buckets.values()) {
      const im = buildBucketMesh(b.mats, b.cols);
      if (!firstMesh) firstMesh = im;
    }
    return firstMesh;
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
    const b0 = getBlenderWorldProp('rock_0');
    const b1 = getBlenderWorldProp('rock_1');
    const b2 = getBlenderWorldProp('rock_2');
    if (b0 && b1 && b2) {
      return [b0, b1, b2];
    }
    return [0, 1, 2].map((variant) => {
      const geo = this.trackGeo(new THREE.DodecahedronGeometry(1, 1));
      const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
      for (let v = 0; v < posAttr.count; v++) {
        const vx = posAttr.getX(v);
        const vy = posAttr.getY(v);
        const vz = posAttr.getZ(v);
        const n = 0.72 + hash2D(vx * 3.1 + variant * 17, vz * 3.1 + vy * 2.3) * 0.52;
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
    const pal = BIOME_PALETTES[this.biome];
    const groundTex = getBiomeGroundTextures(this.biome);
    const { rockGeos, batches, colors } = this.sharedRockCollector;
    const hasVertexAO = Boolean(rockGeos[0]?.getAttribute('color'));
    const rockMat = this.trackMat(
      enhanceTerrainMaterial(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          vertexColors: hasVertexAO,
          map: groundTex.map,
          roughnessMap: groundTex.roughnessMap,
          normalMap: groundTex.normalMap,
          normalScale: new THREE.Vector2(pal.normalScale * 0.9, pal.normalScale * 0.9),
          flatShading: true,
          roughness: pal.roughness,
          metalness: pal.metalness,
        }),
        this.biome
      )
    );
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

    const v0x = cx - ax;
    const v0z = cz - az;
    const v1x = bx - ax;
    const v1z = bz - az;
    const dot00 = v0x * v0x + v0z * v0z;
    const dot01 = v0x * v1x + v0z * v1z;
    const dot11 = v1x * v1x + v1z * v1z;
    const denom = dot00 * dot11 - dot01 * dot01;
    if (Math.abs(denom) < 1e-8) return;

    const minXVal = Math.min(ax, bx, cx);
    const maxXVal = Math.max(ax, bx, cx);
    const minZVal = Math.min(az, bz, cz);
    const maxZVal = Math.max(az, bz, cz);

    const tri: Tri2D = {
      ax,
      ay,
      az,
      v0x,
      v0z,
      v1x,
      v1z,
      dyC: cy - ay,
      dyB: by - ay,
      dot00,
      dot01,
      dot11,
      invDenom: 1 / denom,
      minX: minXVal - 0.05,
      maxX: maxXVal + 0.05,
      minZ: minZVal - 0.05,
      maxZ: maxZVal + 0.05,
      nx,
      ny,
      nz,
    };
    const minX = Math.floor(minXVal / CELL_SIZE);
    const maxX = Math.floor(maxXVal / CELL_SIZE);
    const minZ = Math.floor(minZVal / CELL_SIZE);
    const maxZ = Math.floor(maxZVal / CELL_SIZE);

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
    if (x < t.minX || x > t.maxX || z < t.minZ || z > t.maxZ) return null;
    const v2x = x - t.ax;
    const v2z = z - t.az;
    const dot02 = t.v0x * v2x + t.v0z * v2z;
    const dot12 = t.v1x * v2x + t.v1z * v2z;
    const u = (t.dot11 * dot02 - t.dot01 * dot12) * t.invDenom;
    if (u < -0.002) return null;
    const v = (t.dot00 * dot12 - t.dot01 * dot02) * t.invDenom;
    if (v < -0.002 || u + v > 1.004) return null;
    return t.ay + u * t.dyC + v * t.dyB;
  }
}
