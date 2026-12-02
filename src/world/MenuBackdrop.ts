import * as THREE from 'three';
import type { MapBiome } from '../types';

interface CanyonPalette {
  skyTop: number;
  skyHorizon: number;
  sunTop: number;
  sunBottom: number;
  wallRim: number;
  gridGlow: number;
}

const BIOME_PALETTES: Record<MapBiome, CanyonPalette> = {
  desert: {
    skyTop: 0x0b0f26,
    skyHorizon: 0xd95b43,
    sunTop: 0xffe066,
    sunBottom: 0xf43f5e,
    wallRim: 0xf59e0b,
    gridGlow: 0x38bdf8,
  },
  volcanic: {
    skyTop: 0x12060b,
    skyHorizon: 0xb91c1c,
    sunTop: 0xfbbf24,
    sunBottom: 0xdc2626,
    wallRim: 0xf97316,
    gridGlow: 0xf43f5e,
  },
  glacier: {
    skyTop: 0x061326,
    skyHorizon: 0x38bdf8,
    sunTop: 0xe0f2fe,
    sunBottom: 0x6366f1,
    wallRim: 0x7dd3fc,
    gridGlow: 0x22d3ee,
  },
  skyway: {
    skyTop: 0x0a1630,
    skyHorizon: 0x60a5fa,
    sunTop: 0xfef08a,
    sunBottom: 0x38bdf8,
    wallRim: 0x93c5fd,
    gridGlow: 0xfbbf24,
  },
  desert_geode: {
    skyTop: 0x120b29,
    skyHorizon: 0xa855f7,
    sunTop: 0xfde047,
    sunBottom: 0xec4899,
    wallRim: 0xc084fc,
    gridGlow: 0x34d399,
  },
  badlands: {
    skyTop: 0x130c1c,
    skyHorizon: 0xc2410c,
    sunTop: 0xfcd34d,
    sunBottom: 0xea580c,
    wallRim: 0xfb923c,
    gridGlow: 0x38bdf8,
  },
  starlight: {
    skyTop: 0x050816,
    skyHorizon: 0x4f46e5,
    sunTop: 0x67e8f9,
    sunBottom: 0xa855f7,
    wallRim: 0x818cf8,
    gridGlow: 0x38bdf8,
  },
};

/**
 * Option C: Procedural endless "Synthwave Canyon Flyby" main menu backdrop.
 * Single fullscreen shader pass — zero track loaded at boot, never disappears,
 * and composed specifically to frame a centered menu card:
 * - Giant striped retro-futuristic sun glowing high in the upper sky above the card
 * - Tall faceted canyon mesas rushing past along the left and right flanks
 * - Fast-scrolling glowing perspective canyon floor & twin thruster wakes beneath
 */
export class MenuBackdrop {
  public readonly scene = new THREE.Scene();
  public readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  private readonly geometry: THREE.PlaneGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly mesh: THREE.Mesh;

  private readonly curSkyTop = new THREE.Color(BIOME_PALETTES.desert.skyTop);
  private readonly curSkyHorizon = new THREE.Color(BIOME_PALETTES.desert.skyHorizon);
  private readonly curSunTop = new THREE.Color(BIOME_PALETTES.desert.sunTop);
  private readonly curSunBottom = new THREE.Color(BIOME_PALETTES.desert.sunBottom);
  private readonly curWallRim = new THREE.Color(BIOME_PALETTES.desert.wallRim);
  private readonly curGridGlow = new THREE.Color(BIOME_PALETTES.desert.gridGlow);

  private readonly tgtSkyTop = new THREE.Color(BIOME_PALETTES.desert.skyTop);
  private readonly tgtSkyHorizon = new THREE.Color(BIOME_PALETTES.desert.skyHorizon);
  private readonly tgtSunTop = new THREE.Color(BIOME_PALETTES.desert.sunTop);
  private readonly tgtSunBottom = new THREE.Color(BIOME_PALETTES.desert.sunBottom);
  private readonly tgtWallRim = new THREE.Color(BIOME_PALETTES.desert.wallRim);
  private readonly tgtGridGlow = new THREE.Color(BIOME_PALETTES.desert.gridGlow);

