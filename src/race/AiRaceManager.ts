import * as THREE from 'three';
import { PodPhysics } from '../pod/PodPhysics';
import { PodMeshBuilder } from '../pod/PodMeshBuilder';
import { POD_CONFIG } from '../pod/PodConfig';
import type { TrackBuilder } from '../world/TrackBuilder';
import { AiDriver, type AiSkill } from './AiDriver';
import { AiRacingLine } from './AiRacingLine';

/** Loop maps that offer "Race vs AI" (MVP: one map). */
export const AI_RACE_MAP_IDS: ReadonlySet<string> = new Set(['map7_emerald_oasis_loop']);

export function isAiRaceMap(mapId: string): boolean {
  return AI_RACE_MAP_IDS.has(mapId);
}

interface OpponentDef {
  name: string;
  primary: number;
  accent: number;
  skill: AiSkill;
  /** Grid slot: metres ahead of the player's start and lateral offset (m, + = right). */
  gridAhead: number;
  gridLateral: number;
}

const OPPONENTS: OpponentDef[] = [
  {
    name: 'Vex Corran',
    primary: 0xdc2626,
    accent: 0x1f2937,
    skill: { speedScale: 0.92, laneBias: -1.5, lookAheadScale: 1.0, maxThrottle: 0.92 },
    gridAhead: 30,
    gridLateral: 0,
  },
  {
    name: 'Ilsa Marrow',
    primary: 0x16a34a,
    accent: 0xe5e7eb,
    skill: { speedScale: 0.86, laneBias: 1.5, lookAheadScale: 1.08, maxThrottle: 0.84 },
    gridAhead: 15,
    gridLateral: -7,
  },
  {
    name: 'Dusk Teral',
    primary: 0x7c3aed,
    accent: 0xfacc15,
    skill: { speedScale: 0.8, laneBias: 0, lookAheadScale: 1.15, maxThrottle: 0.75 },
    gridAhead: 15,
    gridLateral: 7,
  },
];

/** Collision radius of a pod in the ground plane (m). Engines sit at +-1.35 m. */
const POD_RADIUS = 2.0;
const POD_RESTITUTION = 0.35;
/** Relative closing speed above which a pod contact damages the hull (m/s). */
const CONTACT_DAMAGE_SPEED = 7;
const AI_RESPAWN_DELAY_SEC = 2.0;
/** After a respawn the pod is a ghost for this long, so it cannot be hit or hit anyone. */
const AI_GHOST_SEC = 1.5;
const AI_STUCK_SEC = 3.0;

interface AiRacer {
  def: OpponentDef;
  physics: PodPhysics;
  mesh: PodMeshBuilder;
  driver: AiDriver;
  idx: number;
  /** Distance driven since the start line (m), unwrapped across laps. */
  progress: number;
  finishedMs: number | null;
  wreckTimer: number;
  ghostTimer: number;
  stuckTimer: number;
}

export interface AiRaceStanding {
  name: string;
  isPlayer: boolean;
  finishedMs: number | null;
  /** Metres left to the finish line for racers who have not finished. */
  gapM: number;
  color: string;
}

/**
 * Owns the AI opponents of a "Race vs AI" run: their physics, meshes and drivers, pod-to-pod
 * collisions with the player, and race positions. The player's own pod is still driven by
 * `main.ts`; this class only reads and nudges its physics state.
 */
export class AiRaceManager {
  public readonly line: AiRacingLine;
  private readonly racers: AiRacer[] = [];
  private readonly finishDistance: number;

  private playerIdx = 0;
  private playerProgress = 0;
  private playerFinishedMs: number | null = null;

  private readonly tmpPos = new THREE.Vector3();

  constructor(
    private readonly scene: THREE.Scene,
    public readonly track: TrackBuilder,
    laps: number
  ) {
    this.line = new AiRacingLine(track);
    this.finishDistance = laps * this.line.totalLength;
    for (const def of OPPONENTS) {
      const physics = new PodPhysics();
      const mesh = new PodMeshBuilder();
      mesh.disableDynamicLight();
      mesh.setLivery(def.primary, def.accent);
      mesh.setModification('none');
      this.scene.add(mesh.podRoot);
      this.racers.push({
        def,
        physics,
        mesh,
        driver: new AiDriver(def.skill),
        idx: 0,
        progress: 0,
        finishedMs: null,
        wreckTimer: 0,
        ghostTimer: 0,
        stuckTimer: 0,
      });
    }
  }

