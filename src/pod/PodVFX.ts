import * as THREE from 'three';
import type { MapBiome, PodTelemetry, TrackFeature } from '../types';
import { BIOME_PALETTES } from '../world/BiomeTextures';
import { getBiomeSurfaceIrradiance } from '../world/EnvironmentSetup';
import { getHullMalfunctionTier } from './PodConfig';

export interface SurfaceSampleContext {
  feature: TrackFeature;
  lateralOffset: number;
  canyonWidth: number;
  distance: number;
}

export interface SurfaceDebrisProfile {
  dustMultiplier: number;
  scaleMultiplier: number;
  waterSpray: boolean;
}

const BIOME_DEBRIS_BASE: Record<MapBiome, number> = {
  desert: 1.0,
  desert_geode: 0.95,
  badlands: 0.9,
  volcanic: 0.78,
  starlight: 0.72,
  glacier: 0.65,
  skyway: 0.38,
};

function computeEngineGroundProximity(engClearance: number): number {
  const maxH = 3.25;
  const hoverRef = 1.8;
  if (engClearance >= maxH) return 0;
  const norm = Math.max(0, (maxH - engClearance) / (maxH - hoverRef));
  return Math.min(1.65, Math.pow(norm, 1.35));
}

export function computeSurfaceDebrisProfile(
  biome: MapBiome,
  ctx?: SurfaceSampleContext
): SurfaceDebrisProfile {
  const biomeBase = BIOME_DEBRIS_BASE[biome] ?? 1.0;
  if (!ctx) {
    return { dustMultiplier: biomeBase, scaleMultiplier: 1.0, waterSpray: false };
  }

  const { feature, lateralOffset, canyonWidth, distance } = ctx;
  const halfW = Math.max(1, canyonWidth * 0.5);
  const uFloor = Math.min(1, Math.abs(lateralOffset) / halfW);

  switch (feature) {
    case 'void_gap':
      return { dustMultiplier: 0, scaleMultiplier: 0, waterSpray: false };
    case 'bridge_deck':
      return { dustMultiplier: 0.04, scaleMultiplier: 0.6, waterSpray: false };
    case 'spiral_helix':
      return { dustMultiplier: 0.06, scaleMultiplier: 0.62, waterSpray: false };
    case 'wallride_bowl':
      return { dustMultiplier: 0.12, scaleMultiplier: 0.68, waterSpray: false };
    case 'crumbling_bridge':
      return { dustMultiplier: 0.22, scaleMultiplier: 0.72, waterSpray: false };

    case 'off_camber':
      return { dustMultiplier: 0.28 * (0.5 + 0.5 * biomeBase), scaleMultiplier: 0.78, waterSpray: false };
    case 'half_pipe':
      return { dustMultiplier: 0.35 * (0.5 + 0.5 * biomeBase), scaleMultiplier: 0.8, waterSpray: false };
    case 'cliff_drop':
      return { dustMultiplier: 0.4 * (0.5 + 0.5 * biomeBase), scaleMultiplier: 0.82, waterSpray: false };
    case 'tabletop_jump':
      return { dustMultiplier: 0.42 * (0.5 + 0.5 * biomeBase), scaleMultiplier: 0.82, waterSpray: false };
    case 'stepped_cascade':
      return { dustMultiplier: 0.45 * (0.5 + 0.5 * biomeBase), scaleMultiplier: 0.84, waterSpray: false };
    case 'jump_lip':
      return { dustMultiplier: 0.48 * (0.5 + 0.5 * biomeBase), scaleMultiplier: 0.85, waterSpray: false };
    case 'cave':
    case 'stalactite_corridor':
      return { dustMultiplier: 0.52 * (0.5 + 0.5 * biomeBase), scaleMultiplier: 0.86, waterSpray: false };
    case 'crosswind_zone':
      return { dustMultiplier: 0.55 * (0.5 + 0.5 * biomeBase), scaleMultiplier: 0.88, waterSpray: false };

    case 'sand_dunes':
      return { dustMultiplier: 1.35 * Math.max(0.75, biomeBase), scaleMultiplier: 1.12, waterSpray: false };
    case 'whoops_section':
      return { dustMultiplier: 1.25 * Math.max(0.75, biomeBase), scaleMultiplier: 1.08, waterSpray: false };
    case 'rough_scree':
      return { dustMultiplier: 1.2 * Math.max(0.75, biomeBase), scaleMultiplier: 1.05, waterSpray: false };
    case 'debris_field':
      return { dustMultiplier: 1.15 * Math.max(0.75, biomeBase), scaleMultiplier: 1.05, waterSpray: false };

    case 'asymmetric_fork':
      return lateralOffset < -3.5
        ? { dustMultiplier: 0.06, scaleMultiplier: 0.62, waterSpray: false }
        : { dustMultiplier: 1.0 * biomeBase, scaleMultiplier: 1.0, waterSpray: false };

    case 'silt_trench': {
      const ribbonCenter = Math.sin(distance * 0.045) * halfW * 0.42;
      return Math.abs(lateralOffset - ribbonCenter) <= 4.8
        ? { dustMultiplier: 0.35, scaleMultiplier: 0.75, waterSpray: false }
        : { dustMultiplier: 1.3, scaleMultiplier: 1.1, waterSpray: false };
    }

    case 'hazard_pit':
      return uFloor < 0.42
        ? { dustMultiplier: 0.15, scaleMultiplier: 0.7, waterSpray: false }
        : { dustMultiplier: 0.45, scaleMultiplier: 0.8, waterSpray: false };

    case 'water_ford':
      return { dustMultiplier: 0.08, scaleMultiplier: 0.65, waterSpray: true };

    case 'double_apex':
    case 'funnel_squeeze':
    case 'split_terrace':
      return { dustMultiplier: 0.85 * biomeBase, scaleMultiplier: 0.94, waterSpray: false };

    case 'landing_slope':
    case 'finish_basin':
    case 'rock_arch_sequence':
    case 'ridge_split':
    case 'half_rock_left':
    case 'half_rock_right':
      return { dustMultiplier: 0.95 * biomeBase, scaleMultiplier: 0.98, waterSpray: false };

    case 'normal':
    case 'chasm_floor':
    case 'pillar_slalom':
    default:
      return { dustMultiplier: 1.0 * biomeBase, scaleMultiplier: 1.0, waterSpray: false };
  }
}

const SURF_DUNE_CREST = new THREE.Color(0xc99c55);
const SURF_DUNE_TROUGH = new THREE.Color(0x9e672b);
const SURF_BRIDGE_DECK = new THREE.Color(0x475569);
const SURF_SCREE_DARK = new THREE.Color(0x5c4738);
const SURF_RIDGE_SPINE = new THREE.Color(0x8c3b2b);
const SURF_CLIFF_RIM = new THREE.Color(0xd97706);
const SURF_HAZARD_LEDGE = new THREE.Color(0x292524);
const SURF_HAZARD_LAVA = new THREE.Color(0xff4500);
const SURF_HAZARD_ACID = new THREE.Color(0x84cc16);
const SURF_WATER_BED = new THREE.Color(0x0e7490);
const SURF_WATER_EDGE = new THREE.Color(0x67e8f9);
const SURF_SILT_BOG = new THREE.Color(0x6b4f2c);
const _tmpColB = new THREE.Color();

