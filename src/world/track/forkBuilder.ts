import * as THREE from 'three';
import { getForkRouteColor } from '../../pod/PodConfig';
import { BIOME_PALETTES, getFloatingRockTextures } from '../BiomeTextures';
import { getBlenderTrackSetpiece } from '../BlenderAssets';
import type { TrackBuilder } from '../TrackBuilder';
import { smooth01 } from './trackMath';
import { FORK_MAX_GAP_M, FORK_WALL_REACH_M } from './featureShapes';
import { pushPylonInstance } from './elements/featureProps';

/**
 * Split-route forks: pairing the two routes, the rock island between them, its chasm floor and
 * the colour-coded entrance/merge pylons.
 */

/**
 * Marks every slice that runs alongside `other` with the side facing it and the gap between
 * the two floors, so the walls between the routes form one rock island instead of two
 * canyon walls cutting through each other's floor.
 */
export function markForkPartner(
  ctx: TrackBuilder,
  other: TrackBuilder,
  defaultSign: number,
  distMin?: number,
  distMax?: number
): void {
  const os = other.slices;
  const isBranch = ctx.parentTrack !== null;
  for (const s of ctx.slices) {
    if (distMin !== undefined && (s.distance < distMin || s.distance > distMax!)) continue;
    const best = other.findNearestSliceIndex(s.center.x, s.center.z);
    const o = os[best];
    const dx = o.center.x - s.center.x;
    const dz = o.center.z - s.center.z;
    const bestD2 = dx * dx + dz * dz;
    const along = (s.center.x - o.center.x) * o.tangent.x + (s.center.z - o.center.z) * o.tangent.z;
    // On main track, allow a generous 35m buffer before the split and after the merge so
    // approaching/departing walls open smoothly into the Y-junction without overhanging the branch.
    if (!isBranch && ((best === 0 && along < -35) || (best === os.length - 1 && along > 35))) {
      continue;
    }
    const lat = dx * s.right.x + dz * s.right.z;
    const dist = Math.sqrt(bestD2);
    const gap = dist - (s.canyonWidth + o.canyonWidth) * 0.5;
    if (gap > FORK_MAX_GAP_M) continue;
    if (s.forkGap === undefined || gap < s.forkGap) {
      s.forkGap = gap;
      s.forkInnerSign = Math.abs(lat) > 3.0 ? Math.sign(lat) : defaultSign;
      s.forkPartner = other;
    }
  }
}

/**
 * How far each island-side wall reaches: to the middle of the island so the two routes'
 * rock tops meet, but never over the partner route's drivable floor or another stretch of
 * the same route (e.g. switchbacks).
 */
export function computeForkReach(ctx: TrackBuilder): void {
  const rawReach = new Float32Array(ctx.slices.length);
  for (let i = 0; i < ctx.slices.length; i++) {
    const s = ctx.slices[i];
    if (s.forkInnerSign === undefined || !s.forkPartner) continue;
    const partner = s.forkPartner;
    const halfW = s.canyonWidth * 0.5;
    if ((s.forkGap ?? 0) <= 0.5) {
      s.forkReach = 0;
      rawReach[i] = 0;
      continue;
    }
    const isReachClear = (r: number): boolean => {
      const px = s.center.x + s.right.x * s.forkInnerSign! * (halfW + r);
      const pz = s.center.z + s.right.z * s.forkInnerSign! * (halfW + r);
      const pj = partner.findNearestSliceIndex(px, pz, s.center.y);
      const ps = partner.slices[pj];
      const dx = px - ps.center.x;
      const dz = pz - ps.center.z;
      const alongP = dx * ps.tangent.x + dz * ps.tangent.z;
      const latP = Math.abs(dx * ps.right.x + dz * ps.right.z);
      const distP = Math.hypot(dx, dz);
      const clearP = Math.abs(alongP) <= 10 ? latP - ps.canyonWidth * 0.5 : distP - ps.canyonWidth * 0.5;
      if (clearP < 4.0) return false;
      if (r > FORK_WALL_REACH_M) {
        const j = ctx.findNearestSliceIndex(px, pz, s.center.y);
        if (Math.abs(j - i) > 12) {
          const o = ctx.slices[j];
          if (Math.hypot(o.center.x - px, o.center.z - pz) - o.canyonWidth * 0.5 < 40) return false;
        }
      }
      return true;
    };

    // Coarse-to-fine scan (step 8 then exact step 1) — identical result, ~6x faster
    let coarseMax = 0;
    for (let r = 8; r <= FORK_MAX_GAP_M; r += 8) {
      if (!isReachClear(r)) break;
      coarseMax = r;
    }
    let reach = coarseMax;
    const fineLimit = Math.min(FORK_MAX_GAP_M, coarseMax + 7);
    for (let r = coarseMax + 1; r <= fineLimit; r += 1) {
      if (!isReachClear(r)) break;
      reach = r;
    }
    rawReach[i] = reach;
    s.forkReach = reach;
  }

  // Smooth island-side wall reach over neighboring separated slices so the rock wedge prow tapers cleanly
  for (let i = 0; i < ctx.slices.length; i++) {
    const s = ctx.slices[i];
    if (s.forkInnerSign === undefined || (s.forkGap ?? 0) <= 0.5) continue;
    let sum = 0;
    let cnt = 0;
    for (let k = Math.max(0, i - 2); k <= Math.min(ctx.slices.length - 1, i + 2); k++) {
      if (ctx.slices[k].forkInnerSign !== undefined) {
        sum += rawReach[k];
        cnt++;
      }
    }
    if (cnt > 0) {
      s.forkReach = Math.min(rawReach[i], sum / cnt);
    }
  }
}

