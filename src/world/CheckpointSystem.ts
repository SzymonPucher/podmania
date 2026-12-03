import * as THREE from 'three';
import type { MapBiome } from '../types';
import { BIOME_PALETTES, getStoneGateTextures } from './BiomeTextures';
import type { CheckpointMarkerData, TrackBuilder } from './TrackBuilder';

interface GateVisual {
  data: CheckpointMarkerData;
  stripMesh: THREE.Mesh;
}

export interface CheckpointSnapshot {
  pos: THREE.Vector3;
  yaw: number;
  pitch: number;
  modTankSec: number;
}

export class CheckpointSystem {
  public readonly group = new THREE.Group();
  public readonly totalCheckpoints: number;
  public readonly totalLaps: number;
  public readonly isLoop: boolean;

  private readonly gates: GateVisual[] = [];
  private readonly disposableGeos: THREE.BufferGeometry[] = [];
  private readonly disposableMats: THREE.Material[] = [];
  private readonly activeGateMat: THREE.MeshStandardMaterial;
  private readonly inactiveGateMat: THREE.MeshStandardMaterial;
  private readonly finishGateMat: THREE.MeshStandardMaterial;

  private nextCpIndex = 0;
  private currentLap = 1;
  private splitsMs: number[] = [];
  private lastSnapshot: CheckpointSnapshot;
  private prevPodPos = new THREE.Vector3();

