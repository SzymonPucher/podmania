import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { PodModificationId, PodTelemetry } from '../types';
import type { BlenderPodracerGeometries } from '../world/BlenderAssets';
import { getHullMalfunctionTier } from './PodConfig';
import type { PlayerPodModel } from './PlayerPodModel';

interface HeatMaterialEntry {
  mat: THREE.MeshStandardMaterial;
  baseColor: THREE.Color;
  baseEmissive: THREE.Color;
}

export type DisassemblyPartKind =
  | 'left_engine'
  | 'right_engine'
  | 'cockpit'
  | 'belly_tank'
  | 'intake_rotor'
  | 'air_flap'
  | 'winglet'
  | 'outrigger'
  | 'mod_part';

export interface DetachablePartDescriptor {
  id: string;
  node: THREE.Object3D;
  parentKind: 'root' | 'left_engine' | 'right_engine' | 'cockpit';
  comOffsetLocal: THREE.Vector3;
  radius: number;
  mass: number;
  restitution: number;
  friction: number;
  drag: number;
  flutter: number;
  kind: DisassemblyPartKind;
  side: -1 | 0 | 1;
}

interface EngineVisualRefs {
  root: THREE.Group;
  bellyGroup: THREE.Group;
  intakeGroup: THREE.Group;
  fanGroup: THREE.Group;
  flaps: Array<{
    hingeOffset: THREE.Group;
    pivot: THREE.Group;
    axis: THREE.Vector3;
    sign: number;
    angle: number;
    width: number;
  }>;
  exhaustCore: THREE.Mesh;
  exhaustOuter: THREE.Mesh;
  exhaustCoreMat: THREE.ShaderMaterial;
  exhaustOuterMat: THREE.ShaderMaterial;
  afterburnerMat: THREE.MeshStandardMaterial;
  louverMat: THREE.MeshStandardMaterial;
  reversePuff: THREE.Mesh;
  emitterWorldDummy: THREE.Object3D;
  pylonDummy: THREE.Object3D;
  heatMaterials: HeatMaterialEntry[];
  modNitroGroup: THREE.Group;
  modCoolantGroup: THREE.Group;
  modFlyingGroup: THREE.Group;
}

interface CableBuffer {
  mesh: THREE.Mesh;
  geometry: THREE.BufferGeometry;
  positions: Float32Array;
  rings: number;
  sides: number;
}

interface CableHardwareMount {
  node: THREE.Group;
  u: number;
}

interface DetailedCableAssembly {
  group: THREE.Group;
  mainCable: CableBuffer;
  energyConduit: CableBuffer;
  dataConduit: CableBuffer;
  mounts: CableHardwareMount[];
  sideSign: -1 | 1;
  oscPhase: number;
  flutterPhase: number;
}

const PLASMA_SEGMENTS = 16;
const MAIN_CABLE_RINGS = 28;
const MAIN_CABLE_SIDES = 10;
const MAIN_CABLE_RADIUS = 0.044;
const AUX_CABLE_RINGS = 24;
const AUX_CABLE_SIDES = 6;
const ENERGY_CONDUIT_RADIUS = 0.017;
const DATA_CONDUIT_RADIUS = 0.014;
const COCKPIT_BASE_Z = 5.325;
const COCKPIT_SCALE = 0.72;
const CABLE_MOUNT_US = [0.055, 0.2, 0.35, 0.5, 0.65, 0.8, 0.935] as const;

export class PodMeshBuilder {
  public readonly podRoot = new THREE.Group();
  public readonly enginesGroup = new THREE.Group();
  public readonly cockpitGroup = new THREE.Group();

  private readonly leftEngine: EngineVisualRefs;
  private readonly rightEngine: EngineVisualRefs;
  private readonly cockpitPilotGroup = new THREE.Group();
  private cockpitLeftWingGroup!: THREE.Group;
  private cockpitRightWingGroup!: THREE.Group;
  private cockpitLeftArmGroup!: THREE.Group;
  private cockpitRightArmGroup!: THREE.Group;
  private readonly damperLight: THREE.PointLight;
  private tailRattle: THREE.Object3D | null = null;

  private readonly cockpitLeftArmDummy = new THREE.Object3D();
  private readonly cockpitRightArmDummy = new THREE.Object3D();
  private cockpitRepulsorMat!: THREE.MeshStandardMaterial;
  private conduitEnergyMat!: THREE.MeshStandardMaterial;
  private couplerGlowMat!: THREE.MeshStandardMaterial;
  private hudGlassMat!: THREE.MeshPhysicalMaterial;
  private blenderApplied = false;

  private readonly plasmaGroup = new THREE.Group();
  private readonly plasmaCoreBuf: CableBuffer;
  private readonly plasmaHaloBuf: CableBuffer;
  private readonly plasmaArc2Buf: CableBuffer;
  private readonly plasmaCoreMat: THREE.ShaderMaterial;
  private readonly plasmaHaloMat: THREE.ShaderMaterial;
  private readonly plasmaArc2Mat: THREE.ShaderMaterial;
  private readonly plasmaPtsPrimary: THREE.Vector3[] = [];
  private readonly plasmaPtsSecondary: THREE.Vector3[] = [];

  private readonly leftCable: DetailedCableAssembly;
  private readonly rightCable: DetailedCableAssembly;

  // Reusable scratch objects (zero per-frame allocations)
  private readonly tmpA = new THREE.Vector3();
  private readonly tmpB = new THREE.Vector3();
  private readonly tmpMid = new THREE.Vector3();
  private readonly tmpP1 = new THREE.Vector3();
  private readonly tmpP2 = new THREE.Vector3();
  private readonly tmpTan = new THREE.Vector3();
  private readonly tmpNorm = new THREE.Vector3();
  private readonly tmpBinorm = new THREE.Vector3();
  private readonly tmpAuxPt = new THREE.Vector3();
  private readonly tmpChord = new THREE.Vector3();
  private readonly tmpExitDir = new THREE.Vector3();
  private readonly tmpEntryDir = new THREE.Vector3();
  private readonly tmpUp = new THREE.Vector3(0, 1, 0);
  private readonly tmpCurve = new THREE.CubicBezierCurve3();
  private readonly tmpBasisMat = new THREE.Matrix4();
  private readonly tmpInvRoot = new THREE.Matrix4();

  private flapFlareLeft = 0;
  private flapFlareRight = 0;
  private readonly normalOuterColor = new THREE.Color(0xff6610);
  private readonly normalInnerColor = new THREE.Color(0xffe0a0);
  private readonly boostOuterColor = new THREE.Color(0x38bdf8);
  private readonly boostInnerColor = new THREE.Color(0xe6f9ff);
  private readonly nitroOuterColor = new THREE.Color(0xf43f5e);
  private readonly nitroInnerColor = new THREE.Color(0xffe4b5);
  private readonly overloadOuterColor = new THREE.Color(0xef4444);
  private readonly malfunctionOuterColor = new THREE.Color(0xd9480f);
  private readonly heatColor = new THREE.Color(0xff2a14);
  private readonly heatEmissiveColor = new THREE.Color(0xff1e00);
  private readonly louverCoolColor = new THREE.Color(0x1f242c);
  private readonly louverHotEmissive = new THREE.Color(0xff4d0a);
  private readonly louverOverheatEmissive = new THREE.Color(0xffcc44);

  constructor() {
    this.podRoot.rotation.order = 'YXZ';
    this.enginesGroup.rotation.order = 'YXZ';
    this.cockpitGroup.rotation.order = 'YXZ';

    const mats = this.createMaterials();

    this.leftEngine = this.buildSingleEngine(-1.35, -1, mats);
    this.rightEngine = this.buildSingleEngine(1.35, 1, mats);
    this.enginesGroup.add(this.leftEngine.root, this.rightEngine.root);

    this.buildCockpit(mats);
    this.cockpitGroup.position.set(0, 0.85, COCKPIT_BASE_Z);
    this.cockpitGroup.scale.setScalar(COCKPIT_SCALE);

    this.damperLight = new THREE.PointLight(0x38bdf8, 0, 14, 1.5);
    this.damperLight.position.set(0, -0.5, 0.5);
    this.podRoot.add(this.damperLight);

    this.podRoot.add(this.enginesGroup, this.cockpitGroup);

    // Pre-allocate volumetric multi-strand plasma binder (core + Fresnel halo + crackling filament)
    for (let i = 0; i <= PLASMA_SEGMENTS; i++) {
      this.plasmaPtsPrimary.push(new THREE.Vector3());
      this.plasmaPtsSecondary.push(new THREE.Vector3());
    }
    this.plasmaCoreMat = this.createPlasmaShaderMaterial(0xffd6ff, 0xe040fb, 0.98, 1.45);
    this.plasmaHaloMat = this.createPlasmaShaderMaterial(0xffb8ff, 0xd946ef, 0.48, 1.25);
    this.plasmaArc2Mat = this.createPlasmaShaderMaterial(0xffffff, 0xf062ff, 0.85, 1.55);

    this.plasmaCoreBuf = this.createCableBuffer(this.plasmaCoreMat, PLASMA_SEGMENTS, 7, 1, 1);
    this.plasmaHaloBuf = this.createCableBuffer(this.plasmaHaloMat, PLASMA_SEGMENTS, 8, 1, 1);
    this.plasmaArc2Buf = this.createCableBuffer(this.plasmaArc2Mat, PLASMA_SEGMENTS, 5, 1, 1);
    this.plasmaCoreBuf.mesh.castShadow = false;
    this.plasmaHaloBuf.mesh.castShadow = false;
    this.plasmaArc2Buf.mesh.castShadow = false;
    this.plasmaGroup.add(
      this.plasmaHaloBuf.mesh,
      this.plasmaCoreBuf.mesh,
      this.plasmaArc2Buf.mesh
    );
    this.podRoot.add(this.plasmaGroup);

    // Pre-allocate twin detailed multi-strand control tether cable assemblies
    this.leftCable = this.createDetailedCableAssembly(-1, mats);
    this.rightCable = this.createDetailedCableAssembly(1, mats);
    this.podRoot.add(this.leftCable.group, this.rightCable.group);

    this.optimizeStaticPodMeshes();
  }