/**
 * Computes lateral clearance from a world-space point (wx, wy, wz) to a partner route's drivable
 * floor corridor, or null if the point is longitudinally past the partner's open endpoints.
 */
export function getPartnerFloorClearance(
  ctx: TrackBuilder,
  wx: number,
  wy: number,
  wz: number,
  partner: TrackBuilder
): { clearance: number; floorY: number; halfW: number; lat: number } | null {
  const pj = partner.findNearestSliceIndex(wx, wz, wy);
  const ps = partner.slices[pj];
  const dx = wx - ps.center.x;
  const dz = wz - ps.center.z;
  const along = dx * ps.tangent.x + dz * ps.tangent.z;
  if (Math.abs(along) > Math.max(9, ctx.sliceStepM * 2.2)) return null;
  const dLat = dx * ps.right.x + dz * ps.right.z;
  const lat = Math.abs(dLat);
  const halfW = ps.canyonWidth * 0.5;
  const floorY = ps.center.y + dLat * Math.tan(ps.bankingRad) + (ps.stepOffset ?? 0);
  return { clearance: lat - halfW, floorY, halfW, lat };
}

/** True if (x, y, z) sits inside (or within `margin` meters of) any fork partner's drivable floor. */
export function isPointInsidePartnerFloor(ctx: TrackBuilder, x: number, y: number, z: number, margin: number): boolean {
  if (ctx.parentTrack) {
    const info = getPartnerFloorClearance(ctx, x, y, z, ctx.parentTrack);
    return Boolean(info && info.clearance < margin);
  }
  for (let i = 0; i < ctx.branches.length; i++) {
    const info = getPartnerFloorClearance(ctx, x, y, z, ctx.branches[i]);
    if (info && info.clearance < margin) return true;
  }
  return false;
}

/**
 * Visual-only floor deep inside the island between two routes, so looking across the island
 * shows a deep chasm instead of open sky. Not part of the ground collision.
 */
