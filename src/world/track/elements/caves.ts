import * as THREE from 'three';
import {
  BIOME_PALETTES,
  getBiomeGroundTextures,
  getBiomeWallTextures,
  TRACK_FEATURE_COLORS,
} from '../../BiomeTextures';
import { getBlenderTrackSetpiece } from '../../BlenderAssets';
import type { TrackBuilder } from '../../TrackBuilder';
import type { SampledSlice } from '../trackTypes';
import { fbm2D, hash2D, lerp, smooth01 } from '../trackMath';
import {
  CAVE_JUMP_MOUTH_H_M,
  OVERHANG_CEILING_CLEARANCE_M,
  OVERHANG_CREST_MAX_LEN_M,
} from '../featureShapes';
import { enhanceTerrainMaterial } from '../terrainShader';

/**
 * Caves, cave-mouth jumps, overhang gates and their portal rock.
 */
export function buildCaveCeilings(ctx: TrackBuilder): void {
  const stalactiteMatrices: THREE.Matrix4[] = [];
  const crystalMatrices0: THREE.Matrix4[] = [];
  const crystalMatrices1: THREE.Matrix4[] = [];
  const portalMatrices: THREE.Matrix4[] = [];
  const portalArchMatrices: THREE.Matrix4[] = [];

  let start = -1;
  let currentKind: 'cave' | 'stalactite_corridor' | null = null;
  for (let i = 0; i <= ctx.slices.length; i++) {
    const feat = i < ctx.slices.length ? ctx.slices[i].feature : 'normal';
    const kind = feat === 'cave' || feat === 'stalactite_corridor' ? feat : null;
    if (kind && start === -1) {
      start = i;
      currentKind = kind;
    } else if (kind !== currentKind && start !== -1 && currentKind) {
      buildSingleCaveSpan(
        ctx,
        start,
        i - 1,
        currentKind === 'stalactite_corridor',
        stalactiteMatrices,
        crystalMatrices0,
        crystalMatrices1,
        portalMatrices,
        portalArchMatrices
      );
      start = kind ? i : -1;
      currentKind = kind;
    }
  }

  const pal = BIOME_PALETTES[ctx.biome];
  if (stalactiteMatrices.length > 0) {
    const bStal = getBlenderTrackSetpiece('cave_stalactite');
    const coneGeo = bStal ?? ctx.trackGeo(new THREE.ConeGeometry(1, 1, 6));
    const coneMat = ctx.trackMat(
      new THREE.MeshStandardMaterial({
        color: pal.caveInner,
        vertexColors: Boolean(coneGeo.getAttribute('color')),
        flatShading: true,
        roughness: 0.9,
      })
    );
    ctx.createInstancedMesh(coneGeo, coneMat, stalactiteMatrices, undefined, true, false);
  }

  if (crystalMatrices0.length > 0 || crystalMatrices1.length > 0) {
    const bCrys = getBlenderTrackSetpiece('cave_crystal');
    let crystalGeo: THREE.BufferGeometry;
    if (bCrys) {
      crystalGeo = bCrys;
    } else {
      crystalGeo = ctx.trackGeo(new THREE.OctahedronGeometry(1.1, 0));
      crystalGeo.scale(0.6, 1.8, 0.6);
    }

    if (crystalMatrices0.length > 0) {
      const c0 = pal.crystalColors[0];
      const mat0 = ctx.trackMat(
        new THREE.MeshStandardMaterial({
          color: c0,
          emissive: c0,
          emissiveIntensity: 1.4,
          flatShading: true,
        })
      );
      ctx.createInstancedMesh(crystalGeo, mat0, crystalMatrices0);
    }
    if (crystalMatrices1.length > 0) {
      const c1 = pal.crystalColors[1];
      const mat1 = ctx.trackMat(
        new THREE.MeshStandardMaterial({
          color: c1,
          emissive: c1,
          emissiveIntensity: 1.4,
          flatShading: true,
        })
      );
      ctx.createInstancedMesh(crystalGeo, mat1, crystalMatrices1);
    }
  }

  const bPortalFrame = getBlenderTrackSetpiece('cave_portal_frame');
  if (bPortalFrame && portalArchMatrices.length > 0) {
    const wallTex = getBiomeWallTextures(ctx.biome) ?? getBiomeGroundTextures(ctx.biome);
    const portalArchMat = ctx.trackMat(
      enhanceTerrainMaterial(
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(pal.terra).lerp(new THREE.Color(pal.caveDark), 0.35),
          vertexColors: Boolean(bPortalFrame.getAttribute('color')),
          map: wallTex.map,
          roughnessMap: wallTex.roughnessMap,
          normalMap: wallTex.normalMap,
          normalScale: new THREE.Vector2(pal.normalScale * 1.1, pal.normalScale * 1.1),
          flatShading: true,
          roughness: pal.roughness,
          metalness: pal.metalness,
        }),
        ctx.biome,
        { disableWallPbr: true }
      )
    );
    ctx.createInstancedMesh(bPortalFrame, portalArchMat, portalArchMatrices, undefined, true, true);
  }

  if (!bPortalFrame && portalMatrices.length > 0) {
    const portalGeo = ctx.createRockVariants()[0];
    const portalMat = ctx.trackMat(
      new THREE.MeshStandardMaterial({
        color: pal.caveDark,
        vertexColors: Boolean(portalGeo.getAttribute('color')),
        flatShading: true,
        roughness: 0.95,
      })
    );
    ctx.createInstancedMesh(portalGeo, portalMat, portalMatrices, undefined, true, true);
  }

  buildOverhangGates(ctx);
  buildCaveMouthJumps(ctx);
}

/**
 * Expert Cave-Mouth Jump: builds the landing cavern ceiling (inserted into `ceilingGrid`),
 * a towering sheer rock cliff wall rising above the cave portal, glowing portal framing beacons,
 * and interior cave crystals so the target slot reads clearly from across the chasm.
 */