function computeSurfaceBaseColor(
  biome: MapBiome,
  ctx: SurfaceSampleContext | undefined,
  target: THREE.Color
): THREE.Color {
  const pal = BIOME_PALETTES[biome] ?? BIOME_PALETTES.desert;
  if (!ctx) {
    return target.setHex(pal.groove).lerp(_tmpColB.setHex(pal.dirtEdge), 0.32);
  }

  const halfW = Math.max(1, ctx.canyonWidth * 0.5);
  const uFloor = Math.min(1, Math.abs(ctx.lateralOffset) / halfW);

  switch (ctx.feature) {
    case 'sand_dunes':
    case 'whoops_section':
      target.copy(SURF_DUNE_TROUGH).lerp(SURF_DUNE_CREST, 0.55);
      break;
    case 'rough_scree':
      target.copy(SURF_SCREE_DARK).lerp(_tmpColB.setHex(pal.dirtEdge), 0.35);
      break;
    case 'debris_field':
      target
        .setHex(pal.groove)
        .lerp(_tmpColB.setHex(pal.dirtEdge), 0.45)
        .lerp(SURF_SCREE_DARK, 0.28);
      break;
    case 'bridge_deck':
    case 'spiral_helix':
    case 'crumbling_bridge':
      target.copy(SURF_BRIDGE_DECK);
      break;
    case 'wallride_bowl':
      target.copy(SURF_BRIDGE_DECK).lerp(_tmpColB.setHex(pal.dirtEdge), uFloor);
      break;
    case 'off_camber':
      target.copy(SURF_BRIDGE_DECK).lerp(_tmpColB.setHex(pal.dirtEdge), uFloor * 0.45);
      break;
    case 'asymmetric_fork':
      if (ctx.lateralOffset < -3.5) {
        target.copy(SURF_BRIDGE_DECK);
      } else {
        target.setHex(pal.groove).lerp(_tmpColB.setHex(pal.dirtEdge), uFloor);
      }
      break;
    case 'silt_trench': {
      const ribbonCenter = Math.sin(ctx.distance * 0.045) * halfW * 0.42;
      if (Math.abs(ctx.lateralOffset - ribbonCenter) <= 4.8) {
        target.setHex(pal.sandstone).lerp(SURF_CLIFF_RIM, 0.22);
      } else {
        target.copy(SURF_SILT_BOG).lerp(_tmpColB.setHex(pal.dirtEdge), 0.18);
      }
      break;
    }
    case 'cliff_drop':
    case 'stepped_cascade':
    case 'tabletop_jump':
      target.setHex(pal.sandstone).lerp(_tmpColB.setHex(pal.groove), 0.35);
      break;
    case 'half_pipe':
      target.setHex(pal.groove).lerp(_tmpColB.setHex(pal.sandstone), Math.pow(uFloor, 1.4));
      break;
    case 'hazard_pit':
      if (uFloor < 0.42) {
        target
          .copy(SURF_HAZARD_LEDGE)
          .lerp(biome === 'badlands' || biome === 'starlight' ? SURF_HAZARD_ACID : SURF_HAZARD_LAVA, 0.26);
      } else {
        target.copy(SURF_HAZARD_LEDGE).lerp(_tmpColB.setHex(pal.sandstone), (uFloor - 0.42) / 0.58);
      }
      break;
    case 'water_ford':
      target.copy(SURF_WATER_BED).lerp(SURF_WATER_EDGE, 0.35);
      break;
    case 'ridge_split':
      target.setHex(pal.groove).lerp(_tmpColB.setHex(pal.dirtEdge), uFloor);
      if (uFloor < 0.34) {
        target.lerp(SURF_RIDGE_SPINE, (1 - uFloor / 0.34) * 0.65);
      }
      break;
    case 'split_terrace':
      if (ctx.lateralOffset < 0) {
        target.setHex(pal.dirtEdge);
      } else {
        target.setHex(pal.groove).lerp(_tmpColB.setHex(pal.dirtEdge), uFloor * 0.5);
      }
      break;
    default:
      target.setHex(pal.groove).lerp(_tmpColB.setHex(pal.dirtEdge), Math.pow(uFloor, 1.3));
      break;
  }

  return target;
}

interface Particle {
  active: boolean;
  age: number;
  life: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  scale: number;
}

const DUST_COUNT = 720;
const SPARK_COUNT = 180;
const FLAME_COUNT = 220;
const SMOKE_COUNT = 260;
const COOLANT_COUNT = 280;

export class PodVFX {
  public readonly group = new THREE.Group();

  private readonly dustMesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly dustCenterScaleAttr: THREE.InstancedBufferAttribute;
  private readonly dustRotAlphaAttr: THREE.InstancedBufferAttribute;
  private readonly dustColorAttr: THREE.InstancedBufferAttribute;
  private readonly dustPool: Particle[] = [];
  private dustCursor = 0;
  private dustSpawnAccumLeft = 0;
  private dustSpawnAccumRight = 0;
  private dustLightScale = 1.0;

  private readonly sparkMesh: THREE.InstancedMesh;
  private readonly sparkPool: Particle[] = [];
  private sparkCursor = 0;

  private readonly flameMesh: THREE.InstancedMesh;
  private readonly flamePool: Particle[] = [];
  private flameCursor = 0;
  private flameAccumLeft = 0;
  private flameAccumRight = 0;

  private readonly smokeMesh: THREE.InstancedMesh;
  private readonly smokePool: Particle[] = [];
  private smokeCursor = 0;
  private smokeAccumLeft = 0;
  private smokeAccumRight = 0;

  private readonly coolantMesh: THREE.InstancedMesh;
  private readonly coolantPool: Particle[] = [];
  private coolantCursor = 0;
  private coolantAccum = 0;
  private waterSprayAccumLeft = 0;
  private waterSprayAccumRight = 0;
  private nitroSparkAccum = 0;
  private currentBiome: MapBiome = 'desert';

  private readonly shockRing: THREE.Mesh;
  private shockAge = -1;
  private readonly blastRing: THREE.Mesh;
  private blastAge = -1;
  private wreckFlameAccum = 0;
  private wreckSmokeAccum = 0;
  private overloadSparkAccum = 0;
  private malfunctionSmokeAccum = 0;
  private malfunctionSparkAccum = 0;
  private malfunctionBackfireAccum = 0;

  private readonly dummy = new THREE.Object3D();
  private readonly tmpRight = new THREE.Vector3();
  private readonly tmpSparkPos = new THREE.Vector3();
  private readonly tmpFlameColor = new THREE.Color();
  private readonly tmpDustColor = new THREE.Color();
  private readonly tmpDustPrimary = new THREE.Color();
  private readonly tmpSurfaceColor = new THREE.Color();
  private readonly biomeIrradiance = new THREE.Color(1, 1, 1);
  private dustColorDirty = false;
  private readonly prevPodPos = new THREE.Vector3();
  private prevGroundY = 0;
  private hasPrevPodPos = false;
  private readonly flameHotColor = new THREE.Color(0xffee66);
  private readonly flameMidColor = new THREE.Color(0xff5500);
  private readonly flameCoolColor = new THREE.Color(0x991100);

