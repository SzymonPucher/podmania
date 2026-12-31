import * as THREE from 'three';
import type { MapBiome, TrackFeature } from '../types';
import { BIOME_PALETTES, getStoneGateTextures } from './BiomeTextures';
import type { TrackBuilder } from './TrackBuilder';
import type { CheckpointMarkerData } from './track/trackTypes';

export interface CheckpointSnapshot {
  pos: THREE.Vector3;
  yaw: number;
  pitch: number;
  modTankSec: number;
}

export class CheckpointSystem {
  public readonly group = new THREE.Group();
  public readonly totalCheckpoints: number;
  public readonly isLoop: boolean;
  private lapCount: number;

  private readonly gates: CheckpointMarkerData[] = [];
  private readonly disposableGeos: THREE.BufferGeometry[] = [];
  private readonly disposableMats: THREE.Material[] = [];

  private nextCpIndex = 0;
  private currentLap = 1;
  private splitsMs: number[] = [];
  private lastSnapshot: CheckpointSnapshot;
  private startPose: { pos: THREE.Vector3; yaw: number };
  private prevPodPos = new THREE.Vector3();

  constructor(
    track: TrackBuilder,
    totalLaps = 1,
    isLoop = false,
    biome: MapBiome = 'desert'
  ) {
    this.totalCheckpoints = track.checkpoints.filter((c) => !c.isFinish).length;
    this.lapCount = Math.max(1, totalLaps);
    this.isLoop = isLoop;

    const start = track.startSlice;
    const startYaw = Math.atan2(-start.tangent.x, -start.tangent.z);
    const startPos = new THREE.Vector3(start.center.x, start.center.y + 1.85, start.center.z);
    this.startPose = { pos: startPos.clone(), yaw: startYaw };
    this.lastSnapshot = {
      pos: startPos,
      yaw: startYaw,
      pitch: 0,
      modTankSec: 0,
    };

    // The sculpted landscape places its own gate lights on the banked floor.
    if (track.landscape) {
      this.gates.push(...track.checkpoints);
      return;
    }

    const pal = BIOME_PALETTES[biome] ?? BIOME_PALETTES.desert;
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
      this.gates.push(cp);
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

  public get totalLaps(): number {
    return this.lapCount;
  }

  /** Overrides the map's lap count (AI races pick their own). Call before `reset`. */
  public setTotalLaps(laps: number): void {
    this.lapCount = this.isLoop ? Math.max(1, Math.round(laps)) : 1;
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
  }

  public getSnapshot(): CheckpointSnapshot {
    return {
      pos: this.lastSnapshot.pos.clone(),
      yaw: this.lastSnapshot.yaw,
      pitch: this.lastSnapshot.pitch,
      modTankSec: this.lastSnapshot.modTankSec,
    };
  }

  public setLastSnapshotTank(modTankSec: number): void {
    this.lastSnapshot.modTankSec = modTankSec;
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

  public getCheckpoints(): { index: number; name: string; feature?: TrackFeature; isFinish: boolean }[] {
    return this.gates.map((g, i) => ({
      index: i,
      name: g.name ?? (g.isFinish ? 'Finish' : `Checkpoint ${g.index}`),
      feature: g.feature,
      isFinish: g.isFinish,
    }));
  }

  public findCheckpointIndexForFeature(featParam: string | null | undefined): number | null {
    if (!featParam) return null;
    const norm = featParam.trim().toLowerCase();
    if (!norm) return null;
    for (let i = 0; i < this.gates.length; i++) {
      const g = this.gates[i];
      if (g.isFinish) continue;
      if (g.feature?.toLowerCase() === norm) return i;
      if (g.name) {
        const nameLower = g.name.toLowerCase();
        if (nameLower === norm || nameLower.replace(/[\s-]+/g, '_') === norm) {
          return i;
        }
      }
    }
    return null;
  }

  public teleportTo(gateIndex: number, modTankSec = 0): CheckpointSnapshot | null {
    if (gateIndex === -1) {
      this.nextCpIndex = 0;
      this.lastSnapshot = {
        pos: this.startPose.pos.clone(),
        yaw: this.startPose.yaw,
        pitch: 0,
        modTankSec,
      };
      this.prevPodPos.copy(this.lastSnapshot.pos);
      return this.getSnapshot();
    }
    const cp = this.gates[gateIndex];
    if (!cp) return null;
    const yaw = Math.atan2(-cp.tangent.x, -cp.tangent.z);
    this.lastSnapshot = {
      pos: new THREE.Vector3(cp.position.x, cp.position.y + 1.9, cp.position.z),
      yaw,
      pitch: 0,
      modTankSec,
    };
    this.nextCpIndex = Math.min(gateIndex + 1, this.gates.length - 1);
    this.prevPodPos.copy(this.lastSnapshot.pos);
    return this.getSnapshot();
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
    const cp = this.gates[this.nextCpIndex];
    if (!cp) {
      this.prevPodPos.copy(podPos);
      return {
        crossedCp: null,
        completedLap: null,
        splitIndex: null,
        finished: false,
        splitTimeMs: null,
      };
    }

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
        const masonryJitter = r % 2 ? 0.04 : -0.04;
        pushStone(
          px + masonryJitter,
          rowH * (r + 0.5),
          0,
          blockT,
          rowH * 0.96,
          depth,
          stonePalette[(r + (s > 0 ? 1 : 0)) % 3]
        );
      }

      // Sculpted cornice & stepped obelisk cap (never wider than blockT)
      pushStone(px, pillarH + 0.24, 0, blockT, 0.46, depth * 1.12, stonePalette[2]);
      pushStone(px, pillarH + 0.72, 0, blockT * 0.82, 0.52, depth * 0.82, stonePalette[1]);
      pushStone(px, pillarH + 1.24, 0, blockT * 0.52, 0.56, depth * 0.52, stonePalette[0]);
    }
  }
}