  public get opponentCount(): number {
    return this.racers.length;
  }

  /** Places every opponent on the starting grid ahead of the player's start position. */
  public resetGrid(playerStart: THREE.Vector3): void {
    const line = this.line;
    const startIdx = line.nearestIndex(playerStart.x, playerStart.z, 0);
    this.playerIdx = startIdx;
    this.playerProgress = this.unwrapStartDistance(startIdx);
    this.playerFinishedMs = null;

    for (const r of this.racers) {
      const idx = line.indexAtDistance(line.dist[startIdx] + r.def.gridAhead);
      this.placeOnTrack(r, idx, r.def.gridLateral);
      r.progress = this.unwrapStartDistance(idx);
      r.finishedMs = null;
      r.wreckTimer = 0;
      r.ghostTimer = 0;
      r.stuckTimer = 0;
      r.driver.reset();
      r.mesh.podRoot.visible = true;
      r.mesh.update(r.physics.state, 0.016, 0);
    }
  }

  /** Steps every opponent by one fixed physics tick. */
  public step(
    dt: number,
    phase: 'COUNTDOWN' | 'RACING',
    raceTimeMs: number,
    player: PodPhysics
  ): void {
    const line = this.line;
    this.updatePlayerProgress(player);

    for (const r of this.racers) {
      const st = r.physics.state;
      if (r.ghostTimer > 0) r.ghostTimer = Math.max(0, r.ghostTimer - dt);

      if (r.wreckTimer > 0) {
        r.wreckTimer -= dt;
        if (r.wreckTimer <= 0) {
          this.placeOnTrack(r, line.wrap(r.idx + 2), 0);
          r.ghostTimer = AI_GHOST_SEC;
          r.mesh.podRoot.visible = true;
        }
        continue;
      }

      if (phase === 'RACING') {
        r.driver.paceScale = r.finishedMs === null ? this.rubberBand(r) : 0.75;
        r.driver.update(st, line, r.idx, dt);
      } else {
        r.driver.idle();
      }
      r.physics.step(dt, r.driver.input, this.track, true, phase === 'RACING');

      const newIdx = line.nearestIndex(st.pos.x, st.pos.z, r.idx);
      r.progress += line.deltaDistance(r.idx, newIdx);
      r.idx = newIdx;
      if (r.finishedMs === null && phase === 'RACING' && r.progress >= this.finishDistance) {
        r.finishedMs = raceTimeMs;
      }

      if (st.hullIntegrity <= 0) {
        // Opponent wrecks never end the player's race: hide it and respawn on the line.
        r.mesh.podRoot.visible = false;
        r.wreckTimer = AI_RESPAWN_DELAY_SEC;
        continue;
      }

      if (phase === 'RACING' && st.speedMs < 4) {
        r.stuckTimer += dt;
        if (r.stuckTimer > AI_STUCK_SEC) {
          this.placeOnTrack(r, line.wrap(r.idx + 1), 0);
          r.ghostTimer = AI_GHOST_SEC;
        }
      } else {
        r.stuckTimer = 0;
      }
    }

    if (phase === 'RACING') this.updateOvertaking();
  }

  /**
   * Pushes overlapping pods apart and exchanges momentum along the contact normal.
   * Returns nothing; when the player is hit, its telemetry gets an `object_collision`
   * event so the existing sparks / camera shake / impact audio play.
   */
  public resolveCollisions(player: PodPhysics, playerActive: boolean): void {
    const bodies: { st: PodPhysics['state']; isPlayer: boolean }[] = [];
    if (playerActive && player.state.hullIntegrity > 0) {
      bodies.push({ st: player.state, isPlayer: true });
    }
    for (const r of this.racers) {
      if (r.wreckTimer > 0 || r.ghostTimer > 0 || r.physics.state.hullIntegrity <= 0) continue;
      bodies.push({ st: r.physics.state, isPlayer: false });
    }

    const minDist = POD_RADIUS * 2;
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i].st;
        const b = bodies[j].st;
        if (Math.abs(a.pos.y - b.pos.y) > 2.4) continue;
        let nx = b.pos.x - a.pos.x;
        let nz = b.pos.z - a.pos.z;
        const d = Math.hypot(nx, nz);
        if (d >= minDist) continue;
        if (d < 1e-4) {
          nx = 1;
          nz = 0;
        } else {
          nx /= d;
          nz /= d;
        }
        const overlap = minDist - d;
        a.pos.x -= nx * overlap * 0.5;
        a.pos.z -= nz * overlap * 0.5;
        b.pos.x += nx * overlap * 0.5;
        b.pos.z += nz * overlap * 0.5;