export function buildForkChasmFloor(ctx: TrackBuilder): void {
  const positions: number[] = [];
  const uvs: number[] = [];
  for (const branch of ctx.branches) {
    const pts: { a: THREE.Vector3; b: THREE.Vector3 }[] = [];
    let minY = Infinity;
    for (const s of ctx.slices) {
      if (s.forkInnerSign === undefined || (s.forkGap ?? 0) < 4) continue;
      const bi = branch.findNearestSliceIndex(s.center.x, s.center.z);
      const o = branch.slices[bi];
      if (o.forkInnerSign === undefined) continue;
      const sideA = s.canyonWidth * 0.5 + (s.forkReach ?? 0) * 0.7;
      const sideB = o.canyonWidth * 0.5 + (o.forkReach ?? 0) * 0.7;
      pts.push({
        a: new THREE.Vector3(
          s.center.x + s.right.x * s.forkInnerSign * sideA,
          0,
          s.center.z + s.right.z * s.forkInnerSign * sideA
        ),
        b: new THREE.Vector3(
          o.center.x + o.right.x * o.forkInnerSign * sideB,
          0,
          o.center.z + o.right.z * o.forkInnerSign * sideB
        ),
      });
      minY = Math.min(minY, s.center.y, o.center.y);
    }
    if (pts.length < 2) continue;
    const y = minY - 46;
    const pushV = (p: THREE.Vector3): void => {
      positions.push(p.x, y, p.z);
      uvs.push(p.x / 20, p.z / 20);
    };
    for (let k = 0; k < pts.length - 1; k += 1) {
      const p0 = pts[k];
      const p1 = pts[k + 1];
      pushV(p0.a);
      pushV(p1.a);
      pushV(p0.b);
      pushV(p0.b);
      pushV(p1.a);
      pushV(p1.b);
    }
  }
  if (positions.length === 0) return;
  const geo = ctx.trackGeo(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  const pal = BIOME_PALETTES[ctx.biome];
  const rockTex = getFloatingRockTextures();
  const mat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(pal.caveDark).lerp(new THREE.Color(pal.terra), 0.35),
      map: rockTex.map,
      roughnessMap: rockTex.roughnessMap,
      normalMap: rockTex.normalMap,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughness: 0.95,
      metalness: 0.05,
      side: THREE.DoubleSide,
    })
  );
  ctx.group.add(new THREE.Mesh(geo, mat));
}

/** Returns the highest built terrain vertex Y within `radius` meters of (x, z), or `fallbackY`. */
export function sampleTerrainMaxY(ctx: TrackBuilder, x: number, z: number, radius: number, fallbackY: number): number {
  const pos = ctx.terrainMeshPositions;
  if (!pos || ctx.slices.length === 0) return fallbackY;
  const cols = Math.round(pos.length / (ctx.slices.length * 3));
  if (cols <= 0) return fallbackY;
  const nearIdx = ctx.findNearestSliceIndex(x, z);
  const rowSpan = Math.max(12, Math.ceil((radius + 80) / Math.max(1, ctx.sliceStepM)));
  const rMin = Math.max(0, nearIdx - rowSpan);
  const rMax = Math.min(ctx.slices.length - 1, nearIdx + rowSpan);
  const r2 = radius * radius;
  let maxY = fallbackY;
  const startFloat = rMin * cols * 3;
  const endFloat = Math.min(pos.length, (rMax + 1) * cols * 3);
  for (let i = startFloat; i < endFloat; i += 3) {
    const dx = pos[i] - x;
    const dz = pos[i + 2] - z;
    if (dx * dx + dz * dz <= r2 && pos[i + 1] > maxY) {
      maxY = pos[i + 1];
    }
  }
  return maxY;
}

/**
 * Custom visual framing for split-route fork entrances and exits:
 * - Color-tinted outer-wall approach & divergence pylons (tinted in each route's pod-mod color)
 *   that NEVER enter the partner route's drivable track.
 * - Inner rock-island prow pylons placed ONLY once the routes have cleanly separated (walking
 *   forward along the island wedge, never backward through the fork mouth).
 * - Hero glowing splitter totem on the leading rock prow between the two diverging lanes.
 * - Painted glowing outer-edge route guide strips along each fork entrance mouth.
 * - Clean outer-wall merge-guide pylons framing every fork exit.
 */
