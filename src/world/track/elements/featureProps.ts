import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  BIOME_PALETTES,
  getBiomeGroundTextures,
  getStoneGateTextures,
  TRACK_FEATURE_COLORS,
} from '../../BiomeTextures';
import {
  getBlenderLandmark,
  getBlenderTrackSetpiece,
  getBlenderWorldProp,
} from '../../BlenderAssets';
import { enhanceTerrainMaterial } from '../terrainShader';
import type { TrackBuilder } from '../../TrackBuilder';
import type { SampledSlice } from '../trackTypes';
import { fbm2D, hash2D, lerp, smooth01 } from '../trackMath';
import {
  BARRIER_HURDLE_HEIGHT_M,
  bowlArenaSemiAxes,
  FUNNEL_SQUEEZE_END,
  isHelixDeck,
  ISLAND_HEIGHT_M,
  islandHalfWidth,
  islandHeightAt,
  islandTopHeight,
  isWideOpenFeature,
  KICKER_LIP_HEIGHT_M,
  KICKER_LIP_LENGTH_M,
  oneSideOpenSign,
} from '../featureShapes';
import { isPointInsidePartnerFloor } from '../forkBuilder';
import {
  buildAnimatedWaterAndHazardRibbons,
  buildMaterialSurfaceOverlays,
  collectFeatureSpans,
} from './surfaceOverlays';

/**
 * Props placed by track elements: pylons, ramps, boulders, slaloms, hurdles, debris and
 * decorative biome landmarks.
 */
export function buildFeatureProps(ctx: TrackBuilder): void {
  const pal = BIOME_PALETTES[ctx.biome];

  const pylonBaseMatrices: THREE.Matrix4[] = [];
  const pylonCapMatrices: THREE.Matrix4[] = [];
  const archMatrices: THREE.Matrix4[] = [];
  const windDustOrigins: number[] = [];
  const windDustDirs: number[] = [];
  const windDustParams: number[] = [];

  for (let i = 4; i < ctx.slices.length - 4; i++) {
    const s = ctx.slices[i];
    const yaw = Math.atan2(-s.tangent.x, -s.tangent.z);

    if (s.feature === 'bridge_deck' && i % 5 === 0) {
      const halfW = s.canyonWidth * 0.5 + 0.6;
      const tanBank = Math.tan(s.bankingRad);
      for (const side of [-1, 1]) {
        pushPylonInstance(
          ctx,
          s.center.x + s.right.x * side * halfW,
          s.center.y + side * halfW * tanBank,
          s.center.z + s.right.z * side * halfW,
          2.8,
          yaw,
          pylonBaseMatrices,
          pylonCapMatrices
        );
      }
    } else if (s.feature === 'cliff_drop' && i % 4 === 0) {
      const halfW = s.canyonWidth * 0.5 - 0.8;
      const tanBank = Math.tan(s.bankingRad);
      for (const side of [-1, 1]) {
        pushPylonInstance(
          ctx,
          s.center.x + s.right.x * side * halfW,
          s.center.y + side * halfW * tanBank,
          s.center.z + s.right.z * side * halfW,
          3.2,
          yaw,
          pylonBaseMatrices,
          pylonCapMatrices
        );
      }
    } else if (s.feature === 'split_terrace' && i % 5 === 0) {
      pushPylonInstance(
        ctx,
        s.center.x - s.right.x * 2.4,
        s.center.y + (s.terraceHeight ?? 0),
        s.center.z - s.right.z * 2.4,
        2.0,
        yaw,
        pylonBaseMatrices,
        pylonCapMatrices
      );
    } else if (
      ((s.feature === 'crumbling_bridge' && s.variant !== 'rock_bridge_pair') ||
        s.feature === 'void_gap' ||
        s.feature === 'funnel_squeeze' ||
        isHelixDeck(s.feature)) &&
      i % 5 === 0
    ) {
      const halfW = s.canyonWidth * 0.5 - 0.4;
      const tanBank = Math.tan(s.bankingRad);
      for (const side of [-1, 1]) {
        pushPylonInstance(
          ctx,
          s.center.x + s.right.x * side * halfW,
          s.center.y + side * halfW * tanBank,
          s.center.z + s.right.z * side * halfW,
          2.6,
          yaw,
          pylonBaseMatrices,
          pylonCapMatrices
        );
      }
    } else if (s.feature === 'crosswind_zone') {
      // Subtle low-altitude biome dust puffs blowing cleanly in one direction (like engine dust)
      const windDir = s.windDir ?? 1;
      const wxDir = s.right.x * windDir + s.tangent.x * 0.05;
      const wzDir = s.right.z * windDir + s.tangent.z * 0.05;
      const dirLen = Math.hypot(wxDir, wzDir) || 1;
      const ndx = wxDir / dirLen;
      const ndz = wzDir / dirLen;
      const travelSpan = s.canyonWidth * 1.18 + 6.0;
      const tanBank = Math.tan(s.bankingRad);

      for (let p = 0; p < 3; p++) {
        const seedA = hash2D(i * 3 + p, 41);
        const seedB = hash2D(i * 5 + p * 7, 73);
        const seedC = hash2D(i * 11 + p * 3, 19);
        const alongJit = (seedA - 0.5) * ctx.sliceStepM;
        const latJit = (seedB - 0.5) * 5.0;
        const hOff = 0.65 + seedC * 2.85;
        windDustOrigins.push(
          s.center.x + s.tangent.x * alongJit + s.right.x * latJit,
          s.center.y + latJit * tanBank + hOff,
          s.center.z + s.tangent.z * alongJit + s.right.z * latJit
        );
        windDustDirs.push(ndx, 0.03 + seedA * 0.05, ndz);
        // x: cycle speed (Hz), y: phase offset [0..1], z: travel span (m), w: base puff radius (m)
        windDustParams.push(
          0.72 + seedB * 0.42,
          hash2D(i * 17 + p * 29, 97),
          travelSpan * (0.85 + seedC * 0.3),
          1.05 + seedA * 1.3
        );
      }
    } else if (s.feature === 'rock_arch_sequence' && i % 9 === 0) {
      const archScale = (s.canyonWidth * 0.5 + 9.0) / 14;
      // Seat arch bases into canyon walls and follow banking tilt
      ctx.dummyObj.position.set(s.center.x, s.center.y - 2.0, s.center.z);
      ctx.dummyObj.rotation.set(0, yaw, s.bankingRad);
      ctx.dummyObj.scale.set(archScale, archScale * 1.15, 1.15 + hash2D(i, 7) * 0.35);
      ctx.dummyObj.updateMatrix();
      archMatrices.push(ctx.dummyObj.matrix.clone());
    } else if (oneSideOpenSign(s) !== 0 && i % 4 === 0) {
      const sign = oneSideOpenSign(s);
      const halfW = s.canyonWidth * 0.5 + 0.8;
      pushPylonInstance(
        ctx,
        s.center.x + s.right.x * sign * halfW,
        s.center.y + sign * halfW * Math.tan(s.bankingRad),
        s.center.z + s.right.z * sign * halfW,
        2.6,
        yaw,
        pylonBaseMatrices,
        pylonCapMatrices
      );
    } else if (s.feature === 'kicker_ramp') {
      // Takeoff-edge pylons + landing distance marker pylons every 20m
      const x = s.kickerX ?? 0;
      const prevX = ctx.slices[i - 1].kickerX ?? -1;
      const landX = x - KICKER_LIP_LENGTH_M;
      const prevLandX = prevX - KICKER_LIP_LENGTH_M;
      const atLip = x >= KICKER_LIP_LENGTH_M && prevX < KICKER_LIP_LENGTH_M;
      const atMarker =
        landX >= 20 && Math.floor(landX / 20) !== Math.floor(Math.max(0, prevLandX) / 20);
      if (atLip || atMarker) {
        const halfW = s.canyonWidth * 0.5 - 0.6;
        const tanBank = Math.tan(s.bankingRad);
        const lipY = atLip ? KICKER_LIP_HEIGHT_M : 0;
        for (const side of [-1, 1]) {
          pushPylonInstance(
            ctx,
            s.center.x + s.right.x * side * halfW,
            s.center.y + lipY + side * halfW * tanBank,
            s.center.z + s.right.z * side * halfW,
            atLip ? 3.4 : 2.2,
            yaw,
            pylonBaseMatrices,
            pylonCapMatrices
          );
        }
      }
    } else if (
      s.feature === 'cave_mouth_jump' &&
      s.caveJumpPhase === 'ramp' &&
      i + 1 < ctx.slices.length &&
      ctx.slices[i + 1].caveJumpPhase === 'gap'
    ) {
      // Tall takeoff pylons right on the chasm launch lip
      const halfW = s.canyonWidth * 0.5 - 0.6;
      const lipY = s.stepOffset ?? 0;
      for (const side of [-1, 1]) {
        pushPylonInstance(
          ctx,
          s.center.x + s.right.x * side * halfW,
          s.center.y + lipY,
          s.center.z + s.right.z * side * halfW,
          3.8,
          yaw,
          pylonBaseMatrices,
          pylonCapMatrices
        );
      }
    } else if (s.feature === 'obsidian_trench' && i % 5 === 0) {
      // Luminous starlight edge beacons guiding sightlines through pitch-black obsidian bends
      const halfW = s.canyonWidth * 0.5 - 0.5;
      const tanBank = Math.tan(s.bankingRad);
      for (const side of [-1, 1]) {
        pushPylonInstance(
          ctx,
          s.center.x + s.right.x * side * halfW,
          s.center.y + side * halfW * tanBank,
          s.center.z + s.right.z * side * halfW,
          3.0,
          yaw,
          pylonBaseMatrices,
          pylonCapMatrices
        );
      }
    } else if (s.feature === 'asymmetric_fork' && i % 3 === 0) {
      const d = -3.5;
      const wx = s.center.x + s.right.x * d;
      const wz = s.center.z + s.right.z * d;
      ctx.registerObstacle({ x: wx, y: s.center.y, z: wz, radius: 3.1, height: 12 });
    }
  }

  // Crater Crossing: central meteoric rebound spire inside each crater bowl so reckless 380+ km/h
  // straight-lining can't cheese over the bowl, while marked outer bypass lanes stay 100% clear.
  for (let k = 0; k < ctx.slices.length; ) {
    if (ctx.slices[k].feature !== 'crater_crossing') {
      k++;
      continue;
    }
    const start = k;
    while (k < ctx.slices.length && ctx.slices[k].feature === 'crater_crossing') k++;
    const end = k - 1;
    const midDist = (ctx.slices[start].distance + ctx.slices[end].distance) * 0.5;
    const midSlice = ctx.slices[ctx.sliceIndexAtDistance(midDist, start)];
    const basePt = ctx.groundPointOnSlice(midSlice, 0);
    const spireH = 14.5;
    const spireR = 5.5;
    pushBoulder(ctx, basePt, spireR, spireH, start * 13 + 7, pal.terra);
    ctx.registerObstacle({
      x: basePt.x,
      y: basePt.y,
      z: basePt.z,
      radius: spireR,
      height: spireH,
    });
  }

  if (pylonBaseMatrices.length > 0) {
    const bPylonBase = getBlenderTrackSetpiece('track_pylon_base');
    const bPylonCap = getBlenderTrackSetpiece('track_pylon_cap');
    const baseGeo = bPylonBase ?? ctx.trackGeo(new THREE.CylinderGeometry(0.24, 0.38, 1, 6));
    const baseMat = ctx.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        vertexColors: Boolean(baseGeo.getAttribute('color')),
        roughness: 0.4,
        metalness: 0.65,
      })
    );
    ctx.createInstancedMesh(baseGeo, baseMat, pylonBaseMatrices);

    const capGeo = bPylonCap ?? ctx.trackGeo(new THREE.BoxGeometry(0.46, 0.55, 0.46));
    const capMat = ctx.trackMat(
      new THREE.MeshStandardMaterial({
        color: pal.accentEmissive,
        emissive: pal.accentEmissive,
        emissiveIntensity: 1.5,
        roughness: 0.25,
      })
    );
    ctx.createInstancedMesh(capGeo, capMat, pylonCapMatrices);
  }

  if (archMatrices.length > 0) {
    const blenderArch = getBlenderWorldProp('rock_arch');
    const archGeo = blenderArch ?? createSculptedArchGeometry(ctx, 14, 2.4);
    const archTex = getBiomeGroundTextures(ctx.biome);
    const archMat = ctx.trackMat(
      enhanceTerrainMaterial(
        new THREE.MeshStandardMaterial({
          color: pal.sandstone,
          vertexColors: Boolean(archGeo.getAttribute('color')),
          map: archTex.map,
          roughnessMap: archTex.roughnessMap,
          normalMap: archTex.normalMap,
          normalScale: new THREE.Vector2(pal.normalScale, pal.normalScale),
          flatShading: true,
          roughness: pal.roughness,
          metalness: pal.metalness,
        }),
        ctx.biome
      )
    );
    ctx.createInstancedMesh(archGeo, archMat, archMatrices, undefined, true, true);
  }

  if (windDustOrigins.length > 0) {
    const count = windDustOrigins.length / 3;
    const basePlane = new THREE.PlaneGeometry(2, 2);
    const dustGeo = ctx.trackGeo(new THREE.InstancedBufferGeometry());
    dustGeo.index = basePlane.index;
    dustGeo.attributes.position = basePlane.attributes.position;
    dustGeo.instanceCount = count;
    basePlane.dispose();

    dustGeo.setAttribute('aOrigin', new THREE.InstancedBufferAttribute(new Float32Array(windDustOrigins), 3));
    dustGeo.setAttribute('aWindDir', new THREE.InstancedBufferAttribute(new Float32Array(windDustDirs), 3));
    dustGeo.setAttribute('aParams', new THREE.InstancedBufferAttribute(new Float32Array(windDustParams), 4));

    const dustColor = new THREE.Color(pal.sandstone).lerp(new THREE.Color(pal.rim), 0.45);
    if (ctx.biome === 'glacier' || ctx.biome === 'skyway') {
      dustColor.lerp(new THREE.Color(0xe2e8f0), 0.55);
    }

    const dustMat = ctx.trackMat(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: true,
        blending: THREE.NormalBlending,
        uniforms: {
          ...THREE.UniformsLib.fog,
          uTime: { value: 0 },
          uColor: { value: dustColor },
          uOpacity: { value: 0.22 },
        },
        vertexShader: `
          #include <fog_pars_vertex>
          attribute vec3 aOrigin;
          attribute vec3 aWindDir;
          attribute vec4 aParams;
          uniform float uTime;
          varying vec2 vLocal;
          varying float vScreenY;
          varying float vAlpha;

          void main() {
            float phase = fract(uTime * aParams.x + aParams.y);
            float travel = (phase - 0.5) * aParams.z;
            float lift = sin(phase * 3.14159265) * 0.4 + phase * 0.35;
            vec3 worldCenter = aOrigin + aWindDir * travel + vec3(0.0, lift, 0.0);

            float radius = aParams.w * mix(0.65, 1.38, phase);
            float rotDir = aParams.y > 0.5 ? 1.0 : -1.0;
            float angle = aParams.y * 6.2831853 + phase * 1.45 * rotDir;
            float c = cos(angle);
            float s = sin(angle);
            vec2 rotPos = vec2(
              position.x * c - position.y * s,
              position.x * s + position.y * c
            );

            vec4 mvPosition = modelViewMatrix * vec4(worldCenter, 1.0);
            float camDist = max(0.0, -mvPosition.z);
            mvPosition.xy += rotPos * radius;

            float lifeFade = pow(max(0.0, sin(phase * 3.14159265)), 1.3);
            float nearFade = smoothstep(2.8, 9.5, camDist);
            float farFade = 1.0 - smoothstep(140.0, 260.0, camDist);

            vLocal = position.xy;
            vScreenY = rotPos.y;
            vAlpha = lifeFade * nearFade * farFade;
            gl_Position = projectionMatrix * mvPosition;
            #include <fog_vertex>
          }
        `,
        fragmentShader: `
          #include <fog_pars_fragment>
          uniform vec3 uColor;
          uniform float uOpacity;
          varying vec2 vLocal;
          varying float vScreenY;
          varying float vAlpha;

          void main() {
            vec2 p = vLocal;
            float lobe = 0.13 * sin(p.x * 3.8 + p.y * 2.9) * cos(p.y * 4.1 - p.x * 3.3)
                       + 0.06 * sin(p.x * 7.8 - p.y * 6.4);
            float dist = length(p) + lobe;
            if (dist >= 0.98) discard;
            float softCloud = smoothstep(0.98, 0.30, dist);
            softCloud = pow(softCloud, 1.35);
            float wisp = 0.80 + 0.20 * (0.5 + 0.5 * sin(p.x * 5.2 + p.y * 3.6) * cos(p.y * 5.5 - p.x * 3.9));
            float alpha = softCloud * wisp * vAlpha * uOpacity;
            if (alpha <= 0.002) discard;
            float shade = mix(0.90, 1.12, vScreenY * 0.5 + 0.5);
            gl_FragColor = vec4(uColor * shade, alpha);
            #include <fog_fragment>
          }
        `,
      })
    );
    ctx.animatedShaderMaterials.push(dustMat);
    const dustMesh = new THREE.Mesh(dustGeo, dustMat);
    dustMesh.frustumCulled = false;
    dustMesh.matrixAutoUpdate = false;
    ctx.group.add(dustMesh);
  }

  buildAnimatedWaterAndHazardRibbons(ctx);
  buildMaterialSurfaceOverlays(ctx);
  buildPillarSlalomProps(ctx);
  buildHalfRockBarriers(ctx);
  buildWideOpenProps(ctx);
  buildBarrierHurdles(ctx);
  buildDebrisFields(ctx);
}