        const vRel = (b.vel.x - a.vel.x) * nx + (b.vel.z - a.vel.z) * nz;
        if (vRel >= 0) continue;
        const jImp = (-(1 + POD_RESTITUTION) * vRel) * 0.5;
        a.vel.x -= nx * jImp;
        a.vel.z -= nz * jImp;
        b.vel.x += nx * jImp;
        b.vel.z += nz * jImp;

        const impact = -vRel;
        this.applyContactSpin(a, nx, nz, impact);
        this.applyContactSpin(b, -nx, -nz, impact);

        const dmg =
          impact > CONTACT_DAMAGE_SPEED ? Math.min(12, (impact - CONTACT_DAMAGE_SPEED) * 0.7) : 0;
        for (const body of [bodies[i], bodies[j]]) {
          const st = body.st;
          if (dmg > 0) st.hullIntegrity = Math.max(0, st.hullIntegrity - dmg);
          if (body.isPlayer && impact > 2.5 && st.lastLandingEvent === 'none') {
            const other = body === bodies[i] ? b : a;
            const rightX = Math.cos(st.yaw);
            const rightZ = -Math.sin(st.yaw);
            const side = (other.pos.x - st.pos.x) * rightX + (other.pos.z - st.pos.z) * rightZ;
            st.lastLandingEvent = 'object_collision';
            st.lastLandingDamage = dmg;
            st.lastImpactPan = Math.max(-1, Math.min(1, side / POD_RADIUS));
          }
        }
      }
    }
  }

  /** Interpolates and draws every opponent for this frame. */
  public updateVisuals(alpha: number, dt: number, elapsed: number): void {
    for (const r of this.racers) {
      if (!r.mesh.podRoot.visible) continue;
      const rs = r.physics.updateRenderState(alpha);
      r.mesh.update(rs, dt, elapsed);
    }
  }

  public markPlayerFinished(ms: number): void {
    this.playerFinishedMs = ms;
  }

  /** 1-based race position of the player. */
  public getPlayerPosition(): number {
    return this.getStandings().findIndex((s) => s.isPlayer) + 1;
  }

  public get totalRacers(): number {
    return this.racers.length + 1;
  }

  public getStandings(): AiRaceStanding[] {
    const entries: { name: string; isPlayer: boolean; finishedMs: number | null; progress: number; color: string }[] = [
      {
        name: 'You',
        isPlayer: true,
        finishedMs: this.playerFinishedMs,
        progress: this.playerFinishedMs !== null ? this.finishDistance : this.playerProgress,
        color: '#38bdf8',
      },
    ];
    for (const r of this.racers) {
      entries.push({
        name: r.def.name,
        isPlayer: false,
        finishedMs: r.finishedMs,
        progress: r.finishedMs !== null ? this.finishDistance : r.progress,
        color: `#${r.def.primary.toString(16).padStart(6, '0')}`,
      });
    }
    entries.sort((p, q) => {
      if (p.finishedMs !== null && q.finishedMs !== null) return p.finishedMs - q.finishedMs;
      if (p.finishedMs !== null) return -1;
      if (q.finishedMs !== null) return 1;
      return q.progress - p.progress;
    });
    return entries.map((e) => ({
      name: e.name,
      isPlayer: e.isPlayer,
      finishedMs: e.finishedMs,
      gapM: Math.max(0, this.finishDistance - e.progress),
      color: e.color,
    }));
  }

  public dispose(): void {
    for (const r of this.racers) {
      this.scene.remove(r.mesh.podRoot);
      r.mesh.podRoot.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else mat?.dispose();
      });
    }
    this.racers.length = 0;
  }

  private updatePlayerProgress(player: PodPhysics): void {
    const st = player.state;
    const newIdx = this.line.nearestIndex(st.pos.x, st.pos.z, this.playerIdx);
    this.playerProgress += this.line.deltaDistance(this.playerIdx, newIdx);
    this.playerIdx = newIdx;
  }

  /** Progress at the start: slice distance, or negative if the grid sits behind the line. */
  private unwrapStartDistance(idx: number): number {
    const d = this.line.dist[idx];
    return this.line.isLoop && d > this.line.totalLength * 0.5 ? d - this.line.totalLength : d;
  }

  private placeOnTrack(r: AiRacer, idx: number, lateral: number): void {
    const line = this.line;
    const hw = Math.max(0, line.halfWidth[idx] - 3);
    const lat = Math.max(-hw, Math.min(hw, lateral));
    const next = line.wrap(idx + 2);
    const yaw = Math.atan2(-(line.cx[next] - line.cx[idx]), -(line.cz[next] - line.cz[idx]));
    const ground = this.track.sampleGround(
      line.cx[idx] + line.rx[idx] * lat,
      line.cy[idx] + 20,
      line.cz[idx] + line.rz[idx] * lat
    );
    const groundY = ground.found && Number.isFinite(ground.groundY) ? ground.groundY : line.cy[idx];
    this.tmpPos.set(
      line.cx[idx] + line.rx[idx] * lat,
      groundY + POD_CONFIG.hoverHeight,
      line.cz[idx] + line.rz[idx] * lat
    );
    r.physics.resetToPose(this.tmpPos, yaw, 0);
    r.physics.updateRenderState(1);
    r.idx = idx;
    r.stuckTimer = 0;
    r.driver.reset();
  }

  /** Mild catch-up: opponents far ahead ease off a little, opponents far behind push a little. */
  private rubberBand(r: AiRacer): number {
    const gap = r.progress - this.playerProgress;
    if (gap > 120) return Math.max(0.94, 1 - (gap - 120) / 4000);
    if (gap < -120) return Math.min(1.04, 1 + (-gap - 120) / 4000);
    return 1;
  }

  /** Steer around a slower pod just ahead by shifting to the side with more room. */
  private updateOvertaking(): void {
    const line = this.line;
    const others: { progress: number; lat: number; speed: number }[] = [];
    const pst = this.playerAsOther();
    if (pst) others.push(pst);
    for (const r of this.racers) {
      if (r.wreckTimer > 0 || r.ghostTimer > 0) continue;
      const st = r.physics.state;
      others.push({ progress: r.progress, lat: line.lateralOf(r.idx, st.pos.x, st.pos.z), speed: st.speedMs });
    }

    for (const r of this.racers) {
      if (r.wreckTimer > 0) continue;
      const st = r.physics.state;
      const myLat = line.lateralOf(r.idx, st.pos.x, st.pos.z);
      let blocker: { progress: number; lat: number; speed: number } | null = null;
      let bestGap = Infinity;
      for (const o of others) {
        const gap = o.progress - r.progress;
        if (gap <= 0.5 || gap > 26) continue;
        if (Math.abs(o.lat - myLat) > 4.5) continue;
        if (o.speed > st.speedMs + 3) continue;
        if (gap < bestGap) {
          bestGap = gap;
          blocker = o;
        }
      }
      if (!blocker) {
        r.driver.desiredShift = 0;
        continue;
      }
      const hw = line.halfWidth[r.idx];
      const roomRight = hw - blocker.lat;
      const roomLeft = hw + blocker.lat;
      const side = roomRight >= roomLeft ? 1 : -1;
      const base = line.offset[r.idx] + r.def.skill.laneBias;
      r.driver.desiredShift = blocker.lat + side * 5.2 - base;
    }
  }

  private playerAsOther(): { progress: number; lat: number; speed: number } | null {
    return this.lastPlayerState
      ? {
          progress: this.playerProgress,
          lat: this.line.lateralOf(this.playerIdx, this.lastPlayerState.pos.x, this.lastPlayerState.pos.z),
          speed: this.lastPlayerState.speedMs,
        }
      : null;
  }

  private lastPlayerState: PodPhysics['state'] | null = null;

  /** Remembers the player's physics state for overtaking decisions. */
  public bindPlayer(player: PodPhysics): void {
    this.lastPlayerState = player.state;
  }

  private applyContactSpin(
    st: PodPhysics['state'],
    nx: number,
    nz: number,
    impact: number
  ): void {
    // Hit on the right side (+right) spins the pod left (+yaw) and vice versa.
    const rightX = Math.cos(st.yaw);
    const rightZ = -Math.sin(st.yaw);
    const side = nx * rightX + nz * rightZ;
    st.omegaYaw += side * Math.min(1.6, impact * 0.09);
  }
}
