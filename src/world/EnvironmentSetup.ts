import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { MapBiome } from '../types';
import { BIOME_LIGHTING } from './BiomeTextures';

interface BiomeAtmosphere {
  topColor: number;
  horizonColor: number;
  bottomColor: number;
  fogColor: number;
  fogDensity: number;
  cloudColor: number;
  cloudDensity: number;
  auroraStrength: number;
  starStrength: number;
  planetStrength: number;
  sunHaloStrength: number;
}

const BIOME_ATMOSPHERES: Record<MapBiome, BiomeAtmosphere> = {
  desert: {
    topColor: 0x2d6cdf,
    horizonColor: 0xf3d5a5,
    bottomColor: 0xd49b62,
    fogColor: 0xefd3a8,
    fogDensity: 0.00055,
    cloudColor: 0xfff3dd,
    cloudDensity: 0.32,
    auroraStrength: 0.0,
    starStrength: 0.0,
    planetStrength: 0.16,
    sunHaloStrength: 1.0,
  },
  volcanic: {
    topColor: 0x1a0b12,
    horizonColor: 0x9e3218,
    bottomColor: 0x3b120c,
    fogColor: 0x5c1d14,
    fogDensity: 0.00072,
    cloudColor: 0x4a1d16,
    cloudDensity: 0.72,
    auroraStrength: 0.0,
    starStrength: 0.15,
    planetStrength: 0.0,
    sunHaloStrength: 0.75,
  },
  glacier: {
    topColor: 0x164e7a,
    horizonColor: 0xaad8f0,
    bottomColor: 0x629ec2,
    fogColor: 0x9bcce6,
    fogDensity: 0.0005,
    cloudColor: 0xdcf4ff,
    cloudDensity: 0.28,
    auroraStrength: 0.85,
    starStrength: 0.22,
    planetStrength: 0.2,
    sunHaloStrength: 0.7,
  },
  skyway: {
    topColor: 0x1d4ed8,
    horizonColor: 0xd9be75,
    bottomColor: 0x6c9bd2,
    fogColor: 0xb6cbe6,
    fogDensity: 0.00042,
    cloudColor: 0xfff0cc,
    cloudDensity: 0.58,
    auroraStrength: 0.0,
    starStrength: 0.0,
    planetStrength: 0.24,
    sunHaloStrength: 1.05,
  },
  desert_geode: {
    topColor: 0x4338ca,
    horizonColor: 0xd99b5e,
    bottomColor: 0x92400e,
    fogColor: 0xc99c6d,
    fogDensity: 0.00058,
    cloudColor: 0xf4d6f8,
    cloudDensity: 0.38,
    auroraStrength: 0.18,
    starStrength: 0.25,
    planetStrength: 0.42,
    sunHaloStrength: 0.85,
  },
  badlands: {
    topColor: 0x1e3a2f,
    horizonColor: 0x8fa86b,
    bottomColor: 0x3f4d28,
    fogColor: 0x7b915c,
    fogDensity: 0.00062,
    cloudColor: 0xcfe89b,
    cloudDensity: 0.6,
    auroraStrength: 0.0,
    starStrength: 0.08,
    planetStrength: 0.12,
    sunHaloStrength: 0.72,
  },
  starlight: {
    topColor: 0x090d24,
    horizonColor: 0x312e81,
    bottomColor: 0x1e1b4b,
    fogColor: 0x1e1b4b,
    fogDensity: 0.00052,
    cloudColor: 0x6366f1,
    cloudDensity: 0.35,
    auroraStrength: 0.32,
    starStrength: 1.0,
    planetStrength: 0.95,
    sunHaloStrength: 0.45,
  },
};

export class EnvironmentSetup {
  public readonly sunLight: THREE.DirectionalLight;
  private readonly scene: THREE.Scene;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly fog: THREE.FogExp2;
  private readonly skyMat: THREE.ShaderMaterial;
  private readonly pmremTarget: THREE.WebGLRenderTarget;
  private readonly skyMesh: THREE.Mesh;
  private currentBiome: MapBiome = 'desert';
  private caveBlend = 0;
  private readonly caveFogColor = new THREE.Color(0x121622);
  private readonly baseFogColor = new THREE.Color(0xefd3a8);

