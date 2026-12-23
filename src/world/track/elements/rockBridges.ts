import * as THREE from 'three';
import { BIOME_PALETTES, getBiomeGroundTextures, TRACK_FEATURE_COLORS } from '../../BiomeTextures';
import type { TrackBuilder } from '../../TrackBuilder';
import type { SampledSlice } from '../trackTypes';
import { fbm2D, hash2D, lerp, smooth01 } from '../trackMath';
import {
  buildRockSpanLayout,
  ROCK_SPAN_CHASM_DEPTH_M,
  ROCK_SPAN_CHASM_MARGIN_M,
  rockSpanErode,
  rockSpanGapHalf,
  rockSpanPresent,
  rockSpanRunAt,
  type RockSpanLayout,
} from '../featureShapes';
import { collectFeatureSpans } from './surfaceOverlays';
import { enhanceTerrainMaterial } from '../terrainShader';

/**
 * Rock Bridge Pair: two parallel rock spans over an open chasm with crossover slabs.
 */

/** Layout of the Rock Bridge Pair span that slice `s` belongs to (cached per span). */
export function rockSpanLayoutFor(ctx: TrackBuilder, s: SampledSlice): RockSpanLayout {
  const d0 = s.featSpanStart ?? s.distance;
  let layout = ctx.rockSpanLayouts.get(d0);
  if (!layout) {
    layout = buildRockSpanLayout(d0, Math.max(1, (s.featSpanEnd ?? s.distance) - d0));
    ctx.rockSpanLayouts.set(d0, layout);
  }
  return layout;
}

/**
 * Rock Bridge Pair ("Twin Void Spans"): two natural rock spans across the open chasm, from the
 * cliff where the canyon floor ends to the cliff on the far side. Each span is a solid rock
 * ribbon (biome ground texture on the deck, stratified rock flanks and an arched keel that
 * thickens into the saddle pillars). Collapsed stretches leave jagged broken ends with rubble and
 * fallen chunks; the span about to collapse shows glowing amber fissures and the intact span is marked
 * by emerald crystals at each decision saddle. The deck tops are the only ground there.
 */