export function buildCaveMouthJumps(ctx: TrackBuilder): void {
  const pal = BIOME_PALETTES[ctx.biome];
  const beaconMatrices: THREE.Matrix4[] = [];
  const crystalMatrices0: THREE.Matrix4[] = [];
  const crystalMatrices1: THREE.Matrix4[] = [];

  let i = 0;
  while (i < ctx.slices.length) {
    if (ctx.slices[i].feature !== 'cave_mouth_jump') {
      i++;
      continue;
    }
    const start = i;
    while (i < ctx.slices.length && ctx.slices[i].feature === 'cave_mouth_jump') i++;
    const end = i - 1;

    let cStart = -1;
    for (let k = start; k <= end; k++) {
      if (ctx.slices[k].caveJumpPhase === 'cave') {
        cStart = k;
        break;
      }
    }
    if (cStart < 0 || end - cStart < 2) continue;

    const archSteps = 10;
    const cols = archSteps + 1;
    const rows = end - cStart + 1;
    const positions = new Float32Array(rows * cols * 3);
    const colors = new Float32Array(rows * cols * 3);
    const colDark = new THREE.Color(pal.caveDark);
    const colInner = new THREE.Color(pal.caveInner);
    const colRimWarn = new THREE.Color(TRACK_FEATURE_COLORS.cliffRim);
    const tmp = new THREE.Color();

    for (let r = 0; r < rows; r++) {
      const s = ctx.slices[cStart + r];
      const halfSpan = s.canyonWidth * 0.5 + 8;
      // Mouth opens at exact CAVE_JUMP_MOUTH_H_M, easing +2.5m taller deeper inside the cave
      const mouthBlend = smooth01(r / 5);
      const peakH = CAVE_JUMP_MOUTH_H_M + mouthBlend * 2.5;
      for (let c = 0; c < cols; c++) {
        const t = c / archSteps;
        const angle = t * Math.PI;
        const d = Math.cos(angle) * halfSpan;
        const sinA = Math.sin(angle);
        // Broad arch near mouth so clearance stays consistent across the lane width
        const archH = Math.pow(sinA, 0.55) * peakH + 1.0;
        const wx = s.center.x + s.right.x * d;
        const wz = s.center.z + s.right.z * d;
        const jag = (hash2D(wx * 0.14, wz * 0.14) - 0.5) * (r < 3 ? 0.6 : 1.8);
        const wy = s.center.y + archH + jag;

        const idx = (r * cols + c) * 3;
        positions[idx] = wx;
        positions[idx + 1] = wy;
        positions[idx + 2] = wz;

        tmp.copy(colDark).lerp(colInner, sinA);
        if (r === 0) tmp.lerp(colRimWarn, 0.35);
        colors[idx] = tmp.r;
        colors[idx + 1] = tmp.g;
        colors[idx + 2] = tmp.b;
      }

      // Interior glowing crystals + pooled cave light anchors
      if (r > 1 && r % 6 === 0) {
        const side = (r / 6) % 2 === 0 ? 1 : -1;
        const crystalPos = new THREE.Vector3(
          s.center.x + s.right.x * side * (s.canyonWidth * 0.47),
          s.center.y + 4.2,
          s.center.z + s.right.z * side * (s.canyonWidth * 0.47)
        );
        const useSecond = (r / 6) % 3 === 0;
        ctx.dummyObj.position.copy(crystalPos);
        ctx.dummyObj.rotation.set(0, 0, side * 0.45);
        ctx.dummyObj.scale.set(1, 1, 1);
        ctx.dummyObj.updateMatrix();
        if (useSecond) crystalMatrices1.push(ctx.dummyObj.matrix.clone());
        else crystalMatrices0.push(ctx.dummyObj.matrix.clone());
        ctx.caveAnchors.push({
          pos: crystalPos.clone().add(new THREE.Vector3(-s.right.x * side * 2, 0, -s.right.z * side * 2)),
          color: new THREE.Color(useSecond ? pal.crystalColors[1] : pal.crystalColors[0]),
        });
      }
    }

    const indices: number[] = [];
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = r * cols + c;
        const b = a + 1;
        const dIdx = (r + 1) * cols + c;
        const e = dIdx + 1;
        indices.push(a, b, dIdx, b, e, dIdx);
        ctx.insertTriIntoGrid(ctx.ceilingGrid, positions, a, b, dIdx);
        ctx.insertTriIntoGrid(ctx.ceilingGrid, positions, b, e, dIdx);
      }
    }

    const roofGeo = ctx.trackGeo(new THREE.BufferGeometry());
    roofGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    roofGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    roofGeo.setIndex(indices);
    roofGeo.computeVertexNormals();
    const roofMat = ctx.trackMat(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.92,
        metalness: 0.05,
        flatShading: true,
        side: THREE.DoubleSide,
      })
    );
    const roofMesh = new THREE.Mesh(roofGeo, roofMat);
    roofMesh.matrixAutoUpdate = false;
    ctx.group.add(roofMesh);

    // Towering sculpted stratified cliff brow rising +36m ABOVE the cave portal arch,
    // embedded wide into both canyon walls so it reads as natural mountain rock.
    const frontSlice = ctx.slices[cStart];
    const groundTex = getBiomeGroundTextures(ctx.biome);
    const colTerra = new THREE.Color(pal.terra);
    const colWallStrata = new THREE.Color(pal.wallStrataTint);
    const colSandstone = new THREE.Color(pal.sandstone);
    const colRim = new THREE.Color(pal.rim);
    const strataCol = new THREE.Color();

    const browStepsH = 14;
    const browStepsV = 6;
    const browHalfW = frontSlice.canyonWidth * 0.5 + 28;
    const mouthHalfSpan = frontSlice.canyonWidth * 0.5 + 8;
    const browTopBaseY = frontSlice.center.y + CAVE_JUMP_MOUTH_H_M + 36;
    const browDepth = 26;
    const fwdX = frontSlice.tangent.x;
    const fwdZ = frontSlice.tangent.z;
    const cliffPos: number[] = [];
    const cliffUvs: number[] = [];
    const cliffCols: number[] = [];
    const cliffIdx: number[] = [];

    const browGridCols = browStepsH + 1;
    const browGridRows = browStepsV + 2; // 0..browStepsV = vertical cliff face, last row = top plateau back edge
    for (let vr = 0; vr < browGridRows; vr++) {
      const isTopBack = vr === browGridRows - 1;
      const vFrac = isTopBack ? 1 : vr / browStepsV;
      for (let hc = 0; hc < browGridCols; hc++) {
        const u = (hc / browStepsH) * 2 - 1; // -1..+1
        const d = u * browHalfW;
        // Arch underside profile where |d| <= mouthHalfSpan, dropping down to bury cleanly in canyon walls outside
        let baseY: number;
        if (Math.abs(d) <= mouthHalfSpan) {
          const cosA = THREE.MathUtils.clamp(d / mouthHalfSpan, -1, 1);
          const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
          baseY = frontSlice.center.y + Math.pow(sinA, 0.55) * CAVE_JUMP_MOUTH_H_M + 0.9;
        } else {
          const wallOut = Math.min(1, (Math.abs(d) - mouthHalfSpan) / 20);
          baseY = frontSlice.center.y + lerp(0.9, -4.0, wallOut);
        }
        const wx0 = frontSlice.center.x + frontSlice.right.x * d;
        const wz0 = frontSlice.center.z + frontSlice.right.z * d;
        const macro = fbm2D(wx0 * 0.028, wz0 * 0.028);
        const ridgeDrop = Math.pow(Math.abs(u), 2.4) * 6.5;
        const topY = browTopBaseY - ridgeDrop + macro * 6.5 + (hash2D(wx0 * 0.09, wz0 * 0.09) - 0.5) * 4.0;
        const wy = lerp(baseY, topY, vFrac) + (isTopBack ? 2.5 : 0);

        // Sculpted rock relief along cliff face (0 at portal lip so beacons sit flush)
        const reliefFade = smooth01(vFrac / 0.25) * (isTopBack ? 0 : 1);
        const cragFwd =
          (isTopBack ? browDepth : 0) +
          reliefFade * (fbm2D(d * 0.06, wy * 0.06) * 4.5 + (hash2D(d * 0.15, wy * 0.15) - 0.5) * 1.8);
        const wx = wx0 + fwdX * cragFwd;
        const wz = wz0 + fwdZ * cragFwd;

        cliffPos.push(wx, wy, wz);
        cliffUvs.push(d / 16, (isTopBack ? wy + browDepth : wy) / 16);

        const band = 0.5 + 0.5 * Math.sin(wy * 0.42 + macro * 2.6);
        strataCol
          .copy(colTerra)
          .lerp(colWallStrata, band * 0.55)
          .lerp(colSandstone, Math.min(1, vFrac * 1.25))
          .lerp(colRim, Math.max(0, vFrac - 0.65) * 1.4);
        if (vr === 0 && Math.abs(d) <= mouthHalfSpan) {
          strataCol.lerp(colDark, 0.55);
        }
        cliffCols.push(strataCol.r, strataCol.g, strataCol.b);
      }
    }

    for (let vr = 0; vr < browGridRows - 1; vr++) {
      for (let hc = 0; hc < browGridCols - 1; hc++) {
        const a = vr * browGridCols + hc;
        const b = a + 1;
        const dIdx = (vr + 1) * browGridCols + hc;
        const e = dIdx + 1;
        cliffIdx.push(a, b, dIdx, b, e, dIdx);
      }
    }

    const cliffGeo = ctx.trackGeo(new THREE.BufferGeometry());
    cliffGeo.setAttribute('position', new THREE.Float32BufferAttribute(cliffPos, 3));
    cliffGeo.setAttribute('uv', new THREE.Float32BufferAttribute(cliffUvs, 2));
    cliffGeo.setAttribute('color', new THREE.Float32BufferAttribute(cliffCols, 3));
    cliffGeo.setIndex(cliffIdx);
    cliffGeo.computeVertexNormals();
    const cliffMat = ctx.trackMat(
      enhanceTerrainMaterial(
        new THREE.MeshStandardMaterial({
          vertexColors: true,
          map: groundTex.map,
          roughnessMap: groundTex.roughnessMap,
          normalMap: groundTex.normalMap,
          normalScale: new THREE.Vector2(pal.normalScale, pal.normalScale),
          roughness: pal.roughness,
          metalness: pal.metalness,
          flatShading: false,
          side: THREE.DoubleSide,
        }),
        ctx.biome
      )
    );
    const cliffMesh = new THREE.Mesh(cliffGeo, cliffMat);
    cliffMesh.receiveShadow = true;
    cliffMesh.matrixAutoUpdate = false;
    ctx.group.add(cliffMesh);

    // Rugged framing rock boulders flanking the cave mouth (consistent with regular caves)
    const yaw = Math.atan2(-frontSlice.tangent.x, -frontSlice.tangent.z);
    for (const side of [-1, 1]) {
      const dB = side * (frontSlice.canyonWidth * 0.5 + 4.8);
      ctx.pushRockInstance(
        side > 0 ? 0 : 1,
        new THREE.Vector3(
          frontSlice.center.x + frontSlice.right.x * dB,
          frontSlice.center.y + 4.8,
          frontSlice.center.z + frontSlice.right.z * dB
        ),
        new THREE.Euler(0.12, yaw + side * 0.45, -side * 0.22),
        new THREE.Vector3(5.2, 7.6, 4.6),
        pal.caveDark,
        0.03
      );
    }

    // Glowing amber warning beacons framing the top arch of the cave mouth
    const halfSpan = frontSlice.canyonWidth * 0.5 + 8;
    for (const t of [0.22, 0.36, 0.5, 0.64, 0.78]) {
      const angle = t * Math.PI;
      const d = Math.cos(angle) * halfSpan;
      const archH = Math.pow(Math.sin(angle), 0.55) * CAVE_JUMP_MOUTH_H_M + 1.0;
      ctx.dummyObj.position.set(
        frontSlice.center.x + frontSlice.right.x * d,
        frontSlice.center.y + archH + 0.3,
        frontSlice.center.z + frontSlice.right.z * d
      );
      ctx.dummyObj.rotation.order = 'YXZ';
      ctx.dummyObj.rotation.set(0, yaw, (t - 0.5) * 0.5);
      ctx.dummyObj.scale.set(2.6, 0.65, 0.85);
      ctx.dummyObj.updateMatrix();
      beaconMatrices.push(ctx.dummyObj.matrix.clone());
    }
  }

  if (beaconMatrices.length > 0) {
    const geo = ctx.trackGeo(new THREE.BoxGeometry(1, 1, 1));
    const mat = ctx.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xf97316,
        emissiveIntensity: 2.3,
        roughness: 0.25,
      })
    );
    ctx.createInstancedMesh(geo, mat, beaconMatrices);
  }

  if (crystalMatrices0.length > 0 || crystalMatrices1.length > 0) {
    const bCrys = getBlenderTrackSetpiece('cave_crystal');
    let crystalGeo: THREE.BufferGeometry;
    if (bCrys) {
      crystalGeo = bCrys;
    } else {
      crystalGeo = ctx.trackGeo(new THREE.OctahedronGeometry(1.1, 0));
      crystalGeo.scale(0.6, 1.8, 0.6);
    }
    if (crystalMatrices0.length > 0) {
      const c0 = pal.crystalColors[0];
      ctx.createInstancedMesh(
        crystalGeo,
        ctx.trackMat(new THREE.MeshStandardMaterial({ color: c0, emissive: c0, emissiveIntensity: 1.4, flatShading: true })),
        crystalMatrices0
      );
    }
    if (crystalMatrices1.length > 0) {
      const c1 = pal.crystalColors[1];
      ctx.createInstancedMesh(
        crystalGeo,
        ctx.trackMat(new THREE.MeshStandardMaterial({ color: c1, emissive: c1, emissiveIntensity: 1.4, flatShading: true })),
        crystalMatrices1
      );
    }
  }
}

