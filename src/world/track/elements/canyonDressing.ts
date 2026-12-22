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
import { hash2D } from '../trackMath';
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

  const cliffMats0: THREE.Matrix4[] = [];
  const cliffCols0: THREE.Color[] = [];
  const cliffMats1: THREE.Matrix4[] = [];
  const cliffCols1: THREE.Color[] = [];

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
  const colKerbA = new THREE.Color(TRACK_FEATURE_COLORS.cliffRim);
  const colKerbB = new THREE.Color(pal.sandstone).lerp(colRim, 0.45);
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

  // 1. Sculpted 3D Overhanging Cliff-Face Buttresses along canyon walls (~44m spacing, alternating sides)
  if (cliffGeo0 && cliffGeo1) {
    const stride = ctx.sliceStepM > 4.4 ? 9 : 11;
    for (let i = 6; i < nSlices - 6; i += stride) {
      const s = slices[i];
      if (s.wallHeight < 12) continue;
      const side: -1 | 1 = Math.floor(i / stride) % 2 === 0 ? 1 : -1;
      if (!isNeighborhoodWalled(i, side, 3)) continue;

      const halfW = s.canyonWidth * 0.5;
      // Seat strictly outside the physics wall edge (+3.4m) so lower base sits flush in wall slope
      // while sculpted upper overhangs cantilever dramatically overhead at Y=12..24m!
      const latD = side * (halfW + 3.4);
      const wx = s.center.x + s.right.x * latD;
      const wz = s.center.z + s.right.z * latD;
      if (isPointInsidePartnerFloor(ctx, wx, s.center.y, wz, 16)) continue;

      const bankY = side * halfW * Math.tan(s.bankingRad);
      const wy = s.center.y + bankY + 0.8;

      const sx = 0.92 + hash2D(i, 11) * 0.42;
      const sy = THREE.MathUtils.clamp((s.wallHeight / 23.0) * (0.90 + hash2D(i, 17) * 0.24), 0.72, 1.45);
      const sz = 0.88 + hash2D(i, 23) * 0.26;
      const yawJit = (hash2D(i, 31) - 0.5) * 0.14;

      buildWallAlignedMatrix(tmpMat, wx, wy, wz, s, side, sx, sy, sz, false, yawJit);

      const tone = hash2D(i, 43);
      ctx.tmpCol.copy(colTerra).lerp(colSand, 0.28 + tone * 0.48);
      ctx.tmpCol.offsetHSL(0, 0, (hash2D(i, 53) - 0.5) * 0.08);

      if (hash2D(i, 61) > 0.5) {
        cliffMats0.push(tmpMat.clone());
        cliffCols0.push(ctx.tmpCol.clone());
      } else {
        cliffMats1.push(tmpMat.clone());
        cliffCols1.push(ctx.tmpCol.clone());
      }
    }
  }

  // 2. Sculpted Road-to-Wall Seam Dressing: Talus Skirts, Banked Apex Kerbs & Viaduct Guard-Curbs
  for (let i = 4; i < nSlices - 4; i++) {
    const s = slices[i];
    const halfW = s.canyonWidth * 0.5;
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
        const d = side * (halfW + 0.12);
        const wx = s.center.x + s.right.x * d;
        const wz = s.center.z + s.right.z * d;
        if (!isPointInsidePartnerFloor(ctx, wx, s.center.y, wz, 2.5)) {
          const g = ctx.sampleGround(wx, s.center.y + 8, wz);
          const wy = g.found ? g.groundY : s.center.y + side * halfW * Math.tan(s.bankingRad);
          const segScale = (ctx.sliceStepM * 2.02) / 7.9;
          buildWallAlignedMatrix(tmpMat, wx, wy - 0.04, wz, s, side, segScale, 1.0, 1.0, true);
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
        // Seated at halfW + 0.45m so rocky scree bolsters hug the exact road-to-wall floor crease
        // while staying cleanly outside the pod's physics driving corridor!
        const d = side * (halfW + 0.45);
        const wx = s.center.x + s.right.x * d;
        const wz = s.center.z + s.right.z * d;
        if (!isPointInsidePartnerFloor(ctx, wx, s.center.y, wz, 6.0)) {
          const edgeX = s.center.x + s.right.x * side * (halfW - 0.25);
          const edgeZ = s.center.z + s.right.z * side * (halfW - 0.25);
          const g = ctx.sampleGround(edgeX, s.center.y + 10, edgeZ);
          const wy = g.found ? g.groundY : s.center.y + side * halfW * Math.tan(s.bankingRad);
          const sx = 0.90 + hash2D(i, 71) * 0.45;
          const sy = 0.95 + hash2D(i, 73) * 0.50;
          const sz = 0.92 + hash2D(i, 79) * 0.26;
          buildWallAlignedMatrix(tmpMat, wx, wy - 0.08, wz, s, side, sx, sy, sz, true, (hash2D(i, 83) - 0.5) * 0.08);

          ctx.tmpCol.copy(colTerra).lerp(colSand, 0.30 + hash2D(i, 89) * 0.42);
          ctx.tmpCol.offsetHSL(0, 0, (hash2D(i, 97) - 0.5) * 0.08);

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

  if ((cliffMats0.length > 0 || cliffMats1.length > 0) && cliffGeo0 && cliffGeo1) {
    const cliffMat = ctx.trackMat(
      enhanceTerrainMaterial(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          vertexColors: Boolean(cliffGeo0.getAttribute('color')),
          map: wallTex.map,
          roughnessMap: wallTex.roughnessMap,
          normalMap: wallTex.normalMap,
          normalScale: new THREE.Vector2(pal.normalScale * 1.15, pal.normalScale * 1.15),
          flatShading: true,
          roughness: ctx.biome === 'glacier' ? 0.36 : ctx.biome === 'skyway' ? 0.52 : pal.roughness,
          metalness: ctx.biome === 'skyway' ? 0.34 : pal.metalness,
        }),
        ctx.biome,
        { disableWallPbr: true }
      )
    );
    if (cliffMats0.length > 0) {
      ctx.createInstancedMesh(cliffGeo0, cliffMat, cliffMats0, cliffCols0, false, true);
    }
    if (cliffMats1.length > 0) {
      ctx.createInstancedMesh(cliffGeo1, cliffMat, cliffMats1, cliffCols1, false, true);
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
          normalScale: new THREE.Vector2(pal.normalScale * 1.0, pal.normalScale * 1.0),
          flatShading: true,
          roughness: pal.roughness,
          metalness: pal.metalness,
        }),
        ctx.biome,
        { disableWallPbr: true }
      )
    );
    if (talusMats0.length > 0) {
      ctx.createInstancedMesh(talusGeo0, talusMat, talusMats0, talusCols0, false, true);
    }
    if (talusMats1.length > 0) {
      ctx.createInstancedMesh(talusGeo1, talusMat, talusMats1, talusCols1, false, true);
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
    ctx.createInstancedMesh(kerbGeo, kerbMat, kerbMats, kerbCols, false, true);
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