export function pushPylonInstance(
  ctx: TrackBuilder,
  x: number,
  baseY: number,
  z: number,
  height: number,
  yaw: number,
  baseOut: THREE.Matrix4[],
  capOut: THREE.Matrix4[]
): void {
  if (isPointInsidePartnerFloor(ctx, x, baseY, z, 1.5)) return;
  ctx.dummyObj.position.set(x, baseY + height * 0.42, z);
  ctx.dummyObj.rotation.set(0, yaw, 0);
  ctx.dummyObj.scale.set(1, height * 0.84, 1);
  ctx.dummyObj.updateMatrix();
  baseOut.push(ctx.dummyObj.matrix.clone());

  ctx.dummyObj.position.set(x, baseY + height * 0.9, z);
  ctx.dummyObj.rotation.set(0, yaw, 0);
  ctx.dummyObj.scale.set(1, 1, 1);
  ctx.dummyObj.updateMatrix();
  capOut.push(ctx.dummyObj.matrix.clone());
}

export function createSculptedArchGeometry(ctx: TrackBuilder, radius: number, tube: number): THREE.BufferGeometry {
  const geo = ctx.trackGeo(new THREE.TorusGeometry(radius, tube, 7, 16, Math.PI));
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let v = 0; v < pos.count; v++) {
    const vx = pos.getX(v);
    const vy = pos.getY(v);
    const vz = pos.getZ(v);
    const n = 0.96 + hash2D(vx * 0.45, vy * 0.45 + vz * 0.7) * 0.28;
    pos.setXYZ(v, vx * n, vy * (0.94 + (n - 0.96) * 0.4), vz * n);
  }
  geo.computeVertexNormals();
  return geo;
}

export function pushBoulder(ctx: TrackBuilder, p: THREE.Vector3, radius: number, height: number, seed: number, colorHex: number): void {
  ctx.pushRockInstance(
    Math.floor(hash2D(seed, 3) * 3) % 3,
    new THREE.Vector3(p.x, p.y + height * 0.36 - 0.8, p.z),
    new THREE.Euler((hash2D(seed, 5) - 0.5) * 0.3, hash2D(seed, 7) * Math.PI * 2, (hash2D(seed, 11) - 0.5) * 0.3),
    new THREE.Vector3(
      radius * (1.0 + hash2D(seed, 13) * 0.25),
      height * 0.65,
      radius * (1.0 + hash2D(seed, 17) * 0.25)
    ),
    colorHex,
    (hash2D(seed, 19) - 0.5) * 0.1
  );
}

/**
 * Staggered boulder rows for forced slaloms. Each row is a wall of touching boulders broken by
 * ~15m gates; neighbouring rows put their gates half a period apart (plus jitter and a varying
 * period), so there is no straight line through the field — the pod has to weave.
 */
