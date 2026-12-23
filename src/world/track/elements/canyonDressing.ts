import * as THREE from 'three';
import {
  BIOME_PALETTES,
  getBiomeGroundTextures,
  getBiomeWallTextures,
  getStoneGateTextures,
  TRACK_FEATURE_COLORS,
} from '../../BiomeTextures';
import {
  getBlenderCanyonDressing,
  getBlenderTrackSetpiece,
} from '../../BlenderAssets';
import type { TrackBuilder } from '../../TrackBuilder';
import {
  getOpenEdge,
  isHelixDeck,
  isVoidSlice,
  oneSideOpenSign,
} from '../featureShapes';
import { isPointInsidePartnerFloor } from '../forkBuilder';
import { enhanceTerrainMaterial } from '../terrainShader';
import { fbm2D, hash2D, lerp } from '../trackMath';
import type { SampledSlice } from '../trackTypes';

/** Features whose wall geometry must stay completely unobstructed by cliff buttresses or talus skirts. */
function isWallDressingBlockedFeature(s: SampledSlice): boolean {
  const f = s.feature;
  return (
    f === 'cave' ||
    f === 'stalactite_corridor' ||
    f === 'cave_mouth_jump' ||
    f === 'overhang_gate' ||
    f === 'bridge_deck' ||
    f === 'crumbling_bridge' ||
    f === 'void_gap' ||
    f === 'crosswind_zone' ||
    f === 'fork_mouth' ||
    f === 'chicane_apron' ||
    f === 'precision_gate' ||
    f === 'pinch_chicane' ||
    f === 'rock_arch_sequence' ||
    f === 'wallride_bowl' ||
    f === 'half_pipe' ||
    isHelixDeck(f) ||
    isVoidSlice(s)
  );
}

function isTalusBlockedFeature(s: SampledSlice): boolean {
  if (isWallDressingBlockedFeature(s)) return true;
  const f = s.feature;
  return (
    f === 'hazard_pit' ||
    f === 'water_ford' ||
    f === 'thermal_stream' ||
    f === 'ice_sheet' ||
    f === 'vent_floor' ||
    f === 'split_grip_curve' ||
    f === 'split_terrace' ||
    f === 'asymmetric_fork' ||
    f === 'barrier_hurdle'
  );
}

/**
 * Populates a Matrix4 whose local +X runs along the wall, +Y points up (or bank-normal),
 * and +Z points strictly INWARD toward the canyon center (right-handed determinant = +1 for both sides).
 */
function buildWallAlignedMatrix(
  out: THREE.Matrix4,
  px: number,
  py: number,
  pz: number,
  s: SampledSlice,
  side: -1 | 1,
  sx: number,
  sy: number,
  sz: number,
  tiltWithBank: boolean,
  yawJitter = 0
): void {
  let tx = s.tangent.x;
  let tz = s.tangent.z;
  const tLen = Math.hypot(tx, tz) || 1;
  tx /= tLen;
  tz /= tLen;

  let rx = s.right.x;
  let rz = s.right.z;
  const rLen = Math.hypot(rx, rz) || 1;
  rx /= rLen;
  rz /= rLen;

  if (yawJitter !== 0) {
    const c = Math.cos(yawJitter);
    const sn = Math.sin(yawJitter);
    const ntx = tx * c - tz * sn;
    const ntz = tx * sn + tz * c;
    tx = ntx;
    tz = ntz;
    rx = -tz;
    rz = tx;
  }

  // Right-handed basis: X = -side * horizTan, Y = up, Z = -side * right (points INWARD toward track!)
  const xx = -side * tx;
  const xz = -side * tz;

  let yx = 0;
  let yy = 1;
  let yz = 0;
  let zx = -side * rx;
  let zy = 0;
  let zz = -side * rz;

  if (tiltWithBank && Math.abs(s.bankingRad) > 1e-4) {
    const cb = Math.cos(s.bankingRad);
    const sb = Math.sin(s.bankingRad);
    // Road height rises by +d*tan(b) along +right, so banked inward (+Z = -side*right) tilts by -side*sb
    zx = -side * rx * cb;
    zy = -side * sb;
    zz = -side * rz * cb;
    // Banked up normal tilts toward -right by sin(b)
    yx = -rx * sb;
    yy = cb;
    yz = -rz * sb;
  }

  out.set(
    xx * sx, yx * sy, zx * sz, px,
    0,       yy * sy, zy * sz, py,
    xz * sx, yz * sy, zz * sz, pz,
    0,       0,       0,       1
  );
}