export function buildRockTwinSpans(
  ctx: TrackBuilder,
  terrainPos: Float32Array,
  cols: number,
  colLatNorms: Float64Array
): void {
  const spans = collectFeatureSpans(ctx, (s) => s.variant === 'rock_bridge_pair');
  if (spans.length === 0) return;
  const n = ctx.slices.length;
  const pal = BIOME_PALETTES[ctx.biome];
  const colGroove = new THREE.Color(pal.groove);
  const colDirtEdge = new THREE.Color(pal.dirtEdge);
  const colTerra = new THREE.Color(pal.terra);
  const colStrata = new THREE.Color(pal.wallStrataTint);
  const colSandstone = new THREE.Color(pal.sandstone);
  const colDark = new THREE.Color(pal.caveDark).lerp(colTerra, 0.3);
  const colAbyss = new THREE.Color(TRACK_FEATURE_COLORS.voidAbyss);
  const colScorch = new THREE.Color(0x9a3412);
  const tmp = new THREE.Color();

  const pos: number[] = [];
  const uvs: number[] = [];
  const vcols: number[] = [];
  const idx: number[] = [];
  const groundTris: number[] = [];
  const deckNormals: number[] = [];
  const abyssPos: number[] = [];
  const abyssIdx: number[] = [];
  const crackPos: number[] = [];
  const crackCol: number[] = [];
  const crackIdx: number[] = [];
  const crystalMatrices: THREE.Matrix4[] = [];

  const pushV = (x: number, y: number, z: number, u: number, v: number, c: THREE.Color): number => {
    pos.push(x, y, z);
    uvs.push(u, v);
    vcols.push(c.r, c.g, c.b);
    return pos.length / 3 - 1;
  };
  const strataColor = (wx: number, wy: number, wz: number, dark: number): THREE.Color => {
    const macro = fbm2D(wx * 0.03, wz * 0.03);
    const band = 0.5 + 0.5 * Math.sin(wy * 0.42 + macro * 2.6);
    return tmp
      .copy(colTerra)
      .lerp(colStrata, band * 0.55)
      .lerp(colSandstone, 0.22)
      .lerp(colDark, THREE.MathUtils.clamp(dark, 0, 0.8));
  };
  // Glowing fissure strip: hot core fading to black at the sides (drawn additively)
  const crackOffs = [-2.8, -0.9, 0, 0.9, 2.8];
  const crackShade = [
    new THREE.Color(0x000000),
    new THREE.Color(0xd9480f),
    new THREE.Color(0xffc46b),
    new THREE.Color(0xd9480f),
    new THREE.Color(0x000000),
  ];
  const pushCrack = (
    pA: THREE.Vector3,
    pB: THREE.Vector3,
    sideA: THREE.Vector3,
    sideB: THREE.Vector3,
    wA: number,
    wB: number
  ): void => {
    const b = crackPos.length / 3;
    for (const [p, sd, w] of [
      [pA, sideA, wA],
      [pB, sideB, wB],
    ] as const) {
      for (let k = 0; k < crackOffs.length; k++) {
        const o = crackOffs[k] * w;
        crackPos.push(p.x + sd.x * o, p.y + sd.y * o, p.z + sd.z * o);
        crackCol.push(crackShade[k].r, crackShade[k].g, crackShade[k].b);
      }
    }
    const L = crackOffs.length;
    for (let k = 0; k < L - 1; k++) {
      const a = b + k;
      crackIdx.push(a, a + L, a + 1, a + 1, a + L, a + L + 1);
    }
  };
  /** Triangle wound so that its face normal points along (fx, fy, fz). */
  const pushTriFacing = (a: number, b: number, c: number, fx: number, fy: number, fz: number): void => {
    const ax = pos[a * 3], ay = pos[a * 3 + 1], az = pos[a * 3 + 2];
    const ux = pos[b * 3] - ax, uy = pos[b * 3 + 1] - ay, uz = pos[b * 3 + 2] - az;
    const vx = pos[c * 3] - ax, vy = pos[c * 3 + 1] - ay, vz = pos[c * 3 + 2] - az;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    if (nx * fx + ny * fy + nz * fz >= 0) idx.push(a, b, c);
    else idx.push(a, c, b);
  };

  // Top samples per span: with merged spans they land exactly on the terrain floor columns, so
  // the decks weld seamlessly onto the canyon floor at both cliffs.
  const lateralSteps = cols - 1;
  const cMid = lateralSteps / 2;
  let cWallR = cMid + 1;
  while (cWallR < lateralSteps && Math.abs(colLatNorms[cWallR]) <= 0.55 + 1e-5) cWallR++;
  const cWallL = lateralSteps - cWallR;
  const topN = cWallR - cMid + 1;
  const topU: number[] = [];
  for (let k = 0; k < topN; k++) topU.push(k === topN - 1 ? 1 : colLatNorms[cMid + k] / 0.55);

  const keelDepth = (layout: RockSpanLayout, x: number): number => {
    const run = rockSpanRunAt(layout, x);
    if (!run) return 15;
    const u = (x - run.start) / Math.max(1, run.end - run.start);
    return 3.4 + 11.6 * Math.pow(1 - Math.sin(Math.PI * u), 1.6);
  };

  for (const [start, end] of spans) {
    const layout = rockSpanLayoutFor(ctx, ctx.slices[start]);
    const d0 = ctx.slices[start].featSpanStart ?? ctx.slices[start].distance;
    const rA = Math.max(0, start - 1);
    const rB = Math.min(n - 1, end + 1);
    const xOf = (r: number): number => ctx.slices[r].distance - d0;

    // ---- The two spans ----
    const buildRing = (r: number, side: -1 | 1, weld: boolean, jagDir: number): number[] => {
      const s = ctx.slices[r];
      const x = xOf(r);
      const halfW = s.canyonWidth * 0.5;
      const tanB = Math.tan(s.bankingRad);
      const gapHalf = weld ? 0 : rockSpanGapHalf(layout, x);
      // Heat-scorched deck on the doomed span around its collapse (readable from the saddle)
      const run = weld ? null : rockSpanRunAt(layout, x);
      const scorch =
        run && side === run.doomed
          ? 0.42 *
            Math.max(
              smooth01((x - (run.breakStart - 34)) / 30) * (x < run.breakStart ? 1 : 0),
              smooth01((run.breakEnd + 14 - x) / 12) * (x >= run.breakEnd ? 1 : 0)
            )
          : 0;
      const outer = halfW - (weld ? 0 : rockSpanErode(layout, x, side));
      const ring: number[] = [];
      let dMin = Infinity;
      let dMax = -Infinity;
      let yAtMin = s.center.y;
      let yAtMax = s.center.y;
      for (let k = 0; k < topN; k++) {
        const kk = side > 0 ? k : topN - 1 - k;
        let d = side * (gapHalf + topU[kk] * (outer - gapHalf));
        let wx: number;
        let wy: number;
        let wz: number;
        if (weld) {
          const ti = (r * cols + cMid + side * kk) * 3;
          wx = terrainPos[ti];
          wy = terrainPos[ti + 1];
          wz = terrainPos[ti + 2];
          d = (wx - s.center.x) * s.right.x + (wz - s.center.z) * s.right.z;
        } else {
          wx = s.center.x + s.right.x * d;
          wy = s.center.y + d * tanB;
          wz = s.center.z + s.right.z * d;
        }
        if (jagDir !== 0) {
          // Ragged broken edge of a collapsed stretch
          const j = (hash2D(r * 7.3 + kk * 1.7, side * 3.1) - 0.3) * 3.2 * jagDir;
          wx += s.tangent.x * j;
          wz += s.tangent.z * j;
        }
        if (d < dMin) {
          dMin = d;
          yAtMin = wy;
        }
        if (d > dMax) {
          dMax = d;
          yAtMax = wy;
        }
        const uTop = Math.abs(d) / halfW;
        tmp.copy(colGroove).lerp(colDirtEdge, 0.2 + uTop * 0.35);
        if (topU[kk] > 0.9 || (kk === 0 && gapHalf > 0.4)) tmp.lerp(colSandstone, 0.3);
        if (scorch > 0) tmp.lerp(colScorch, scorch);
        tmp.offsetHSL(0, 0, (hash2D(wx * 0.23, wz * 0.23) - 0.5) * 0.065);
        const vi = pushV(wx, wy, wz, d / 16, s.distance / 16, tmp);
        ring.push(vi);
        // Deck tops keep the flat deck normal (no dark seam where the two spans meet)
        const isInnerEdge = k === (side > 0 ? 0 : topN - 1);
        if ((k > 0 && k < topN - 1) || (isInnerEdge && gapHalf < 0.5)) {
          deckNormals.push(vi, -tanB * s.right.x, 1, -tanB * s.right.z);
        }
      }
      // Flanks and arched keel (ring continues down the right flank, along the keel, up the left)
      const K = weld ? 16 : keelDepth(layout, x);
      const lower: Array<[number, number, number]> = [
        [dMax + 0.45, -1.3, 0],
        [dMax + 0.9, -3.2, 0],
        [lerp(dMax, dMin, 0.22), -K * 0.7, 1],
        [lerp(dMax, dMin, 0.5), -K, 1],
        [lerp(dMax, dMin, 0.78), -K * 0.7, 1],
        [dMin - 0.9, -3.2, 0],
        [dMin - 0.45, -1.3, 0],
      ];
      for (let li = 0; li < lower.length; li++) {
        const [dl, yOff, isKeel] = lower[li];
        const bx = s.center.x + s.right.x * dl;
        const bz = s.center.z + s.right.z * dl;
        const nA = fbm2D(bx * 0.09 + side * 7, bz * 0.09);
        const nB = hash2D(bx * 0.31, bz * 0.31) - 0.5;
        const flankSign = li < 2 ? 1 : li > 4 ? -1 : 0;
        const dd = dl + flankSign * (nA * 1.1 + nB * 0.4);
        let wx = s.center.x + s.right.x * dd;
        let wz = s.center.z + s.right.z * dd;
        const deckRef = li < 2 ? yAtMax : li > 4 ? yAtMin : lerp(yAtMax, yAtMin, (dl - dMax) / (dMin - dMax || 1));
        const wy = deckRef + yOff + (isKeel ? nA * K * 0.28 + nB * 1.2 : nB * 0.9);
        if (jagDir !== 0) {
          const j = (hash2D(r * 3.7 + li * 2.3, side * 5.9) - 0.5) * 3.0 * jagDir;
          wx += s.tangent.x * j;
          wz += s.tangent.z * j;
        }
        const c = strataColor(wx, wy, wz, isKeel ? 0.5 : 0.12);
        ring.push(pushV(wx, wy, wz, s.distance / 16, (wy + Math.abs(dd)) / 16, c));
      }
      return ring;
    };

    const stripRings = (A: number[], B: number[]): void => {
      const L = A.length;
      for (let i = 0; i < L; i++) {
        const j = (i + 1) % L;
        idx.push(A[i], A[j], B[i], A[j], B[j], B[i]);
        if (i < topN - 1) groundTris.push(A[i], B[i], A[j], A[j], B[i], B[j]);
      }
    };

    const capRing = (ring: number[], r: number, jagDir: number): void => {
      const s = ctx.slices[r];
      let cx = 0;
      let cy = 0;
      let cz = 0;
      for (const v of ring) {
        cx += pos[v * 3];
        cy += pos[v * 3 + 1];
        cz += pos[v * 3 + 2];
      }
      cx = cx / ring.length - s.tangent.x * jagDir * 1.6;
      cy = cy / ring.length;
      cz = cz / ring.length - s.tangent.z * jagDir * 1.6;
      const centre = pushV(cx, cy, cz, s.distance / 16, cy / 16, strataColor(cx, cy, cz, 0.05).lerp(colSandstone, 0.35));
      for (let i = 0; i < ring.length; i++) {
        const j = (i + 1) % ring.length;
        pushTriFacing(centre, ring[i], ring[j], s.tangent.x * jagDir, 0, s.tangent.z * jagDir);
      }
    };

    for (const side of [-1, 1] as const) {
      const present = (r: number): boolean =>
        r === rA || r === rB || rockSpanPresent(layout, xOf(r), side);
      let r = rA;
      while (r <= rB) {
        if (!present(r)) {
          r++;
          continue;
        }
        const p0 = r;
        while (r <= rB && present(r)) r++;
        const p1 = r - 1;
        if (p1 <= p0) continue;
        let prev: number[] | null = null;
        for (let q = p0; q <= p1; q++) {
          const weld = q === rA || q === rB;
          const jagDir = q === p1 && p1 < rB ? 1 : q === p0 && p0 > rA ? -1 : 0;
          const ring = buildRing(q, side, weld, jagDir);
          if (prev) stripRings(prev, ring);
          if (jagDir !== 0) capRing(ring, q, jagDir);
          prev = ring;
        }
      }
    }

    // ---- Saddle pillars rising out of the abyss ----
    for (const [sx0, sx1] of layout.saddles) {
      const xm = (sx0 + sx1) * 0.5;
      let rm = start;
      while (rm < end && xOf(rm + 1) <= xm) rm++;
      const s = ctx.slices[rm];
      const halfW = s.canyonWidth * 0.5;
      const axisA = halfW * 0.86;
      const axisB = Math.max(10, Math.min(15, (sx1 - sx0) * 0.3));
      const levels: Array<[number, number]> = [
        [-3, 1.0],
        [-12, 0.9],
        [-26, 0.74],
        [-46, 0.63],
        [-72, 0.66],
        [-104, 0.76],
        [-ROCK_SPAN_CHASM_DEPTH_M - 4, 0.92],
      ];
      const segs = 18;
      const base = pos.length / 3;
      for (const [yOff, f] of levels) {
        for (let k = 0; k <= segs; k++) {
          const th = ((k % segs) / segs) * Math.PI * 2;
          const ca = Math.cos(th);
          const sa = Math.sin(th);
          const noise = fbm2D(Math.cos(th) * 1.6 + rm, Math.sin(th) * 1.6 + yOff * 0.05) * 0.24;
          const lx = ca * axisA * f * (1 + noise);
          const lz = sa * axisB * f * (1 + noise);
          const wx = s.center.x + s.right.x * lx + s.tangent.x * lz;
          const wz = s.center.z + s.right.z * lx + s.tangent.z * lz;
          const wy = s.center.y + yOff + (hash2D(k * 3.1 + rm, yOff) - 0.5) * 2.0;
          const c = strataColor(wx, wy, wz, 0.15 + (-yOff / ROCK_SPAN_CHASM_DEPTH_M) * 0.55);
          pushV(wx, wy, wz, ((k / segs) * (axisA + axisB) * 3.2) / 16, wy / 16, c);
        }
      }
      const ringLen = segs + 1;
      for (let l = 0; l < levels.length - 1; l++) {
        for (let k = 0; k < segs; k++) {
          const a = base + l * ringLen + k;
          const b = a + 1;
          const c2 = a + ringLen;
          const e = c2 + 1;
          idx.push(a, c2, b, b, c2, e);
        }
      }
    }

    // ---- Cliffs where the canyon floor ends (entry and far side) ----
    for (const [r, faceDir, nextR] of [
      [rA, 1, Math.min(n - 1, rA + 1)],
      [rB, -1, Math.max(0, rB - 1)],
    ] as const) {
      const s = ctx.slices[r];
      const bottomY = s.center.y - ROCK_SPAN_CHASM_DEPTH_M - 2;
      const vLevels = [0, 0.03, 0.09, 0.2, 0.36, 0.56, 0.78, 1];
      const width = cWallR - cWallL + 1;
      const base = pos.length / 3;
      for (const vf of vLevels) {
        for (let c = cWallL; c <= cWallR; c++) {
          const ti = (r * cols + c) * 3;
          const tx = terrainPos[ti];
          const ty = terrainPos[ti + 1];
          const tz = terrainPos[ti + 2];
          const d = (tx - s.center.x) * s.right.x + (tz - s.center.z) * s.right.z;
          const edge = c === cWallL || c === cWallR;
          // The outer edges flare out to meet the chasm walls at depth
          const flare = edge ? Math.sign(d) * ROCK_SPAN_CHASM_MARGIN_M * smooth01(vf / 0.25) : 0;
          const wy = lerp(ty, bottomY, vf);
          const relief =
            smooth01(vf / 0.06) *
            (fbm2D(d * 0.07 + r, wy * 0.05) * 5.0 + (hash2D(d * 0.21, wy * 0.21) - 0.5) * 1.6);
          const wx = tx + s.right.x * flare + s.tangent.x * faceDir * relief;
          const wz = tz + s.right.z * flare + s.tangent.z * faceDir * relief;
          const col = strataColor(wx, wy, wz, vf * 0.85);
          if (vf > 0.5) col.lerp(colAbyss, (vf - 0.5) * 1.2);
          pushV(wx, wy, wz, d / 16, wy / 16, col);
        }
      }
      for (let l = 0; l < vLevels.length - 1; l++) {
        for (let k = 0; k < width - 1; k++) {
          const a = base + l * width + k;
          const b = a + 1;
          const c2 = a + width;
          const e = c2 + 1;
          pushTriFacing(a, b, c2, s.tangent.x * faceDir, 0, s.tangent.z * faceDir);
          pushTriFacing(b, e, c2, s.tangent.x * faceDir, 0, s.tangent.z * faceDir);
        }
      }
      // Close the corners between the cliff and the first chasm-wall row
      const ns = ctx.slices[nextR];
      for (const [cEdge, k] of [
        [cWallL, 0],
        [cWallR, width - 1],
      ] as const) {
        const top = base + k;
        const bottom = base + (vLevels.length - 1) * width + k;
        const ti = (nextR * cols + cEdge) * 3;
        const wall = pushV(
          terrainPos[ti],
          terrainPos[ti + 1],
          terrainPos[ti + 2],
          0,
          terrainPos[ti + 1] / 16,
          strataColor(terrainPos[ti], terrainPos[ti + 1], terrainPos[ti + 2], 0.8)
        );
        const side = cEdge === cWallL ? -1 : 1;
        pushTriFacing(top, bottom, wall, -ns.right.x * side, 0, -ns.right.z * side);
      }
    }

    // ---- Dark abyss floor far below ----
    {
      const aBase = abyssPos.length / 3;
      let rowsOut = 0;
      for (let r = rA; r <= rB; r++) {
        const s = ctx.slices[r];
        const w = s.canyonWidth * 0.5 + ROCK_SPAN_CHASM_MARGIN_M + 3;
        const y = s.center.y - ROCK_SPAN_CHASM_DEPTH_M + 1;
        abyssPos.push(s.center.x - s.right.x * w, y, s.center.z - s.right.z * w);
        abyssPos.push(s.center.x + s.right.x * w, y, s.center.z + s.right.z * w);
        rowsOut++;
      }
      for (let k = 0; k < rowsOut - 1; k++) {
        const a = aBase + k * 2;
        abyssIdx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }

    // ---- Readability cues: emerald crystals on the intact span, amber fissures on the doomed one ----
    const rowAt = (x: number): number => {
      let r = start;
      while (r < end && xOf(r + 1) <= x) r++;
      return r;
    };
    const deckPoint = (s: SampledSlice, d: number, lift: number): THREE.Vector3 =>
      new THREE.Vector3(
        s.center.x + s.right.x * d,
        s.center.y + d * Math.tan(s.bankingRad) + lift,
        s.center.z + s.right.z * d
      );

    for (let ri = 0; ri < layout.runs.length; ri++) {
      const run = layout.runs[ri];
      const safe = (run.doomed === 1 ? -1 : 1) as -1 | 1;

      // Emerald crystal clusters on the intact span's outer edge: on the saddle before the split
      // and just after the split
      for (const cx of [run.start - 14, run.start + 10, run.start + 28]) {
        if (cx < 4) continue;
        const s = ctx.slices[rowAt(cx)];
        const halfW = s.canyonWidth * 0.5;
        const outer = halfW - rockSpanErode(layout, cx, safe) - 0.45;
        const yaw = Math.atan2(-s.tangent.x, -s.tangent.z);
        for (let k = 0; k < 3; k++) {
          const seed = ri * 31 + cx * 0.7 + k * 5;
          const along = (k - 1) * 1.3 + (hash2D(seed, 3) - 0.5) * 0.6;
          const inward = k === 1 ? 0 : 0.5 + hash2D(seed, 5) * 0.4;
          const p = deckPoint(s, safe * (outer - inward), 0.35);
          p.x += s.tangent.x * along;
          p.z += s.tangent.z * along;
          const h = k === 1 ? 3.1 : 1.8 + hash2D(seed, 7) * 0.8;
          ctx.dummyObj.position.copy(p);
          ctx.dummyObj.rotation.set((hash2D(seed, 9) - 0.5) * 0.3, yaw + hash2D(seed, 11) * Math.PI, safe * (0.25 + hash2D(seed, 13) * 0.25));
          ctx.dummyObj.scale.set(0.7, h, 0.7);
          ctx.dummyObj.updateMatrix();
          crystalMatrices.push(ctx.dummyObj.matrix.clone());
        }
      }

      // Amber fissures spreading along the doomed span up to the break: zig-zag glowing seams
      // that widen and branch as they approach the collapse
      const fx0 = run.start + 6;
      const fx1 = run.breakStart;
      const r0 = rowAt(fx0);
      const r1 = rowAt(fx1);
      const laneD = (s: SampledSlice, x: number): number => {
        const halfW = s.canyonWidth * 0.5;
        const g = rockSpanGapHalf(layout, x);
        return run.doomed * (g + (halfW - g) * 0.5);
      };
      const across = (s: SampledSlice): THREE.Vector3 =>
        new THREE.Vector3(s.right.x, Math.tan(s.bankingRad), s.right.z);
      const along = (s: SampledSlice): THREE.Vector3 => new THREE.Vector3(s.tangent.x, 0, s.tangent.z);
      let prevP: THREE.Vector3 | null = null;
      let prevW = 0;
      let prevS: SampledSlice | null = null;
      for (let r = r0; r <= r1; r++) {
        const s = ctx.slices[r];
        const x = xOf(r);
        const t = THREE.MathUtils.clamp((x - fx0) / Math.max(1, fx1 - fx0), 0, 1);
        const wander = Math.sin(x * 0.05 + ri * 2.3) * 1.3 + (hash2D(r * 1.3, ri) - 0.5) * 2.4;
        const p = deckPoint(s, laneD(s, x) + wander, 0.05);
        const w = 0.05 + 0.2 * Math.pow(t, 1.2);
        if (prevP && prevS) {
          // Extra kink between rows so the seam reads as a fracture, not a painted line
          const mid = prevP.clone().lerp(p, 0.5).addScaledVector(across(s), (hash2D(r * 4.7, ri * 1.9) - 0.5) * 1.6);
          pushCrack(prevP, mid, across(prevS), across(s), prevW, (prevW + w) * 0.5);
          pushCrack(mid, p, across(s), across(s), (prevW + w) * 0.5, w);
        }
        if ((r - r0) % 2 === 1 && t > 0.1) {
          // Side branch toward one edge of the span, kinked once
          const dir = hash2D(r * 2.1, ri * 3.3) < 0.5 ? -1 : 1;
          const len = 1.5 + hash2D(r, ri * 7) * 3.0 * (0.4 + t);
          const q1 = p.clone().addScaledVector(across(s), dir * len * 0.5).addScaledVector(along(s), 1.4);
          const q2 = q1.clone().addScaledVector(across(s), dir * len * 0.5).addScaledVector(along(s), 0.2 + hash2D(r, 3) * 1.6);
          pushCrack(p, q1, along(s), along(s), w * 0.65, w * 0.35);
          pushCrack(q1, q2, along(s), along(s), w * 0.35, 0.02);
        }
        prevP = p;
        prevW = w;
        prevS = s;
      }
      // Transverse cracks across the span right before the break
      for (const back of [4, 10, 17]) {
        const s = ctx.slices[rowAt(run.breakStart - back)];
        const halfW = s.canyonWidth * 0.5;
        const g = rockSpanGapHalf(layout, run.breakStart - back);
        const inner = run.doomed * (g + 0.5);
        const outerD = run.doomed * (halfW - 0.5);
        const steps = 6;
        const wT = back < 12 ? 0.16 : 0.09;
        let last: THREE.Vector3 | null = null;
        for (let k = 0; k <= steps; k++) {
          const d = lerp(inner, outerD, k / steps);
          const p = deckPoint(s, d, 0.05);
          p.addScaledVector(along(s), (hash2D(k * 3.3 + back, ri * 5.1) - 0.5) * 1.8);
          if (last) pushCrack(last, p, along(s), along(s), wT, wT);
          last = p;
        }
      }

      // Rubble on both broken edges
      for (const [bx, dir] of [
        [run.breakStart, -1],
        [run.breakEnd, 1],
      ] as const) {
        const s = ctx.slices[rowAt(bx)];
        for (let k = 0; k < 3; k++) {
          const seed = ri * 17 + bx * 0.3 + k * 11;
          const d = laneD(s, bx) + (hash2D(seed, 3) - 0.5) * 6;
          const p = deckPoint(s, d, 0.2);
          p.x += s.tangent.x * dir * (1 + hash2D(seed, 5) * 2.5);
          p.z += s.tangent.z * dir * (1 + hash2D(seed, 5) * 2.5);
          const sc = 0.7 + hash2D(seed, 7) * 0.8;
          ctx.pushRockInstance(
            k % 3,
            p,
            new THREE.Euler(hash2D(seed, 9) * 3, hash2D(seed, 11) * 6, hash2D(seed, 13) * 3),
            new THREE.Vector3(sc * 1.2, sc, sc),
            pal.terra,
            (hash2D(seed, 15) - 0.5) * 0.1
          );
        }
      }
      // Fallen chunks wedged against the chasm wall below the collapse
      for (let k = 0; k < 6; k++) {
        const seed = ri * 23 + k * 13 + run.breakStart * 0.1;
        const bx = lerp(run.breakStart + 4, run.breakEnd - 4, hash2D(seed, 3));
        const s = ctx.slices[rowAt(bx)];
        const sc = 1.6 + hash2D(seed, 9) * 2.6;
        const d = run.doomed * (s.canyonWidth * 0.5 + ROCK_SPAN_CHASM_MARGIN_M - sc * 0.35);
        const p = deckPoint(s, d, -(16 + Math.pow(hash2D(seed, 7), 1.3) * 70));
        ctx.pushRockInstance(
          (k + 1) % 3,
          p,
          new THREE.Euler(hash2D(seed, 11) * 6, hash2D(seed, 13) * 6, hash2D(seed, 15) * 6),
          new THREE.Vector3(sc * (0.9 + hash2D(seed, 17) * 0.5), sc * 0.8, sc),
          pal.terra,
          (hash2D(seed, 19) - 0.5) * 0.12
        );
      }
    }
  }

  // ---- Meshes ----
  const posArr = new Float32Array(pos);
  for (let t = 0; t < groundTris.length; t += 3) {
    ctx.insertTriIntoGrid(ctx.groundGrid, posArr, groundTris[t], groundTris[t + 1], groundTris[t + 2]);
  }
  const groundTex = getBiomeGroundTextures(ctx.biome);
  const geo = ctx.trackGeo(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(vcols, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const nrm = geo.getAttribute('normal') as THREE.BufferAttribute;
  for (let t = 0; t < deckNormals.length; t += 4) {
    const nx = deckNormals[t + 1];
    const ny = deckNormals[t + 2];
    const nz = deckNormals[t + 3];
    const inv = 1 / Math.hypot(nx, ny, nz);
    nrm.setXYZ(deckNormals[t], nx * inv, ny * inv, nz * inv);
  }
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

  if (abyssIdx.length > 0) {
    const aGeo = ctx.trackGeo(new THREE.BufferGeometry());
    aGeo.setAttribute('position', new THREE.Float32BufferAttribute(abyssPos, 3));
    aGeo.setIndex(abyssIdx);
    aGeo.computeBoundingBox();
    aGeo.computeBoundingSphere();
    const aMat = ctx.trackMat(
      new THREE.MeshBasicMaterial({ color: colAbyss.clone().multiplyScalar(0.45), side: THREE.DoubleSide })
    );
    const aMesh = new THREE.Mesh(aGeo, aMat);
    aMesh.matrixAutoUpdate = false;
    ctx.group.add(aMesh);
  }

  if (crackIdx.length > 0) {
    const cGeo = ctx.trackGeo(new THREE.BufferGeometry());
    cGeo.setAttribute('position', new THREE.Float32BufferAttribute(crackPos, 3));
    cGeo.setAttribute('color', new THREE.Float32BufferAttribute(crackCol, 3));
    cGeo.setIndex(crackIdx);
    cGeo.computeBoundingBox();
    cGeo.computeBoundingSphere();
    const cMat = ctx.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -4,
      })
    );
    const cMesh = new THREE.Mesh(cGeo, cMat);
    cMesh.matrixAutoUpdate = false;
    ctx.group.add(cMesh);
  }

  if (crystalMatrices.length > 0) {
    const crystalGeo = ctx.trackGeo(new THREE.OctahedronGeometry(1, 0));
    crystalGeo.scale(1, 0.5, 1);
    const crystalMat = ctx.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x34d399,
        emissive: 0x10b981,
        emissiveIntensity: 1.6,
        roughness: 0.25,
        flatShading: true,
      })
    );
    ctx.createInstancedMesh(crystalGeo, crystalMat, crystalMatrices);
  }
}