export function buildForkPylons(ctx: TrackBuilder): void {
  const groups = new Map<string, THREE.Matrix4[]>();
  const caps = new Map<string, THREE.Matrix4[]>();
  const splitterBaseMats: THREE.Matrix4[] = [];
  const splitterChevronGroups = new Map<string, THREE.Matrix4[]>();

  const pushSplitterChevron = (color: string, mat: THREE.Matrix4): void => {
    let arr = splitterChevronGroups.get(color);
    if (!arr) {
      arr = [];
      splitterChevronGroups.set(color, arr);
    }
    arr.push(mat);
  };

  const ensureColorGroup = (color: string): { baseOut: THREE.Matrix4[]; capOut: THREE.Matrix4[] } => {
    if (!groups.has(color)) {
      groups.set(color, []);
      caps.set(color, []);
    }
    return { baseOut: groups.get(color)!, capOut: caps.get(color)! };
  };

  const isClearOfTrack = (
    route: TrackBuilder,
    x: number,
    y: number,
    z: number,
    margin: number
  ): boolean => {
    const info = getPartnerFloorClearance(ctx, x, y, z, route);
    return !(info && info.clearance < margin);
  };

  const tryPushForkPylon = (
    x: number,
    y: number,
    z: number,
    height: number,
    yaw: number,
    color: string,
    partner: TrackBuilder,
    partnerMargin: number
  ): void => {
    if (!isClearOfTrack(partner, x, y, z, partnerMargin)) return;
    const { baseOut, capOut } = ensureColorGroup(color);
    const g = ctx.sampleGround(x, y + 8, z);
    pushPylonInstance(ctx, x, g.groundY, z, height, yaw, baseOut, capOut);
  };

  const mergeColor = '#f8fafc';

  /**
   * Merge-guide pylons on one route's outer wall around its merge point, plus inner rock-tail
   * pylons while the routes are still cleanly separated before the merge.
   */
  const placeMergePylons = (
    route: TrackBuilder,
    mergeIdx: number,
    minIdx: number,
    maxIdx: number,
    outerSign: number,
    innerSign: number,
    partner: TrackBuilder
  ): void => {
    for (let idx = Math.max(minIdx, mergeIdx - 12); idx <= maxIdx; idx += 4) {
      const s = route.slices[idx];
      const yaw = Math.atan2(s.tangent.x, s.tangent.z);
      const off = outerSign * (s.canyonWidth * 0.5 - 0.9);
      tryPushForkPylon(
        s.center.x + s.right.x * off,
        s.center.y,
        s.center.z + s.right.z * off,
        3.6,
        yaw,
        mergeColor,
        partner,
        1.8
      );
    }
    for (let step = 0; step < 3; step++) {
      const idx = mergeIdx - 2 - step * 4;
      if (idx < minIdx) break;
      const s = route.slices[idx];
      if ((s.forkGap ?? 0) < 5.5) continue;
      const yaw = Math.atan2(s.tangent.x, s.tangent.z);
      const off = innerSign * (s.canyonWidth * 0.5 - 0.9);
      tryPushForkPylon(
        s.center.x + s.right.x * off,
        s.center.y,
        s.center.z + s.right.z * off,
        3.4,
        yaw,
        mergeColor,
        partner,
        2.2
      );
    }
  };

  const buildMouthGuideStrip = (
    route: TrackBuilder,
    startIdx: number,
    endIdx: number,
    outerSide: number,
    colorHex: string,
    partner: TrackBuilder
  ): void => {
    const a = Math.max(1, startIdx);
    const b = Math.min(route.slices.length - 2, endIdx);
    if (b - a < 2) return;
    const stripPos: number[] = [];
    const stripCol: number[] = [];
    const stripIdx: number[] = [];
    const c = new THREE.Color(colorHex);
    const stripW = 1.45;
    let vCount = 0;
    for (let i = a; i <= b; i++) {
      const s = route.slices[i];
      const halfW = s.canyonWidth * 0.5;
      const dOuter = outerSide * (halfW - 0.55);
      const dInner = outerSide * (halfW - 0.55 - stripW);
      const cx = s.center.x + s.right.x * ((dOuter + dInner) * 0.5);
      const cz = s.center.z + s.right.z * ((dOuter + dInner) * 0.5);
      // Never draw guide strips across the partner's drivable track
      if (!isClearOfTrack(partner, cx, s.center.y, cz, 0.2)) continue;
      const tFade = Math.min(smooth01((i - a) / 3), smooth01((b - i) / 3));
      const d0 = Math.min(dInner, dOuter);
      const d1 = Math.max(dInner, dOuter);
      for (const d of [d0, d1]) {
        const x = s.center.x + s.right.x * d;
        const z = s.center.z + s.right.z * d;
        const g = ctx.sampleGround(x, s.center.y + 6, z);
        stripPos.push(x, g.groundY + 0.14, z);
        stripCol.push(c.r * tFade, c.g * tFade, c.b * tFade);
      }
      if (vCount >= 2) {
        stripIdx.push(vCount - 2, vCount - 1, vCount, vCount - 1, vCount + 1, vCount);
      }
      vCount += 2;
    }
    if (stripIdx.length === 0) return;
    const geo = ctx.trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(stripPos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(stripCol, 3));
    geo.setIndex(stripIdx);
    geo.computeVertexNormals();
    const mat = ctx.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -6,
      })
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 2;
    ctx.group.add(mesh);
  };

  for (const branch of ctx.branches) {
    const fork = branch.forkDef!;
    const mainColor = getForkRouteColor(fork.mainFavors);
    const branchColor = getForkRouteColor(fork.branchFavors);
    const mainPylonH = fork.mainFavors === 'risky' ? 4.8 : 4.2;
    const branchPylonH = fork.branchFavors === 'risky' ? 4.8 : 4.2;

    // Identify the main-track slice range belonging to this specific branch
    const mainIndices: number[] = [];
    for (let i = 0; i < ctx.slices.length; i++) {
      if (ctx.slices[i].forkPartner === branch) {
        mainIndices.push(i);
      }
    }
    if (mainIndices.length < 4 || branch.slices.length < 4) continue;

    const mainStart = mainIndices[0];
    const mainEnd = mainIndices[mainIndices.length - 1];

    // Find first & last separated slices on both routes
    let mainSplitIdx = -1;
    let mainMergeIdx = -1;
    for (let i = mainStart; i <= mainEnd; i++) {
      if ((ctx.slices[i].forkGap ?? -1) > 3.5) {
        if (mainSplitIdx < 0) mainSplitIdx = i;
        mainMergeIdx = i;
      }
    }
    let brSplitIdx = -1;
    let brMergeIdx = -1;
    for (let i = 0; i < branch.slices.length; i++) {
      if ((branch.slices[i].forkGap ?? -1) > 3.5) {
        if (brSplitIdx < 0) brSplitIdx = i;
        brMergeIdx = i;
      }
    }

    const mainInnerSign = ctx.slices[Math.floor((mainStart + mainEnd) * 0.5)].forkInnerSign ?? 1;
    const brInnerSign = branch.slices[Math.floor(branch.slices.length * 0.5)].forkInnerSign ?? -mainInnerSign;
    const mainOuterSign = -mainInnerSign;
    const brOuterSign = -brInnerSign;

    // 1. ENTRANCE — Outer-wall approach & route-colored pylons + floor guide strips
    // Place approach pylons & guide strips on BOTH outer walls of the main approach straight
    // before the split (mainColor on mainOuterSign, branchColor on brOuterSign) so both routes
    // are equally visible from afar before the branch curves behind the canyon wall.
    if (mainSplitIdx >= 0) {
      const mFrom = Math.max(2, mainSplitIdx - 12);
      const mTo = Math.min(ctx.slices.length - 3, mainSplitIdx + 18);
      buildMouthGuideStrip(ctx, mFrom, mTo, mainOuterSign, mainColor, branch);
      buildMouthGuideStrip(ctx, mFrom, Math.min(ctx.slices.length - 3, mainSplitIdx + 2), brOuterSign, branchColor, branch);
      for (let idx = mFrom; idx <= mTo; idx += 4) {
        const s = ctx.slices[idx];
        const yaw = Math.atan2(s.tangent.x, s.tangent.z);
        const off = mainOuterSign * (s.canyonWidth * 0.5 - 0.9);
        tryPushForkPylon(
          s.center.x + s.right.x * off,
          s.center.y,
          s.center.z + s.right.z * off,
          mainPylonH,
          yaw,
          mainColor,
          branch,
          1.8
        );
        // On the pre-split approach straight, also place branch-colored pylons along the opposite outer wall
        if (idx <= mainSplitIdx && (s.forkGap ?? 0) < 3.5) {
          const brAppOff = brOuterSign * (s.canyonWidth * 0.5 - 0.9);
          const bx = s.center.x + s.right.x * brAppOff;
          const bz = s.center.z + s.right.z * brAppOff;
          const { baseOut, capOut } = ensureColorGroup(branchColor);
          const g = ctx.sampleGround(bx, s.center.y + 8, bz);
          pushPylonInstance(ctx, bx, g.groundY, bz, branchPylonH, yaw, baseOut, capOut);
        }
      }
      // Inner rock-prow pylons ONLY once cleanly separated (walking FORWARD into main route)
      for (let step = 0; step < 4; step++) {
        const idx = mainSplitIdx + 2 + step * 4;
        if (idx > mainEnd) break;
        const s = ctx.slices[idx];
        if ((s.forkGap ?? 0) < 5.5) continue;
        const yaw = Math.atan2(s.tangent.x, s.tangent.z);
        const off = mainInnerSign * (s.canyonWidth * 0.5 - 0.9);
        tryPushForkPylon(
          s.center.x + s.right.x * off,
          s.center.y,
          s.center.z + s.right.z * off,
          3.8,
          yaw,
          mainColor,
          branch,
          2.2
        );
      }
    }

    if (brSplitIdx >= 0) {
      const bFrom = Math.max(1, brSplitIdx - 8);
      const bTo = Math.min(branch.slices.length - 3, brSplitIdx + 18);
      buildMouthGuideStrip(branch, bFrom, bTo, brOuterSign, branchColor, ctx);
      for (let idx = bFrom; idx <= bTo; idx += 4) {
        const s = branch.slices[idx];
        const yaw = Math.atan2(s.tangent.x, s.tangent.z);
        const off = brOuterSign * (s.canyonWidth * 0.5 - 0.9);
        tryPushForkPylon(
          s.center.x + s.right.x * off,
          s.center.y,
          s.center.z + s.right.z * off,
          branchPylonH,
          yaw,
          branchColor,
          ctx,
          1.8
        );
      }
      // Inner rock-prow pylons ONLY once cleanly separated (walking FORWARD into branch route)
      for (let step = 0; step < 4; step++) {
        const idx = brSplitIdx + 2 + step * 4;
        if (idx >= branch.slices.length - 2) break;
        const s = branch.slices[idx];
        if ((s.forkGap ?? 0) < 5.5) continue;
        const yaw = Math.atan2(s.tangent.x, s.tangent.z);
        const off = brInnerSign * (s.canyonWidth * 0.5 - 0.9);
        tryPushForkPylon(
          s.center.x + s.right.x * off,
          s.center.y,
          s.center.z + s.right.z * off,
          3.8,
          yaw,
          branchColor,
          ctx,
          2.2
        );
      }

      // Hero bifurcation splitter beacon standing proudly on the leading rock island prow:
      // scan forward until the midpoint between both inner floor edges has clean >=2.2m clearance from both lanes
      for (let idx = brSplitIdx; idx < Math.min(branch.slices.length - 2, brSplitIdx + 36); idx++) {
        if ((branch.slices[idx].forkGap ?? 0) < 6.0) continue;
        const bs = branch.slices[idx];
        const ms = ctx.slices[ctx.findNearestSliceIndex(bs.center.x, bs.center.z, bs.center.y)];
        const bEdgeX = bs.center.x + bs.right.x * brInnerSign * (bs.canyonWidth * 0.5);
        const bEdgeZ = bs.center.z + bs.right.z * brInnerSign * (bs.canyonWidth * 0.5);
        const mEdgeX = ms.center.x + ms.right.x * mainInnerSign * (ms.canyonWidth * 0.5);
        const mEdgeZ = ms.center.z + ms.right.z * mainInnerSign * (ms.canyonWidth * 0.5);
        const px = (bEdgeX + mEdgeX) * 0.5;
        const pz = (bEdgeZ + mEdgeZ) * 0.5;
        const py = (bs.center.y + ms.center.y) * 0.5;
        if (!isClearOfTrack(ctx, px, py, pz, 2.2) || !isClearOfTrack(branch, px, py, pz, 2.2)) {
          continue;
        }
        const avgTanX = bs.tangent.x + ms.tangent.x;
        const avgTanZ = bs.tangent.z + ms.tangent.z;
        const yaw = Math.atan2(avgTanX, avgTanZ);
        // Measure the exact built rock-prow peak Y from both main & branch terrain meshes
        // so the splitter beacon always towers cleanly above the dividing rock ridge!
        const rockPeakY = Math.max(
          sampleTerrainMaxY(ctx, px, pz, 6.0, py),
          sampleTerrainMaxY(branch, px, pz, 6.0, py)
        );
        const topY = Math.max(py + 10.5, rockPeakY + 5.2);
        const baseH = Math.max(8.0, topY - py);
        ctx.dummyObj.position.set(px, py + baseH * 0.5, pz);
        ctx.dummyObj.rotation.set(0, yaw, 0);
        ctx.dummyObj.scale.set(1.3, baseH, 1.3);
        ctx.dummyObj.updateMatrix();
        splitterBaseMats.push(ctx.dummyObj.matrix.clone());

        // Twin angled luminous chevron arms pointing toward each route, tinted in its route color
        const avgRightX = bs.right.x + ms.right.x;
        const avgRightZ = bs.right.z + ms.right.z;
        const avgRightLen = Math.hypot(avgRightX, avgRightZ) || 1;
        const rx = avgRightX / avgRightLen;
        const rz = avgRightZ / avgRightLen;
        const armPairs: { dirSign: number; color: string }[] = [
          { dirSign: mainOuterSign, color: mainColor },
          { dirSign: brOuterSign, color: branchColor },
        ];
        for (const arm of armPairs) {
          ctx.dummyObj.position.set(
            px + rx * arm.dirSign * 2.4,
            topY - 0.9,
            pz + rz * arm.dirSign * 2.4
          );
          ctx.dummyObj.rotation.set(0, yaw - arm.dirSign * 0.35, arm.dirSign * 0.14);
          ctx.dummyObj.scale.set(3.8, 1.25, 0.65);
          ctx.dummyObj.updateMatrix();
          pushSplitterChevron(arm.color, ctx.dummyObj.matrix.clone());
        }
        break;
      }
    }

    // 2. EXIT (MERGE) — Clean outer-wall merge-guide pylons framing both merging routes
    if (mainMergeIdx >= 0) {
      const maxIdx = Math.min(ctx.slices.length - 3, mainMergeIdx + 10);
      placeMergePylons(ctx, mainMergeIdx, mainStart, maxIdx, mainOuterSign, mainInnerSign, branch);
    }
    if (brMergeIdx >= 0) {
      const maxIdx = Math.min(branch.slices.length - 2, brMergeIdx + 8);
      placeMergePylons(branch, brMergeIdx, 2, maxIdx, brOuterSign, brInnerSign, ctx);
    }
  }

  if (groups.size > 0) {
    const bPylonBase = getBlenderTrackSetpiece('track_pylon_base');
    const bPylonCap = getBlenderTrackSetpiece('track_pylon_cap');
    const baseGeo = bPylonBase ?? ctx.trackGeo(new THREE.CylinderGeometry(0.28, 0.44, 1, 6));
    const capGeo = bPylonCap ?? ctx.trackGeo(new THREE.BoxGeometry(0.85, 0.85, 0.85));
    const baseMat = ctx.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        vertexColors: Boolean(baseGeo.getAttribute('color')),
        roughness: 0.4,
        metalness: 0.65,
      })
    );
    for (const [color, mats] of groups) {
      ctx.createInstancedMesh(baseGeo, baseMat, mats);
      const capMat = ctx.trackMat(
        new THREE.MeshStandardMaterial({
          color,
          emissive: color,
          emissiveIntensity: 1.85,
          roughness: 0.25,
        })
      );
      ctx.createInstancedMesh(capGeo, capMat, caps.get(color)!);
    }
  }

  if (splitterBaseMats.length > 0) {
    const bTotem = getBlenderTrackSetpiece('fork_prow_monument');
    const bChev = getBlenderTrackSetpiece('fork_prow_chevron');
    const totemGeo = bTotem ?? ctx.trackGeo(new THREE.CylinderGeometry(0.42, 0.72, 1, 6));
    const totemMat = ctx.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        vertexColors: Boolean(totemGeo.getAttribute('color')),
        roughness: 0.35,
        metalness: 0.72,
      })
    );
    ctx.createInstancedMesh(totemGeo, totemMat, splitterBaseMats);

    const chevGeo = bChev ?? ctx.trackGeo(new THREE.BoxGeometry(1, 1, 1));
    for (const [color, mats] of splitterChevronGroups) {
      const chevMat = ctx.trackMat(
        new THREE.MeshStandardMaterial({
          color,
          emissive: color,
          emissiveIntensity: 1.9,
          roughness: 0.2,
        })
      );
      ctx.createInstancedMesh(chevGeo, chevMat, mats);
    }
  }
}
