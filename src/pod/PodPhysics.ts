import * as THREE from 'three';
import type {
  EngineMotionOffset,
  InputSnapshot,
  PodModificationId,
  PodTelemetry,
  WreckCause,
  WreckImpactInfo,
} from '../types';
import type { TrackBuilder } from '../world/TrackBuilder';
import {
  getCraterCrossingRadial,
  getCrosswindAccel,
  getWideOpenSurface,
  isGlideValleyFloor,
  isHelixDeck,
  isWideOpenFeature,
  MAGMA_WALL_HEAT_RANGE_M,
} from '../world/track/featureShapes';
import {
  ASYM_FORK_DIVIDER_X,
  getIonConduitCenter,
  getLunarCraterSample,
  getThermalStreamCenter,
  ION_CONDUIT_HALF_WIDTH,
  THERMAL_STREAM_HALF_WIDTH,
} from '../world/track/surfaceLanes';
import { clearWash, type ExhaustWash } from '../race/ExhaustWash';
import { getHullPerformanceScale, getModificationById, POD_CONFIG } from './PodConfig';
import { getFixedSurface } from './surfaceTable';

export interface PhysicsStateSnapshot {
  pos: THREE.Vector3;
  yaw: number;
  pitch: number;
}

/**
 * Optional physical hardware tweaks on a pod (used by campaign Paddock Plays on rival pods).
 * Every multiplier defaults to 1.0 so untouched pods and player pods behave identically.
 */
export interface PodCondition {
  /** Multiplier on engine heat buildup (> 1 = clogged cooling louvers). */
  heatRateMult?: number;
  /** Multiplier on passive engine cooling (< 1 = restricted vents). */
  coolRateMult?: number;
  /** Multiplier on active cryo-coolant cooling rate (< 1 = warm/diluted coolant). */
  coolantEffMult?: number;
  /** Multiplier on max nitro/coolant tank duration (< 1 = leaky/crimped valve). */
  tankCapFrac?: number;
  /** Multiplier on acceleration & top speed (< 1 = hidden ballast / iced fins). */
  weightScale?: number;
}

/** Exhaust wash: seconds for a pod to feel a jet it flies into or out of. */
const WASH_RESPONSE_SEC = 0.12;
/** Yaw acceleration of full buffeting (rad/s^2): the nose wanders about 1.5 degrees either way. */
const WASH_YAW_ACCEL = 1.8;

export class PodPhysics {
  public readonly state: PodTelemetry;
  public readonly renderState: PodTelemetry;
  public readonly lastWreckInfo: WreckImpactInfo;
  /** Exhaust of a pod just ahead, as felt right now (AI races; always zero in time trials). */
  public readonly wash: ExhaustWash = { buffet: 0, heatPerSec: 0, powerLoss: 0 };
  /** What `wash` settles toward; set every tick by the race manager. */
  public readonly washTarget: ExhaustWash = { buffet: 0, heatPerSec: 0, powerLoss: 0 };
  private washPhase = 0;

  private modification: PodModificationId = 'none';
  private condition: PodCondition = {};
  private rollVel = 0;
  private pitchVel = 0;
  private cockpitLatVel = 0;
  private cockpitYawVel = 0;
  private cockpitRollVel = 0;
  private cockpitVertVel = 0;
  private cockpitPitchVel = 0;
  private cockpitLongVel = 0;
  private prevOmegaYaw = 0;
  private prevVelY = 0;
  private prevPitch = 0;
  private prevFwdSpeed = 0;
  private prevLatSpeed = 0;
  private prevPLeft = 0;
  private prevPRight = 0;
  private readonly engineLeftVel: EngineMotionOffset = {
    x: 0,
    y: 0,
    z: 0,
    pitch: 0,
    yaw: 0,
    roll: 0,
  };
  private readonly engineRightVel: EngineMotionOffset = {
    x: 0,
    y: 0,
    z: 0,
    pitch: 0,
    yaw: 0,
    roll: 0,
  };

  // Per-jump sequence tracking
  private flareWindowPeakMinThrust = 0;
  private peakAirImpactSpeed = 0;
  private ignitionStartedInFlareWindow = false;

  // Wall collision cooldown & post-bounce grace timers
  private wallBounceCooldown = 0;
  private wallGripGraceTimer = 0;
  private wallSlideFxCooldown = 0;

  private readonly tmpForward = new THREE.Vector3();
  private readonly tmpRight = new THREE.Vector3();
  private readonly tmpNormal = new THREE.Vector3(0, 1, 0);
  private readonly preStepPos = new THREE.Vector3();
  private readonly preStepVel = new THREE.Vector3();
  private readonly preWallVel = new THREE.Vector3();
  private readonly wreckNormal = new THREE.Vector3(0, 1, 0);

  // Previous-step visual pose for fixed-timestep render interpolation (zero-allocation)
  private readonly prevRenderPos = new THREE.Vector3();
  private prevRenderYaw = 0;
  private prevRenderPitch = 0;
  private prevRenderRoll = 0;
  private prevRenderCockpitYaw = 0;
  private prevRenderCockpitRoll = 0;
  private prevRenderCockpitVert = 0;
  private prevRenderCockpitLat = 0;
  private prevRenderCockpitPitch = 0;
  private prevRenderCockpitLong = 0;
  private readonly prevRenderEngineLeft: EngineMotionOffset = {
    x: 0,
    y: 0,
    z: 0,
    pitch: 0,
    yaw: 0,
    roll: 0,
  };
  private readonly prevRenderEngineRight: EngineMotionOffset = {
    x: 0,
    y: 0,
    z: 0,
    pitch: 0,
    yaw: 0,
    roll: 0,
  };

  constructor() {
    this.lastWreckInfo = {
      cause: 'ground_impact',
      preImpactVel: new THREE.Vector3(),
      impactNormal: new THREE.Vector3(0, 1, 0),
      impactSpeed: 0,
      omegaYaw: 0,
      pitchVel: 0,
      rollVel: 0,
      overheatedLeft: false,
      overheatedRight: false,
      pLeftAtWreck: 0,
      pRightAtWreck: 0,
    };
    this.state = {
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      yaw: 0,
      pitch: 0,
      roll: 0,
      omegaYaw: 0,
      pLeft: 0,
      pRight: 0,
      heatLeft: 0,
      heatRight: 0,
      overheatedLeft: false,
      overheatedRight: false,
      speedMs: 0,
      speedKmh: 0,
      groundHeight: 0,
      clearance: POD_CONFIG.hoverHeight,
      isGrounded: true,
      airTime: 0,
      enginesOffTime: 0,
      coastReady: false,
      landingBoost: 0,
      airborneOverload: false,
      timeToImpact: Infinity,
      hullIntegrity: 100,
      cockpitYawOffset: 0,
      cockpitRollOffset: 0,
      cockpitVertOffset: 0,
      cockpitLatOffset: 0,
      cockpitPitchOffset: 0,
      cockpitLongOffset: 0,
      cockpitLatVel: 0,
      cockpitVertVel: 0,
      engineLeftOffset: { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0 },
      engineRightOffset: { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0 },
      lastLandingEvent: 'none',
      lastLandingDamage: 0,
      lastLandingBoostKmh: 0,
      lastOverheatDamage: 0,
      lastImpactPan: 0,
      modification: 'none',
      modTankSec: 0,
      modTankMaxSec: 0,
      nitroActive: false,
      coolantActive: false,
    };
    this.renderState = {
      ...this.state,
      pos: this.state.pos.clone(),
      vel: this.state.vel.clone(),
      engineLeftOffset: { ...this.state.engineLeftOffset },
      engineRightOffset: { ...this.state.engineRightOffset },
    };
  }

  public setModification(mod: PodModificationId): void {
    this.modification = mod;
    const def = getModificationById(mod);
    const cap = this.condition.tankCapFrac ?? 1;
    this.state.modification = mod;
    this.state.modTankMaxSec = def.tankSeconds * cap;
    this.state.modTankSec = this.state.modTankMaxSec;
    this.state.nitroActive = false;
    this.state.coolantActive = false;
  }

  public setCondition(cond?: PodCondition): void {
    this.condition = cond ? { ...cond } : {};
    const def = getModificationById(this.modification);
    const cap = this.condition.tankCapFrac ?? 1;
    this.state.modTankMaxSec = def.tankSeconds * cap;
    this.state.modTankSec = Math.min(this.state.modTankSec, this.state.modTankMaxSec);
  }

  public getCondition(): Readonly<PodCondition> {
    return this.condition;
  }

  public getModification(): PodModificationId {
    return this.modification;
  }

  public resetToPose(
    pos: THREE.Vector3,
    yaw: number,
    pitch = 0,
    tankRemaining?: number
  ): void {
    const s = this.state;
    const modDef = getModificationById(this.modification);
    const tankMax = modDef.tankSeconds * (this.condition.tankCapFrac ?? 1);
    s.pos.copy(pos);
    s.vel.set(0, 0, 0);
    s.yaw = yaw;
    s.pitch = pitch;
    s.roll = 0;
    s.omegaYaw = 0;
    s.pLeft = 0;
    s.pRight = 0;
    s.heatLeft = 0;
    s.heatRight = 0;
    s.overheatedLeft = false;
    s.overheatedRight = false;
    s.speedMs = 0;
    s.speedKmh = 0;
    s.groundHeight = pos.y - POD_CONFIG.hoverHeight;
    s.clearance = POD_CONFIG.hoverHeight;
    s.isGrounded = true;
    s.airTime = 0;
    s.enginesOffTime = 0;
    s.coastReady = false;
    s.landingBoost = 0;
    s.airborneOverload = false;
    s.timeToImpact = Infinity;
    s.hullIntegrity = 100;
    s.cockpitYawOffset = 0;
    s.cockpitRollOffset = 0;
    s.cockpitVertOffset = 0;
    s.cockpitLatOffset = 0;
    s.cockpitPitchOffset = 0;
    s.cockpitLongOffset = 0;
    s.cockpitLatVel = 0;
    s.cockpitVertVel = 0;
    this.resetEngineMotion(s.engineLeftOffset);
    this.resetEngineMotion(s.engineRightOffset);
    this.resetEngineMotion(this.engineLeftVel);
    this.resetEngineMotion(this.engineRightVel);
    s.lastLandingEvent = 'none';
    s.lastLandingDamage = 0;
    s.lastLandingBoostKmh = 0;
    s.lastOverheatDamage = 0;
    s.lastImpactPan = 0;
    s.modification = this.modification;
    s.modTankMaxSec = tankMax;
    s.modTankSec =
      tankRemaining !== undefined
        ? THREE.MathUtils.clamp(tankRemaining, 0, tankMax)
        : tankMax;
    s.nitroActive = false;
    s.coolantActive = false;

    this.rollVel = 0;
    this.pitchVel = 0;
    this.cockpitLatVel = 0;
    this.cockpitYawVel = 0;
    this.cockpitRollVel = 0;
    this.cockpitVertVel = 0;
    this.cockpitPitchVel = 0;
    this.cockpitLongVel = 0;
    this.prevOmegaYaw = 0;
    this.prevVelY = 0;
    this.prevPitch = pitch;
    this.prevFwdSpeed = 0;
    this.prevLatSpeed = 0;
    this.prevPLeft = 0;
    this.prevPRight = 0;

    this.flareWindowPeakMinThrust = 0;
    this.peakAirImpactSpeed = 0;
    this.ignitionStartedInFlareWindow = false;

    this.wallBounceCooldown = 0;
    this.wallGripGraceTimer = 0;
    this.wallSlideFxCooldown = 0;

    this.clearExhaustWash();
    this.washPhase = 0;

    this.capturePrevRenderPose();
    this.updateRenderState(1);
  }