export function buildSlalomField(
  ctx: TrackBuilder,
  start: number,
  end: number,
  opts: {
    seed: number;
    rowSpacing: number;
    periodMin: number;
    periodMax: number;
    gap: number;
    boulderR: number;
    edgeMargin: number;
    firstRow: number;
    lastRowFromEnd: number;
    accept: (a: number, d: number, len: number) => boolean;
    bigBoulderChance: number;
  }
): void {
  const pal = BIOME_PALETTES[ctx.biome];
  const d0 = ctx.slices[start].distance;
  const len = Math.max(1, ctx.slices[end].distance - d0);
  let k = start;
  let row = 0;
  for (let x = opts.firstRow; x <= len - opts.lastRowFromEnd; x += opts.rowSpacing, row++) {
    k = ctx.sliceIndexAtDistance(d0 + x, k);
    const s = ctx.slices[k];
    const halfW = s.canyonWidth * 0.5 - opts.edgeMargin;
    const a = x - len * 0.5;
    const period = lerp(opts.periodMin, opts.periodMax, hash2D(row, opts.seed));
    const offset = (row % 2) * period * 0.5 + (hash2D(row * 7 + 3, opts.seed) - 0.5) * period * 0.3;
    const jMin = Math.floor((-halfW - offset) / period) - 1;
    const jMax = Math.ceil((halfW - offset) / period) + 1;
    for (let j = jMin; j < jMax; j++) {
      const segA = offset + j * period + opts.gap * 0.5;
      const segB = offset + (j + 1) * period - opts.gap * 0.5;
      const segLen = segB - segA;
      const n = Math.max(1, Math.round(segLen / (opts.boulderR * 2)));
      const spacing = segLen / n;
      const seedBase = row * 131 + j * 17 + opts.seed * 1000;
      const big = hash2D(seedBase, 23) < opts.bigBoulderChance;
      if (big) {
        // One house-sized boulder fills the whole segment
        const d = (segA + segB) * 0.5;
        if (Math.abs(d) > halfW || !opts.accept(a, d, len)) continue;
        const radius = segLen * 0.5 + 0.8;
        const height = 13 + hash2D(seedBase, 29) * 6;
        const pt = ctx.groundPointOnSlice(s, d);
        pushBoulder(ctx, pt, radius * 0.95, height, seedBase, pal.terra);
        ctx.registerObstacle({ x: pt.x, y: pt.y, z: pt.z, radius, height });
        continue;
      }
      for (let m = 0; m < n; m++) {
        const d = segA + spacing * (m + 0.5);
        if (Math.abs(d) > halfW || !opts.accept(a, d, len)) continue;
        // Overlapping collision circles so a pod can never squeeze between two boulders
        const radius = spacing * 0.5 + 0.9;
        const height = 7.5 + hash2D(seedBase + m, 31) * 5;
        const pt = ctx.groundPointOnSlice(s, d);
        pushBoulder(ctx, pt, radius * 0.92, height, seedBase + m * 3, pal.terra);
        ctx.registerObstacle({ x: pt.x, y: pt.y, z: pt.z, radius, height });
      }
    }
  }
}

export function buildWideOpenProps(ctx: TrackBuilder): void {
  const pal = BIOME_PALETTES[ctx.biome];
  let i = 0;
  while (i < ctx.slices.length) {
    const feat = ctx.slices[i].feature;
    if (!isWideOpenFeature(feat)) {
      i++;
      continue;
    }
    const start = i;
    while (i < ctx.slices.length && ctx.slices[i].feature === feat) i++;
    const end = i - 1;
    const d0 = ctx.slices[start].distance;
    const len = Math.max(1, ctx.slices[end].distance - d0);

    if (feat === 'bowl_arena') {
      const { rx, rz } = bowlArenaSemiAxes(len);
      buildSlalomField(ctx, start, end, {
        seed: 7,
        rowSpacing: 34,
        periodMin: 44,
        periodMax: 52,
        gap: 15,
        boulderR: 5.5,
        edgeMargin: 4,
        firstRow: len * 0.5 - rx * 0.86,
        lastRowFromEnd: len * 0.5 - rx * 0.86,
        accept: (a, d) => Math.hypot(a / rx, d / rz) < 0.88,
        bigBoulderChance: 0.14,
      });
    } else if (feat === 'island_split') {
      // Rock skirt along both cliff sides of the mesa (solid to pods in the side lanes,
      // but low enough that pods up on the mesa top pass over it)
      const la = len * 0.4;
      let k = start;
      for (let a = -la; a <= la; a += 4.5) {
        k = ctx.sliceIndexAtDistance(d0 + len * 0.5 + a, k);
        const s = ctx.slices[k];
        const halfW = s.canyonWidth * 0.5;
        const iw = islandHalfWidth(a, len, halfW);
        const top = islandHeightAt(a, 0, len, halfW);
        if (iw < 6 || top < 2.0) continue;
        for (const side of [-1, 1]) {
          const laneP = ctx.groundPointOnSlice(s, side * (iw + 4));
          const d = side * (iw - 1.2);
          const wx = s.center.x + s.right.x * d;
          const wz = s.center.z + s.right.z * d;
          // Tall enough to stop a pod in the lane, low enough that a pod on the mesa top passes over
          const height = top + 0.3;
          const seed = Math.round(a * 3) * 7 + (side > 0 ? 1 : 0);
          pushBoulder(ctx, new THREE.Vector3(wx, laneP.y, wz), 3.6, height, seed, pal.terra);
          ctx.registerObstacle({ x: wx, y: laneP.y, z: wz, radius: 3.0, height });
        }
      }

      // Staggered rock spires on top of the mesa plateau so taking the high route demands crisp slalom dodging
      const topRocks: Array<[number, number, number]> = [
        [-0.22, -0.34, 4.4],
        [0.02, 0.32, 4.6],
        [0.28, -0.28, 4.3],
        [0.54, 0.18, 4.0],
      ];
      for (let idx = 0; idx < topRocks.length; idx++) {
        const [aFrac, dFrac, rad] = topRocks[idx];
        const a = aFrac * la;
        const tk = ctx.sliceIndexAtDistance(d0 + len * 0.5 + a, start);
        const s = ctx.slices[tk];
        const halfW = s.canyonWidth * 0.5;
        const iw = islandHalfWidth(a, len, halfW);
        const topH = islandTopHeight(a, len);
        if (iw < 11 || topH < ISLAND_HEIGHT_M * 0.65) continue;
        const d = THREE.MathUtils.clamp(dFrac * (iw - 4.5), -(iw - 6.0), iw - 6.0);
        const pt = ctx.groundPointOnSlice(s, d);
        const height = 8.5 + hash2D(idx * 17, tk) * 3.5;
        pushBoulder(ctx, pt, rad, height, 401 + idx * 31, pal.terra);
        ctx.registerObstacle({ x: pt.x, y: pt.y, z: pt.z, radius: rad * 0.92, height });
      }
    } else if (feat === 'funnel_narrows') {
      // Stone gate where the funnel closes, plus boulders that punish a late, central approach
      const gateK = ctx.sliceIndexAtDistance(d0 + len * FUNNEL_SQUEEZE_END, start);
      const g = ctx.slices[gateK];
      const gHalf = g.canyonWidth * 0.5;
      const yaw = Math.atan2(-g.tangent.x, -g.tangent.z);
      for (const side of [-1, 1]) {
        const pt = ctx.groundPointOnSlice(g, side * (gHalf + 2.5));
        ctx.pushRockInstance(
          side > 0 ? 1 : 2,
          new THREE.Vector3(pt.x, pt.y + 12, pt.z),
          new THREE.Euler(0, yaw + side * 0.4, 0),
          new THREE.Vector3(5.5, 20, 5.5),
          pal.terra,
          -0.05
        );
        ctx.registerObstacle({ x: pt.x, y: pt.y, z: pt.z, radius: 4.2, height: 32 });
      }
      const lintel = ctx.groundPointOnSlice(g, 0);
      ctx.pushRockInstance(
        0,
        new THREE.Vector3(lintel.x, g.center.y + 28, lintel.z),
        new THREE.Euler(0, yaw + Math.PI * 0.5, 0.06),
        new THREE.Vector3(4.5, 3.2, gHalf + 9),
        pal.terra,
        -0.08
      );
      const blockers: Array<[number, number, number]> = [
        [0.6, 0, 6.5],
        [0.7, -15, 5.5],
        [0.7, 15, 5.5],
      ];
      for (const [fp, dd, r] of blockers) {
        const k = ctx.sliceIndexAtDistance(d0 + len * fp, start);
        const pt = ctx.groundPointOnSlice(ctx.slices[k], dd);
        const height = 11;
        pushBoulder(ctx, pt, r, height, Math.round(fp * 100 + dd), pal.terra);
        ctx.registerObstacle({ x: pt.x, y: pt.y, z: pt.z, radius: r, height });
      }
    }
  }
}

/**
 * Barrier Hurdle: extended multi-archetype gauntlet pairing jumpable fortified walls (with
 * terrain-formed launch ramps) and tight skill bypass slits across 5 distinct patterns:
 * left bypass, twin-wing center slit, right bypass, tall center-island wall (dual outer slits),
 * and staggered chicane-guarded bypass.
 */
