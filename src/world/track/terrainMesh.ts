import * as THREE from 'three';
import { blendRoadShading } from './surfaceTransitions';
import { applyStarlightSeams } from './starlightSeams';
import { sculptWalls, strata } from './sculptWalls';
import {
  trackPalette,
  getBiomeGravelColor,
  getBiomeGroundTextures,
  getFloatingRockTextures,
  HAZARD_CORE_U,
  TRACK_FEATURE_COLORS,
} from '../BiomeTextures';
import {
  ASYM_FORK_DIVIDER_X,
  getIonConduitCenter,
  getLunarCraterSample,
  getSiltRibbonCenter,
  getThermalStreamCenter,
  ION_CONDUIT_HALF_WIDTH,
  SILT_RIBBON_HALF_WIDTH,
  THERMAL_STREAM_HALF_WIDTH,
} from './surfaceLanes';
import type { TrackBuilder } from '../TrackBuilder';
import { CHUNK_SLICES, fbm2D, hash2D, lerp, smooth01 } from './trackMath';
import {
  CAVE_JUMP_RAMP_START_M,
  FORK_WALL_REACH_M,
  gapRampHeight,
  GLIDE_LIP_LEN_M,
  isGlideValleyFloor,
  isHelixDeck,
  isVoidSlice,
  isWideOpenFeature,
  KICKER_LIP_LENGTH_M,
  kickerRollerHeight,
  oneSideOpenSign,
  OVERHANG_CREST_MAX_LEN_M,
  ROCK_SPAN_CHASM_DEPTH_M,
  ROCK_SPAN_CHASM_MARGIN_M,
  sampleWideFloor,
  tabletopLateralBlend,
  WALL_FACE_PROFILE_DEPTH_M,
  WideTone,
} from './featureShapes';
import { getPartnerFloorClearance } from './forkBuilder';
import { buildRockTwinSpans } from './elements/rockBridges';

/**
 * Builds the canyon terrain mesh (floor, walls, rim and underside) and its collision triangles.
 */