  public clearExhaustWash(): void {
    clearWash(this.wash);
    clearWash(this.washTarget);
  }

  /** Eases the felt wash toward its target; returns false (and stays exactly zero) in clean air. */
  private updateExhaustWash(dt: number): boolean {
    const w = this.wash;
    const t = this.washTarget;
    if (t.buffet === 0 && w.buffet === 0) return false;
    const k = 1 - Math.exp(-dt / WASH_RESPONSE_SEC);
    w.buffet += (t.buffet - w.buffet) * k;
    w.heatPerSec += (t.heatPerSec - w.heatPerSec) * k;
    w.powerLoss += (t.powerLoss - w.powerLoss) * k;
    if (t.buffet === 0 && w.buffet < 0.002) {
      clearWash(w);
      return false;
    }
    this.washPhase += dt;
    return true;
  }

  private capturePrevRenderPose(): void {
    const s = this.state;
    this.prevRenderPos.copy(s.pos);
    this.prevRenderYaw = s.yaw;
    this.prevRenderPitch = s.pitch;
    this.prevRenderRoll = s.roll;
    this.prevRenderCockpitYaw = s.cockpitYawOffset;
    this.prevRenderCockpitRoll = s.cockpitRollOffset;
    this.prevRenderCockpitVert = s.cockpitVertOffset;
    this.prevRenderCockpitLat = s.cockpitLatOffset;
    this.prevRenderCockpitPitch = s.cockpitPitchOffset;
    this.prevRenderCockpitLong = s.cockpitLongOffset;
    this.copyEngineMotion(this.prevRenderEngineLeft, s.engineLeftOffset);
    this.copyEngineMotion(this.prevRenderEngineRight, s.engineRightOffset);
  }

  private copyEngineMotion(dst: EngineMotionOffset, src: EngineMotionOffset): void {
    dst.x = src.x;
    dst.y = src.y;
    dst.z = src.z;
    dst.pitch = src.pitch;
    dst.yaw = src.yaw;
    dst.roll = src.roll;
  }

  private lerpEngineMotion(
    dst: EngineMotionOffset,
    a: EngineMotionOffset,
    b: EngineMotionOffset,
    t: number
  ): void {
    dst.x = a.x + (b.x - a.x) * t;
    dst.y = a.y + (b.y - a.y) * t;
    dst.z = a.z + (b.z - a.z) * t;
    dst.pitch = a.pitch + (b.pitch - a.pitch) * t;
    dst.yaw = a.yaw + (b.yaw - a.yaw) * t;
    dst.roll = a.roll + (b.roll - a.roll) * t;
  }