  constructor() {
    this.geometry = new THREE.PlaneGeometry(2, 2);
    this.material = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uResolution: { value: new THREE.Vector2(1280, 720) },
        uSkyTop: { value: this.curSkyTop },
        uSkyHorizon: { value: this.curSkyHorizon },
        uSunTop: { value: this.curSunTop },
        uSunBottom: { value: this.curSunBottom },
        uWallRim: { value: this.curWallRim },
        uGridGlow: { value: this.curGridGlow },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: `
        precision highp float;

        uniform float uTime;
        uniform vec2 uResolution;
        uniform vec3 uSkyTop;
        uniform vec3 uSkyHorizon;
        uniform vec3 uSunTop;
        uniform vec3 uSunBottom;
        uniform vec3 uWallRim;
        uniform vec3 uGridGlow;

        varying vec2 vUv;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float valueNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        // Low-poly faceted triangle/grid noise for stylized synthwave mesas
        float facetedNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          // Linear barycentric interpolation inside each triangle produces crisp facets
          if (f.x + f.y < 1.0) {
            return a + (b - a) * f.x + (c - a) * f.y;
          } else {
            return d + (c - d) * (1.0 - f.x) + (b - d) * (1.0 - f.y);
          }
        }

        // Gently winding canyon centerline
        float canyonCenterX(float z) {
          return sin(z * 0.038) * 3.8 + cos(z * 0.017) * 2.1;
        }

        // Procedural terraced synthwave canyon heightfield
        float terrainHeight(vec2 xz) {
          float cx = canyonCenterX(xz.y);
          float dx = abs(xz.x - cx);

          // Wide navigable canyon floor with tall stepped mesas flanking left & right
          float wallMask = smoothstep(3.6, 13.5, dx);
          float outerWall = smoothstep(10.0, 24.0, dx);

          float n1 = facetedNoise(xz * 0.16);
          float n2 = facetedNoise(xz * 0.42 + 13.7);
          float ridge = n1 * 0.72 + n2 * 0.28;

          // Stepped mesa terracing
          float rawH = wallMask * (2.6 + ridge * 9.5) + outerWall * (4.0 + n1 * 7.0);
          float terraced = floor(rawH * 1.15) / 1.15 + fract(rawH * 1.15) * 0.28;

          // Subtle low-poly floor ripples in the central corridor
          float floorRipple = (1.0 - wallMask) * (n2 - 0.5) * 0.22;
          return mix(floorRipple, terraced, wallMask);
        }

        vec3 terrainNormal(vec2 xz) {
          float eps = 0.22;
          float hL = terrainHeight(xz - vec2(eps, 0.0));
          float hR = terrainHeight(xz + vec2(eps, 0.0));
          float hD = terrainHeight(xz - vec2(0.0, eps));
          float hU = terrainHeight(xz + vec2(0.0, eps));
          return normalize(vec3(hL - hR, 2.0 * eps, hD - hU));
        }

        vec3 renderSky(vec2 uv, vec3 rd, float aspect) {
          // Vertical sky gradient with warm horizon glow
          float hGrad = clamp(rd.y * 1.45 + 0.06, 0.0, 1.0);
          vec3 sky = mix(uSkyHorizon, uSkyTop, pow(hGrad, 0.62));

          // Subtle twinkling starfield in upper sky
          vec2 starGrid = floor(uv * vec2(150.0 * aspect, 150.0));
          float starRnd = hash21(starGrid);
          float starMask = step(0.992, starRnd) * smoothstep(0.18, 0.62, rd.y);
          float twinkle = 0.55 + 0.45 * sin(uTime * 2.6 + starRnd * 62.8);
          sky += vec3(0.85, 0.94, 1.0) * starMask * twinkle * 0.75;

          // Giant striped synthwave sun positioned high so it shines proudly ABOVE the centered menu card
          vec2 sunCenter = vec2(0.5, aspect < 1.0 ? 0.80 : 0.77);
          vec2 sunDelta = uv - sunCenter;
          sunDelta.x *= aspect;
          float sunDist = length(sunDelta);
          float sunRadius = aspect < 1.0 ? 0.165 : 0.195;

          // Soft atmospheric halo around the sun
          float halo = exp(-sunDist * 4.2) * 0.52 + exp(-sunDist * 10.5) * 0.35;
          sky += mix(uSunBottom, uSunTop, 0.55) * halo;

          // Striped sun disc
          if (sunDist < sunRadius) {
            float sunGrad = clamp((sunDelta.y + sunRadius) / (2.0 * sunRadius), 0.0, 1.0);
            vec3 sunCol = mix(uSunBottom, uSunTop, pow(sunGrad, 0.85));

            // Iconic synthwave horizontal scan cutouts in the lower half of the sun
            float bandY = (sunCenter.y - uv.y) / sunRadius;
            float stripes = 1.0;
            if (bandY > -0.05) {
              float freq = 16.0;
              float phase = fract(bandY * freq - uTime * 0.22);
              float cutWidth = clamp(bandY * 0.52, 0.0, 0.68);
              stripes = smoothstep(cutWidth, cutWidth + 0.08, phase);
            }
            float edgeAA = smoothstep(sunRadius, sunRadius - 0.004, sunDist);
            sky = mix(sky, sunCol, edgeAA * stripes);
          }

          // Horizon mist glow band
          float horizonBand = exp(-abs(rd.y - 0.02) * 14.0);
          sky += uSkyHorizon * horizonBand * 0.42;

          return sky;
        }

        void main() {
          float aspect = uResolution.x / max(1.0, uResolution.y);
          vec2 p = (vUv - 0.5) * 2.0;
          p.x *= aspect;

          // Smooth endless forward flyby along the curving canyon corridor
          float flyZ = -uTime * 15.5;
          float camX = canyonCenterX(flyZ);
          float aheadX = canyonCenterX(flyZ - 14.0);
          float sway = (aheadX - camX) * 0.06;

          vec3 ro = vec3(camX, 3.15 + sin(uTime * 0.65) * 0.18, flyZ);
          vec3 target = vec3(aheadX, 2.35, flyZ - 18.0);
          vec3 fwd = normalize(target - ro);
          vec3 right = normalize(cross(fwd, vec3(0.0, 1.0, 0.0)));
          vec3 up = cross(right, fwd);

          // Gentle bank into canyon curves (never rotating!)
          float bank = clamp(-sway * 0.45, -0.07, 0.07);
          float cb = cos(bank);
          float sb = sin(bank);
          vec2 bp = vec2(p.x * cb - p.y * sb, p.x * sb + p.y * cb);

          // Slightly narrower focal length on portrait so flanking mesas stay visible
          float focal = aspect < 1.0 ? 1.12 : 1.38;
          vec3 rd = normalize(fwd * focal + right * bp.x + up * bp.y);

          vec3 skyCol = renderSky(vUv, rd, aspect);
          vec3 col = skyCol;

          // Fast heightfield raymarch for the endless canyon
          float t = 1.2;
          float maxDist = 92.0;
          float hitDist = -1.0;

          for (int i = 0; i < 46; i++) {
            vec3 pos = ro + rd * t;
            float h = terrainHeight(pos.xz);
            float diff = pos.y - h;
            if (diff < 0.06 * (1.0 + t * 0.03)) {
              hitDist = t;
              break;
            }
            t += max(0.32, diff * 0.52);
            if (t > maxDist) break;
          }

          if (hitDist > 0.0) {
            vec3 hitPos = ro + rd * hitDist;
            vec3 nrm = terrainNormal(hitPos.xz);
            float cx = canyonCenterX(hitPos.z);
            float dx = abs(hitPos.x - cx);
            float isWall = smoothstep(3.4, 7.0, dx);

            // Stylized dark twilight-slate mesa shading with warm sun rim light
            vec3 sunDir = normalize(vec3(0.0, 0.42, -1.0));
            float ndl = max(dot(nrm, sunDir), 0.0);
            float rim = pow(1.0 - max(dot(nrm, -rd), 0.0), 2.4);

            vec3 baseWall = mix(vec3(0.05, 0.06, 0.14), vec3(0.14, 0.09, 0.22), ndl);
            vec3 baseFloor = vec3(0.03, 0.05, 0.12);
            vec3 surf = mix(baseFloor, baseWall, isWall);

            // Glowing synthwave grid lines on the canyon floor & subtle contour lines on mesas
            float gx = abs(fract((hitPos.x - cx) * 0.5 + 0.5) - 0.5);
            float gz = abs(fract(hitPos.z * 0.25) - 0.5);
            float lineX = smoothstep(0.048, 0.0, gx);
            float lineZ = smoothstep(0.045, 0.0, gz);
            float floorGrid = max(lineX, lineZ) * (1.0 - isWall * 0.82);

            // Distance fade on grid to prevent aliasing in the far horizon
            float gridFade = exp(-hitDist * 0.024);
            surf += uGridGlow * floorGrid * gridFade * 0.72;

            // Twin glowing podracer energy-wake ribbons skimming along the canyon floor
            float wakeL = exp(-pow((hitPos.x - cx + 1.15) * 3.4, 2.0));
            float wakeR = exp(-pow((hitPos.x - cx - 1.15) * 3.4, 2.0));
            float wakePulse = 0.78 + 0.22 * sin(hitPos.z * 0.6 + uTime * 9.0);
            surf += mix(uGridGlow, uWallRim, 0.38) * (wakeL + wakeR) * (1.0 - isWall) * wakePulse * gridFade * 0.65;

            // Rim-lit mesa ridges catching the retro sun glow
            float ridgeHighlight = rim * isWall * (0.55 + 0.45 * smoothstep(2.0, 9.0, hitPos.y));
            surf += uWallRim * ridgeHighlight * 0.92;

            // Subtle horizontal contour glow on high mesa steps
            float contour = smoothstep(0.08, 0.0, abs(fract(hitPos.y * 0.75) - 0.5)) * isWall;
            surf += uWallRim * contour * gridFade * 0.24;

            // Atmospheric horizon dust haze
            float fogAmt = 1.0 - exp(-pow(hitDist * 0.017, 1.55));
            col = mix(surf, skyCol, clamp(fogAmt, 0.0, 1.0));
          }

          // Subtle edge vignette for crisp centered menu legibility
          vec2 vigUv = vUv - 0.5;
          float vig = 1.0 - dot(vigUv, vigUv) * 0.52;
          col *= clamp(vig, 0.55, 1.0);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
  }

  public setSize(width: number, height: number): void {
    this.material.uniforms.uResolution.value.set(Math.max(1, width), Math.max(1, height));
  }

  public setBiome(biome: MapBiome = 'desert'): void {
    const pal = BIOME_PALETTES[biome] ?? BIOME_PALETTES.desert;
    this.tgtSkyTop.setHex(pal.skyTop);
    this.tgtSkyHorizon.setHex(pal.skyHorizon);
    this.tgtSunTop.setHex(pal.sunTop);
    this.tgtSunBottom.setHex(pal.sunBottom);
    this.tgtWallRim.setHex(pal.wallRim);
    this.tgtGridGlow.setHex(pal.gridGlow);
  }

  public update(elapsed: number, dt: number): void {
    this.material.uniforms.uTime.value = elapsed;
    const blend = 1 - Math.exp(-3.8 * dt);
    this.curSkyTop.lerp(this.tgtSkyTop, blend);
    this.curSkyHorizon.lerp(this.tgtSkyHorizon, blend);
    this.curSunTop.lerp(this.tgtSunTop, blend);
    this.curSunBottom.lerp(this.tgtSunBottom, blend);
    this.curWallRim.lerp(this.tgtWallRim, blend);
    this.curGridGlow.lerp(this.tgtGridGlow, blend);
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