/** Horizontal run of the canyon wall face from its foot to the rim (see terrainMesh.ts). */
const WALL_FACE_RUN_M = 24;
/** Kerbs and scree are at most a pixel or two tall beyond this distance. */
const SMALL_DETAIL_RANGE_M = 480;
/** Wall ribs melt into the canyon wall beyond this distance. */
const RIB_RANGE_M = 800;
/** Slices per merged rib mesh, so ribs are frustum-culled like the terrain chunks. */
const RIB_CHUNK_SLICES = 72;

interface RibChunk {
  pos: number[];
  nrm: number[];
  col: number[];
  uv: number[];
}

/**
 * Same colour as the canyon wall vertex at this height and place (see terrainMesh.ts), so rock that
 * sits on or against a wall never stands out by its tint.
 */
function wallColorAt(
  out: THREE.Color,
  pal: { terra: THREE.Color; strata: THREE.Color; sandstone: THREE.Color },
  wx: number,
  wy: number,
  wz: number,
  wFrac: number
): THREE.Color {
  const band = 0.5 + 0.5 * Math.sin(wy * 0.42 + fbm2D(wx * 0.022, wz * 0.022) * 2.6);
  return out
    .copy(pal.terra)
    .lerp(pal.strata, band * 0.55)
    .lerp(pal.sandstone, Math.min(1, Math.max(0, wFrac) * 1.35))
    .multiplyScalar(lerp(0.76, 1.0, Math.min(1, Math.max(0, wFrac) * 3.2)));
}

const smoothstep = THREE.MathUtils.smoothstep;

/**
 * Lays one sculpted cliff mesh onto the canyon wall as a rock rib. Every vertex is placed on the real
 * wall surface and only the sculpted relief stands out from it, fading to nothing at the foot, the
 * crown and both ends. The rib takes over the wall's own colour and texture mapping, so it reads as
 * part of the cliff instead of a separate object in front of it.
 * Returns false (adding nothing) when the wall there is not a regular cliff face.
 */