export function buildBarrierHurdles(ctx: TrackBuilder): void {
  const pal = BIOME_PALETTES[ctx.biome];
  const wallBodyMatrices: THREE.Matrix4[] = [];
  const wallSteelMatrices: THREE.Matrix4[] = [];
  const wallCapMatrices: THREE.Matrix4[] = [];

  const placeWallSegment = (
    hSlice: SampledSlice,
    dStart: number,
    dEnd: number,
    wallH: number,
    pilasterSides: Array<'start' | 'end'>
  ): void => {
    const barrierLen = dEnd - dStart;
    if (barrierLen < 3.0) return;
    const barrierMid = (dStart + dEnd) * 0.5;
    const yaw = Math.atan2(-hSlice.tangent.x, -hSlice.tangent.z);

    const blockCount = Math.max(2, Math.round(barrierLen / 6.0));
    const blockW = barrierLen / blockCount;
    for (let b = 0; b < blockCount; b++) {
      const bd = dStart + (b + 0.5) * blockW;
      const bPt = ctx.groundPointOnSlice(hSlice, bd);
      ctx.dummyObj.position.set(bPt.x, bPt.y + wallH * 0.44, bPt.z);
      ctx.dummyObj.rotation.order = 'YXZ';
      ctx.dummyObj.rotation.set(0, yaw, 0);
      ctx.dummyObj.scale.set(blockW - 0.14, wallH * 0.88, 2.95);
      ctx.dummyObj.updateMatrix();
      wallBodyMatrices.push(ctx.dummyObj.matrix.clone());
    }

    const midPt = ctx.groundPointOnSlice(hSlice, barrierMid);
    ctx.dummyObj.position.set(midPt.x, midPt.y + wallH - 0.42, midPt.z);
    ctx.dummyObj.rotation.order = 'YXZ';
    ctx.dummyObj.rotation.set(0, yaw, 0);
    ctx.dummyObj.scale.set(barrierLen + 0.35, 0.5, 3.25);
    ctx.dummyObj.updateMatrix();
    wallSteelMatrices.push(ctx.dummyObj.matrix.clone());

    for (const pSide of pilasterSides) {
      const openEndD = pSide === 'start' ? dStart : dEnd;
      const pilPt = ctx.groundPointOnSlice(hSlice, openEndD);
      ctx.dummyObj.position.set(pilPt.x, pilPt.y + wallH * 0.52, pilPt.z);
      ctx.dummyObj.rotation.set(0, yaw, 0);
      ctx.dummyObj.scale.set(1.15, wallH * 1.04, 3.55);
      ctx.dummyObj.updateMatrix();
      wallSteelMatrices.push(ctx.dummyObj.matrix.clone());
    }

    ctx.dummyObj.position.set(midPt.x, midPt.y + wallH - 0.14, midPt.z);
    ctx.dummyObj.rotation.set(0, yaw, 0);
    ctx.dummyObj.scale.set(barrierLen - 0.4, 0.24, 3.36);
    ctx.dummyObj.updateMatrix();
    wallCapMatrices.push(ctx.dummyObj.matrix.clone());

    const step = 2.8;
    const count = Math.max(2, Math.ceil(barrierLen / step));
    for (let m = 0; m < count; m++) {
      const dd = dStart + ((m + 0.5) / count) * barrierLen;
      const pt = ctx.groundPointOnSlice(hSlice, dd);
      ctx.registerObstacle({
        x: pt.x,
        y: pt.y,
        z: pt.z,
        radius: 2.0,
        height: wallH,
      });
    }
  };

  let i = 0;
  while (i < ctx.slices.length) {
    if (ctx.slices[i].feature !== 'barrier_hurdle') {
      i++;
      continue;
    }
    const start = i;
    while (i < ctx.slices.length && ctx.slices[i].feature === 'barrier_hurdle') i++;
    const end = i - 1;
    const d0 = ctx.slices[start].distance;
    const len = ctx.slices[end].distance - d0;
    if (len < 110) continue;

    const hurdleOffsets: number[] = [];
    if (len < 220) {
      hurdleOffsets.push(len * 0.62);
    } else {
      for (let x = 95; x <= len - 55; x += 138) {
        hurdleOffsets.push(x);
      }
    }

    for (let hIdx = 0; hIdx < hurdleOffsets.length; hIdx++) {
      const hd = d0 + hurdleOffsets[hIdx];
      const hSliceIdx = ctx.sliceIndexAtDistance(hd, start);
      const hSlice = ctx.slices[hSliceIdx];
      const halfW = hSlice.canyonWidth * 0.5;
      const rampSliceIdx = ctx.sliceIndexAtDistance(Math.max(d0 + 20, hd - 32), start);
      const rampSlice = ctx.slices[rampSliceIdx];
      const archetype = hIdx % 5;

      if (archetype === 0 || archetype === 2) {
        // Single-bypass hurdle (alternating left/right tight slit + wide terrain jump ramp)
        const bypassSide = archetype === 0 ? -1 : 1;
        const bypassWidth = Math.min(9.5, Math.max(8.0, hSlice.canyonWidth * 0.26));
        const dStart = bypassSide < 0 ? -halfW + bypassWidth : -halfW;
        const dEnd = bypassSide < 0 ? halfW : halfW - bypassWidth;
        placeWallSegment(hSlice, dStart, dEnd, BARRIER_HURDLE_HEIGHT_M, [bypassSide < 0 ? 'start' : 'end']);
        const barrierMid = (dStart + dEnd) * 0.5;
        const rampW = Math.min(14, (dEnd - dStart) * 0.58);
        addLaunchRamp(ctx, rampSlice, barrierMid, rampW, 24, 3.6);
      } else if (archetype === 1) {
        // Twin-wing barrier with a tight 8.2m center needle-slit and dual outer launch ramps
        const slitHalf = 4.1;
        placeWallSegment(hSlice, -halfW, -slitHalf, BARRIER_HURDLE_HEIGHT_M, ['end']);
        placeWallSegment(hSlice, slitHalf, halfW, BARRIER_HURDLE_HEIGHT_M, ['start']);
        const leftMid = (-halfW - slitHalf) * 0.5;
        const rightMid = (slitHalf + halfW) * 0.5;
        const wingRampW = Math.min(9.5, (halfW - slitHalf) * 0.65);
        addLaunchRamp(ctx, rampSlice, leftMid, wingRampW, 24, 3.6);
        addLaunchRamp(ctx, rampSlice, rightMid, wingRampW, 24, 3.6);
      } else if (archetype === 3) {
        // Tall central island barrier (5.6m) with high center ramp flanked by two narrow outer wall bypasses
        const outerGap = Math.min(8.6, Math.max(7.6, hSlice.canyonWidth * 0.23));
        const dStart = -halfW + outerGap;
        const dEnd = halfW - outerGap;
        placeWallSegment(hSlice, dStart, dEnd, BARRIER_HURDLE_HEIGHT_M + 1.0, ['start', 'end']);
        const rampW = Math.min(13, (dEnd - dStart) * 0.62);
        addLaunchRamp(ctx, rampSlice, 0, rampW, 26, 4.3);
      } else {
        // Staggered chicane hurdle: wide barrier + jump ramp, while the low bypass is guarded by a
        // staggered rock outcrop 24m behind it forcing a quick weave if you skip the jump
        const bypassSide = hIdx % 2 === 0 ? 1 : -1;
        const bypassWidth = Math.min(9.8, Math.max(8.4, hSlice.canyonWidth * 0.27));
        const dStart = bypassSide < 0 ? -halfW + bypassWidth : -halfW;
        const dEnd = bypassSide < 0 ? halfW : halfW - bypassWidth;
        placeWallSegment(hSlice, dStart, dEnd, BARRIER_HURDLE_HEIGHT_M + 0.4, [bypassSide < 0 ? 'start' : 'end']);
        const barrierMid = (dStart + dEnd) * 0.5;
        addLaunchRamp(ctx, rampSlice, barrierMid, Math.min(13.5, (dEnd - dStart) * 0.58), 24, 3.8);

        const guardIdx = ctx.sliceIndexAtDistance(Math.min(d0 + len - 18, hd + 24), hSliceIdx);
        const guardSlice = ctx.slices[guardIdx];
        const guardD = bypassSide * (halfW - bypassWidth * 0.42);
        const guardPt = ctx.groundPointOnSlice(guardSlice, guardD);
        pushBoulder(ctx, guardPt, 3.2, 8.5, 913 + hIdx * 19, pal.terra);
        ctx.registerObstacle({ x: guardPt.x, y: guardPt.y, z: guardPt.z, radius: 2.9, height: 8.5 });
      }
    }
  }

  if (wallBodyMatrices.length > 0) {
    const bStone = getBlenderWorldProp('hurdle_stone');
    const bSteel = getBlenderWorldProp('hurdle_steel');
    const bCap = getBlenderWorldProp('hurdle_cap');
    const fallbackBox = bStone && bSteel && bCap ? null : ctx.trackGeo(new THREE.BoxGeometry(1, 1, 1));
    const stoneGeo = bStone ?? fallbackBox!;
    const steelGeo = bSteel ?? fallbackBox!;
    const capGeo = bCap ?? fallbackBox!;

    const stoneTex = getStoneGateTextures();
    const bodyColor = new THREE.Color(pal.sandstone).lerp(new THREE.Color(pal.terra), 0.45);
    const bodyMat = ctx.trackMat(
      new THREE.MeshStandardMaterial({
        color: bodyColor,
        vertexColors: Boolean(stoneGeo.getAttribute('color')),
        map: stoneTex.map,
        roughnessMap: stoneTex.roughnessMap,
        normalMap: stoneTex.normalMap,
        normalScale: new THREE.Vector2(0.95, 0.95),
        roughness: 0.9,
        metalness: 0.08,
      })
    );
    ctx.createInstancedMesh(stoneGeo, bodyMat, wallBodyMatrices, undefined, true, true);

    const steelMat = ctx.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        vertexColors: Boolean(steelGeo.getAttribute('color')),
        roughness: 0.44,
        metalness: 0.65,
      })
    );
    ctx.createInstancedMesh(steelGeo, steelMat, wallSteelMatrices, undefined, true, true);

    const capMat = ctx.trackMat(
      new THREE.MeshStandardMaterial({
        color: TRACK_FEATURE_COLORS.cliffRim,
        emissive: TRACK_FEATURE_COLORS.cliffRim,
        emissiveIntensity: 1.35,
        roughness: 0.25,
      })
    );
    ctx.createInstancedMesh(capGeo, capMat, wallCapMatrices);
  }
}