  /**
   * Swaps the static procedural podracer hull, nacelle, nozzle, belly, flap, cheek,
   * and clevis geometry for the Blender-sculpted, beveled, vertex-AO-baked hero GLB parts
   * while preserving 100% of animations, heat materials, plumes, cables, mod kits, and breakup.
   */
  public applyBlenderHeroGeometry(parts: BlenderPodracerGeometries): void {
    if (this.blenderApplied) return;
    this.blenderApplied = true;

    const metalBrightMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      metalness: 0.86,
      roughness: 0.25,
    });
    const metalSatinMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      metalness: 0.68,
      roughness: 0.36,
    });
    const paintedSatinMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      metalness: 0.38,
      roughness: 0.44,
    });

    const clearStaticChildren = (group: THREE.Object3D, keepSet: Set<THREE.Object3D>): void => {
      for (let i = group.children.length - 1; i >= 0; i--) {
        const child = group.children[i];
        if (keepSet.has(child) || child.userData?.podKeepDynamic) continue;
        if ((child as THREE.Mesh).isMesh) {
          (child as THREE.Mesh).geometry.dispose();
          group.remove(child);
        } else {
          // Prune static sub-groups (e.g. emitterGroup) if they don't contain kept dynamic meshes
          let hasDynamic = false;
          child.traverse((n) => {
            if (keepSet.has(n) || n.userData?.podKeepDynamic) hasDynamic = true;
          });
          if (!hasDynamic) {
            child.traverse((n) => {
              if ((n as THREE.Mesh).isMesh) (n as THREE.Mesh).geometry.dispose();
            });
            group.remove(child);
          } else {
            clearStaticChildren(child, keepSet);
          }
        }
      }
    };

    const addHeroMesh = (
      parent: THREE.Object3D,
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      castShadow = true
    ): THREE.Mesh => {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = castShadow;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    };

    // 1. Left & Right Engine Nacelles
    const engineSpecs: Array<{
      eng: EngineVisualRefs;
      metalGeo: THREE.BufferGeometry;
      armorGeo: THREE.BufferGeometry;
      bellyGeo: THREE.BufferGeometry;
    }> = [
      {
        eng: this.leftEngine,
        metalGeo: parts.engineMetalL,
        armorGeo: parts.engineArmorL,
        bellyGeo: parts.engineBellyL,
      },
      {
        eng: this.rightEngine,
        metalGeo: parts.engineMetalR,
        armorGeo: parts.engineArmorR,
        bellyGeo: parts.engineBellyR,
      },
    ];

    const emptyKeep = new Set<THREE.Object3D>();
    for (const { eng, metalGeo, armorGeo, bellyGeo } of engineSpecs) {
      const engKeep = new Set<THREE.Object3D>([
        eng.bellyGroup,
        eng.intakeGroup,
        eng.fanGroup,
        eng.exhaustCore,
        eng.exhaustOuter,
        eng.reversePuff,
        eng.emitterWorldDummy,
        eng.pylonDummy,
        eng.modNitroGroup,
        eng.modCoolantGroup,
        eng.modFlyingGroup,
      ]);
      for (const f of eng.flaps) {
        engKeep.add(f.hingeOffset);
        engKeep.add(f.pivot);
      }

      clearStaticChildren(eng.root, engKeep);
      addHeroMesh(eng.root, metalGeo, metalBrightMat, true);
      addHeroMesh(eng.root, armorGeo, paintedSatinMat, true);

      // Re-attach sculpted iris nozzle & tail spike with live thermal glow materials!
      const nozzleMat = eng.heatMaterials[0].mat;
      nozzleMat.vertexColors = Boolean(parts.engineNozzle.getAttribute('color'));
      nozzleMat.needsUpdate = true;
      addHeroMesh(eng.root, parts.engineNozzle, nozzleMat, true);

      const tailMat = eng.heatMaterials[1].mat;
      tailMat.vertexColors = Boolean(parts.engineTailSpike.getAttribute('color'));
      tailMat.needsUpdate = true;
      addHeroMesh(eng.root, parts.engineTailSpike, tailMat, true);

      // Ventral fuel drum
      clearStaticChildren(eng.bellyGroup, emptyKeep);
      addHeroMesh(eng.bellyGroup, bellyGeo, metalSatinMat, true);

      // 3 sculpted framed airbrake scoop blades sharing one GPU geometry
      for (const f of eng.flaps) {
        clearStaticChildren(f.pivot, emptyKeep);
        const flapMesh = addHeroMesh(f.pivot, parts.engineFlap, metalSatinMat, true);
        flapMesh.rotation.z = f.angle - Math.PI / 2;
        flapMesh.scale.set(f.width / 0.48, 1, 1);
      }
    }

    // 2. Stealth Interceptor Cockpit Pod + Detachable Side Cheeks & Tether Arms
    const cockpitKeep = new Set<THREE.Object3D>([
      this.cockpitPilotGroup,
      this.cockpitLeftWingGroup,
      this.cockpitRightWingGroup,
      this.cockpitLeftArmGroup,
      this.cockpitRightArmGroup,
      this.cockpitLeftArmDummy,
      this.cockpitRightArmDummy,
    ]);
    clearStaticChildren(this.cockpitGroup, cockpitKeep);
    addHeroMesh(this.cockpitGroup, parts.cockpitHullSatin, paintedSatinMat, true);
    addHeroMesh(this.cockpitGroup, parts.cockpitHullMetal, metalBrightMat, true);
    addHeroMesh(this.cockpitGroup, parts.cockpitCanopy, this.hudGlassMat, true);

    clearStaticChildren(this.cockpitLeftWingGroup, emptyKeep);
    addHeroMesh(this.cockpitLeftWingGroup, parts.cockpitCheekL, paintedSatinMat, true);
    clearStaticChildren(this.cockpitRightWingGroup, emptyKeep);
    addHeroMesh(this.cockpitRightWingGroup, parts.cockpitCheekR, paintedSatinMat, true);

    const armKeep = new Set<THREE.Object3D>([this.cockpitLeftArmDummy, this.cockpitRightArmDummy]);
    clearStaticChildren(this.cockpitLeftArmGroup, armKeep);
    addHeroMesh(this.cockpitLeftArmGroup, parts.cockpitArmL, metalBrightMat, true);
    clearStaticChildren(this.cockpitRightArmGroup, armKeep);
    addHeroMesh(this.cockpitRightArmGroup, parts.cockpitArmR, metalBrightMat, true);
  }

  private optimizeStaticPodMeshes(): void {
    // Dynamic/animated materials that MUST remain distinct (never baked into vertex-colored merges)
    const dynamicMats = new Set<THREE.Material>([
      this.leftEngine.louverMat,
      this.rightEngine.louverMat,
      this.leftEngine.afterburnerMat,
      this.rightEngine.afterburnerMat,
      this.cockpitRepulsorMat,
      this.conduitEnergyMat,
      this.couplerGlowMat,
    ]);
    for (const eng of [this.leftEngine, this.rightEngine]) {
      for (const hm of eng.heatMaterials) {
        dynamicMats.add(hm.mat);
      }
    }

    // Shared vertex-colored PBR finish buckets (preserves exact colors + metallic/satin/painted response)
    const sharedFinishMats = new Map<string, THREE.MeshStandardMaterial>();
    const getFinishMat = (finishKey: string, side: THREE.Side): THREE.MeshStandardMaterial => {
      const fullKey = `${finishKey}|${side}`;
      let mat = sharedFinishMats.get(fullKey);
      if (!mat) {
        if (finishKey === 'metalBright') {
          mat = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            vertexColors: true,
            metalness: 0.88,
            roughness: 0.24,
            side,
          });
        } else if (finishKey === 'metalSatin') {
          mat = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            vertexColors: true,
            metalness: 0.72,
            roughness: 0.34,
            side,
          });
        } else {
          mat = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            vertexColors: true,
            metalness: 0.28,
            roughness: 0.42,
            side,
          });
        }
        sharedFinishMats.set(fullKey, mat);
      }
      return mat;
    };

    const classifyStaticPbr = (
      mat: THREE.Material,
      forceSingleFinish: boolean
    ): { finishKey: string; color: THREE.Color; side: THREE.Side } | null => {
      if (dynamicMats.has(mat)) return null;
      if (!(mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) return null;
      const sm = mat as THREE.MeshStandardMaterial;
      if (
        sm.transparent ||
        sm.opacity < 0.99 ||
        sm.map ||
        sm.normalMap ||
        sm.bumpMap ||
        sm.roughnessMap ||
        sm.metalnessMap ||
        sm.emissiveMap ||
        sm.vertexColors ||
        sm.emissive.r > 0.001 ||
        sm.emissive.g > 0.001 ||
        sm.emissive.b > 0.001
      ) {
        return null;
      }
      const finishKey = forceSingleFinish
        ? 'metalSatin'
        : sm.metalness >= 0.72 && sm.roughness < 0.34
          ? 'metalBright'
          : sm.metalness >= 0.45
            ? 'metalSatin'
            : 'paintedSatin';
      return { finishKey, color: sm.color, side: sm.side };
    };

    const mergeGroup = (
      root: THREE.Object3D,
      skipSet: Set<THREE.Object3D>,
      forceSingleFinish = false
    ): void => {
      root.updateMatrixWorld(true);
      const invRoot = root.matrixWorld.clone().invert();
      const relMat = new THREE.Matrix4();
      const buckets = new Map<
        string,
        {
          mat: THREE.Material;
          bakeVertexColor: boolean;
          castShadow: boolean;
          receiveShadow: boolean;
          entries: Array<{ mesh: THREE.Mesh; color?: THREE.Color }>;
        }
      >();
      const matIds = new Map<THREE.Material, number>();
      let nextMatId = 1;

      const collect = (node: THREE.Object3D): void => {
        for (let i = 0; i < node.children.length; i++) {
          const child = node.children[i];
          if (skipSet.has(child)) continue;
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            if (!Array.isArray(mesh.material)) {
              const pbr = classifyStaticPbr(mesh.material, forceSingleFinish);
              if (pbr) {
                const key = `vc|${pbr.finishKey}|${pbr.side}`;
                let bucket = buckets.get(key);
                if (!bucket) {
                  bucket = {
                    mat: getFinishMat(pbr.finishKey, pbr.side),
                    bakeVertexColor: true,
                    castShadow: false,
                    receiveShadow: false,
                    entries: [],
                  };
                  buckets.set(key, bucket);
                }
                bucket.castShadow = bucket.castShadow || mesh.castShadow;
                bucket.receiveShadow = bucket.receiveShadow || mesh.receiveShadow;
                bucket.entries.push({ mesh, color: pbr.color });
              } else {
                let mid = matIds.get(mesh.material);
                if (mid === undefined) {
                  mid = nextMatId++;
                  matIds.set(mesh.material, mid);
                }
                const key = `m|${mid}|${mesh.castShadow ? 1 : 0}|${mesh.receiveShadow ? 1 : 0}`;
                let bucket = buckets.get(key);
                if (!bucket) {
                  bucket = {
                    mat: mesh.material,
                    bakeVertexColor: false,
                    castShadow: mesh.castShadow,
                    receiveShadow: mesh.receiveShadow,
                    entries: [],
                  };
                  buckets.set(key, bucket);
                }
                bucket.entries.push({ mesh });
              }
            }
          } else {
            collect(child);
          }
        }
      };

      collect(root);

      for (const bucket of buckets.values()) {
        if (bucket.entries.length < 2) continue;
        const geos: THREE.BufferGeometry[] = [];
        for (let i = 0; i < bucket.entries.length; i++) {
          const { mesh: m, color } = bucket.entries[i];
          const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
          if (!g.getAttribute('normal')) {
            g.computeVertexNormals();
          }
          const posAttr = g.getAttribute('position');
          if (!g.getAttribute('uv')) {
            g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(posAttr.count * 2), 2));
          }
          // Strip extra mismatched attributes (keep only position, normal, uv)
          for (const attrName of Object.keys(g.attributes)) {
            if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
              g.deleteAttribute(attrName);
            }
          }
          if (bucket.bakeVertexColor && color) {
            const cols = new Float32Array(posAttr.count * 3);
            const r = color.r;
            const gr = color.g;
            const b = color.b;
            for (let v = 0; v < posAttr.count; v++) {
              const v3 = v * 3;
              cols[v3] = r;
              cols[v3 + 1] = gr;
              cols[v3 + 2] = b;
            }
            g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
          }
          relMat.multiplyMatrices(invRoot, m.matrixWorld);
          g.applyMatrix4(relMat);
          geos.push(g);
        }

        const merged = mergeGeometries(geos, false);
        for (let i = 0; i < geos.length; i++) geos[i].dispose();
        if (!merged) continue;

        for (let i = 0; i < bucket.entries.length; i++) {
          const m = bucket.entries[i].mesh;
          m.parent?.remove(m);
          m.geometry.dispose();
        }

        const mergedMesh = new THREE.Mesh(merged, bucket.mat);
        mergedMesh.castShadow = bucket.castShadow;
        mergedMesh.receiveShadow = bucket.receiveShadow;
        root.add(mergedMesh);
      }

      // Prune empty non-skipped wrapper groups
      const prune = (node: THREE.Object3D): void => {
        for (let i = node.children.length - 1; i >= 0; i--) {
          const child = node.children[i];
          if (skipSet.has(child) || (child as THREE.Mesh).isMesh) continue;
          prune(child);
          if (child.children.length === 0) {
            node.remove(child);
          }
        }
      };
      prune(root);
    };

    const emptySkip = new Set<THREE.Object3D>();
    for (const eng of [this.leftEngine, this.rightEngine]) {
      const engSkip = new Set<THREE.Object3D>([
        eng.bellyGroup,
        eng.intakeGroup,
        eng.fanGroup,
        eng.exhaustCore,
        eng.exhaustOuter,
        eng.reversePuff,
        eng.emitterWorldDummy,
        eng.pylonDummy,
        eng.modNitroGroup,
        eng.modCoolantGroup,
        eng.modFlyingGroup,
      ]);
      for (const f of eng.flaps) {
        engSkip.add(f.hingeOffset);
        engSkip.add(f.pivot);
      }
      mergeGroup(eng.root, engSkip, false);
      mergeGroup(eng.bellyGroup, emptySkip, true);
      mergeGroup(eng.modNitroGroup, emptySkip, true);
      mergeGroup(eng.modCoolantGroup, emptySkip, true);
      mergeGroup(eng.modFlyingGroup, emptySkip, true);
      for (const f of eng.flaps) {
        mergeGroup(f.pivot, emptySkip, true);
      }
    }

    const cockpitSkip = new Set<THREE.Object3D>([
      this.cockpitPilotGroup,
      this.cockpitLeftWingGroup,
      this.cockpitRightWingGroup,
      this.cockpitLeftArmGroup,
      this.cockpitRightArmGroup,
      this.cockpitLeftArmDummy,
      this.cockpitRightArmDummy,
    ]);
    mergeGroup(this.cockpitGroup, cockpitSkip, false);
    mergeGroup(this.cockpitPilotGroup, emptySkip, true);
    mergeGroup(this.cockpitLeftWingGroup, emptySkip, true);
    mergeGroup(this.cockpitRightWingGroup, emptySkip, true);
    const armSkip = new Set<THREE.Object3D>([this.cockpitLeftArmDummy, this.cockpitRightArmDummy]);
    mergeGroup(this.cockpitLeftArmGroup, armSkip, true);
    mergeGroup(this.cockpitRightArmGroup, armSkip, true);

    for (const cable of [this.leftCable, this.rightCable]) {
      for (const m of cable.mounts) {
        mergeGroup(m.node, emptySkip, true);
      }
    }
  }

  public setWreckLight(
    worldPos: THREE.Vector3,
    colorHex: number,
    intensity: number,
    distance: number,
    worldGroup: THREE.Group
  ): void {
    if (this.damperLight.parent !== worldGroup) {
      worldGroup.add(this.damperLight);
    }
    this.damperLight.color.setHex(colorHex);
    this.damperLight.distance = distance;
    this.damperLight.decay = 1.4;
    this.damperLight.intensity = intensity;
    this.damperLight.position.copy(worldPos);
  }

  public clearWreckLight(): void {
    this.damperLight.intensity = 0;
  }

  public setModification(mod: PodModificationId): void {
    for (const eng of [this.leftEngine, this.rightEngine]) {
      eng.modNitroGroup.visible = mod === 'nitro';
      eng.modCoolantGroup.visible = mod === 'cooled';
      eng.modFlyingGroup.visible = mod === 'flying';
    }
  }

  /**
   * Swaps the procedural bodywork for the Blender-built model. Groups, plumes, cables, mod kits and
   * attachment points stay the same objects, so animation and crash breakup keep working.
   */
  public applySculptedModel(model: PlayerPodModel): void {
    const plasma = new THREE.MeshBasicMaterial({ color: 0xe040fb });
    const glass = new THREE.MeshPhysicalMaterial({
      color: 0xa8641e,
      metalness: 0.95,
      roughness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    });

    for (const [eng, side] of [
      [this.leftEngine, -1],
      [this.rightEngine, 1],
    ] as const) {
      const mirrored = side < 0;
      const nozzle = model.material('nozzle').clone();
      // Occlusion in the red channel keeps the petals readable when they glow red-hot.
      nozzle.emissiveMap = nozzle.aoMap;
      const louver = model.material('louver').clone();
      eng.louverMat = louver;
      eng.heatMaterials = [
        { mat: nozzle, baseColor: nozzle.color.clone(), baseEmissive: nozzle.emissive.clone() },
      ];

      this.clearBodywork(eng.root, [
        eng.bellyGroup,
        eng.intakeGroup,
        ...eng.flaps.map((f) => f.hingeOffset),
        eng.exhaustCore,
        eng.exhaustOuter,
        eng.reversePuff,
        eng.emitterWorldDummy,
        eng.pylonDummy,
        eng.modNitroGroup,
        eng.modCoolantGroup,
        eng.modFlyingGroup,
      ]);
      eng.root.add(
        model.instantiate('engine_body', mirrored, true, {
          nozzle,
          louver,
          afterburner: eng.afterburnerMat,
          plasma,
        })
      );

      this.clearBodywork(eng.bellyGroup);
      eng.bellyGroup.add(model.instantiate('belly_tank', mirrored, true));

      this.clearBodywork(eng.intakeGroup, [eng.fanGroup]);
      this.clearBodywork(eng.fanGroup);
      eng.fanGroup.add(model.instantiate('fan', mirrored, false));

      eng.flaps.forEach((flap, i) => {
        this.clearBodywork(flap.pivot);
        const blade = model.instantiate(`flap_${i}` as 'flap_0' | 'flap_1' | 'flap_2', mirrored, true);
        // Blades are modelled at 12 o'clock; the hinge axis is tangential, so its angle is the flap's.
        blade.rotation.z = Math.atan2(flap.axis.y, flap.axis.x) - Math.PI;
        flap.pivot.add(blade);
      });
    }

    this.clearBodywork(this.cockpitGroup, [
      this.cockpitPilotGroup,
      this.cockpitLeftWingGroup,
      this.cockpitRightWingGroup,
      this.cockpitLeftArmGroup,
      this.cockpitRightArmGroup,
      this.cockpitLeftArmDummy,
      this.cockpitRightArmDummy,
    ]);
    this.tailRattle = model.instantiate('rattle', false, false);
    this.tailRattle.position.set(0, 0.05, 1.36);
    this.cockpitGroup.add(
      model.instantiate('cockpit_body', false, true, {
        glass,
        glow: this.couplerGlowMat,
        repulsor: this.cockpitRepulsorMat,
      }),
      this.tailRattle
    );
    for (const [part, left, right] of [
      ['cheek', this.cockpitLeftWingGroup, this.cockpitRightWingGroup],
      ['arm', this.cockpitLeftArmGroup, this.cockpitRightArmGroup],
    ] as const) {
      this.clearBodywork(left);
      this.clearBodywork(right);
      left.add(model.instantiate(part, true, true));
      right.add(model.instantiate(part, false, true));
    }
  }

  /** Removes and frees every child except `keep`. Materials are shared with cables and mod kits. */
  private clearBodywork(group: THREE.Object3D, keep: readonly THREE.Object3D[] = []): void {
    for (const child of [...group.children]) {
      if (keep.includes(child)) continue;
      group.remove(child);
      child.traverse((obj) => {
        if (obj instanceof THREE.Mesh) (obj.geometry as THREE.BufferGeometry).dispose();
      });
    }
  }

  public update(t: PodTelemetry, dt: number, elapsedTime: number): void {
    this.podRoot.position.copy(t.pos);
    this.podRoot.rotation.set(t.pitch, t.yaw, t.roll, 'YXZ');

    // Subtle engine vibration & trailing cockpit
    const malfTier = t.hullIntegrity > 0 ? getHullMalfunctionTier(t.hullIntegrity) : 0;
    const malfSeverity = malfTier / 3; // 0, 0.33, 0.67, 1.0
    const malfVib = malfTier > 0 ? (0.012 + malfSeverity * 0.032) : 0;
    const overloadVib = t.airborneOverload ? 0.055 : 0;
    const overheatVib = t.overheatedLeft || t.overheatedRight ? 0.032 : 0;
    const nitroVib = t.nitroActive ? 0.028 : 0;
    const vib =
      (Math.abs(t.pLeft) + Math.abs(t.pRight)) * 0.008 +
      malfVib +
      overloadVib +
      overheatVib +
      nitroVib;
    this.enginesGroup.position.set(
      (Math.random() - 0.5) * vib,
      (Math.random() - 0.5) * vib,
      0
    );
    this.enginesGroup.rotation.x = 0;

    // Organic idle hover dangle transitioning into subtle high-speed aerodynamic buffet
    const idleWeight = 1 - THREE.MathUtils.clamp(t.speedMs / 18, 0, 1);
    const aeroWeight = THREE.MathUtils.clamp(t.speedMs / 75, 0, 1);
    const revEnergy = (Math.abs(t.pLeft) + Math.abs(t.pRight)) * 0.5;
    const idleSwayX =
      (Math.sin(elapsedTime * 1.45) * 0.085 + Math.sin(elapsedTime * 2.85) * 0.025) *
      idleWeight;
    const idleBobY =
      (Math.sin(elapsedTime * 2.15 + 0.6) * 0.065 + Math.cos(elapsedTime * 3.9) * 0.018) *
      idleWeight;
    const idleRoll =
      (Math.cos(elapsedTime * 1.45) * 0.048 + Math.sin(elapsedTime * 2.7) * 0.015) *
      idleWeight;
    const idlePitch = Math.sin(elapsedTime * 1.85 + 1.1) * 0.028 * idleWeight;

    const buffetScale =
      aeroWeight * (0.016 + t.landingBoost * 0.014 + (t.nitroActive ? 0.016 : 0)) +
      revEnergy * 0.008;
    const aeroBuffetX = Math.sin(elapsedTime * 17.3) * buffetScale;
    const aeroBuffetY = Math.cos(elapsedTime * 21.7) * buffetScale * 0.9;
    const aeroBuffetRoll = Math.sin(elapsedTime * 14.9) * buffetScale * 1.1;
    const aeroBuffetPitch = Math.cos(elapsedTime * 16.1) * buffetScale * 0.65;

    // Independent per-engine elastic motion (~50% of cabin dangle + out-of-phase hover float)
    const engL = t.engineLeftOffset;
    const engR = t.engineRightOffset;
    const engIdleX_L =
      (Math.sin(elapsedTime * 1.65 + 0.8) * 0.042 + Math.sin(elapsedTime * 3.1) * 0.012) *
      idleWeight;
    const engIdleY_L =
      (Math.sin(elapsedTime * 2.35 + 1.9) * 0.036 + Math.cos(elapsedTime * 4.2) * 0.01) *
      idleWeight;
    const engIdleZ_L = Math.sin(elapsedTime * 1.9 + 0.4) * 0.025 * idleWeight;
    const engIdleRoll_L = Math.cos(elapsedTime * 1.7 + 0.5) * 0.026 * idleWeight;
    const engIdlePitch_L = Math.sin(elapsedTime * 2.05 + 2.2) * 0.016 * idleWeight;

    const engIdleX_R =
      (Math.sin(elapsedTime * 1.55 + 3.4) * 0.042 + Math.cos(elapsedTime * 2.95) * 0.012) *
      idleWeight;
    const engIdleY_R =
      (Math.sin(elapsedTime * 2.25 + 4.5) * 0.036 + Math.sin(elapsedTime * 3.85) * 0.01) *
      idleWeight;
    const engIdleZ_R = Math.cos(elapsedTime * 1.8 + 2.1) * 0.025 * idleWeight;
    const engIdleRoll_R = Math.sin(elapsedTime * 1.6 + 3.1) * 0.026 * idleWeight;
    const engIdlePitch_R = Math.cos(elapsedTime * 1.95 + 0.7) * 0.016 * idleWeight;

    const engBuffetL = buffetScale * 0.52;
    const engBuffetR = buffetScale * 0.52;

    // Purely graphical engine malfunction shudder & misfire coughs when hull < 75%
    const malfCoughL =
      malfTier > 0 && Math.sin(elapsedTime * (5.3 + malfTier * 2.1) + 0.7) > 0.92 - malfSeverity * 0.14
        ? 1
        : 0;
    const malfCoughR =
      malfTier > 0 && Math.sin(elapsedTime * (4.7 + malfTier * 2.4) + 3.1) > 0.92 - malfSeverity * 0.14
        ? 1
        : 0;
    const malfAmp = malfSeverity * (0.025 + revEnergy * 0.028);
    const malfJitXL = malfAmp * Math.sin(elapsedTime * 37.3 + 0.4) + malfCoughL * malfSeverity * 0.045 * (Math.random() - 0.5);
    const malfJitYL = malfAmp * Math.cos(elapsedTime * 43.1 + 1.1) + malfCoughL * malfSeverity * 0.04 * (Math.random() - 0.5);
    const malfJitZL = malfCoughL * malfSeverity * 0.09;
    const malfRollL = malfAmp * 1.4 * Math.sin(elapsedTime * 29.7) + malfCoughL * malfSeverity * 0.055;
    const malfPitchL = malfAmp * 0.9 * Math.cos(elapsedTime * 33.4) - malfCoughL * malfSeverity * 0.04;

    const malfJitXR = malfAmp * Math.cos(elapsedTime * 35.9 + 2.2) + malfCoughR * malfSeverity * 0.045 * (Math.random() - 0.5);
    const malfJitYR = malfAmp * Math.sin(elapsedTime * 41.7 + 2.8) + malfCoughR * malfSeverity * 0.04 * (Math.random() - 0.5);
    const malfJitZR = malfCoughR * malfSeverity * 0.09;
    const malfRollR = malfAmp * 1.4 * Math.cos(elapsedTime * 28.3 + 1.5) - malfCoughR * malfSeverity * 0.055;
    const malfPitchR = malfAmp * 0.9 * Math.sin(elapsedTime * 31.8 + 0.9) - malfCoughR * malfSeverity * 0.04;

    this.leftEngine.root.position.set(
      -1.35 + engL.x + engIdleX_L + Math.sin(elapsedTime * 19.1 + 0.5) * engBuffetL + malfJitXL,
      engL.y + engIdleY_L + Math.cos(elapsedTime * 23.3 + 1.2) * engBuffetL + malfJitYL,
      engL.z + engIdleZ_L + malfJitZL
    );
    this.leftEngine.root.rotation.set(
      engL.pitch + engIdlePitch_L + Math.cos(elapsedTime * 17.5) * engBuffetL * 0.65 + malfPitchL,
      engL.yaw + engIdleX_L * 0.14,
      engL.roll + engIdleRoll_L + Math.sin(elapsedTime * 15.8 + 0.9) * engBuffetL * 1.1 + malfRollL,
      'YXZ'
    );

    this.rightEngine.root.position.set(
      1.35 + engR.x + engIdleX_R + Math.cos(elapsedTime * 18.4 + 2.1) * engBuffetR + malfJitXR,
      engR.y + engIdleY_R + Math.sin(elapsedTime * 22.7 + 3.0) * engBuffetR + malfJitYR,
      engR.z + engIdleZ_R + malfJitZR
    );
    this.rightEngine.root.rotation.set(
      engR.pitch + engIdlePitch_R + Math.sin(elapsedTime * 16.9 + 1.7) * engBuffetR * 0.65 + malfPitchR,
      engR.yaw + engIdleX_R * 0.14,
      engR.roll + engIdleRoll_R + Math.cos(elapsedTime * 15.2 + 2.4) * engBuffetR * 1.1 + malfRollR,
      'YXZ'
    );

    this.cockpitGroup.position.set(
      t.cockpitLatOffset + idleSwayX + aeroBuffetX,
      0.85 + t.cockpitVertOffset + idleBobY + aeroBuffetY,
      COCKPIT_BASE_Z + t.cockpitLongOffset
    );
    this.cockpitGroup.rotation.set(
      t.cockpitPitchOffset + idlePitch + aeroBuffetPitch,
      t.cockpitYawOffset + idleSwayX * 0.16,
      t.cockpitRollOffset + idleRoll + aeroBuffetRoll,
      'YXZ'
    );
    this.cockpitPilotGroup.rotation.z = t.roll * 0.3;

    // The rattlesnake tail shakes harder with engine heat, nitro and hull damage
    if (this.tailRattle) {
      const agitation = THREE.MathUtils.clamp(
        THREE.MathUtils.smoothstep(Math.max(t.heatLeft, t.heatRight), 35, 100) * 0.8 +
          (t.nitroActive ? 0.5 : 0) +
          malfSeverity * 0.4,
        0,
        1
      );
      this.tailRattle.rotation.set(
        0.1 + Math.sin(elapsedTime * 1.7) * 0.05,
        Math.sin(elapsedTime * 2.3) * 0.08 + Math.sin(elapsedTime * 88) * 0.16 * agitation,
        0
      );
    }

    // Reactive under-belly repulsor pad glow & cable coupler / power conduit accents
    const repulsorPulse = 0.9 + Math.sin(elapsedTime * 7.5) * 0.12;
    this.cockpitRepulsorMat.emissiveIntensity =
      (1.25 + t.landingBoost * 1.9 + (t.nitroActive ? 0.6 : 0)) * repulsorPulse;

    const maxHeat = Math.max(t.heatLeft, t.heatRight) / 100;
    const malfFlicker =
      malfTier > 0 && (malfCoughL > 0 || malfCoughR > 0 || Math.random() < malfSeverity * 0.08)
        ? 0.35 + Math.random() * 0.4
        : 1.0;
    const energyPulse = (0.85 + 0.15 * Math.sin(elapsedTime * 11.0)) * malfFlicker;
    if (t.coolantActive) {
      this.couplerGlowMat.color.setHex(0x67e8f9);
      this.couplerGlowMat.emissive.setHex(0x38bdf8);
      this.couplerGlowMat.emissiveIntensity = 1.9 * energyPulse;
      this.conduitEnergyMat.emissive.setHex(0x0c4a6e);
      this.conduitEnergyMat.emissiveIntensity = 0.9;
    } else if (t.nitroActive) {
      this.couplerGlowMat.color.setHex(0xfb923c);
      this.couplerGlowMat.emissive.setHex(0xf97316);
      this.couplerGlowMat.emissiveIntensity = 2.1 * energyPulse;
      this.conduitEnergyMat.emissive.setHex(0x9a3412);
      this.conduitEnergyMat.emissiveIntensity = 1.15;
    } else if (t.landingBoost > 0.05) {
      this.couplerGlowMat.color.setHex(0x7dd3fc);
      this.couplerGlowMat.emissive.setHex(0x38bdf8);
      this.couplerGlowMat.emissiveIntensity = (1.1 + t.landingBoost * 1.3) * energyPulse;
      this.conduitEnergyMat.emissive.setHex(0x1e3a5f);
      this.conduitEnergyMat.emissiveIntensity = 0.65;
    } else {
      this.couplerGlowMat.color.setHex(0x38bdf8);
      this.couplerGlowMat.emissive.setHex(0x0ea5e9);
      this.couplerGlowMat.emissiveIntensity = (0.55 + revEnergy * 0.65) * energyPulse;
      this.conduitEnergyMat.emissive.setHex(0x451a03);
      this.conduitEnergyMat.emissiveIntensity = 0.18 + revEnergy * 0.25 + maxHeat * 0.65;
    }

    // Update left & right engine animations
    this.flapFlareLeft = THREE.MathUtils.lerp(
      this.flapFlareLeft,
      t.pLeft < -0.05 ? 1 : 0,
      1 - Math.exp(-14 * dt)
    );
    this.flapFlareRight = THREE.MathUtils.lerp(
      this.flapFlareRight,
      t.pRight < -0.05 ? 1 : 0,
      1 - Math.exp(-14 * dt)
    );

    this.updateEngineVisuals(
      this.leftEngine,
      t.pLeft,
      this.flapFlareLeft,
      t.landingBoost,
      t.airborneOverload,
      t.heatLeft,
      t.overheatedLeft,
      t.nitroActive && !t.overheatedLeft,
      malfSeverity,
      malfCoughL > 0,
      dt,
      elapsedTime,
      0.0
    );
    this.updateEngineVisuals(
      this.rightEngine,
      t.pRight,
      this.flapFlareRight,
      t.landingBoost,
      t.airborneOverload,
      t.heatRight,
      t.overheatedRight,
      t.nitroActive && !t.overheatedRight,
      malfSeverity,
      malfCoughR > 0,
      dt,
      elapsedTime,
      2.3
    );

    // Glow under pod during landing boost, nitro burn, or cryo-coolant flush
    if (t.nitroActive) {
      this.damperLight.color.setHex(0xf97316);
      this.damperLight.intensity = 20;
    } else if (t.coolantActive) {
      this.damperLight.color.setHex(0x67e8f9);
      this.damperLight.intensity = 15;
    } else if (t.landingBoost > 0.02) {
      this.damperLight.color.setHex(0x38bdf8);
      this.damperLight.intensity = t.landingBoost * 22;
    } else {
      this.damperLight.intensity = 0;
    }

    // Ensure matrices are current before computing local attachment points
    this.podRoot.updateMatrixWorld(true);
    const invRoot = this.tmpInvRoot.copy(this.podRoot.matrixWorld).invert();

    // Update Volumetric Multi-Strand Plasma Binder Arc (unstable crackle & brief flickers when hull damaged)
    this.leftEngine.emitterWorldDummy.getWorldPosition(this.tmpA).applyMatrix4(invRoot);
    this.rightEngine.emitterWorldDummy.getWorldPosition(this.tmpB).applyMatrix4(invRoot);
    const plasmaJitterMult = 1 + malfSeverity * 1.35 + (malfCoughL || malfCoughR ? malfSeverity * 0.85 : 0);
    const plasmaFlicker =
      malfTier > 0 && Math.random() < malfSeverity * 0.12
        ? 0.25 + Math.random() * 0.45
        : 1.0;
    this.updateVolumetricPlasma(
      this.tmpA,
      this.tmpB,
      elapsedTime,
      0.068 * plasmaJitterMult,
      0.095 * plasmaJitterMult,
      plasmaFlicker,
      0
    );

    // Update Twin Detailed Multi-Strand Control Tether Cables
    this.leftEngine.pylonDummy.getWorldPosition(this.tmpA).applyMatrix4(invRoot);
    this.cockpitLeftArmDummy.getWorldPosition(this.tmpB).applyMatrix4(invRoot);
    this.updateDetailedCable(
      this.leftCable,
      this.tmpA,
      this.tmpB,
      this.leftEngine.root.quaternion,
      this.cockpitGroup.quaternion,
      t,
      t.pLeft,
      dt
    );

    this.rightEngine.pylonDummy.getWorldPosition(this.tmpA).applyMatrix4(invRoot);
    this.cockpitRightArmDummy.getWorldPosition(this.tmpB).applyMatrix4(invRoot);
    this.updateDetailedCable(
      this.rightCable,
      this.tmpA,
      this.tmpB,
      this.rightEngine.root.quaternion,
      this.cockpitGroup.quaternion,
      t,
      t.pRight,
      dt
    );
  }

  private updateEngineVisuals(
    eng: EngineVisualRefs,
    power: number,
    flare: number,
    landingBoost: number,
    airborneOverload: boolean,
    heat: number,
    overheated: boolean,
    nitroActive: boolean,
    malfunctionSeverity: number,
    malfunctionCough: boolean,
    dt: number,
    elapsedTime: number,
    phaseOffset: number
  ): void {
    // Update engine hull redness & thermal glow based on overheat level (0..100)
    const heatFrac = THREE.MathUtils.clamp(heat / 100, 0, 1);
    const redness = Math.pow(heatFrac, 1.15);
    const overheatPulse = overheated ? 0.85 + 0.15 * Math.sin(elapsedTime * 16) : 1.0;
    for (let i = 0; i < eng.heatMaterials.length; i++) {
      const entry = eng.heatMaterials[i];
      entry.mat.color.copy(entry.baseColor).lerp(this.heatColor, redness * 0.65);
      entry.mat.emissive
        .copy(entry.baseEmissive)
        .lerp(this.heatEmissiveColor, redness * (overheated ? overheatPulse : 0.82));
      entry.mat.emissiveIntensity =
        1.0 + redness * (overheated ? 2.2 * overheatPulse : 1.35);
    }

    // Reactive dual-flank slatted heat-sink louvers (dark gunmetal -> molten orange-gold glow)
    const louverHeat = THREE.MathUtils.smoothstep(heatFrac, 0.08, 1.0);
    const louverPulse = 0.92 + 0.08 * Math.sin(elapsedTime * 15 + phaseOffset);
    eng.louverMat.emissive
      .copy(this.louverCoolColor)
      .lerp(this.louverHotEmissive, Math.min(1, louverHeat * 1.15))
      .lerp(this.louverOverheatEmissive, Math.max(0, (heatFrac - 0.65) / 0.35));
    eng.louverMat.emissiveIntensity =
      louverHeat * (overheated ? 3.2 * overheatPulse : 2.15) * louverPulse;

    // Spin 28-blade intake fan (slightly sluggish & stuttering visually when damaged)
    const fanMalfScale =
      malfunctionSeverity > 0
        ? (1 - malfunctionSeverity * 0.24) *
          (malfunctionCough ? 0.52 : 0.92 + 0.08 * Math.sin(elapsedTime * 19 + phaseOffset))
        : 1.0;
    eng.fanGroup.rotation.z +=
      dt *
      (4.0 + Math.abs(power) * 32.0 + landingBoost * 24.0 + (nitroActive ? 22.0 : 0)) *
      fanMalfScale;

    // Flare forward framed airbrake scoops on reverse (-30%)
    const flareRad = flare * THREE.MathUtils.degToRad(26);
    for (const f of eng.flaps) {
      f.pivot.setRotationFromAxisAngle(f.axis, f.sign * flareRad);
    }

    // Rear volumetric exhaust jet plumes + inner afterburner flame-holder ring
    const posP = Math.max(0, power);
    const effPlume = Math.max(posP, landingBoost * 0.85, nitroActive ? 1.15 : 0);
    if (effPlume > 0.02) {
      const malfDropout =
        malfunctionSeverity > 0 &&
        (malfunctionCough
          ? Math.random() < 0.25 + malfunctionSeverity * 0.35
          : Math.random() < malfunctionSeverity * 0.045);

      if (malfDropout) {
        eng.exhaustCore.visible = false;
        eng.exhaustOuter.visible = false;
        eng.afterburnerMat.emissiveIntensity = 0.25;
      } else {
        eng.exhaustCore.visible = true;
        eng.exhaustOuter.visible = true;
        const malfSputter =
          malfunctionSeverity > 0
            ? (1 - malfunctionSeverity * 0.16) *
              (malfunctionCough
                ? 0.45 + Math.random() * 0.45
                : 1 - malfunctionSeverity * 0.22 * (0.5 + 0.5 * Math.sin(elapsedTime * 27 + phaseOffset)) * Math.random())
            : 1.0;
        const sputter = (airborneOverload ? 0.65 + Math.random() * 0.7 : 1.0) * malfSputter;
        const flicker = (0.92 + Math.sin(elapsedTime * 45 * Math.PI * 2) * 0.10) * sputter;
        const boostScale = 1 + landingBoost * 0.72 + (nitroActive ? 0.45 : 0);
        const lenScale = (0.38 + effPlume * 1.35) * flicker * boostScale;
        const radScale =
          (0.72 + Math.min(1.4, effPlume) * 0.38) *
          (1 + landingBoost * 0.26 + (nitroActive ? 0.20 : 0)) *
          (malfunctionCough ? 0.82 : 1.0);
        eng.exhaustCore.scale.set(radScale, radScale, lenScale * 0.85);
        eng.exhaustOuter.scale.set(radScale * 1.12, radScale * 1.12, lenScale);

        const outerColor = eng.exhaustOuterMat.uniforms.uColorOuter.value as THREE.Color;
        const innerColor = eng.exhaustOuterMat.uniforms.uColorInner.value as THREE.Color;
        if (airborneOverload) {
          outerColor.copy(this.overloadOuterColor);
          innerColor.copy(this.nitroInnerColor);
        } else if (nitroActive) {
          outerColor.copy(this.nitroOuterColor);
          innerColor.copy(this.nitroInnerColor);
        } else if (landingBoost > 0.02) {
          const lb = Math.min(1, landingBoost * 1.2);
          outerColor.copy(this.normalOuterColor).lerp(this.boostOuterColor, lb);
          innerColor.copy(this.normalInnerColor).lerp(this.boostInnerColor, lb);
        } else if (malfunctionSeverity > 0) {
          outerColor
            .copy(this.normalOuterColor)
            .lerp(
              this.malfunctionOuterColor,
              malfunctionCough ? 0.65 : malfunctionSeverity * 0.32
            );
          innerColor.copy(this.normalInnerColor);
        } else {
          outerColor.copy(this.normalOuterColor);
          innerColor.copy(this.normalInnerColor);
        }

        (eng.exhaustCoreMat.uniforms.uColorOuter.value as THREE.Color).copy(innerColor);
        (eng.exhaustCoreMat.uniforms.uColorInner.value as THREE.Color).copy(innerColor);
        eng.exhaustOuterMat.uniforms.uTime.value = elapsedTime + phaseOffset;
        eng.exhaustCoreMat.uniforms.uTime.value = elapsedTime + phaseOffset;

        eng.afterburnerMat.emissive.copy(outerColor).lerp(innerColor, 0.35);
        eng.afterburnerMat.emissiveIntensity = (0.75 + effPlume * 1.45) * flicker;
      }
    } else {
      eng.exhaustCore.visible = false;
      eng.exhaustOuter.visible = false;
      eng.afterburnerMat.emissive.copy(this.normalOuterColor);
      eng.afterburnerMat.emissiveIntensity = 0.22 + heatFrac * 0.6;
    }

    // Forward reverse-thrust puff
    if (power < -0.05) {
      eng.reversePuff.visible = true;
      const puffScale = 0.8 + Math.sin(elapsedTime * 40) * 0.2;
      eng.reversePuff.scale.set(puffScale, puffScale, puffScale);
    } else {
      eng.reversePuff.visible = false;
    }
  }

  private createCabinDustTextures(): {
    dustColorTex: THREE.CanvasTexture;
    dustRoughnessTex: THREE.CanvasTexture;
  } {
    const size = 256;
    const colorCanvas = document.createElement('canvas');
    colorCanvas.width = size;
    colorCanvas.height = size;
    const cctx = colorCanvas.getContext('2d')!;

    const roughCanvas = document.createElement('canvas');
    roughCanvas.width = size;
    roughCanvas.height = size;
    const rctx = roughCanvas.getContext('2d')!;

    // Deterministic PRNG for consistent desert weathering
    let seed = 4219;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // Base warm brushed steel + medium roughness
    cctx.fillStyle = '#adb6c2';
    cctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#686868';
    rctx.fillRect(0, 0, size, size);

    // Subtle brushed metal streaks & panel wear
    for (let i = 0; i < 220; i++) {
      const y = rand() * size;
      const len = 30 + rand() * 110;
      const x = rand() * size;
      const bright = rand() > 0.5;
      cctx.fillStyle = bright ? 'rgba(225, 232, 240, 0.08)' : 'rgba(50, 56, 66, 0.09)';
      cctx.fillRect(x, y, len, 1 + rand() * 2);
    }

    // Desert sand/ochre dust patches & windblown grime streaks
    for (let i = 0; i < 160; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rx = 8 + rand() * 34;
      const ry = 4 + rand() * 16;
      const alpha = 0.08 + rand() * 0.22;
      const warm = rand() > 0.35;
      cctx.fillStyle = warm
        ? `rgba(196, 152, 102, ${alpha.toFixed(2)})`
        : `rgba(154, 114, 76, ${alpha.toFixed(2)})`;
      cctx.beginPath();
      cctx.ellipse(x, y, rx, ry, (rand() - 0.5) * 0.4, 0, Math.PI * 2);
      cctx.fill();

      // Dusty spots become much rougher (matte)
      const rAlpha = 0.22 + rand() * 0.45;
      rctx.fillStyle = `rgba(235, 235, 235, ${rAlpha.toFixed(2)})`;
      rctx.beginPath();
      rctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      rctx.fill();
    }

    // Fine grit speckles
    for (let i = 0; i < 650; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const s = 1 + rand() * 2.2;
      cctx.fillStyle =
        rand() > 0.3 ? 'rgba(188, 146, 98, 0.35)' : 'rgba(82, 62, 44, 0.28)';
      cctx.fillRect(x, y, s, s);
      rctx.fillStyle = 'rgba(245, 245, 245, 0.5)';
      rctx.fillRect(x, y, s, s);
    }

    const dustColorTex = new THREE.CanvasTexture(colorCanvas);
    dustColorTex.wrapS = THREE.RepeatWrapping;
    dustColorTex.wrapT = THREE.RepeatWrapping;
    dustColorTex.repeat.set(2, 2);
    dustColorTex.colorSpace = THREE.SRGBColorSpace;

    const dustRoughnessTex = new THREE.CanvasTexture(roughCanvas);
    dustRoughnessTex.wrapS = THREE.RepeatWrapping;
    dustRoughnessTex.wrapT = THREE.RepeatWrapping;
    dustRoughnessTex.repeat.set(2, 2);

    return { dustColorTex, dustRoughnessTex };
  }

  private createCableTextures(): {
    cableColorTex: THREE.CanvasTexture;
    cableBumpTex: THREE.CanvasTexture;
  } {
    const size = 256;
    const colorCanvas = document.createElement('canvas');
    colorCanvas.width = size;
    colorCanvas.height = size;
    const cctx = colorCanvas.getContext('2d')!;

    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = size;
    bumpCanvas.height = size;
    const bctx = bumpCanvas.getContext('2d')!;

    // Dark recessed steel wire-rope base
    cctx.fillStyle = '#252a33';
    cctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#202020';
    bctx.fillRect(0, 0, size, size);

    // 6 diagonal twisted braided steel strands (seamless tileable diagonals)
    const strands = 6;
    const step = size / strands;
    for (let k = -strands; k <= strands * 2; k++) {
      const x0 = k * step;

      // Primary raised steel strand ridge
      const grad = cctx.createLinearGradient(x0, 0, x0 + step * 0.72, 0);
      grad.addColorStop(0.0, '#1c2028');
      grad.addColorStop(0.28, '#5a6475');
      grad.addColorStop(0.52, '#9ca8ba');
      grad.addColorStop(0.76, '#4c5564');
      grad.addColorStop(1.0, '#181c22');

      cctx.strokeStyle = grad;
      cctx.lineWidth = step * 0.68;
      cctx.beginPath();
      cctx.moveTo(x0, 0);
      cctx.lineTo(x0 + size, size);
      cctx.stroke();

      // Bump ridge
      bctx.strokeStyle = '#e8e8e8';
      bctx.lineWidth = step * 0.48;
      bctx.beginPath();
      bctx.moveTo(x0, 0);
      bctx.lineTo(x0 + size, size);
      bctx.stroke();

      // Fine sub-wire cross-hatch scoring across each strand
      cctx.strokeStyle = 'rgba(220, 230, 244, 0.22)';
      cctx.lineWidth = 2;
      cctx.beginPath();
      cctx.moveTo(x0 + step * 0.14, 0);
      cctx.lineTo(x0 + size + step * 0.14, size);
      cctx.stroke();

      // Deep dark inter-strand valley
      cctx.strokeStyle = 'rgba(10, 13, 18, 0.85)';
      cctx.lineWidth = 4;
      cctx.beginPath();
      cctx.moveTo(x0 + step * 0.5, 0);
      cctx.lineTo(x0 + size + step * 0.5, size);
      cctx.stroke();

      bctx.strokeStyle = '#0a0a0a';
      bctx.lineWidth = 5;
      bctx.beginPath();
      bctx.moveTo(x0 + step * 0.5, 0);
      bctx.lineTo(x0 + size + step * 0.5, size);
      bctx.stroke();
    }

    // Subtle cross-wire weave ribs & weathered desert oil patina
    for (let y = 0; y < size; y += 8) {
      cctx.fillStyle = y % 16 === 0 ? 'rgba(20, 24, 30, 0.24)' : 'rgba(180, 145, 105, 0.08)';
      cctx.fillRect(0, y, size, 2);
      bctx.fillStyle = y % 16 === 0 ? 'rgba(0, 0, 0, 0.28)' : 'rgba(255, 255, 255, 0.12)';
      bctx.fillRect(0, y, size, 2);
    }

    const cableColorTex = new THREE.CanvasTexture(colorCanvas);
    cableColorTex.wrapS = THREE.RepeatWrapping;
    cableColorTex.wrapT = THREE.RepeatWrapping;
    cableColorTex.colorSpace = THREE.SRGBColorSpace;

    const cableBumpTex = new THREE.CanvasTexture(bumpCanvas);
    cableBumpTex.wrapS = THREE.RepeatWrapping;
    cableBumpTex.wrapT = THREE.RepeatWrapping;

    return { cableColorTex, cableBumpTex };
  }

  private createEngineTitaniumTextures(): {
    titaniumColorTex: THREE.CanvasTexture;
    titaniumRoughTex: THREE.CanvasTexture;
  } {
    const size = 512;
    const cCanvas = document.createElement('canvas');
    cCanvas.width = size;
    cCanvas.height = size;
    const cctx = cCanvas.getContext('2d')!;

    const rCanvas = document.createElement('canvas');
    rCanvas.width = size;
    rCanvas.height = size;
    const rctx = rCanvas.getContext('2d')!;

    let seed = 9187;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // Base brushed aerospace titanium with heat-blued & scorched aft gradient (top->bottom V)
    const baseGrad = cctx.createLinearGradient(0, 0, 0, size);
    baseGrad.addColorStop(0.0, '#c0cad6');
    baseGrad.addColorStop(0.62, '#aeb8c6');
    baseGrad.addColorStop(0.78, '#8d87a4'); // iridescent violet-blue heat tint
    baseGrad.addColorStop(0.90, '#625b78');
    baseGrad.addColorStop(1.0, '#302c36');  // exhaust scorch
    cctx.fillStyle = baseGrad;
    cctx.fillRect(0, 0, size, size);

    const roughGrad = rctx.createLinearGradient(0, 0, 0, size);
    roughGrad.addColorStop(0.0, '#444444');
    roughGrad.addColorStop(0.72, '#505050');
    roughGrad.addColorStop(1.0, '#787878');
    rctx.fillStyle = roughGrad;
    rctx.fillRect(0, 0, size, size);

    // Fine circumferential brushed-metal machining streaks
    for (let i = 0; i < 420; i++) {
      const y = rand() * size;
      const x = rand() * size;
      const w = 40 + rand() * 160;
      const bright = rand() > 0.45;
      cctx.fillStyle = bright ? 'rgba(240, 246, 255, 0.08)' : 'rgba(28, 34, 44, 0.09)';
      cctx.fillRect(x, y, w, 1 + rand() * 1.5);
    }

    // Recessed circumferential panel seams & rivet lines
    for (const yFrac of [0.18, 0.36, 0.56, 0.74, 0.88]) {
      const y = Math.round(yFrac * size);
      cctx.fillStyle = 'rgba(18, 22, 28, 0.55)';
      cctx.fillRect(0, y, size, 2);
      cctx.fillStyle = 'rgba(235, 242, 250, 0.20)';
      cctx.fillRect(0, y + 2, size, 1);
      rctx.fillStyle = 'rgba(195, 195, 195, 0.65)';
      rctx.fillRect(0, y, size, 3);
      for (let x = 12; x < size; x += 24) {
        cctx.fillStyle = 'rgba(22, 26, 34, 0.5)';
        cctx.fillRect(x, y - 5, 2, 2);
      }
    }

    // Subtle desert dust specks near seams
    for (let i = 0; i < 180; i++) {
      const x = rand() * size;
      const y = rand() * size * 0.82;
      const r = 3 + rand() * 12;
      cctx.fillStyle = `rgba(186, 146, 102, ${(0.04 + rand() * 0.08).toFixed(2)})`;
      cctx.beginPath();
      cctx.ellipse(x, y, r, r * 0.5, 0, 0, Math.PI * 2);
      cctx.fill();
      rctx.fillStyle = 'rgba(215, 215, 215, 0.25)';
      rctx.beginPath();
      rctx.ellipse(x, y, r, r * 0.5, 0, 0, Math.PI * 2);
      rctx.fill();
    }

    const titaniumColorTex = new THREE.CanvasTexture(cCanvas);
    titaniumColorTex.wrapS = THREE.RepeatWrapping;
    titaniumColorTex.wrapT = THREE.ClampToEdgeWrapping;
    titaniumColorTex.colorSpace = THREE.SRGBColorSpace;

    const titaniumRoughTex = new THREE.CanvasTexture(rCanvas);
    titaniumRoughTex.wrapS = THREE.RepeatWrapping;
    titaniumRoughTex.wrapT = THREE.ClampToEdgeWrapping;

    return { titaniumColorTex, titaniumRoughTex };
  }

  private createHeatLouverTextures(): {
    louverColorTex: THREE.CanvasTexture;
    louverEmissiveTex: THREE.CanvasTexture;
  } {
    const size = 256;
    const cCanvas = document.createElement('canvas');
    cCanvas.width = size;
    cCanvas.height = size;
    const cctx = cCanvas.getContext('2d')!;

    const eCanvas = document.createElement('canvas');
    eCanvas.width = size;
    eCanvas.height = size;
    const ectx = eCanvas.getContext('2d')!;

    // Dark forged gunmetal slat base
    cctx.fillStyle = '#252a33';
    cctx.fillRect(0, 0, size, size);
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, size, size);

    // 10 crisp slatted heat-sink radiator vents along the length
    const slots = 10;
    const step = size / slots;
    for (let i = 0; i < slots; i++) {
      const y = Math.round(i * step);
      // Recessed vent slot (dark in albedo, bright in emissive map so ONLY slots glow hot!)
      cctx.fillStyle = '#0d1015';
      cctx.fillRect(10, y + 3, size - 20, Math.round(step * 0.44));

      const glowGrad = ectx.createLinearGradient(0, y + 3, 0, y + 3 + step * 0.44);
      glowGrad.addColorStop(0.0, '#666666');
      glowGrad.addColorStop(0.5, '#ffffff');
      glowGrad.addColorStop(1.0, '#555555');
      ectx.fillStyle = glowGrad;
      ectx.fillRect(14, y + 4, size - 28, Math.round(step * 0.40));

      // Raised metallic louver lip highlight
      cctx.fillStyle = '#475061';
      cctx.fillRect(8, y + Math.round(step * 0.50), size - 16, 3);
    }

    const louverColorTex = new THREE.CanvasTexture(cCanvas);
    louverColorTex.wrapS = THREE.ClampToEdgeWrapping;
    louverColorTex.wrapT = THREE.RepeatWrapping;
    louverColorTex.colorSpace = THREE.SRGBColorSpace;

    const louverEmissiveTex = new THREE.CanvasTexture(eCanvas);
    louverEmissiveTex.wrapS = THREE.ClampToEdgeWrapping;
    louverEmissiveTex.wrapT = THREE.RepeatWrapping;

    return { louverColorTex, louverEmissiveTex };
  }

  private createExhaustPlumeMaterial(
    innerHex: number,
    outerHex: number,
    opacity: number,
    additive: boolean
  ): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uColorInner: { value: new THREE.Color(innerHex) },
        uColorOuter: { value: new THREE.Color(outerHex) },
        uOpacity: { value: opacity },
        uTime: { value: 0 },
        uAdditive: { value: additive ? 1.0 : 0.0 },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uColorInner;
        uniform vec3 uColorOuter;
        uniform float uOpacity;
        uniform float uTime;
        uniform float uAdditive;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        void main() {
          vec3 N = normalize(vWorldNormal) * (gl_FrontFacing ? 1.0 : -1.0);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
          float axial = clamp(vUv.y, 0.0, 1.0);
          // Balanced Fresnel softness: punchy visibility from Chase Cam with smooth flame flow
          float edgeSoft = mix(0.46, 1.0, pow(ndv, 0.78));
          float tipFade = pow(max(0.0, 1.0 - axial), 0.92) * smoothstep(0.0, 0.04, axial);
          float turb = 0.93 + 0.07 * sin(axial * 10.0 - uTime * 30.0 + sin(vUv.x * 12.56) * 2.4);
          float diamonds = pow(max(0.0, sin(axial * 12.0 - uTime * 14.0)), 3.0) * (1.0 - axial * 0.85);
          float coreMix = clamp((1.0 - axial) * 0.44 + pow(ndv, 1.2) * 0.36 + diamonds * 0.18, 0.0, 1.0);
          vec3 col = mix(uColorOuter, uColorInner, coreMix);
          float boost = mix(1.30, 1.62, uAdditive) + diamonds * 0.20;
          float alpha = clamp((edgeSoft * tipFade * turb + diamonds * 0.06) * uOpacity, 0.0, 1.0);
          if (alpha <= 0.004) discard;
          gl_FragColor = vec4(col * boost, alpha);
        }
      `,
    });
  }

  private createPlasmaShaderMaterial(
    innerHex: number,
    outerHex: number,
    opacity: number,
    intensity: number
  ): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uColorInner: { value: new THREE.Color(innerHex) },
        uColorOuter: { value: new THREE.Color(outerHex) },
        uOpacity: { value: opacity },
        uIntensity: { value: intensity },
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uColorInner;
        uniform vec3 uColorOuter;
        uniform float uOpacity;
        uniform float uIntensity;
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        void main() {
          vec3 N = normalize(vWorldNormal) * (gl_FrontFacing ? 1.0 : -1.0);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
          float span = sin(clamp(vUv.y, 0.0, 1.0) * 3.14159);
          float core = pow(ndv, 1.25);
          float pulse = 0.78 + 0.22 * sin(vUv.y * 34.0 - uTime * 28.0) * cos(vUv.x * 12.56 + uTime * 19.0);
          vec3 col = mix(uColorOuter, uColorInner, pow(ndv, 2.0));
          float alpha = core * (0.35 + 0.65 * span) * pulse * uOpacity;
          if (alpha <= 0.004) discard;
          gl_FragColor = vec4(col * uIntensity, clamp(alpha, 0.0, 1.0));
        }
      `,
    });
  }

  private createMaterials() {
    const { dustColorTex, dustRoughnessTex } = this.createCabinDustTextures();
    const { cableColorTex, cableBumpTex } = this.createCableTextures();
    const { titaniumColorTex, titaniumRoughTex } = this.createEngineTitaniumTextures();
    const { louverColorTex, louverEmissiveTex } = this.createHeatLouverTextures();
    this.conduitEnergyMat = new THREE.MeshStandardMaterial({
      color: 0xc87a34,
      emissive: 0x451a03,
      emissiveIntensity: 0.25,
      bumpMap: cableBumpTex,
      bumpScale: 0.012,
      metalness: 0.78,
      roughness: 0.3,
    });
    this.couplerGlowMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.7,
      roughness: 0.2,
      metalness: 0.3,
    });
    return {
      steel: new THREE.MeshStandardMaterial({
        color: 0xb6c0cc,
        map: titaniumColorTex,
        roughnessMap: titaniumRoughTex,
        metalness: 0.88,
        roughness: 0.34,
      }),
      engineDarkSlate: new THREE.MeshStandardMaterial({
        color: 0x3a495c,
        roughnessMap: dustRoughnessTex,
        metalness: 0.72,
        roughness: 0.54,
      }),
      louverBase: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: louverColorTex,
        emissive: 0x1f242c,
        emissiveMap: louverEmissiveTex,
        emissiveIntensity: 0,
        metalness: 0.80,
        roughness: 0.40,
      }),
      copperCoil: new THREE.MeshStandardMaterial({
        color: 0xcc7730,
        emissive: 0x5c2400,
        emissiveIntensity: 0.28,
        metalness: 0.88,
        roughness: 0.24,
      }),
      gunmetal: new THREE.MeshStandardMaterial({
        color: 0x262c35,
        metalness: 0.84,
        roughness: 0.38,
      }),
      yellow: new THREE.MeshStandardMaterial({
        color: 0xea580c,
        roughnessMap: dustRoughnessTex,
        metalness: 0.42,
        roughness: 0.46,
      }),
      blue: new THREE.MeshStandardMaterial({
        color: 0x284e88,
        roughnessMap: dustRoughnessTex,
        metalness: 0.64,
        roughness: 0.38,
      }),
      maroon: new THREE.MeshStandardMaterial({
        color: 0x3a4657,
        roughnessMap: dustRoughnessTex,
        metalness: 0.68,
        roughness: 0.48,
      }),
      cockpitSilver: new THREE.MeshStandardMaterial({
        color: 0xd4ccbe,
        map: dustColorTex,
        roughnessMap: dustRoughnessTex,
        metalness: 0.62,
        roughness: 0.72,
      }),
      cabinOrange: new THREE.MeshStandardMaterial({
        color: 0xea580c,
        roughnessMap: dustRoughnessTex,
        metalness: 0.36,
        roughness: 0.62,
      }),
      cabinSlate: new THREE.MeshStandardMaterial({
        color: 0x4c5d73,
        roughnessMap: dustRoughnessTex,
        metalness: 0.66,
        roughness: 0.58,
      }),
      cabinDust: new THREE.MeshStandardMaterial({
        color: 0xb8966e,
        roughnessMap: dustRoughnessTex,
        metalness: 0.14,
        roughness: 0.92,
      }),
      hudGlass: (this.hudGlassMat = new THREE.MeshPhysicalMaterial({
        color: 0x070d18,
        emissive: 0x040c18,
        emissiveIntensity: 0.18,
        metalness: 0.92,
        roughness: 0.05,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
      })),
      spinner: new THREE.MeshStandardMaterial({
        color: 0xea580c,
        metalness: 0.70,
        roughness: 0.22,
        emissive: 0x662000,
        emissiveIntensity: 0.45,
      }),
      copper: new THREE.MeshStandardMaterial({
        color: 0xb87333,
        metalness: 0.85,
        roughness: 0.3,
      }),
      cable: new THREE.MeshStandardMaterial({
        color: 0xc2cbd8,
        map: cableColorTex,
        bumpMap: cableBumpTex,
        bumpScale: 0.02,
        metalness: 0.84,
        roughness: 0.34,
      }),
      conduitData: new THREE.MeshStandardMaterial({
        color: 0x202630,
        bumpMap: cableBumpTex,
        bumpScale: 0.014,
        metalness: 0.42,
        roughness: 0.62,
      }),
      conduitEnergy: this.conduitEnergyMat,
      couplerGlow: this.couplerGlowMat,
      seat: new THREE.MeshStandardMaterial({
        color: 0x1e2229,
        metalness: 0.2,
        roughness: 0.8,
      }),
      visor: new THREE.MeshStandardMaterial({
        color: 0x111827,
        metalness: 0.9,
        roughness: 0.1,
      }),
      plasmaRing: new THREE.MeshBasicMaterial({
        color: 0xe040fb,
      }),
      damperJet: new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    };
  }

  private buildSingleEngine(
    xPos: number,
    sideSign: number,
    mats: ReturnType<PodMeshBuilder['createMaterials']>
  ): EngineVisualRefs {
    // 1B · Desert Viper (Exposed Core): Split Viper Slate Armor + Open Copper-Coil Turbine Bays
    const nozzleMat = mats.gunmetal.clone();
    nozzleMat.color.setHex(0x494b5f);
    nozzleMat.metalness = 0.88;
    nozzleMat.roughness = 0.28;
    const tailSpikeMat = mats.steel.clone();
    const louverMat = mats.louverBase.clone();
    const afterburnerMat = new THREE.MeshStandardMaterial({
      color: 0xffba52,
      emissive: 0xff7722,
      emissiveIntensity: 0.95,
      metalness: 0.2,
      roughness: 0.2,
    });
    const dorsalArmorMat = mats.cabinSlate.clone();
    dorsalArmorMat.side = THREE.DoubleSide;
    const chinArmorMat = mats.engineDarkSlate.clone();
    chinArmorMat.side = THREE.DoubleSide;

    const heatMaterials: HeatMaterialEntry[] = [
      {
        mat: nozzleMat,
        baseColor: nozzleMat.color.clone(),
        baseEmissive: nozzleMat.emissive.clone(),
      },
      {
        mat: tailSpikeMat,
        baseColor: tailSpikeMat.color.clone(),
        baseEmissive: tailSpikeMat.emissive.clone(),
      },
    ];
    const root = new THREE.Group();
    root.rotation.order = 'YXZ';
    root.position.set(xPos, 0, 0);

    // 1. Recessed Brushed-Titanium Inner Compressor Core (narrowed in mid-bay so copper coils show!)
    const barrelPts = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.44, 0.04),
      new THREE.Vector2(0.46, 0.48),
      new THREE.Vector2(0.36, 0.66),
      new THREE.Vector2(0.36, 2.02),
      new THREE.Vector2(0.45, 2.20),
      new THREE.Vector2(0.45, 2.80),
      new THREE.Vector2(0.39, 3.08),
      new THREE.Vector2(0.01, 3.08),
    ];
    const barrelGeo = new THREE.LatheGeometry(barrelPts, 36);
    barrelGeo.rotateX(Math.PI / 2);
    barrelGeo.translate(0, 0, -3.2);
    const barrelMesh = new THREE.Mesh(barrelGeo, mats.steel);
    barrelMesh.castShadow = true;
    root.add(barrelMesh);

    // 2. Exposed Mechanical Mid-Bay: 5 Gleaming Copper Thermal-Transfer Induction Rings
    const coilGeos: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 5; k++) {
      const coil = new THREE.TorusGeometry(0.425, 0.038, 10, 28);
      coil.translate(0, 0, -2.42 + k * 0.27);
      coilGeos.push(coil);
    }
    const coilsMerged = mergeGeometries(coilGeos);
    if (coilsMerged) {
      const cm = new THREE.Mesh(coilsMerged, mats.copperCoil);
      cm.castShadow = true;
      root.add(cm);
    }

    // 4 Axial Dark-Gunmetal Structural Truss Roll-Rails bridging the open side bays + manifold piping
    const frameGeos: THREE.BufferGeometry[] = [];
    for (const ang of [0.22, -0.22, Math.PI - 0.22, Math.PI + 0.22]) {
      const rail = new THREE.CylinderGeometry(0.028, 0.028, 1.88, 8);
      rail.rotateX(Math.PI / 2);
      rail.translate(Math.cos(ang) * 0.48, Math.sin(ang) * 0.48, -1.86);
      frameGeos.push(rail);
    }
    // End-cap bulkhead rings framing the open mid-bay
    for (const zBulk of [-2.58, -1.14]) {
      const ring = new THREE.TorusGeometry(0.465, 0.032, 8, 28);
      ring.translate(0, 0, zBulk);
      frameGeos.push(ring);
    }
    // Heavy outer intake bezel ring
    const outerLipGeo = new THREE.TorusGeometry(0.48, 0.072, 12, 32);
    outerLipGeo.translate(0, 0, -3.12);
    frameGeos.push(outerLipGeo);

    const frameMerged = mergeGeometries(frameGeos);
    if (frameMerged) {
      const fm = new THREE.Mesh(frameMerged, mats.gunmetal);
      fm.castShadow = true;
      root.add(fm);
    }

    // 3. Split Interceptor-Slate Dorsal Armor Spine & Dark-Slate Chin Fairing (Open Side Bays!)
    const dorsalPts = [
      new THREE.Vector2(0.495, 0.24),
      new THREE.Vector2(0.522, 0.52),
      new THREE.Vector2(0.522, 2.28),
      new THREE.Vector2(0.485, 2.86),
    ];
    const dorsalGeo = new THREE.LatheGeometry(dorsalPts, 18, Math.PI * 0.74, Math.PI * 0.52);
    dorsalGeo.rotateX(Math.PI / 2);
    dorsalGeo.translate(0, 0, -3.2);
    const dorsalMesh = new THREE.Mesh(dorsalGeo, dorsalArmorMat);
    dorsalMesh.castShadow = true;
    root.add(dorsalMesh);

    const chinPts = [
      new THREE.Vector2(0.48, 0.32),
      new THREE.Vector2(0.502, 1.88),
      new THREE.Vector2(0.465, 2.65),
    ];
    const chinGeo = new THREE.LatheGeometry(chinPts, 16, -Math.PI * 0.24, Math.PI * 0.48);
    chinGeo.rotateX(Math.PI / 2);
    chinGeo.translate(0, 0, -3.2);
    const chinMesh = new THREE.Mesh(chinGeo, chinArmorMat);
    chinMesh.castShadow = true;
    root.add(chinMesh);

    // Racing-orange dorsal hood strip + recessed inner intake collar + cobalt trim accents
    const orangeAccentGeos: THREE.BufferGeometry[] = [];
    const dorsalOrange = new THREE.BoxGeometry(0.20, 0.044, 1.78);
    dorsalOrange.translate(0, 0.535, -1.78);
    orangeAccentGeos.push(dorsalOrange);
    const innerLipGeo = new THREE.TorusGeometry(0.45, 0.030, 10, 32);
    innerLipGeo.translate(0, 0, -3.20);
    orangeAccentGeos.push(innerLipGeo);
    const orangeMerged = mergeGeometries(orangeAccentGeos);
    if (orangeMerged) {
      const om = new THREE.Mesh(orangeMerged, mats.cabinOrange);
      om.castShadow = true;
      root.add(om);
    }

    const cobaltTrimGeo = new THREE.BoxGeometry(0.08, 0.038, 0.96);
    cobaltTrimGeo.translate(sideSign * 0.22, 0.50, -2.12);
    root.add(new THREE.Mesh(cobaltTrimGeo, mats.blue));

    // Burnished copper intake structural collar & aft manifold ring
    const copperGeos: THREE.BufferGeometry[] = [];
    for (const zRing of [-2.86, -0.42]) {
      const ring = new THREE.TorusGeometry(zRing < -1 ? 0.51 : 0.46, 0.024, 8, 28);
      ring.translate(0, 0, zRing);
      copperGeos.push(ring);
    }
    const copperMerged = mergeGeometries(copperGeos);
    if (copperMerged) {
      root.add(new THREE.Mesh(copperMerged, mats.copper));
    }

    // 4. Large Dual-Flank Slatted Heat-Sink Louvers (glow molten orange-gold with per-engine heat!)
    const louverGeos: THREE.BufferGeometry[] = [];
    for (const fs of [-1, 1] as const) {
      const lGeo = new THREE.BoxGeometry(0.13, 0.24, 0.92);
      lGeo.translate(fs * 0.47, 0.04, -0.78);
      louverGeos.push(lGeo);
    }
    const louverMerged = mergeGeometries(louverGeos);
    if (louverMerged) {
      const lm = new THREE.Mesh(louverMerged, louverMat);
      lm.castShadow = true;
      lm.userData.podKeepDynamic = true;
      root.add(lm);
    }

    // 5. Layered 18-Petal Overlapping Titanium Iris Exhaust Nozzle + Glowing Inner Afterburner Ring
    const nozzleGeos: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2;
      const rad = i % 2 === 0 ? 0.38 : 0.356;
      const petal = new THREE.BoxGeometry(0.115, 0.034, 0.45);
      petal.rotateX(0.21);
      petal.rotateZ(ang);
      petal.translate(Math.cos(ang) * rad, Math.sin(ang) * rad, 0.05);
      nozzleGeos.push(petal);
    }
    const nozzleMerged = mergeGeometries(nozzleGeos);
    if (nozzleMerged) {
      const nm = new THREE.Mesh(nozzleMerged, nozzleMat);
      nm.castShadow = true;
      root.add(nm);
    }

    const afterburnerRingGeo = new THREE.TorusGeometry(0.30, 0.036, 10, 26);
    afterburnerRingGeo.translate(0, 0, -0.02);
    const afterburnerRingMesh = new THREE.Mesh(afterburnerRingGeo, afterburnerMat);
    afterburnerRingMesh.userData.podKeepDynamic = true;
    root.add(afterburnerRingMesh);

    // 6. Cradled Twin-Band Ventral Fuel Drum (isolated group for physics detachment)
    const bellyGroup = new THREE.Group();
    bellyGroup.position.set(0, -0.52, -2.05);
    const bellyPts = [
      new THREE.Vector2(0.01, -0.90),
      new THREE.Vector2(0.22, -0.68),
      new THREE.Vector2(0.24, 0.52),
      new THREE.Vector2(0.18, 0.80),
      new THREE.Vector2(0.01, 0.92),
    ];
    const bellyGeo = new THREE.LatheGeometry(bellyPts, 20);
    bellyGeo.rotateX(Math.PI / 2);
    const bellyMesh = new THREE.Mesh(bellyGeo, mats.engineDarkSlate);
    bellyMesh.castShadow = true;
    bellyGroup.add(bellyMesh);

    const strapGeos: THREE.BufferGeometry[] = [];
    for (const zs of [-0.43, 0.39]) {
      const st = new THREE.TorusGeometry(0.255, 0.024, 8, 20);
      st.translate(0, 0, zs);
      strapGeos.push(st);
    }
    const feedPipe = new THREE.CylinderGeometry(0.024, 0.024, 0.44, 8);
    feedPipe.translate(sideSign * 0.24, 0.18, 0.40);
    strapGeos.push(feedPipe);
    const strapsMerged = mergeGeometries(strapGeos);
    if (strapsMerged) {
      bellyGroup.add(new THREE.Mesh(strapsMerged, mats.copper));
    }
    root.add(bellyGroup);

    // 7. Intake Spinning Fan (28 angled blades) & Orange Bullet Nose Cone
    const intakeGroup = new THREE.Group();
    intakeGroup.position.set(0, 0, -3.14);

    const fanGroup = new THREE.Group();
    fanGroup.position.set(0, 0, 0.01);
    const bladeGeos: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 28; i++) {
      const ang = (i / 28) * Math.PI * 2;
      const blade = new THREE.BoxGeometry(0.022, 0.25, 0.075);
      blade.rotateY(0.45);
      blade.rotateZ(ang);
      blade.translate(Math.cos(ang) * 0.30, Math.sin(ang) * 0.30, 0);
      bladeGeos.push(blade);
    }
    const fanMerged = mergeGeometries(bladeGeos);
    if (fanMerged) {
      fanGroup.add(new THREE.Mesh(fanMerged, mats.steel));
    }
    intakeGroup.add(fanGroup);

    const spinnerPts = [
      new THREE.Vector2(0.001, 0.55),
      new THREE.Vector2(0.11, 0.45),
      new THREE.Vector2(0.19, 0.25),
      new THREE.Vector2(0.21, 0.0),
    ];
    const spinnerGeo = new THREE.LatheGeometry(spinnerPts, 24);
    spinnerGeo.rotateX(-Math.PI / 2);
    spinnerGeo.translate(0, 0, -0.01);
    intakeGroup.add(new THREE.Mesh(spinnerGeo, mats.spinner));
    root.add(intakeGroup);

    // 8. Three Framed/Skeletonized Airbrake Scoops w/ Recessed Titanium Vane & Copper Actuator Piston
    const flapConfigs = [
      { angle: Math.PI / 2, width: 0.48 }, // 12 o'clock top blade
      { angle: Math.PI / 2 + sideSign * THREE.MathUtils.degToRad(123), width: 0.37 }, // outer-lower
      { angle: Math.PI / 2 - sideSign * THREE.MathUtils.degToRad(123), width: 0.35 }, // inner-lower
    ];
    const flaps: EngineVisualRefs['flaps'] = [];

    for (const cfg of flapConfigs) {
      const hingeOffset = new THREE.Group();
      hingeOffset.position.set(Math.cos(cfg.angle) * 0.49, Math.sin(cfg.angle) * 0.49, -3.10);

      const pivot = new THREE.Group();
      hingeOffset.add(pivot);

      // Tapered beveled interceptor-slate scoop blade
      const hw = cfg.width * 0.5;
      const bladeShape = new THREE.Shape();
      bladeShape.moveTo(-hw, 0);
      bladeShape.lineTo(-hw * 0.78, 1.50);
      bladeShape.lineTo(0, 1.82);
      bladeShape.lineTo(hw * 0.78, 1.50);
      bladeShape.lineTo(hw, 0);
      bladeShape.closePath();

      const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
        depth: 0.044,
        bevelEnabled: true,
        bevelSize: 0.010,
        bevelThickness: 0.010,
        bevelSegments: 2,
      });
      bladeGeo.rotateX(-Math.PI / 2);
      bladeGeo.rotateZ(cfg.angle - Math.PI / 2);
      const bladeMesh = new THREE.Mesh(bladeGeo, mats.cabinSlate);
      bladeMesh.castShadow = true;
      pivot.add(bladeMesh);

      // Recessed brushed-titanium inner structural vane
      const vaneGeo = new THREE.BoxGeometry(cfg.width * 0.46, 0.062, 0.90);
      vaneGeo.rotateZ(cfg.angle - Math.PI / 2);
      vaneGeo.translate(0, 0, -0.78);
      pivot.add(new THREE.Mesh(vaneGeo, mats.steel));

      // Racing-orange tip accent plate
      const tipGeo = new THREE.BoxGeometry(cfg.width * 0.64, 0.068, 0.34);
      tipGeo.rotateZ(cfg.angle - Math.PI / 2);
      tipGeo.translate(0, 0, -1.42);
      pivot.add(new THREE.Mesh(tipGeo, mats.cabinOrange));

      // Visible burnished-copper hydraulic actuator piston underneath the scoop
      const pistonGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.72, 8);
      pistonGeo.rotateX(Math.PI / 2);
      pistonGeo.translate(0, -0.055, -0.38);
      pistonGeo.rotateZ(cfg.angle - Math.PI / 2);
      pivot.add(new THREE.Mesh(pistonGeo, mats.copper));

      root.add(hingeOffset);

      // Pivot axis tangential to circumference so positive rotation flares outward
      const axis = new THREE.Vector3(-Math.sin(cfg.angle), Math.cos(cfg.angle), 0).normalize();
      flaps.push({ hingeOffset, pivot, axis, sign: 1, angle: cfg.angle, width: cfg.width });
    }

    // 3 compact titanium auxiliary guide vanes around lower cowling rim
    for (let v = 0; v < 3; v++) {
      const vang = -Math.PI / 2 + (v - 1) * 0.55;
      const vaneGeo = new THREE.BoxGeometry(0.14, 0.025, 0.34);
      vaneGeo.rotateZ(vang - Math.PI / 2);
      vaneGeo.translate(Math.cos(vang) * 0.53, Math.sin(vang) * 0.53, -3.14);
      root.add(new THREE.Mesh(vaneGeo, mats.steel));
    }

    // 9. Rear Exhaust Tail Spike & Volumetric GLSL Mach-Diamond Jet Plumes
    const tailSpikePts = [
      new THREE.Vector2(0.22, -0.12),
      new THREE.Vector2(0.16, 0.14),
      new THREE.Vector2(0.001, 0.62),
    ];
    const tailSpikeGeo = new THREE.LatheGeometry(tailSpikePts, 20);
    tailSpikeGeo.rotateX(Math.PI / 2);
    const tailSpike = new THREE.Mesh(tailSpikeGeo, tailSpikeMat);
    tailSpike.castShadow = true;
    root.add(tailSpike);

    const corePlumeGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.21, 0.0),
        new THREE.Vector2(0.22, 0.23),
        new THREE.Vector2(0.155, 0.92),
        new THREE.Vector2(0.018, 1.66),
      ],
      18
    );
    corePlumeGeo.rotateX(Math.PI / 2);
    const exhaustCoreMat = this.createExhaustPlumeMaterial(0xfff4d6, 0xffd88a, 0.86, true);
    const exhaustCore = new THREE.Mesh(corePlumeGeo, exhaustCoreMat);
    exhaustCore.position.set(0, 0, 0.05);
    exhaustCore.renderOrder = 2;
    root.add(exhaustCore);

    const outerPlumeGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.35, 0.0),
        new THREE.Vector2(0.38, 0.27),
        new THREE.Vector2(0.29, 1.12),
        new THREE.Vector2(0.145, 1.94),
        new THREE.Vector2(0.012, 2.45),
      ],
      22
    );
    outerPlumeGeo.rotateX(Math.PI / 2);
    const exhaustOuterMat = this.createExhaustPlumeMaterial(0xffd27a, 0xff6610, 0.78, false);
    const exhaustOuter = new THREE.Mesh(outerPlumeGeo, exhaustOuterMat);
    exhaustOuter.position.set(0, 0, 0.05);
    exhaustOuter.renderOrder = 1;
    root.add(exhaustOuter);

    const puffGeo = new THREE.SphereGeometry(0.45, 12, 10);
    puffGeo.scale(1, 1, 1.8);
    const reversePuff = new THREE.Mesh(
      puffGeo,
      new THREE.MeshBasicMaterial({
        color: 0xf97316,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      })
    );
    reversePuff.position.set(0, 0, -3.58);
    reversePuff.visible = false;
    root.add(reversePuff);

    // 10. Shrouded Inner Plasma Emitter w/ Copper Focus Ring & Dummy
    const emitterGroup = new THREE.Group();
    emitterGroup.position.set(-sideSign * 0.47, 0, -2.25);
    const dishGeo = new THREE.CylinderGeometry(0.17, 0.23, 0.14, 16);
    dishGeo.rotateZ(Math.PI / 2);
    emitterGroup.add(new THREE.Mesh(dishGeo, mats.gunmetal));
    const focusRingGeo = new THREE.TorusGeometry(0.19, 0.022, 8, 20);
    focusRingGeo.rotateY(Math.PI / 2);
    focusRingGeo.translate(-sideSign * 0.04, 0, 0);
    emitterGroup.add(new THREE.Mesh(focusRingGeo, mats.copper));
    const glowRingGeo = new THREE.TorusGeometry(0.14, 0.028, 8, 20);
    glowRingGeo.rotateY(Math.PI / 2);
    glowRingGeo.translate(-sideSign * 0.08, 0, 0);
    const glowRingMesh = new THREE.Mesh(glowRingGeo, mats.plasmaRing);
    glowRingMesh.userData.podKeepDynamic = true;
    emitterGroup.add(glowRingMesh);
    root.add(emitterGroup);

    const emitterWorldDummy = new THREE.Object3D();
    emitterWorldDummy.position.set(-sideSign * 0.56, 0, -2.25);
    root.add(emitterWorldDummy);

    // 11. Articulated Top-Rear Tether Pylon, Gimbal Yoke & Hydraulic Conduit Manifold
    const pylonGroup = new THREE.Group();
    pylonGroup.position.set(-sideSign * 0.14, 0.47, -1.06);

    const saddleGeo = new THREE.BoxGeometry(0.24, 0.08, 0.56);
    const saddleMesh = new THREE.Mesh(saddleGeo, mats.gunmetal);
    saddleMesh.castShadow = true;
    pylonGroup.add(saddleMesh);

    for (const side of [-1, 1] as const) {
      const cheekGeo = new THREE.BoxGeometry(0.042, 0.16, 0.34);
      cheekGeo.translate(side * 0.085, 0.085, -0.02);
      const cheek = new THREE.Mesh(cheekGeo, mats.steel);
      cheek.castShadow = true;
      pylonGroup.add(cheek);
    }

    const pylonTrimGeo = new THREE.BoxGeometry(0.024, 0.075, 0.26);
    pylonTrimGeo.translate(sideSign * 0.115, 0.06, -0.03);
    pylonGroup.add(new THREE.Mesh(pylonTrimGeo, mats.cabinOrange));

    const gimbalGeo = new THREE.CylinderGeometry(0.068, 0.074, 0.22, 14);
    gimbalGeo.rotateX(Math.PI / 2);
    gimbalGeo.translate(0, 0.125, 0.06);
    pylonGroup.add(new THREE.Mesh(gimbalGeo, mats.gunmetal));

    const pivotPinGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.26, 12);
    pivotPinGeo.rotateZ(Math.PI / 2);
    pivotPinGeo.translate(0, 0.125, 0.0);
    pylonGroup.add(new THREE.Mesh(pivotPinGeo, mats.copper));

    const bootGeo = new THREE.CylinderGeometry(0.048, 0.066, 0.18, 12);
    bootGeo.rotateX(Math.PI / 2);
    bootGeo.translate(0, 0.125, 0.19);
    pylonGroup.add(new THREE.Mesh(bootGeo, mats.gunmetal));

    const bootRingGeo = new THREE.TorusGeometry(0.056, 0.012, 8, 16);
    bootRingGeo.translate(0, 0.125, 0.24);
    pylonGroup.add(new THREE.Mesh(bootRingGeo, mats.copper));

    for (const ps of [-1, 1] as const) {
      const portGeo = new THREE.CylinderGeometry(0.02, 0.024, 0.14, 8);
      portGeo.rotateX(Math.PI / 2);
      portGeo.translate(ps * 0.042, 0.055, 0.16);
      pylonGroup.add(new THREE.Mesh(portGeo, ps < 0 ? mats.copper : mats.steel));
    }

    root.add(pylonGroup);

    const pylonDummy = new THREE.Object3D();
    pylonDummy.position.set(-sideSign * 0.14, 0.595, -0.82);
    root.add(pylonDummy);

    // 12. Upgraded 1B Conformal Mechanical Modification Kits (all hidden for stock pod)
    const modNitroGroup = new THREE.Group();
    const nitroTankMat = new THREE.MeshStandardMaterial({
      color: 0xea580c,
      metalness: 0.65,
      roughness: 0.25,
      emissive: 0x7c2d12,
      emissiveIntensity: 0.65,
    });
    const nitroMainGeo = new THREE.CapsuleGeometry(0.115, 0.96, 8, 16);
    nitroMainGeo.rotateX(Math.PI / 2);
    const nitroMain = new THREE.Mesh(nitroMainGeo, nitroTankMat);
    nitroMain.position.set(sideSign * 0.35, 0.48, -1.52);
    nitroMain.castShadow = true;
    modNitroGroup.add(nitroMain);

    const nitroAuxGeo = new THREE.CapsuleGeometry(0.085, 0.76, 8, 14);
    nitroAuxGeo.rotateX(Math.PI / 2);
    const nitroAux = new THREE.Mesh(nitroAuxGeo, nitroTankMat);
    nitroAux.position.set(sideSign * 0.50, 0.35, -1.50);
    nitroAux.castShadow = true;
    modNitroGroup.add(nitroAux);

    const nitroBandGeo = new THREE.TorusGeometry(0.125, 0.022, 6, 16);
    for (const zBand of [-1.82, -1.22]) {
      const band = new THREE.Mesh(nitroBandGeo, mats.gunmetal);
      band.position.set(sideSign * 0.35, 0.48, zBand);
      modNitroGroup.add(band);
    }
    const nitroPipeGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.62, 8);
    nitroPipeGeo.rotateX(Math.PI / 2);
    const nitroPipe = new THREE.Mesh(nitroPipeGeo, mats.copper);
    nitroPipe.position.set(sideSign * 0.43, 0.41, -0.88);
    modNitroGroup.add(nitroPipe);
    modNitroGroup.visible = false;
    root.add(modNitroGroup);

    const modCoolantGroup = new THREE.Group();
    const coolantTankMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      metalness: 0.55,
      roughness: 0.20,
      emissive: 0x0369a1,
      emissiveIntensity: 0.90,
    });
    const coolantCanisterGeo = new THREE.CapsuleGeometry(0.115, 1.0, 8, 16);
    coolantCanisterGeo.rotateX(Math.PI / 2);
    const coolantCanister = new THREE.Mesh(coolantCanisterGeo, coolantTankMat);
    coolantCanister.position.set(sideSign * 0.36, 0.48, -1.48);
    coolantCanister.castShadow = true;
    modCoolantGroup.add(coolantCanister);

    // 6 Finned cryo-radiator cooling plates along the coolant pod
    const cryoFinGeos: THREE.BufferGeometry[] = [];
    for (let f = 0; f < 6; f++) {
      const fin = new THREE.BoxGeometry(0.30, 0.18, 0.036);
      fin.translate(sideSign * 0.39, 0.46, -1.96 + f * 0.20);
      cryoFinGeos.push(fin);
    }
    const cryoFinsMerged = mergeGeometries(cryoFinGeos);
    if (cryoFinsMerged) {
      const cfm = new THREE.Mesh(cryoFinsMerged, coolantTankMat);
      cfm.castShadow = true;
      modCoolantGroup.add(cfm);
    }
    const cryoPipeGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.72, 8);
    cryoPipeGeo.rotateX(Math.PI / 2);
    const cryoPipe = new THREE.Mesh(cryoPipeGeo, mats.steel);
    cryoPipe.position.set(sideSign * 0.44, 0.34, -0.85);
    modCoolantGroup.add(cryoPipe);
    modCoolantGroup.visible = false;
    root.add(modCoolantGroup);

    const modFlyingGroup = new THREE.Group();
    const aeroFinMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      metalness: 0.45,
      roughness: 0.30,
      emissive: 0x7c2d12,
      emissiveIntensity: 0.50,
    });
    const finGroup = new THREE.Group();
    finGroup.position.set(sideSign * 0.48, 0.10, -1.35);
    finGroup.rotation.z = sideSign * 0.56;

    // Sculpted beveled swept delta-wing stabilizer in weathered interceptor slate
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0.74);
    wingShape.lineTo(sideSign * 0.95, -0.16);
    wingShape.lineTo(sideSign * 0.88, -0.60);
    wingShape.lineTo(0, -0.52);
    wingShape.closePath();
    const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.042,
      bevelEnabled: true,
      bevelSize: 0.008,
      bevelThickness: 0.008,
      bevelSegments: 2,
    });
    wingGeo.rotateX(-Math.PI / 2);
    wingGeo.translate(0, -0.021, 0);
    const wingMesh = new THREE.Mesh(wingGeo, mats.cabinSlate);
    wingMesh.castShadow = true;
    finGroup.add(wingMesh);

    // Brushed-titanium structural spar + glowing orange angled wingtip winglet
    const sparGeo = new THREE.BoxGeometry(0.75, 0.068, 0.09);
    sparGeo.translate(sideSign * 0.42, 0, -0.15);
    finGroup.add(new THREE.Mesh(sparGeo, mats.steel));

    const tipGeo = new THREE.BoxGeometry(0.062, 0.22, 0.52);
    tipGeo.translate(sideSign * 0.92, 0.09, 0.36);
    const tipMesh = new THREE.Mesh(tipGeo, aeroFinMat);
    tipMesh.castShadow = true;
    finGroup.add(tipMesh);

    modFlyingGroup.add(finGroup);
    modFlyingGroup.visible = false;
    root.add(modFlyingGroup);

    return {
      root,
      bellyGroup,
      intakeGroup,
      fanGroup,
      flaps,
      exhaustCore,
      exhaustOuter,
      exhaustCoreMat,
      exhaustOuterMat,
      afterburnerMat,
      louverMat,
      reversePuff,
      emitterWorldDummy,
      pylonDummy,
      heatMaterials,
      modNitroGroup,
      modCoolantGroup,
      modFlyingGroup,
    };
  }

  private buildCockpit(mats: ReturnType<PodMeshBuilder['createMaterials']>): void {
    // Proposal 2B (High-Poly): Wingless Unpowered Fighter-Jet Interceptor Canopy
    // (smooth beveled stealth fuselage, opaque mirror-tinted canopy, no interior pilot, zero wings/thruster)

    // 1. Main high-poly beveled stealth-fighter fuselage
    const hullShape = new THREE.Shape();
    hullShape.moveTo(0, -1.54);
    hullShape.lineTo(0.24, -1.02);
    hullShape.lineTo(0.46, -0.34);
    hullShape.lineTo(0.48, 0.42);
    hullShape.lineTo(0.32, 1.04);
    hullShape.lineTo(0.22, 1.28);
    hullShape.lineTo(-0.22, 1.28);
    hullShape.lineTo(-0.32, 1.04);
    hullShape.lineTo(-0.48, 0.42);
    hullShape.lineTo(-0.46, -0.34);
    hullShape.lineTo(-0.24, -1.02);
    hullShape.closePath();

    const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
      depth: 0.22,
      curveSegments: 24,
      steps: 2,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 6,
    });
    hullGeo.rotateX(Math.PI / 2);
    hullGeo.translate(0, 0.16, 0);
    const hullMesh = new THREE.Mesh(hullGeo, mats.cockpitSilver);
    hullMesh.castShadow = true;
    this.cockpitGroup.add(hullMesh);

    // 2. Dark gunmetal lower belly chine (high bevel smoothness)
    const bellyShape = new THREE.Shape();
    bellyShape.moveTo(0, -1.40);
    bellyShape.lineTo(0.20, -0.92);
    bellyShape.lineTo(0.37, -0.28);
    bellyShape.lineTo(0.38, 0.40);
    bellyShape.lineTo(0.24, 1.02);
    bellyShape.lineTo(0.16, 1.20);
    bellyShape.lineTo(-0.16, 1.20);
    bellyShape.lineTo(-0.24, 1.02);
    bellyShape.lineTo(-0.38, 0.40);
    bellyShape.lineTo(-0.37, -0.28);
    bellyShape.lineTo(-0.20, -0.92);
    bellyShape.closePath();

    const bellyGeo = new THREE.ExtrudeGeometry(bellyShape, {
      depth: 0.12,
      curveSegments: 20,
      bevelEnabled: true,
      bevelThickness: 0.045,
      bevelSize: 0.04,
      bevelSegments: 5,
    });
    bellyGeo.rotateX(Math.PI / 2);
    bellyGeo.translate(0, -0.09, 0);
    const bellyMesh = new THREE.Mesh(bellyGeo, mats.gunmetal);
    bellyMesh.castShadow = true;
    this.cockpitGroup.add(bellyMesh);

    // 3. Sculpted upper nose deck + twin cobalt-blue racing stripes & amber trim accents
    const noseCapShape = new THREE.Shape();
    noseCapShape.moveTo(0, -1.46);
    noseCapShape.lineTo(0.21, -0.95);
    noseCapShape.lineTo(0.34, -0.44);
    noseCapShape.lineTo(-0.34, -0.44);
    noseCapShape.lineTo(-0.21, -0.95);
    noseCapShape.closePath();

    const noseCapGeo = new THREE.ExtrudeGeometry(noseCapShape, {
      depth: 0.045,
      curveSegments: 16,
      bevelEnabled: true,
      bevelThickness: 0.024,
      bevelSize: 0.024,
      bevelSegments: 5,
    });
    noseCapGeo.rotateX(Math.PI / 2);
    noseCapGeo.translate(0, 0.248, 0);
    const noseCapMesh = new THREE.Mesh(noseCapGeo, mats.cabinSlate);
    noseCapMesh.castShadow = true;
    this.cockpitGroup.add(noseCapMesh);

    // Bold racing-orange nose chevron plate
    const noseOrangeGeo = new THREE.BoxGeometry(0.18, 0.032, 0.44);
    noseOrangeGeo.translate(0, 0.272, -1.04);
    this.cockpitGroup.add(new THREE.Mesh(noseOrangeGeo, mats.cabinOrange));

    for (const s of [-1, 1] as const) {
      // Twin cobalt-blue nose-to-canopy racing stripes
      const frontStripeGeo = new THREE.BoxGeometry(0.085, 0.022, 0.62, 2, 1, 8);
      frontStripeGeo.rotateY(s * -0.14);
      frontStripeGeo.translate(s * 0.14, 0.268, -0.78);
      this.cockpitGroup.add(new THREE.Mesh(frontStripeGeo, mats.blue));

      // Crisp racing-orange & amber forward trim slashes near canopy sill
      const orangeTrimGeo = new THREE.BoxGeometry(0.08, 0.03, 0.32, 2, 1, 4);
      orangeTrimGeo.rotateY(s * -0.18);
      orangeTrimGeo.translate(s * 0.28, 0.258, -0.46);
      this.cockpitGroup.add(new THREE.Mesh(orangeTrimGeo, mats.cabinOrange));

      // Weathered desert-dust lower flank skirt strips (where canyon dust builds up)
      const dustSkirtGeo = new THREE.BoxGeometry(0.06, 0.075, 1.38);
      dustSkirtGeo.rotateY(s * -0.04);
      dustSkirtGeo.translate(s * 0.46, -0.055, 0.12);
      this.cockpitGroup.add(new THREE.Mesh(dustSkirtGeo, mats.cabinDust));
    }

    // 4. High-poly beveled side intake cheeks & nose tether shackles (no wings/fins; grouped for breakup debris)
    const cheekProfile = new THREE.Shape();
    cheekProfile.moveTo(-0.08, -0.10);
    cheekProfile.lineTo(0.08, -0.10);
    cheekProfile.lineTo(0.10, 0.06);
    cheekProfile.lineTo(0.04, 0.11);
    cheekProfile.lineTo(-0.08, 0.10);
    cheekProfile.closePath();

    for (const s of [-1, 1] as const) {
      const cheekGroup = new THREE.Group();
      cheekGroup.position.set(s * 0.44, 0.06, 0.02);

      // Smoothly beveled weathered blue-slate side intake shroud
      const podGeo = new THREE.ExtrudeGeometry(cheekProfile, {
        depth: 0.84,
        curveSegments: 16,
        steps: 2,
        bevelEnabled: true,
        bevelThickness: 0.035,
        bevelSize: 0.028,
        bevelSegments: 5,
      });
      podGeo.translate(0, 0, -0.42);
      if (s < 0) podGeo.scale(-1, 1, 1);
      podGeo.rotateZ(s * -0.18);
      podGeo.rotateY(s * -0.05);
      const podMesh = new THREE.Mesh(podGeo, mats.cabinSlate);
      podMesh.castShadow = true;
      cheekGroup.add(podMesh);

      // Recessed dark intake throat + 3 horizontal louver vanes
      const scoopGeo = new THREE.BoxGeometry(0.12, 0.14, 0.06);
      scoopGeo.rotateZ(s * -0.18);
      scoopGeo.translate(s * 0.02, 0.0, -0.44);
      cheekGroup.add(new THREE.Mesh(scoopGeo, mats.gunmetal));

      for (let v = -1; v <= 1; v++) {
        const louverGeo = new THREE.BoxGeometry(0.11, 0.014, 0.05);
        louverGeo.rotateZ(s * -0.18);
        louverGeo.translate(s * 0.02, v * 0.036, -0.455);
        cheekGroup.add(new THREE.Mesh(louverGeo, mats.copper));
      }

      // Bold racing-orange upper intake armor plate
      const sideOrangeGeo = new THREE.BoxGeometry(0.042, 0.085, 0.52);
      sideOrangeGeo.rotateZ(s * -0.18);
      sideOrangeGeo.translate(s * 0.108, 0.042, -0.06);
      cheekGroup.add(new THREE.Mesh(sideOrangeGeo, mats.cabinOrange));

      // Cobalt-blue rear flank stripe + dusty sand-scuffed lower lip
      const sideBlueGeo = new THREE.BoxGeometry(0.036, 0.065, 0.34);
      sideBlueGeo.rotateZ(s * -0.18);
      sideBlueGeo.translate(s * 0.106, -0.032, 0.22);
      cheekGroup.add(new THREE.Mesh(sideBlueGeo, mats.blue));

      const sideDustGeo = new THREE.BoxGeometry(0.05, 0.045, 0.78);
      sideDustGeo.rotateZ(s * -0.18);
      sideDustGeo.translate(s * 0.095, -0.095, 0.02);
      cheekGroup.add(new THREE.Mesh(sideDustGeo, mats.cabinDust));

      this.cockpitGroup.add(cheekGroup);
      if (s < 0) this.cockpitLeftWingGroup = cheekGroup;
      else this.cockpitRightWingGroup = cheekGroup;

      // Reinforced beveled gunmetal & steel tether clevis yoke integrated into forward nose chine
      const armGroup = new THREE.Group();
      armGroup.position.set(s * 0.34, 0.06, -0.82);
      armGroup.rotation.y = s * -0.22;

      const mountFlangeGeo = new THREE.BoxGeometry(0.14, 0.12, 0.24);
      const mountFlange = new THREE.Mesh(mountFlangeGeo, mats.gunmetal);
      mountFlange.castShadow = true;
      armGroup.add(mountFlange);

      for (const jaw of [-1, 1] as const) {
        const jawGeo = new THREE.BoxGeometry(0.032, 0.11, 0.18);
        jawGeo.translate(jaw * 0.052, 0.0, -0.14);
        const jawMesh = new THREE.Mesh(jawGeo, mats.steel);
        jawMesh.castShadow = true;
        armGroup.add(jawMesh);
      }

      const clevisPinGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.17, 12);
      clevisPinGeo.rotateZ(Math.PI / 2);
      clevisPinGeo.translate(0, 0, -0.15);
      armGroup.add(new THREE.Mesh(clevisPinGeo, mats.copper));

      const fairleadGeo = new THREE.CylinderGeometry(0.044, 0.06, 0.15, 12);
      fairleadGeo.rotateX(Math.PI / 2);
      fairleadGeo.translate(0, 0, -0.22);
      const fairlead = new THREE.Mesh(fairleadGeo, mats.gunmetal);
      fairlead.castShadow = true;
      armGroup.add(fairlead);

      const collarRingGeo = new THREE.TorusGeometry(0.052, 0.011, 8, 16);
      collarRingGeo.translate(0, 0, -0.26);
      armGroup.add(new THREE.Mesh(collarRingGeo, mats.copper));

      // Auxiliary conduit quick-disconnect sockets under the main fairlead
      for (const ps of [-1, 1] as const) {
        const sockGeo = new THREE.CylinderGeometry(0.018, 0.022, 0.12, 8);
        sockGeo.rotateX(Math.PI / 2);
        sockGeo.translate(ps * 0.035, -0.058, -0.18);
        armGroup.add(new THREE.Mesh(sockGeo, ps < 0 ? mats.copper : mats.steel));
      }

      this.cockpitGroup.add(armGroup);
      if (s < 0) this.cockpitLeftArmGroup = armGroup;
      else this.cockpitRightArmGroup = armGroup;
    }

    // 5. High-poly opaque mirror-tinted fighter canopy + smooth framing ribs (no interior pilot)
    const canopyGeo = new THREE.SphereGeometry(0.34, 48, 32, 0, Math.PI * 2, 0, Math.PI * 0.52);
    canopyGeo.scale(0.86, 1.16, 1.86);
    canopyGeo.translate(0, 0.24, -0.02);
    const canopyMesh = new THREE.Mesh(canopyGeo, mats.hudGlass);
    canopyMesh.castShadow = true;
    this.cockpitGroup.add(canopyMesh);

    // Smooth high-segment gunmetal canopy sill collar & twin structural canopy bows
    const sillGeo = new THREE.TorusGeometry(0.34, 0.034, 16, 48);
    sillGeo.rotateX(Math.PI / 2);
    sillGeo.scale(0.88, 1.0, 1.88);
    sillGeo.translate(0, 0.245, -0.02);
    this.cockpitGroup.add(new THREE.Mesh(sillGeo, mats.gunmetal));

    const frontBowGeo = new THREE.TorusGeometry(0.346, 0.022, 14, 36, Math.PI);
    frontBowGeo.scale(0.87, 1.15, 1.0);
    frontBowGeo.rotateX(-0.26);
    frontBowGeo.translate(0, 0.24, -0.22);
    this.cockpitGroup.add(new THREE.Mesh(frontBowGeo, mats.gunmetal));

    const rearBowGeo = new THREE.TorusGeometry(0.344, 0.024, 14, 36, Math.PI);
    rearBowGeo.scale(0.86, 1.10, 1.0);
    rearBowGeo.rotateX(0.20);
    rearBowGeo.translate(0, 0.24, 0.22);
    this.cockpitGroup.add(new THREE.Mesh(rearBowGeo, mats.gunmetal));

    // 6. High-poly beveled dorsal spine fairing with orange crest, copper rail & blue stripes
    const spineProfile = new THREE.Shape();
    spineProfile.moveTo(0.42, 0.20);
    spineProfile.lineTo(0.46, 0.52);
    spineProfile.lineTo(0.68, 0.46);
    spineProfile.lineTo(1.24, 0.22);
    spineProfile.lineTo(1.24, 0.14);
    spineProfile.lineTo(0.42, 0.14);
    spineProfile.closePath();

    const spineGeo = new THREE.ExtrudeGeometry(spineProfile, {
      depth: 0.34,
      curveSegments: 20,
      steps: 2,
      bevelEnabled: true,
      bevelThickness: 0.045,
      bevelSize: 0.04,
      bevelSegments: 6,
    });
    spineGeo.rotateY(-Math.PI / 2);
    spineGeo.translate(0.17, 0, 0);
    const spineMesh = new THREE.Mesh(spineGeo, mats.cabinSlate);
    spineMesh.castShadow = true;
    this.cockpitGroup.add(spineMesh);

    // Bold racing-orange dorsal hood & copper center ridge rail along rear deck
    const dorsalOrangeGeo = new THREE.BoxGeometry(0.22, 0.036, 0.48);
    dorsalOrangeGeo.rotateX(0.38);
    dorsalOrangeGeo.translate(0, 0.44, 0.78);
    this.cockpitGroup.add(new THREE.Mesh(dorsalOrangeGeo, mats.cabinOrange));

    const centerRidgeGeo = new THREE.BoxGeometry(0.055, 0.038, 0.66);
    centerRidgeGeo.rotateX(0.38);
    centerRidgeGeo.translate(0, 0.43, 0.88);
    this.cockpitGroup.add(new THREE.Mesh(centerRidgeGeo, mats.copper));

    for (const s of [-1, 1] as const) {
      const rearStripeGeo = new THREE.BoxGeometry(0.08, 0.028, 0.58);
      rearStripeGeo.rotateX(0.38);
      rearStripeGeo.translate(s * 0.13, 0.385, 0.90);
      this.cockpitGroup.add(new THREE.Mesh(rearStripeGeo, mats.blue));
    }

    // 7. Twin canted V-tail upper stabilizer fins & compact lower ventral fins (varied orange/blue/dust trim)
    const upperFinShape = new THREE.Shape();
    upperFinShape.moveTo(0.0, 0.0);    // front root
    upperFinShape.lineTo(0.68, 0.0);   // rear root
    upperFinShape.lineTo(0.92, 0.72);  // swept trailing tip
    upperFinShape.lineTo(0.62, 0.72);  // swept leading tip
    upperFinShape.closePath();

    const lowerFinShape = new THREE.Shape();
    lowerFinShape.moveTo(0.0, 0.0);
    lowerFinShape.lineTo(0.46, 0.0);
    lowerFinShape.lineTo(0.62, -0.34);
    lowerFinShape.lineTo(0.38, -0.34);
    lowerFinShape.closePath();

    for (const s of [-1, 1] as const) {
      // Canted upper V-tail fin
      const upperFinGroup = new THREE.Group();
      upperFinGroup.position.set(s * 0.25, 0.18, 0.56);
      upperFinGroup.rotation.z = s * -0.38; // cant outward ~22 deg
      upperFinGroup.rotation.y = s * -0.04;

      const uFinGeo = new THREE.ExtrudeGeometry(upperFinShape, {
        depth: 0.036,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.012,
        bevelSegments: 4,
      });
      // Rotate so shape X -> +Z (rear), shape Y -> +Y (up), centered on thickness
      uFinGeo.rotateY(-Math.PI / 2);
      uFinGeo.translate(0.018, 0, 0);
      const uFinMesh = new THREE.Mesh(uFinGeo, mats.cockpitSilver);
      uFinMesh.castShadow = true;
      upperFinGroup.add(uFinMesh);

      // Bold racing-orange fin tip accent & cobalt-blue leading-edge stripe
      const uTipOrangeGeo = new THREE.BoxGeometry(0.068, 0.16, 0.30);
      uTipOrangeGeo.translate(0, 0.62, 0.74);
      upperFinGroup.add(new THREE.Mesh(uTipOrangeGeo, mats.cabinOrange));

      const uStripeGeo = new THREE.BoxGeometry(0.066, 0.52, 0.13);
      uStripeGeo.rotateX(0.62);
      uStripeGeo.translate(0, 0.30, 0.39);
      upperFinGroup.add(new THREE.Mesh(uStripeGeo, mats.blue));

      // Dusty sand-weathered fin root collar
      const uRootDustGeo = new THREE.BoxGeometry(0.072, 0.11, 0.56);
      uRootDustGeo.translate(0, 0.05, 0.34);
      upperFinGroup.add(new THREE.Mesh(uRootDustGeo, mats.cabinDust));
      this.cockpitGroup.add(upperFinGroup);

      // Compact lower ventral stabilizer fin
      const lowerFinGroup = new THREE.Group();
      lowerFinGroup.position.set(s * 0.26, -0.08, 0.68);
      lowerFinGroup.rotation.z = s * 0.42;

      const lFinGeo = new THREE.ExtrudeGeometry(lowerFinShape, {
        depth: 0.028,
        bevelEnabled: true,
        bevelThickness: 0.009,
        bevelSize: 0.009,
        bevelSegments: 3,
      });
      lFinGeo.rotateY(-Math.PI / 2);
      lFinGeo.translate(0.014, 0, 0);
      const lFinMesh = new THREE.Mesh(lFinGeo, mats.cabinSlate);
      lFinMesh.castShadow = true;
      lowerFinGroup.add(lFinMesh);

      const lStripeGeo = new THREE.BoxGeometry(0.052, 0.24, 0.11);
      lStripeGeo.rotateX(-0.46);
      lStripeGeo.translate(0, -0.17, 0.34);
      lowerFinGroup.add(new THREE.Mesh(lStripeGeo, mats.cabinOrange));
      this.cockpitGroup.add(lowerFinGroup);
    }

    // 8. Split "Swallowtail" stealth rear shroud & central inertial damper bay (ZERO thruster, zero z-fighting)
    // Recessed gunmetal stern bulkhead seated cleanly proud of hull rear bevel (z = 1.34 -> 1.38)
    const sternBulkheadGeo = new THREE.BoxGeometry(0.30, 0.17, 0.09);
    sternBulkheadGeo.translate(0, 0.05, 1.335);
    const sternBulkheadMesh = new THREE.Mesh(sternBulkheadGeo, mats.gunmetal);
    sternBulkheadMesh.castShadow = true;
    this.cockpitGroup.add(sternBulkheadMesh);

    // Twin beveled left/right swallowtail prongs framing the central damper bay
    const prongPts: ReadonlyArray<[number, number]> = [
      [0.11, 1.22],
      [0.26, 1.20],
      [0.24, 1.48],
      [0.17, 1.59],
      [0.11, 1.53],
    ];
    for (const s of [-1, 1] as const) {
      const prongShape = new THREE.Shape();
      const ordered = s > 0 ? prongPts : [...prongPts].reverse();
      prongShape.moveTo(s * ordered[0][0], ordered[0][1]);
      for (let i = 1; i < ordered.length; i++) {
        prongShape.lineTo(s * ordered[i][0], ordered[i][1]);
      }
      prongShape.closePath();

      const prongGeo = new THREE.ExtrudeGeometry(prongShape, {
        depth: 0.11,
        curveSegments: 12,
        bevelEnabled: true,
        bevelThickness: 0.024,
        bevelSize: 0.018,
        bevelSegments: 4,
      });
      prongGeo.rotateX(Math.PI / 2);
      prongGeo.translate(0, 0.105, 0);
      const prongMesh = new THREE.Mesh(prongGeo, mats.cabinSlate);
      prongMesh.castShadow = true;
      this.cockpitGroup.add(prongMesh);

      // Crisp racing-orange upper outer bevel trim on each tail prong
      const prongOrangeGeo = new THREE.BoxGeometry(0.055, 0.026, 0.24);
      prongOrangeGeo.rotateY(s * -0.16);
      prongOrangeGeo.translate(s * 0.20, 0.138, 1.42);
      this.cockpitGroup.add(new THREE.Mesh(prongOrangeGeo, mats.cabinOrange));

      // Compact under-prong gunmetal aero strake
      const prongStrakeGeo = new THREE.BoxGeometry(0.024, 0.055, 0.22);
      prongStrakeGeo.rotateY(s * -0.12);
      prongStrakeGeo.translate(s * 0.185, -0.045, 1.42);
      this.cockpitGroup.add(new THREE.Mesh(prongStrakeGeo, mats.gunmetal));
    }

    // Horizontal ribbed inertial damper drum cradled inside the swallowtail notch
    const damperDrumGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.19, 20);
    damperDrumGeo.rotateZ(Math.PI / 2);
    damperDrumGeo.translate(0, 0.05, 1.455);
    const damperDrumMesh = new THREE.Mesh(damperDrumGeo, mats.gunmetal);
    damperDrumMesh.castShadow = true;
    this.cockpitGroup.add(damperDrumMesh);

    const damperTelemetryGeo = new THREE.CylinderGeometry(0.053, 0.053, 0.016, 20);
    damperTelemetryGeo.rotateZ(Math.PI / 2);
    damperTelemetryGeo.translate(0, 0.05, 1.455);
    const damperTelemetryMesh = new THREE.Mesh(damperTelemetryGeo, mats.couplerGlow);
    damperTelemetryMesh.userData.podKeepDynamic = true;
    this.cockpitGroup.add(damperTelemetryMesh);

    for (const s of [-1, 1] as const) {
      const collarGeo = new THREE.CylinderGeometry(0.056, 0.056, 0.022, 16);
      collarGeo.rotateZ(Math.PI / 2);
      collarGeo.translate(s * 0.082, 0.05, 1.455);
      this.cockpitGroup.add(new THREE.Mesh(collarGeo, mats.steel));

      const ribGeo = new THREE.TorusGeometry(0.050, 0.008, 8, 20);
      ribGeo.rotateY(Math.PI / 2);
      ribGeo.translate(s * 0.042, 0.05, 1.455);
      this.cockpitGroup.add(new THREE.Mesh(ribGeo, mats.copper));
    }

    // 8. Compact centered under-belly cyan repulsor hover pad (smooth rounded-octagonal emitter)
    const repulsorHousingGeo = new THREE.CylinderGeometry(0.22, 0.24, 0.055, 24);
    repulsorHousingGeo.scale(0.85, 1.0, 1.15);
    repulsorHousingGeo.translate(0, -0.23, 0.08);
    this.cockpitGroup.add(new THREE.Mesh(repulsorHousingGeo, mats.gunmetal));

    this.cockpitRepulsorMat = new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.35,
      roughness: 0.15,
    });
    const repulsorPadGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.025, 24);
    repulsorPadGeo.scale(0.85, 1.0, 1.15);
    repulsorPadGeo.translate(0, -0.262, 0.08);
    const repulsorPadMesh = new THREE.Mesh(repulsorPadGeo, this.cockpitRepulsorMat);
    repulsorPadMesh.userData.podKeepDynamic = true;
    this.cockpitGroup.add(repulsorPadMesh);

    // Keep empty pilot group attached for telemetry compatibility
    this.cockpitGroup.add(this.cockpitPilotGroup);

    // 9. Tether attachment dummies aligned to integrated nose fairlead tips
    this.cockpitLeftArmDummy.position.set(-0.40, 0.06, -1.08);
    this.cockpitRightArmDummy.position.set(0.40, 0.06, -1.08);
    this.cockpitGroup.add(this.cockpitLeftArmDummy, this.cockpitRightArmDummy);
  }

  private createCableBuffer(
    material: THREE.Material,
    rings: number,
    sides: number,
    uvRepeatU: number,
    uvRepeatV: number
  ): CableBuffer {
    const cols = sides + 1;
    const vertCount = (rings + 1) * cols;
    const positions = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const indices: number[] = [];

    let uvPtr = 0;
    for (let r = 0; r <= rings; r++) {
      const v = (r / rings) * uvRepeatV;
      for (let s = 0; s <= sides; s++) {
        uvs[uvPtr++] = (s / sides) * uvRepeatU;
        uvs[uvPtr++] = v;
      }
    }

    for (let r = 0; r < rings; r++) {
      for (let s = 0; s < sides; s++) {
        const a = r * cols + s;
        const b = r * cols + (s + 1);
        const c = (r + 1) * cols + s;
        const d = (r + 1) * cols + (s + 1);
        indices.push(a, b, c, b, d, c);
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geometry.setIndex(indices);

    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    return { mesh, geometry, positions, rings, sides };
  }

  private createCableHardwareMount(
    kind: 'engine_turnbuckle' | 'mid_damper' | 'cockpit_ferrule' | 'spacer_clamp',
    mats: ReturnType<PodMeshBuilder['createMaterials']>
  ): THREE.Group {
    const g = new THREE.Group();

    if (kind === 'engine_turnbuckle') {
      // Heavy stepped hydraulic tensioner sleeve near engine pylon
      const bodyGeo = new THREE.CylinderGeometry(0.068, 0.072, 0.30, 12);
      bodyGeo.rotateX(Math.PI / 2);
      g.add(new THREE.Mesh(bodyGeo, mats.gunmetal));

      for (const zOff of [-0.14, 0.14]) {
        const nutGeo = new THREE.CylinderGeometry(0.082, 0.082, 0.055, 6);
        nutGeo.rotateX(Math.PI / 2);
        nutGeo.translate(0, 0, zOff);
        g.add(new THREE.Mesh(nutGeo, mats.copper));
      }

      const bandGeo = new THREE.CylinderGeometry(0.074, 0.074, 0.06, 12);
      bandGeo.rotateX(Math.PI / 2);
      g.add(new THREE.Mesh(bandGeo, mats.yellow));

      // Lower dual-conduit bundling cradle
      const cradleGeo = new THREE.BoxGeometry(0.11, 0.06, 0.12);
      cradleGeo.translate(0, -0.058, 0);
      g.add(new THREE.Mesh(cradleGeo, mats.steel));
    } else if (kind === 'mid_damper') {
      // Mid-span inline load-damper / telemetry junction coupler
      const coreGeo = new THREE.CylinderGeometry(0.076, 0.076, 0.36, 12);
      coreGeo.rotateX(Math.PI / 2);
      g.add(new THREE.Mesh(coreGeo, mats.gunmetal));

      for (const zOff of [-0.17, 0.17]) {
        const capGeo = new THREE.CylinderGeometry(0.064, 0.08, 0.07, 12);
        capGeo.rotateX(Math.PI / 2);
        capGeo.translate(0, 0, zOff);
        g.add(new THREE.Mesh(capGeo, mats.steel));
      }

      for (const zOff of [-0.085, 0.085]) {
        const ringGeo = new THREE.TorusGeometry(0.078, 0.013, 8, 16);
        ringGeo.translate(0, 0, zOff);
        g.add(new THREE.Mesh(ringGeo, mats.copper));
      }

      // Subtle glowing load-telemetry band around center of coupler
      const glowRingGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.036, 14);
      glowRingGeo.rotateX(Math.PI / 2);
      g.add(new THREE.Mesh(glowRingGeo, mats.couplerGlow));

      // Twin side cooling ribs & lower conduit bridge
      const bridgeGeo = new THREE.BoxGeometry(0.12, 0.065, 0.24);
      bridgeGeo.translate(0, -0.062, 0);
      g.add(new THREE.Mesh(bridgeGeo, mats.gunmetal));
    } else if (kind === 'cockpit_ferrule') {
      // Cockpit-side swage ferrule & locking nut
      const bodyGeo = new THREE.CylinderGeometry(0.066, 0.058, 0.24, 12);
      bodyGeo.rotateX(Math.PI / 2);
      g.add(new THREE.Mesh(bodyGeo, mats.steel));

      const nutGeo = new THREE.CylinderGeometry(0.076, 0.076, 0.055, 6);
      nutGeo.rotateX(Math.PI / 2);
      nutGeo.translate(0, 0, -0.09);
      g.add(new THREE.Mesh(nutGeo, mats.copper));

      const cradleGeo = new THREE.BoxGeometry(0.105, 0.055, 0.11);
      cradleGeo.translate(0, -0.055, 0);
      g.add(new THREE.Mesh(cradleGeo, mats.gunmetal));
    } else {
      // Intermediate bundling P-clamp / spacer collar
      const ringGeo = new THREE.CylinderGeometry(0.062, 0.062, 0.09, 10);
      ringGeo.rotateX(Math.PI / 2);
      g.add(new THREE.Mesh(ringGeo, mats.gunmetal));

      const accentGeo = new THREE.TorusGeometry(0.063, 0.01, 6, 12);
      g.add(new THREE.Mesh(accentGeo, mats.copper));

      // Bottom conduit bundler clip holding both companion lines snug to main cable
      const clipGeo = new THREE.BoxGeometry(0.098, 0.058, 0.072);
      clipGeo.translate(0, -0.054, 0);
      g.add(new THREE.Mesh(clipGeo, mats.steel));
    }

    return g;
  }

  private createDetailedCableAssembly(
    sideSign: -1 | 1,
    mats: ReturnType<PodMeshBuilder['createMaterials']>
  ): DetailedCableAssembly {
    const group = new THREE.Group();

    const mainCable = this.createCableBuffer(
      mats.cable,
      MAIN_CABLE_RINGS,
      MAIN_CABLE_SIDES,
      2,
      26
    );
    const energyConduit = this.createCableBuffer(
      mats.conduitEnergy,
      AUX_CABLE_RINGS,
      AUX_CABLE_SIDES,
      1,
      22
    );
    energyConduit.mesh.castShadow = false;
    const dataConduit = this.createCableBuffer(
      mats.conduitData,
      AUX_CABLE_RINGS,
      AUX_CABLE_SIDES,
      1,
      22
    );
    dataConduit.mesh.castShadow = false;
    group.add(mainCable.mesh, energyConduit.mesh, dataConduit.mesh);

    const mounts: CableHardwareMount[] = [];
    for (let i = 0; i < CABLE_MOUNT_US.length; i++) {
      const u = CABLE_MOUNT_US[i];
      const kind =
        i === 0
          ? 'engine_turnbuckle'
          : i === CABLE_MOUNT_US.length - 1
            ? 'cockpit_ferrule'
            : i === 3
              ? 'mid_damper'
              : 'spacer_clamp';
      const node = this.createCableHardwareMount(kind, mats);
      group.add(node);
      mounts.push({ node, u });
    }

    return {
      group,
      mainCable,
      energyConduit,
      dataConduit,
      mounts,
      sideSign,
      oscPhase: sideSign * 1.4,
      flutterPhase: sideSign * 0.8,
    };
  }

  private computeBetweenClampFactor(u: number): number {
    let minDist = Math.min(u, 1 - u);
    for (let i = 0; i < CABLE_MOUNT_US.length; i++) {
      const d = Math.abs(u - CABLE_MOUNT_US[i]);
      if (d < minDist) minDist = d;
    }
    const norm = THREE.MathUtils.clamp(minDist / 0.075, 0, 1);
    return Math.sin(norm * Math.PI * 0.5);
  }

  private updateDetailedCable(
    assembly: DetailedCableAssembly,
    start: THREE.Vector3,
    end: THREE.Vector3,
    engineLocalQuat: THREE.Quaternion,
    cockpitLocalQuat: THREE.Quaternion,
    t: PodTelemetry,
    sidePower: number,
    dt: number
  ): void {
    // Per-side tension: engine forward thrust + speed + boost + opposite-side lateral pull
    const fwdThrust = Math.max(0, sidePower);
    const absPower = Math.abs(sidePower);
    const reverseSlack = sidePower < -0.05 ? 0.38 : 0;
    const stretchBias = THREE.MathUtils.clamp(
      -assembly.sideSign * t.cockpitLatOffset * 0.28,
      -0.22,
      0.35
    );
    const speedTaut = THREE.MathUtils.clamp(t.speedMs / 72, 0, 1);
    const tension = THREE.MathUtils.clamp(
      0.1 +
        speedTaut * 0.42 +
        fwdThrust * 0.46 +
        t.landingBoost * 0.35 +
        (t.nitroActive ? 0.3 : 0) +
        stretchBias -
        reverseSlack -
        (!t.isGrounded && fwdThrust < 0.05 ? 0.22 : 0),
      0.04,
      1.0
    );

    // Scale procedural cable vibration & conduit flutter by actual motion/thrust energy
    // so cables hang calmly when the pod is standing still.
    const motionEnergy = THREE.MathUtils.clamp(
      THREE.MathUtils.smoothstep(t.speedMs, 2.5, 28) * 0.85 +
        absPower * 0.35 +
        t.landingBoost * 0.45 +
        (t.nitroActive ? 0.45 : 0),
      0,
      1.2
    );
    const flutterStrength = THREE.MathUtils.clamp(
      THREE.MathUtils.smoothstep(t.speedMs, 3.5, 36) * 0.9 +
        absPower * 0.22 +
        t.landingBoost * 0.35 +
        (t.nitroActive ? 0.35 : 0),
      0,
      1.2
    );

    // Integrate oscillator phases continuously with dt to prevent speed-change phase jumps
    assembly.oscPhase += dt * (6.0 + speedTaut * 14.0);
    assembly.flutterPhase += dt * (8.5 + speedTaut * 9.0);
    if (assembly.oscPhase > Math.PI * 200) assembly.oscPhase -= Math.PI * 200;
    if (assembly.flutterPhase > Math.PI * 200) assembly.flutterPhase -= Math.PI * 200;

    const chord = this.tmpChord.copy(end).sub(start);
    const dist = Math.max(0.5, chord.length());
    chord.divideScalar(dist);

    // Smoothly align exit & entry tangents with the live rotated engine pylon (+Z) and cockpit shackle (-Z)
    this.tmpExitDir
      .set(0, -0.04, 1)
      .applyQuaternion(engineLocalQuat)
      .lerp(chord, 0.58)
      .normalize();
    this.tmpEntryDir
      .set(0, -0.02, -1)
      .applyQuaternion(cockpitLocalQuat)
      .lerp(this.tmpMid.copy(chord).negate(), 0.64)
      .normalize();

    const sag = THREE.MathUtils.lerp(0.56, 0.045, tension);
    const whipLat =
      -t.cockpitLatVel * 0.042 * (1.15 - tension * 0.55) +
      Math.sin(assembly.oscPhase) *
        motionEnergy *
        (0.01 + (1 - tension) * 0.018 + speedTaut * 0.014);
    const whipVert =
      -t.cockpitVertVel * 0.038 * (1.15 - tension * 0.5) +
      Math.cos(assembly.oscPhase * 1.18 + assembly.sideSign * 0.9) *
        motionEnergy *
        (0.008 + (1 - tension) * 0.014);

    const handleLen = dist * 0.34;
    this.tmpP1
      .copy(start)
      .addScaledVector(this.tmpExitDir, handleLen);
    this.tmpP1.x += whipLat * 0.85;
    this.tmpP1.y -= sag * 1.05 - whipVert * 0.8;

    this.tmpP2
      .copy(end)
      .addScaledVector(this.tmpEntryDir, handleLen);
    this.tmpP2.x += whipLat * 1.15;
    this.tmpP2.y -= sag * 1.18 - whipVert * 1.15;

    this.tmpCurve.v0.copy(start);
    this.tmpCurve.v1.copy(this.tmpP1);
    this.tmpCurve.v2.copy(this.tmpP2);
    this.tmpCurve.v3.copy(end);

    this.updateCableBundleFromCurve(
      assembly,
      1 - tension,
      assembly.flutterPhase,
      flutterStrength
    );
  }

  private updateCableBundleFromCurve(
    assembly: DetailedCableAssembly,
    slackness: number,
    flutterPhase: number,
    flutterStrength: number
  ): void {
    // 1. Primary thick braided steel control cable
    const main = assembly.mainCable;
    const mainPos = main.positions;
    let ptr = 0;
    for (let r = 0; r <= main.rings; r++) {
      const u = r / main.rings;
      const pt = this.tmpCurve.getPoint(u, this.tmpMid);
      const tan = this.tmpCurve.getTangent(u, this.tmpTan);
      if (tan.lengthSq() < 1e-6) tan.set(0, 0, 1);
      else tan.normalize();

      this.tmpNorm.crossVectors(this.tmpUp, tan);
      if (this.tmpNorm.lengthSq() < 1e-5) this.tmpNorm.set(1, 0, 0);
      else this.tmpNorm.normalize();
      this.tmpBinorm.crossVectors(tan, this.tmpNorm).normalize();

      // Subtle ferrule flare at both sockets
      const endFlare = u < 0.05 || u > 0.95 ? 1.14 : 1.0;
      const rad = MAIN_CABLE_RADIUS * endFlare;

      for (let s = 0; s <= main.sides; s++) {
        const ang = (s / main.sides) * Math.PI * 2;
        const ca = Math.cos(ang) * rad;
        const sa = Math.sin(ang) * rad;
        mainPos[ptr++] = pt.x + this.tmpNorm.x * ca + this.tmpBinorm.x * sa;
        mainPos[ptr++] = pt.y + this.tmpNorm.y * ca + this.tmpBinorm.y * sa;
        mainPos[ptr++] = pt.z + this.tmpNorm.z * ca + this.tmpBinorm.z * sa;
      }
    }
    main.geometry.attributes.position.needsUpdate = true;
    main.geometry.computeVertexNormals();

    // 2. Twin companion conduits (copper hydraulic-power line & dark ribbed data umbilical)
    // Clamped tight at every P-clamp/coupler and bowing organically in the spans between clamps
    const auxSpecs: Array<{
      buf: CableBuffer;
      radius: number;
      latDir: number;
      droopBase: number;
      phase: number;
    }> = [
      {
        buf: assembly.energyConduit,
        radius: ENERGY_CONDUIT_RADIUS,
        latDir: -assembly.sideSign,
        droopBase: 0.054,
        phase: 0.0,
      },
      {
        buf: assembly.dataConduit,
        radius: DATA_CONDUIT_RADIUS,
        latDir: assembly.sideSign,
        droopBase: 0.05,
        phase: 2.3,
      },
    ];

    for (let c = 0; c < auxSpecs.length; c++) {
      const spec = auxSpecs[c];
      const buf = spec.buf;
      const pos = buf.positions;
      let aPtr = 0;
      for (let r = 0; r <= buf.rings; r++) {
        const u = r / buf.rings;
        const pt = this.tmpCurve.getPoint(u, this.tmpMid);
        const tan = this.tmpCurve.getTangent(u, this.tmpTan);
        if (tan.lengthSq() < 1e-6) tan.set(0, 0, 1);
        else tan.normalize();

        this.tmpNorm.crossVectors(this.tmpUp, tan);
        if (this.tmpNorm.lengthSq() < 1e-5) this.tmpNorm.set(1, 0, 0);
        else this.tmpNorm.normalize();
        this.tmpBinorm.crossVectors(tan, this.tmpNorm).normalize();

        const between = this.computeBetweenClampFactor(u);
        const flutter =
          Math.sin(flutterPhase + u * 18.0 + spec.phase) *
          (0.004 + slackness * 0.006) *
          flutterStrength *
          between;
        const latOff = spec.latDir * (0.024 + between * (0.016 + slackness * 0.014)) + flutter;
        const downOff =
          -(spec.droopBase + between * (0.026 + slackness * 0.048));

        this.tmpAuxPt
          .copy(pt)
          .addScaledVector(this.tmpNorm, latOff)
          .addScaledVector(this.tmpBinorm, downOff);

        for (let s = 0; s <= buf.sides; s++) {
          const ang = (s / buf.sides) * Math.PI * 2;
          const ca = Math.cos(ang) * spec.radius;
          const sa = Math.sin(ang) * spec.radius;
          pos[aPtr++] = this.tmpAuxPt.x + this.tmpNorm.x * ca + this.tmpBinorm.x * sa;
          pos[aPtr++] = this.tmpAuxPt.y + this.tmpNorm.y * ca + this.tmpBinorm.y * sa;
          pos[aPtr++] = this.tmpAuxPt.z + this.tmpNorm.z * ca + this.tmpBinorm.z * sa;
        }
      }
      buf.geometry.attributes.position.needsUpdate = true;
      buf.geometry.computeVertexNormals();
    }

    // 3. Position & orient articulated turnbuckles, mid-span damper & bundling P-clamps
    for (let i = 0; i < assembly.mounts.length; i++) {
      const m = assembly.mounts[i];
      this.tmpCurve.getPoint(m.u, m.node.position);
      const tan = this.tmpCurve.getTangent(m.u, this.tmpTan);
      if (tan.lengthSq() < 1e-6) tan.set(0, 0, 1);
      else tan.normalize();

      // Basis: X = right (tmpNorm), Y = up (tmpBinorm), Z = tangent along cable
      this.tmpNorm.crossVectors(this.tmpUp, tan);
      if (this.tmpNorm.lengthSq() < 1e-5) this.tmpNorm.set(1, 0, 0);
      else this.tmpNorm.normalize();
      this.tmpBinorm.crossVectors(tan, this.tmpNorm).normalize();

      this.tmpBasisMat.makeBasis(this.tmpNorm, this.tmpBinorm, tan);
      m.node.quaternion.setFromRotationMatrix(this.tmpBasisMat);
    }
  }

  public getDetachableParts(): DetachablePartDescriptor[] {
    const parts: DetachablePartDescriptor[] = [
      {
        id: 'left_engine_core',
        node: this.leftEngine.root,
        parentKind: 'root',
        comOffsetLocal: new THREE.Vector3(0, 0, -1.55),
        radius: 0.54,
        mass: 420,
        restitution: 0.34,
        friction: 0.42,
        drag: 0.14,
        flutter: 0.05,
        kind: 'left_engine',
        side: -1,
      },
      {
        id: 'right_engine_core',
        node: this.rightEngine.root,
        parentKind: 'root',
        comOffsetLocal: new THREE.Vector3(0, 0, -1.55),
        radius: 0.54,
        mass: 420,
        restitution: 0.34,
        friction: 0.42,
        drag: 0.14,
        flutter: 0.05,
        kind: 'right_engine',
        side: 1,
      },
      {
        id: 'cockpit_pod',
        node: this.cockpitGroup,
        parentKind: 'root',
        comOffsetLocal: new THREE.Vector3(0, 0.22, 0.1),
        radius: 0.58,
        mass: 260,
        restitution: 0.3,
        friction: 0.46,
        drag: 0.16,
        flutter: 0.08,
        kind: 'cockpit',
        side: 0,
      },
    ];

    const engineSides: Array<{
      eng: EngineVisualRefs;
      side: -1 | 1;
      parentKind: 'left_engine' | 'right_engine';
      prefix: string;
    }> = [
      { eng: this.leftEngine, side: -1, parentKind: 'left_engine', prefix: 'left' },
      { eng: this.rightEngine, side: 1, parentKind: 'right_engine', prefix: 'right' },
    ];

    for (const { eng, side, parentKind, prefix } of engineSides) {
      parts.push(
        {
          id: `${prefix}_belly_tank`,
          node: eng.bellyGroup,
          parentKind,
          comOffsetLocal: new THREE.Vector3(0, 0, 0),
          radius: 0.32,
          mass: 65,
          restitution: 0.42,
          friction: 0.36,
          drag: 0.26,
          flutter: 0.22,
          kind: 'belly_tank',
          side,
        },
        {
          id: `${prefix}_intake_rotor`,
          node: eng.intakeGroup,
          parentKind,
          comOffsetLocal: new THREE.Vector3(0, 0, -0.08),
          radius: 0.4,
          mass: 52,
          restitution: 0.46,
          friction: 0.3,
          drag: 0.24,
          flutter: 0.18,
          kind: 'intake_rotor',
          side,
        }
      );

      eng.flaps.forEach((flap, idx) => {
        parts.push({
          id: `${prefix}_flap_${idx}`,
          node: flap.hingeOffset,
          parentKind,
          comOffsetLocal: new THREE.Vector3(0, 0, -0.88),
          radius: 0.26,
          mass: 22,
          restitution: 0.48,
          friction: 0.34,
          drag: 0.48,
          flutter: 0.85,
          kind: 'air_flap',
          side,
        });
      });

      if (eng.modNitroGroup.visible) {
        parts.push({
          id: `${prefix}_mod_nitro`,
          node: eng.modNitroGroup,
          parentKind,
          comOffsetLocal: new THREE.Vector3(side * 0.34, 0.44, -1.5),
          radius: 0.22,
          mass: 38,
          restitution: 0.45,
          friction: 0.32,
          drag: 0.28,
          flutter: 0.3,
          kind: 'mod_part',
          side,
        });
      }
      if (eng.modCoolantGroup.visible) {
        parts.push({
          id: `${prefix}_mod_coolant`,
          node: eng.modCoolantGroup,
          parentKind,
          comOffsetLocal: new THREE.Vector3(side * 0.36, 0.41, -1.35),
          radius: 0.22,
          mass: 38,
          restitution: 0.44,
          friction: 0.32,
          drag: 0.28,
          flutter: 0.3,
          kind: 'mod_part',
          side,
        });
      }
      if (eng.modFlyingGroup.visible) {
        parts.push({
          id: `${prefix}_mod_flying`,
          node: eng.modFlyingGroup,
          parentKind,
          comOffsetLocal: new THREE.Vector3(side * 0.72, 0.3, -1.38),
          radius: 0.28,
          mass: 28,
          restitution: 0.42,
          friction: 0.36,
          drag: 0.54,
          flutter: 0.92,
          kind: 'mod_part',
          side,
        });
      }
    }

    parts.push(
      {
        id: 'cockpit_left_wing',
        node: this.cockpitLeftWingGroup,
        parentKind: 'cockpit',
        comOffsetLocal: new THREE.Vector3(0, 0, 0),
        radius: 0.22,
        mass: 18,
        restitution: 0.44,
        friction: 0.36,
        drag: 0.5,
        flutter: 0.78,
        kind: 'winglet',
        side: -1,
      },
      {
        id: 'cockpit_right_wing',
        node: this.cockpitRightWingGroup,
        parentKind: 'cockpit',
        comOffsetLocal: new THREE.Vector3(0, 0, 0),
        radius: 0.22,
        mass: 18,
        restitution: 0.44,
        friction: 0.36,
        drag: 0.5,
        flutter: 0.78,
        kind: 'winglet',
        side: 1,
      },
      {
        id: 'cockpit_left_arm',
        node: this.cockpitLeftArmGroup,
        parentKind: 'cockpit',
        comOffsetLocal: new THREE.Vector3(0, 0, 0),
        radius: 0.16,
        mass: 14,
        restitution: 0.4,
        friction: 0.4,
        drag: 0.35,
        flutter: 0.35,
        kind: 'outrigger',
        side: -1,
      },
      {
        id: 'cockpit_right_arm',
        node: this.cockpitRightArmGroup,
        parentKind: 'cockpit',
        comOffsetLocal: new THREE.Vector3(0, 0, 0),
        radius: 0.16,
        mass: 14,
        restitution: 0.4,
        friction: 0.4,
        drag: 0.35,
        flutter: 0.35,
        kind: 'outrigger',
        side: 1,
      }
    );

    return parts;
  }

  private updatePlasmaTubeGeometry(
    buf: CableBuffer,
    pts: THREE.Vector3[],
    baseRadius: number,
    midBulge: number
  ): void {
    const pos = buf.positions;
    let ptr = 0;
    for (let r = 0; r <= buf.rings; r++) {
      const u = r / buf.rings;
      const pt = pts[r];
      const prev = pts[Math.max(0, r - 1)];
      const next = pts[Math.min(buf.rings, r + 1)];
      this.tmpTan.subVectors(next, prev);
      if (this.tmpTan.lengthSq() < 1e-6) this.tmpTan.set(1, 0, 0);
      else this.tmpTan.normalize();

      this.tmpNorm.crossVectors(this.tmpUp, this.tmpTan);
      if (this.tmpNorm.lengthSq() < 1e-5) this.tmpNorm.set(0, 0, 1);
      else this.tmpNorm.normalize();
      this.tmpBinorm.crossVectors(this.tmpTan, this.tmpNorm).normalize();

      const rad = baseRadius * (1 + midBulge * Math.sin(u * Math.PI));
      for (let s = 0; s <= buf.sides; s++) {
        const ang = (s / buf.sides) * Math.PI * 2;
        const ca = Math.cos(ang) * rad;
        const sa = Math.sin(ang) * rad;
        pos[ptr++] = pt.x + this.tmpNorm.x * ca + this.tmpBinorm.x * sa;
        pos[ptr++] = pt.y + this.tmpNorm.y * ca + this.tmpBinorm.y * sa;
        pos[ptr++] = pt.z + this.tmpNorm.z * ca + this.tmpBinorm.z * sa;
      }
    }
    buf.geometry.attributes.position.needsUpdate = true;
    buf.geometry.computeVertexNormals();
  }

  private updateVolumetricPlasma(
    start: THREE.Vector3,
    end: THREE.Vector3,
    elapsedTime: number,
    primaryJitter: number,
    secondaryJitter: number,
    opacityScale: number,
    whipYScale: number
  ): void {
    for (let i = 0; i <= PLASMA_SEGMENTS; i++) {
      const u = i / PLASMA_SEGMENTS;
      const env = Math.sin(u * Math.PI);
      const bx = THREE.MathUtils.lerp(start.x, end.x, u);
      const by = THREE.MathUtils.lerp(start.y, end.y, u);
      const bz = THREE.MathUtils.lerp(start.z, end.z, u);

      const jy =
        (Math.sin(elapsedTime * 26 + i * 2.3) * 0.6 +
          Math.cos(elapsedTime * 43 + i * 5.1) * 0.4) *
          primaryJitter *
          env +
        whipYScale * env;
      const jz =
        (Math.cos(elapsedTime * 21 + i * 3.1) * 0.6 +
          Math.sin(elapsedTime * 37 + i * 4.2) * 0.4) *
        primaryJitter *
        env;
      this.plasmaPtsPrimary[i].set(bx, by + jy, bz + jz);

      const sy = Math.sin(elapsedTime * 38 + i * 4.5) * secondaryJitter * env;
      const sz = Math.cos(elapsedTime * 33 + i * 3.9) * secondaryJitter * env;
      this.plasmaPtsSecondary[i].set(bx, by + jy + sy, bz + jz + sz);
    }

    this.updatePlasmaTubeGeometry(this.plasmaCoreBuf, this.plasmaPtsPrimary, 0.028, 0.38);
    this.updatePlasmaTubeGeometry(this.plasmaHaloBuf, this.plasmaPtsPrimary, 0.068, 0.65);
    this.updatePlasmaTubeGeometry(this.plasmaArc2Buf, this.plasmaPtsSecondary, 0.013, 0.25);

    this.plasmaCoreMat.uniforms.uTime.value = elapsedTime;
    this.plasmaHaloMat.uniforms.uTime.value = elapsedTime;
    this.plasmaArc2Mat.uniforms.uTime.value = elapsedTime;
    this.plasmaCoreMat.uniforms.uOpacity.value = 0.98 * opacityScale;
    this.plasmaHaloMat.uniforms.uOpacity.value = 0.48 * opacityScale;
    this.plasmaArc2Mat.uniforms.uOpacity.value = 0.85 * opacityScale;
  }

  public detachCablesAndPlasmaToGroup(targetGroup: THREE.Group): void {
    this.damperLight.intensity = 0;
    this.leftCable.group.position.set(0, 0, 0);
    this.leftCable.group.rotation.set(0, 0, 0);
    this.leftCable.group.scale.set(1, 1, 1);
    this.rightCable.group.position.set(0, 0, 0);
    this.rightCable.group.rotation.set(0, 0, 0);
    this.rightCable.group.scale.set(1, 1, 1);
    targetGroup.add(this.leftCable.group, this.rightCable.group);

    this.plasmaGroup.position.set(0, 0, 0);
    this.plasmaGroup.rotation.set(0, 0, 0);
    this.plasmaGroup.scale.set(1, 1, 1);
    targetGroup.add(this.plasmaGroup);
  }

  public updateSeveredWorldCable(
    side: 'left' | 'right',
    worldStart: THREE.Vector3,
    worldEnd: THREE.Vector3,
    whipMidWorld: THREE.Vector3
  ): void {
    const assembly = side === 'left' ? this.leftCable : this.rightCable;
    // Exact degree elevation from Quadratic Bezier (start, mid, end) to Cubic Bezier
    this.tmpP1.copy(worldStart).lerp(whipMidWorld, 2 / 3);
    this.tmpP2.copy(worldEnd).lerp(whipMidWorld, 2 / 3);
    this.tmpCurve.v0.copy(worldStart);
    this.tmpCurve.v1.copy(this.tmpP1);
    this.tmpCurve.v2.copy(this.tmpP2);
    this.tmpCurve.v3.copy(worldEnd);

    this.updateCableBundleFromCurve(
      assembly,
      0.95,
      performance.now() * 0.0115,
      0.75
    );
  }

  public updateSeveringPlasmaWorld(
    leftWorld: THREE.Vector3,
    rightWorld: THREE.Vector3,
    snapProgress: number
  ): void {
    if (snapProgress >= 1) {
      this.plasmaGroup.visible = false;
      return;
    }

    this.plasmaGroup.visible = true;
    const opacityScale = Math.pow(1 - snapProgress, 1.3);
    const wild = 0.08 * (1.8 + snapProgress * 7.5);
    this.updateVolumetricPlasma(
      leftWorld,
      rightWorld,
      performance.now() * 0.001,
      wild,
      wild * 1.35,
      opacityScale,
      snapProgress * 1.25
    );
  }

  public updateDetachedEngineVisuals(
    side: 'left' | 'right',
    roguePower: number,
    heat: number,
    fanSpinRate: number,
    dt: number,
    elapsedTime: number
  ): void {
    const eng = side === 'left' ? this.leftEngine : this.rightEngine;
    eng.reversePuff.visible = false;
    eng.fanGroup.rotation.z += dt * fanSpinRate;

    const heatFrac = THREE.MathUtils.clamp(heat / 100, 0, 1);
    for (let i = 0; i < eng.heatMaterials.length; i++) {
      const entry = eng.heatMaterials[i];
      entry.mat.color.copy(entry.baseColor).lerp(this.heatColor, heatFrac * 0.72);
      entry.mat.emissive.copy(entry.baseEmissive).lerp(this.heatEmissiveColor, heatFrac * 0.88);
      entry.mat.emissiveIntensity = 1.0 + heatFrac * 2.0;
    }

    const louverHeat = THREE.MathUtils.smoothstep(heatFrac, 0.08, 1.0);
    eng.louverMat.emissive
      .copy(this.louverCoolColor)
      .lerp(this.louverHotEmissive, Math.min(1, louverHeat * 1.15));
    eng.louverMat.emissiveIntensity = louverHeat * 2.0;

    if (roguePower > 0.02) {
      eng.exhaustCore.visible = true;
      eng.exhaustOuter.visible = true;
      const sputter = 0.35 + Math.random() * 1.1;
      const flicker = (0.85 + Math.sin(elapsedTime * 52) * 0.15) * sputter;
      const lenScale = (0.35 + roguePower * 1.4) * flicker;
      const radScale = 0.65 + roguePower * 0.45;
      eng.exhaustCore.scale.set(radScale, radScale, lenScale * 0.85);
      eng.exhaustOuter.scale.set(radScale * 1.15, radScale * 1.15, lenScale);
      const outerColor = eng.exhaustOuterMat.uniforms.uColorOuter.value as THREE.Color;
      outerColor.copy(Math.random() < 0.4 ? this.overloadOuterColor : this.normalOuterColor);
      eng.exhaustOuterMat.uniforms.uTime.value = elapsedTime;
      eng.exhaustCoreMat.uniforms.uTime.value = elapsedTime;
      eng.afterburnerMat.emissiveIntensity = 0.9 + roguePower * 1.2;
    } else {
      eng.exhaustCore.visible = false;
      eng.exhaustOuter.visible = false;
      eng.afterburnerMat.emissiveIntensity = 0.15;
    }
  }

  public getEngineWorldEmitter(side: 'left' | 'right', out: THREE.Vector3): THREE.Vector3 {
    const eng = side === 'left' ? this.leftEngine : this.rightEngine;
    eng.root.updateMatrixWorld(true);
    return eng.emitterWorldDummy.getWorldPosition(out);
  }

  public getCockpitWorldArm(side: 'left' | 'right', out: THREE.Vector3): THREE.Vector3 {
    this.cockpitGroup.updateMatrixWorld(true);
    const dummy = side === 'left' ? this.cockpitLeftArmDummy : this.cockpitRightArmDummy;
    return dummy.getWorldPosition(out);
  }

  public restoreAfterDisassembly(mod: PodModificationId): void {
    if (this.damperLight.parent !== this.podRoot) {
      this.podRoot.add(this.damperLight);
    }
    this.damperLight.position.set(0, -0.5, 0.5);
    this.damperLight.distance = 14;
    this.damperLight.decay = 1.5;
    this.damperLight.intensity = 0;
    this.podRoot.add(this.leftCable.group, this.rightCable.group);
    this.plasmaGroup.visible = true;
    this.plasmaCoreMat.uniforms.uOpacity.value = 0.98;
    this.plasmaHaloMat.uniforms.uOpacity.value = 0.48;
    this.plasmaArc2Mat.uniforms.uOpacity.value = 0.85;
    this.podRoot.add(this.plasmaGroup);
    for (const eng of [this.leftEngine, this.rightEngine]) {
      eng.exhaustCore.visible = false;
      eng.exhaustOuter.visible = false;
      eng.reversePuff.visible = false;
      eng.louverMat.emissiveIntensity = 0;
      eng.afterburnerMat.emissiveIntensity = 0.25;
    }
    this.setModification(mod);
  }
}