export function buildTerrainMesh(ctx: TrackBuilder): void {
  // Wide-open, sharp-split, and fine-detail elements need a finer lateral grid; every other map keeps 32 steps
  const lateralSteps = ctx.slices.some(
    (sl) =>
      isWideOpenFeature(sl.feature) ||
      sl.feature === 'lunar_craters' ||
      sl.feature === 'ion_conduit' ||
      sl.feature === 'precision_gate' ||
      sl.feature === 'chicane_apron' ||
      sl.feature === 'tabletop_jump' ||
      sl.feature === 'asymmetric_fork'
  )
    ? 96
    : 32;
  const cols = lateralSteps + 1;
  const rows = ctx.slices.length;
  // A closed circuit must have a whole number of texture repeats.
  const repeatsPerMeter = ctx.sculptedWalls && ctx.isLoop
    ? Math.round(ctx.totalLength / 16) / ctx.totalLength : 1 / 16;

  const positions = new Float32Array(rows * cols * 3);
  const normals = new Float32Array(rows * cols * 3);
  const colors = new Float32Array(rows * cols * 3);
  const uvs = new Float32Array(rows * cols * 2);

  const lunar = ctx.biome === 'starlight' && !ctx.sculptedWalls
    ? new Float32Array(rows * cols * 3) : undefined;
  const lunarScale = ctx.isLoop ? Math.round(ctx.totalLength / 14) / ctx.totalLength : 1 / 14;
  const [shadow, stone, , dust] = strata.starlight.map(c => new THREE.Color(c));
  const pal = trackPalette(ctx);
  const colGroove = new THREE.Color(pal.groove);
  const colDirtEdge = new THREE.Color(pal.dirtEdge);
  const colTerra = new THREE.Color(pal.terra);
  const colWallStrata = new THREE.Color(pal.wallStrataTint);
  const colSandstone = new THREE.Color(pal.sandstone);
  const colRim = new THREE.Color(pal.rim);

  const colDuneCrest = new THREE.Color(TRACK_FEATURE_COLORS.duneCrest);
  const colDuneTrough = new THREE.Color(TRACK_FEATURE_COLORS.duneTrough);
  const colRidgeSpine = new THREE.Color(TRACK_FEATURE_COLORS.ridgeSpine);
  const colBridgeDeck = new THREE.Color(TRACK_FEATURE_COLORS.bridgeDeck);
  const colBridgeEdge = new THREE.Color(TRACK_FEATURE_COLORS.bridgeEdge);
  const colScreeDark = new THREE.Color(TRACK_FEATURE_COLORS.screeDark);
  const colCliffRim = new THREE.Color(TRACK_FEATURE_COLORS.cliffRim);
  const colHalfPipeRim = new THREE.Color(TRACK_FEATURE_COLORS.halfPipeRim);
  const colHazardCore = new THREE.Color(
    ctx.biome === 'badlands' || ctx.biome === 'starlight'
      ? TRACK_FEATURE_COLORS.hazardAcid
      : TRACK_FEATURE_COLORS.hazardLava
  );
  const colHazardLedge = new THREE.Color(TRACK_FEATURE_COLORS.hazardLedge);
  const colWaterBed = new THREE.Color(TRACK_FEATURE_COLORS.waterBed);
  const colWaterEdge = new THREE.Color(TRACK_FEATURE_COLORS.waterEdge);
  const colSiltBog = new THREE.Color(TRACK_FEATURE_COLORS.siltBog);
  const colShaleSlick = new THREE.Color(TRACK_FEATURE_COLORS.shaleSlick);
  const colVoidAbyss = new THREE.Color(TRACK_FEATURE_COLORS.voidAbyss);
  const colBlackIce = new THREE.Color(TRACK_FEATURE_COLORS.blackIce);
  const colBlackIceSheen = new THREE.Color(TRACK_FEATURE_COLORS.blackIceSheen);
  const colBiomeGravel = new THREE.Color(getBiomeGravelColor(ctx.biome));
  const colIceCurb = new THREE.Color(0x6da6cc);
  const colIonBed = new THREE.Color(TRACK_FEATURE_COLORS.bridgeDeck).multiplyScalar(0.56);
  const tmpCol = new THREE.Color();

  const viaductBlend = new Float32Array(rows);
  const blendRadius = 6;
  for (let r = 0; r < rows; r++) {
    const f = ctx.slices[r].feature;
    if (f === 'bridge_deck' || isHelixDeck(f)) {
      viaductBlend[r] = 1;
    } else {
      let minDist = blendRadius + 1;
      for (let k = Math.max(0, r - blendRadius); k <= Math.min(rows - 1, r + blendRadius); k++) {
        const fk = ctx.slices[k].feature;
        if (fk === 'bridge_deck' || isHelixDeck(fk)) {
          minDist = Math.min(minDist, Math.abs(k - r));
        }
      }
      viaductBlend[r] = minDist <= blendRadius ? 1 - minDist / (blendRadius + 1) : 0;
    }
  }

  // Open-flank blend (cliff_shelf / rim_road): neighbouring rows fade their canyon walls
  // into the open drop so the wall doesn't start/stop as a thin blade.
  // Index 0 = left (-right) side, 1 = right side. Stays all-zero for maps without these features.
  const openBlendL = new Float32Array(rows);
  const openBlendR = new Float32Array(rows);
  const openSlopeL = new Float32Array(rows);
  const openSlopeR = new Float32Array(rows);
  const openBlendRadius = 14;
  for (let r = 0; r < rows; r++) {
    const sign = oneSideOpenSign(ctx.slices[r]);
    if (sign === 0) continue;
    const slope = 2.4;
    for (let k = Math.max(0, r - openBlendRadius); k <= Math.min(rows - 1, r + openBlendRadius); k++) {
      const w = smooth01(1 - Math.abs(k - r) / (openBlendRadius + 1));
      if (sign < 0 && w > openBlendL[k]) {
        openBlendL[k] = w;
        openSlopeL[k] = slope;
      }
      if (sign > 0 && w > openBlendR[k]) {
        openBlendR[k] = w;
        openSlopeR[k] = slope;
      }
    }
  }

  const bankKerbThreshold = THREE.MathUtils.degToRad(10);

  for (let r = 0; r < rows; r++) {
    const s = ctx.slices[r];
    const halfW = s.canyonWidth * 0.5;
    const vBlend = viaductBlend[r];
    const flatRamp =
      s.feature === 'jump_lip' ||
      s.feature === 'landing_slope' ||
      s.feature === 'bridge_deck' ||
      s.feature === 'cliff_drop' ||
      s.feature === 'tabletop_jump' ||
      s.feature === 'stepped_cascade' ||
      s.feature === 'crumbling_bridge';
    const openEdge =
      s.feature === 'bridge_deck' ||
      s.feature === 'crumbling_bridge' ||
      isVoidSlice(s) ||
      s.feature === 'crosswind_zone' ||
      isHelixDeck(s.feature);
    const isChasm = s.feature === 'chasm_floor';

    const isViaductDeck =
      s.feature === 'bridge_deck' || isHelixDeck(s.feature);
    const isRockSpanRow = s.variant === 'rock_bridge_pair';
    const isCompactOpenEdge =
      (s.feature === 'crumbling_bridge' && !isRockSpanRow) ||
      s.feature === 'crosswind_zone' ||
      isVoidSlice(s);
    const isBankedTurn = Math.abs(s.bankingRad) >= bankKerbThreshold;

    for (let c = 0; c < cols; c++) {
      const latNorm = (c / lateralSteps) * 2 - 1;
      const absN = Math.abs(latNorm);
      const sideOpenSign = oneSideOpenSign(s);
      const shelfOpenCol = sideOpenSign !== 0 && Math.sign(latNorm) === sideOpenSign;
      const forkInnerCol =
        s.forkInnerSign !== undefined && absN > 0.55 && Math.sign(latNorm) === s.forkInnerSign;
      // Fade toward an open flank on rows next to an open-flank span (0 for all other rows)
      const flankBlend =
        shelfOpenCol || absN <= 0.55
          ? 0
          : latNorm < 0
            ? openBlendL[r]
            : openBlendR[r];
      const flankSlope = latNorm < 0 ? openSlopeL[r] : openSlopeR[r];
      let d = 0;
      let wallFrac = 0;
      if (absN <= 0.55) {
        d = (latNorm / 0.55) * halfW;
      } else {
        wallFrac = (absN - 0.55) / 0.45;
        const curbW = s.feature === 'bridge_deck' ? 1.4 : 2.6;
        let viaductD = 0;
        if (wallFrac <= 0.45) {
          viaductD = Math.sign(latNorm) * (halfW + (wallFrac / 0.45) * curbW);
        } else {
          const wrapT = (wallFrac - 0.45) / 0.55;
          viaductD = Math.sign(latNorm) * (halfW + curbW - wrapT * (curbW + 1.4));
        }
        if (isViaductDeck) {
          d = viaductD;
        } else if (isRockSpanRow) {
          // Rock Bridge Pair: the canyon walls stand back from the spans across the open chasm
          d = Math.sign(latNorm) * (halfW + ROCK_SPAN_CHASM_MARGIN_M + wallFrac * wallFrac * 62);
        } else {
          let baseOuter = shelfOpenCol ? 46 : isCompactOpenEdge ? 18 : 68;
          if (forkInnerCol) {
            // Split-route fork: never extend past the middle of the island between the two routes
            baseOuter = Math.min(baseOuter, s.forkReach ?? 0);
          }
          const canyonD = Math.sign(latNorm) * (halfW + wallFrac * wallFrac * baseOuter);
          d = lerp(canyonD, viaductD, vBlend);
          if (flankBlend > 0) {
            d = lerp(d, Math.sign(latNorm) * (halfW + wallFrac * wallFrac * 46), flankBlend);
          }
        }
      }

      const wx = s.center.x + s.right.x * d;
      const wz = s.center.z + s.right.z * d;
      const absD = Math.abs(d);
      const noise = (hash2D(wx * 0.08, wz * 0.08) - 0.5) * 2;
      const macroFbm = fbm2D(wx * 0.022, wz * 0.022);

      let wy = s.center.y;
      let aoFactor = 1.0;

      if (absD <= halfW) {
        const uFloor = absD / halfW;
        const bank = d * Math.tan(s.bankingRad);

        if (s.feature === 'sand_dunes') {
          const duneWave = Math.sin(s.distance * 0.11 + d * 0.08) * 1.15;
          const trough = uFloor * uFloor * 1.2;
          wy += trough + bank + duneWave + noise * 0.15;
          const crestT = duneWave * 0.5 + 0.5;
          tmpCol.copy(colDuneTrough).lerp(colDuneCrest, crestT);
        } else if (s.feature === 'ridge_split') {
          const spine = Math.max(0, 1 - uFloor / 0.34);
          const spineH = Math.pow(spine, 1.6) * 3.6;
          const trough = uFloor * uFloor * 1.3;
          wy += trough + spineH + bank + noise * 0.22;
          tmpCol.copy(colGroove).lerp(colDirtEdge, uFloor);
          if (spine > 0.05) {
            tmpCol.lerp(colRidgeSpine, spine * 0.85);
          }
        } else if (s.feature === 'bridge_deck') {
          wy += bank;
          if (s.variant === 'ice_bridge') {
            // Underlying deck color beneath the glossy black-ice overlay
            tmpCol.copy(colBlackIce).lerp(colIceCurb, Math.pow(uFloor, 2.2) * 0.45);
          } else {
            tmpCol.copy(uFloor > 0.84 ? colBridgeEdge : colBridgeDeck);
          }
        } else if (s.feature === 'rough_scree') {
          const trough = uFloor * uFloor * 1.5;
          const boulders = Math.sin(wx * 0.35) * Math.cos(wz * 0.35) * 0.55;
          wy += trough + bank + noise * 0.7 + boulders;
          tmpCol.copy(colScreeDark).lerp(colDirtEdge, 0.35 + noise * 0.25);
        } else if (s.feature === 'split_terrace') {
          const tStep = THREE.MathUtils.clamp((2.2 - d) / 4.4, 0, 1);
          const terraceH = tStep * tStep * (3 - 2 * tStep) * (s.terraceHeight ?? 0);
          const subU = Math.abs(Math.abs(d) - halfW * 0.5) / (halfW * 0.5);
          const subTrough = subU * subU * 0.65;
          wy += terraceH + subTrough + bank * 0.4;
          if (tStep > 0.08 && tStep < 0.92 && (s.terraceHeight ?? 0) > 1.0) {
            tmpCol.copy(colTerra).lerp(colCliffRim, 0.45);
          } else if (d < 0) {
            tmpCol.copy(colDirtEdge).lerp(colCliffRim, uFloor > 0.85 ? 0.6 : 0.15);
          } else {
            tmpCol.copy(colGroove).lerp(colDirtEdge, uFloor * 0.5);
          }
        } else if (s.feature === 'cliff_drop') {
          wy += bank;
          tmpCol.copy(uFloor > 0.78 ? colCliffRim : colSandstone);
        } else if (s.feature === 'pillar_slalom') {
          const trough = uFloor * uFloor * 1.1;
          wy += trough + bank + noise * 0.25;
          tmpCol.copy(colGroove).lerp(colDirtEdge, Math.pow(uFloor, 1.4));
        } else if (s.feature === 'half_pipe') {
          const pipeH = Math.pow(uFloor, 2.2) * 7.2;
          wy += pipeH + bank * 0.6;
          tmpCol.copy(colGroove).lerp(uFloor > 0.84 ? colHalfPipeRim : colSandstone, Math.pow(uFloor, 1.4));
        } else if (s.feature === 'wallride_bowl') {
          const bowlH = Math.pow(uFloor, 2.0) * 8.4;
          wy += bowlH + bank * 1.3;
          tmpCol.copy(colBridgeDeck).lerp(uFloor > 0.8 ? colCliffRim : colDirtEdge, uFloor);
        } else if (s.feature === 'stepped_cascade') {
          const trough = uFloor * uFloor * 0.45;
          wy += (s.stepOffset ?? 0) + trough + bank;
          tmpCol.copy(uFloor > 0.82 ? colCliffRim : colSandstone).lerp(colGroove, 0.35);
        } else if (s.feature === 'tabletop_jump') {
          // Left 70% of the road forms the raised tabletop plateau jump; right 30% stays flat
          const plateauT = tabletopLateralBlend(d, halfW);
          const stepH = s.stepOffset ?? 0;
          const plateauH = stepH * plateauT;
          const trough = uFloor * uFloor * 0.45;
          wy += plateauH + trough + bank;
          if (plateauT > 0.04 && plateauT < 0.94 && stepH > 0.5) {
            tmpCol.copy(colTerra).lerp(colCliffRim, 0.45);
          } else if (plateauT >= 0.94) {
            tmpCol.copy(uFloor > 0.82 ? colCliffRim : colSandstone).lerp(colGroove, 0.35);
          } else {
            tmpCol.copy(colGroove).lerp(colDirtEdge, Math.pow(uFloor, 1.3));
          }
        } else if (s.feature === 'void_gap') {
          wy -= 4.0;
          tmpCol.copy(colVoidAbyss);
        } else if (isRockSpanRow) {
          // Rock Bridge Pair: no canyon floor here (open chasm); the spans are built separately
          wy += bank;
          tmpCol.copy(colGroove);
        } else if (s.feature === 'crumbling_bridge') {
          const chunkIdx = Math.floor(s.distance / 14);
          const sideSeed = d >= 0 ? 11 : 29;
          const slabMissing = uFloor > 0.54 && hash2D(chunkIdx, sideSeed) > 0.44;
          if (slabMissing) {
            wy -= 48;
            tmpCol.copy(colVoidAbyss);
          } else {
            wy += bank + noise * 0.08;
            tmpCol.copy(uFloor > 0.48 ? colCliffRim : colBridgeDeck);
          }
        } else if (s.feature === 'hazard_pit') {
          if (uFloor < HAZARD_CORE_U) {
            wy -= 0.65 * (1 - uFloor / HAZARD_CORE_U);
            tmpCol.copy(colHazardCore).lerp(colHazardLedge, (uFloor / HAZARD_CORE_U) * 0.35);
          } else {
            wy += 1.35 + (uFloor - HAZARD_CORE_U) * 0.8 + bank * 0.5;
            tmpCol.copy(colHazardLedge).lerp(colSandstone, (uFloor - HAZARD_CORE_U) / (1 - HAZARD_CORE_U));
          }
        } else if (s.feature === 'silt_trench') {
          const ribbonCenter = getSiltRibbonCenter(s.distance, halfW);
          const distRibbon = Math.abs(d - ribbonCenter);
          if (distRibbon <= SILT_RIBBON_HALF_WIDTH) {
            wy += 0.65 + bank;
            tmpCol.copy(colSandstone).lerp(colCliffRim, 0.25);
          } else {
            wy -= 0.35 + noise * 0.14 - bank;
            tmpCol.copy(colSiltBog).lerp(colDirtEdge, 0.18);
          }
        } else if (s.feature === 'off_camber') {
          const crown = (1 - uFloor * uFloor) * 1.85;
          wy += crown + bank;
          tmpCol.copy(colShaleSlick).lerp(colDirtEdge, uFloor * 0.45);
        } else if (s.feature === 'whoops_section') {
          const ripple = Math.sin(s.distance * 0.42) * 0.72;
          const trough = uFloor * uFloor * 1.1;
          wy += trough + bank + ripple;
          tmpCol.copy(colDuneTrough).lerp(colDuneCrest, ripple * 0.5 + 0.5);
        } else if (s.feature === 'water_ford') {
          wy += -0.3 + uFloor * uFloor * 0.85 + bank * 0.5;
          tmpCol.copy(colWaterBed).lerp(colWaterEdge, Math.pow(uFloor, 1.6) * 0.65);
        } else if (s.feature === 'asymmetric_fork') {
          // Drivable sculpted divider ridge matching `ridge_split` between the fast cooling left lane and wide right lane
          const divDist = Math.abs(d - ASYM_FORK_DIVIDER_X);
          const spine = Math.max(0, 1 - divDist / 4.2);
          const spineH = Math.pow(spine, 1.6) * 3.6;
          if (d < ASYM_FORK_DIVIDER_X) {
            wy += bank + 0.2 + spineH + (spine > 0.05 ? noise * 0.22 * spine : 0);
            tmpCol.copy(colBridgeDeck).lerp(colHalfPipeRim, 0.22);
          } else {
            wy += uFloor * uFloor * 1.3 + bank + spineH + noise * 0.32;
            tmpCol.copy(colGroove).lerp(colDirtEdge, uFloor);
          }
          if (spine > 0.05) {
            tmpCol.lerp(colRidgeSpine, spine * 0.85);
          }
        } else if (s.feature === 'double_apex') {
          const trough = uFloor * uFloor * 1.25;
          wy += trough + bank;
          const kerbStripe = uFloor > 0.78 && Math.floor(s.distance / 6) % 2 === 0;
          tmpCol.copy(kerbStripe ? colCliffRim : colGroove).lerp(colDirtEdge, uFloor * 0.6);
        } else if (s.feature === 'funnel_squeeze') {
          const trough = uFloor * uFloor * 1.1;
          wy += trough + bank;
          const chevron = uFloor > 0.72 && Math.floor((s.distance - absD * 1.5) / 8) % 2 === 0;
          tmpCol.copy(chevron ? colCliffRim : colGroove).lerp(colSandstone, uFloor * 0.5);
        } else if (isHelixDeck(s.feature)) {
          wy += bank + uFloor * uFloor * 0.5;
          tmpCol.copy(uFloor > 0.82 ? colHalfPipeRim : colBridgeDeck);
        } else if (s.feature === 'cliff_shelf') {
          wy += uFloor * uFloor * 0.6 + bank + noise * 0.12;
          tmpCol.copy(colGroove).lerp(colSandstone, Math.pow(uFloor, 1.2) * 0.58);
        } else if (s.feature === 'ice_sheet') {
          wy += uFloor * uFloor * 0.5 + bank;
          tmpCol.copy(colBlackIce).lerp(colBlackIceSheen, 0.12);
          if (uFloor > 0.84) tmpCol.lerp(colDirtEdge, smooth01((uFloor - 0.84) / 0.16));
        } else if (s.feature === 'split_grip_curve') {
          // Inside half of bend: ultra-slick glassy black ice; outside half: high-grip dark basalt
          const iceSide = s.featSign ?? 1;
          const onIce = d * iceSide > 0;
          wy += uFloor * uFloor * 0.45 + bank + (onIce ? 0 : noise * 0.16);
          if (onIce) {
            tmpCol.copy(colBlackIce).lerp(colBlackIceSheen, 0.12);
            if (uFloor > 0.86) tmpCol.lerp(colDirtEdge, smooth01((uFloor - 0.86) / 0.14));
          } else {
            tmpCol.copy(colGroove).lerp(colHazardLedge, 0.38).lerp(colTerra, uFloor * 0.28);
          }
        } else if (s.feature === 'thermal_stream') {
          // Scorched dark volcanic basalt bisected by a smooth wet riverbed (animated water & magma overlays sit on top)
          const streamC = getThermalStreamCenter(s.distance, halfW);
          const distStream = Math.abs(d - streamC);
          const bankBlend = smooth01((distStream - THERMAL_STREAM_HALF_WIDTH) / 2.2);
          if (distStream <= THERMAL_STREAM_HALF_WIDTH) {
            const edgeT = distStream / THERMAL_STREAM_HALF_WIDTH;
            wy += -0.35 * (1 - edgeT * edgeT) + bank;
            tmpCol.copy(colWaterBed).multiplyScalar(0.55).lerp(colHazardLedge, Math.pow(edgeT, 1.5) * 0.65);
          } else {
            wy += uFloor * uFloor * 0.55 + bank + noise * 0.09;
            tmpCol.copy(colHazardLedge).lerp(colTerra, 0.18 + bankBlend * 0.1);
          }
        } else if (s.feature === 'magma_wall_bend') {
          // Sweeping dark basalt bend (animated glowing magma fissure overlay hugs the inside floor & cliff wall)
          const magmaSide = s.featSign ?? 1;
          const distWall = halfW - d * magmaSide;
          const charT = smooth01(1 - distWall / 7.0);
          wy += uFloor * uFloor * 0.45 + bank + noise * 0.08;
          tmpCol.copy(colGroove).lerp(colHazardLedge, 0.42 + charT * 0.45);
        } else if (s.feature === 'chicane_apron') {
          // Smooth high-grip curved chicane track floor framed by steep 20m walls (no gravel)
          wy += uFloor * uFloor * 0.28 + bank + noise * 0.04;
          tmpCol.copy(colGroove).lerp(colBridgeDeck, 0.22).lerp(colDirtEdge, uFloor * 0.2);
        } else if (s.feature === 'precision_gate') {
          // Natural biome canyon floor (wide empty opening closing into a very slim normal track section)
          wy += uFloor * uFloor * 1.1 + bank + noise * 0.14;
          tmpCol.copy(colGroove).lerp(colDirtEdge, Math.pow(uFloor, 1.3));
        } else if (s.feature === 'barrier_hurdle') {
          wy += uFloor * uFloor * 0.6 + bank + noise * 0.12;
          tmpCol.copy(colGroove).lerp(colSandstone, uFloor * 0.5);
        } else if (s.feature === 'ion_conduit') {
          // Gently recessed weathered induction channel embedded in powdery lunar regolith
          const railCenter = getIonConduitCenter(s.distance, halfW);
          const distRail = Math.abs(d - railCenter);
          const channelT = 1 - smooth01((distRail - (ION_CONDUIT_HALF_WIDTH - 0.6)) / 2.2);
          const regolithY = uFloor * uFloor * 0.65 + noise * 0.16;
          const channelY = -0.14 + noise * 0.03;
          wy += lerp(regolithY, channelY, channelT) + bank;
          tmpCol.copy(colGroove).lerp(colBiomeGravel, 0.52).lerp(colDirtEdge, uFloor * 0.35);
          if (channelT > 0.001) {
            tmpCol.lerp(colIonBed, channelT * 0.85);
          }
        } else if (s.feature === 'obsidian_trench') {
          // Sleek dark volcanic-glass canyon floor (glossy obsidian surface & glowing edge strips sit on top)
          wy += uFloor * uFloor * 0.55 + bank + noise * 0.06;
          tmpCol.copy(colTerra).lerp(colBlackIce, 0.35);
        } else if (s.feature === 'debris_field_slalom') {
          // Scorched wreckage slalom bed
          wy += uFloor * uFloor * 1.15 + bank + noise * 0.24;
          tmpCol.copy(colGroove).lerp(colDirtEdge, 0.45).lerp(colScreeDark, 0.28);
        } else if (s.feature === 'lunar_craters') {
          // Impact-scarred plain: shallow powdery bowls, hard-packed ejecta rims, smooth slate ridges
          const crater = getLunarCraterSample(
            s.distance,
            d,
            halfW,
            s.featSpanStart ?? s.distance,
            s.featSpanEnd ?? s.distance
          );
          wy += crater.height + uFloor * uFloor * 0.45 + bank + noise * (0.06 + crater.dustFactor * 0.14);
          tmpCol.copy(colGroove).lerp(colShaleSlick, 0.32);
          if (crater.dustFactor > 0.01) {
            tmpCol.lerp(colTerra, crater.dustFactor * 0.55).lerp(colBiomeGravel, crater.dustFactor * 0.38);
          }
          if (crater.rimFactor > 0.01) {
            tmpCol.lerp(colRim, crater.rimFactor * 0.62);
          }
        } else if (s.feature === 'cave_mouth_jump') {
          if (s.caveJumpPhase === 'gap') {
            wy -= 4.0;
            tmpCol.copy(colVoidAbyss);
          } else if (s.caveJumpPhase === 'ramp') {
            const x = s.distance - (s.featSpanStart ?? s.distance);
            const onRamp = x >= CAVE_JUMP_RAMP_START_M;
            wy += (s.stepOffset ?? 0) + uFloor * uFloor * 0.4 + bank;
            tmpCol
              .copy(onRamp ? colSandstone : colGroove)
              .lerp(colDirtEdge, uFloor * 0.42);
          } else {
            // Inside landing cavern: clean flat cavern floor
            wy += uFloor * uFloor * 0.45 + bank + noise * 0.08;
            tmpCol.copy(colGroove).lerp(colDirtEdge, uFloor * 0.45);
          }
        } else if (s.feature === 'crater_crossing') {
          // Central impact crater with punishing exit kicker rim, flanked by clean flat bypass lanes
          const spanStart = s.featSpanStart ?? s.distance;
          const spanEnd = s.featSpanEnd ?? s.distance;
          const mid = (spanStart + spanEnd) * 0.5;
          const radius = Math.max(12, Math.min(22, halfW * 0.62, (spanEnd - spanStart) * 0.5 - 4));
          const a = s.distance - mid;
          const rr = Math.hypot(a, d) / radius;
          let craterY = 0;
          if (rr < 1) {
            craterY = -8 * (1 - rr * rr) * (1 - rr * rr * 0.35);
          }
          // Raised rim ring, much taller on the exit (far) side to punish reckless center driving,
          // fading cleanly to 0 before the outer bypass lanes (|d| > radius + 6)
          const rimBand = Math.exp(-Math.pow(((rr - 1) * radius) / 5.5, 2));
          const exitBias = smooth01((a / radius + 0.2) / 0.9);
          const laneFade = 1 - smooth01((Math.abs(d) - (radius + 2.5)) / 4.5);
          craterY += rimBand * (0.6 + exitBias * 1.4) * laneFade;
          wy += craterY + bank + noise * (0.06 + laneFade * 0.1);
          if (Math.abs(d) > radius + 5.5) {
            // Clean outer bypass lane: smooth firm biome slate
            tmpCol.copy(colGroove).lerp(colSandstone, 0.28);
          } else {
            tmpCol
              .copy(colGroove)
              .lerp(colScreeDark, rr < 1 ? (1 - rr) * 0.65 : 0)
              .lerp(colRim, rimBand * 0.42);
          }
        } else if (s.feature === 'pinch_chicane') {
          // Flat floor right up to the bulging walls, so the bulge never acts as a ramp
          wy += uFloor * uFloor * 0.3 + bank + noise * 0.1;
          tmpCol.copy(colGroove).lerp(colDirtEdge, Math.pow(uFloor, 1.3));
        } else if (
          s.feature === 'compression_dip' ||
          s.feature === 'humpback_crest' ||
          s.feature === 'gully_dropin' ||
          s.feature === 'overhang_gate'
        ) {
          wy += (s.stepOffset ?? 0) + uFloor * uFloor * 0.45 + bank;
          if (s.feature === 'gully_dropin') {
            const depthT = Math.min(1, -(s.stepOffset ?? 0) / 10);
            tmpCol.copy(colDirtEdge).lerp(colScreeDark, depthT * 0.55).lerp(colGroove, 0.3 * (1 - depthT));
          } else if (s.feature === 'overhang_gate') {
            const x = s.distance - (s.featSpanStart ?? s.distance);
            const len = Math.max(1, (s.featSpanEnd ?? s.distance) - (s.featSpanStart ?? s.distance));
            const crestLen = Math.min(OVERHANG_CREST_MAX_LEN_M, len * 0.48);
            if (x <= crestLen) {
              tmpCol.copy(colSandstone).lerp(colGroove, 0.32);
            } else {
              tmpCol.copy(colGroove).lerp(colScreeDark, 0.35).lerp(colDirtEdge, uFloor * 0.35);
            }
          } else {
            tmpCol.copy(colGroove).lerp(colDirtEdge, Math.pow(uFloor, 1.3));
          }
        } else if (isWideOpenFeature(s.feature)) {
          const wf = sampleWideFloor(s, s.distance, d, halfW);
          wy += wf.h + bank + noise * 0.08;
          switch (wf.tone) {
            case WideTone.Bank:
              tmpCol.copy(colDirtEdge).lerp(colRim, wf.shade * 0.35);
              break;
            case WideTone.WetChannel:
              tmpCol.copy(colSiltBog).multiplyScalar(0.72).lerp(colWaterBed, 0.28 * (1 - wf.shade));
              break;
            case WideTone.FirmChannel:
              tmpCol.copy(colSandstone).lerp(colRim, 0.38 * (1 - wf.shade));
              break;
            case WideTone.Dune:
              tmpCol.copy(colDuneTrough).lerp(colDuneCrest, smooth01((wf.shade - 0.25) / 0.6));
              break;
            case WideTone.Bowl:
              tmpCol.copy(colScreeDark).lerp(colGroove, 0.35 + wf.shade * 0.45);
              break;
            case WideTone.Rim:
              tmpCol.copy(colSandstone).lerp(colRim, 0.28 * wf.shade);
              break;
            case WideTone.IslandTop:
              tmpCol.copy(colSandstone).lerp(colTerra, 0.25);
              break;
            case WideTone.IslandCliff:
              tmpCol.copy(colTerra).lerp(colWallStrata, 0.4);
              break;
            case WideTone.Chevron:
              tmpCol.copy(colRim).lerp(colSandstone, 0.35);
              break;
            default:
              tmpCol.copy(colGroove).lerp(colDirtEdge, Math.pow(uFloor, 1.3));
          }
        } else if (s.feature === 'fork_mouth') {
          // Flat floor so the two routes' floors meet cleanly where they overlap
          wy += bank;
          tmpCol.copy(colGroove).lerp(colSandstone, 0.25 + uFloor * 0.25);
        } else if (s.feature === 'gap_ramp') {
          wy += (s.stepOffset ?? 0) + bank;
          const x = s.distance - (s.featSpanStart ?? s.distance);
          const len = (s.featSpanEnd ?? s.distance) - (s.featSpanStart ?? s.distance);
          const isRamp = gapRampHeight(x, len) > 0.02;
          tmpCol.copy(isRamp ? colSandstone : colGroove).lerp(colDirtEdge, uFloor * 0.4);
        } else if (s.feature === 'kicker_rollers' || s.feature === 'glide_valley') {
          wy += (s.stepOffset ?? 0) + uFloor * uFloor * 0.45 + bank;
          const x = s.distance - (s.featSpanStart ?? s.distance);
          const len = (s.featSpanEnd ?? s.distance) - (s.featSpanStart ?? s.distance);
          const isLip =
            s.feature === 'kicker_rollers'
              ? kickerRollerHeight(x, len) > 0.05
              : x <= GLIDE_LIP_LEN_M;
          if (isLip) {
            tmpCol.copy(colSandstone).lerp(colRim, 0.2).lerp(colGroove, uFloor * 0.25);
          } else if (isGlideValleyFloor(s)) {
            // Rough boulder-strewn valley floor
            wy += noise * 0.5;
            tmpCol.copy(colScreeDark).lerp(colDirtEdge, 0.3 + noise * 0.2);
          } else {
            tmpCol.copy(colGroove).lerp(colDirtEdge, uFloor * 0.45);
          }
        } else if (s.feature === 'vent_floor') {
          // Volcanic vent flats: dark scorched basalt (animated glowing magma fissure overlay sits on top)
          wy += uFloor * uFloor * 0.6 + bank + noise * 0.08;
          tmpCol.copy(colHazardLedge).lerp(colTerra, 0.24 + (macroFbm * 0.5 + 0.5) * 0.14);
        } else if (s.feature === 'kicker_ramp') {
          wy += (s.stepOffset ?? 0) + uFloor * uFloor * 0.45 + bank;
          const x = s.kickerX ?? 0;
          if (x <= KICKER_LIP_LENGTH_M) {
            tmpCol.copy(colSandstone).lerp(colRim, 0.22).lerp(colGroove, uFloor * 0.22);
          } else {
            tmpCol.copy(colGroove).lerp(colDirtEdge, uFloor * 0.45);
          }
        } else {
          const trough = uFloor * uFloor * 1.4;
          const floorJitter = flatRamp || isChasm ? 0 : noise * 0.2;
          wy += trough + bank + floorJitter;
          tmpCol.copy(colGroove).lerp(colDirtEdge, Math.pow(uFloor, 1.3));
          // Subtle racing groove wear down the centerline
          if (!flatRamp && uFloor < 0.35) {
            aoFactor *= lerp(0.9, 1.0, uFloor / 0.35);
          }
        }

        // Banked-turn outer kerb rumble accent
        if (isBankedTurn && uFloor > 0.85 && Math.sign(d) !== Math.sign(s.bankingRad)) {
          if (Math.floor(s.distance / 8) % 2 === 0) {
            tmpCol.lerp(colCliffRim, 0.38);
          }
        }

        // Subtle AO darkening right against canyon walls
        if (!openEdge && uFloor > 0.82) {
          aoFactor *= lerp(1.0, 0.78, (uFloor - 0.82) / 0.18);
        }
      } else {
        // Fork island walls are squeezed sideways; keep the normal wall profile shape
        const wallD =
          forkInnerCol && (s.forkReach ?? 0) < FORK_WALL_REACH_M
            ? wallFrac * wallFrac * FORK_WALL_REACH_M
            : absD - halfW;
        const bank = Math.sign(d) * halfW * Math.tan(s.bankingRad);
        if (shelfOpenCol) {
          // Cliffside Shelf open side: thin lip, then a sheer plunge down the cliff face
          if (wallD <= 1.6) {
            wy += bank + (wallD / 1.6) * 0.6;
            tmpCol.copy(colCliffRim);
          } else {
            wy += bank + 0.6 - (wallD - 1.6) * 2.4 + noise * 1.2 + macroFbm * 3.0;
            const band = 0.5 + 0.5 * Math.sin(wy * 0.42 + macroFbm * 2.6);
            tmpCol.copy(colTerra).lerp(colWallStrata, band * 0.55).lerp(colRim, 0.25);
          }
        } else if (isRockSpanRow) {
          // Rock Bridge Pair chasm: sheer slot face down into the abyss, then the canyon wall and rim
          const q = Math.max(0, wallD - ROCK_SPAN_CHASM_MARGIN_M);
          if (q <= 7) {
            const t = q / 7;
            wy += bank - ROCK_SPAN_CHASM_DEPTH_M + (ROCK_SPAN_CHASM_DEPTH_M - 5) * (1 - Math.pow(1 - t, 3)) + noise * 1.4;
            const band = 0.5 + 0.5 * Math.sin(wy * 0.42 + macroFbm * 2.6);
            const depthFrac = THREE.MathUtils.clamp((s.center.y - wy) / 110, 0, 0.88);
            tmpCol.copy(colTerra).lerp(colWallStrata, band * 0.55).lerp(colVoidAbyss, depthFrac);
            aoFactor *= 0.82;
          } else if (q <= 31) {
            const wFrac = (q - 7) / 24;
            const wallProfile = Math.floor(wFrac * 4.5) * 0.11 + wFrac * 0.89;
            const cliffSculpt = macroFbm * (3.8 * wFrac) + noise * 1.6;
            wy += bank - 5 + wallProfile * (6.4 + s.wallHeight) + cliffSculpt;
            const band = 0.5 + 0.5 * Math.sin(wy * 0.42 + macroFbm * 2.6);
            tmpCol
              .copy(colTerra)
              .lerp(colWallStrata, band * 0.55)
              .lerp(colSandstone, Math.min(1, wFrac * 1.35));
          } else {
            const rimFrac = Math.min(1, (q - 31) / 44);
            const rimSculpt = macroFbm * 7.5 + noise * 2.6;
            wy += 1.4 + bank + s.wallHeight + rimFrac * 6.5 + rimSculpt;
            const band = 0.5 + 0.5 * Math.sin(wy * 0.35 + macroFbm * 2.1);
            tmpCol.copy(colSandstone).lerp(colWallStrata, band * 0.25).lerp(colRim, rimFrac);
          }
        } else if (openEdge) {
          if (isVoidSlice(s)) {
            wy -= 4.0;
            tmpCol.copy(colVoidAbyss);
          } else if (isViaductDeck) {
            const curbH = s.feature === 'bridge_deck' ? 0.45 : 1.8;
            const isIceBridge = s.variant === 'ice_bridge';
            if (wallFrac <= 0.45) {
              wy += bank + (wallFrac / 0.45) * curbH;
              tmpCol.copy(isIceBridge ? colIceCurb : colBridgeEdge);
            } else {
              const wrapT = (wallFrac - 0.45) / 0.55;
              wy += bank + curbH - wrapT * 4.0;
              tmpCol.copy(isIceBridge ? colBlackIce : colBridgeDeck).multiplyScalar(0.55);
            }
          } else if (wallD <= 3.5) {
            wy += bank + (wallD / 3.5) * 1.8;
            tmpCol.copy(colBridgeEdge);
          } else {
            wy += bank + 1.8 - (wallD - 3.5) * 1.15 + noise * 0.8 + macroFbm * 2.2;
            tmpCol.copy(colTerra).lerp(colRim, 0.5);
          }
        } else if (wallD <= 24) {
          const wFrac = wallD / 24;
          const isMagmaWallSide =
            s.feature === 'magma_wall_bend' && Math.sign(d) === (s.featSign ?? 1);
          // Pinch chicane, walled chicane, and precision narrows rise steeply right at the track edges;
          // magma wall uses a smooth continuous slope so the molten lava face drapes with zero clipping.
          const wallProfile =
            s.feature === 'chicane_apron'
              ? Math.min(1, wallD / 3.2)
              : s.feature === 'precision_gate'
                ? Math.min(1, wallD / 4.5)
                : s.feature === 'pinch_chicane'
                  ? Math.min(1, Math.pow(wFrac, 0.28))
                  : isMagmaWallSide
                    ? wFrac
                    : Math.floor(wFrac * 4.5) * 0.11 + wFrac * 0.89;
          const cliffSculpt =
            s.feature === 'pinch_chicane' ||
            s.feature === 'chicane_apron' ||
            s.feature === 'precision_gate'
              ? noise * 0.45
              : isMagmaWallSide
                ? macroFbm * (1.8 * wFrac) + noise * 0.45
                : macroFbm * (3.8 * wFrac) + noise * 1.6;
          const canyonY = 1.4 + bank + wallProfile * s.wallHeight + cliffSculpt;
          const curbY =
            bank +
            (wallFrac <= 0.45
              ? (wallFrac / 0.45) * 1.4
              : 1.4 - ((wallFrac - 0.45) / 0.55) * 3.8);
          wy += lerp(canyonY, curbY, vBlend);

          // Geological strata banding along wall height
          const band = 0.5 + 0.5 * Math.sin(wy * 0.42 + macroFbm * 2.6);
          tmpCol
            .copy(colTerra)
            .lerp(colWallStrata, band * 0.55)
            .lerp(colSandstone, Math.min(1, wFrac * 1.35));

          // Crease AO near wall base
          aoFactor *= lerp(0.76, 1.0, Math.min(1, wFrac * 3.2)) * lerp(1.0, 0.84, vBlend);
        } else {
          const rimFrac = Math.min(1, (wallD - 24) / 44);
          const rimSculpt = macroFbm * 7.5 + noise * 2.6;
          const canyonY = 1.4 + bank + s.wallHeight + rimFrac * 6.5 + rimSculpt;
          const curbY =
            bank +
            (wallFrac <= 0.45
              ? (wallFrac / 0.45) * 1.4
              : 1.4 - ((wallFrac - 0.45) / 0.55) * 3.8);
          wy += lerp(canyonY, curbY, vBlend);
          const band = 0.5 + 0.5 * Math.sin(wy * 0.35 + macroFbm * 2.1);
          tmpCol.copy(colSandstone).lerp(colWallStrata, band * 0.25).lerp(colRim, rimFrac);
        }
        if (s.feature === 'magma_wall_bend' && Math.sign(d) === (s.featSign ?? 1) && wallD <= 18) {
          // Dark scorched basalt lower cliff face (animated molten fissure overlay drapes over this face)
          const hGlow = smooth01(1 - wallD / 16);
          tmpCol.lerp(colHazardLedge, hGlow * 0.72);
        }
        if (forkInnerCol && !isViaductDeck && !openEdge && !shelfOpenCol) {
          // The dividing rock island prow rises smoothly only once the two routes have real
          // separation AND wall width (preventing paper-thin vertical rock fins at the mouth)
          const gapRise = smooth01(Math.max(0, (s.forkGap ?? 0) - 2) / 28);
          const reachRise = smooth01((s.forkReach ?? 0) / 8);
          const rise = gapRise * reachRise;
          const edgeY = s.center.y + bank;
          wy = edgeY + (wy - edgeY) * rise;
        }
        if (flankBlend > 0) {
          const flankWallD = Math.abs(d) - halfW;
          const openY =
            s.center.y +
            bank +
            (flankWallD <= 1.4
              ? (flankWallD / 1.4) * 0.4
              : 0.4 - Math.min((flankWallD - 1.4) * flankSlope, 100) + noise * 1.0);
          wy = lerp(wy, openY, flankBlend);
        }
      }

      // World-space fork junction clearance guard:
      // 1) Never allow ANY wall vertex of one route to cover or overhang the partner route's drivable floor.
      // 2) Slightly recess overlapping branch mouth floors below the main floor to eliminate Z-fighting.
      if (ctx.parentTrack !== null || ctx.branches.length > 0) {
        if (absN > 0.55) {
          const partners = ctx.parentTrack
            ? [ctx.parentTrack]
            : s.forkPartner
              ? [s.forkPartner]
              : s.feature === 'fork_mouth'
                ? ctx.branches
                : null;
          if (partners) {
            for (let pi = 0; pi < partners.length; pi++) {
              const info = getPartnerFloorClearance(ctx, wx, wy, wz, partners[pi]);
              if (info && info.clearance < 14.0) {
                const tuckedY = info.floorY - 0.24;
                if (info.clearance <= 1.5) {
                  wy = Math.min(wy, tuckedY);
                } else {
                  const rampT = smooth01((info.clearance - 1.5) / 12.5);
                  wy = Math.min(wy, lerp(tuckedY, wy, rampT * rampT));
                }
              }
            }
          }
        } else if (ctx.parentTrack !== null) {
          const info = getPartnerFloorClearance(ctx, wx, wy, wz, ctx.parentTrack);
          if (info && info.clearance < 2.0) {
            const overlapT = smooth01((2.0 - info.clearance) / 4.5);
            wy = lerp(wy, Math.min(wy, info.floorY - 0.08), overlapT);
          }
        }
      }

      const idx = (r * cols + c) * 3;
      positions[idx] = wx;
      positions[idx + 1] = wy;
      positions[idx + 2] = wz;

      const uvIdx = (r * cols + c) * 2;
      // Rock Bridge Pair chasm walls drop ~150m: let the texture keep tiling down the face
      const uvD = isRockSpanRow && absN > 0.55 ? d + Math.sign(d) * Math.max(0, s.center.y - wy) : d;
      uvs[uvIdx] = uvD / 16;
      uvs[uvIdx + 1] = s.distance * repeatsPerMeter;

      if (lunar) {
        // Keep texture coordinates continuous through the fade at the foot of the wall.
        const height = Math.max(0, wy - s.center.y - Math.sign(d) * halfW * Math.tan(s.bankingRad));
        lunar[idx] = s.distance * lunarScale;
        lunar[idx + 1] = height;
        if (!openEdge && !shelfOpenCol && !isRockSpanRow && !isChasm) {
          if (absN > .55) {
            const exposure = smooth01(height / Math.max(1, s.wallHeight));
            // Include vertical distance so the dust keeps its scale on steep faces.
            uvs[uvIdx] += Math.sign(d) * height / 16;
            const deposit = 1 - smooth01(height / (6.2 + 2.4 * macroFbm));
            tmpCol.copy(shadow).lerp(stone, .28 + .58 * exposure + .34 * macroFbm)
              .lerp(dust, .22 + .34 * deposit);
            lunar[idx + 2] = smooth01(height / 3) * (1 - smooth01((wallFrac - .52) * 4)) * (1 - vBlend);
          } else if (s.feature !== 'ion_conduit' && s.feature !== 'obsidian_trench') {
            tmpCol.lerp(dust, .73).multiplyScalar(1 - .38 * smooth01((absN - .38) / .17));
          }
        }
      }

      if (s.feature === 'obsidian_trench') {
        tmpCol.multiplyScalar(0.32 * aoFactor);
      } else if (
        s.feature === 'cave' ||
        s.feature === 'stalactite_corridor' ||
        s.caveJumpPhase === 'cave'
      ) {
        tmpCol.multiplyScalar(0.62 * aoFactor);
      } else if (!isVoidSlice(s)) {
        const colJitter = (hash2D(wx * 0.23, wz * 0.23) - 0.5) * 0.065;
        tmpCol.offsetHSL(0, 0, colJitter);
        tmpCol.multiplyScalar(aoFactor);
      }

      colors[idx] = tmpCol.r;
      colors[idx + 1] = tmpCol.g;
      colors[idx + 2] = tmpCol.b;
    }
  }

  computeWallTops(ctx, positions, cols, lateralSteps);
  const cliffs = ctx.sculptedWalls ? sculptWalls(ctx, cols, positions, colors, uvs, viaductBlend) : undefined;

  // Rock Bridge Pair: the floor strip of these rows is an open chasm (the spans are built
  // separately), so its quads are neither drawn nor collidable.
  const rockRow = ctx.slices.map((sl) => sl.variant === 'rock_bridge_pair');
  const floorCol: boolean[] = [];
  for (let c = 0; c < cols; c++) floorCol.push(Math.abs((c / lateralSteps) * 2 - 1) <= 0.55);
  const isChasmQuad = (r: number, c: number): boolean =>
    (rockRow[r] || rockRow[r + 1]) && (floorCol[c] || floorCol[c + 1]);

  // Build global face-normal accumulation & collision spatial grid across ALL slices
  // so vertex normals across chunk boundaries are 100% seamless.
  for (let r = 0; r < rows - 1; r++) {
    const s0 = ctx.slices[r];
    const s1 = ctx.slices[r + 1];
    const f0 = s0.feature;
    const f1 = s1.feature;
    const v0 = isVoidSlice(s0);
    const v1 = isVoidSlice(s1);
    if (v0 && v1) continue;
    const isVoidBoundary = v0 || v1;
    const viaductRow =
      f0 === 'bridge_deck' ||
      isHelixDeck(f0) ||
      f1 === 'bridge_deck' ||
      isHelixDeck(f1);

    for (let c = 0; c < cols - 1; c++) {
      if (isChasmQuad(r, c)) continue;
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;

      accumulateFaceNormal(positions, normals, a, b, d);
      accumulateFaceNormal(positions, normals, b, e, d);

      const n0 = Math.abs((c / lateralSteps) * 2 - 1);
      const n1 = Math.abs(((c + 1) / lateralSteps) * 2 - 1);
      const inViaductWrap = viaductRow && (n0 > 0.7525 || n1 > 0.7525);
      if (!inViaductWrap && !isVoidBoundary) {
        ctx.insertTriIntoGrid(ctx.groundGrid, positions, a, d, b);
        ctx.insertTriIntoGrid(ctx.groundGrid, positions, b, d, e);
      }
    }
  }

  // Normalize accumulated vertex normals
  for (let v = 0; v < rows * cols; v++) {
    const i3 = v * 3;
    const nx = normals[i3];
    const ny = normals[i3 + 1];
    const nz = normals[i3 + 2];
    const len = Math.hypot(nx, ny, nz);
    if (len > 1e-6) {
      const inv = 1 / len;
      normals[i3] *= inv;
      normals[i3 + 1] *= inv;
      normals[i3 + 2] *= inv;
    } else {
      normals[i3 + 1] = 1;
    }
  }

  // Blend loop start/end normals for seamless loop transition
  if (ctx.isLoop && rows > 1) {
    const lastRowOffset = (rows - 1) * cols * 3;
    for (let c = 0; c < cols; c++) {
      const i0 = c * 3;
      const i1 = lastRowOffset + i0;
      const nx = normals[i0] + normals[i1];
      const ny = normals[i0 + 1] + normals[i1 + 1];
      const nz = normals[i0 + 2] + normals[i1 + 2];
      const len = Math.hypot(nx, ny, nz) || 1;
      normals[i0] = normals[i1] = nx / len;
      normals[i0 + 1] = normals[i1 + 1] = ny / len;
      normals[i0 + 2] = normals[i1 + 2] = nz / len;
    }
  }

  if (cliffs) {
    blendRoadShading(ctx.slices, ctx.isLoop, ctx.sliceStepM, cols, cliffs.foot, colors, normals);
    cliffs.joinShading(normals);
  } else if (lunar) {
    blendRoadShading(ctx.slices, ctx.isLoop, ctx.sliceStepM, cols, Math.floor(lateralSteps * .275), colors, normals);
  }
  const groundTex = getBiomeGroundTextures(ctx.biome);
  const mat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: ctx.rockKit?.sand.map ?? groundTex.map,
      normalMap: ctx.rockKit?.sand.normalMap ?? null,
      normalScale: new THREE.Vector2(.45, .45),
      roughnessMap: ctx.rockKit ? null : groundTex.roughnessMap,
      bumpMap: ctx.rockKit ? null : groundTex.bumpMap,
      bumpScale: pal.bumpScale,
      flatShading: false,
      roughness: pal.roughness,
      metalness: pal.metalness,
    })
  );

  if (ctx.biome === 'starlight') {
    mat.normalScale.setScalar(.57);
    applyStarlightSeams(mat, ctx.rockKit, false, !!cliffs);
  }

  // Split terrain into spatial chunks of CHUNK_SLICES for frustum culling & Uint16 indices
  for (let startR = 0; startR < rows - 1; startR += CHUNK_SLICES) {
    const endR = Math.min(rows - 1, startR + CHUNK_SLICES);
    const chunkRows = endR - startR + 1;
    const vStart = startR * cols;
    const vEnd = (endR + 1) * cols;

    const chunkPos = positions.subarray(vStart * 3, vEnd * 3);
    const chunkNrm = normals.subarray(vStart * 3, vEnd * 3);
    const chunkCol = colors.subarray(vStart * 3, vEnd * 3);
    const chunkUv = uvs.subarray(vStart * 2, vEnd * 2);

    const chunkIndices: number[] = [];
    for (let lr = 0; lr < chunkRows - 1; lr++) {
      const globalR = startR + lr;
      if (isVoidSlice(ctx.slices[globalR]) && isVoidSlice(ctx.slices[globalR + 1])) continue;

      for (let c = 0; c < cols - 1; c++) {
        if (isChasmQuad(globalR, c)) continue;
        if (cliffs && Math.abs(c + .5 - lateralSteps / 2) > cliffs.foot) continue;
        const a = lr * cols + c;
        const b = a + 1;
        const d = (lr + 1) * cols + c;
        const e = d + 1;
        chunkIndices.push(a, b, d, b, e, d);
      }
    }

    if (chunkIndices.length === 0) continue;

    const geo = ctx.trackGeo(new THREE.BufferGeometry());
    if (lunar) geo.setAttribute('lunar', new THREE.BufferAttribute(lunar.subarray(vStart * 3, vEnd * 3), 3));
    geo.setAttribute('position', new THREE.BufferAttribute(chunkPos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(chunkNrm, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(chunkCol, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(chunkUv, 2));
    geo.setIndex(new THREE.BufferAttribute(new Uint16Array(chunkIndices), 1));
    geo.computeBoundingBox();
    geo.computeBoundingSphere();

    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mesh.matrixAutoUpdate = false;
    ctx.group.add(mesh);
  }

  if (ctx.parentTrack !== null || ctx.branches.length > 0) {
    ctx.terrainMeshPositions = positions;
  }
  if (cliffs) ctx.group.add(...cliffs.meshes);
  buildUndersideTerrain(ctx, positions, cols, viaductBlend);
  buildRockTwinSpans(ctx, positions, cols, lateralSteps);
}

/**
 * Records the top of the visible wall face on each side of every slice (the highest terrain
 * vertex of the face, i.e. the first ~24m of the wall profile, before the rim plateau), lightly
 * smoothed along the track. The wall hitbox stops at this height.
 */
export function computeWallTops(ctx: TrackBuilder, positions: Float32Array, cols: number, lateralSteps: number): void {
  const rows = ctx.slices.length;
  const rawL = new Float32Array(rows);
  const rawR = new Float32Array(rows);
  for (let r = 0; r < rows; r++) {
    let topL = -Infinity;
    let topR = -Infinity;
    for (let c = 0; c < cols; c++) {
      const latNorm = (c / lateralSteps) * 2 - 1;
      const absN = Math.abs(latNorm);
      if (absN <= 0.55) continue;
      const wallFrac = (absN - 0.55) / 0.45;
      if (wallFrac * wallFrac * FORK_WALL_REACH_M > WALL_FACE_PROFILE_DEPTH_M) continue;
      const y = positions[(r * cols + c) * 3 + 1];
      if (latNorm < 0) topL = Math.max(topL, y);
      else topR = Math.max(topR, y);
    }
    const s = ctx.slices[r];
    const floorY = s.center.y;
    rawL[r] = Number.isFinite(topL) ? topL : floorY;
    rawR[r] = Number.isFinite(topR) ? topR : floorY;
    // Split-route forks: the rock island between the routes is tucked down next to the other
    // route's floor, so its visible top is a poor hitbox (a pod could slip over the tucked part
    // onto the rising island). Keep the island side (and both sides of a fork mouth) at least
    // a full wall high.
    const forkSides =
      s.feature === 'fork_mouth' ? [-1, 1] : s.forkInnerSign !== undefined ? [s.forkInnerSign] : [];
    for (const side of forkSides) {
      const edgeY = floorY + side * s.canyonWidth * 0.5 * Math.tan(s.bankingRad);
      const fullWallY = edgeY + 1.4 + s.wallHeight;
      if (side < 0) rawL[r] = Math.max(rawL[r], fullWallY);
      else rawR[r] = Math.max(rawR[r], fullWallY);
    }
  }
  for (let r = 0; r < rows; r++) {
    const a = Math.max(0, r - 1);
    const b = Math.min(rows - 1, r + 1);
    ctx.slices[r].wallTopL = (rawL[a] + rawL[r] * 2 + rawL[b]) * 0.25;
    ctx.slices[r].wallTopR = (rawR[a] + rawR[r] * 2 + rawR[b]) * 0.25;
  }
}

export function buildUndersideTerrain(
  ctx: TrackBuilder,
  topPositions: Float32Array,
  topCols: number,
  viaductBlend: Float32Array
): void {
  const rows = ctx.slices.length;
  if (rows < 2) return;

  const lateralSteps = topCols - 1;
  const underSteps = 6;
  const underCols = underSteps + 1;

  // Sample every slice so underside outer edges weld 1-to-1 with top terrain (zero T-junction slits)
  const positions = new Float32Array(rows * underCols * 3);
  const normals = new Float32Array(rows * underCols * 3);
  const colors = new Float32Array(rows * underCols * 3);
  const uvs = new Float32Array(rows * underCols * 2);

  const pal = trackPalette(ctx);
  const colEdge = new THREE.Color(pal.wallStrataTint).lerp(new THREE.Color(pal.terra), 0.35);
  const colKeel = new THREE.Color(pal.caveDark).multiplyScalar(0.85);
  const tmpCol = new THREE.Color();
  const topDScratch = new Float32Array(topCols);

  for (let r = 0; r < rows; r++) {
    const s = ctx.slices[r];
    const halfW = s.canyonWidth * 0.5;
    const vBlend = viaductBlend[r];
    const isCrumbling = s.feature === 'crumbling_bridge';
    const isCompact =
      s.feature === 'bridge_deck' ||
      isHelixDeck(s.feature) ||
      s.feature === 'crosswind_zone' ||
      isVoidSlice(s) ||
      isCrumbling;

    // Precompute top-surface lateral offsets for row r so underside stays strictly below top floor
    for (let c = 0; c < topCols; c++) {
      const idx3 = (r * topCols + c) * 3;
      topDScratch[c] =
        (topPositions[idx3] - s.center.x) * s.right.x +
        (topPositions[idx3 + 2] - s.center.z) * s.right.z;
    }

    let lx: number;
    let ly: number;
    let lz: number;
    let rx: number;
    let ry: number;
    let rz: number;

    if (isCrumbling) {
      const deckHW = halfW * 0.52;
      const bankEdge = deckHW * Math.tan(s.bankingRad);
      lx = s.center.x - s.right.x * deckHW;
      ly = s.center.y - bankEdge - 0.8;
      lz = s.center.z - s.right.z * deckHW;
      rx = s.center.x + s.right.x * deckHW;
      ry = s.center.y + bankEdge - 0.8;
      rz = s.center.z + s.right.z * deckHW;
    } else {
      const lIdx = (r * topCols) * 3;
      const rIdx = (r * topCols + lateralSteps) * 3;
      lx = topPositions[lIdx];
      ly = topPositions[lIdx + 1];
      lz = topPositions[lIdx + 2];
      rx = topPositions[rIdx];
      ry = topPositions[rIdx + 1];
      rz = topPositions[rIdx + 2];
    }

    const spanHalfW = Math.hypot(rx - lx, rz - lz) * 0.5 || halfW;
    const halfBin = Math.max(4.0, spanHalfW / underSteps);

    for (let u = 0; u < underCols; u++) {
      const frac = u / underSteps;
      const latNorm = frac * 2 - 1;
      const absT = Math.abs(latNorm);

      let wx: number;
      let wy: number;
      let wz: number;

      if (u === 0) {
        wx = lx;
        wy = ly;
        wz = lz;
      } else if (u === underSteps) {
        wx = rx;
        wy = ry;
        wz = rz;
      } else {
        wx = lerp(lx, rx, frac);
        wz = lerp(lz, rz, frac);
        const dU = (wx - s.center.x) * s.right.x + (wz - s.center.z) * s.right.z;

        let localMinTopY = Infinity;
        for (let c = 0; c < topCols; c++) {
          if (Math.abs(topDScratch[c] - dU) <= halfBin) {
            const ty = topPositions[(r * topCols + c) * 3 + 1];
            if (ty < localMinTopY) localMinTopY = ty;
          }
        }
        const bankFloorY = s.center.y + THREE.MathUtils.clamp(dU, -halfW, halfW) * Math.tan(s.bankingRad);
        if (!Number.isFinite(localMinTopY) || isCrumbling) {
          localMinTopY = bankFloorY;
        }

        const safeRoofY = Math.min(localMinTopY, bankFloorY) - 1.6;
        const keelShape = Math.pow(Math.max(0, 1 - absT * absT), 0.85);
        const crag = Math.max(-0.4, fbm2D(wx * 0.045, wz * 0.045));

        const canyonDepth = lerp(5.0, 23.0, keelShape) + crag * 6.5 * keelShape;
        const compactDepth = lerp(2.2, 9.2, keelShape) + crag * 2.6 * keelShape;
        const dip = isCompact ? compactDepth : lerp(canyonDepth, compactDepth, vBlend);
        wy = safeRoofY - dip;
      }

      const vIdx = (r * underCols + u) * 3;
      positions[vIdx] = wx;
      positions[vIdx + 1] = wy;
      positions[vIdx + 2] = wz;

      const uvIdx = (r * underCols + u) * 2;
      uvs[uvIdx] = (latNorm * spanHalfW) / 18;
      uvs[uvIdx + 1] = s.distance / 18;

      const keelShade = 1 - Math.abs(latNorm);
      const jitter = (hash2D(wx * 0.17, wz * 0.17) - 0.5) * 0.07;
      tmpCol.copy(colEdge).lerp(colKeel, keelShade * 0.78);
      tmpCol.offsetHSL(0, 0, jitter);
      colors[vIdx] = tmpCol.r;
      colors[vIdx + 1] = tmpCol.g;
      colors[vIdx + 2] = tmpCol.b;
    }
  }

  // Accumulate downward-oriented normals globally across all slices
  for (let r = 0; r < rows - 1; r++) {
    if (isVoidSlice(ctx.slices[r]) && isVoidSlice(ctx.slices[r + 1])) continue;

    for (let u = 0; u < underCols - 1; u++) {
      const a = r * underCols + u;
      const b = a + 1;
      const d = (r + 1) * underCols + u;
      const e = d + 1;

      accumulateFaceNormal(positions, normals, a, d, b);
      accumulateFaceNormal(positions, normals, b, d, e);
    }
  }

  for (let v = 0; v < rows * underCols; v++) {
    const i3 = v * 3;
    const nx = normals[i3];
    const ny = normals[i3 + 1];
    const nz = normals[i3 + 2];
    const len = Math.hypot(nx, ny, nz);
    if (len > 1e-6) {
      const inv = 1 / len;
      normals[i3] *= inv;
      normals[i3 + 1] *= inv;
      normals[i3 + 2] *= inv;
    } else {
      normals[i3 + 1] = -1;
    }
  }

  if (ctx.isLoop && rows > 1) {
    const lastRowOffset = (rows - 1) * underCols * 3;
    for (let u = 0; u < underCols; u++) {
      const i0 = u * 3;
      const i1 = lastRowOffset + i0;
      const nx = normals[i0] + normals[i1];
      const ny = normals[i0 + 1] + normals[i1 + 1];
      const nz = normals[i0 + 2] + normals[i1 + 2];
      const len = Math.hypot(nx, ny, nz) || 1;
      normals[i0] = normals[i1] = nx / len;
      normals[i0 + 1] = normals[i1 + 1] = ny / len;
      normals[i0 + 2] = normals[i1 + 2] = nz / len;
    }
  }

  const rockTex = getFloatingRockTextures();
  const underMat = ctx.trackMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: rockTex.map,
      roughnessMap: rockTex.roughnessMap,
      bumpMap: rockTex.bumpMap,
      bumpScale: 0.6,
      flatShading: false,
      roughness: 0.94,
      metalness: 0.06,
      side: THREE.DoubleSide,
    })
  );

  // Split underside into frustum-culled chunks aligned with top terrain CHUNK_SLICES
  for (let startR = 0; startR < rows - 1; startR += CHUNK_SLICES) {
    const endR = Math.min(rows - 1, startR + CHUNK_SLICES);
    const chunkRows = endR - startR + 1;
    const vStart = startR * underCols;
    const vEnd = (endR + 1) * underCols;

    const chunkPos = positions.subarray(vStart * 3, vEnd * 3);
    const chunkNrm = normals.subarray(vStart * 3, vEnd * 3);
    const chunkCol = colors.subarray(vStart * 3, vEnd * 3);
    const chunkUv = uvs.subarray(vStart * 2, vEnd * 2);

    const chunkIndices: number[] = [];
    for (let lr = 0; lr < chunkRows - 1; lr++) {
      const globalR = startR + lr;
      if (isVoidSlice(ctx.slices[globalR]) && isVoidSlice(ctx.slices[globalR + 1])) continue;
      // Rock Bridge Pair rows: open chasm (the spans carry their own rock underside)
      if (
        ctx.slices[globalR].variant === 'rock_bridge_pair' ||
        ctx.slices[globalR + 1].variant === 'rock_bridge_pair'
      ) {
        continue;
      }

      for (let u = 0; u < underCols - 1; u++) {
        const a = lr * underCols + u;
        const b = a + 1;
        const d = (lr + 1) * underCols + u;
        const e = d + 1;
        chunkIndices.push(a, d, b, b, d, e);
      }
    }

    if (chunkIndices.length === 0) continue;

    const geo = ctx.trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(chunkPos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(chunkNrm, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(chunkCol, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(chunkUv, 2));
    geo.setIndex(new THREE.BufferAttribute(new Uint16Array(chunkIndices), 1));
    geo.computeBoundingBox();
    geo.computeBoundingSphere();

    const mesh = new THREE.Mesh(geo, underMat);
    mesh.receiveShadow = false;
    mesh.castShadow = false;
    mesh.matrixAutoUpdate = false;
    ctx.group.add(mesh);
  }

  buildUndersideEndCaps(
    ctx,
    topPositions,
    topCols,
    positions,
    underCols,
    colEdge,
    colKeel,
    underMat
  );
}

export function buildUndersideEndCaps(
  ctx: TrackBuilder,
  topPositions: Float32Array,
  topCols: number,
  underPositions: Float32Array,
  underCols: number,
  colEdge: THREE.Color,
  colKeel: THREE.Color,
  underMat: THREE.Material
): void {
  const rows = ctx.slices.length;
  const lateralSteps = topCols - 1;
  const underSteps = underCols - 1;

  const capSlices = new Set<number>();
  if (!ctx.isLoop) {
    capSlices.add(0);
    capSlices.add(rows - 1);
  }

  for (let r = 0; r < rows; r++) {
    const s = ctx.slices[r];
    const f = s.feature;
    if (f === 'void_gap') {
      const prevVoid = r > 0 && ctx.slices[r - 1].feature === 'void_gap';
      const nextVoid = r < rows - 1 && ctx.slices[r + 1].feature === 'void_gap';
      // Takeoff cap: slice r is start of void_gap (prev was non-void, next is void)
      if (!prevVoid && nextVoid) {
        capSlices.add(r);
      }
      // Landing cap: slice r is end of void_gap (prev was void, next is non-void)
      if (prevVoid && !nextVoid) {
        capSlices.add(r);
      }
    } else if (s.caveJumpPhase === 'gap') {
      const prevGap = r > 0 && ctx.slices[r - 1].caveJumpPhase === 'gap';
      const nextGap = r < rows - 1 && ctx.slices[r + 1].caveJumpPhase === 'gap';
      if (!prevGap && r > 0) capSlices.add(r - 1);
      if (!nextGap && r < rows - 1) capSlices.add(r + 1);
    } else if (f === 'crumbling_bridge' && s.variant !== 'rock_bridge_pair') {
      if (r > 0 && ctx.slices[r - 1].feature !== 'crumbling_bridge') {
        capSlices.add(r - 1);
      }
      if (r < rows - 1 && ctx.slices[r + 1].feature !== 'crumbling_bridge') {
        capSlices.add(r + 1);
      }
    }
  }

  if (capSlices.size === 0) return;

  const capPositions: number[] = [];
  const capColors: number[] = [];
  const capUvs: number[] = [];
  const capIndices: number[] = [];
  const tmpCol = new THREE.Color();
  // A fork branch's first/last row sits in the fork mouth, where its outer wall can stand clear
  // of the main canyon: shade that cross-section as layered canyon rock, not as a dark keel.
  const pal = trackPalette(ctx);
  const colRockA = new THREE.Color(pal.terra).lerp(new THREE.Color(pal.sandstone), 0.25);
  const colRockB = new THREE.Color(pal.wallStrataTint);
  const rockFaceColor = (x: number, y: number, z: number, depth: number): THREE.Color => {
    const band = 0.5 + 0.5 * Math.sin(y * 0.42 + fbm2D(x * 0.03, z * 0.03) * 2.6);
    return tmpCol
      .copy(colRockA)
      .lerp(colRockB, band * 0.5)
      .multiplyScalar(1 - Math.min(0.35, Math.max(0, depth) * 0.012));
  };

  for (const r of capSlices) {
    const s = ctx.slices[r];
    const topBase = capPositions.length / 3;
    const isForkMouthCap = ctx.parentTrack !== null && (r === 0 || r === rows - 1);

    for (let c = 0; c < topCols; c++) {
      const idx3 = (r * topCols + c) * 3;
      const x = topPositions[idx3];
      const y = topPositions[idx3 + 1];
      const z = topPositions[idx3 + 2];
      const d = (x - s.center.x) * s.right.x + (z - s.center.z) * s.right.z;
      capPositions.push(x, y, z);
      capUvs.push(d / 18, y / 18);
      if (isForkMouthCap) rockFaceColor(x, y, z, 0);
      else tmpCol.copy(colEdge);
      capColors.push(tmpCol.r, tmpCol.g, tmpCol.b);
    }

    const underBase = capPositions.length / 3;
    for (let u = 0; u < underCols; u++) {
      const idx3 = (r * underCols + u) * 3;
      const x = underPositions[idx3];
      const y = underPositions[idx3 + 1];
      const z = underPositions[idx3 + 2];
      const d = (x - s.center.x) * s.right.x + (z - s.center.z) * s.right.z;
      const latNorm = (u / underSteps) * 2 - 1;
      capPositions.push(x, y, z);
      capUvs.push(d / 18, y / 18);
      if (isForkMouthCap) rockFaceColor(x, y, z, s.center.y - y);
      else tmpCol.copy(colEdge).lerp(colKeel, (1 - Math.abs(latNorm)) * 0.78);
      capColors.push(tmpCol.r, tmpCol.g, tmpCol.b);
    }

    let ci = 0;
    let ui = 0;
    while (ci < lateralSteps || ui < underSteps) {
      const nextTopT = ci < lateralSteps ? (ci + 1) / lateralSteps : Infinity;
      const nextUnderT = ui < underSteps ? (ui + 1) / underSteps : Infinity;
      const tIdx = topBase + ci;
      const uIdx = underBase + ui;
      if (nextTopT <= nextUnderT) {
        capIndices.push(tIdx, uIdx, tIdx + 1);
        ci++;
      } else {
        capIndices.push(tIdx, uIdx, uIdx + 1);
        ui++;
      }
    }

    if (isForkMouthCap) {
      // Rock talus sloping away from the fork mouth, so the branch's outer wall does not end in
      // a sheer cut where it stands clear of the main canyon's opened wall.
      const dir = r === 0 ? -1 : 1;
      const tanB = Math.tan(s.bankingRad);
      const levelBase: number[] = [];
      for (const t of [0.45, 1]) {
        levelBase.push(capPositions.length / 3);
        for (let c = 0; c < topCols; c++) {
          const idx3 = (r * topCols + c) * 3;
          const x = topPositions[idx3];
          const y = topPositions[idx3 + 1];
          const z = topPositions[idx3 + 2];
          const d = (x - s.center.x) * s.right.x + (z - s.center.z) * s.right.z;
          const floorY = s.center.y + d * tanB;
          const h = Math.max(0, y - floorY);
          const noise = fbm2D(x * 0.07 + r, z * 0.07);
          const reach = (h * 1.35 + Math.min(h, 2) * 1.5) * (0.85 + noise * 0.35) * t;
          const sag = t < 1 ? h * (0.5 + noise * 0.12) : h + 1.5;
          const sx = x + s.tangent.x * dir * reach;
          const sz = z + s.tangent.z * dir * reach;
          const sy = y - sag;
          capPositions.push(sx, sy, sz);
          capUvs.push(d / 18, (sy - reach) / 18);
          rockFaceColor(sx, sy, sz, (y - sy) * 0.8);
          capColors.push(tmpCol.r, tmpCol.g, tmpCol.b);
        }
      }
      const rowsOf = [topBase, levelBase[0], levelBase[1]];
      for (let l = 0; l < 2; l++) {
        for (let c = 0; c < topCols - 1; c++) {
          const a = rowsOf[l] + c;
          const b = rowsOf[l + 1] + c;
          capIndices.push(a, b, a + 1, a + 1, b, b + 1);
        }
      }
    }
  }

  if (capIndices.length === 0) return;

  const geo = ctx.trackGeo(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(capPositions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(capColors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(capUvs, 2));
  geo.setIndex(capIndices);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();

  const capMesh = new THREE.Mesh(geo, underMat);
  capMesh.receiveShadow = false;
  capMesh.castShadow = false;
  capMesh.matrixAutoUpdate = false;
  ctx.group.add(capMesh);
}

export function accumulateFaceNormal(
  positions: Float32Array,
  normals: Float32Array,
  ia: number,
  ib: number,
  ic: number
): void {
  const ia3 = ia * 3;
  const ib3 = ib * 3;
  const ic3 = ic * 3;
  const ax = positions[ia3], ay = positions[ia3 + 1], az = positions[ia3 + 2];
  const ux = positions[ib3] - ax, uy = positions[ib3 + 1] - ay, uz = positions[ib3 + 2] - az;
  const vx = positions[ic3] - ax, vy = positions[ic3 + 1] - ay, vz = positions[ic3 + 2] - az;

  const nx = uy * vz - uz * vy;
  const ny = uz * vx - ux * vz;
  const nz = ux * vy - uy * vx;

  normals[ia3] += nx;
  normals[ia3 + 1] += ny;
  normals[ia3 + 2] += nz;
  normals[ib3] += nx;
  normals[ib3 + 1] += ny;
  normals[ib3 + 2] += nz;
  normals[ic3] += nx;
  normals[ic3 + 1] += ny;
  normals[ic3 + 2] += nz;
}