function addWallRib(
  ctx: TrackBuilder,
  chunk: RibChunk,
  geo: THREE.BufferGeometry,
  i: number,
  side: -1 | 1,
  lengthScale: number,
  reliefM: number,
  pal: { terra: THREE.Color; strata: THREE.Color; sandstone: THREE.Color }
): boolean {
  const slices = ctx.slices;
  const src = geo.getAttribute('position') as THREE.BufferAttribute;
  const index = geo.index;
  const box = geo.boundingBox ?? new THREE.Box3().setFromBufferAttribute(src);
  const halfLen = Math.max(1, Math.max(-box.min.x, box.max.x));
  const n = src.count;
  const px = new Float32Array(n * 3);
  const uv = new Float32Array(n * 2);
  const col = new Float32Array(n * 3);
  const relief = new Float32Array(n);
  const wallUp = new Float32Array(n);
  const tmp = new THREE.Color();
  let nx = 0;
  let ny = 0;
  let nz = 0;
  let misses = 0;

  for (let v = 0; v < n; v++) {
    const x = src.getX(v);
    const y = src.getY(v);
    const z = src.getZ(v);
    // Local +X runs against the track on the right-hand wall and along it on the left-hand wall
    const along = -side * x * lengthScale;
    const fi = THREE.MathUtils.clamp(i + along / ctx.sliceStepM, 0, slices.length - 1.001);
    const i0 = Math.floor(fi);
    const f = fi - i0;
    const s0 = slices[i0];
    const s1 = slices[i0 + 1];
    const wallHeight = lerp(s0.wallHeight, s1.wallHeight, f);
    const halfW = lerp(s0.canyonWidth, s1.canyonWidth, f) * 0.5;
    const rx = lerp(s0.right.x, s1.right.x, f);
    const rz = lerp(s0.right.z, s1.right.z, f);
    const cy = lerp(s0.center.y, s1.center.y, f);
    const bank = side * halfW * Math.tan(lerp(s0.bankingRad, s1.bankingRad, f));

    const wFrac = THREE.MathUtils.clamp(y / 25, 0, 1);
    const wallD = wFrac * (WALL_FACE_RUN_M - 0.6) + 0.15;
    const lat = side * (halfW + wallD);
    const wx = lerp(s0.center.x, s1.center.x, f) + rx * lat;
    const wz = lerp(s0.center.z, s1.center.z, f) + rz * lat;
    const expected = cy + bank + 1.4 + wFrac * wallHeight;
    const hit = ctx.sampleGround(wx, expected + 16, wz);
    // The sculpted wall wanders several metres around its average slope; more than that is another surface
    const onWall = hit.found && Math.abs(hit.groundY - expected) < 15;
    if (!onWall && ++misses > n * 0.04) return false;
    const gy = onWall ? hit.groundY : expected;

    const fade =
      smoothstep(y, 1.2, 8.5) *
      (1 - 0.85 * smoothstep(y, 18.5, 25)) *
      (1 - smoothstep(Math.abs(x) / halfLen, 0.5, 0.98));
    const front = THREE.MathUtils.clamp((z + 2) / 5.6, 0, 1);
    const r = lerp(-0.9, -0.35 + front * reliefM, fade);
    relief[v] = r;

    // Out of the wall: towards the canyon and up, square to the average wall face
    const len = Math.hypot(wallHeight, WALL_FACE_RUN_M);
    const inX = (-side * rx * wallHeight) / len;
    const inZ = (-side * rz * wallHeight) / len;
    const up = WALL_FACE_RUN_M / len;
    nx += inX;
    ny += up;
    nz += inZ;
    px[v * 3] = wx + inX * r;
    px[v * 3 + 1] = gy + up * r;
    px[v * 3 + 2] = wz + inZ * r;
    wallUp[v] = onWall ? Math.min(up, hit.normal.y) : up;

    uv[v * 2] = (halfW + (wallD * len) / WALL_FACE_RUN_M) / 16;
    uv[v * 2 + 1] = lerp(s0.distance, s1.distance, f) / 16;

    // Recessed parts a touch darker, edges a touch lighter: soft contact shading without dark blobs
    wallColorAt(tmp, pal, wx, gy, wz, wallD / WALL_FACE_RUN_M).multiplyScalar(
      lerp(1, 0.88 + front * 0.18, fade)
    );
    col[v * 3] = tmp.r;
    col[v * 3 + 1] = tmp.g;
    col[v * 3 + 2] = tmp.b;
  }
  const nLen = Math.hypot(nx, ny, nz) || 1;
  nx /= nLen;
  ny /= nLen;
  nz /= nLen;

  const triCount = (index ? index.count : n) / 3;
  for (let t = 0; t < triCount; t++) {
    const a = index ? index.getX(t * 3) : t * 3;
    const b = index ? index.getX(t * 3 + 1) : t * 3 + 1;
    const d = index ? index.getX(t * 3 + 2) : t * 3 + 2;
    // Faces buried in the wall are never seen
    if (relief[a] < -0.25 && relief[b] < -0.25 && relief[d] < -0.25) continue;
    const e1x = px[b * 3] - px[a * 3];
    const e1y = px[b * 3 + 1] - px[a * 3 + 1];
    const e1z = px[b * 3 + 2] - px[a * 3 + 2];
    const e2x = px[d * 3] - px[a * 3];
    const e2y = px[d * 3 + 1] - px[a * 3 + 1];
    const e2z = px[d * 3 + 2] - px[a * 3 + 2];
    let fx = e1y * e2z - e1z * e2y;
    let fy = e1z * e2x - e1x * e2z;
    let fz = e1x * e2y - e1y * e2x;
    const fl = Math.hypot(fx, fy, fz);
    if (fl < 1e-5) continue;
    fx /= fl;
    fy /= fl;
    fz /= fl;
    const facing = fx * nx + fy * ny + fz * nz;
    if (facing < -0.15) continue;
    // Narrow undersides of ledges take the wall's shading, or they show up as thin black lines
    const edgeOn = 1 - THREE.MathUtils.clamp(facing / 0.5, 0, 1);
    for (const v of [a, b, d]) {
      // Facets stay readable, but lean towards the wall's own shading where the relief dies out
      const k = Math.max(edgeOn, 0.35 + 0.65 * (1 - THREE.MathUtils.clamp(relief[v] / 1.6, 0, 1)));
      chunk.pos.push(px[v * 3], px[v * 3 + 1], px[v * 3 + 2]);
      const mx = lerp(fx, nx, k);
      const my = lerp(fy, ny, k);
      const mz = lerp(fz, nz, k);
      // The length carries the slope of the wall behind, which picks the rock texture (terrainShader.ts)
      const ml = (2 - wallUp[v]) / (Math.hypot(mx, my, mz) || 1);
      chunk.nrm.push(mx * ml, my * ml, mz * ml);
      chunk.col.push(col[v * 3], col[v * 3 + 1], col[v * 3 + 2]);
      chunk.uv.push(uv[v * 2], uv[v * 2 + 1]);
    }
  }
  return true;
}