export function buildDebrisFields(ctx: TrackBuilder): void {
  const pal = BIOME_PALETTES[ctx.biome];
  const wreckMatrices: THREE.Matrix4[] = [];
  const emberMatrices: THREE.Matrix4[] = [];

  // Version 1: original scattered wreckage & boulders (`debris_field`)
  for (let i = 6; i < ctx.slices.length - 6; i += 7) {
    const s = ctx.slices[i];
    if (s.feature !== 'debris_field') continue;
    const halfUsable = s.canyonWidth * 0.42;

    for (let k = 0; k < 2; k++) {
      const slot = ((i / 7 + k) % 3) - 1;
      const jitter = (hash2D(i * 3 + k, 19) - 0.5) * 5.0;
      const d = THREE.MathUtils.clamp(slot * halfUsable * 0.72 + jitter, -halfUsable, halfUsable);
      const wx = s.center.x + s.right.x * d;
      const wz = s.center.z + s.right.z * d;
      const wy = ctx.sampleGround(wx, s.center.y + 3, wz).groundY;
      const radius = 2.0 + hash2D(i, k * 7 + 3) * 0.9;
      const height = 2.6 + hash2D(i * 2, k * 11 + 5) * 1.6;

      const isWreck = (i + k) % 2 === 0;
      if (isWreck) {
        ctx.dummyObj.position.set(wx, wy + height * 0.35, wz);
        ctx.dummyObj.rotation.set(0.45, hash2D(i, k) * Math.PI * 2, 1.15);
        ctx.dummyObj.scale.set(radius * 0.65, height * 1.4, radius * 0.65);
        ctx.dummyObj.updateMatrix();
        wreckMatrices.push(ctx.dummyObj.matrix.clone());
      } else {
        ctx.pushRockInstance(
          (i + k) % 3,
          new THREE.Vector3(wx, wy + height * 0.35 - 0.4, wz),
          new THREE.Euler(0, hash2D(i, k * 5) * Math.PI * 2, 0),
          new THREE.Vector3(radius, height * 0.65, radius),
          pal.terra,
          (hash2D(i, k) - 0.5) * 0.08
        );
      }

      ctx.registerObstacle({ x: wx, y: wy, z: wz, radius: radius * 0.85, height });
    }
  }

  // Version 2: dense wreckage slalom (`debris_field_slalom`) with 6 staggered wreckage barriers
  // forcing 5 mandatory lateral path changes across the canyon (no straight-line bypass).
  const slalomLaneFracs = [-0.62, 0.58, -0.15, 0.62, -0.58, 0.22];
  for (const [start, end] of collectFeatureSpans(ctx, (s) => s.feature === 'debris_field_slalom')) {
    const d0 = ctx.slices[start].distance;
    const len = Math.max(1, ctx.slices[end].distance - d0);
    if (len < 120) continue;

    const gateCount = Math.max(6, Math.round(len / 76));
    const margin = Math.min(48, len * 0.1);
    const usableLen = Math.max(1, len - margin * 2);

    for (let g = 0; g < gateCount; g++) {
      const gd = d0 + margin + (gateCount > 1 ? (g / (gateCount - 1)) * usableLen : usableLen * 0.5);
      const sIdx = ctx.sliceIndexAtDistance(gd, start);
      const s = ctx.slices[sIdx];
      const halfW = s.canyonWidth * 0.5;
      const laneHalfW = Math.min(5.5, Math.max(4.6, s.canyonWidth * 0.155)); // ~10.5m clean passage
      const laneFrac = slalomLaneFracs[g % slalomLaneFracs.length];
      const maxCenter = Math.max(0, halfW - laneHalfW - 1.2);
      const laneCenter = THREE.MathUtils.clamp(laneFrac * maxCenter, -maxCenter, maxCenter);
      const openLeft = laneCenter - laneHalfW;
      const openRight = laneCenter + laneHalfW;

      const blockedIntervals: Array<[number, number]> = [];
      if (openLeft > -halfW + 1.8) blockedIntervals.push([-halfW + 0.8, openLeft]);
      if (openRight < halfW - 1.8) blockedIntervals.push([openRight, halfW - 0.8]);

      for (const [segA, segB] of blockedIntervals) {
        const segW = segB - segA;
        const count = Math.max(1, Math.ceil(segW / 3.8));
        const spacing = segW / count;
        for (let m = 0; m < count; m++) {
          const jitterAlong = (hash2D(g * 19 + m, 23) - 0.5) * 4.5;
          const dd = segA + spacing * (m + 0.5);
          const wx = s.center.x + s.right.x * dd + s.tangent.x * jitterAlong;
          const wz = s.center.z + s.right.z * dd + s.tangent.z * jitterAlong;
          const wy = ctx.sampleGround(wx, s.center.y + 4, wz).groundY;
          const radius = Math.max(2.2, spacing * 0.54 + 0.45);
          const height = 3.8 + hash2D(g * 7 + m, 41) * 3.2;
          const isWreck = (g + m) % 2 === 0;

          if (isWreck) {
            ctx.dummyObj.position.set(wx, wy + height * 0.38, wz);
            ctx.dummyObj.rotation.set(
              0.35 + hash2D(g, m) * 0.4,
              hash2D(g * 3, m * 5) * Math.PI * 2,
              0.95 + hash2D(m, g) * 0.4
            );
            ctx.dummyObj.scale.set(radius * 0.82, height * 1.35, radius * 0.82);
            ctx.dummyObj.updateMatrix();
            wreckMatrices.push(ctx.dummyObj.matrix.clone());

            // Glowing scorched turbine core ember on wreckage framing the open weave edge
            if (m === 0 || m === count - 1) {
              ctx.dummyObj.position.set(wx, wy + height * 0.52, wz);
              ctx.dummyObj.rotation.set(0, hash2D(g, m * 7) * Math.PI, 0);
              ctx.dummyObj.scale.set(0.85, 0.85, 0.85);
              ctx.dummyObj.updateMatrix();
              emberMatrices.push(ctx.dummyObj.matrix.clone());
            }
          } else {
            ctx.pushRockInstance(
              (g + m) % 3,
              new THREE.Vector3(wx, wy + height * 0.38 - 0.4, wz),
              new THREE.Euler(0.1, hash2D(g * 5, m * 11) * Math.PI * 2, 0.1),
              new THREE.Vector3(radius * 1.05, height * 0.72, radius * 1.05),
              pal.terra,
              (hash2D(g, m) - 0.5) * 0.1
            );
          }

          ctx.registerObstacle({ x: wx, y: wy, z: wz, radius: radius * 0.92, height });
        }
      }
    }
  }

  if (wreckMatrices.length > 0) {
    const wreckGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.85, 1.05, 1, 7));
    const wreckMat = ctx.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        metalness: 0.65,
        roughness: 0.5,
        flatShading: true,
      })
    );
    ctx.createInstancedMesh(wreckGeo, wreckMat, wreckMatrices, undefined, true, true);
  }

  if (emberMatrices.length > 0) {
    const emberGeo = ctx.trackGeo(new THREE.OctahedronGeometry(0.9, 0));
    const emberMat = ctx.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xff5a1f,
        emissiveIntensity: 2.0,
        roughness: 0.3,
      })
    );
    ctx.createInstancedMesh(emberGeo, emberMat, emberMatrices);
  }

  // Flush all collected rocks from PillarSlalom + HalfRockBarriers + DebrisFields in 3 InstancedMeshes
  ctx.flushRockCollector();
}

export function buildHalfRockBarriers(ctx: TrackBuilder): void {
  const pal = BIOME_PALETTES[ctx.biome];

  let i = 0;
  while (i < ctx.slices.length) {
    const feat = ctx.slices[i].feature;
    if (feat === 'half_rock_left' || feat === 'half_rock_right') {
      const start = i;
      while (i < ctx.slices.length && ctx.slices[i].feature === feat) i++;
      const end = i - 1;
      const mid = Math.floor((start + end) * 0.5);
      const s = ctx.slices[mid];
      const side = feat === 'half_rock_left' ? -1 : 1;
      const halfW = s.canyonWidth * 0.5;
      const radius = halfW * 0.34;
      const height = 18;

      for (const frac of [0.32, 0.72]) {
        const d = side * halfW * frac;
        const wx = s.center.x + s.right.x * d;
        const wz = s.center.z + s.right.z * d;
        const wy = ctx.sampleGround(wx, s.center.y, wz).groundY;

        ctx.pushRockInstance(
          (mid + (frac > 0.5 ? 1 : 0)) % 3,
          new THREE.Vector3(wx, wy + height * 0.36 - 0.6, wz),
          new THREE.Euler(0.08, hash2D(mid, frac * 10) * Math.PI * 2, -0.08 * side),
          new THREE.Vector3(radius * 1.05, height * 0.65, radius * 1.05),
          pal.terra,
          (hash2D(mid, frac * 3) - 0.5) * 0.06
        );

        ctx.registerObstacle({ x: wx, y: wy, z: wz, radius, height });
      }
    } else {
      i++;
    }
  }
}

export function buildPillarSlalomProps(ctx: TrackBuilder): void {
  const pal = BIOME_PALETTES[ctx.biome];

  let i = 0;
  while (i < ctx.slices.length) {
    if (ctx.slices[i].feature === 'pillar_slalom' && ctx.slices[i].canyonWidth >= 120) {
      const start = i;
      while (
        i < ctx.slices.length &&
        ctx.slices[i].feature === 'pillar_slalom' &&
        ctx.slices[i].canyonWidth >= 120
      ) {
        i++;
      }
      const end = i - 1;
      const span = end - start;
      if (span < 12) continue;

      const rampSpecs = [
        { idx: start + Math.floor(span * 0.22), latOffset: -24 },
        { idx: start + Math.floor(span * 0.58), latOffset: 26 },
      ];
      for (const spec of rampSpecs) {
        addLaunchRamp(ctx, ctx.slices[spec.idx], spec.latOffset, 22, 46, 18.0);
      }

      for (let r = start + 3; r <= end - 3; r += 8) {
        const s = ctx.slices[r];
        const halfUsable = Math.min(82, s.canyonWidth * 0.5 - 12);
        const cols = 4;
        for (let c = 0; c < cols; c++) {
          const baseFrac = (c / (cols - 1)) * 2 - 1;
          const jitter = (hash2D(r * 7 + c, 13) - 0.5) * 28;
          const d = THREE.MathUtils.clamp(baseFrac * halfUsable + jitter, -halfUsable, halfUsable);

          const nearRamp = rampSpecs.some(
            (rs) => Math.abs(d - rs.latOffset) < 17 && r >= rs.idx - 8 && r <= rs.idx + 16
          );
          if (nearRamp) continue;

          const radius = 4.2 + hash2D(r, c * 11) * 3.0;
          const height = 9.0 + hash2D(r * 3, c * 17) * 7.0;
          const wx = s.center.x + s.right.x * d;
          const wz = s.center.z + s.right.z * d;
          const wy = ctx.sampleGround(wx, s.center.y, wz).groundY;

          ctx.pushRockInstance(
            (r + c) % 3,
            new THREE.Vector3(wx, wy + height * 0.38 - 0.6, wz),
            new THREE.Euler(
              (hash2D(r, c * 5) - 0.5) * 0.25,
              hash2D(r, c * 23) * Math.PI * 2,
              (hash2D(c, r * 7) - 0.5) * 0.25
            ),
            new THREE.Vector3(
              radius * (0.9 + hash2D(r, c + 1) * 0.3),
              height * 0.65,
              radius * (0.9 + hash2D(c, r + 2) * 0.3)
            ),
            pal.terra,
            (hash2D(r, c) - 0.5) * 0.08
          );

          ctx.registerObstacle({ x: wx, y: wy, z: wz, radius, height });
        }
      }
    } else {
      i++;
    }
  }
}

/**
 * Sculpted biome-native terrain launch ramp formed organically from the surrounding ground:
 * smooth drivable incline matched to biome ground textures & palette, flanked by stratified
 * natural rock/earth embankments and a rugged back escarpment embedded into the floor.
 */