  public updateRenderState(alpha: number): PodTelemetry {
    const t = THREE.MathUtils.clamp(alpha, 0, 1);
    const s = this.state;
    const r = this.renderState;

    r.pos.lerpVectors(this.prevRenderPos, s.pos, t);
    r.vel.copy(s.vel);

    // Shortest-angle yaw interpolation
    let yawDelta = (s.yaw - this.prevRenderYaw) % (Math.PI * 2);
    if (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
    else if (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
    r.yaw = this.prevRenderYaw + yawDelta * t;

    r.pitch = this.prevRenderPitch + (s.pitch - this.prevRenderPitch) * t;
    r.roll = this.prevRenderRoll + (s.roll - this.prevRenderRoll) * t;
    r.omegaYaw = s.omegaYaw;

    r.pLeft = s.pLeft;
    r.pRight = s.pRight;
    r.heatLeft = s.heatLeft;
    r.heatRight = s.heatRight;
    r.overheatedLeft = s.overheatedLeft;
    r.overheatedRight = s.overheatedRight;
    r.speedMs = s.speedMs;
    r.speedKmh = s.speedKmh;
    r.groundHeight = s.groundHeight;
    r.clearance = s.clearance;
    r.isGrounded = s.isGrounded;
    r.airTime = s.airTime;
    r.enginesOffTime = s.enginesOffTime;
    r.coastReady = s.coastReady;
    r.landingBoost = s.landingBoost;
    r.airborneOverload = s.airborneOverload;
    r.timeToImpact = s.timeToImpact;
    r.hullIntegrity = s.hullIntegrity;

    r.cockpitYawOffset =
      this.prevRenderCockpitYaw + (s.cockpitYawOffset - this.prevRenderCockpitYaw) * t;
    r.cockpitRollOffset =
      this.prevRenderCockpitRoll + (s.cockpitRollOffset - this.prevRenderCockpitRoll) * t;
    r.cockpitVertOffset =
      this.prevRenderCockpitVert + (s.cockpitVertOffset - this.prevRenderCockpitVert) * t;
    r.cockpitLatOffset =
      this.prevRenderCockpitLat + (s.cockpitLatOffset - this.prevRenderCockpitLat) * t;
    r.cockpitPitchOffset =
      this.prevRenderCockpitPitch +
      (s.cockpitPitchOffset - this.prevRenderCockpitPitch) * t;
    r.cockpitLongOffset =
      this.prevRenderCockpitLong + (s.cockpitLongOffset - this.prevRenderCockpitLong) * t;
    r.cockpitLatVel = s.cockpitLatVel;
    r.cockpitVertVel = s.cockpitVertVel;

    this.lerpEngineMotion(r.engineLeftOffset, this.prevRenderEngineLeft, s.engineLeftOffset, t);
    this.lerpEngineMotion(r.engineRightOffset, this.prevRenderEngineRight, s.engineRightOffset, t);

    r.lastLandingEvent = s.lastLandingEvent;
    r.lastLandingDamage = s.lastLandingDamage;
    r.lastLandingBoostKmh = s.lastLandingBoostKmh;
    r.lastOverheatDamage = s.lastOverheatDamage;
    r.lastImpactPan = s.lastImpactPan;
    r.modification = s.modification;
    r.modTankSec = s.modTankSec;
    r.modTankMaxSec = s.modTankMaxSec;
    r.nitroActive = s.nitroActive;
    r.coolantActive = s.coolantActive;

    return r;
  }

  /** Cools both engines by `amount` (heat %) and clears an overheat once below the recover threshold. */
  private coolEngines(amount: number): void {
    const s = this.state;
    s.heatLeft = Math.max(0, s.heatLeft - amount);
    s.heatRight = Math.max(0, s.heatRight - amount);
    if (s.overheatedLeft && s.heatLeft <= POD_CONFIG.overheatRecoverThreshold) {
      s.overheatedLeft = false;
    }
    if (s.overheatedRight && s.heatRight <= POD_CONFIG.overheatRecoverThreshold) {
      s.overheatedRight = false;
    }
  }

  /** Adds surface heat soak to each engine (heat %), capped at 100. */
  private heatEngines(left: number, right: number): void {
    const s = this.state;
    s.heatLeft = Math.min(100, s.heatLeft + left);
    s.heatRight = Math.min(100, s.heatRight + right);
  }

  public step(
    dt: number,
    input: InputSnapshot,
    track: TrackBuilder,
    allowDrive: boolean,
    allowCoolant = true
  ): void {
    const s = this.state;
    const wasAlive = s.hullIntegrity > 0;
    this.capturePrevRenderPose();
    this.preStepPos.copy(s.pos);
    this.preStepVel.copy(s.vel);
    const pLeftBefore = s.pLeft;
    const pRightBefore = s.pRight;
    let wreckCause: WreckCause | null = null;
    let wreckImpactSpeed = 0;
    this.wreckNormal.set(0, 1, 0);

    s.lastLandingEvent = 'none';
    s.lastLandingDamage = 0;
    s.lastLandingBoostKmh = 0;
    s.lastOverheatDamage = 0;
    s.lastImpactPan = 0;
    s.airborneOverload = false;
    s.nitroActive = false;
    s.coolantActive = false;

    this.wallBounceCooldown = Math.max(0, this.wallBounceCooldown - dt);
    this.wallGripGraceTimer = Math.max(0, this.wallGripGraceTimer - dt);
    this.wallSlideFxCooldown = Math.max(0, this.wallSlideFxCooldown - dt);

    const isWrecked = s.hullIntegrity <= 0;
    const driveEnabled = allowDrive && !isWrecked;
    const hullPerfScale = getHullPerformanceScale(s.hullIntegrity);

    const isNitroMod = this.modification === 'nitro';
    const isCooledMod = this.modification === 'cooled';
    const isFlyingMod = this.modification === 'flying';
    const modSpeedScale = isNitroMod
      ? POD_CONFIG.nitroWeightScale
      : isCooledMod
        ? POD_CONFIG.cooledWeightScale
        : isFlyingMod
          ? POD_CONFIG.flyingSpeedScale
          : 1.0;
    const weightScale = this.condition.weightScale ?? 1.0;
    const perfMult = modSpeedScale * hullPerfScale * weightScale;
    const minAirTime = isFlyingMod
      ? POD_CONFIG.flyingMinAirTimeForLandingCheck
      : POD_CONFIG.minAirTimeForLandingCheck;

    // 0. Active Modification Tanks (Spacebar)
    let nitroFrac = 0;
    let coolantFrac = 0;
    const hasForwardNitroTarget =
      (input.targetLeft > 0 && !s.overheatedLeft) ||
      (input.targetRight > 0 && !s.overheatedRight);
    if (
      isNitroMod &&
      driveEnabled &&
      input.spaceHeld &&
      s.modTankSec > 0 &&
      hasForwardNitroTarget
    ) {
      const usedDt = Math.min(dt, s.modTankSec);
      s.modTankSec = Math.max(0, s.modTankSec - usedDt);
      nitroFrac = usedDt / dt;
      s.nitroActive = usedDt > 0;
      // Nitro damages hull at 5% per second (up to 25% across full 5s tank)
      s.hullIntegrity = Math.max(
        0,
        s.hullIntegrity - POD_CONFIG.nitroHullDamageRate * usedDt
      );
      if (s.hullIntegrity <= 0 && wreckCause === null) {
        wreckCause = 'nitro_burn';
        wreckImpactSpeed = s.vel.length();
      }
    } else if (
      isCooledMod &&
      driveEnabled &&
      allowCoolant &&
      input.spaceHeld &&
      s.modTankSec > 0
    ) {
      const usedDt = Math.min(dt, s.modTankSec);
      s.modTankSec = Math.max(0, s.modTankSec - usedDt);
      coolantFrac = usedDt / dt;
      s.coolantActive = usedDt > 0;
    }

    const nitroHeatRate = s.nitroActive
      ? POD_CONFIG.nitroOverheatRate * nitroFrac
      : null;
    const extraCoolRate = s.coolantActive
      ? POD_CONFIG.coolantCoolRate * (this.condition.coolantEffMult ?? 1.0) * coolantFrac
      : 0;

    const isColdBiome = track.biome === 'glacier';
    const heatRateMult =
      (isColdBiome ? POD_CONFIG.glacierHeatRateMult : 1.0) *
      (isCooledMod ? POD_CONFIG.cooledPassiveHeatRateMult : 1.0) *
      (this.condition.heatRateMult ?? 1.0);
    const coolRateMult =
      (isColdBiome ? POD_CONFIG.glacierCoolRateMult : 1.0) *
      (isCooledMod ? POD_CONFIG.cooledPassiveCoolRateMult : 1.0) *
      (this.condition.coolRateMult ?? 1.0);

    // 1. Per-Engine Overheat & Spooling (overheated engine forced idle until cooled to 70%)
    const leftHeatState = this.updateEngineHeat(
      s.heatLeft,
      s.overheatedLeft,
      driveEnabled ? input.targetLeft : 0,
      dt,
      nitroHeatRate,
      extraCoolRate,
      heatRateMult,
      coolRateMult
    );
    const leftJustOverheated = !s.overheatedLeft && leftHeatState.overheated;
    s.heatLeft = leftHeatState.heat;
    s.overheatedLeft = leftHeatState.overheated;

    const rightHeatState = this.updateEngineHeat(
      s.heatRight,
      s.overheatedRight,
      driveEnabled ? input.targetRight : 0,
      dt,
      nitroHeatRate,
      extraCoolRate,
      heatRateMult,
      coolRateMult
    );
    const rightJustOverheated = !s.overheatedRight && rightHeatState.overheated;
    s.heatRight = rightHeatState.heat;
    s.overheatedRight = rightHeatState.overheated;

    if (leftJustOverheated || rightJustOverheated) {
      const overheatCount = (leftJustOverheated ? 1 : 0) + (rightJustOverheated ? 1 : 0);
      const dmg = overheatCount * POD_CONFIG.overheatHullDamage;
      s.hullIntegrity = Math.max(0, s.hullIntegrity - dmg);
      s.lastOverheatDamage = dmg;
      if (s.hullIntegrity <= 0 && wreckCause === null) {
        wreckCause = 'overheat';
        wreckImpactSpeed = s.vel.length();
      }
    }

    const nitroPowerMult = s.nitroActive
      ? 1 + (POD_CONFIG.nitroPowerMult - 1) * nitroFrac
      : 1.0;
    const effectiveTargetLeft = s.overheatedLeft
      ? 0
      : input.targetLeft > 0
        ? input.targetLeft * nitroPowerMult
        : input.targetLeft;
    const effectiveTargetRight = s.overheatedRight
      ? 0
      : input.targetRight > 0
        ? input.targetRight * nitroPowerMult
        : input.targetRight;

    // Exhaust of a pod just ahead: hot gas goes straight through both engines
    const inWash = this.updateExhaustWash(dt) && driveEnabled;
    if (inWash && this.wash.heatPerSec > 0) {
      const washHeat = this.wash.heatPerSec * heatRateMult * dt;
      this.heatEngines(washHeat, washHeat);
    }

    // Still rev visually during countdown when not overheated
    s.pLeft = this.spoolEngine(s.pLeft, effectiveTargetLeft, dt);
    s.pRight = this.spoolEngine(s.pRight, effectiveTargetRight, dt);

    if (s.landingBoost > 0) {
      s.landingBoost = Math.max(
        0,
        s.landingBoost - dt / POD_CONFIG.vectorBoostDurationSec
      );
    }

    const effLeft = driveEnabled ? s.pLeft : 0;
    const effRight = driveEnabled ? s.pRight : 0;
    const fwdInputLevel = driveEnabled
      ? (Math.max(0, effectiveTargetLeft) + Math.max(0, effectiveTargetRight)) * 0.5
      : 0;
    const bothEnginesOff =
      driveEnabled && effectiveTargetLeft === 0 && effectiveTargetRight === 0;
    const bothEnginesActiveForward =
      driveEnabled && effectiveTargetLeft > 0 && effectiveTargetRight > 0;
    const minForwardInput = bothEnginesActiveForward
      ? Math.min(effectiveTargetLeft, effectiveTargetRight)
      : 0;

    const horizSpeed = Math.hypot(s.vel.x, s.vel.z);
    const nearestSlice = track.findNearestSlice(s.pos.x, s.pos.z, s.pos.y);
    const currentFeature = nearestSlice.feature;
    const relSliceX = s.pos.x - nearestSlice.center.x;
    const relSliceZ = s.pos.z - nearestSlice.center.z;
    const sliceLatDist = relSliceX * nearestSlice.right.x + relSliceZ * nearestSlice.right.z;
    const absSliceLatFrac =
      Math.abs(sliceLatDist) / Math.max(1, nearestSlice.canyonWidth * 0.5);

    // 2. Differential Yaw & Heading (plus continuous crosswind weathervane torque)
    const speedFactor =
      1 / (1 + (horizSpeed / 80) * (1 - POD_CONFIG.highSpeedTurnScale));
    const diff = effRight - effLeft; // + => turns LEFT (+yaw), - => turns RIGHT (-yaw)
    const groundCornerMult = isFlyingMod ? POD_CONFIG.flyingGroundCorneringMult : 1.0;
    const turnAuthority = s.isGrounded
      ? groundCornerMult
      : POD_CONFIG.airborneTurnScale * (isFlyingMod ? POD_CONFIG.flyingAirborneTurnMult : 1.0);
    const yawDamp = s.isGrounded
      ? POD_CONFIG.yawDampingGrounded
      : POD_CONFIG.yawDampingAirborne;

    let windYawAccel = 0;
    if (currentFeature === 'crosswind_zone' && driveEnabled) {
      const windSpeedRamp = THREE.MathUtils.lerp(
        0.35,
        1.0,
        THREE.MathUtils.clamp(horizSpeed / 28.0, 0, 1)
      );
      const rawGust = getCrosswindAccel(nearestSlice);
      // Blowing right (+rawGust) turns the pod right (-yaw); blowing left (-rawGust) turns left (+yaw)
      windYawAccel = -(rawGust / 72.0) * 1.25 * windSpeedRamp;
    }
    if (inWash) {
      // Turbulent exhaust: the nose wanders slowly, the whole pod shudders fast
      const ph = this.washPhase;
      const b = this.wash.buffet;
      windYawAccel += b * WASH_YAW_ACCEL * (0.7 * Math.cos(ph * 5.7) + 0.5 * Math.cos(ph * 14.3));
      this.rollVel += b * 5.5 * Math.sin(ph * 23.0 + 0.6) * dt;
      this.cockpitVertVel += b * 7.0 * Math.sin(ph * 31.0) * dt;
      this.cockpitLatVel += b * 5.0 * Math.sin(ph * 26.0 + 2.0) * dt;
    }

    const yawAccel =
      diff * POD_CONFIG.baseTurnAccel * speedFactor * turnAuthority +
      windYawAccel -
      s.omegaYaw * yawDamp;
    s.omegaYaw += yawAccel * dt;
    s.yaw += s.omegaYaw * dt;

    // 3. Motorcycle Lean (roll has same sign as omegaYaw)
    const centripetalLean = Math.atan2(horizSpeed * s.omegaYaw, POD_CONFIG.gravity);
    let targetRoll = THREE.MathUtils.clamp(
      centripetalLean * 1.15 + diff * POD_CONFIG.thrustLeanFactor,
      -POD_CONFIG.maxRollRad,
      POD_CONFIG.maxRollRad
    );
    if (!s.isGrounded) {
      targetRoll *= 0.65;
    }
    const wR = POD_CONFIG.rollSpringOmega;
    const zR = POD_CONFIG.rollDampingRatio;
    const rollAccel = wR * wR * (targetRoll - s.roll) - 2 * zR * wR * this.rollVel;
    this.rollVel += rollAccel * dt;
    s.roll += this.rollVel * dt;

    // 4. Multi-Probe Ground Sampling (sampled before propulsion & landing checks)
    this.tmpForward.set(-Math.sin(s.yaw), 0, -Math.cos(s.yaw));
    this.tmpRight.set(Math.cos(s.yaw), 0, -Math.sin(s.yaw));

    const pC = track.sampleGround(s.pos.x, s.pos.y, s.pos.z);
    const pL = track.sampleGround(
      s.pos.x - this.tmpRight.x * 1.62 + this.tmpForward.x * 1.8,
      s.pos.y,
      s.pos.z - this.tmpRight.z * 1.62 + this.tmpForward.z * 1.8
    );
    const pR = track.sampleGround(
      s.pos.x + this.tmpRight.x * 1.62 + this.tmpForward.x * 1.8,
      s.pos.y,
      s.pos.z + this.tmpRight.z * 1.62 + this.tmpForward.z * 1.8
    );
    const pBack = track.sampleGround(
      s.pos.x - this.tmpForward.x * 3.2,
      s.pos.y,
      s.pos.z - this.tmpForward.z * 3.2
    );

    const avgGroundY = (pC.groundY + pL.groundY + pR.groundY + pBack.groundY) * 0.25;
    this.tmpNormal
      .copy(pC.normal)
      .add(pL.normal)
      .add(pR.normal)
      .add(pBack.normal)
      .normalize();

    s.groundHeight = avgGroundY;
    const h = s.pos.y - avgGroundY;
    s.clearance = h;

    let vFwd = s.vel.x * this.tmpForward.x + s.vel.z * this.tmpForward.z;
    let vLat = s.vel.x * this.tmpRight.x + s.vel.z * this.tmpRight.z;

    const slopeTanY =
      -(this.tmpNormal.x * this.tmpForward.x + this.tmpNormal.z * this.tmpForward.z) /
      Math.max(0.25, this.tmpNormal.y);
    const groundVelY = vFwd * slopeTanY;
    let hDot = s.vel.y - groundVelY;

    const touchdownHeight = POD_CONFIG.hoverHeight * 1.22;
    const withinRepulsor = h <= POD_CONFIG.maxRepulsorReach;
    const stillPlungingFromJump =
      s.airTime >= minAirTime &&
      h > touchdownHeight &&
      hDot < -1.5;

    const wasGrounded = s.isGrounded;
    s.isGrounded = withinRepulsor && !stillPlungingFromJump;

    // Estimate Time-To-Impact (with 0.18s forward deck lookahead across void gaps)
    const closingSpeed = Math.max(-s.vel.y, -hDot);
    let hForFlare = h;
    if (!s.isGrounded && closingSpeed > 1.0) {
      const lookGround = track.sampleGround(
        s.pos.x + s.vel.x * 0.18,
        s.pos.y,
        s.pos.z + s.vel.z * 0.18
      );
      if (lookGround.found && lookGround.groundY <= s.pos.y + 1.0 && lookGround.groundY > avgGroundY) {
        hForFlare = Math.max(0, s.pos.y - lookGround.groundY);
      }
    }
    const tti =
      !s.isGrounded && closingSpeed > 1.0
        ? Math.max(0, (hForFlare - touchdownHeight) / closingSpeed)
        : Infinity;
    s.timeToImpact = tti;

    // 5. Horizontal Propulsion, Air Coasting & Overdrive Boost
    let driveAccel =
      (effLeft + effRight) *
      0.5 *
      (POD_CONFIG.maxForwardAccel * perfMult) *
      (s.isGrounded ? 1.0 : POD_CONFIG.airborneDriveScale);
    if (coolantFrac > 0) driveAccel *= 1 + (POD_CONFIG.coolantPowerMult - 1) * coolantFrac;
    if (inWash) driveAccel *= 1 - this.wash.powerLoss;

    if (s.landingBoost > 0 && s.isGrounded && driveEnabled) {
      driveAccel += s.landingBoost * POD_CONFIG.vectorBoostExtraAccel * hullPerfScale;
    }

    // Abyss fall check on true void gaps, crumbling bridges, and falling off elevated bridge decks.
    // Kill zone rule: a pod below the track's kill plane (100m under its lowest point) is always
    // wrecked. The "fell off this section" checks below only fire when no lower part of the
    // track is underneath the airborne pod, so it can drop onto a section below and keep going.
    const fellOffBridgeEdge =
      Math.abs(sliceLatDist) > nearestSlice.canyonWidth * 0.5 + 2.0 &&
      s.pos.y < nearestSlice.center.y - 14.0;
    const fellOffSection =
      fellOffBridgeEdge ||
      ((currentFeature === 'void_gap' ||
        currentFeature === 'crumbling_bridge' ||
        currentFeature === 'bridge_deck' ||
        isHelixDeck(currentFeature) ||
        currentFeature === 'crosswind_zone' ||
        currentFeature === 'cliff_shelf' ||
        currentFeature === 'cave_mouth_jump') &&
        s.pos.y < nearestSlice.center.y - 20.0);
    if (
      s.pos.y < track.killPlaneY ||
      (fellOffSection &&
        (s.isGrounded || !track.isAboveLowerTrack(s.pos.x, s.pos.y, s.pos.z, nearestSlice)))
    ) {
      s.hullIntegrity = 0;
      s.lastLandingEvent = 'hard_impact';
      s.lastLandingDamage = 100;
      if (wreckCause === null) {
        wreckCause = 'abyss_fall';
        wreckImpactSpeed = s.vel.length();
      }
    }

    // Fierce lateral crosswind gusts on exposed crosswind_zone ridges
    if (currentFeature === 'crosswind_zone' && driveEnabled) {
      const speedRamp = THREE.MathUtils.lerp(
        0.35,
        1.0,
        THREE.MathUtils.clamp(s.vel.length() / 28.0, 0, 1)
      );
      const gustAccel = getCrosswindAccel(nearestSlice) * speedRamp;
      s.vel.x += nearestSlice.right.x * gustAccel * dt;
      s.vel.z += nearestSlice.right.z * gustAccel * dt;
    }

    // Cross-slope gravity on tilted floors: pulls grounded pods toward the low side
    if (
      (nearestSlice.variant === 'rim_road' || currentFeature === 'banked_corkscrew') &&
      s.isGrounded &&
      driveEnabled
    ) {
      const pull = POD_CONFIG.gravity * 0.55 * Math.sin(nearestSlice.bankingRad);
      s.vel.x -= nearestSlice.right.x * pull * dt;
      s.vel.z -= nearestSlice.right.z * pull * dt;
    }

    // Recalculate forward/lateral velocity components after crosswind
    vFwd = s.vel.x * this.tmpForward.x + s.vel.z * this.tmpForward.z;
    vLat = s.vel.x * this.tmpRight.x + s.vel.z * this.tmpRight.z;

    if (s.isGrounded) {
      let terrainDragMult = 1.0;
      let terrainQuadDragMult = 1.0;
      let terrainGripMult = 1.0;
      const fixedSurface = getFixedSurface(currentFeature, nearestSlice);
      if (fixedSurface) {
        terrainDragMult = fixedSurface.drag;
        terrainQuadDragMult = fixedSurface.quadDrag;
        terrainGripMult = fixedSurface.grip;
        if (fixedSurface.coolPerSec > 0) {
          this.coolEngines(fixedSurface.coolPerSec * dt);
        }
      } else if (currentFeature === 'split_grip_curve') {
        // Inside half: ultra-slick black ice (~445 km/h, 0.10x grip — washes straight into the outer wall if you try to turn on it);
        // Outside half: high-grip dressed basalt (1.90x grip — required to carve sharp corners cleanly without wall-slamming).
        const iceSide = nearestSlice.featSign ?? 1;
        const iceBlend = THREE.MathUtils.clamp(0.5 + (sliceLatDist * iceSide) / 1.2, 0, 1);
        terrainDragMult = THREE.MathUtils.lerp(1.02, 0.78, iceBlend);
        terrainQuadDragMult = THREE.MathUtils.lerp(0.98, 0.82, iceBlend);
        terrainGripMult = THREE.MathUtils.lerp(1.9, 0.1, iceBlend);
      } else if (currentFeature === 'thermal_stream') {
        const streamCenter = getThermalStreamCenter(
          nearestSlice.distance,
          nearestSlice.canyonWidth * 0.5
        );
        if (Math.abs(sliceLatDist - streamCenter) <= THERMAL_STREAM_HALF_WIDTH) {
          terrainDragMult = 1.72;
          terrainGripMult = 0.85;
          this.coolEngines(36.0 * coolRateMult * dt);
        } else {
          // Big speed payoff (~482 km/h) for enduring the scorching basalt heat
          terrainDragMult = 0.68;
          terrainQuadDragMult = 0.72;
          terrainGripMult = 1.1;
          const soak = 20.0 * heatRateMult * dt;
          this.heatEngines(soak, soak);
        }
      } else if (currentFeature === 'magma_wall_bend') {
        terrainDragMult = 0.94;
        terrainGripMult = 1.08;
        const magmaSide = nearestSlice.featSign ?? 1;
        const distWall = nearestSlice.canyonWidth * 0.5 - sliceLatDist * magmaSide;
        const clearFromWall = Math.max(0, distWall - POD_CONFIG.wallCollisionRadius);
        if (clearFromWall < MAGMA_WALL_HEAT_RANGE_M) {
          const uProx = THREE.MathUtils.clamp(1 - clearFromWall / MAGMA_WALL_HEAT_RANGE_M, 0, 1);
          const prox = Math.sqrt(uProx);
          // Heat the turbine closer to the glowing magma wall fiercely enough to threaten overheat across the inner lane
          const rightTowardWall =
            this.tmpRight.x * (nearestSlice.right.x * magmaSide) +
            this.tmpRight.z * (nearestSlice.right.z * magmaSide);
          const nearHeat = 55.0 * prox * heatRateMult * dt;
          const farHeat = 18.0 * prox * heatRateMult * dt;
          if (rightTowardWall >= 0) {
            this.heatEngines(farHeat, nearHeat);
          } else {
            this.heatEngines(nearHeat, farHeat);
          }
        }
      } else if (currentFeature === 'crater_crossing') {
        // Heavy rough scree inside the center crater bowl punishes reckless straight-lining at all speeds,
        // while clean flat outer bypass lanes stay fast and grippy
        const along = relSliceX * nearestSlice.tangent.x + relSliceZ * nearestSlice.tangent.z;
        const rr = getCraterCrossingRadial(nearestSlice, along, sliceLatDist);
        if (rr < 1.05) {
          const inBowl = 1 - THREE.MathUtils.clamp((rr - 0.85) / 0.2, 0, 1);
          terrainDragMult = THREE.MathUtils.lerp(1.0, 1.85, inBowl);
          terrainGripMult = THREE.MathUtils.lerp(1.0, 0.75, inBowl);
        } else {
          terrainDragMult = 0.94;
          terrainGripMult = 1.12;
        }
      } else if (currentFeature === 'ion_conduit') {
        // High-speed metallic induction rail (~500 km/h + laser grip, no extra engine heat)
        // set inside loose powdery lunar regolith (high drag, loose drift)
        const railCenter = getIonConduitCenter(
          nearestSlice.distance,
          nearestSlice.canyonWidth * 0.5
        );
        const distRail = Math.abs(sliceLatDist - railCenter);
        const edgeT = THREE.MathUtils.clamp((distRail - ION_CONDUIT_HALF_WIDTH) / 1.0, 0, 1);
        const onRail = 1 - edgeT * edgeT * (3 - 2 * edgeT);
        terrainDragMult = THREE.MathUtils.lerp(1.45, 0.6, onRail);
        terrainQuadDragMult = THREE.MathUtils.lerp(1.0, 0.68, onRail);
        terrainGripMult = THREE.MathUtils.lerp(0.7, 1.65, onRail);
      } else if (currentFeature === 'lunar_craters') {
        // Hard-packed lunar slate ridges (~435 km/h, high grip) vs powdery impact bowls (high drag, loose)
        const along = relSliceX * nearestSlice.tangent.x + relSliceZ * nearestSlice.tangent.z;
        const crater = getLunarCraterSample(
          nearestSlice.distance + along,
          sliceLatDist,
          nearestSlice.canyonWidth * 0.5,
          nearestSlice.featSpanStart ?? nearestSlice.distance,
          nearestSlice.featSpanEnd ?? nearestSlice.distance
        );
        terrainDragMult = THREE.MathUtils.lerp(0.84, 1.65, crater.dustFactor);
        terrainQuadDragMult = THREE.MathUtils.lerp(0.84, 1.0, crater.dustFactor);
        terrainGripMult = THREE.MathUtils.lerp(1.15, 0.7, crater.dustFactor);
      } else if (isWideOpenFeature(currentFeature)) {
        // Wide-open elements: surface depends on where you are (wet vs firm channels, dune
        // crests vs soft valleys, bowl rim). Fast lanes also lower quadratic drag (~426-455 km/h).
        const along = relSliceX * nearestSlice.tangent.x + relSliceZ * nearestSlice.tangent.z;
        const surf = getWideOpenSurface(nearestSlice, sliceLatDist, along);
        terrainDragMult = surf.drag;
        if (surf.quadDrag !== undefined) {
          terrainQuadDragMult = surf.quadDrag;
        } else if (surf.drag < 1.0) {
          const fastT = THREE.MathUtils.clamp((1.0 - surf.drag) / 0.08, 0, 1);
          terrainQuadDragMult = THREE.MathUtils.lerp(1.0, 0.82, fastT);
        }
        terrainGripMult = surf.grip;
        if (surf.coolRate > 0) {
          this.coolEngines(surf.coolRate * coolRateMult * dt);
        }
      } else if (currentFeature === 'silt_trench') {
        const ribbonCenter = Math.sin(nearestSlice.distance * 0.045) * nearestSlice.canyonWidth * 0.21;
        if (Math.abs(sliceLatDist - ribbonCenter) > 5.0) {
          terrainDragMult = 1.82;
          terrainGripMult = 0.68;
        } else {
          terrainDragMult = 0.95;
          terrainGripMult = 1.15;
        }
      } else if (currentFeature === 'vent_floor') {
        // Superheated furnace vent basalt: fast (~441 km/h stock / ~430 km/h cooled), fierce +24%/s heat soak
        terrainDragMult = 0.8;
        terrainQuadDragMult = 0.84;
        terrainGripMult = 1.08;
        const ventHeat = 24.0 * heatRateMult * dt;
        this.heatEngines(ventHeat, ventHeat);
      } else if (currentFeature === 'glide_valley' && isGlideValleyFloor(nearestSlice)) {
        // Rough valley floor under a glide jump: landing short is slow going
        terrainDragMult = 3.0;
        terrainGripMult = 0.85;
      } else if (currentFeature === 'asymmetric_fork') {
        if (sliceLatDist < ASYM_FORK_DIVIDER_X) {
          terrainDragMult = 0.86;
          terrainGripMult = 1.25;
          // Blue side cools both engines just like shallow water (-26%/s)
          this.coolEngines(26.0 * dt);
        } else {
          terrainDragMult = 1.06;
        }
      } else if (currentFeature === 'hazard_pit' && absSliceLatFrac < 0.4) {
        terrainDragMult = 1.65;
        terrainGripMult = 0.8;
        if (driveEnabled) {
          s.hullIntegrity = Math.max(0, s.hullIntegrity - 5.5 * dt);
          this.heatEngines(18.0 * dt, 18.0 * dt);
          if (s.hullIntegrity <= 0 && wreckCause === null) {
            wreckCause = 'hazard_pit';
            wreckImpactSpeed = s.vel.length();
            this.wreckNormal.copy(this.tmpNormal);
          }
        }
      }

      const wallGripMult =
        this.wallGripGraceTimer > 0
          ? THREE.MathUtils.lerp(
              1.0,
              POD_CONFIG.wallPostBounceGripScale,
              this.wallGripGraceTimer / POD_CONFIG.wallPostBounceGripGraceSec
            )
          : 1.0;

      const quadDragEff =
        (POD_CONFIG.quadDrag / perfMult) *
        terrainQuadDragMult *
        (1 - 0.48 * s.landingBoost);

      const dragAccel =
        POD_CONFIG.linearDrag * terrainDragMult * vFwd +
        quadDragEff * vFwd * Math.abs(vFwd) +
        POD_CONFIG.slideSpeedScrub * wallGripMult * Math.abs(vLat) * Math.sign(vFwd);

      const gripRate =
        (POD_CONFIG.dirtLateralGrip +
          Math.abs(Math.sin(s.roll)) * POD_CONFIG.bankCarveBonus) *
        groundCornerMult *
        terrainGripMult *
        wallGripMult;

      vFwd += (driveAccel - dragAccel) * dt;
      vLat -= vLat * Math.min(1, gripRate * dt);
    } else {
      // Airborne Newtonian thruster propulsion + body-frame aerodynamic drag:
      // Thrusters accelerate directly along the pod's heading without needing ground contact,
      // while aerodynamic drag acts on total airspeed with stronger broadside resistance so
      // asymmetric thrust both pushes forward and carves a curved arc through the air.
      vFwd += driveAccel * dt;

      const airSpeed = Math.hypot(vFwd, vLat);
      const quadDragBase = POD_CONFIG.quadDrag / perfMult;
      const airFwdDragRate =
        POD_CONFIG.linearDrag * POD_CONFIG.airborneLinearDragMult +
        quadDragBase * POD_CONFIG.airborneQuadDragMult * airSpeed;
      const airLatDragRate =
        (POD_CONFIG.airborneLateralLinearDrag +
          quadDragBase * POD_CONFIG.airborneLateralQuadDragMult * airSpeed) *
        (isFlyingMod ? POD_CONFIG.flyingAirborneLateralGripMult : 1.0);

      vFwd *= Math.exp(-airFwdDragRate * dt);
      vLat *= Math.exp(-airLatDragRate * dt);
    }

    s.vel.x = this.tmpForward.x * vFwd + this.tmpRight.x * vLat;
    s.vel.z = this.tmpForward.z * vFwd + this.tmpRight.z * vLat;

    // 6. Track 1s Engines-Off Coasting & Pre-Touchdown Ignition
    if (bothEnginesOff) {
      if (!this.ignitionStartedInFlareWindow) {
        s.enginesOffTime += dt;
        if (s.enginesOffTime >= POD_CONFIG.minEnginesOffSec) {
          s.coastReady = true;
        }
      }
    } else if (s.isGrounded && s.airTime === 0) {
      s.enginesOffTime = 0;
      s.coastReady = false;
      this.ignitionStartedInFlareWindow = false;
    } else if (
      !s.isGrounded &&
      !this.ignitionStartedInFlareWindow &&
      tti > POD_CONFIG.thrustFlareWindowSec &&
      s.airTime > POD_CONFIG.takeoffThrustGraceSec
    ) {
      // Turning engines back on too early in mid-air resets the 1s coast
      s.enginesOffTime = 0;
      s.coastReady = false;
    }

    let aVectoredLift = 0;

    if (!s.isGrounded) {
      s.airTime += dt;

      const curImpactNormalSpeed = -(
        s.vel.x * this.tmpNormal.x +
        s.vel.y * this.tmpNormal.y +
        s.vel.z * this.tmpNormal.z
      );
      if (curImpactNormalSpeed > this.peakAirImpactSpeed) {
        this.peakAirImpactSpeed = curImpactNormalSpeed;
      }

      // Applying thrust while airborne high up damages the pod (bypassed by Flying Engines)
      if (
        !isFlyingMod &&
        driveEnabled &&
        s.airTime > POD_CONFIG.takeoffThrustGraceSec &&
        tti > POD_CONFIG.thrustFlareWindowSec &&
        fwdInputLevel > 0 &&
        h > POD_CONFIG.highAirDamageClearance
      ) {
        const altSeverity = THREE.MathUtils.clamp(
          (h - POD_CONFIG.highAirDamageClearance) / 14.0,
          0.38,
          1.5
        );
        const airDmg =
          POD_CONFIG.highAirThrustDamageRate * fwdInputLevel * altSeverity * dt;
        s.hullIntegrity = Math.max(0, s.hullIntegrity - airDmg);
        s.airborneOverload = true;
        if (s.hullIntegrity <= 0 && wreckCause === null) {
          wreckCause = 'air_overload';
          wreckImpactSpeed = s.vel.length();
        }
      }

      // Final pre-touchdown ignition window ("right before hitting the ground")
      if (
        (isFlyingMod || s.coastReady) &&
        (this.ignitionStartedInFlareWindow || tti <= POD_CONFIG.thrustFlareWindowSec) &&
        hForFlare < 16.0 &&
        s.vel.y < -1.0 &&
        bothEnginesActiveForward
      ) {
        this.ignitionStartedInFlareWindow = true;
        if (minForwardInput > this.flareWindowPeakMinThrust) {
          this.flareWindowPeakMinThrust = minForwardInput;
        }
        aVectoredLift = minForwardInput * POD_CONFIG.vectoredGroundLiftAccel;
      }
    } else if (
      !wasGrounded ||
      (s.airTime >= minAirTime && h <= touchdownHeight)
    ) {
      // Touchdown Resolution
      if (s.airTime >= minAirTime) {
        const currentImpactSpeed = -(
          s.vel.x * this.tmpNormal.x +
          s.vel.y * this.tmpNormal.y +
          s.vel.z * this.tmpNormal.z
        );
        const rawImpactSpeed = Math.max(
          currentImpactSpeed,
          this.peakAirImpactSpeed * 0.92
        );

        const effectiveIgnitionThrust = Math.max(
          minForwardInput,
          this.flareWindowPeakMinThrust
        );

        if (isFlyingMod) {
          if (minForwardInput > 0) {
            // Flying Engines: no 0.2s shutoff required, engines on -> zero damage, NO speed boost
            const targetSlopeVelY = vFwd * slopeTanY;
            s.vel.y = Math.min(
              targetSlopeVelY,
              Math.max(s.vel.y * 0.2, targetSlopeVelY - 1.5)
            );
            s.vel.x = this.tmpForward.x * vFwd + this.tmpRight.x * (vLat * 0.5);
            s.vel.z = this.tmpForward.z * vFwd + this.tmpRight.z * (vLat * 0.5);
            if (rawImpactSpeed > POD_CONFIG.safeImpactSpeed * 0.7 || s.airTime >= 0.6) {
              s.lastLandingEvent = 'damped_landing';
            }
          } else if (rawImpactSpeed > POD_CONFIG.safeImpactSpeed) {
            // Engines were NOT on when landing -> scaled micro-hop slowdown + hull damage above 0.35s
            const { dmg, speedRetain } = this.computeHardLandingImpact(
              s.airTime,
              minAirTime,
              rawImpactSpeed
            );
            s.vel.x *= speedRetain;
            s.vel.z *= speedRetain;
            if (dmg > 0) {
              s.hullIntegrity = Math.max(0, s.hullIntegrity - dmg);
              s.lastLandingEvent = 'hard_impact';
              s.lastLandingDamage = dmg;
              if (s.hullIntegrity <= 0 && wreckCause === null) {
                wreckCause = 'ground_impact';
                wreckImpactSpeed = rawImpactSpeed;
                this.wreckNormal.copy(this.tmpNormal);
              }
            }
          }
        } else if (s.coastReady && effectiveIgnitionThrust > 0) {
          // Coasted with both engines off >= 0.2s and activated both right before ground:
          // Stock = 100% Vector Boost, Cooled = 80% Vector Boost, Nitro = 30% Vector Boost.
          const boostModScale = isNitroMod
            ? POD_CONFIG.nitroVectorBoostScale
            : isCooledMod
              ? POD_CONFIG.cooledVectorBoostScale
              : 1.0;
          const jumpScale = THREE.MathUtils.clamp(
            (s.airTime - minAirTime) / 1.8,
            0.25,
            1.0
          );
          const thrustScale = THREE.MathUtils.clamp(
            0.45 + 0.55 * effectiveIgnitionThrust,
            0.45,
            1.0
          );
          const addSpeedMs =
            (POD_CONFIG.vectorBoostBaseAddMs +
              jumpScale * POD_CONFIG.vectorBoostBigJumpAddMs) *
            thrustScale *
            boostModScale;

          vFwd = Math.max(vFwd, 36) + addSpeedMs;
          s.vel.x = this.tmpForward.x * vFwd + this.tmpRight.x * (vLat * 0.35);
          s.vel.z = this.tmpForward.z * vFwd + this.tmpRight.z * (vLat * 0.35);

          const targetSlopeVelY = vFwd * slopeTanY;
          s.vel.y = Math.min(
            targetSlopeVelY,
            Math.max(s.vel.y * 0.2, targetSlopeVelY - 1.5)
          );

          s.pLeft = Math.max(s.pLeft, effectiveIgnitionThrust);
          s.pRight = Math.max(s.pRight, effectiveIgnitionThrust);
          s.landingBoost = Math.max(s.landingBoost, thrustScale * boostModScale);

          s.lastLandingEvent = 'vector_boost';
          s.lastLandingBoostKmh = Math.round(addSpeedMs * 3.6);
        } else if (rawImpactSpeed > POD_CONFIG.safeImpactSpeed) {
          const { dmg, speedRetain } = this.computeHardLandingImpact(
            s.airTime,
            minAirTime,
            rawImpactSpeed
          );
          s.vel.x *= speedRetain;
          s.vel.z *= speedRetain;
          if (dmg > 0) {
            s.hullIntegrity = Math.max(0, s.hullIntegrity - dmg);
            s.lastLandingEvent = 'hard_impact';
            s.lastLandingDamage = dmg;
            if (s.hullIntegrity <= 0 && wreckCause === null) {
              wreckCause = 'ground_impact';
              wreckImpactSpeed = rawImpactSpeed;
              this.wreckNormal.copy(this.tmpNormal);
            }
          }
        }

        this.resetAirSequenceTrackers();
      } else if (h <= touchdownHeight) {
        this.resetAirSequenceTrackers();
      }
    } else if (s.isGrounded && s.airTime > 0) {
      this.resetAirSequenceTrackers();
    }

    // Recompute hDot in case touchdown resolution adjusted vel.y or vFwd
    hDot = s.vel.y - vFwd * slopeTanY;

    // 7. Unilateral Repulsor Hover Acceleration (NEVER pulls down off a ramp lip!)
    let aHover = 0;
    if (h < POD_CONFIG.maxRepulsorReach) {
      if (h <= POD_CONFIG.hoverHeight || hDot < 0) {
        const wH = POD_CONFIG.hoverSpringOmega;
        const zH = POD_CONFIG.hoverDampingRatio;
        const rawHover =
          POD_CONFIG.gravity +
          wH * wH * (POD_CONFIG.hoverHeight - h) -
          2 * zH * wH * hDot;
        const taper =
          h > POD_CONFIG.hoverHeight
            ? THREE.MathUtils.clamp(
                (POD_CONFIG.maxRepulsorReach - h) /
                  (POD_CONFIG.maxRepulsorReach - POD_CONFIG.hoverHeight),
                0,
                1
              )
            : 1.0;
        aHover = Math.max(0, rawHover) * taper;
      }
    }

    // Flying Engines: forward thrust also generates lift in the air (always below gravity)
    const aUplift =
      isFlyingMod && !s.isGrounded
        ? POD_CONFIG.flyingUpliftAccel * (Math.max(0, effLeft) + Math.max(0, effRight)) * 0.5
        : 0;

    s.vel.y += (aHover + aVectoredLift + aUplift - POD_CONFIG.gravity) * dt;

    // Integrate position
    s.pos.addScaledVector(s.vel, dt);

    // Prevent ground clipping on normal drops, or destroy pod if slamming into a sheer cliff face
    const postGround = track.sampleGround(s.pos.x, s.pos.y, s.pos.z);
    const slammedIntoCliffWall =
      driveEnabled &&
      (!wasGrounded ||
        currentFeature === 'void_gap' ||
        currentFeature === 'crumbling_bridge' ||
        currentFeature === 'bridge_deck' ||
        currentFeature === 'cave_mouth_jump') &&
      postGround.groundY - s.pos.y > 2.2;

    // Cave-Mouth Jump: flying too fast sends the pod into the sheer cliff face above the cave mouth
    let slammedIntoCaveBrow = false;
    if (driveEnabled && !slammedIntoCliffWall && currentFeature === 'cave_mouth_jump') {
      const postSlice = track.findNearestSlice(s.pos.x, s.pos.z, s.pos.y);
      if (postSlice.feature === 'cave_mouth_jump' && postSlice.caveJumpPhase === 'cave') {
        const intoCave = postSlice.distance - (postSlice.caveJumpMouthDist ?? postSlice.distance);
        if (intoCave >= -2.0 && intoCave <= 18.0) {
          const portalCeilY = track.sampleCeiling(s.pos.x, s.pos.z);
          if (portalCeilY !== null && s.pos.y > portalCeilY - 1.15) {
            slammedIntoCaveBrow = true;
          }
        }
      }
    }

    // Low-Overhang Gate: impacting the low rock overhang wrecks the pod immediately
    let slammedIntoOverhangGate = false;
    if (driveEnabled && !slammedIntoCliffWall && !slammedIntoCaveBrow && currentFeature === 'overhang_gate') {
      const overhangCeilY = track.sampleCeiling(s.pos.x, s.pos.z);
      if (overhangCeilY !== null && s.pos.y + POD_CONFIG.wallCollisionRadius > overhangCeilY) {
        slammedIntoOverhangGate = true;
      }
    }

    if (slammedIntoCliffWall || slammedIntoCaveBrow || slammedIntoOverhangGate) {
      s.hullIntegrity = 0;
      s.pos.copy(this.preStepPos);
      const horizSpd = Math.hypot(this.preStepVel.x, this.preStepVel.z);
      if (horizSpd > 0.5) {
        this.wreckNormal
          .set(-this.preStepVel.x / horizSpd, 0.22, -this.preStepVel.z / horizSpd)
          .normalize();
      } else {
        this.wreckNormal.set(-this.tmpForward.x, 0.22, -this.tmpForward.z).normalize();
      }
      wreckCause = 'cliff_impact';
      wreckImpactSpeed = this.preStepVel.length();
      s.vel.copy(this.wreckNormal).multiplyScalar(Math.max(8, horizSpd * 0.3));
      s.vel.y += 4.5;
      s.lastLandingEvent = 'hard_impact';
      s.lastLandingDamage = 100;
    } else if (s.pos.y < postGround.groundY + 0.45) {
      s.pos.y = postGround.groundY + 0.45;
      if (s.vel.y < 0) s.vel.y = 0;
    }

    // Wall & Cave Ceiling Collision
    this.preWallVel.copy(s.vel);
    const wallHit = track.resolveWallAndCeilingCollision(
      s.pos,
      s.vel,
      POD_CONFIG.wallCollisionRadius,
      POD_CONFIG.headOnWreckSpeedMs,
      POD_CONFIG.headOnWreckCosThreshold,
      {
        dt,
        usePodPhysics: true,
        bounceCooldownActive: this.wallBounceCooldown > 0,
        glanceMaxAngleDeg: POD_CONFIG.wallGlanceMaxAngleDeg,
        glanceBounceAngleRatio: POD_CONFIG.wallGlanceBounceAngleRatio,
        slideMaxAngleDeg: POD_CONFIG.wallSlideMaxAngleDeg,
        slideMinNormalSpeedMs: POD_CONFIG.wallSlideMinNormalSpeedMs,
        slideFrictionPerSec: POD_CONFIG.wallSlideFrictionPerSec,
        heavyDamping: POD_CONFIG.wallHeavyDamping,
        heavyRestitution: POD_CONFIG.wallHeavyRestitution,
      }
    );
    if (driveEnabled && wallHit.headOnWreck) {
      s.hullIntegrity = 0;
      s.lastLandingEvent = 'hard_impact';
      s.lastLandingDamage = 100;
      if (wreckCause === null) {
        wreckCause = 'wall_impact';
        wreckImpactSpeed = Math.max(wallHit.impactSpeed, this.preWallVel.length());
        this.wreckNormal.copy(s.vel).sub(this.preWallVel);
        if (this.wreckNormal.lengthSq() > 1e-4) {
          this.wreckNormal.normalize();
        } else {
          this.wreckNormal.set(0, 1, 0);
        }
      }
    } else if (wallHit.hitWall && wallHit.hitKind === 'wall') {
      if (wallHit.hitMode === 'slide') {
        // Smoothly rotate pod toward flying parallel to the wall at a realistic rate
        if (
          wallHit.tangentialSpeed > 2.0 &&
          (wallHit.wallNormalX !== 0 || wallHit.wallNormalZ !== 0)
        ) {
          const parallelYaw = Math.atan2(-s.vel.x, -s.vel.z);
          const yawDelta = Math.atan2(
            Math.sin(parallelYaw - s.yaw),
            Math.cos(parallelYaw - s.yaw)
          );
          const noseIntoWall = -(
            this.tmpForward.x * wallHit.wallNormalX +
            this.tmpForward.z * wallHit.wallNormalZ
          );
          const alignSpeedScale = THREE.MathUtils.clamp(
            wallHit.tangentialSpeed / POD_CONFIG.wallSlideDamageFullSpeedMs,
            0.15,
            1.0
          );
          const alignGain =
            (noseIntoWall > 0 ? POD_CONFIG.wallSlideAlignRate : POD_CONFIG.wallSlideAlignRate * 0.38) *
            alignSpeedScale;
          const maxStep = POD_CONFIG.wallSlideAlignMaxRateRadPerSec * dt;
          const yawStep = THREE.MathUtils.clamp(yawDelta * alignGain * dt, -maxStep, maxStep);
          s.yaw += yawStep;
          s.omegaYaw = THREE.MathUtils.lerp(
            s.omegaYaw,
            yawStep / dt,
            1 - Math.exp(-8.0 * dt)
          );
        }

        // Continuous wall-slide hull damage (5%/s scaled by tangential speed)
        if (driveEnabled && wallHit.tangentialSpeed > 2.0) {
          const speedScale = THREE.MathUtils.clamp(
            wallHit.tangentialSpeed / POD_CONFIG.wallSlideDamageFullSpeedMs,
            0,
            1
          );
          const slideDmg = POD_CONFIG.wallSlideHullDamageRate * speedScale * dt;
          s.hullIntegrity = Math.max(0, s.hullIntegrity - slideDmg);
          if (s.hullIntegrity <= 0 && wreckCause === null) {
            wreckCause = 'wall_impact';
            wreckImpactSpeed = Math.max(wallHit.tangentialSpeed, wallHit.impactSpeed);
            if (wallHit.wallNormalX !== 0 || wallHit.wallNormalZ !== 0) {
              this.wreckNormal
                .set(wallHit.wallNormalX, 0.15, wallHit.wallNormalZ)
                .normalize();
            } else {
              this.wreckNormal.set(0, 1, 0);
            }
          }
        }

        if (
          wallHit.tangentialSpeed > 18 &&
          this.wallSlideFxCooldown <= 0 &&
          s.lastLandingEvent === 'none'
        ) {
          this.wallSlideFxCooldown = 0.12;
          s.lastLandingEvent = 'wall_slide';
          s.lastImpactPan = wallHit.hitPan;
        }
      } else if (
        wallHit.hitMode === 'glance_bounce' ||
        wallHit.hitMode === 'heavy_bounce'
      ) {
        const isHeavy = wallHit.hitMode === 'heavy_bounce';
        this.wallBounceCooldown = POD_CONFIG.wallBounceCooldownSec;
        this.wallGripGraceTimer = POD_CONFIG.wallPostBounceGripGraceSec;

        // Realistically deflect pod heading away from wall without snapping back during tail-out drifts
        const reflSpeed = Math.hypot(s.vel.x, s.vel.z);
        if (
          reflSpeed > 1.0 &&
          (wallHit.wallNormalX !== 0 || wallHit.wallNormalZ !== 0)
        ) {
          const noseIntoWall = -(
            this.tmpForward.x * wallHit.wallNormalX +
            this.tmpForward.z * wallHit.wallNormalZ
          );
          const awayYawSign = Math.sign(
            -this.tmpRight.x * wallHit.wallNormalX -
              this.tmpRight.z * wallHit.wallNormalZ
          );
          const reflYaw = Math.atan2(-s.vel.x, -s.vel.z);
          const yawDelta = Math.atan2(
            Math.sin(reflYaw - s.yaw),
            Math.cos(reflYaw - s.yaw)
          );

          if (awayYawSign !== 0 && yawDelta * awayYawSign > 0) {
            if (noseIntoWall > 0) {
              // Nose was pointing into wall: immediately rotate partway toward bounce + kick omegaYaw
              const snapFrac = isHeavy ? 0.45 : 0.55;
              s.yaw += yawDelta * snapFrac;
              s.omegaYaw = THREE.MathUtils.clamp(
                s.omegaYaw * 0.25 + yawDelta * (isHeavy ? 3.8 : 4.6),
                -4.8,
                4.8
              );
              this.tmpForward.set(-Math.sin(s.yaw), 0, -Math.cos(s.yaw));
              this.tmpRight.set(Math.cos(s.yaw), 0, -Math.sin(s.yaw));
            } else {
              // Tail-first drift into outer wall: keep nose pointing into turn, add gentle assist
              s.omegaYaw = THREE.MathUtils.clamp(
                s.omegaYaw + yawDelta * 1.6,
                -4.8,
                4.8
              );
            }
          }

          // Tethered cockpit pendulum & engine roll kick away from wall
          const awayRightProj =
            wallHit.wallNormalX * this.tmpRight.x +
            wallHit.wallNormalZ * this.tmpRight.z;
          const kickScale = THREE.MathUtils.clamp(
            wallHit.impactSpeed / 35,
            0.25,
            isHeavy ? 1.5 : 1.25
          );
          this.cockpitLatVel += awayRightProj * kickScale * 5.2;
          this.rollVel -= awayRightProj * kickScale * 2.4;
        }

        const wallDmg = isHeavy
          ? wallHit.impactSpeed > 6
            ? THREE.MathUtils.clamp((wallHit.impactSpeed - 6) * 0.55, 5, 24)
            : 0
          : wallHit.impactSpeed > 8
            ? THREE.MathUtils.clamp((wallHit.impactSpeed - 8) * 0.35, 2, 14)
            : 0;

        if (driveEnabled && wallDmg > 0) {
          s.hullIntegrity = Math.max(0, s.hullIntegrity - wallDmg);
        }
        if (s.lastLandingEvent === 'none') {
          s.lastLandingEvent = 'wall_scrape';
          s.lastLandingDamage = wallDmg;
          s.lastImpactPan = wallHit.hitPan;
        }
        if (s.hullIntegrity <= 0 && wreckCause === null) {
          wreckCause = 'wall_impact';
          wreckImpactSpeed = wallHit.impactSpeed;
          this.wreckNormal.copy(s.vel).sub(this.preWallVel);
          if (this.wreckNormal.lengthSq() > 1e-4) {
            this.wreckNormal.normalize();
          } else {
            this.wreckNormal.set(0, 1, 0);
          }
        }
      } else if (wallHit.impactSpeed > 8) {
        // Cave ceiling scrape
        const wallDmg = THREE.MathUtils.clamp((wallHit.impactSpeed - 8) * 0.45, 2, 18);
        if (driveEnabled) {
          s.hullIntegrity = Math.max(0, s.hullIntegrity - wallDmg);
        }
        if (s.lastLandingEvent === 'none') {
          s.lastLandingEvent = 'wall_scrape';
          s.lastLandingDamage = wallDmg;
          s.lastImpactPan = wallHit.hitPan;
        }
        if (s.hullIntegrity <= 0 && wreckCause === null) {
          wreckCause = 'wall_impact';
          wreckImpactSpeed = wallHit.impactSpeed;
          this.wreckNormal.copy(s.vel).sub(this.preWallVel);
          if (this.wreckNormal.lengthSq() > 1e-4) {
            this.wreckNormal.normalize();
          } else {
            this.wreckNormal.set(0, 1, 0);
          }
        }
      }
    } else if (wallHit.hitWall && wallHit.impactSpeed > 8) {
      // Interior pillar / rock obstacle collisions (unchanged)
      const wallDmg = THREE.MathUtils.clamp((wallHit.impactSpeed - 8) * 0.45, 2, 18);
      if (driveEnabled) {
        s.hullIntegrity = Math.max(0, s.hullIntegrity - wallDmg);
      }
      if (s.lastLandingEvent === 'none') {
        s.lastLandingEvent =
          wallHit.hitKind === 'object' ? 'object_collision' : 'wall_scrape';
        s.lastLandingDamage = wallDmg;
        s.lastImpactPan = wallHit.hitPan;
      }
      if (s.hullIntegrity <= 0 && wreckCause === null) {
        wreckCause = 'wall_impact';
        wreckImpactSpeed = wallHit.impactSpeed;
        this.wreckNormal.copy(s.vel).sub(this.preWallVel);
        if (this.wreckNormal.lengthSq() > 1e-4) {
          this.wreckNormal.normalize();
        } else {
          this.wreckNormal.set(0, 1, 0);
        }
      }
    }

    // Slope Pitch Alignment
    if (s.isGrounded) {
      const forwardSlope =
        -(this.tmpNormal.x * this.tmpForward.x + this.tmpNormal.z * this.tmpForward.z) /
        Math.max(0.25, this.tmpNormal.y);
      const targetPitch = THREE.MathUtils.clamp(Math.atan(forwardSlope), -0.55, 0.55);
      s.pitch = THREE.MathUtils.lerp(
        s.pitch,
        targetPitch,
        1 - Math.exp(-POD_CONFIG.slopePitchAlignRate * dt)
      );
    } else {
      s.pitch = Math.max(
        -0.48,
        s.pitch - POD_CONFIG.airPitchNoseDropRate * dt
      );
    }
    this.pitchVel = (s.pitch - this.prevPitch) / dt;
    this.prevPitch = s.pitch;

    // 8. Articulated Tethered Cockpit Pendulum Dynamics (6-DOF dangling sled)
    const curFwdSpeed = s.vel.x * this.tmpForward.x + s.vel.z * this.tmpForward.z;
    const curLatSpeed = s.vel.x * this.tmpRight.x + s.vel.z * this.tmpRight.z;

    const angAccel = THREE.MathUtils.clamp(
      (s.omegaYaw - this.prevOmegaYaw) / dt,
      -25,
      25
    );
    this.prevOmegaYaw = s.omegaYaw;

    const vertAccel = THREE.MathUtils.clamp(
      (s.vel.y - this.prevVelY) / dt,
      -95,
      95
    );
    this.prevVelY = s.vel.y;

    const fwdAccel = THREE.MathUtils.clamp(
      (curFwdSpeed - this.prevFwdSpeed) / dt,
      -80,
      80
    );
    this.prevFwdSpeed = curFwdSpeed;

    const latAccel = THREE.MathUtils.clamp(
      (curLatSpeed - this.prevLatSpeed) / dt,
      -80,
      80
    );
    this.prevLatSpeed = curLatSpeed;

    // Effective tether tension scales pendulum restoring stiffness:
    // slack & loose at idle/coasting/reversing, tighter & snappier under high thrust/speed
    const avgFwdPower = Math.max(0, (effLeft + effRight) * 0.5);
    const speedTension = THREE.MathUtils.clamp(Math.abs(curFwdSpeed) / 90, 0, 1);
    const thrustTension = THREE.MathUtils.clamp(
      avgFwdPower + s.landingBoost * 0.65 + (s.nitroActive ? 0.55 : 0),
      0,
      1.5
    );
    const tetherTension = THREE.MathUtils.clamp(
      0.18 + speedTension * 0.45 + thrustTension * 0.45,
      0.12,
      1.35
    );

    // 8a. Lateral Pendulum Swing (+X = right / outside of a left turn)
    const centrifugalThrow = curFwdSpeed * s.omegaYaw;
    const rawLatForce =
      centrifugalThrow * 0.022 +
      s.omegaYaw * 0.32 +
      angAccel * 0.065 -
      latAccel * 0.014 +
      curLatSpeed * 0.024 +
      diff * 0.28;
    const targetCockpitLat = 1.42 * Math.tanh(rawLatForce / 1.15);

    const wLat = THREE.MathUtils.lerp(3.1, 5.4, Math.min(1, tetherTension));
    const zLat = s.isGrounded ? 0.34 : 0.26;
    const latSpringAccel =
      wLat * wLat * (targetCockpitLat - s.cockpitLatOffset) -
      2 * zLat * wLat * this.cockpitLatVel;
    this.cockpitLatVel += latSpringAccel * dt;
    s.cockpitLatOffset += this.cockpitLatVel * dt;
    if (Math.abs(s.cockpitLatOffset) > 1.52) {
      s.cockpitLatOffset = Math.sign(s.cockpitLatOffset) * 1.52;
      this.cockpitLatVel *= -0.25;
    }

    // 8b. Trailing Yaw Alignment (nose pulled toward engines, tail whips outward)
    const tetherAlignYaw = Math.atan2(s.cockpitLatOffset, 5.4);
    const targetCockpitYaw = THREE.MathUtils.clamp(
      tetherAlignYaw * 1.15 +
        this.cockpitLatVel * 0.055 +
        s.omegaYaw * 0.06 -
        angAccel * 0.012,
      -0.44,
      0.44
    );
    const wYaw = 5.4;
    const zYaw = 0.36;
    this.cockpitYawVel +=
      (wYaw * wYaw * (targetCockpitYaw - s.cockpitYawOffset) -
        2 * zYaw * wYaw * this.cockpitYawVel) *
      dt;
    s.cockpitYawOffset += this.cockpitYawVel * dt;
    s.cockpitYawOffset = THREE.MathUtils.clamp(s.cockpitYawOffset, -0.52, 0.52);

    // 8c. Decoupled Hammock / Pendulum Roll (lags behind engine bank + tilts with lateral swing)
    const targetCockpitRoll = THREE.MathUtils.clamp(
      -s.roll * 0.46 -
        this.rollVel * 0.14 +
        s.cockpitLatOffset * 0.22 +
        this.cockpitLatVel * 0.065 -
        diff * 0.12,
      -0.62,
      0.62
    );
    const wRoll = 4.3;
    const zRoll = 0.33;
    this.cockpitRollVel +=
      (wRoll * wRoll * (targetCockpitRoll - s.cockpitRollOffset) -
        2 * zRoll * wRoll * this.cockpitRollVel) *
      dt;
    s.cockpitRollOffset += this.cockpitRollVel * dt;
    s.cockpitRollOffset = THREE.MathUtils.clamp(s.cockpitRollOffset, -0.68, 0.68);

    // 8d. Vertical Dangle, Gravity Sag, Jump Float & Landing Bounce
    const gravitySag = THREE.MathUtils.lerp(-0.28, 0.08, Math.min(1, tetherTension));
    const airFloat = !s.isGrounded ? THREE.MathUtils.clamp(-s.vel.y * 0.018, -0.15, 0.38) : 0;
    const targetCockpitVert = THREE.MathUtils.clamp(
      gravitySag + airFloat - vertAccel * 0.013 - this.pitchVel * 0.42,
      -0.78,
      0.92
    );
    const wVert = s.isGrounded ? 5.2 : 3.6;
    const zVert = s.isGrounded ? 0.34 : 0.28;
    this.cockpitVertVel +=
      (wVert * wVert * (targetCockpitVert - s.cockpitVertOffset) -
        2 * zVert * wVert * this.cockpitVertVel) *
      dt;
    s.cockpitVertOffset += this.cockpitVertVel * dt;

    const minVertForGround = Math.max(-0.82, -(s.clearance + 0.35));
    if (s.cockpitVertOffset < minVertForGround) {
      s.cockpitVertOffset = minVertForGround;
      if (this.cockpitVertVel < 0) this.cockpitVertVel *= -0.35;
    } else if (s.cockpitVertOffset > 0.98) {
      s.cockpitVertOffset = 0.98;
      if (this.cockpitVertVel > 0) this.cockpitVertVel *= -0.25;
    }

    // 8e. Nose-Tethered Pitch (tail sags when cabin drops low, lifts when floating, lags engine pitch)
    const targetCockpitPitch = THREE.MathUtils.clamp(
      -s.cockpitVertOffset * 0.26 -
        this.cockpitVertVel * 0.035 -
        this.pitchVel * 0.28 +
        fwdAccel * 0.0022,
      -0.36,
      0.38
    );
    const wPitch = 5.3;
    const zPitch = 0.36;
    this.cockpitPitchVel +=
      (wPitch * wPitch * (targetCockpitPitch - s.cockpitPitchOffset) -
        2 * zPitch * wPitch * this.cockpitPitchVel) *
      dt;
    s.cockpitPitchOffset += this.cockpitPitchVel * dt;
    s.cockpitPitchOffset = THREE.MathUtils.clamp(s.cockpitPitchOffset, -0.42, 0.44);

    // 8f. Fore/Aft Tether Surge + Geometric Spherical Tether Arc Pull-In
    const elasticSurgeTarget = THREE.MathUtils.clamp(
      fwdAccel * 0.0085 +
        (s.landingBoost * 0.16 + (s.nitroActive ? 0.14 : 0)) -
        (effLeft < -0.05 || effRight < -0.05 ? 0.24 : 0),
      -0.46,
      0.38
    );
    const arcPullIn =
      -(
        s.cockpitLatOffset * s.cockpitLatOffset +
        s.cockpitVertOffset * s.cockpitVertOffset
      ) / 11.4;
    const targetCockpitLong = elasticSurgeTarget + arcPullIn;
    const wLong = 5.8;
    const zLong = 0.42;
    this.cockpitLongVel +=
      (wLong * wLong * (targetCockpitLong - s.cockpitLongOffset) -
        2 * zLong * wLong * this.cockpitLongVel) *
      dt;
    s.cockpitLongOffset += this.cockpitLongVel * dt;
    s.cockpitLongOffset = THREE.MathUtils.clamp(s.cockpitLongOffset, -0.78, 0.48);

    s.cockpitLatVel = this.cockpitLatVel;
    s.cockpitVertVel = this.cockpitVertVel;

    // 9. Independent Twin-Engine Elastic Hover & Surge Motion (~50% of cabin dangle)
    const dPLeft = THREE.MathUtils.clamp((s.pLeft - this.prevPLeft) / dt, -15, 15);
    const dPRight = THREE.MathUtils.clamp((s.pRight - this.prevPRight) / dt, -15, 15);
    this.prevPLeft = s.pLeft;
    this.prevPRight = s.pRight;

    const leftTerrainDelta = pL.found
      ? THREE.MathUtils.clamp(pL.groundY - avgGroundY, -0.7, 0.7)
      : 0;
    const rightTerrainDelta = pR.found
      ? THREE.MathUtils.clamp(pR.groundY - avgGroundY, -0.7, 0.7)
      : 0;

    const engSharedLat = 0.38 * Math.tanh(rawLatForce / 1.35);
    const binderSpreadBase =
      0.045 * avgFwdPower +
      0.065 * s.landingBoost +
      (s.nitroActive ? 0.065 : 0);
    const minEngY = Math.max(-0.42, -(s.clearance - 0.55));

    this.stepSingleEngineMotion(
      s.engineLeftOffset,
      this.engineLeftVel,
      -1,
      s.pLeft,
      s.pRight,
      dPLeft,
      leftTerrainDelta,
      engSharedLat,
      binderSpreadBase,
      gravitySag,
      airFloat,
      vertAccel,
      fwdAccel,
      angAccel,
      minEngY,
      dt
    );
    this.stepSingleEngineMotion(
      s.engineRightOffset,
      this.engineRightVel,
      1,
      s.pRight,
      s.pLeft,
      dPRight,
      rightTerrainDelta,
      engSharedLat,
      binderSpreadBase,
      gravitySag,
      airFloat,
      vertAccel,
      fwdAccel,
      angAccel,
      minEngY,
      dt
    );

    s.speedMs = s.vel.length();
    s.speedKmh = s.speedMs * 3.6;

    if (wasAlive && s.hullIntegrity <= 0) {
      const info = this.lastWreckInfo;
      info.cause = wreckCause ?? 'ground_impact';
      info.preImpactVel.copy(this.preStepVel);
      info.impactNormal.copy(this.wreckNormal);
      info.impactSpeed =
        wreckImpactSpeed > 0 ? wreckImpactSpeed : this.preStepVel.length();
      info.omegaYaw = s.omegaYaw;
      info.pitchVel = this.pitchVel;
      info.rollVel = this.rollVel;
      info.overheatedLeft = s.overheatedLeft || leftJustOverheated;
      info.overheatedRight = s.overheatedRight || rightJustOverheated;
      info.pLeftAtWreck = pLeftBefore;
      info.pRightAtWreck = pRightBefore;
    }
  }

  private resetEngineMotion(m: EngineMotionOffset): void {
    m.x = 0;
    m.y = 0;
    m.z = 0;
    m.pitch = 0;
    m.yaw = 0;
    m.roll = 0;
  }

  private stepSingleEngineMotion(
    off: EngineMotionOffset,
    vel: EngineMotionOffset,
    side: -1 | 1,
    sidePower: number,
    otherPower: number,
    dPSide: number,
    terrainDelta: number,
    sharedLat: number,
    binderSpreadBase: number,
    gravitySag: number,
    airFloat: number,
    vertAccel: number,
    fwdAccel: number,
    angAccel: number,
    minY: number,
    dt: number
  ): void {
    const s = this.state;
    const reverseKick = sidePower < -0.05 ? 1 : 0;

    // Lateral sway + plasma binder breathing
    const targetX = THREE.MathUtils.clamp(
      sharedLat + side * (binderSpreadBase - reverseKick * 0.045),
      -0.42,
      0.42
    );
    const wX = 5.6;
    const zX = s.isGrounded ? 0.38 : 0.3;
    vel.x += (wX * wX * (targetX - off.x) - 2 * zX * wX * vel.x) * dt;
    off.x = THREE.MathUtils.clamp(off.x + vel.x * dt, -0.44, 0.44);

    // Independent vertical hover bob, per-side terrain tracking & landing bounce (~50% of cabin)
    const targetY = THREE.MathUtils.clamp(
      terrainDelta * 0.42 +
        gravitySag * 0.38 +
        airFloat * 0.52 -
        vertAccel * 0.0065 +
        this.pitchVel * 0.18 +
        Math.max(0, sidePower) * 0.08 -
        reverseKick * 0.1,
      -0.4,
      0.44
    );
    const wY = s.isGrounded ? 5.6 : 4.1;
    const zY = s.isGrounded ? 0.36 : 0.29;
    vel.y += (wY * wY * (targetY - off.y) - 2 * zY * wY * vel.y) * dt;
    off.y += vel.y * dt;
    if (off.y < minY) {
      off.y = minY;
      if (vel.y < 0) vel.y *= -0.3;
    } else if (off.y > 0.46) {
      off.y = 0.46;
      if (vel.y > 0) vel.y *= -0.25;
    }

    // Differential fore/aft thrust surge (-Z = engine pulling ahead on binder)
    const targetZ = THREE.MathUtils.clamp(
      -sidePower * 0.34 +
        (otherPower - sidePower) * 0.12 -
        s.landingBoost * 0.14 -
        (s.nitroActive ? 0.12 : 0) -
        fwdAccel * 0.0024 +
        reverseKick * 0.14,
      -0.46,
      0.36
    );
    const wZ = 6.2;
    const zZ = 0.4;
    vel.z += (wZ * wZ * (targetZ - off.z) - 2 * zZ * wZ * vel.z) * dt;
    off.z = THREE.MathUtils.clamp(off.z + vel.z * dt, -0.48, 0.38);

    // Pitch: thrust vector kick, reverse airbrake nose-dip & vertical bounce pitch
    const targetPitch = THREE.MathUtils.clamp(
      sidePower * 0.085 -
        reverseKick * 0.11 +
        dPSide * 0.014 -
        this.pitchVel * 0.15 -
        vel.y * 0.032 -
        off.y * 0.11,
      -0.21,
      0.22
    );
    const wP = 5.9;
    const zP = 0.38;
    vel.pitch += (wP * wP * (targetPitch - off.pitch) - 2 * zP * wP * vel.pitch) * dt;
    off.pitch = THREE.MathUtils.clamp(off.pitch + vel.pitch * dt, -0.23, 0.24);

    // Yaw: subtle cant/swivel into turns & asymmetric plasma-binder skew
    const targetYaw = THREE.MathUtils.clamp(
      s.omegaYaw * 0.12 +
        angAccel * 0.015 -
        side * (sidePower - otherPower) * 0.065 +
        off.x * 0.14,
      -0.22,
      0.22
    );
    const wYaw = 6.1;
    const zYaw = 0.38;
    vel.yaw += (wYaw * wYaw * (targetYaw - off.yaw) - 2 * zYaw * wYaw * vel.yaw) * dt;
    off.yaw = THREE.MathUtils.clamp(off.yaw + vel.yaw * dt, -0.24, 0.24);

    // Roll: loose turbine roll lag, gyroscopic spool kick & terrain camber tilt
    const targetRoll = THREE.MathUtils.clamp(
      -s.roll * 0.16 -
        this.rollVel * 0.085 +
        off.x * 0.18 +
        side * dPSide * 0.026 +
        side * terrainDelta * 0.18,
      -0.28,
      0.28
    );
    const wRoll = 5.3;
    const zRoll = 0.35;
    vel.roll += (wRoll * wRoll * (targetRoll - off.roll) - 2 * zRoll * wRoll * vel.roll) * dt;
    off.roll = THREE.MathUtils.clamp(off.roll + vel.roll * dt, -0.32, 0.32);
  }

  /**
   * Micro-hop hard-landing scaling:
   * - Below 0.35s air time (too brief for coast-and-flare): 0 hull damage, scaled bump slowdown (10–19%).
   * - 0.35s–0.60s: hull damage and speed loss smoothly ramp to full hard-impact values (up to 55% dmg, 35% slowdown).
   */
  private computeHardLandingImpact(
    airTime: number,
    minAirTime: number,
    rawImpactSpeed: number
  ): { dmg: number; speedRetain: number } {
    const excess = rawImpactSpeed - POD_CONFIG.safeImpactSpeed;
    const fullDmg = THREE.MathUtils.clamp(
      excess * excess * POD_CONFIG.damagePerExcessSpeedSq,
      6,
      55
    );
    const dmgScale = THREE.MathUtils.clamp((airTime - 0.35) / 0.25, 0, 1);
    const slowScale = THREE.MathUtils.clamp(
      (airTime - minAirTime) / Math.max(0.05, 0.6 - minAirTime),
      0,
      1
    );
    return {
      dmg: dmgScale > 0 ? fullDmg * dmgScale : 0,
      speedRetain: THREE.MathUtils.lerp(0.9, 0.65, slowScale),
    };
  }

  private resetAirSequenceTrackers(): void {
    this.state.airTime = 0;
    this.state.enginesOffTime = 0;
    this.state.coastReady = false;
    this.flareWindowPeakMinThrust = 0;
    this.peakAirImpactSpeed = 0;
    this.ignitionStartedInFlareWindow = false;
  }

  private spoolEngine(current: number, target: number, dt: number): number {
    let rate: number = POD_CONFIG.spoolDownRate;
    if (target < 0) {
      rate = POD_CONFIG.reverseSnapRate;
    } else if (target > current) {
      rate = POD_CONFIG.spoolUpRate;
    }
    return THREE.MathUtils.lerp(current, target, 1 - Math.exp(-rate * dt));
  }

  private updateEngineHeat(
    heat: number,
    overheated: boolean,
    target: number,
    dt: number,
    nitroOverrideRate: number | null,
    extraCoolRate: number,
    heatRateMult = 1.0,
    coolRateMult = 1.0
  ): { heat: number; overheated: boolean } {
    if (overheated) {
      const nextHeat = Math.max(
        0,
        heat - (POD_CONFIG.coolRateIdle + extraCoolRate) * coolRateMult * dt
      );
      return {
        heat: nextHeat,
        overheated: nextHeat > POD_CONFIG.overheatRecoverThreshold,
      };
    }

    let deltaPerSec: number;
    if (nitroOverrideRate !== null) {
      deltaPerSec = nitroOverrideRate;
    } else {
      // Piecewise linear scaling between 0%, 30%, 70%, and 100% power anchors (0%/s equilibrium at 80%)
      const p = THREE.MathUtils.clamp(Math.abs(target), 0, 1);
      if (p >= 0.7) {
        deltaPerSec = THREE.MathUtils.lerp(
          -POD_CONFIG.coolRate70,
          POD_CONFIG.overheatRate100,
          (p - 0.7) / 0.3
        );
      } else if (p >= 0.3) {
        deltaPerSec = THREE.MathUtils.lerp(
          -POD_CONFIG.coolRate30,
          -POD_CONFIG.coolRate70,
          (p - 0.3) / 0.4
        );
      } else {
        deltaPerSec = THREE.MathUtils.lerp(
          -POD_CONFIG.coolRateIdle,
          -POD_CONFIG.coolRate30,
          p / 0.3
        );
      }
      deltaPerSec -= extraCoolRate;
    }

    if (deltaPerSec > 0) {
      deltaPerSec *= heatRateMult;
    } else if (deltaPerSec < 0) {
      deltaPerSec *= coolRateMult;
    }

    const nextHeat = THREE.MathUtils.clamp(heat + deltaPerSec * dt, 0, 100);
    return {
      heat: nextHeat,
      overheated: nextHeat >= 100,
    };
  }
}