/**
 * Builds all Blender-sculpted canyon wall dressing, floor-to-wall seam trims,
 * banked apex kerbs, viaduct guard-curbs, and elevated bridge underside truss piers.
 */
export function buildCanyonDressing(ctx: TrackBuilder): void {
  const pal = BIOME_PALETTES[ctx.biome];
  const cliffGeo0 = getBlenderCanyonDressing(`cliff_${ctx.biome}_0`);
  const cliffGeo1 = getBlenderCanyonDressing(`cliff_${ctx.biome}_1`);
  const talusGeo0 = getBlenderCanyonDressing('trim_talus_0');
  const talusGeo1 = getBlenderCanyonDressing('trim_talus_1');
  const kerbGeo = getBlenderCanyonDressing('trim_kerb_bank');
  const viaductCurbGeo = getBlenderCanyonDressing('trim_viaduct_curb');
  const bridgePierGeo = getBlenderTrackSetpiece('bridge_pier_truss');

  if (
    !cliffGeo0 &&
    !cliffGeo1 &&
    !talusGeo0 &&
    !kerbGeo &&
    !viaductCurbGeo &&
    !bridgePierGeo
  ) {
    return;
  }

  const ribChunks = new Map<number, RibChunk>();
  const talusMats0: THREE.Matrix4[] = [];
  const talusCols0: THREE.Color[] = [];
  const talusMats1: THREE.Matrix4[] = [];
  const talusCols1: THREE.Color[] = [];

  const kerbMats: THREE.Matrix4[] = [];
  const kerbCols: THREE.Color[] = [];

  const viaductCurbMats: THREE.Matrix4[] = [];
  const bridgePierMats: THREE.Matrix4[] = [];

  const tmpMat = new THREE.Matrix4();
  const colTerra = new THREE.Color(pal.terra);
  const colSand = new THREE.Color(pal.sandstone);
  const colRim = new THREE.Color(pal.rim);
  const wallPal = { terra: colTerra, strata: new THREE.Color(pal.wallStrataTint), sandstone: colSand };
  // Kerb stones are cut from the local rock with only a hint of the painted corner edge
  const colDirtEdge = new THREE.Color(pal.dirtEdge);
  const colKerbA = colDirtEdge.clone().lerp(new THREE.Color(TRACK_FEATURE_COLORS.cliffRim), 0.24);
  const colKerbB = colDirtEdge.clone().lerp(colTerra, 0.3).lerp(colRim, 0.2);
  const bankThreshold = THREE.MathUtils.degToRad(10);

  const slices = ctx.slices;
  const nSlices = slices.length;

  const isNeighborhoodWalled = (idx: number, side: -1 | 1, pad: number): boolean => {
    const a = Math.max(0, idx - pad);
    const b = Math.min(nSlices - 1, idx + pad);
    for (let k = a; k <= b; k++) {
      const sk = slices[k];
      if (isWallDressingBlockedFeature(sk)) return false;
      if (oneSideOpenSign(sk) === side) return false;
      if (sk.feature === 'magma_wall_bend' && (sk.featSign ?? 1) === side) return false;
      if (sk.forkInnerSign === side && ((sk.forkGap ?? 0) < 38 || (sk.forkReach ?? 0) < 22)) {
        return false;
      }
    }
    return true;
  };

  // 1. Sculpted rock ribs growing out of the canyon walls (~44m spacing, alternating sides)
  if (cliffGeo0 && cliffGeo1 && ctx.terrainMaterial) {
    const stride = ctx.sliceStepM > 4.4 ? 9 : 11;
    for (let i = 6; i < nSlices - 6; i += stride) {
      const s = slices[i];
      if (s.wallHeight < 12) continue;
      const side: -1 | 1 = Math.floor(i / stride) % 2 === 0 ? 1 : -1;
      if (!isNeighborhoodWalled(i, side, 4)) continue;

      const latD = side * (s.canyonWidth * 0.5 + 3.4);
      const wx = s.center.x + s.right.x * latD;
      const wz = s.center.z + s.right.z * latD;
      if (isPointInsidePartnerFloor(ctx, wx, s.center.y, wz, 16)) continue;

      const chunkKey = Math.floor(i / RIB_CHUNK_SLICES);
      let chunk = ribChunks.get(chunkKey);
      if (!chunk) {
        chunk = { pos: [], nrm: [], col: [], uv: [] };
        ribChunks.set(chunkKey, chunk);
      }
      addWallRib(
        ctx,
        chunk,
        hash2D(i, 61) > 0.5 ? cliffGeo0 : cliffGeo1,
        i,
        side,
        1.05 + hash2D(i, 11) * 0.55,
        (2.7 + hash2D(i, 23) * 1.5) * THREE.MathUtils.clamp(s.wallHeight / 23, 0.7, 1.25),
        wallPal
      );
    }
  }

  // 2. Sculpted Road-to-Wall Seam Dressing: Talus Skirts, Banked Apex Kerbs & Viaduct Guard-Curbs
  for (let i = 4; i < nSlices - 4; i++) {
    const s = slices[i];
    const halfW = s.canyonWidth * 0.5;
    // The visible foot of the wall: kerbs and scree line up with it
    const edgeD = halfW * ctx.floorEdgeFrac;
    const isViaduct = s.feature === 'bridge_deck' || isHelixDeck(s.feature);

    // A) Elevated Viaduct Guard-Curbs + Monumental Underside Bridge Piers
    if (isViaduct) {
      if (viaductCurbGeo && i % 3 === 0) {
        // Check neighboring slices are also viaduct so curbs don't poke into canyon mouth transitions
        const prevV = slices[i - 1].feature === 'bridge_deck' || isHelixDeck(slices[i - 1].feature);
        const nextV = slices[i + 1].feature === 'bridge_deck' || isHelixDeck(slices[i + 1].feature);
        if (prevV && nextV) {
          const curbOffset = s.feature === 'bridge_deck' ? 0.95 : 1.55;
          const curbH = s.feature === 'bridge_deck' ? 0.32 : 1.25;
          for (const side of [-1, 1] as const) {
            const d = side * (halfW + curbOffset);
            const wx = s.center.x + s.right.x * d;
            const wz = s.center.z + s.right.z * d;
            if (isPointInsidePartnerFloor(ctx, wx, s.center.y, wz, 2.0)) continue;
            const wy = s.center.y + side * halfW * Math.tan(s.bankingRad) + curbH;
            const segLenScale = (ctx.sliceStepM * 3.05) / 10.2;
            buildWallAlignedMatrix(tmpMat, wx, wy, wz, s, side, segLenScale, 0.95, 1.0, true);
            viaductCurbMats.push(tmpMat.clone());
          }
        }
      }

      if (bridgePierGeo && i % 10 === 4) {
        // Ensure bridge pier descends cleanly into open abyss without clipping any lower track route!
        const hasLower = ctx.isAboveLowerTrack(s.center.x, s.center.y - 3.5, s.center.z, s);
        const hitsPartner = isPointInsidePartnerFloor(
          ctx,
          s.center.x,
          s.center.y - 8.0,
          s.center.z,
          halfW + 4.0
        );
        if (!hasLower && !hitsPartner) {
          const cb = Math.cos(s.bankingRad);
          const sb = Math.sin(s.bankingRad);
          let rx = s.right.x;
          let rz = s.right.z;
          const rLen = Math.hypot(rx, rz) || 1;
          rx /= rLen;
          rz /= rLen;
          let tx = s.tangent.x;
          let tz = s.tangent.z;
          const tLen = Math.hypot(tx, tz) || 1;
          tx /= tLen;
          tz /= tLen;

          const widthScale = (s.canyonWidth + (s.feature === 'bridge_deck' ? 2.4 : 4.2)) / 24.0;
          // Right-handed basis (det = +1): X = banked right, Y = banked up, Z = -horizTan (since right x up = -tan)
          tmpMat.set(
            rx * cb * widthScale, -rx * sb, -tx, s.center.x,
            sb * widthScale,      cb,       0,   s.center.y - 0.55,
            rz * cb * widthScale, -rz * sb, -tz, s.center.z,
            0,                    0,        0,   1
          );
          bridgePierMats.push(tmpMat.clone());
        }
      }
      continue;
    }

    // B) Banked-Turn Outer Apex Kerbs (matching banked-turn highlight in terrainMesh.ts)
    if (
      kerbGeo &&
      i % 2 === 0 &&
      Math.abs(s.bankingRad) >= bankThreshold &&
      !isWallDressingBlockedFeature(s) &&
      getOpenEdge(s) === null
    ) {
      const side: -1 | 1 = s.bankingRad > 0 ? -1 : 1;
      if (!(s.forkInnerSign === side && (s.forkGap ?? 0) < 16)) {
        const d = side * (edgeD + 0.12);
        const wx = s.center.x + s.right.x * d;
        const wz = s.center.z + s.right.z * d;
        if (!isPointInsidePartnerFloor(ctx, wx, s.center.y, wz, 2.5)) {
          const g = ctx.sampleGround(wx, s.center.y + 8, wz);
          const wy = g.found ? g.groundY : s.center.y + side * halfW * Math.tan(s.bankingRad);
          const segScale = (ctx.sliceStepM * 2.02) / 7.9;
          buildWallAlignedMatrix(tmpMat, wx, wy - 0.16, wz, s, side, segScale, 1.0, 1.0, true);
          kerbMats.push(tmpMat.clone());
          kerbCols.push((Math.floor(i / 2) % 2 === 0 ? colKerbA : colKerbB).clone());
        }
      }
    }

    // C) Natural Canyon Floor-to-Wall Rocky Talus Transition Skirts (grounds walls cleanly into road!)
    if (
      talusGeo0 &&
      talusGeo1 &&
      ctx.biome !== 'skyway' &&
      i % 6 === 3 &&
      !isTalusBlockedFeature(s) &&
      getOpenEdge(s) === null
    ) {
      const side: -1 | 1 = Math.floor(i / 6) % 2 === 0 ? -1 : 1;
      if (
        oneSideOpenSign(s) !== side &&
        !(s.feature === 'magma_wall_bend' && (s.featSign ?? 1) === side) &&
        !(s.forkInnerSign === side && (s.forkGap ?? 0) < 28) &&
        !isTalusBlockedFeature(slices[i - 1]) &&
        !isTalusBlockedFeature(slices[i + 1])
      ) {
        // The scree lies against the foot of the wall and reaches no more than a few centimetres onto the road
        const d = side * (edgeD + 0.9);
        const wx = s.center.x + s.right.x * d;
        const wz = s.center.z + s.right.z * d;
        if (!isPointInsidePartnerFloor(ctx, wx, s.center.y, wz, 6.0)) {
          const edgeX = s.center.x + s.right.x * side * (edgeD - 0.1);
          const edgeZ = s.center.z + s.right.z * side * (edgeD - 0.1);
          const g = ctx.sampleGround(edgeX, s.center.y + 10, edgeZ);
          const wy = g.found ? g.groundY : s.center.y + side * halfW * Math.tan(s.bankingRad);
          const sx = 0.72 + hash2D(i, 71) * 0.42;
          const sy = 0.80 + hash2D(i, 73) * 0.45;
          const sz = 0.86 + hash2D(i, 79) * 0.26;
          // Half buried, so the scree looks settled into the crease instead of laid on top of it
          buildWallAlignedMatrix(tmpMat, wx, wy - 0.42 * sy, wz, s, side, sx, sy, sz, true, (hash2D(i, 83) - 0.5) * 0.08);

          wallColorAt(ctx.tmpCol, wallPal, wx, wy + 1.2, wz, 0.12);
          ctx.tmpCol.lerp(colDirtEdge, 0.12 + hash2D(i, 89) * 0.16);

          if (hash2D(i, 101) > 0.5) {
            talusMats0.push(tmpMat.clone());
            talusCols0.push(ctx.tmpCol.clone());
          } else {
            talusMats1.push(tmpMat.clone());
            talusCols1.push(ctx.tmpCol.clone());
          }
        }
      }
    }
  }

  // Emit frustum-culled InstancedMeshes with dedicated Wall PBR + baked BVH vertex AO!
  const wallTex = getBiomeWallTextures(ctx.biome) ?? getBiomeGroundTextures(ctx.biome);

  if (ctx.terrainMaterial) {
    for (const chunk of ribChunks.values()) {
      if (chunk.pos.length === 0) continue;
      const geo = ctx.trackGeo(new THREE.BufferGeometry());
      geo.setAttribute('position', new THREE.Float32BufferAttribute(chunk.pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(chunk.nrm, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(chunk.col, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(chunk.uv, 2));
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, ctx.terrainMaterial);
      mesh.receiveShadow = true;
      ctx.addNearDetail(mesh, geo.boundingSphere!, RIB_RANGE_M);
    }
  }

  if ((talusMats0.length > 0 || talusMats1.length > 0) && talusGeo0 && talusGeo1) {
    const talusMat = ctx.trackMat(
      enhanceTerrainMaterial(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          vertexColors: Boolean(talusGeo0.getAttribute('color')),
          map: wallTex.map,
          roughnessMap: wallTex.roughnessMap,
          normalMap: wallTex.normalMap,
          normalScale: new THREE.Vector2(0.7, 0.7),
          flatShading: true,
          roughness: pal.roughness,
          metalness: pal.metalness,
        }),
        ctx.biome,
        {
          disableWallPbr: true,
          // Foot of each boulder picks up the road's edge colour, like dust banked against it
          blend: { low: pal.dirtEdge, mid: pal.dirtEdge, top: pal.terra, y0: -0.2, y1: 1.3, foot: 0.8, crown: 0, bend: 0.42 },
        }
      )
    );
    if (talusMats0.length > 0) {
      ctx.createInstancedMesh(talusGeo0, talusMat, talusMats0, talusCols0, false, true, SMALL_DETAIL_RANGE_M);
    }
    if (talusMats1.length > 0) {
      ctx.createInstancedMesh(talusGeo1, talusMat, talusMats1, talusCols1, false, true, SMALL_DETAIL_RANGE_M);
    }
  }

  if (kerbMats.length > 0 && kerbGeo) {
    const stoneTex = getStoneGateTextures();
    const kerbMat = ctx.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: Boolean(kerbGeo.getAttribute('color')),
        map: stoneTex.map,
        roughnessMap: stoneTex.roughnessMap,
        normalMap: stoneTex.normalMap,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughness: 0.72,
        metalness: 0.16,
      })
    );
    ctx.createInstancedMesh(kerbGeo, kerbMat, kerbMats, kerbCols, false, true, SMALL_DETAIL_RANGE_M);
  }

  if (viaductCurbMats.length > 0 && viaductCurbGeo) {
    const stoneTex = getStoneGateTextures();
    const curbColor =
      ctx.biome === 'glacier'
        ? new THREE.Color(0x6da6cc)
        : new THREE.Color(TRACK_FEATURE_COLORS.bridgeDeck).lerp(
            new THREE.Color(TRACK_FEATURE_COLORS.bridgeEdge),
            0.22
          );
    const viaductCurbMat = ctx.trackMat(
      new THREE.MeshStandardMaterial({
        color: curbColor,
        vertexColors: Boolean(viaductCurbGeo.getAttribute('color')),
        map: stoneTex.map,
        roughnessMap: stoneTex.roughnessMap,
        normalMap: stoneTex.normalMap,
        normalScale: new THREE.Vector2(0.8, 0.8),
        roughness: 0.56,
        metalness: 0.42,
      })
    );
    ctx.createInstancedMesh(viaductCurbGeo, viaductCurbMat, viaductCurbMats, undefined, true, true);
  }

  if (bridgePierMats.length > 0 && bridgePierGeo) {
    const stoneTex = getStoneGateTextures();
    const pierColor = new THREE.Color(TRACK_FEATURE_COLORS.bridgeDeck).lerp(colTerra, 0.25);
    const pierMat = ctx.trackMat(
      new THREE.MeshStandardMaterial({
        color: pierColor,
        vertexColors: Boolean(bridgePierGeo.getAttribute('color')),
        map: stoneTex.map,
        roughnessMap: stoneTex.roughnessMap,
        normalMap: stoneTex.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughness: 0.65,
        metalness: 0.35,
      })
    );
    ctx.createInstancedMesh(bridgePierGeo, pierMat, bridgePierMats, undefined, false, true);
  }
}