export function addLaunchRamp(
  ctx: TrackBuilder,
  s: SampledSlice,
  lateralOffset: number,
  width: number,
  length: number,
  height: number
): void {
  const pal = BIOME_PALETTES[ctx.biome];
  const cx = s.center.x + s.right.x * lateralOffset;
  const cz = s.center.z + s.right.z * lateralOffset;

  const hw = width * 0.5;
  const hl = length * 0.5;
  const fwd = new THREE.Vector3(s.tangent.x, 0, s.tangent.z).normalize();
  const rgt = s.right;

  const maxSideFlare = Math.min(6.5, height * 0.42 + 2.2);
  const backDropRun = Math.min(5.2, height * 0.34 + 1.8);

  const lenSteps = 10;
  const backSteps = 3;
  const totalRows = lenSteps + backSteps + 1; // 0..lenSteps = ramp incline, lenSteps+1.. = back cliff drop
  const skirtCols = 3;
  const deckCols = 6;
  const totalCols = skirtCols * 2 + deckCols + 1;

  const positions = new Float32Array(totalRows * totalCols * 3);
  const colors = new Float32Array(totalRows * totalCols * 3);
  const uvs = new Float32Array(totalRows * totalCols * 2);

  const colGroove = new THREE.Color(pal.groove);
  const colDirtEdge = new THREE.Color(pal.dirtEdge);
  const colSandstone = new THREE.Color(pal.sandstone);
  const colTerra = new THREE.Color(pal.terra);
  const colWallStrata = new THREE.Color(pal.wallStrataTint);
  const colRim = new THREE.Color(pal.rim);
  const tmpCol = new THREE.Color();

  for (let r = 0; r < totalRows; r++) {
    const isBack = r > lenSteps;
    const v = isBack ? 1.0 : r / lenSteps;
    const backT = isBack ? (r - lenSteps) / backSteps : 0;
    const along = isBack ? hl + backT * backDropRun : -hl + v * length;
    const sideFlare = maxSideFlare * (0.3 + 0.7 * v);

    // Vertical profile: linear incline up to launch lip, then steep stratified escarpment down into ground
    const deckH = isBack ? lerp(height, -0.75, Math.pow(backT, 0.72)) : v * height;

    for (let c = 0; c < totalCols; c++) {
      let lat: number;
      let skirtT = 0; // 0 on drivable deck, 0..1 on side embankment
      if (c < skirtCols) {
        skirtT = 1 - c / skirtCols;
        lat = -hw - skirtT * sideFlare;
      } else if (c > skirtCols + deckCols) {
        skirtT = (c - (skirtCols + deckCols)) / skirtCols;
        lat = hw + skirtT * sideFlare;
      } else {
        const deckU = (c - skirtCols) / deckCols; // 0..1 across drivable width
        lat = -hw + deckU * width;
        skirtT = 0;
      }

      const wx = cx + rgt.x * lat + fwd.x * along;
      const wz = cz + rgt.z * lat + fwd.z * along;
      const localGroundY = ctx.sampleGround(wx, s.center.y, wz).groundY;
      const noise = (hash2D(wx * 0.09, wz * 0.09) - 0.5) * 2;
      const macroFbm = fbm2D(wx * 0.028, wz * 0.028);

      let hOff: number;
      if (skirtT > 0) {
        const skirtCurve = smooth01(skirtT);
        const sculpt =
          (macroFbm * 0.65 + noise * 0.35) *
          Math.sin(Math.PI * skirtT) *
          Math.min(1.5, Math.max(0.25, deckH * 0.22));
        hOff = lerp(deckH, -0.55, skirtCurve) + sculpt;
      } else if (isBack) {
        const backSculpt =
          (macroFbm * 0.7 + noise * 0.35) *
          Math.sin(Math.PI * backT) *
          Math.min(1.4, height * 0.2);
        hOff = deckH + backSculpt;
      } else {
        // Clean smooth drivable incline, welded cleanly at the front base (r === 0)
        hOff = r === 0 ? -0.12 : deckH;
      }

      const wy = localGroundY + hOff;
      const idx = (r * totalCols + c) * 3;
      positions[idx] = wx;
      positions[idx + 1] = wy;
      positions[idx + 2] = wz;

      const uvIdx = (r * totalCols + c) * 2;
      uvs[uvIdx] = (lateralOffset + lat) / 16;
      uvs[uvIdx + 1] = (s.distance + along) / 16;

      // Biome-matched vertex coloring with geological strata on embankments & back face
      const band = 0.5 + 0.5 * Math.sin(wy * 0.42 + macroFbm * 2.6);
      let ao = 1.0;
      if (isBack && backT > 0.05) {
        tmpCol
          .copy(colTerra)
          .lerp(colWallStrata, band * 0.55)
          .lerp(colSandstone, (1 - backT) * 0.35)
          .lerp(colDirtEdge, Math.pow(backT, 1.5) * 0.5);
        ao = lerp(0.95, 0.78, backT);
      } else if (skirtT > 0) {
        tmpCol
          .copy(colTerra)
          .lerp(colWallStrata, band * 0.52)
          .lerp(colSandstone, (1 - skirtT) * 0.45)
          .lerp(colDirtEdge, Math.pow(skirtT, 1.2) * 0.68);
        ao = lerp(0.96, 0.82, skirtT);
      } else {
        const edgeU = Math.min(1, Math.abs(lat) / Math.max(1, hw));
        tmpCol
          .copy(colGroove)
          .lerp(colSandstone, 0.22 + v * 0.62)
          .lerp(colDirtEdge, edgeU * edgeU * 0.36);
        if (v > 0.78) {
          tmpCol.lerp(colRim, smooth01((v - 0.78) / 0.22) * 0.32);
        }
      }

      const colJitter = (hash2D(wx * 0.23, wz * 0.23) - 0.5) * 0.06;
      tmpCol.offsetHSL(0, 0, colJitter);
      tmpCol.multiplyScalar(ao);

      colors[idx] = tmpCol.r;
      colors[idx + 1] = tmpCol.g;
      colors[idx + 2] = tmpCol.b;
    }
  }

  const indices: number[] = [];
  for (let r = 0; r < totalRows - 1; r++) {
    for (let c = 0; c < totalCols - 1; c++) {
      const a = r * totalCols + c;
      const b = a + 1;
      const d = (r + 1) * totalCols + c;
      const e = d + 1;
      indices.push(a, b, d, b, e, d);

      // Insert drivable deck & side embankment triangles into rampGrid (exclude sheer back cliff face)
      if (r < lenSteps) {
        ctx.insertTriIntoGrid(ctx.rampGrid, positions, a, b, d);
        ctx.insertTriIntoGrid(ctx.rampGrid, positions, b, e, d);
      }
    }
  }

  const geo = ctx.trackGeo(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const groundTex = getBiomeGroundTextures(ctx.biome);
  const rampMat = ctx.trackMat(
    enhanceTerrainMaterial(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: groundTex.map,
        roughnessMap: groundTex.roughnessMap,
        normalMap: groundTex.normalMap,
        normalScale: new THREE.Vector2(pal.normalScale, pal.normalScale),
        flatShading: false,
        roughness: pal.roughness,
        metalness: pal.metalness,
      }),
      ctx.biome
    )
  );
  const rampMesh = new THREE.Mesh(geo, rampMat);
  rampMesh.receiveShadow = true;
  rampMesh.castShadow = true;
  rampMesh.matrixAutoUpdate = false;
  ctx.group.add(rampMesh);
}

/** Horizontal run of the canyon wall from its foot to the rim edge (see terrainMesh.ts). */
const RIM_EDGE_M = 24;
/** Horizontal run from the foot of the wall to the outer edge of the terrain (see terrainMesh.ts). */
const RIM_OUTER_M = 68;
/** Widest landmark foot that still fits on the rim plateau. */
const MAX_LANDMARK_FOOT_M = 20;
/** How far a landmark reaches below its origin. The rock is thin near the outer edge of the rim. */
const LANDMARK_ROOT_M = 5;

/** Copy of a landmark mesh with its base cut off at LANDMARK_ROOT_M, so it can't show behind the canyon. */
function withShortRoot(ctx: TrackBuilder, geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const out = ctx.trackGeo(geo.clone());
  const pos = out.getAttribute('position');
  for (let v = 0; v < pos.count; v++) pos.setY(v, Math.max(pos.getY(v), -LANDMARK_ROOT_M));
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}

/** Widest horizontal reach of a landmark from its own axis. */
function footRadius(geo: THREE.BufferGeometry): number {
  const pos = geo.getAttribute('position');
  let r = 1;
  for (let v = 0; v < pos.count; v++) r = Math.max(r, Math.hypot(pos.getX(v), pos.getZ(v)));
  return r;
}

