import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { MapBiome } from '../types';
import { BIOME_LIGHTING } from './BiomeTextures';
import { SUN } from './track/dustveil/terrain';

const DUSTVEIL_FOG_DENSITY = .00118;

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
  private isDustveil = false;
  private detailed = false;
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

    // Sky gradient dome with procedural sun/moon halo, clouds, aurora, starfield & ringed planet
    const skyGeo = new THREE.SphereGeometry(2800, 32, 20);
    const sunDir = new THREE.Vector3(65, 95, 45).normalize();
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x2d6cdf) },
        horizonColor: { value: new THREE.Color(0xf3d5a5) },
        bottomColor: { value: new THREE.Color(0xd49b62) },
        uTime: { value: 0 },
        uSunDir: { value: sunDir },
        uEclipse: { value: false },
        uLunar: { value: false },
        uHorizonExponent: { value: .55 },
        uSunColor: { value: new THREE.Color(0xfff1d6) },
        uCloudColor: { value: new THREE.Color(0xfff3dd) },
        uCloudDensity: { value: 0.32 },
        uAuroraStrength: { value: 0.0 },
        uStarStrength: { value: 0.0 },
        uPlanetStrength: { value: 0.16 },
        uSunHaloStrength: { value: 1.0 },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 horizonColor;
        uniform vec3 bottomColor;
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform bool uEclipse;
        uniform bool uLunar;
        uniform float uHorizonExponent;
        uniform vec3 uSunColor;
        uniform vec3 uCloudColor;
        uniform float uCloudDensity;
        uniform float uAuroraStrength;
        uniform float uStarStrength;
        uniform float uPlanetStrength;
        uniform float uSunHaloStrength;
        varying vec3 vDir;

        float hash2(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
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
          vec3 col = h >= 0.0
            ? mix(horizonColor, topColor, pow(h, uHorizonExponent))
            : mix(horizonColor, bottomColor, pow(-h, 0.5));

          // Starfield + subtle cosmic nebula bands
          if (uStarStrength > 0.01 && h > -0.1) {
            float skyFade = smoothstep(-0.08, 0.28, h);
            vec2 starUv = dir.xz / (abs(dir.y) + 0.35);
            vec2 grid = floor(starUv * 75.0);
            vec2 f = fract(starUv * 75.0) - 0.5;
            float rnd = hash2(grid);
            if (rnd > 0.962) {
              float twinkle = 0.65 + 0.35 * sin(uTime * 2.6 + rnd * 90.0);
              float star = smoothstep(0.28, 0.02, length(f)) * twinkle;
              col += mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.92, 0.8), fract(rnd * 17.3)) * star * uStarStrength * skyFade * 1.4;
            }
            float neb = fbm2(dir.xz * 2.2 + vec2(uTime * 0.004, -uTime * 0.003));
            float nebBand = smoothstep(0.42, 0.82, neb) * skyFade * uStarStrength;
            col += mix(vec3(0.22, 0.14, 0.52), vec3(0.08, 0.42, 0.65), neb) * nebBand * 0.42;
          }

          if (uLunar) {
            vec2 q = vec2(dir.x + .62*dir.z, h - .44*dir.x);
            float wisps = fbm3(q*6. + fbm3(q*13.)) + .31*fbm3(q*45.);
            float dust = smoothstep(.34,.86,wisps) * exp(-abs(q.y-.29)*5.);
            col += mix(vec3(.17,.14,.245),vec3(.02,.47,.49),smoothstep(-.92,-.27,q.x))*dust;
            vec2 scatter = dir.xz/(abs(h)+.46)*154.;
            float bright = hash2(floor(scatter));
            col += vec3(.7,.88,1.)*smoothstep(.962,1.,bright)
              * (1.-smoothstep(.025,.25,length(fract(scatter)-.5)));
          }

          // A small satellite just outside the rings.
          if (uLunar) {
            vec3 moonDir = normalize(vec3(-.334,.344,-.904));
            vec3 delta = (dir - moonDir) / .019;
            float radius = length(delta);
            if (radius < 1.) {
              vec3 n = normalize(delta - moonDir*sqrt(1.-radius*radius));
              float light = max(0.,dot(n,normalize(vec3(.91,.34,-.42))));
              vec3 moon = vec3(.064,.094,.14) + vec3(.49,.54,.61)*light*(.63+.38*fbm2(n.xy*9.));
              col = mix(col,moon,1.-smoothstep(.88,1.,radius));
            }
          }

          // Ringed alien planet in upper opposite quadrant
          if (uPlanetStrength > 0.01 && h > 0.02) {
            vec3 pDir = normalize(vec3(-0.52, 0.34, -0.78));
            vec3 pRight = normalize(cross(vec3(0.0, 1.0, 0.0), pDir));
            vec3 pUp = cross(pDir, pRight);
            vec2 pLocal = vec2(dot(dir, pRight), dot(dir, pUp));
            float pDist = length(pLocal);
            float pRad = uLunar ? .131 : .095;

            // Planet body
            if (pDist < pRad && dot(dir, pDir) > 0.0) {
              float z = sqrt(max(0.0, pRad * pRad - pLocal.x * pLocal.x - pLocal.y * pLocal.y));
              vec3 nrm = normalize(pRight * pLocal.x + pUp * pLocal.y + pDir * z);
              float lit = max(0.08, dot(nrm, uSunDir));
              float bands = 0.5 + 0.5 * sin(pLocal.y * 95.0 + fbm2(pLocal * 22.0) * 3.0);
              vec3 pCol = mix(horizonColor, topColor, 0.45) * (0.7 + 0.4 * bands) * lit;
              float rim = pow(1.0 - max(0.0, dot(nrm, pDir)), 2.5);
              if (uLunar) {
                float phase = smoothstep(-.15,.88,dot(nrm,normalize(vec3(.94,.31,-.41))));
                pCol = mix(vec3(.043,.08,.113),vec3(.61,.71,.79),phase*phase)
                  * (.64+.36*bands+.19*fbm3(pLocal*91.));
              }
              pCol += uSunColor * rim * 0.35;
              col = mix(col, pCol, uPlanetStrength * smoothstep(pRad, pRad - 0.004, pDist));
            }

            // Tilted planetary ring
            vec2 rUv = vec2(pLocal.x * 0.92 + pLocal.y * 0.39, (-pLocal.x * 0.39 + pLocal.y * 0.92) * 3.6);
            float rDist = length(rUv);
            if (rDist > pRad * 1.28 && rDist < pRad * 2.25 && dot(dir, pDir) > 0.0) {
              bool inFront = rUv.y < 0.0 || pDist >= pRad;
              if (inFront) {
                float ringAlpha = smoothstep(pRad * 1.28, pRad * 1.38, rDist) * smoothstep(pRad * 2.25, pRad * 2.1, rDist);
                float ringStripes = 0.65 + 0.35 * sin(rDist * 260.0);
                col = mix(col, mix(horizonColor, uSunColor, 0.55) * ringStripes, ringAlpha * 0.42 * uPlanetStrength);
              }
            }
          }

          // Shimmering aurora curtains (glacier / starlight / geode)
          if (uAuroraStrength > 0.01 && h > 0.04) {
            vec2 aUv = dir.xz / (h + 0.22);
            float wave = sin(aUv.x * 2.8 + uTime * 0.25 + fbm2(aUv * 1.4 + uTime * 0.03) * 3.2);
            float curtain = smoothstep(0.25, 0.95, 1.0 - abs(wave)) * smoothstep(0.05, 0.35, h) * smoothstep(0.95, 0.35, h);
            vec3 aurCol = mix(vec3(0.08, 0.92, 0.68), vec3(0.35, 0.52, 1.0), 0.5 + 0.5 * sin(aUv.y * 2.0 + uTime * 0.18));
            col += aurCol * curtain * uAuroraStrength * 0.52;
          }

          // Drifting procedural clouds / ash plumes / skyway cloud sea
          if (uCloudDensity > 0.01) {
            float upperMask = smoothstep(-0.02, 0.18, h);
            if (upperMask > 0.0) {
              vec2 cUv = (dir.xz / (abs(h) + 0.18)) * 0.65 + vec2(uTime * 0.014, uTime * 0.008);
              float n = fbm3(cUv * 2.1);
              float cloud = smoothstep(1.0 - uCloudDensity * 0.72, 0.92, n) * upperMask * smoothstep(0.98, 0.22, h);
              if (uHorizonExponent < 0.4) {
                // Thin wind-stretched clouds high above the canyon.
                vec2 streak = vec2(cUv.x - 0.6*cUv.y, cUv.y + 0.6*cUv.x);
                float high = fbm3(streak * vec2(2.4, 9.) + n * 1.9);
                cloud = max(cloud, smoothstep(0.53, 0.85, high) * upperMask * 0.43);
              }
              col = mix(col, uCloudColor, cloud * 0.62);
            }
            // Skyway-style sunlit cloud sea below the horizon
            if (h < 0.06 && uCloudDensity > 0.45) {
              vec2 lowUv = (dir.xz / (abs(h) + 0.24)) * 0.9 + vec2(uTime * 0.018, -uTime * 0.01);
              float lowN = fbm2(lowUv * 1.8);
              float lowMask = smoothstep(0.06, -0.18, h) * smoothstep(-0.75, -0.18, h);
              col = mix(col, uCloudColor * 0.92, lowN * lowMask * 0.55);
            }
          }

          // Sun disc + Mie scattering halo (uSunDir is pre-normalized on CPU)
          float sunCos = max(0.0, dot(dir, uSunDir));
          float halo = pow(sunCos, 10.0) * 0.34 + pow(sunCos, 64.0) * 0.55;
          float disc = smoothstep(0.9985, 0.9994, sunCos) * 1.65;
          col += uSunColor * (halo + disc) * uSunHaloStrength;

          if (uEclipse && sunCos > .70) {
            // A dark occulting disc with a bright photosphere and wind-blown corona.
            vec3 ray = dir - uSunDir;
            float radius = length(ray);
            vec3 radial = ray / max(radius, .0001);
            vec2 polar = vec2(dot(radial, normalize(cross(uSunDir, vec3(0.,1.,0.)))), radial.y);
            float plume = fbm3(polar * 9. + radius * 2. + uTime * .018);
            float flare = fbm2(polar * 46. + uTime * .05);
            float d = radius - .144;
            float wind = .035 + .096 * plume + .025 * flare;
            col += vec3(1.,.51,.095) * exp(-abs(d) / wind) * (.28 + .95 * plume) * smoothstep(.7,.82,sunCos);
            col = mix(vec3(.018,.064,.071) + .043 * plume * smoothstep(.06,.14,radius), col, smoothstep(-.003, .001, d));
            col += vec3(1.,.79,.32) * (1.7 * exp(-abs(d) * 170.) + .3 * exp(-abs(d) * 54.));
          }
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyMesh = new THREE.Mesh(skyGeo, this.skyMat);
    scene.add(this.skyMesh);

    // Bright TMNF-style daylight illumination
    this.hemiLight = new THREE.HemisphereLight(0x9bd0ff, 0xc98a55, 0.85);
    scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.35);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 220;
    const d = 32;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;

    scene.add(this.sunLight);
    scene.add(this.sunLight.target);
  }

  public setShadowResolution(size: number): void {
    const shadow = this.sunLight.shadow;
    if (shadow.mapSize.x === size) return;
    shadow.mapSize.set(size, size);
    shadow.map?.dispose();
    shadow.map = null;
  }

  public setBiome(biome: MapBiome = 'desert', dustveil = false, detailed = false): void {
    detailed ||= biome === 'starlight';
    this.detailed = detailed;
    this.skyMat.uniforms.uLunar.value = biome === 'starlight';
    this.skyMat.uniforms.uEclipse.value = detailed && biome === 'desert_geode';
    dustveil ||= detailed && biome === 'desert';
    this.isDustveil = dustveil;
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
    this.skyMat.uniforms.uSunDir.value.copy(dustveil ? SUN : new THREE.Vector3(65, 95, 45)).normalize();
    this.skyMat.uniforms.uHorizonExponent.value = dustveil ? .3 : .55;
    if (dustveil) {
      this.skyMat.uniforms.topColor.value.setHex(0x144cb4);
      this.skyMat.uniforms.horizonColor.value.setHex(0xacd1ff);
      this.skyMat.uniforms.uCloudDensity.value = .44;
      this.skyMat.uniforms.uPlanetStrength.value = 0;
      this.baseFogColor.setHex(0xbaabbc);
      this.fog.color.copy(this.baseFogColor);
      this.fog.density = DUSTVEIL_FOG_DENSITY;
      this.hemiLight.color.setHex(0x83aaff);
      this.hemiLight.groundColor.setHex(0xf2835b);
      this.sunLight.color.setHex(0xffdcaf);
    }
    if (detailed && !dustveil) {
      this.skyMat.uniforms.uHorizonExponent.value = .34;
      this.skyMat.uniforms.uSunDir.value.copy(SUN).normalize();
      if (biome === 'starlight') {
        const sky = this.skyMat.uniforms;
        sky.topColor.value.setHex(0x243449);
        sky.horizonColor.value.setHex(0x62798c);
        sky.uSunHaloStrength.value = .08;
        sky.uAuroraStrength.value = .11;
        sky.uSunColor.value.setHex(0xd0e5f4);
        this.baseFogColor.setHex(0x547283);
        this.hemiLight.color.setHex(0x99b7e5);
        this.hemiLight.groundColor.setHex(0x675a77);
        this.sunLight.color.setHex(0xe3e1ff);
      }
      if (biome === 'desert_geode') {
        const sky = this.skyMat.uniforms;
        sky.topColor.value.setHex(0x08838e);
        sky.horizonColor.value.setHex(0xffcf84);
        sky.bottomColor.value.setHex(0x327778);
        sky.uCloudColor.value.setHex(0xffe6aa);
        sky.uCloudDensity.value = .36;
        sky.uHorizonExponent.value = .18;
        sky.uPlanetStrength.value = 0;
        sky.uSunHaloStrength.value = 0;
        sky.uSunDir.value.set(.57, .269, -.82).normalize();
        this.baseFogColor.setHex(0xc3b680);
        this.hemiLight.color.setHex(0xa6e5ff);
        this.hemiLight.groundColor.setHex(0xe19747);
        this.sunLight.color.setHex(0xffe4ad);
      }
      if (biome === 'badlands' || biome === 'skyway') {
        this.skyMat.uniforms.topColor.value.setHex(biome === 'skyway' ? 0x174cba : 0x306685);
        this.skyMat.uniforms.horizonColor.value.setHex(biome === 'skyway' ? 0xc3eeff : 0xffc899);
        this.baseFogColor.setHex(biome === 'skyway' ? 0xb6cbe6 : 0xd79c81);
        this.skyMat.uniforms.uCloudColor.value.setHex(0xffe6d3);
        this.hemiLight.color.setHex(0x9abaff);
        this.hemiLight.groundColor.setHex(0xec8856);
        this.sunLight.color.setHex(0xffdfb6);
      }
    }
    this.scene.environmentIntensity = lighting.envIntensity;
  }

  public update(podPos: THREE.Vector3, inCave = false, elapsedTime = 0, _dt = 0.016): void {
    // Smoothly darken ambient, sun, environment, and fog inside caves so engines stand out
    const targetBlend = inCave ? 1 : 0;
    this.caveBlend += (targetBlend - this.caveBlend) * (this.isDustveil ? 1 - Math.exp(-7 * _dt) : .12);
    const cfg = BIOME_ATMOSPHERES[this.currentBiome] ?? BIOME_ATMOSPHERES.desert;
    const lighting = BIOME_LIGHTING[this.currentBiome] ?? BIOME_LIGHTING.desert;
    this.hemiLight.intensity = THREE.MathUtils.lerp(this.isDustveil ? .92 : lighting.hemiIntensity, this.isDustveil ? .49 : .22, this.caveBlend);
    this.sunLight.intensity = THREE.MathUtils.lerp(this.isDustveil ? 3.3 : lighting.sunIntensity, 0.18, this.caveBlend);
    this.scene.environmentIntensity = THREE.MathUtils.lerp(this.isDustveil ? .35 : lighting.envIntensity, 0.24, this.caveBlend);
    this.fog.color.copy(this.baseFogColor).lerp(this.caveFogColor, this.caveBlend * (this.isDustveil ? .46 : 1));
    this.fog.density = this.isDustveil
      ? THREE.MathUtils.lerp(DUSTVEIL_FOG_DENSITY, .004, this.caveBlend)
      : THREE.MathUtils.lerp(cfg.fogDensity, 0.0014, this.caveBlend);

    if (this.detailed && !this.isDustveil) {
      const night = this.currentBiome === 'starlight' || this.currentBiome === 'volcanic';
      this.sunLight.intensity = THREE.MathUtils.lerp(night ? 1.65 : 3.15, .18, this.caveBlend);
      this.hemiLight.intensity = THREE.MathUtils.lerp(night ? .64 : .93, .3, this.caveBlend);
      this.scene.environmentIntensity = night ? .24 : .36;
      this.fog.density = THREE.MathUtils.lerp(.00156, .004, this.caveBlend);
    }
    this.skyMat.uniforms.uTime.value = elapsedTime;
    // Keep sky dome centered on pod
    this.skyMesh.position.set(podPos.x, 0, podPos.z);

    // Snap shadow frustum to 0.25m world increments to eliminate shadow swimming
    const snap = 0.25;
    const sx = Math.round(podPos.x / snap) * snap;
    const sy = Math.round(podPos.y / snap) * snap;
    const sz = Math.round(podPos.z / snap) * snap;

    this.sunLight.target.position.set(sx, sy, sz);
    if (this.isDustveil || this.detailed) this.sunLight.position.copy(this.sunLight.target.position).add(SUN);
    else this.sunLight.position.set(sx + 65, sy + 95, sz + 45);
    this.sunLight.target.updateMatrixWorld();
  }

  public dispose(): void {
    this.skyMesh.geometry.dispose();
    this.skyMat.dispose();
    this.pmremTarget.dispose();
  }
}