  constructor(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
    this.scene = scene;
    // Environment reflections so metallic pod surfaces look bright & chrome-like
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    pmremGenerator.compileEquirectangularShader();
    const roomEnv = new RoomEnvironment();
    this.pmremTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = this.pmremTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Atmospheric fog
    this.fog = new THREE.FogExp2(0xefd3a8, 0.00055);
    scene.fog = this.fog;

    // Sky gradient dome rendered AFTER opaque terrain at far depth (Early-Z rejects ~70% of pixels)
    const skyGeo = new THREE.SphereGeometry(2800, 28, 18);
    const sunDir = new THREE.Vector3(65, 95, 45).normalize();
    const pDir = new THREE.Vector3(-0.52, 0.34, -0.78).normalize();
    const pRight = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), pDir).normalize();
    const pUp = new THREE.Vector3().crossVectors(pDir, pRight);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthTest: true,
      depthWrite: false,
      depthFunc: THREE.LessEqualDepth,
      fog: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x2d6cdf) },
        horizonColor: { value: new THREE.Color(0xf3d5a5) },
        bottomColor: { value: new THREE.Color(0xd49b62) },
        uTime: { value: 0 },
        uSunDir: { value: sunDir },
        uSunColor: { value: new THREE.Color(0xfff1d6) },
        uCloudColor: { value: new THREE.Color(0xfff3dd) },
        uCloudDensity: { value: 0.32 },
        uAuroraStrength: { value: 0.0 },
        uStarStrength: { value: 0.0 },
        uPlanetStrength: { value: 0.16 },
        uSunHaloStrength: { value: 1.0 },
        uPlanetDir: { value: pDir },
        uPlanetRight: { value: pRight },
        uPlanetUp: { value: pUp },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = position;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vec4 clip = projectionMatrix * viewMatrix * wp;
          gl_Position = vec4(clip.xy, clip.w * 0.999998, clip.w);
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 horizonColor;
        uniform vec3 bottomColor;
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uCloudColor;
        uniform float uCloudDensity;
        uniform float uAuroraStrength;
        uniform float uStarStrength;
        uniform float uPlanetStrength;
        uniform float uSunHaloStrength;
        uniform vec3 uPlanetDir;
        uniform vec3 uPlanetRight;
        uniform vec3 uPlanetUp;
        varying vec3 vDir;

        float hash2(vec2 p) {
          vec3 p3 = fract(vec3(p.xyx) * 0.1031);
          p3 += dot(p3, p3.yzx + 33.33);
          return fract((p3.x + p3.y) * p3.z);
        }

        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash2(i);
          float b = hash2(i + vec2(1.0, 0.0));
          float c = hash2(i + vec2(0.0, 1.0));
          float d = hash2(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        float fbm2(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
          for (int i = 0; i < 2; i++) {
            v += a * noise2(p);
            p = rot * p * 2.02;
            a *= 0.5;
          }
          return v;
        }

        float fbm3(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
          for (int i = 0; i < 3; i++) {
            v += a * noise2(p);
            p = rot * p * 2.02;
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vDir);
          float h = dir.y;
          float sunCos = max(0.0, dot(dir, uSunDir));
          // Atmospheric Rayleigh/Mie gradient: richer zenith contrast + warm sunward horizon scatter
          vec3 skyTop = topColor * mix(0.88, 1.08, pow(sunCos, 2.0));
          vec3 skyHoriz = mix(horizonColor, uSunColor, pow(sunCos, 3.0) * 0.32 * uSunHaloStrength);
          vec3 col = h >= 0.0
            ? mix(skyHoriz, skyTop, pow(h, 0.48))
            : mix(skyHoriz, bottomColor, pow(-h, 0.52));

          // Crisp horizon haze band so distant terrain silhouettes lift cleanly
          float horizonBand = exp(-abs(h) * 14.0);
          col = mix(col, skyHoriz * 1.06, horizonBand * 0.28);

          // Multi-magnitude starfield + cosmic nebula dust lane
          if (uStarStrength > 0.01 && h > -0.1) {
            float skyFade = smoothstep(-0.08, 0.25, h);
            vec2 starUv = dir.xz / (abs(dir.y) + 0.35);
            // Primary bright stars
            vec2 g1 = floor(starUv * 72.0);
            vec2 f1 = fract(starUv * 72.0) - 0.5;
            float r1 = hash2(g1);
            if (r1 > 0.960) {
              float tw = 0.68 + 0.32 * sin(uTime * 2.8 + r1 * 90.0);
              float star = smoothstep(0.26, 0.02, length(f1)) * tw;
              col += mix(vec3(0.74, 0.86, 1.0), vec3(1.0, 0.90, 0.76), fract(r1 * 17.3)) * star * uStarStrength * skyFade * 1.55;
            }
            // Secondary pinpoint faint stars
            vec2 g2 = floor(starUv * 145.0 + 19.7);
            vec2 f2 = fract(starUv * 145.0 + 19.7) - 0.5;
            float r2 = hash2(g2);
            if (r2 > 0.972) {
              float star2 = smoothstep(0.24, 0.02, length(f2));
              col += vec3(0.78, 0.84, 1.0) * star2 * uStarStrength * skyFade * 0.72;
            }
            float neb = fbm2(dir.xz * 2.1 + vec2(uTime * 0.004, -uTime * 0.003));
            float dust = fbm2(dir.xz * 4.4 - vec2(1.7, 2.3));
            float nebBand = smoothstep(0.38, 0.82, neb) * (0.65 + 0.35 * dust) * skyFade * uStarStrength;
            col += mix(vec3(0.24, 0.14, 0.56), vec3(0.08, 0.44, 0.72), neb) * nebBand * 0.48;
          }

          // Ringed alien planet in upper opposite quadrant (with limb glow, Cassini gap & ring shadow)
          if (uPlanetStrength > 0.01 && h > 0.02) {
            float dirDot = dot(dir, uPlanetDir);
            if (dirDot > 0.0) {
              vec2 pLocal = vec2(dot(dir, uPlanetRight), dot(dir, uPlanetUp));
              float pDist = length(pLocal);
              float pRad = 0.102;

              // Planet body
              if (pDist < pRad) {
                float z = sqrt(max(0.0, pRad * pRad - pLocal.x * pLocal.x - pLocal.y * pLocal.y));
                vec3 nrm = normalize(uPlanetRight * pLocal.x + uPlanetUp * pLocal.y + uPlanetDir * z);
                float ndl = dot(nrm, uSunDir);
                float lit = smoothstep(-0.18, 0.92, ndl);
                float bands = 0.5 + 0.5 * sin(pLocal.y * 92.0 + fbm2(pLocal * 20.0) * 3.4);
                vec3 pCol = mix(horizonColor, topColor, 0.42) * (0.66 + 0.44 * bands) * (0.07 + 0.93 * lit);
                float rim = pow(1.0 - max(0.0, dot(nrm, uPlanetDir)), 2.8);
                pCol += mix(horizonColor, uSunColor, 0.65) * rim * (0.18 + 0.42 * lit);
                col = mix(col, pCol, uPlanetStrength * smoothstep(pRad, pRad - 0.0035, pDist));
              }

              // Tilted planetary ring with Cassini division & planet shadow cast onto back arc
              vec2 rUv = vec2(pLocal.x * 0.92 + pLocal.y * 0.39, (-pLocal.x * 0.39 + pLocal.y * 0.92) * 3.6);
              float rDist = length(rUv);
              if (rDist > pRad * 1.26 && rDist < pRad * 2.32) {
                bool inFront = rUv.y < 0.0 || pDist >= pRad;
                if (inFront) {
                  float ringAlpha = smoothstep(pRad * 1.26, pRad * 1.36, rDist) * smoothstep(pRad * 2.32, pRad * 2.16, rDist);
                  float cassini = 1.0 - 0.72 * exp(-pow((rDist - pRad * 1.84) / (pRad * 0.06), 2.0));
                  float ringStripes = (0.62 + 0.38 * sin(rDist * 280.0)) * cassini;
                  // Planet casts soft shadow on the anti-sunward rear arc of the ring
                  float ringShadow = (rUv.y > 0.0 && pLocal.x < pRad * 0.82)
                    ? mix(0.22, 1.0, smoothstep(-pRad * 0.15, pRad * 0.95, pLocal.x))
                    : 1.0;
                  col = mix(col, mix(horizonColor, uSunColor, 0.58) * ringStripes * ringShadow, ringAlpha * 0.48 * uPlanetStrength);
                }
              }
            }
          }

          // Multi-curtain vertical-ray aurora (glacier / starlight / geode)
          if (uAuroraStrength > 0.01 && h > 0.04) {
            vec2 aUv = dir.xz / (h + 0.24);
            float warp = fbm2(aUv * 1.35 + vec2(uTime * 0.025, -uTime * 0.015));
            float ribbonA = 1.0 - abs(sin(aUv.x * 2.5 + uTime * 0.22 + warp * 3.4));
            float ribbonB = 1.0 - abs(sin(aUv.x * 3.9 - uTime * 0.16 + warp * 2.6 + 1.4));
            float rays = 0.65 + 0.35 * sin(aUv.x * 26.0 + warp * 8.0 + uTime * 0.55);
            float hMask = smoothstep(0.05, 0.28, h) * smoothstep(0.92, 0.34, h);
            float curtain = (pow(max(0.0, ribbonA), 3.2) + pow(max(0.0, ribbonB), 4.0) * 0.65) * rays * hMask;
            vec3 aurCol = mix(vec3(0.08, 0.94, 0.68), vec3(0.42, 0.48, 1.0), smoothstep(0.18, 0.62, h));
            col += aurCol * curtain * uAuroraStrength * 0.62;
          }

          // Self-shadowed 2-tap procedural clouds / backlit volcanic ash plumes / skyway cloud sea
          if (uCloudDensity > 0.01) {
            float upperMask = smoothstep(-0.02, 0.16, h);
            if (upperMask > 0.0) {
              vec2 cUv = (dir.xz / (abs(h) + 0.20)) * 0.62 + vec2(uTime * 0.012, uTime * 0.007);
              float n = fbm3(cUv * 2.1);
              float thresh = 1.0 - uCloudDensity * 0.70;
              float cloud = smoothstep(thresh, 0.90, n) * upperMask * smoothstep(0.98, 0.20, h);
              if (cloud > 0.004) {
                // Second offset tap toward sun azimuth gives crisp sunlit rims & shadowed bellies
                vec2 sunStep = normalize(uSunDir.xz + vec2(0.001)) * 0.14;
                float nSun = fbm2((cUv + sunStep) * 2.1);
                float litFace = clamp((n - nSun) * 2.6 + 0.52, 0.0, 1.0);
                float silverRim = pow(sunCos, 6.0) * (1.0 - smoothstep(0.45, 0.85, cloud)) * uSunHaloStrength;
                vec3 cloudDark = mix(uCloudColor * 0.56, horizonColor * 0.65, 0.35);
                vec3 cloudBright = mix(uCloudColor, uSunColor, 0.32);
                vec3 cCol = mix(cloudDark, cloudBright, litFace) + uSunColor * silverRim * 0.55;
                col = mix(col, cCol, cloud * 0.72);
              }
            }
            // Skyway-style sunlit cloud sea below the horizon
            if (h < 0.06 && uCloudDensity > 0.45) {
              vec2 lowUv = (dir.xz / (abs(h) + 0.24)) * 0.9 + vec2(uTime * 0.018, -uTime * 0.01);
              float lowN = fbm2(lowUv * 1.8);
              float lowMask = smoothstep(0.06, -0.18, h) * smoothstep(-0.75, -0.18, h);
              col = mix(col, mix(uCloudColor * 0.84, uSunColor, 0.18 * pow(sunCos, 2.0)), lowN * lowMask * 0.60);
            }
          }

          // Sun disc + layered Mie scattering halo (uSunDir is pre-normalized on CPU)
          float halo = pow(sunCos, 8.0) * 0.28 + pow(sunCos, 48.0) * 0.52;
          float disc = smoothstep(0.9986, 0.9994, sunCos) * 1.65;
          col += uSunColor * (halo + disc) * uSunHaloStrength;

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyMesh = new THREE.Mesh(skyGeo, this.skyMat);
    this.skyMesh.renderOrder = 1000;
    this.skyMesh.frustumCulled = false;
    scene.add(this.skyMesh);

    // Bright TMNF-style daylight illumination
    this.hemiLight = new THREE.HemisphereLight(0x9bd0ff, 0xc98a55, 0.85);
    scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.35);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 210;
    const d = 26;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;

    scene.add(this.sunLight);
    scene.add(this.sunLight.target);
  }

  public setBiome(biome: MapBiome = 'desert'): void {
    this.currentBiome = biome;
    this.caveBlend = 0;
    const cfg = BIOME_ATMOSPHERES[biome] ?? BIOME_ATMOSPHERES.desert;
    const lighting = BIOME_LIGHTING[biome] ?? BIOME_LIGHTING.desert;
    this.skyMat.uniforms.topColor.value.setHex(cfg.topColor);
    this.skyMat.uniforms.horizonColor.value.setHex(cfg.horizonColor);
    this.skyMat.uniforms.bottomColor.value.setHex(cfg.bottomColor);
    this.skyMat.uniforms.uSunColor.value.setHex(lighting.sunColor);
    this.skyMat.uniforms.uCloudColor.value.setHex(cfg.cloudColor);
    this.skyMat.uniforms.uCloudDensity.value = cfg.cloudDensity;
    this.skyMat.uniforms.uAuroraStrength.value = cfg.auroraStrength;
    this.skyMat.uniforms.uStarStrength.value = cfg.starStrength;
    this.skyMat.uniforms.uPlanetStrength.value = cfg.planetStrength;
    this.skyMat.uniforms.uSunHaloStrength.value = cfg.sunHaloStrength;

    this.baseFogColor.setHex(cfg.fogColor);
    this.fog.color.copy(this.baseFogColor);
    this.fog.density = cfg.fogDensity;
    this.hemiLight.color.setHex(lighting.hemiSky);
    this.hemiLight.groundColor.setHex(lighting.hemiGround);
    this.hemiLight.intensity = lighting.hemiIntensity;
    this.sunLight.color.setHex(lighting.sunColor);
    this.sunLight.intensity = lighting.sunIntensity;
    this.scene.environmentIntensity = lighting.envIntensity;
  }

  public update(podPos: THREE.Vector3, inCave = false, elapsedTime = 0, _dt = 0.016): void {
    // Smoothly darken ambient, sun, environment, and fog inside caves so engines stand out
    const targetBlend = inCave ? 1 : 0;
    this.caveBlend += (targetBlend - this.caveBlend) * 0.12;
    const cfg = BIOME_ATMOSPHERES[this.currentBiome] ?? BIOME_ATMOSPHERES.desert;
    const lighting = BIOME_LIGHTING[this.currentBiome] ?? BIOME_LIGHTING.desert;
    this.hemiLight.intensity = THREE.MathUtils.lerp(lighting.hemiIntensity, 0.22, this.caveBlend);
    this.sunLight.intensity = THREE.MathUtils.lerp(lighting.sunIntensity, 0.18, this.caveBlend);
    this.scene.environmentIntensity = THREE.MathUtils.lerp(lighting.envIntensity, 0.24, this.caveBlend);
    this.fog.color.copy(this.baseFogColor).lerp(this.caveFogColor, this.caveBlend);
    this.fog.density = THREE.MathUtils.lerp(cfg.fogDensity, 0.0014, this.caveBlend);

    this.skyMat.uniforms.uTime.value = elapsedTime;
    // Keep sky dome centered on pod
    this.skyMesh.position.set(podPos.x, 0, podPos.z);

    // Snap shadow frustum to 0.25m world increments to eliminate shadow swimming
    const snap = 0.25;
    const sx = Math.round(podPos.x / snap) * snap;
    const sy = Math.round(podPos.y / snap) * snap;
    const sz = Math.round(podPos.z / snap) * snap;

    this.sunLight.target.position.set(sx, sy, sz);
    this.sunLight.position.set(sx + 65, sy + 95, sz + 45);
    this.sunLight.target.updateMatrixWorld();
  }

  public dispose(): void {
    this.skyMesh.geometry.dispose();
    this.skyMat.dispose();
    this.pmremTarget.dispose();
  }
}