  constructor(
    track: TrackBuilder,
    totalLaps = 1,
    isLoop = false,
    biome: MapBiome = 'desert'
  ) {
    this.totalCheckpoints = track.checkpoints.filter((c) => !c.isFinish).length;
    this.totalLaps = Math.max(1, totalLaps);
    this.isLoop = isLoop;

    const start = track.startSlice;
    const startYaw = Math.atan2(-start.tangent.x, -start.tangent.z);
    this.lastSnapshot = {
      pos: new THREE.Vector3(start.center.x, start.center.y + 1.85, start.center.z),
      yaw: startYaw,
      pitch: 0,
      modTankSec: 0,
    };

    const pal = BIOME_PALETTES[biome] ?? BIOME_PALETTES.desert;
    this.activeGateMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 2.0,
      roughness: 0.2,
    });
    this.inactiveGateMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      emissive: 0x0f172a,
      emissiveIntensity: 0.45,
      roughness: 0.4,
    });
    this.finishGateMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.9,
      roughness: 0.2,
    });
    this.disposableMats.push(this.activeGateMat, this.inactiveGateMat, this.finishGateMat);

    const stoneMatrices: THREE.Matrix4[] = [];
    const stoneColors: THREE.Color[] = [];
    const stonePalette = [
      new THREE.Color(pal.sandstone),
      new THREE.Color(pal.terra).lerp(new THREE.Color(pal.sandstone), 0.45),
      new THREE.Color(pal.rim),
    ];
    const dummy = new THREE.Object3D();

    // Start gate pillars (on open tracks; closed loops share the Start/Finish gate at u=0)
    if (!this.isLoop) {
      this.appendPillarStoneInstances(
        start.center,
        start.tangent,
        start.canyonWidth,
        stonePalette,
        stoneMatrices,
        stoneColors,
        dummy
      );
      const startStrips = this.createGateEnergyStripMesh(
        start.center,
        start.tangent,
        start.canyonWidth,
        this.finishGateMat
      );
      this.group.add(startStrips);
    }

    // Checkpoints + Finish/Lap gate pillars
    for (let i = 0; i < track.checkpoints.length; i++) {
      const cp = track.checkpoints[i];
      this.appendPillarStoneInstances(
        cp.position,
        cp.tangent,
        cp.canyonWidth,
        stonePalette,
        stoneMatrices,
        stoneColors,
        dummy
      );
      const stripMat = cp.isFinish
        ? this.finishGateMat
        : i === 0
          ? this.activeGateMat
          : this.inactiveGateMat;
      const stripMesh = this.createGateEnergyStripMesh(
        cp.position,
        cp.tangent,
        cp.canyonWidth,
        stripMat
      );
      this.group.add(stripMesh);
      this.gates.push({ data: cp, stripMesh });
    }

    if (stoneMatrices.length > 0) {
      const unitBox = new THREE.BoxGeometry(1, 1, 1);
      this.disposableGeos.push(unitBox);

      const stoneTex = getStoneGateTextures();
      const stoneMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: stoneTex.map,
        roughnessMap: stoneTex.roughnessMap,
        bumpMap: stoneTex.bumpMap,
        bumpScale: 0.35,
        roughness: 0.9,
        metalness: biome === 'skyway' || biome === 'starlight' ? 0.22 : 0.05,
      });
      this.disposableMats.push(stoneMat);

      const im = new THREE.InstancedMesh(unitBox, stoneMat, stoneMatrices.length);
      for (let i = 0; i < stoneMatrices.length; i++) {
        im.setMatrixAt(i, stoneMatrices[i]);
        im.setColorAt(i, stoneColors[i]);
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) {
        im.instanceColor.needsUpdate = true;
      }
      im.frustumCulled = false;
      im.matrixAutoUpdate = false;
      im.castShadow = true;
      im.receiveShadow = true;
      this.group.add(im);
    }
  }

  public reset(startPos: THREE.Vector3, startYaw: number, modTankSec = 0): void {
    this.nextCpIndex = 0;
    this.currentLap = 1;
    this.splitsMs = [];
    this.lastSnapshot = {
      pos: startPos.clone(),
      yaw: startYaw,
      pitch: 0,
      modTankSec,
    };
    this.prevPodPos.copy(startPos);
    this.syncGateHighlightMaterials();
  }

  public getSnapshot(): CheckpointSnapshot {
    return {
      pos: this.lastSnapshot.pos.clone(),
      yaw: this.lastSnapshot.yaw,
      pitch: this.lastSnapshot.pitch,
      modTankSec: this.lastSnapshot.modTankSec,
    };
  }

  public getCurrentCpNumber(): number {
    return Math.min(this.nextCpIndex, this.totalCheckpoints);
  }

  public getCurrentLap(): number {
    return this.currentLap;
  }

  public getSplits(): number[] {
    return this.splitsMs;
  }

  public updateVisuals(elapsedTime: number): void {
    const pulse = 1.65 + 0.65 * Math.sin(elapsedTime * 4.5);
    this.activeGateMat.emissiveIntensity = pulse;
    this.finishGateMat.emissiveIntensity = 1.55 + 0.45 * Math.sin(elapsedTime * 3.0);
  }

  public syncPrevPos(podPos: THREE.Vector3): void {
    this.prevPodPos.copy(podPos);
  }

  public update(
    podPos: THREE.Vector3,
    raceTimeMs: number,
    modTankSec = 0,
    prevRaceTimeMs?: number
  ): {
    crossedCp: number | null;
    completedLap: number | null;
    splitIndex: number | null;
    finished: boolean;
    splitTimeMs: number | null;
  } {
    const activeGate = this.gates[this.nextCpIndex];
    if (!activeGate) {
      this.prevPodPos.copy(podPos);
      return {
        crossedCp: null,
        completedLap: null,
        splitIndex: null,
        finished: false,
        splitTimeMs: null,
      };
    }

    const cp = activeGate.data;
    const prevDot =
      (this.prevPodPos.x - cp.position.x) * cp.tangent.x +
      (this.prevPodPos.z - cp.position.z) * cp.tangent.z;
    const currDot =
      (podPos.x - cp.position.x) * cp.tangent.x +
      (podPos.z - cp.position.z) * cp.tangent.z;

    const lateralSq =
      (podPos.x - cp.position.x) * (podPos.x - cp.position.x) +
      (podPos.z - cp.position.z) * (podPos.z - cp.position.z);
    const maxRadius = cp.canyonWidth * 0.78;

    this.prevPodPos.copy(podPos);

    if (prevDot <= 0 && currDot > 0 && lateralSq <= maxRadius * maxRadius) {
      const denom = currDot - prevDot;
      const alpha = denom > 1e-6 ? Math.max(0, Math.min(1, -prevDot / denom)) : 1;
      const exactTimeMs =
        prevRaceTimeMs !== undefined
          ? prevRaceTimeMs + (raceTimeMs - prevRaceTimeMs) * alpha
          : raceTimeMs;
      this.splitsMs.push(exactTimeMs);
      const splitIndex = this.splitsMs.length;

      if (cp.isFinish) {
        if (this.currentLap < this.totalLaps) {
          const completedLap = this.currentLap;
          this.currentLap++;
          const yaw = Math.atan2(-cp.tangent.x, -cp.tangent.z);
          this.lastSnapshot = {
            pos: new THREE.Vector3(cp.position.x, cp.position.y + 1.9, cp.position.z),
            yaw,
            pitch: 0,
            modTankSec,
          };
          this.nextCpIndex = 0;
          this.syncGateHighlightMaterials();
          return {
            crossedCp: null,
            completedLap,
            splitIndex,
            finished: false,
            splitTimeMs: exactTimeMs,
          };
        }
        return {
          crossedCp: null,
          completedLap: this.currentLap,
          splitIndex,
          finished: true,
          splitTimeMs: exactTimeMs,
        };
      }

      const cpNum = cp.index;
      const yaw = Math.atan2(-cp.tangent.x, -cp.tangent.z);
      this.lastSnapshot = {
        pos: new THREE.Vector3(cp.position.x, cp.position.y + 1.9, cp.position.z),
        yaw,
        pitch: 0,
        modTankSec,
      };
      this.nextCpIndex++;
      this.syncGateHighlightMaterials();
      return {
        crossedCp: cpNum,
        completedLap: null,
        splitIndex,
        finished: false,
        splitTimeMs: exactTimeMs,
      };
    }

    return {
      crossedCp: null,
      completedLap: null,
      splitIndex: null,
      finished: false,
      splitTimeMs: null,
    };
  }

  public dispose(): void {
    // Textures from getStoneGateTextures() are cached and shared across maps; keep them alive.
    for (let i = 0; i < this.disposableGeos.length; i++) {
      this.disposableGeos[i].dispose();
    }
    this.disposableGeos.length = 0;
    for (let i = 0; i < this.disposableMats.length; i++) {
      this.disposableMats[i].dispose();
    }
    this.disposableMats.length = 0;
  }

  private syncGateHighlightMaterials(): void {
    for (let i = 0; i < this.gates.length; i++) {
      const g = this.gates[i];
      if (g.data.isFinish) {
        g.stripMesh.material = this.finishGateMat;
      } else if (i === this.nextCpIndex) {
        g.stripMesh.material = this.activeGateMat;
      } else {
        g.stripMesh.material = this.inactiveGateMat;
      }
    }
  }

  private appendPillarStoneInstances(
    pos: THREE.Vector3,
    tangent: THREE.Vector3,
    width: number,
    stonePalette: THREE.Color[],
    matricesOut: THREE.Matrix4[],
    colorsOut: THREE.Color[],
    dummy: THREE.Object3D
  ): void {
    const yaw = Math.atan2(-tangent.x, -tangent.z);
    const parentMat = new THREE.Matrix4().makeRotationY(yaw).setPosition(pos);
    const localMat = new THREE.Matrix4();

    const hw = width * 0.48;
    const pillarH = 12.4;
    const blockT = 1.5; // Keep exact column width of the original arches
    const depth = 2.0;

    const pushStone = (
      x: number,
      y: number,
      z: number,
      sx: number,
      sy: number,
      sz: number,
      color: THREE.Color
    ) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      localMat.copy(parentMat).multiply(dummy.matrix);
      matricesOut.push(localMat.clone());
      colorsOut.push(color);
    };

    const rows = 10;
    const rowH = pillarH / rows;
    for (const s of [-1, 1]) {
      const px = s * hw;

      // Grounded plinth anchored into banked/sloped terrain
      pushStone(px, -0.35, 0, blockT, 1.3, depth * 1.14, stonePalette[2]);

      // Stacked stone column courses
      for (let r = 0; r < rows; r++) {
        // Leave a recessed neck on the second-to-top course for the glowing beacon collar
        const isLanternNeck = r === rows - 2;
        const courseWidth = isLanternNeck ? blockT * 0.78 : blockT;
        const courseDepth = isLanternNeck ? depth * 0.8 : depth;
        const masonryJitter = isLanternNeck ? 0 : (r % 2 ? 0.04 : -0.04);
        pushStone(
          px + masonryJitter,
          rowH * (r + 0.5),
          0,
          courseWidth,
          rowH * 0.96,
          courseDepth,
          stonePalette[(r + (s > 0 ? 1 : 0)) % 3]
        );
      }

      // Sculpted cornice & stepped obelisk cap (never wider than blockT)
      pushStone(px, pillarH + 0.24, 0, blockT, 0.46, depth * 1.12, stonePalette[2]);
      pushStone(px, pillarH + 0.72, 0, blockT * 0.82, 0.52, depth * 0.82, stonePalette[1]);
      pushStone(px, pillarH + 1.24, 0, blockT * 0.52, 0.56, depth * 0.52, stonePalette[0]);
    }
  }

  private createGateEnergyStripMesh(
    pos: THREE.Vector3,
    tangent: THREE.Vector3,
    width: number,
    mat: THREE.Material
  ): THREE.Mesh {
    const hw = width * 0.48;
    const pillarH = 12.4;
    const blockT = 1.5;
    const depth = 2.0;
    const innerX = hw - blockT * 0.5 - 0.07;
    const lanternY = pillarH - (pillarH / 10) * 1.5;

    const positions: number[] = [];
    const normals: number[] = [];
    const indices: number[] = [];

    const pushBox = (cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, rotZ = 0) => {
      const base = new THREE.BoxGeometry(sx, sy, sz);
      if (rotZ !== 0) base.rotateZ(rotZ);
      base.translate(cx, cy, cz);
      const pAttr = base.getAttribute('position') as THREE.BufferAttribute;
      const nAttr = base.getAttribute('normal') as THREE.BufferAttribute;
      const idxAttr = base.getIndex()!;
      const vOffset = positions.length / 3;
      for (let i = 0; i < pAttr.count; i++) {
        positions.push(pAttr.getX(i), pAttr.getY(i), pAttr.getZ(i));
        normals.push(nAttr.getX(i), nAttr.getY(i), nAttr.getZ(i));
      }
      for (let i = 0; i < idxAttr.count; i++) {
        indices.push(vOffset + idxAttr.getX(i));
      }
      base.dispose();
    };

    for (const s of [-1, 1]) {
      const px = s * hw;
      // Full-height inner corridor beacon bar
      pushBox(s * innerX, pillarH * 0.47, 0, 0.22, pillarH * 0.86, 0.55);
      // Front & rear vertical sightline strips for high-speed readability
      pushBox(px, pillarH * 0.47, depth * 0.5 + 0.06, 0.34, pillarH * 0.82, 0.14);
      pushBox(px, pillarH * 0.47, -(depth * 0.5 + 0.06), 0.34, pillarH * 0.82, 0.14);
      // Recessed upper beacon lantern collar wrapping around the pillar neck
      pushBox(px, lanternY, 0, blockT * 0.96, 0.72, depth * 0.96);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setIndex(indices);
    geo.computeBoundingSphere();
    this.disposableGeos.push(geo);

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pos);
    mesh.rotation.y = Math.atan2(-tangent.x, -tangent.z);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    return mesh;
  }
}
