import * as THREE from 'three';
import type { MapBiome } from '../types';
import { BIOME_PALETTES } from './BiomeTextures';

interface BiomeParticleConfig {
  color: number;
  emissiveBoost: number;
  drift: [number, number, number];
  swirlAmp: number;
  pointSize: number;
  opacity: number;
  twinkle: number;
}

const PARTICLE_CONFIGS: Record<MapBiome, BiomeParticleConfig> = {
  desert: {
    color: BIOME_PALETTES.desert.particleColor,
    emissiveBoost: 1.0,
    drift: [5.5, -0.35, 3.2],
    swirlAmp: 1.2,
    pointSize: 3.2,
    opacity: 0.42,
    twinkle: 0.15,
  },
  volcanic: {
    color: BIOME_PALETTES.volcanic.particleColor,
    emissiveBoost: 1.55,
    drift: [1.8, 4.6, -1.4],
    swirlAmp: 2.1,
    pointSize: 4.4,
    opacity: 0.85,
    twinkle: 0.65,
  },
  glacier: {
    color: BIOME_PALETTES.glacier.particleColor,
    emissiveBoost: 1.05,
    drift: [2.4, -3.1, 1.9],
    swirlAmp: 2.4,
    pointSize: 4.0,
    opacity: 0.65,
    twinkle: 0.3,
  },
  skyway: {
    color: BIOME_PALETTES.skyway.particleColor,
    emissiveBoost: 1.22,
    drift: [3.2, 0.6, -2.5],
    swirlAmp: 1.4,
    pointSize: 3.6,
    opacity: 0.5,
    twinkle: 0.5,
  },
  desert_geode: {
    color: BIOME_PALETTES.desert_geode.particleColor,
    emissiveBoost: 1.28,
    drift: [4.2, 0.5, 2.6],
    swirlAmp: 1.6,
    pointSize: 3.6,
    opacity: 0.55,
    twinkle: 0.55,
  },
  badlands: {
    color: BIOME_PALETTES.badlands.particleColor,
    emissiveBoost: 1.2,
    drift: [-2.1, 1.3, 2.8],
    swirlAmp: 1.9,
    pointSize: 4.2,
    opacity: 0.48,
    twinkle: 0.4,
  },
  starlight: {
    color: BIOME_PALETTES.starlight.particleColor,
    emissiveBoost: 1.38,
    drift: [0.9, 0.45, -1.1],
    swirlAmp: 1.3,
    pointSize: 4.0,
    opacity: 0.72,
    twinkle: 0.85,
  },
};

export class BiomeAtmosphereParticles {
  public readonly points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;
  private targetOpacity = 0.45;
  private currentOpacity = 0.45;

  constructor(count = 240) {
    const offsets = new Float32Array(count * 3);
    const seeds = new Float32Array(count * 2);

    let seed = 8821;
    const rand = (): number => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < count; i++) {
      offsets[i * 3] = rand() * 96;
      offsets[i * 3 + 1] = rand() * 36;
      offsets[i * 3 + 2] = rand() * 96;
      seeds[i * 2] = rand();
      seeds[i * 2 + 1] = 0.6 + rand() * 0.9;
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(offsets, 3));
    this.geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 2));

    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uPodPos: { value: new THREE.Vector3() },
        uTime: { value: 0 },
        uDrift: { value: new THREE.Vector3(4, 0, 2) },
        uSwirlAmp: { value: 1.4 },
        uColor: { value: new THREE.Color(0xf6c989) },
        uEmissiveBoost: { value: 1.0 },
        uPointSize: { value: 3.4 },
        uOpacity: { value: 0.45 },
        uTwinkle: { value: 0.25 },
      },
      vertexShader: `
        attribute vec2 aSeed;
        uniform vec3 uPodPos;
        uniform float uTime;
        uniform vec3 uDrift;
        uniform float uSwirlAmp;
        uniform float uPointSize;
        varying float vAlpha;
        varying float vSeed;

        void main() {
          vec3 boxSize = vec3(96.0, 36.0, 96.0);
          vec3 halfBox = boxSize * 0.5;

          vec3 swirl = vec3(
            sin(uTime * 0.9 + aSeed.x * 6.2831),
            cos(uTime * 1.15 + aSeed.x * 12.566),
            cos(uTime * 0.8 + aSeed.x * 9.424)
          ) * uSwirlAmp;

          vec3 moved = position + uDrift * (uTime * aSeed.y) + swirl;
          // Wrap cleanly into [-halfBox, +halfBox] around the pod
          vec3 rel = mod(moved - uPodPos + halfBox, boxSize) - halfBox;
          vec3 worldPos = uPodPos + rel;

          // Smooth fade near volume edges so wrapped particles never pop
          vec3 edgeDist = halfBox - abs(rel);
          float edgeFade = smoothstep(0.0, 10.0, min(edgeDist.x, min(edgeDist.y, edgeDist.z)));

          vec4 mvPosition = modelViewMatrix * vec4(worldPos, 1.0);
          float dist = max(1.0, -mvPosition.z);
          vAlpha = edgeFade * smoothstep(2.0, 8.0, dist);
          vSeed = aSeed.x;

          gl_PointSize = clamp((uPointSize * aSeed.y * 140.0) / dist, 1.5, 16.0);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uEmissiveBoost;
        uniform float uOpacity;
        uniform float uTime;
        uniform float uTwinkle;
        varying float vAlpha;
        varying float vSeed;

        void main() {
          vec2 uv = gl_PointCoord - vec2(0.5);
          float r2 = dot(uv, uv);
          if (r2 > 0.25) discard;
          float soft = pow(max(0.0, 1.0 - r2 * 4.0), 1.6);
          float twinkle = mix(1.0, 0.55 + 0.45 * sin(uTime * 4.2 + vSeed * 40.0), uTwinkle);
          float alpha = soft * vAlpha * uOpacity * twinkle;
          gl_FragColor = vec4(uColor * uEmissiveBoost, alpha);
        }
      `,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.points.matrixAutoUpdate = false;
    this.setBiome('desert');
  }

  public setBiome(biome: MapBiome): void {
    const cfg = PARTICLE_CONFIGS[biome] ?? PARTICLE_CONFIGS.desert;
    this.material.uniforms.uColor.value.setHex(cfg.color);
    this.material.uniforms.uEmissiveBoost.value = cfg.emissiveBoost;
    this.material.uniforms.uDrift.value.set(cfg.drift[0], cfg.drift[1], cfg.drift[2]);
    this.material.uniforms.uSwirlAmp.value = cfg.swirlAmp;
    this.material.uniforms.uPointSize.value = cfg.pointSize;
    this.material.uniforms.uTwinkle.value = cfg.twinkle;
    this.targetOpacity = cfg.opacity;
    this.currentOpacity = cfg.opacity;
    this.material.uniforms.uOpacity.value = cfg.opacity;
  }

  public update(podPos: THREE.Vector3, elapsedTime: number, dt: number, inCave: boolean): void {
    this.material.uniforms.uPodPos.value.copy(podPos);
    this.material.uniforms.uTime.value = elapsedTime;
    const desired = inCave ? this.targetOpacity * 0.14 : this.targetOpacity;
    const alphaStep = Math.min(1, dt * 6);
    this.currentOpacity += (desired - this.currentOpacity) * alphaStep;
    this.material.uniforms.uOpacity.value = this.currentOpacity;
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