export function buildDecorativeProps(ctx: TrackBuilder): void {
  const pal = BIOME_PALETTES[ctx.biome];
  const primaryMatrices: THREE.Matrix4[] = [];
  const primaryColors: THREE.Color[] = [];
  const secondaryMatrices: THREE.Matrix4[] = [];
  const secondaryColors: THREE.Color[] = [];
  const accentMatrices: THREE.Matrix4[] = [];
  const rimCragMatrices: THREE.Matrix4[] = [];
  const rimCragColors: THREE.Color[] = [];
  // Average tone of the rim terrain these props stand on
  const rimRock = new THREE.Color(pal.sandstone)
    .lerp(new THREE.Color(pal.wallStrataTint), 0.12)
    .lerp(new THREE.Color(pal.rim), 0.22);
  const landmarks = createBiomeLandmarkGeometries(ctx);
  const { accentGeo, primaryRough, primaryMetal, flatShaded } = landmarks;
  const primaryGeo = withShortRoot(ctx, landmarks.primaryGeo);
  const secondaryGeo = withShortRoot(ctx, landmarks.secondaryGeo);
  const primaryFootR = footRadius(primaryGeo);
  const secondaryFootR = footRadius(secondaryGeo);

  for (let i = 10; i < ctx.slices.length - 8; i += 12) {
    const s = ctx.slices[i];
    if (s.feature === 'cave' || s.feature === 'stalactite_corridor' || s.feature === 'cave_mouth_jump') continue;
    if (s.feature === 'bridge_deck' || isHelixDeck(s.feature) || s.feature === 'crumbling_bridge') continue;

    const side = Math.floor(i / 12) % 2 === 0 ? 1 : -1;
    if (oneSideOpenSign(s) !== 0 && side === oneSideOpenSign(s)) continue;
    const isPrimary = hash2D(i, 29) > 0.42;
    const footR = isPrimary ? primaryFootR : secondaryFootR;
    const scaleXZ = Math.min(0.95 + hash2D(i, 7) * 0.85, MAX_LANDMARK_FOOT_M / footR);
    const reach = footR * scaleXZ;
    const scaleY = 0.95 + hash2D(i, 11) * 0.9;
    // The whole foot stands between the rim edge and the outer edge, so no landmark hangs over the
    // canyon wall or sticks out behind it
    const offset =
      s.canyonWidth * 0.5 +
      Math.max(
        Math.min(24 + hash2D(i, 3) * 26, RIM_OUTER_M - 7 - reach),
        RIM_EDGE_M - 1 + reach * 0.9
      );
    // Split-route fork: keep landmarks off the island unless it is wide enough
    if (s.forkInnerSign === side && (s.forkGap ?? 0) < (offset - s.canyonWidth * 0.5) * 2 + 32) {
      continue;
    }
    const px = s.center.x + s.right.x * side * offset;
    const pz = s.center.z + s.right.z * side * offset;
    if (isPointInsidePartnerFloor(ctx, px, s.center.y, pz, 24)) continue;
    const gLand = ctx.sampleGround(px, s.center.y + 120, pz);
    if (!gLand.found || gLand.groundY < s.center.y + s.wallHeight * 0.45) continue;
    // Sink the foot to the lowest ground under it
    let lowest = gLand.groundY;
    let overEdge = false;
    for (let k = 0; k < 4; k++) {
      const ox = (k === 0 ? 1 : k === 1 ? -1 : 0) * reach * 0.75;
      const oz = (k === 2 ? 1 : k === 3 ? -1 : 0) * reach * 0.75;
      const g = ctx.sampleGround(px + ox, s.center.y + 120, pz + oz);
      if (g.found) lowest = Math.min(lowest, g.groundY);
      else overEdge = true;
    }
    // No landmark on the brink of a gap or a drop, where part of it would hang in the air
    if (overEdge || lowest < gLand.groundY - 14) continue;
    const py = Math.max(
      gLand.groundY - 12,
      Math.min(gLand.groundY - 2.4, lowest + LANDMARK_ROOT_M * scaleY - 0.6)
    );
    const yaw = hash2D(i, 19) * Math.PI * 2;

    ctx.dummyObj.position.set(px, py, pz);
    ctx.dummyObj.rotation.set(
      (hash2D(i, 31) - 0.5) * 0.06,
      yaw,
      (hash2D(i, 37) - 0.5) * 0.06
    );
    ctx.dummyObj.scale.set(scaleXZ, scaleY, scaleXZ);
    ctx.dummyObj.updateMatrix();

    ctx.tmpCol.setHex(isPrimary ? pal.propColor : pal.sandstone).lerp(rimRock, 0.5);
    ctx.tmpCol.offsetHSL(0, 0, (hash2D(i, 43) - 0.5) * 0.06);

    if (isPrimary) {
      primaryMatrices.push(ctx.dummyObj.matrix.clone());
      primaryColors.push(ctx.tmpCol.clone());
    } else {
      secondaryMatrices.push(ctx.dummyObj.matrix.clone());
      secondaryColors.push(ctx.tmpCol.clone());
    }

    // Glowing beacon / geode crystal / fumarole vent / glacial ice prism on selected primary landmarks
    if (
      isPrimary &&
      (ctx.biome === 'desert_geode' ||
        ctx.biome === 'skyway' ||
        ctx.biome === 'starlight' ||
        ctx.biome === 'badlands' ||
        ctx.biome === 'volcanic' ||
        ctx.biome === 'glacier') &&
      hash2D(i, 53) > 0.42
    ) {
      ctx.dummyObj.position.set(px, py, pz);
      ctx.dummyObj.rotation.set(0, yaw, 0);
      ctx.dummyObj.scale.set(scaleXZ, scaleY, scaleXZ);
      ctx.dummyObj.updateMatrix();
      accentMatrices.push(ctx.dummyObj.matrix.clone());
    }

    // Sculpted rim-edge rock outcrops seated firmly on sampled rim terrain (never floating!)
    const cragSide = -side;
    if (
      (oneSideOpenSign(s) === 0 || cragSide !== oneSideOpenSign(s)) &&
      !(s.forkInnerSign === cragSide && (s.forkGap ?? 0) < 54)
    ) {
      const sx = 4.4 + hash2D(i, 67) * 5.0;
      const sy = 3.2 + hash2D(i, 71) * 4.8;
      const sz = 4.2 + hash2D(i, 73) * 4.8;
      const cragOff =
        s.canyonWidth * 0.5 + Math.max(22 + hash2D(i, 61) * 16, RIM_EDGE_M - 2 + Math.max(sx, sz) * 0.9);
      const cx = s.center.x + s.right.x * cragSide * cragOff;
      const cz = s.center.z + s.right.z * cragSide * cragOff;
      if (!isPointInsidePartnerFloor(ctx, cx, s.center.y, cz, 18)) {
        const gCrag = ctx.sampleGround(cx, s.center.y + 120, cz);
        if (gCrag.found && gCrag.groundY > s.center.y + s.wallHeight * 0.65 && gCrag.normal.y > 0.45) {
          ctx.dummyObj.position.set(cx, gCrag.groundY - sy * 0.18, cz);
          ctx.dummyObj.rotation.set(
            (hash2D(i, 79) - 0.5) * 0.22,
            hash2D(i, 83) * Math.PI * 2,
            (hash2D(i, 89) - 0.5) * 0.22
          );
          ctx.dummyObj.scale.set(sx, sy, sz);
          ctx.dummyObj.updateMatrix();
          rimCragMatrices.push(ctx.dummyObj.matrix.clone());
          ctx.tmpCol.copy(rimRock).lerp(new THREE.Color(pal.terra), hash2D(i, 97) * 0.18);
          rimCragColors.push(ctx.tmpCol.clone());
        }
      }
    }
  }

  const groundTex = getBiomeGroundTextures(ctx.biome);

  const matBase = ctx.trackMat(
    enhanceTerrainMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: Boolean(primaryGeo.getAttribute('color')),
        map: groundTex.map,
        roughnessMap: groundTex.roughnessMap,
        normalMap: groundTex.normalMap,
        normalScale: new THREE.Vector2(pal.normalScale * 0.95, pal.normalScale * 0.95),
        flatShading: flatShaded,
        roughness: primaryRough,
        metalness: primaryMetal,
      }),
      ctx.biome,
      // The lower slopes take the rim's colour, so landmarks rise out of the ground they stand on
      { blend: { low: rimRock, mid: rimRock, top: rimRock, y0: -1, y1: 15, foot: 0.95, crown: 0.2 } }
    )
  );

  ctx.createInstancedMesh(primaryGeo, matBase, primaryMatrices, primaryColors);
  ctx.createInstancedMesh(secondaryGeo, matBase, secondaryMatrices, secondaryColors);

  if (rimCragMatrices.length > 0) {
    const cragGeo = ctx.createRockVariants()[0];
    const cragHasColor = Boolean(cragGeo.getAttribute('color'));
    const cragMat = ctx.trackMat(
      enhanceTerrainMaterial(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          vertexColors: cragHasColor,
          map: groundTex.map,
          roughnessMap: groundTex.roughnessMap,
          normalMap: groundTex.normalMap,
          normalScale: new THREE.Vector2(pal.normalScale * 0.95, pal.normalScale * 0.95),
          flatShading: true,
          roughness: pal.roughness,
          metalness: pal.metalness,
        }),
        ctx.biome,
        { blend: { low: rimRock, mid: rimRock, top: rimRock, y0: -0.4, y1: 0.7, foot: 1, crown: 0.3 } }
      )
    );
    ctx.createInstancedMesh(cragGeo, cragMat, rimCragMatrices, rimCragColors);
  }

  if (accentGeo && accentMatrices.length > 0) {
    const accentMat = ctx.trackMat(
      new THREE.MeshStandardMaterial({
        color: pal.accentEmissive,
        emissive: pal.accentEmissive,
        emissiveIntensity: ctx.biome === 'glacier' ? 0.9 : 1.45,
        flatShading: true,
        roughness: 0.22,
        metalness: 0.15,
      })
    );
    ctx.createInstancedMesh(accentGeo, accentMat, accentMatrices);
  }
}

function sculptLandmarkPart(
  geo: THREE.BufferGeometry,
  tx: number,
  ty: number,
  tz: number,
  rx = 0,
  ry = 0,
  rz = 0,
  jitter = 0,
  seed = 1
): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (rx !== 0) g.rotateX(rx);
  if (ry !== 0) g.rotateY(ry);
  if (rz !== 0) g.rotateZ(rz);
  if (tx !== 0 || ty !== 0 || tz !== 0) g.translate(tx, ty, tz);

  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const uv = g.getAttribute('uv') as THREE.BufferAttribute | undefined;
  if (jitter > 0) {
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const n = (fbm2D(vx * 0.11 + seed * 3.1, vz * 0.11 + vy * 0.08) - 0.5) * 2 * jitter;
      const radial = Math.hypot(vx, vz) || 1;
      pos.setXYZ(i, vx + (vx / radial) * n, vy + n * 0.35, vz + (vz / radial) * n);
    }
  }
  // World-scaled box/cylindrical UVs so biome textures tile crisply across merged multi-part landmarks
  if (uv) {
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      uv.setXY(i, (vx + vz) / 14, vy / 14);
    }
  }
  g.computeVertexNormals();
  geo.dispose();
  return g;
}

function mergeLandmarkParts(ctx: TrackBuilder, parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) {
    return ctx.trackGeo(new THREE.BoxGeometry(8, 24, 8));
  }
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return ctx.trackGeo(merged);
}