/**
 * Low-Overhang Gate: builds a thick sculpted dark-rock overhang spanning wall-to-wall past the
 * entry crest, inserts its underside into `ceilingGrid`, and mounts glowing warning beacons
 * along the front lip so players read the low vertical clearance early.
 */
export function buildOverhangGates(ctx: TrackBuilder): void {
  const pal = BIOME_PALETTES[ctx.biome];
  const beaconMatrices: THREE.Matrix4[] = [];
  let i = 0;
  while (i < ctx.slices.length) {
    if (ctx.slices[i].feature !== 'overhang_gate') {
      i++;
      continue;
    }
    const start = i;
    while (i < ctx.slices.length && ctx.slices[i].feature === 'overhang_gate') i++;
    const end = i - 1;
    const d0 = ctx.slices[start].distance;
    const len = Math.max(1, ctx.slices[end].distance - d0);
    const crestLen = Math.min(OVERHANG_CREST_MAX_LEN_M, len * 0.48);
    const gateStartDist = d0 + Math.max(8, crestLen - 8);
    const gateEndDist = d0 + Math.min(len - 8, crestLen + 42);
    const gStart = ctx.sliceIndexAtDistance(gateStartDist, start);
    const gEnd = Math.min(end, ctx.sliceIndexAtDistance(gateEndDist, gStart));
    if (gEnd - gStart < 2) continue;

    const archSteps = 8;
    const cols = archSteps + 1;
    const rows = gEnd - gStart + 1;
    const bottomPos = new Float32Array(rows * cols * 3);
    const topPos = new Float32Array(rows * cols * 3);
    const bottomCol = new Float32Array(rows * cols * 3);
    const colDark = new THREE.Color(pal.caveDark);
    const colInner = new THREE.Color(pal.caveInner);
    const colRimWarn = new THREE.Color(TRACK_FEATURE_COLORS.cliffRim);
    const tmp = new THREE.Color();

    for (let r = 0; r < rows; r++) {
      const s = ctx.slices[gStart + r];
      const halfSpan = s.canyonWidth * 0.5 + 10;
      for (let c = 0; c < cols; c++) {
        const t = c / archSteps;
        const u = t * 2 - 1; // -1..+1
        const d = u * halfSpan;
        const wx = s.center.x + s.right.x * d;
        const wz = s.center.z + s.right.z * d;
        const jag = (hash2D(wx * 0.16, wz * 0.16) - 0.5) * 0.9;
        // Tight low underside (~6.2m edges, ~6.5m center) so grounded pods glide cleanly while >300 km/h launches slam
        const archLift = (1 - u * u) * 0.35;
        const botY = s.center.y + OVERHANG_CEILING_CLEARANCE_M + archLift + jag * 0.25;
        const topY = s.center.y + OVERHANG_CEILING_CLEARANCE_M + 8.5 + (1 - u * u) * 2.5 + jag * 1.4;

        const idx = (r * cols + c) * 3;
        bottomPos[idx] = wx;
        bottomPos[idx + 1] = botY;
        bottomPos[idx + 2] = wz;
        topPos[idx] = wx;
        topPos[idx + 1] = topY;
        topPos[idx + 2] = wz;

        tmp.copy(colDark).lerp(colInner, 0.35 + (1 - Math.abs(u)) * 0.35);
        if (r === 0) tmp.lerp(colRimWarn, 0.45);
        bottomCol[idx] = tmp.r;
        bottomCol[idx + 1] = tmp.g;
        bottomCol[idx + 2] = tmp.b;
      }
    }

    // Build underside mesh + insert into ceilingGrid
    const botIndices: number[] = [];
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = r * cols + c;
        const b = a + 1;
        const dIdx = (r + 1) * cols + c;
        const e = dIdx + 1;
        botIndices.push(a, b, dIdx, b, e, dIdx);
        ctx.insertTriIntoGrid(ctx.ceilingGrid, bottomPos, a, b, dIdx);
        ctx.insertTriIntoGrid(ctx.ceilingGrid, bottomPos, b, e, dIdx);
      }
    }

    const botGeo = ctx.trackGeo(new THREE.BufferGeometry());
    botGeo.setAttribute('position', new THREE.BufferAttribute(bottomPos, 3));
    botGeo.setAttribute('color', new THREE.BufferAttribute(bottomCol, 3));
    botGeo.setIndex(botIndices);
    botGeo.computeVertexNormals();
    const rockMat = ctx.trackMat(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.94,
        metalness: 0.04,
        flatShading: true,
        side: THREE.DoubleSide,
      })
    );
    const botMesh = new THREE.Mesh(botGeo, rockMat);
    botMesh.matrixAutoUpdate = false;
    ctx.group.add(botMesh);

    // Build sculpted stratified rock arch shell (front/back craggy faces + top ridge)
    // extending wide into both canyon walls so it looks naturally carved into the gorge.
    const groundTex = getBiomeGroundTextures(ctx.biome);
    const colTerra = new THREE.Color(pal.terra);
    const colWallStrata = new THREE.Color(pal.wallStrataTint);
    const colSandstone = new THREE.Color(pal.sandstone);
    const colRim = new THREE.Color(pal.rim);
    const strataCol = new THREE.Color();

    const shellHSteps = 12;
    const shellVSteps = 4;
    const shellCols = shellHSteps + 1;
    const shellPos: number[] = [];
    const shellUvs: number[] = [];
    const shellCol: number[] = [];
    const shellIdx: number[] = [];

    const pushStrataVert = (
      wx: number,
      wy: number,
      wz: number,
      uCoord: number,
      vCoord: number,
      heightFrac: number,
      edgeDarken = 0
    ): void => {
      shellPos.push(wx, wy, wz);
      shellUvs.push(uCoord, vCoord);
      const macro = fbm2D(wx * 0.03, wz * 0.03);
      const band = 0.5 + 0.5 * Math.sin(wy * 0.42 + macro * 2.6);
      strataCol
        .copy(colTerra)
        .lerp(colWallStrata, band * 0.55)
        .lerp(colSandstone, Math.min(1, heightFrac * 1.15))
        .lerp(colRim, Math.max(0, heightFrac - 0.55) * 1.1);
      if (edgeDarken > 0) strataCol.lerp(colDark, edgeDarken);
      shellCol.push(strataCol.r, strataCol.g, strataCol.b);
    };

    // Top sculpted rock bridge surface across [gStart..gEnd]
    const topBase = shellPos.length / 3;
    const frontSlice = ctx.slices[gStart];
    const backSlice = ctx.slices[gEnd];
    for (let r = 0; r < rows; r++) {
      const s = ctx.slices[gStart + r];
      const wideHalfSpan = s.canyonWidth * 0.5 + 24;
      for (let c = 0; c < shellCols; c++) {
        const u = (c / shellHSteps) * 2 - 1;
        const d = u * wideHalfSpan;
        const wx = s.center.x + s.right.x * d;
        const wz = s.center.z + s.right.z * d;
        const macro = fbm2D(wx * 0.035, wz * 0.035);
        const jag = (hash2D(wx * 0.14, wz * 0.14) - 0.5) * 1.6;
        // Higher natural rock shoulders merging into canyon walls, rugged dome over span
        const shoulderLift = Math.pow(Math.abs(u), 1.8) * 6.5;
        const archDome = (1 - u * u) * 2.4;
        const wy = s.center.y + OVERHANG_CEILING_CLEARANCE_M + 8.5 + archDome + shoulderLift + macro * 3.8 + jag;
        pushStrataVert(wx, wy, wz, d / 16, s.distance / 16, 0.78 + Math.abs(u) * 0.22);
      }
    }
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < shellHSteps; c++) {
        const a = topBase + r * shellCols + c;
        const b = a + 1;
        const dIdx = topBase + (r + 1) * shellCols + c;
        const e = dIdx + 1;
        shellIdx.push(a, dIdx, b, b, dIdx, e);
      }
    }

    // Sculpted stratified front & back vertical rock faces
    const appendFace = (slice: SampledSlice, isFront: boolean): void => {
      const faceBase = shellPos.length / 3;
      const wideHalfSpan = slice.canyonWidth * 0.5 + 24;
      const innerSpan = slice.canyonWidth * 0.5 + 8;
      const dirSign = isFront ? -1 : 1;
      for (let v = 0; v <= shellVSteps; v++) {
        const vf = v / shellVSteps;
        for (let c = 0; c < shellCols; c++) {
          const u = (c / shellHSteps) * 2 - 1;
          const d = u * wideHalfSpan;
          const wx0 = slice.center.x + slice.right.x * d;
          const wz0 = slice.center.z + slice.right.z * d;
          const macro = fbm2D(wx0 * 0.035, wz0 * 0.035);
          const uClamped = THREE.MathUtils.clamp(d / innerSpan, -1, 1);
          const botArch =
            Math.abs(d) <= innerSpan
              ? (1 - uClamped * uClamped) * 0.35
              : -Math.min(7.5, (Math.abs(d) - innerSpan) * 0.55);
          const botY = slice.center.y + OVERHANG_CEILING_CLEARANCE_M + botArch;
          const shoulderLift = Math.pow(Math.abs(u), 1.8) * 6.5;
          const archDome = (1 - u * u) * 2.4;
          const topY =
            slice.center.y +
            OVERHANG_CEILING_CLEARANCE_M +
            8.5 +
            archDome +
            shoulderLift +
            macro * 3.8 +
            (hash2D(wx0 * 0.14, wz0 * 0.14) - 0.5) * 1.6;
          const wy = lerp(botY, topY, vf);
          const relief =
            smooth01(vf / 0.3) *
            (1 - smooth01((vf - 0.78) / 0.22)) *
            (fbm2D(d * 0.08, wy * 0.08) * 3.2 + (hash2D(d * 0.19, wy * 0.19) - 0.5) * 1.2);
          const wx = wx0 + slice.tangent.x * dirSign * relief;
          const wz = wz0 + slice.tangent.z * dirSign * relief;
          pushStrataVert(wx, wy, wz, d / 16, wy / 16, vf, v === 0 ? 0.55 : 0);
        }
      }
      for (let v = 0; v < shellVSteps; v++) {
        for (let c = 0; c < shellHSteps; c++) {
          const a = faceBase + v * shellCols + c;
          const b = a + 1;
          const dIdx = faceBase + (v + 1) * shellCols + c;
          const e = dIdx + 1;
          if (isFront) {
            shellIdx.push(a, dIdx, b, b, dIdx, e);
          } else {
            shellIdx.push(a, b, dIdx, b, e, dIdx);
          }
        }
      }
    };
    appendFace(frontSlice, true);
    appendFace(backSlice, false);

    const shellGeo = ctx.trackGeo(new THREE.BufferGeometry());
    shellGeo.setAttribute('position', new THREE.Float32BufferAttribute(shellPos, 3));
    shellGeo.setAttribute('uv', new THREE.Float32BufferAttribute(shellUvs, 2));
    shellGeo.setAttribute('color', new THREE.Float32BufferAttribute(shellCol, 3));
    shellGeo.setIndex(shellIdx);
    shellGeo.computeVertexNormals();
    const shellMat = ctx.trackMat(
      enhanceTerrainMaterial(
        new THREE.MeshStandardMaterial({
          vertexColors: true,
          map: groundTex.map,
          roughnessMap: groundTex.roughnessMap,
          normalMap: groundTex.normalMap,
          normalScale: new THREE.Vector2(pal.normalScale, pal.normalScale),
          roughness: pal.roughness,
          metalness: pal.metalness,
          flatShading: false,
          side: THREE.DoubleSide,
        }),
        ctx.biome
      )
    );
    const shellMesh = new THREE.Mesh(shellGeo, shellMat);
    shellMesh.receiveShadow = true;
    shellMesh.matrixAutoUpdate = false;
    ctx.group.add(shellMesh);

    // Dark steel clearance gantry housing + glowing amber warning lamps along the front lip
    const yaw = Math.atan2(-frontSlice.tangent.x, -frontSlice.tangent.z);
    const halfW = frontSlice.canyonWidth * 0.46;
    const gantryGeo = ctx.trackGeo(new THREE.BoxGeometry(halfW * 2.05, 0.85, 1.05));
    const gantryMat = ctx.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.45,
        metalness: 0.65,
      })
    );
    const gantry = new THREE.Mesh(gantryGeo, gantryMat);
    gantry.position.set(
      frontSlice.center.x,
      frontSlice.center.y + OVERHANG_CEILING_CLEARANCE_M + 0.55,
      frontSlice.center.z
    );
    gantry.rotation.y = yaw;
    gantry.matrixAutoUpdate = false;
    gantry.updateMatrix();
    ctx.group.add(gantry);

    for (const latFrac of [-0.75, -0.25, 0.25, 0.75]) {
      const d = latFrac * halfW;
      ctx.dummyObj.position.set(
        frontSlice.center.x + frontSlice.right.x * d - frontSlice.tangent.x * 0.22,
        frontSlice.center.y + OVERHANG_CEILING_CLEARANCE_M + 0.52,
        frontSlice.center.z + frontSlice.right.z * d - frontSlice.tangent.z * 0.22
      );
      ctx.dummyObj.rotation.set(0, yaw, 0);
      ctx.dummyObj.scale.set(2.8, 0.46, 0.78);
      ctx.dummyObj.updateMatrix();
      beaconMatrices.push(ctx.dummyObj.matrix.clone());
    }
  }

  if (beaconMatrices.length > 0) {
    const geo = ctx.trackGeo(new THREE.BoxGeometry(1, 1, 1));
    const mat = ctx.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xf97316,
        emissiveIntensity: 2.2,
        roughness: 0.25,
      })
    );
    ctx.createInstancedMesh(geo, mat, beaconMatrices);
  }
}