  constructor() {
    const basePlane = new THREE.PlaneGeometry(2, 2);
    const dustGeo = new THREE.InstancedBufferGeometry();
    dustGeo.index = basePlane.index;
    dustGeo.attributes.position = basePlane.attributes.position;
    dustGeo.instanceCount = DUST_COUNT;
    basePlane.dispose();

    const centerScaleArr = new Float32Array(DUST_COUNT * 4);
    const rotAlphaArr = new Float32Array(DUST_COUNT * 2);
    const colorArr = new Float32Array(DUST_COUNT * 3);
    this.dustCenterScaleAttr = new THREE.InstancedBufferAttribute(centerScaleArr, 4);
    this.dustCenterScaleAttr.setUsage(THREE.DynamicDrawUsage);
    this.dustRotAlphaAttr = new THREE.InstancedBufferAttribute(rotAlphaArr, 2);
    this.dustRotAlphaAttr.setUsage(THREE.DynamicDrawUsage);
    this.dustColorAttr = new THREE.InstancedBufferAttribute(colorArr, 3);
    this.dustColorAttr.setUsage(THREE.DynamicDrawUsage);
    dustGeo.setAttribute('aCenterScale', this.dustCenterScaleAttr);
    dustGeo.setAttribute('aRotAlpha', this.dustRotAlphaAttr);
    dustGeo.setAttribute('aColor', this.dustColorAttr);

    const dustMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      uniforms: {
        uOpacity: { value: 0.5 },
        uLightScale: { value: 1.0 },
      },
      vertexShader: `
        attribute vec4 aCenterScale;
        attribute vec2 aRotAlpha;
        attribute vec3 aColor;
        varying vec2 vLocal;
        varying float vScreenY;
        varying float vAlpha;
        varying vec3 vColor;

        void main() {
          float radius = aCenterScale.w;
          float alpha = aRotAlpha.y;
          if (radius <= 0.0001 || alpha <= 0.001) {
            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
            vLocal = vec2(0.0);
            vScreenY = 0.0;
            vAlpha = 0.0;
            vColor = vec3(0.0);
            return;
          }
          float c = cos(aRotAlpha.x);
          float s = sin(aRotAlpha.x);
          vec2 rotPos = vec2(
            position.x * c - position.y * s,
            position.x * s + position.y * c
          );
          vec4 mvCenter = modelViewMatrix * vec4(aCenterScale.xyz, 1.0);
          float camDist = max(0.0, -mvCenter.z);
          mvCenter.xy += rotPos * radius;
          vLocal = position.xy;
          vScreenY = rotPos.y;
          vAlpha = alpha * smoothstep(1.4, 5.2, camDist);
          vColor = aColor;
          gl_Position = projectionMatrix * mvCenter;
        }
      `,
      fragmentShader: `
        uniform float uOpacity;
        uniform float uLightScale;
        varying vec2 vLocal;
        varying float vScreenY;
        varying float vAlpha;
        varying vec3 vColor;

        void main() {
          vec2 p = vLocal;
          float lobe = 0.13 * sin(p.x * 3.8 + p.y * 2.9) * cos(p.y * 4.1 - p.x * 3.3)
                     + 0.06 * sin(p.x * 7.8 - p.y * 6.4);
          float dist = length(p) + lobe;
          if (dist >= 0.98) discard;
          float softCloud = smoothstep(0.98, 0.30, dist);
          softCloud = pow(softCloud, 1.32);
          float wisp = 0.80 + 0.20 * (0.5 + 0.5 * sin(p.x * 5.2 + p.y * 3.6) * cos(p.y * 5.5 - p.x * 3.9));
          float alpha = softCloud * wisp * vAlpha * uOpacity;
          if (alpha <= 0.002) discard;
          float shade = mix(0.90, 1.12, vScreenY * 0.5 + 0.5) * uLightScale;
          gl_FragColor = vec4(vColor * shade, alpha);
        }
      `,
    });

    this.dustMesh = new THREE.Mesh(dustGeo, dustMat);
    this.dustMesh.frustumCulled = false;
    this.dustMesh.matrixAutoUpdate = false;
    this.group.add(this.dustMesh);

    for (let i = 0; i < DUST_COUNT; i++) {
      this.dustPool.push({
        active: false,
        age: 0,
        life: 0.6,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        scale: 1,
      });
    }
    this.setBiomeDustColor('desert');

    const sparkGeo = new THREE.BoxGeometry(0.1, 0.1, 0.45);
    const sparkMat = new THREE.MeshBasicMaterial({
      color: 0xffaa33,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    this.sparkMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, SPARK_COUNT);
    this.sparkMesh.frustumCulled = false;
    this.group.add(this.sparkMesh);

    for (let i = 0; i < SPARK_COUNT; i++) {
      this.sparkPool.push({
        active: false,
        age: 0,
        life: 0.45,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        scale: 1,
      });
      this.dummy.scale.set(0, 0, 0);
      this.dummy.updateMatrix();
      this.sparkMesh.setMatrixAt(i, this.dummy.matrix);
    }

    const flameGeo = new THREE.DodecahedronGeometry(0.32, 0);
    const flameMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    this.flameMesh = new THREE.InstancedMesh(flameGeo, flameMat, FLAME_COUNT);
    this.flameMesh.frustumCulled = false;
    this.group.add(this.flameMesh);

    for (let i = 0; i < FLAME_COUNT; i++) {
      this.flamePool.push({
        active: false,
        age: 0,
        life: 0.35,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        scale: 1,
      });
      this.dummy.scale.set(0, 0, 0);
      this.dummy.updateMatrix();
      this.flameMesh.setMatrixAt(i, this.dummy.matrix);
      this.flameMesh.setColorAt(i, this.flameHotColor);
    }

    const smokeGeo = new THREE.DodecahedronGeometry(0.42, 0);
    const smokeMat = new THREE.MeshBasicMaterial({
      color: 0x383d46,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    this.smokeMesh = new THREE.InstancedMesh(smokeGeo, smokeMat, SMOKE_COUNT);
    this.smokeMesh.frustumCulled = false;
    this.group.add(this.smokeMesh);

    for (let i = 0; i < SMOKE_COUNT; i++) {
      this.smokePool.push({
        active: false,
        age: 0,
        life: 0.7,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        scale: 1,
      });
      this.dummy.scale.set(0, 0, 0);
      this.dummy.updateMatrix();
      this.smokeMesh.setMatrixAt(i, this.dummy.matrix);
    }

    // Icy cyan cryo-coolant vapor mist
    const coolantGeo = new THREE.DodecahedronGeometry(0.36, 0);
    const coolantMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    this.coolantMesh = new THREE.InstancedMesh(coolantGeo, coolantMat, COOLANT_COUNT);
    this.coolantMesh.frustumCulled = false;
    this.group.add(this.coolantMesh);

    for (let i = 0; i < COOLANT_COUNT; i++) {
      this.coolantPool.push({
        active: false,
        age: 0,
        life: 0.5,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        scale: 1,
      });
      this.dummy.scale.set(0, 0, 0);
      this.dummy.updateMatrix();
      this.coolantMesh.setMatrixAt(i, this.dummy.matrix);
    }

    // Cyan landing shockwave ring
    const ringGeo = new THREE.RingGeometry(1.4, 2.3, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.shockRing = new THREE.Mesh(ringGeo, ringMat);
    this.shockRing.visible = false;
    this.group.add(this.shockRing);

    // Fiery orange-amber RUD shockwave ring
    const blastGeo = new THREE.RingGeometry(1.1, 2.5, 36);
    blastGeo.rotateX(-Math.PI / 2);
    const blastMat = new THREE.MeshBasicMaterial({
      color: 0xff6b1a,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.blastRing = new THREE.Mesh(blastGeo, blastMat);
    this.blastRing.visible = false;
    this.group.add(this.blastRing);
  }

  private computeDustLinearColor(
    surfaceCtx: SurfaceSampleContext | undefined,
    outColor: THREE.Color
  ): THREE.Color {
    computeSurfaceBaseColor(this.currentBiome, surfaceCtx, this.tmpSurfaceColor);
    const texAvg = 0.8;
    const avgE = (this.biomeIrradiance.r + this.biomeIrradiance.g + this.biomeIrradiance.b) / 3;
    const fresnel = avgE * 0.018;
    const litR = this.tmpSurfaceColor.r * texAvg * this.biomeIrradiance.r + fresnel;
    const litG = this.tmpSurfaceColor.g * texAvg * this.biomeIrradiance.g + fresnel;
    const litB = this.tmpSurfaceColor.b * texAvg * this.biomeIrradiance.b + fresnel;
    outColor.setRGB(
      Math.min(1.24, litR * 1.55 + this.biomeIrradiance.r * 0.028),
      Math.min(1.24, litG * 1.55 + this.biomeIrradiance.g * 0.028),
      Math.min(1.24, litB * 1.55 + this.biomeIrradiance.b * 0.028)
    );
    return outColor;
  }

  public setBiomeDustColor(biome: MapBiome): void {
    this.currentBiome = biome;
    getBiomeSurfaceIrradiance(biome, this.biomeIrradiance);
    this.computeDustLinearColor(undefined, this.tmpDustPrimary);

    const colArr = this.dustColorAttr.array as Float32Array;
    for (let i = 0; i < DUST_COUNT; i++) {
      // Gentle +-6% tonal mix matching the lit biome surface
      const tone = 0.94 + ((i * 37) % 13) * 0.01;
      this.tmpDustColor.copy(this.tmpDustPrimary).multiplyScalar(tone);
      const i3 = i * 3;
      colArr[i3] = this.tmpDustColor.r;
      colArr[i3 + 1] = this.tmpDustColor.g;
      colArr[i3 + 2] = this.tmpDustColor.b;
    }
    this.dustColorAttr.needsUpdate = true;
    this.dustColorDirty = false;
  }

  public triggerShockwave(pos: THREE.Vector3, groundY: number): void {
    this.shockRing.position.set(pos.x, groundY + 0.25, pos.z);
    this.shockRing.scale.set(1, 1, 1);
    this.shockRing.visible = true;
    this.shockAge = 0;
  }

  public triggerSparks(pos: THREE.Vector3, count = 24, baseVel?: THREE.Vector3, speedScale = 1): void {
    const vx = baseVel ? baseVel.x * 0.45 : 0;
    const vy = baseVel ? baseVel.y * 0.35 : 0;
    const vz = baseVel ? baseVel.z * 0.45 : 0;
    for (let i = 0; i < count; i++) {
      const p = this.sparkPool[this.sparkCursor];
      this.sparkCursor = (this.sparkCursor + 1) % SPARK_COUNT;
      p.active = true;
      p.age = 0;
      p.life = 0.32 + Math.random() * 0.34;
      p.pos.copy(pos);
      p.vel.set(
        vx + (Math.random() - 0.5) * 26 * speedScale,
        vy + (4 + Math.random() * 15) * speedScale,
        vz + (Math.random() - 0.5) * 26 * speedScale
      );
      p.scale = (0.8 + Math.random() * 0.9) * Math.min(1.5, 0.75 + speedScale * 0.3);
    }
  }

  public triggerExplosionBurst(
    pos: THREE.Vector3,
    baseVel: THREE.Vector3,
    groundY: number,
    intensity = 1.0,
    emitCoolant = false
  ): void {
    // Fiery blast shockwave
    this.blastRing.position.set(pos.x, Math.max(groundY + 0.35, pos.y - 0.3), pos.z);
    this.blastRing.scale.set(1, 1, 1);
    this.blastRing.visible = true;
    this.blastAge = 0;

    // Dense fireball core
    const flameCount = Math.min(90, Math.round(48 * intensity));
    for (let i = 0; i < flameCount; i++) {
      const p = this.flamePool[this.flameCursor];
      this.flameCursor = (this.flameCursor + 1) % FLAME_COUNT;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const spd = (4 + Math.random() * 18) * intensity;
      p.active = true;
      p.age = 0;
      p.life = 0.38 + Math.random() * 0.48;
      p.pos.set(
        pos.x + (Math.random() - 0.5) * 1.8,
        pos.y + (Math.random() - 0.5) * 1.2,
        pos.z + (Math.random() - 0.5) * 1.8
      );
      p.vel.set(
        baseVel.x * 0.55 + Math.sin(phi) * Math.cos(theta) * spd,
        baseVel.y * 0.45 + Math.abs(Math.cos(phi)) * spd * 0.9 + 3.5,
        baseVel.z * 0.55 + Math.sin(phi) * Math.sin(theta) * spd
      );
      p.scale = (1.35 + Math.random() * 1.6) * Math.min(1.6, 0.8 + intensity * 0.35);
    }

    // Thick billowing dark smoke cloud
    const smokeCount = Math.min(90, Math.round(52 * intensity));
    for (let i = 0; i < smokeCount; i++) {
      const p = this.smokePool[this.smokeCursor];
      this.smokeCursor = (this.smokeCursor + 1) % SMOKE_COUNT;
      const theta = Math.random() * Math.PI * 2;
      const rSpd = (3 + Math.random() * 13) * intensity;
      p.active = true;
      p.age = 0;
      p.life = 0.85 + Math.random() * 1.15;
      p.pos.set(
        pos.x + (Math.random() - 0.5) * 2.2,
        pos.y + (Math.random() - 0.4) * 1.4,
        pos.z + (Math.random() - 0.5) * 2.2
      );
      p.vel.set(
        baseVel.x * 0.48 + Math.cos(theta) * rSpd,
        baseVel.y * 0.35 + 3.5 + Math.random() * 7.5,
        baseVel.z * 0.48 + Math.sin(theta) * rSpd
      );
      p.scale = (1.2 + Math.random() * 1.5) * Math.min(1.6, 0.85 + intensity * 0.3);
    }

    // High-energy spark shower
    this.triggerSparks(pos, Math.round(56 * intensity), baseVel, 1.35);

    // Ruptured cryo-coolant tank vapor burst if Cooled Engines equipped
    if (emitCoolant) {
      for (let i = 0; i < 48; i++) {
        const p = this.coolantPool[this.coolantCursor];
        this.coolantCursor = (this.coolantCursor + 1) % COOLANT_COUNT;
        p.active = true;
        p.age = 0;
        p.life = 0.55 + Math.random() * 0.55;
        p.pos.copy(pos);
        p.vel.set(
          baseVel.x * 0.5 + (Math.random() - 0.5) * 22,
          baseVel.y * 0.4 + 2 + Math.random() * 12,
          baseVel.z * 0.5 + (Math.random() - 0.5) * 22
        );
        p.scale = 1.1 + Math.random() * 1.2;
      }
    }
  }

  public emitWreckTrail(
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    flameRate: number,
    smokeRate: number,
    dt: number
  ): void {
    this.wreckFlameAccum += flameRate * dt;
    while (this.wreckFlameAccum >= 1) {
      this.wreckFlameAccum -= 1;
      const p = this.flamePool[this.flameCursor];
      this.flameCursor = (this.flameCursor + 1) % FLAME_COUNT;
      p.active = true;
      p.age = 0;
      p.life = 0.22 + Math.random() * 0.26;
      p.pos.set(
        pos.x + (Math.random() - 0.5) * 0.55,
        pos.y + (Math.random() - 0.5) * 0.55,
        pos.z + (Math.random() - 0.5) * 0.55
      );
      p.vel.set(
        vel.x * 0.35 + (Math.random() - 0.5) * 4.5,
        vel.y * 0.3 + 2.5 + Math.random() * 4.0,
        vel.z * 0.35 + (Math.random() - 0.5) * 4.5
      );
      p.scale = 0.75 + Math.random() * 0.75;
    }

    this.wreckSmokeAccum += smokeRate * dt;
    while (this.wreckSmokeAccum >= 1) {
      this.wreckSmokeAccum -= 1;
      const p = this.smokePool[this.smokeCursor];
      this.smokeCursor = (this.smokeCursor + 1) % SMOKE_COUNT;
      p.active = true;
      p.age = 0;
      p.life = 0.75 + Math.random() * 0.85;
      p.pos.set(
        pos.x + (Math.random() - 0.5) * 0.65,
        pos.y + 0.15 + (Math.random() - 0.5) * 0.5,
        pos.z + (Math.random() - 0.5) * 0.65
      );
      p.vel.set(
        vel.x * 0.28 + (Math.random() - 0.5) * 3.6,
        vel.y * 0.22 + 3.0 + Math.random() * 3.8,
        vel.z * 0.28 + (Math.random() - 0.5) * 3.6
      );
      p.scale = 0.9 + Math.random() * 0.85;
    }
  }

  public triggerGroundBounceVfx(
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    groundY: number,
    impactSpeed: number
  ): void {
    const sparkCnt = Math.min(22, Math.max(4, Math.round(impactSpeed * 0.65)));
    this.triggerSparks(pos, sparkCnt, vel, Math.min(1.3, 0.55 + impactSpeed * 0.03));

    const dustCnt = Math.min(14, Math.max(3, Math.round(impactSpeed * 0.45)));
    for (let i = 0; i < dustCnt; i++) {
      const p = this.dustPool[this.dustCursor];
      this.dustCursor = (this.dustCursor + 1) % DUST_COUNT;
      p.active = true;
      p.age = 0;
      p.life = 0.5 + Math.random() * 0.4;
      p.pos.set(
        pos.x + (Math.random() - 0.5) * 1.1,
        groundY + 0.28,
        pos.z + (Math.random() - 0.5) * 1.1
      );
      p.vel.set(
        vel.x * 0.25 + (Math.random() - 0.5) * 7,
        2.0 + Math.random() * 4.5,
        vel.z * 0.25 + (Math.random() - 0.5) * 7
      );
      p.scale = 0.85 + Math.random() * 0.95;
    }
  }

  public clearAll(): void {
    const csArr = this.dustCenterScaleAttr.array as Float32Array;
    const raArr = this.dustRotAlphaAttr.array as Float32Array;
    for (let i = 0; i < DUST_COUNT; i++) {
      this.dustPool[i].active = false;
      csArr[i * 4 + 3] = 0;
      raArr[i * 2 + 1] = 0;
    }
    this.dustCenterScaleAttr.needsUpdate = true;
    this.dustRotAlphaAttr.needsUpdate = true;

    this.dummy.scale.set(0, 0, 0);
    this.dummy.updateMatrix();
    const pools: Array<{ pool: Particle[]; mesh: THREE.InstancedMesh }> = [
      { pool: this.sparkPool, mesh: this.sparkMesh },
      { pool: this.flamePool, mesh: this.flameMesh },
      { pool: this.smokePool, mesh: this.smokeMesh },
      { pool: this.coolantPool, mesh: this.coolantMesh },
    ];
    for (const { pool, mesh } of pools) {
      for (let i = 0; i < pool.length; i++) {
        pool[i].active = false;
        mesh.setMatrixAt(i, this.dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
    this.shockAge = -1;
    this.shockRing.visible = false;
    this.blastAge = -1;
    this.blastRing.visible = false;
    this.wreckFlameAccum = 0;
    this.wreckSmokeAccum = 0;
    this.dustSpawnAccumLeft = 0;
    this.dustSpawnAccumRight = 0;
    this.waterSprayAccumLeft = 0;
    this.waterSprayAccumRight = 0;
    this.hasPrevPodPos = false;
    this.malfunctionSmokeAccum = 0;
    this.malfunctionSparkAccum = 0;
    this.malfunctionBackfireAccum = 0;
  }

  public update(t: PodTelemetry, dt: number, surfaceCtx?: SurfaceSampleContext): void {
    // Overheated engine flame-spitting bursts (per engine)
    this.flameAccumLeft = this.updateEngineOverheatFlames(
      t,
      -1.35,
      t.overheatedLeft,
      this.flameAccumLeft,
      dt
    );
    this.flameAccumRight = this.updateEngineOverheatFlames(
      t,
      1.35,
      t.overheatedRight,
      this.flameAccumRight,
      dt
    );

    // Dark smoke when engine heat is above 80%
    this.smokeAccumLeft = this.updateEngineHeatSmoke(
      t,
      -1.35,
      t.heatLeft,
      this.smokeAccumLeft,
      dt
    );
    this.smokeAccumRight = this.updateEngineHeatSmoke(
      t,
      1.35,
      t.heatRight,
      this.smokeAccumRight,
      dt
    );

    // Purely graphical engine malfunction smoke, sparks & sputter backfires when hull < 75%
    this.updateHullMalfunctionVfx(t, dt);

    // Cryo-coolant vapor mist from engine vents while coolant is active
    if (t.coolantActive) {
      this.coolantAccum += dt * 42;
      this.tmpRight.set(Math.cos(t.yaw), 0, -Math.sin(t.yaw));
      const fwdX = -Math.sin(t.yaw);
      const fwdZ = -Math.cos(t.yaw);
      while (this.coolantAccum >= 1) {
        this.coolantAccum -= 1;
        for (const side of [-1.35, 1.35]) {
          const p = this.coolantPool[this.coolantCursor];
          this.coolantCursor = (this.coolantCursor + 1) % COOLANT_COUNT;
          p.active = true;
          p.age = 0;
          p.life = 0.35 + Math.random() * 0.2;
          p.pos.set(
            t.pos.x + this.tmpRight.x * side + fwdX * 1.2 + (Math.random() - 0.5) * 0.4,
            t.pos.y + 0.35 + (Math.random() - 0.5) * 0.25,
            t.pos.z + this.tmpRight.z * side + fwdZ * 1.2 + (Math.random() - 0.5) * 0.4
          );
          p.vel.set(
            t.vel.x * 0.5 - fwdX * (5 + Math.random() * 4) + (Math.random() - 0.5) * 4,
            t.vel.y * 0.4 + 2.2 + Math.random() * 2.4,
            t.vel.z * 0.5 - fwdZ * (5 + Math.random() * 4) + (Math.random() - 0.5) * 4
          );
          p.scale = 0.65 + Math.random() * 0.55;
        }
      }
    } else {
      this.coolantAccum = 0;
    }

    // Nitro exhaust spark embers while nitro is burning
    if (t.nitroActive) {
      this.nitroSparkAccum += dt * 34;
      this.tmpRight.set(Math.cos(t.yaw), 0, -Math.sin(t.yaw));
      const fwdX = -Math.sin(t.yaw);
      const fwdZ = -Math.cos(t.yaw);
      while (this.nitroSparkAccum >= 1) {
        this.nitroSparkAccum -= 1;
        const side = Math.random() < 0.5 ? -1.35 : 1.35;
        this.tmpSparkPos.set(
          t.pos.x + this.tmpRight.x * side - fwdX * 0.4,
          t.pos.y + (Math.random() - 0.5) * 0.3,
          t.pos.z + this.tmpRight.z * side - fwdZ * 0.4
        );
        this.triggerSparks(this.tmpSparkPos, 1);
      }
    } else {
      this.nitroSparkAccum = 0;
    }

    // Mid-air engine overload sparks when player applies thrust high up
    if (t.airborneOverload) {
      this.overloadSparkAccum += dt * 38;
      this.tmpRight.set(Math.cos(t.yaw), 0, -Math.sin(t.yaw));
      const fwdX = -Math.sin(t.yaw);
      const fwdZ = -Math.cos(t.yaw);
      while (this.overloadSparkAccum >= 1) {
        this.overloadSparkAccum -= 1;
        const side = Math.random() < 0.5 ? -1.35 : 1.35;
        this.tmpSparkPos.set(
          t.pos.x + this.tmpRight.x * side + fwdX * 1.5,
          t.pos.y + 0.2,
          t.pos.z + this.tmpRight.z * side + fwdZ * 1.5
        );
        this.triggerSparks(this.tmpSparkPos, 2);
      }
    } else {
      this.overloadSparkAccum = 0;
    }

    // Spawn continuous sub-frame-interpolated dust/debris or water spray ribbons beneath engines
    let distMoved = this.hasPrevPodPos ? t.pos.distanceTo(this.prevPodPos) : 0;
    if (!this.hasPrevPodPos || distMoved > 30) {
      this.prevPodPos.copy(t.pos);
      this.prevGroundY = t.groundHeight;
      this.hasPrevPodPos = true;
      distMoved = 0;
    }

    const profile = computeSurfaceDebrisProfile(this.currentBiome, surfaceCtx);
    const inCave =
      surfaceCtx?.feature === 'cave' || surfaceCtx?.feature === 'stalactite_corridor';
    const targetLightScale = inCave ? 0.55 : 1.0;
    this.dustLightScale += (targetLightScale - this.dustLightScale) * Math.min(1, dt * 8);
    this.dustMesh.material.uniforms.uLightScale.value = this.dustLightScale;
    const cosR = Math.cos(t.roll);
    const sinR = Math.sin(t.roll);
    this.tmpRight.set(Math.cos(t.yaw), 0, -Math.sin(t.yaw));
    const fwdX = -Math.sin(t.yaw);
    const fwdZ = -Math.cos(t.yaw);

    const proxLeft = computeEngineGroundProximity(
      Math.max(0.15, t.clearance - 1.35 * sinR + t.engineLeftOffset.y)
    );
    const proxRight = computeEngineGroundProximity(
      Math.max(0.15, t.clearance + 1.35 * sinR + t.engineRightOffset.y)
    );

    if (t.speedMs > 8 && profile.dustMultiplier > 0.001) {
      this.computeDustLinearColor(surfaceCtx, this.tmpDustPrimary);
      this.dustSpawnAccumLeft = this.spawnDustForEngine(
        t,
        dt,
        distMoved,
        -1.35 * cosR,
        fwdX,
        fwdZ,
        proxLeft,
        profile,
        this.dustSpawnAccumLeft
      );
      this.dustSpawnAccumRight = this.spawnDustForEngine(
        t,
        dt,
        distMoved,
        1.35 * cosR,
        fwdX,
        fwdZ,
        proxRight,
        profile,
        this.dustSpawnAccumRight
      );
    } else {
      this.dustSpawnAccumLeft = 0;
      this.dustSpawnAccumRight = 0;
    }

    if (profile.waterSpray && t.speedMs > 8) {
      this.waterSprayAccumLeft = this.spawnSprayForEngine(
        t,
        dt,
        distMoved,
        -1.35,
        -1.35 * cosR,
        fwdX,
        fwdZ,
        proxLeft,
        this.waterSprayAccumLeft
      );
      this.waterSprayAccumRight = this.spawnSprayForEngine(
        t,
        dt,
        distMoved,
        1.35,
        1.35 * cosR,
        fwdX,
        fwdZ,
        proxRight,
        this.waterSprayAccumRight
      );
    } else {
      this.waterSprayAccumLeft = 0;
      this.waterSprayAccumRight = 0;
    }

    this.prevPodPos.copy(t.pos);
    this.prevGroundY = t.groundHeight;
    this.stepParticlesOnly(dt);
  }

  private spawnDustForEngine(
    t: PodTelemetry,
    dt: number,
    distMoved: number,
    latOffset: number,
    fwdX: number,
    fwdZ: number,
    prox: number,
    profile: SurfaceDebrisProfile,
    accum: number
  ): number {
    if (prox <= 0.02) return 0;
    let nextAccum = accum + (distMoved * 2.2 + dt * 12) * profile.dustMultiplier * prox;
    const count = Math.min(24, Math.floor(nextAccum));
    nextAccum -= count;
    if (count <= 0) return nextAccum;

    const sizeMod = 0.52 + 0.48 * prox;
    const liftMod = 0.75 + 0.3 * prox;
    const colArr = this.dustColorAttr.array as Float32Array;
    for (let k = 0; k < count; k++) {
      const alpha = (k + 0.5) / count;
      const px = this.prevPodPos.x + (t.pos.x - this.prevPodPos.x) * alpha;
      const pz = this.prevPodPos.z + (t.pos.z - this.prevPodPos.z) * alpha;
      const gy = this.prevGroundY + (t.groundHeight - this.prevGroundY) * alpha;
      const preBackstep = -alpha * dt;

      const idx = this.dustCursor;
      const p = this.dustPool[idx];
      this.dustCursor = (idx + 1) % DUST_COUNT;
      p.active = true;
      p.age = preBackstep;
      p.life = 0.36 + Math.random() * 0.2;
      p.vel.set(
        (Math.random() - 0.5) * 4,
        (1.4 + Math.random() * 2.1) * liftMod,
        (Math.random() - 0.5) * 4
      );
      p.pos.set(
        px + this.tmpRight.x * latOffset + fwdX * 1.4 + (Math.random() - 0.5) * 0.6 + p.vel.x * preBackstep,
        gy + 0.3 + p.vel.y * preBackstep,
        pz + this.tmpRight.z * latOffset + fwdZ * 1.4 + (Math.random() - 0.5) * 0.6 + p.vel.z * preBackstep
      );
      p.scale = (0.62 + Math.random() * 0.58) * profile.scaleMultiplier * sizeMod;

      const tone = 0.92 + Math.random() * 0.16;
      const i3 = idx * 3;
      colArr[i3] = this.tmpDustPrimary.r * tone;
      colArr[i3 + 1] = this.tmpDustPrimary.g * tone;
      colArr[i3 + 2] = this.tmpDustPrimary.b * tone;
      this.dustColorDirty = true;
    }
    return nextAccum;
  }

  private spawnSprayForEngine(
    t: PodTelemetry,
    dt: number,
    distMoved: number,
    sideSign: number,
    latOffset: number,
    fwdX: number,
    fwdZ: number,
    prox: number,
    accum: number
  ): number {
    if (prox <= 0.02) return 0;
    let nextAccum = accum + (distMoved * 1.4 + dt * 8) * prox;
    const count = Math.min(16, Math.floor(nextAccum));
    nextAccum -= count;
    if (count <= 0) return nextAccum;

    const sizeMod = 0.52 + 0.48 * prox;
    const liftMod = 0.75 + 0.3 * prox;
    for (let k = 0; k < count; k++) {
      const alpha = (k + 0.5) / count;
      const px = this.prevPodPos.x + (t.pos.x - this.prevPodPos.x) * alpha;
      const pz = this.prevPodPos.z + (t.pos.z - this.prevPodPos.z) * alpha;
      const gy = this.prevGroundY + (t.groundHeight - this.prevGroundY) * alpha;
      const preBackstep = -alpha * dt;

      const p = this.coolantPool[this.coolantCursor];
      this.coolantCursor = (this.coolantCursor + 1) % COOLANT_COUNT;
      p.active = true;
      p.age = preBackstep;
      p.life = 0.32 + Math.random() * 0.22;
      p.vel.set(
        t.vel.x * 0.32 - fwdX * (4 + Math.random() * 4) + sideSign * (1.2 + Math.random() * 1.8),
        (2.2 + Math.random() * 2.6) * liftMod,
        t.vel.z * 0.32 - fwdZ * (4 + Math.random() * 4) + (Math.random() - 0.5) * 3
      );
      p.pos.set(
        px + this.tmpRight.x * latOffset + fwdX * 1.2 + (Math.random() - 0.5) * 0.5 + p.vel.x * preBackstep,
        gy + 0.35 + p.vel.y * preBackstep,
        pz + this.tmpRight.z * latOffset + fwdZ * 1.2 + (Math.random() - 0.5) * 0.5 + p.vel.z * preBackstep
      );
      p.scale = (0.55 + Math.random() * 0.45) * sizeMod;
    }
    return nextAccum;
  }

  public stepParticlesOnly(dt: number): void {
    // Update soft blurred billboard dust pool
    const csArr = this.dustCenterScaleAttr.array as Float32Array;
    const raArr = this.dustRotAlphaAttr.array as Float32Array;
    for (let i = 0; i < DUST_COUNT; i++) {
      const p = this.dustPool[i];
      const i4 = i * 4;
      const i2 = i * 2;
      if (!p.active) {
        csArr[i4 + 3] = 0;
        raArr[i2 + 1] = 0;
        continue;
      }
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        csArr[i4 + 3] = 0;
        raArr[i2 + 1] = 0;
      } else {
        p.pos.addScaledVector(p.vel, dt);
        const u = Math.max(0, p.age / p.life);
        const radius = p.scale * (0.76 + u * 1.48);
        const fadeIn = Math.min(1, u / 0.1);
        const fadeOut = Math.pow(Math.max(0, 1 - u), 1.45);
        csArr[i4] = p.pos.x;
        csArr[i4 + 1] = p.pos.y;
        csArr[i4 + 2] = p.pos.z;
        csArr[i4 + 3] = radius;
        raArr[i2] = i * 1.37 + u * (i % 2 === 0 ? 1.2 : -1.2);
        raArr[i2 + 1] = fadeIn * fadeOut;
      }
    }
    this.dustCenterScaleAttr.needsUpdate = true;
    this.dustRotAlphaAttr.needsUpdate = true;
    if (this.dustColorDirty) {
      this.dustColorAttr.needsUpdate = true;
      this.dustColorDirty = false;
    }

    // Update spark pool
    for (let i = 0; i < SPARK_COUNT; i++) {
      const p = this.sparkPool[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        this.dummy.scale.set(0, 0, 0);
      } else {
        p.vel.y -= 26 * dt;
        p.pos.addScaledVector(p.vel, dt);
        const u = p.age / p.life;
        const s = p.scale * (1 - u);
        this.dummy.position.copy(p.pos);
        this.dummy.lookAt(
          p.pos.x + p.vel.x,
          p.pos.y + p.vel.y,
          p.pos.z + p.vel.z
        );
        this.dummy.scale.set(s, s, s);
      }
      this.dummy.updateMatrix();
      this.sparkMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.sparkMesh.instanceMatrix.needsUpdate = true;

    // Update flame pool
    for (let i = 0; i < FLAME_COUNT; i++) {
      const p = this.flamePool[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        this.dummy.scale.set(0, 0, 0);
      } else {
        p.vel.y += 6.5 * dt;
        p.pos.addScaledVector(p.vel, dt);
        const u = p.age / p.life;
        const s = p.scale * (0.75 + u * 1.1) * (1 - u * 0.88);
        this.dummy.position.copy(p.pos);
        this.dummy.rotation.set(u * 4, u * 5, u * 2);
        this.dummy.scale.set(s, s, s);
        if (u < 0.45) {
          this.tmpFlameColor.copy(this.flameHotColor).lerp(this.flameMidColor, u / 0.45);
        } else {
          this.tmpFlameColor.copy(this.flameMidColor).lerp(this.flameCoolColor, (u - 0.45) / 0.55);
        }
        this.flameMesh.setColorAt(i, this.tmpFlameColor);
      }
      this.dummy.updateMatrix();
      this.flameMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.flameMesh.instanceMatrix.needsUpdate = true;
    if (this.flameMesh.instanceColor) {
      this.flameMesh.instanceColor.needsUpdate = true;
    }

    // Update smoke pool
    for (let i = 0; i < SMOKE_COUNT; i++) {
      const p = this.smokePool[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        this.dummy.scale.set(0, 0, 0);
      } else {
        p.vel.y += 4.5 * dt;
        p.pos.addScaledVector(p.vel, dt);
        const u = p.age / p.life;
        const s = p.scale * (0.8 + u * 2.1) * (1 - u * 0.9);
        this.dummy.position.copy(p.pos);
        this.dummy.rotation.set(u * 1.8, u * 2.4, 0);
        this.dummy.scale.set(s, s, s);
      }
      this.dummy.updateMatrix();
      this.smokeMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.smokeMesh.instanceMatrix.needsUpdate = true;

    // Update coolant vapor pool
    for (let i = 0; i < COOLANT_COUNT; i++) {
      const p = this.coolantPool[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        this.dummy.scale.set(0, 0, 0);
      } else {
        p.pos.addScaledVector(p.vel, dt);
        const u = p.age / p.life;
        const s = p.scale * (0.7 + u * 2.0) * (1 - u);
        this.dummy.position.copy(p.pos);
        this.dummy.rotation.set(u * 2.5, u * 3.1, 0);
        this.dummy.scale.set(s, s, s);
      }
      this.dummy.updateMatrix();
      this.coolantMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.coolantMesh.instanceMatrix.needsUpdate = true;

    // Update shockwave ring
    if (this.shockAge >= 0) {
      this.shockAge += dt;
      const dur = 0.42;
      if (this.shockAge >= dur) {
        this.shockAge = -1;
        this.shockRing.visible = false;
      } else {
        const u = this.shockAge / dur;
        const s = 1 + u * 5.2;
        this.shockRing.scale.set(s, s, s);
        (this.shockRing.material as THREE.MeshBasicMaterial).opacity = (1 - u) * 0.9;
      }
    }

    // Update RUD fiery blast ring
    if (this.blastAge >= 0) {
      this.blastAge += dt;
      const dur = 0.58;
      if (this.blastAge >= dur) {
        this.blastAge = -1;
        this.blastRing.visible = false;
      } else {
        const u = this.blastAge / dur;
        const s = 1 + Math.pow(u, 0.72) * 7.8;
        this.blastRing.scale.set(s, s, s);
        (this.blastRing.material as THREE.MeshBasicMaterial).opacity =
          Math.pow(1 - u, 1.35) * 0.92;
      }
    }
  }

  private updateEngineOverheatFlames(
    t: PodTelemetry,
    sideX: number,
    overheated: boolean,
    accum: number,
    dt: number
  ): number {
    if (!overheated) {
      return 0;
    }

    let nextAccum = accum + dt * 44;
    this.tmpRight.set(Math.cos(t.yaw), 0, -Math.sin(t.yaw));
    const fwdX = -Math.sin(t.yaw);
    const fwdZ = -Math.cos(t.yaw);
    const cosR = Math.cos(t.roll);
    const sinR = Math.sin(t.roll);
    const latOffset = sideX * cosR;
    const vertOffset = sideX * sinR;

    while (nextAccum >= 1) {
      nextAccum -= 1;
      const p = this.flamePool[this.flameCursor];
      this.flameCursor = (this.flameCursor + 1) % FLAME_COUNT;

      // Alternate between spitting out the rear exhaust and side/top cooling vents
      const fromVent = Math.random() < 0.35;
      const zLocal = fromVent ? -1.4 - Math.random() * 0.9 : 0.15;

      p.active = true;
      p.age = 0;
      p.life = 0.24 + Math.random() * 0.22;
      p.pos.set(
        t.pos.x + this.tmpRight.x * latOffset - fwdX * zLocal + (Math.random() - 0.5) * 0.35,
        t.pos.y + vertOffset + (fromVent ? 0.35 : 0) + (Math.random() - 0.5) * 0.3,
        t.pos.z + this.tmpRight.z * latOffset - fwdZ * zLocal + (Math.random() - 0.5) * 0.35
      );

      const spitBackSpeed = fromVent ? 4 + Math.random() * 6 : 12 + Math.random() * 14;
      p.vel.set(
        t.vel.x * 0.65 - fwdX * spitBackSpeed + (Math.random() - 0.5) * 6,
        t.vel.y * 0.5 + (fromVent ? 4 + Math.random() * 5 : (Math.random() - 0.3) * 4),
        t.vel.z * 0.65 - fwdZ * spitBackSpeed + (Math.random() - 0.5) * 6
      );
      p.scale = fromVent ? 0.75 + Math.random() * 0.6 : 1.05 + Math.random() * 0.85;

      if (Math.random() < 0.2) {
        this.triggerSparks(p.pos, 1);
      }
    }

    return nextAccum;
  }

  private updateEngineHeatSmoke(
    t: PodTelemetry,
    sideX: number,
    heat: number,
    accum: number,
    dt: number
  ): number {
    if (heat <= 80) {
      return 0;
    }

    const intensity = Math.min(1, (heat - 80) / 20);
    let nextAccum = accum + dt * (20 + intensity * 24);
    this.tmpRight.set(Math.cos(t.yaw), 0, -Math.sin(t.yaw));
    const fwdX = -Math.sin(t.yaw);
    const fwdZ = -Math.cos(t.yaw);
    const cosR = Math.cos(t.roll);
    const sinR = Math.sin(t.roll);
    const latOffset = sideX * cosR;
    const vertOffset = sideX * sinR;

    while (nextAccum >= 1) {
      nextAccum -= 1;
      const p = this.smokePool[this.smokeCursor];
      this.smokeCursor = (this.smokeCursor + 1) % SMOKE_COUNT;

      const zLocal = -0.35 - Math.random() * 1.6;
      p.active = true;
      p.age = 0;
      p.life = 0.55 + Math.random() * 0.35;
      p.pos.set(
        t.pos.x + this.tmpRight.x * latOffset - fwdX * zLocal + (Math.random() - 0.5) * 0.4,
        t.pos.y + vertOffset + 0.28 + (Math.random() - 0.5) * 0.25,
        t.pos.z + this.tmpRight.z * latOffset - fwdZ * zLocal + (Math.random() - 0.5) * 0.4
      );
      p.vel.set(
        t.vel.x * 0.55 - fwdX * (4 + Math.random() * 5) + (Math.random() - 0.5) * 3.5,
        t.vel.y * 0.45 + 2.8 + Math.random() * 3.2,
        t.vel.z * 0.55 - fwdZ * (4 + Math.random() * 5) + (Math.random() - 0.5) * 3.5
      );
      p.scale = (0.75 + Math.random() * 0.65) * (0.7 + intensity * 0.5);
    }

    return nextAccum;
  }

  private updateHullMalfunctionVfx(t: PodTelemetry, dt: number): void {
    const tier = t.hullIntegrity > 0 ? getHullMalfunctionTier(t.hullIntegrity) : 0;
    if (tier === 0) {
      this.malfunctionSmokeAccum = 0;
      this.malfunctionSparkAccum = 0;
      this.malfunctionBackfireAccum = 0;
      return;
    }

    this.tmpRight.set(Math.cos(t.yaw), 0, -Math.sin(t.yaw));
    const fwdX = -Math.sin(t.yaw);
    const fwdZ = -Math.cos(t.yaw);
    const cosR = Math.cos(t.roll);
    const sinR = Math.sin(t.roll);

    // Intermittent dark smoke puffs from damaged turbines
    const smokeRate = tier === 1 ? 5 : tier === 2 ? 12 : 24;
    this.malfunctionSmokeAccum += dt * smokeRate;
    while (this.malfunctionSmokeAccum >= 1) {
      this.malfunctionSmokeAccum -= 1;
      const sideX = Math.random() < 0.5 ? -1.35 : 1.35;
      const latOffset = sideX * cosR;
      const vertOffset = sideX * sinR;
      const zLocal = -0.35 - Math.random() * 1.4;

      const p = this.smokePool[this.smokeCursor];
      this.smokeCursor = (this.smokeCursor + 1) % SMOKE_COUNT;
      p.active = true;
      p.age = 0;
      p.life = 0.42 + Math.random() * 0.34;
      p.pos.set(
        t.pos.x + this.tmpRight.x * latOffset - fwdX * zLocal + (Math.random() - 0.5) * 0.35,
        t.pos.y + vertOffset + 0.22 + (Math.random() - 0.5) * 0.22,
        t.pos.z + this.tmpRight.z * latOffset - fwdZ * zLocal + (Math.random() - 0.5) * 0.35
      );
      p.vel.set(
        t.vel.x * 0.55 - fwdX * (3 + Math.random() * 4) + (Math.random() - 0.5) * 3,
        t.vel.y * 0.45 + 2.0 + Math.random() * 2.4,
        t.vel.z * 0.55 - fwdZ * (3 + Math.random() * 4) + (Math.random() - 0.5) * 3
      );
      p.scale = (0.48 + Math.random() * 0.42) * (0.65 + tier * 0.22);
    }

    // Occasional electrical / turbine malfunction sparks
    const sparkRate = tier === 1 ? 2.0 : tier === 2 ? 5.5 : 12.0;
    this.malfunctionSparkAccum += dt * sparkRate;
    while (this.malfunctionSparkAccum >= 1) {
      this.malfunctionSparkAccum -= 1;
      const sideX = Math.random() < 0.5 ? -1.35 : 1.35;
      const latOffset = sideX * cosR;
      const vertOffset = sideX * sinR;
      const zLocal = -0.2 - Math.random() * 1.7;
      this.tmpSparkPos.set(
        t.pos.x + this.tmpRight.x * latOffset - fwdX * zLocal + (Math.random() - 0.5) * 0.3,
        t.pos.y + vertOffset + 0.1 + (Math.random() - 0.5) * 0.25,
        t.pos.z + this.tmpRight.z * latOffset - fwdZ * zLocal + (Math.random() - 0.5) * 0.3
      );
      this.triggerSparks(this.tmpSparkPos, tier === 3 ? 2 : 1, t.vel, 0.55 + tier * 0.12);
    }

    // Small intermittent exhaust backfire pops at severe malfunction (< 50% / < 25% hull)
    if (tier >= 2 && (t.pLeft > 0.1 || t.pRight > 0.1)) {
      const backfireRate = tier === 2 ? 1.8 : 5.5;
      this.malfunctionBackfireAccum += dt * backfireRate;
      while (this.malfunctionBackfireAccum >= 1) {
        this.malfunctionBackfireAccum -= 1;
        const sideX = Math.random() < 0.5 ? -1.35 : 1.35;
        const latOffset = sideX * cosR;
        const vertOffset = sideX * sinR;
        const p = this.flamePool[this.flameCursor];
        this.flameCursor = (this.flameCursor + 1) % FLAME_COUNT;
        p.active = true;
        p.age = 0;
        p.life = 0.14 + Math.random() * 0.14;
        p.pos.set(
          t.pos.x + this.tmpRight.x * latOffset - fwdX * 0.2 + (Math.random() - 0.5) * 0.25,
          t.pos.y + vertOffset + (Math.random() - 0.5) * 0.2,
          t.pos.z + this.tmpRight.z * latOffset - fwdZ * 0.2 + (Math.random() - 0.5) * 0.25
        );
        p.vel.set(
          t.vel.x * 0.6 - fwdX * (9 + Math.random() * 8) + (Math.random() - 0.5) * 4,
          t.vel.y * 0.5 + (Math.random() - 0.3) * 3,
          t.vel.z * 0.6 - fwdZ * (9 + Math.random() * 8) + (Math.random() - 0.5) * 4
        );
        p.scale = 0.55 + Math.random() * 0.45 * (tier === 3 ? 1.25 : 0.85);
      }
    } else {
      this.malfunctionBackfireAccum = 0;
    }
  }
}