export function createBiomeLandmarkGeometries(ctx: TrackBuilder): {
  primaryGeo: THREE.BufferGeometry;
  secondaryGeo: THREE.BufferGeometry;
  accentGeo: THREE.BufferGeometry | null;
  primaryRough: number;
  primaryMetal: number;
  flatShaded: boolean;
} {
  // Prefer Blender-sculpted, vertex-AO-baked landmark meshes when preloaded
  const bPrimary = getBlenderLandmark(`${ctx.biome}_primary`);
  const bSecondary = getBlenderLandmark(`${ctx.biome}_secondary`);
  if (bPrimary && bSecondary) {
    const bAccent = getBlenderLandmark(`${ctx.biome}_accent`);
    const styleByBiome: Record<
      typeof ctx.biome,
      { rough: number; metal: number; flat: boolean }
    > = {
      desert: { rough: 0.92, metal: 0.04, flat: true },
      volcanic: { rough: 0.78, metal: 0.16, flat: true },
      glacier: { rough: 0.3, metal: 0.14, flat: true },
      skyway: { rough: 0.46, metal: 0.42, flat: true },
      desert_geode: { rough: 0.72, metal: 0.14, flat: true },
      badlands: { rough: 0.9, metal: 0.06, flat: true },
      starlight: { rough: 0.52, metal: 0.34, flat: true },
    };
    const st = styleByBiome[ctx.biome] ?? styleByBiome.desert;
    return {
      primaryGeo: bPrimary,
      secondaryGeo: bSecondary,
      accentGeo: ctx.biome === 'desert' ? null : bAccent,
      primaryRough: st.rough,
      primaryMetal: st.metal,
      flatShaded: st.flat,
    };
  }

  if (ctx.biome === 'desert') {
    // 3-tier Monument Valley stepped sandstone mesa with talus apron & caprock overhang
    const mesa = mergeLandmarkParts(ctx, [
      sculptLandmarkPart(new THREE.CylinderGeometry(12.5, 19.5, 14, 9, 2), 0, -1, 0, 0, 0.2, 0, 1.35, 11),
      sculptLandmarkPart(new THREE.CylinderGeometry(9.6, 12.2, 14, 9, 2), 0.6, 12, -0.4, 0, 0.5, 0, 0.95, 17),
      sculptLandmarkPart(new THREE.CylinderGeometry(10.8, 9.2, 5.2, 9, 1), 0.5, 21.2, -0.3, 0, 0.5, 0, 0.65, 23),
    ]);
    // Twin wind-carved sandstone monolith spires
    const spire = mergeLandmarkParts(ctx, [
      sculptLandmarkPart(new THREE.CylinderGeometry(2.6, 8.2, 34, 8, 3), -2.2, 9, 0, 0.04, 0.1, -0.05, 0.9, 31),
      sculptLandmarkPart(new THREE.CylinderGeometry(1.6, 5.4, 24, 7, 2), 5.8, 4, 1.8, -0.05, 0.6, 0.07, 0.75, 37),
      sculptLandmarkPart(new THREE.CylinderGeometry(9.5, 13.5, 10, 8, 1), 1.4, -3, 0.6, 0, 0.3, 0, 1.1, 41),
    ]);
    return { primaryGeo: mesa, secondaryGeo: spire, accentGeo: null, primaryRough: 0.92, primaryMetal: 0.04, flatShaded: true };
  }

  if (ctx.biome === 'volcanic') {
    // 7-column Giant's Causeway hexagonal basalt organ-pipe cluster
    const cols: THREE.BufferGeometry[] = [
      sculptLandmarkPart(new THREE.CylinderGeometry(4.4, 5.1, 34, 6, 1), 0, 9, 0, 0, 0, 0, 0.25, 51),
    ];
    const ringOffsets: Array<[number, number, number, number]> = [
      [6.4, 0.0, 26, 4],
      [-6.2, 1.2, 24, 3],
      [3.1, 5.6, 20, 1],
      [-3.4, 5.4, 28, 6],
      [3.2, -5.5, 22, 2],
      [-3.0, -5.6, 18, 0],
    ];
    for (let k = 0; k < ringOffsets.length; k++) {
      const [ox, oz, h, cy] = ringOffsets[k];
      cols.push(sculptLandmarkPart(new THREE.CylinderGeometry(3.2, 3.8, h, 6, 1), ox, cy, oz, 0, 0.52 * k, 0, 0.2, 57 + k));
    }
    const basaltCluster = mergeLandmarkParts(ctx, cols);

    // Jagged tilted obsidian shard cluster
    const shardBase = new THREE.OctahedronGeometry(7.2, 0);
    shardBase.scale(0.58, 2.5, 0.52);
    const shardSideA = new THREE.OctahedronGeometry(5.4, 0);
    shardSideA.scale(0.52, 2.2, 0.48);
    const shardSideB = new THREE.OctahedronGeometry(4.6, 0);
    shardSideB.scale(0.55, 1.9, 0.5);
    const shard = mergeLandmarkParts(ctx, [
      sculptLandmarkPart(shardBase, 0, 12, 0, 0.08, 0.2, -0.14, 0.35, 71),
      sculptLandmarkPart(shardSideA, 5.2, 7, 1.6, -0.16, 0.9, 0.28, 0.3, 73),
      sculptLandmarkPart(shardSideB, -4.4, 5, -2.0, 0.14, 1.7, -0.24, 0.25, 79),
    ]);

    const magmaTip = ctx.trackGeo(new THREE.TorusGeometry(3.2, 0.85, 6, 6));
    magmaTip.rotateX(Math.PI / 2);
    magmaTip.translate(0, 26.2, 0);
    return { primaryGeo: basaltCluster, secondaryGeo: shard, accentGeo: magmaTip, primaryRough: 0.78, primaryMetal: 0.16, flatShaded: true };
  }

  if (ctx.biome === 'glacier') {
    // Fractured 3-spire crystalline glacial serac cluster
    const seracCluster = mergeLandmarkParts(ctx, [
      sculptLandmarkPart(new THREE.ConeGeometry(5.8, 38, 5, 2), 0, 11, 0, 0.05, 0.2, -0.12, 0.65, 83),
      sculptLandmarkPart(new THREE.ConeGeometry(4.6, 29, 5, 2), 5.6, 6.5, 2.0, -0.08, 1.1, 0.18, 0.55, 89),
      sculptLandmarkPart(new THREE.ConeGeometry(4.2, 24, 5, 2), -5.0, 4.5, -2.2, 0.1, 2.3, -0.22, 0.5, 97),
      sculptLandmarkPart(new THREE.CylinderGeometry(8.5, 12.0, 11, 6, 1), 0.5, -3, 0, 0, 0.4, 0, 0.85, 101),
    ]);
    // Sheared ice-fin ridge monolith
    const finA = new THREE.DodecahedronGeometry(8.8, 0);
    finA.scale(0.7, 1.9, 0.45);
    const finB = new THREE.DodecahedronGeometry(6.8, 0);
    finB.scale(0.75, 1.45, 0.55);
    const seracRidge = mergeLandmarkParts(ctx, [
      sculptLandmarkPart(finA, -1.8, 11, 0, 0.06, 0.3, -0.18, 0.4, 107),
      sculptLandmarkPart(finB, 4.6, 6, 1.2, -0.08, 0.8, 0.14, 0.35, 109),
    ]);
    const icePrism = ctx.trackGeo(new THREE.OctahedronGeometry(2.2, 0));
    icePrism.scale(0.6, 2.2, 0.6);
    icePrism.translate(0, 29.5, 0);
    return { primaryGeo: seracCluster, secondaryGeo: seracRidge, accentGeo: icePrism, primaryRough: 0.3, primaryMetal: 0.14, flatShaded: true };
  }

  if (ctx.biome === 'skyway') {
    // Architectural fluted sky-tower with cantilevered observation collar & spire finial
    const tower = mergeLandmarkParts(ctx, [
      sculptLandmarkPart(new THREE.CylinderGeometry(6.4, 8.2, 10, 8), 0, -2, 0),
      sculptLandmarkPart(new THREE.CylinderGeometry(3.2, 6.0, 32, 8), 0, 15, 0),
      sculptLandmarkPart(new THREE.CylinderGeometry(7.2, 5.6, 3.2, 8), 0, 24, 0),
      sculptLandmarkPart(new THREE.ConeGeometry(2.8, 10, 8), 0, 35.5, 0),
    ]);
    // Stepped cantilevered monument pylon
    const pylon = mergeLandmarkParts(ctx, [
      sculptLandmarkPart(new THREE.BoxGeometry(9.0, 12, 9.0), 0, -2, 0),
      sculptLandmarkPart(new THREE.BoxGeometry(6.2, 24, 6.2), 0, 14, 0),
      sculptLandmarkPart(new THREE.BoxGeometry(11.0, 3.2, 4.8), 0, 23, 0),
    ]);
    const beacon = ctx.trackGeo(new THREE.OctahedronGeometry(2.6, 0));
    beacon.scale(0.85, 1.4, 0.85);
    beacon.translate(0, 42.5, 0);
    return { primaryGeo: tower, secondaryGeo: pylon, accentGeo: beacon, primaryRough: 0.46, primaryMetal: 0.42, flatShaded: false };
  }

  if (ctx.biome === 'desert_geode') {
    // Cracked sandstone geode mesa housing crystal crown
    const mesa = mergeLandmarkParts(ctx, [
      sculptLandmarkPart(new THREE.CylinderGeometry(11.5, 17.5, 14, 8, 2), 0, -1, 0, 0, 0.1, 0, 1.2, 127),
      sculptLandmarkPart(new THREE.CylinderGeometry(8.2, 11.2, 14, 8, 2), -2.2, 11, 0, 0, 0.4, -0.06, 0.9, 131),
      sculptLandmarkPart(new THREE.CylinderGeometry(7.4, 10.0, 11, 7, 1), 3.6, 9, 1.0, 0, 0.9, 0.08, 0.8, 137),
    ]);
    // Bursting giant crystal cluster
    const c1 = new THREE.OctahedronGeometry(7.0, 0);
    c1.scale(0.48, 2.5, 0.48);
    const c2 = new THREE.OctahedronGeometry(5.5, 0);
    c2.scale(0.46, 2.2, 0.46);
    const c3 = new THREE.OctahedronGeometry(4.8, 0);
    c3.scale(0.46, 2.0, 0.46);
    const crystal = mergeLandmarkParts(ctx, [
      sculptLandmarkPart(c1, 0, 13, 0, 0.06, 0.2, -0.1, 0.2, 139),
      sculptLandmarkPart(c2, 4.8, 9, 1.6, -0.16, 0.8, 0.28, 0.2, 149),
      sculptLandmarkPart(c3, -4.6, 8, -1.8, 0.18, 1.9, -0.32, 0.2, 151),
    ]);
    const crownA = new THREE.OctahedronGeometry(3.2, 0);
    crownA.scale(0.55, 2.2, 0.55);
    const crownB = new THREE.OctahedronGeometry(2.5, 0);
    crownB.scale(0.5, 1.9, 0.5);
    const crown = mergeLandmarkParts(ctx, [
      sculptLandmarkPart(crownA, 0.4, 21.5, 0.2, 0.05, 0.3, 0.12),
      sculptLandmarkPart(crownB, 3.2, 19.5, -1.0, -0.14, 1.2, 0.34),
    ]);
    return { primaryGeo: mesa, secondaryGeo: crystal, accentGeo: crown, primaryRough: 0.72, primaryMetal: 0.14, flatShaded: true };
  }

  if (ctx.biome === 'badlands') {
    // Classic eroded desert mushroom hoodoo (broad base + pinched stalk + wide flat shale caprock)
    const hoodoo = mergeLandmarkParts(ctx, [
      sculptLandmarkPart(new THREE.CylinderGeometry(5.8, 11.5, 12, 8, 2), 0, -2, 0, 0, 0.2, 0, 0.9, 163),
      sculptLandmarkPart(new THREE.CylinderGeometry(3.2, 5.2, 15, 7, 2), 0.3, 11, -0.2, 0, 0.4, 0.04, 0.55, 167),
      sculptLandmarkPart(new THREE.CylinderGeometry(8.8, 6.2, 5.4, 8, 1), 0.5, 20.5, -0.2, 0.04, 0.4, -0.04, 0.8, 173),
    ]);
    // Clustered alkali fumarole chimneys
    const fumarole = mergeLandmarkParts(ctx, [
      sculptLandmarkPart(new THREE.CylinderGeometry(4.0, 10.8, 26, 8, 2), 0, 6, 0, 0, 0.1, 0, 0.9, 179),
      sculptLandmarkPart(new THREE.CylinderGeometry(2.5, 6.6, 18, 7, 2), 6.5, 2, 2.2, 0.06, 0.8, 0.06, 0.7, 181),
    ]);
    const vent = ctx.trackGeo(new THREE.TorusGeometry(3.8, 0.85, 6, 10));
    vent.rotateX(Math.PI / 2);
    vent.translate(0.5, 23.4, -0.2);
    return { primaryGeo: hoodoo, secondaryGeo: fumarole, accentGeo: vent, primaryRough: 0.9, primaryMetal: 0.06, flatShaded: true };
  }

  // starlight: twin-blade split astral monolith + ringed celestial obelisk + glowing levitating core ring
  const monolith = mergeLandmarkParts(ctx, [
    sculptLandmarkPart(new THREE.CylinderGeometry(7.2, 9.8, 9, 6), 0, -3, 0),
    sculptLandmarkPart(new THREE.BoxGeometry(2.8, 34, 5.4), -3.2, 16, 0, 0, 0, 0.06),
    sculptLandmarkPart(new THREE.BoxGeometry(2.8, 34, 5.4), 3.2, 16, 0, 0, 0, -0.06),
  ]);
  const obelisk = mergeLandmarkParts(ctx, [
    sculptLandmarkPart(new THREE.CylinderGeometry(1.8, 6.4, 38, 4), 0, 13, 0, 0, Math.PI * 0.25, 0),
    sculptLandmarkPart(new THREE.TorusGeometry(6.8, 0.8, 6, 14), 0, 21, 0, Math.PI * 0.35, 0.2, 0.25),
  ]);
  const core = ctx.trackGeo(new THREE.TorusGeometry(3.4, 0.58, 6, 16));
  core.translate(0, 27.5, 0);
  return { primaryGeo: monolith, secondaryGeo: obelisk, accentGeo: core, primaryRough: 0.52, primaryMetal: 0.34, flatShaded: false };
}