export function buildSingleCaveSpan(
  ctx: TrackBuilder,
  startIdx: number,
  endIdx: number,
  isStalactite: boolean,
  stalactiteMatrices: THREE.Matrix4[],
  crystalMatrices0: THREE.Matrix4[],
  crystalMatrices1: THREE.Matrix4[],
  portalMatrices: THREE.Matrix4[],
  portalArchMatrices: THREE.Matrix4[]
): void {
  const archSteps = 10;
  const cols = archSteps + 1;
  const rows = endIdx - startIdx + 1;
  if (rows < 2) return;

  const pal = BIOME_PALETTES[ctx.biome];
  const positions = new Float32Array(rows * cols * 3);
  const colors = new Float32Array(rows * cols * 3);
  const colDarkRock = new THREE.Color(pal.caveDark);
  const colInnerRock = new THREE.Color(pal.caveInner);
  const tmp = new THREE.Color();
  const peakHeight = isStalactite ? 9.8 : 14.5;

  for (let r = 0; r < rows; r++) {
    const s = ctx.slices[startIdx + r];
    const halfSpan = s.canyonWidth * 0.5 + 8;

    for (let c = 0; c < cols; c++) {
      const t = c / archSteps;
      const angle = t * Math.PI;
      const d = Math.cos(angle) * halfSpan;
      const archH = Math.sin(angle) * peakHeight + 1.4;

      const wx = s.center.x + s.right.x * d;
      const wz = s.center.z + s.right.z * d;
      const jag = (hash2D(wx * 0.14, wz * 0.14) - 0.5) * (isStalactite ? 2.6 : 2.1);
      const wy = s.center.y + archH + jag;

      const idx = (r * cols + c) * 3;
      positions[idx] = wx;
      positions[idx + 1] = wy;
      positions[idx + 2] = wz;

      tmp.copy(colDarkRock).lerp(colInnerRock, Math.sin(angle));
      colors[idx] = tmp.r;
      colors[idx + 1] = tmp.g;
      colors[idx + 2] = tmp.b;
    }

    if (isStalactite && r % 4 === 2) {
      for (const latFrac of [-0.52, 0.0, 0.52]) {
        if (hash2D(startIdx + r, latFrac * 19 + 7) < 0.32) continue;
        const d = latFrac * s.canyonWidth * 0.45;
        const coneLen = 4.2 + hash2D(r * 5, latFrac * 13) * 2.4;
        const roofY = s.center.y + peakHeight * Math.cos(latFrac * 0.9);
        ctx.dummyObj.position.set(
          s.center.x + s.right.x * d,
          roofY - coneLen * 0.42,
          s.center.z + s.right.z * d
        );
        ctx.dummyObj.rotation.set(Math.PI, hash2D(r, latFrac) * Math.PI, 0);
        ctx.dummyObj.scale.set(1.15, coneLen, 1.15);
        ctx.dummyObj.updateMatrix();
        stalactiteMatrices.push(ctx.dummyObj.matrix.clone());
      }
    }

    // Cave crystals every ~28m (instanced + pooled light anchor)
    if (r % 7 === 0) {
      const side = (r / 7) % 2 === 0 ? 1 : -1;
      const crystalPos = new THREE.Vector3(
        s.center.x + s.right.x * side * (s.canyonWidth * 0.48),
        s.center.y + 4.5,
        s.center.z + s.right.z * side * (s.canyonWidth * 0.48)
      );
      const useSecondColor = (r / 7) % 3 === 0;
      const crystalColorHex = useSecondColor ? pal.crystalColors[1] : pal.crystalColors[0];

      ctx.dummyObj.position.copy(crystalPos);
      ctx.dummyObj.rotation.set(0, 0, side * 0.45);
      ctx.dummyObj.scale.set(1, 1, 1);
      ctx.dummyObj.updateMatrix();
      if (useSecondColor) {
        crystalMatrices1.push(ctx.dummyObj.matrix.clone());
      } else {
        crystalMatrices0.push(ctx.dummyObj.matrix.clone());
      }

      ctx.caveAnchors.push({
        pos: crystalPos.clone().add(
          new THREE.Vector3(-s.right.x * side * 2, 0, -s.right.z * side * 2)
        ),
        color: new THREE.Color(crystalColorHex),
      });
    }
  }

  // Cave portal framing arches & boulders at entry & exit (placed strictly outside rideable width)
  for (const edgeIdx of [startIdx, endIdx]) {
    const es = ctx.slices[edgeIdx];
    const yaw = Math.atan2(-es.tangent.x, -es.tangent.z);
    // Sculpted overhanging rock portal archway framing the cave entrance/exit cleanly above ceiling
    const archScaleX = (es.canyonWidth * 0.5 + 5.8) / 12.8;
    const archScaleY = (peakHeight + 2.4) / 12.8;
    ctx.dummyObj.position.set(es.center.x, es.center.y - 0.8, es.center.z);
    ctx.dummyObj.rotation.set(0, yaw, 0);
    ctx.dummyObj.scale.set(archScaleX, archScaleY, 1.0);
    ctx.dummyObj.updateMatrix();
    portalArchMatrices.push(ctx.dummyObj.matrix.clone());

    for (const side of [-1, 1]) {
      const d = side * (es.canyonWidth * 0.5 + 5.2);
      ctx.dummyObj.position.set(
        es.center.x + es.right.x * d,
        es.center.y + 5.5,
        es.center.z + es.right.z * d
      );
      ctx.dummyObj.rotation.set(0.15, yaw + side * 0.4, -side * 0.25);
      ctx.dummyObj.scale.set(4.8, 7.2, 4.4);
      ctx.dummyObj.updateMatrix();
      portalMatrices.push(ctx.dummyObj.matrix.clone());
    }
  }

  const indices: number[] = [];
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, b, d);
      indices.push(b, e, d);

      ctx.insertTriIntoGrid(ctx.ceilingGrid, positions, a, b, d);
      ctx.insertTriIntoGrid(ctx.ceilingGrid, positions, b, e, d);
    }
  }

  const geo = ctx.trackGeo(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();

  const mat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 0.95,
      side: THREE.DoubleSide,
    })
  );
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  ctx.group.add(mesh);

  buildCavePortalRock(ctx, startIdx, endIdx, peakHeight, positions, cols);
}

/**
 * Cave portals: a sculpted, stratified rock face above the entry and exit arches (same
 * textured strata look as the Low-Overhang Gate face) and a rock cap over the whole cave, so
 * the cave reads as a tunnel cut through solid rock rather than a thin shell in the canyon.
 * The face's lower edge follows the arch rows exactly (no gaps) and its sides are buried in
 * the canyon walls. Visual only: the arch keeps providing the ceiling collision.
 */
export function buildCavePortalRock(
  ctx: TrackBuilder,
  startIdx: number,
  endIdx: number,
  peakHeight: number,
  archPos: Float32Array,
  archCols: number
): void {
  const pal = BIOME_PALETTES[ctx.biome];
  const rows = endIdx - startIdx + 1;
  const outerSteps = 5;
  const faceVSteps = 6;
  const colTerra = new THREE.Color(pal.terra);
  const colWallStrata = new THREE.Color(pal.wallStrataTint);
  const colSandstone = new THREE.Color(pal.sandstone);
  const colRim = new THREE.Color(pal.rim);
  const colDark = new THREE.Color(pal.caveDark).lerp(colTerra, 0.35);
  const strataCol = new THREE.Color();

  const pos: number[] = [];
  const uvs: number[] = [];
  const cols: number[] = [];
  const idx: number[] = [];

  const pushVert = (wx: number, wy: number, wz: number, u: number, v: number, heightFrac: number, edgeDark: number): void => {
    pos.push(wx, wy, wz);
    uvs.push(u, v);
    const macro = fbm2D(wx * 0.03, wz * 0.03);
    const band = 0.5 + 0.5 * Math.sin(wy * 0.42 + macro * 2.6);
    strataCol
      .copy(colTerra)
      .lerp(colWallStrata, band * 0.55)
      .lerp(colSandstone, Math.min(1, heightFrac * 1.15))
      .lerp(colRim, Math.max(0, heightFrac - 0.6) * 1.2);
    if (edgeDark > 0) strataCol.lerp(colDark, edgeDark);
    cols.push(strataCol.r, strataCol.g, strataCol.b);
  };

  /** Lateral sample offsets for one slice: buried outer wall columns, the arch columns, outer again. */
  const lateralSamples = (s: SampledSlice): number[] => {
    const halfW = s.canyonWidth * 0.5;
    const halfSpan = halfW + 8;
    const reachL = s.forkInnerSign === -1 ? Math.min(26, s.forkReach ?? 26) : 26;
    const reachR = s.forkInnerSign === 1 ? Math.min(26, s.forkReach ?? 26) : 26;
    const wl = Math.max(halfSpan + 2, halfW + reachL);
    const wr = Math.max(halfSpan + 2, halfW + reachR);
    const ds: number[] = [];
    for (let k = 0; k < outerSteps; k++) ds.push(-wl + ((wl - halfSpan) * k) / outerSteps);
    for (let c = archCols - 1; c >= 0; c--) ds.push(Math.cos((c / (archCols - 1)) * Math.PI) * halfSpan);
    for (let k = outerSteps - 1; k >= 0; k--) ds.push(wr - ((wr - halfSpan) * k) / outerSteps);
    return ds;
  };

  /** Rugged top of the rock mass: level with the canyon rim, sinking into the rim at the sides. */
  const capTopY = (s: SampledSlice, d: number, halfOuter: number): number => {
    const wx = s.center.x + s.right.x * d;
    const wz = s.center.z + s.right.z * d;
    const au = Math.min(1, Math.abs(d) / halfOuter);
    const hCenter = Math.max(peakHeight + 9, s.wallHeight + 3);
    const hEdge = Math.min(hCenter, s.wallHeight - 2);
    const macro = fbm2D(wx * 0.035, wz * 0.035);
    const jag = (hash2D(wx * 0.14, wz * 0.14) - 0.5) * 1.6;
    return s.center.y + lerp(hCenter, hEdge, Math.pow(au, 2.2)) + macro * 3.0 * (1 - au * 0.5) + jag;
  };

  const colsPerRow = outerSteps * 2 + archCols;

  // Rock cap over the whole cave (rows x colsPerRow)
  const capBase = 0;
  for (let r = 0; r < rows; r++) {
    const s = ctx.slices[startIdx + r];
    const ds = lateralSamples(s);
    const halfOuter = Math.max(Math.abs(ds[0]), Math.abs(ds[ds.length - 1]));
    for (const d of ds) {
      const wy = capTopY(s, d, halfOuter);
      pushVert(
        s.center.x + s.right.x * d,
        wy,
        s.center.z + s.right.z * d,
        d / 16,
        s.distance / 16,
        0.85,
        0
      );
    }
  }
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < colsPerRow - 1; c++) {
      const a = capBase + r * colsPerRow + c;
      const b = a + 1;
      const dI = a + colsPerRow;
      const e = dI + 1;
      idx.push(a, dI, b, b, dI, e);
    }
  }

  // Entry and exit faces: arch edge (exact arch vertices) up to the cap's front/back row
  const appendFace = (r: number, isEntry: boolean): void => {
    const s = ctx.slices[startIdx + r];
    const ds = lateralSamples(s);
    const halfOuter = Math.max(Math.abs(ds[0]), Math.abs(ds[ds.length - 1]));
    const dirSign = isEntry ? -1 : 1;
    const faceBase = pos.length / 3;
    for (let v = 0; v <= faceVSteps; v++) {
      const vf = v / faceVSteps;
      for (let k = 0; k < ds.length; k++) {
        const d = ds[k];
        let bx: number;
        let by: number;
        let bz: number;
        const archC = k - outerSteps;
        if (archC >= 0 && archC < archCols) {
          // Arch columns were pushed in reverse order (c = archCols-1 .. 0)
          const c = archCols - 1 - archC;
          const ai = (r * archCols + c) * 3;
          bx = archPos[ai];
          by = archPos[ai + 1];
          bz = archPos[ai + 2];
        } else {
          bx = s.center.x + s.right.x * d;
          by = s.center.y + 0.5;
          bz = s.center.z + s.right.z * d;
        }
        const tx = s.center.x + s.right.x * d;
        const tz = s.center.z + s.right.z * d;
        const ty = capTopY(s, d, halfOuter);
        const wy = lerp(by, ty, vf);
        const relief =
          smooth01(vf / 0.3) *
          (1 - smooth01((vf - 0.72) / 0.28)) *
          (fbm2D(d * 0.08, wy * 0.08) * 3.4 + (hash2D(d * 0.19, wy * 0.19) - 0.5) * 1.3);
        const wx = lerp(bx, tx, vf) + s.tangent.x * dirSign * relief;
        const wz = lerp(bz, tz, vf) + s.tangent.z * dirSign * relief;
        pushVert(wx, wy, wz, d / 16, wy / 16, vf, v === 0 ? 0.5 : v === 1 ? 0.2 : 0);
      }
    }
    for (let v = 0; v < faceVSteps; v++) {
      for (let k = 0; k < colsPerRow - 1; k++) {
        const a = faceBase + v * colsPerRow + k;
        const b = a + 1;
        const dI = a + colsPerRow;
        const e = dI + 1;
        if (isEntry) idx.push(a, dI, b, b, dI, e);
        else idx.push(a, b, dI, b, e, dI);
      }
    }
  };
  appendFace(0, true);
  appendFace(rows - 1, false);

  const groundTex = getBiomeGroundTextures(ctx.biome);
  const geo = ctx.trackGeo(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  const mat = ctx.trackMat(
    enhanceTerrainMaterial(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: groundTex.map,
        roughnessMap: groundTex.roughnessMap,
        normalMap: groundTex.normalMap,
        normalScale: new THREE.Vector2(pal.normalScale, pal.normalScale),
        roughness: pal.roughness,
        metalness: pal.metalness,
        flatShading: false,
        side: THREE.DoubleSide,
      }),
      ctx.biome
    )
  );
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  ctx.group.add(mesh);
}
