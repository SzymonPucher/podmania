import { POD_CONFIG } from '../pod/PodConfig';
import type { InputSnapshot, PodTelemetry } from '../types';
import type { AiRacingLine } from './AiRacingLine';

export interface AiSkill {
  /** Multiplier on the racing line's target speed. */
  speedScale: number;
  /** Permanent lateral preference from the racing line (m), so the field does not drive in single file. */
  laneBias: number;
  /** Multiplier on the steering look-ahead distance (higher = smoother, later turn-in). */
  lookAheadScale: number;
  /** Highest forward throttle the driver uses on the ground (0..1). */
  maxThrottle: number;
}

function wrapAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Turns the racing line into engine inputs for one AI pod.
 *
 * The pod steers by differential thrust (right engine stronger = turn left, +yaw), so the
 * driver uses pure pursuit: aim at a look-ahead point on the line, convert the heading
 * error to a desired yaw rate, and feed-forward the thrust difference that holds that
 * yaw rate in the physics model. It also manages engine heat and the airborne rules
 * (no thrust high in the air, fire the engines just before touchdown).
 */
export class AiDriver {
  public readonly input: InputSnapshot = {
    targetLeft: 0,
    targetRight: 0,
    leftActiveCode: null,
    rightActiveCode: null,
    spaceHeld: false,
    gamepadConnected: false,
  };

  /** Extra lateral offset requested for overtaking / avoiding (m). */
  public desiredShift = 0;
  private shift = 0;
  /** Rubber-band multiplier applied on top of the skill's speed scale. */
  public paceScale = 1;

  constructor(public readonly skill: AiSkill) {}

  public reset(): void {
    this.desiredShift = 0;
    this.shift = 0;
    this.paceScale = 1;
    this.idle();
  }

  public idle(): void {
    this.input.targetLeft = 0;
    this.input.targetRight = 0;
  }

  public update(st: PodTelemetry, line: AiRacingLine, idx: number, dt: number): void {
    const speed = Math.hypot(st.vel.x, st.vel.z);

    // Ease the overtaking offset in and out so the pod does not snap sideways.
    const shiftRate = 4.5 * dt;
    this.shift += Math.max(-shiftRate, Math.min(shiftRate, this.desiredShift - this.shift));

    // --- Steering: pure pursuit on the (shifted) racing line ---
    const lookAheadM = (9 + speed * 0.42) * this.skill.lookAheadScale;
    const tIdx = line.indexAtDistance(line.dist[idx] + lookAheadM);
    const lim = Math.max(0, line.halfWidth[tIdx] - 5);
    const lat = Math.max(
      -lim,
      Math.min(lim, line.offset[tIdx] + this.skill.laneBias + this.shift)
    );
    const tx = line.cx[tIdx] + line.rx[tIdx] * lat;
    const tz = line.cz[tIdx] + line.rz[tIdx] * lat;
    const targetYaw = Math.atan2(-(tx - st.pos.x), -(tz - st.pos.z));
    const headingErr = wrapAngle(targetYaw - st.yaw);

    const speedFactor = 1 / (1 + (speed / 80) * (1 - POD_CONFIG.highSpeedTurnScale));
    const yawDamp = st.isGrounded ? POD_CONFIG.yawDampingGrounded : POD_CONFIG.yawDampingAirborne;
    const desiredOmega = Math.max(-2.6, Math.min(2.6, headingErr * 3.2));
    let diff =
      (desiredOmega * yawDamp) / (POD_CONFIG.baseTurnAccel * speedFactor) +
      (desiredOmega - st.omegaYaw) * 0.35;
    diff = Math.max(-1.7, Math.min(1.7, diff));

    // --- Throttle: track the speed profile a little ahead of the pod ---
    const sIdx = line.indexAtDistance(line.dist[idx] + 6 + speed * 0.25);
    const vTarget = line.targetSpeed[sIdx] * this.skill.speedScale * this.paceScale;
    const err = vTarget - speed;
    let base: number;
    if (err > 3) base = this.skill.maxThrottle;
    else if (err > -2) base = 0.55 + err * 0.12;
    else if (err > -9) base = 0.1;
    else base = -0.6;
    // A big heading error means we are off line: ease off so the turn can happen.
    if (Math.abs(headingErr) > 0.7 && speed > 30) base = Math.min(base, 0.2);

    let left = base - diff * 0.5;
    let right = base + diff * 0.5;
    const over = Math.max(left, right) - 1;
    if (over > 0) {
      left -= over;
      right -= over;
    }

    // --- Heat management: 80% power is heat-neutral, so back off before overheating ---
    left = Math.min(left, this.heatCap(st.heatLeft));
    right = Math.min(right, this.heatCap(st.heatRight));

    // --- Airborne rules ---
    // Same technique a good player uses: cut both engines as soon as the pod leaves the
    // ground (>= minEnginesOffSec of coasting arms the landing), then fire both engines in
    // the flare window just before touchdown for a vector-boost landing instead of a hard impact.
    // On long jumps the track keeps curving under the pod, so it still steers in the air with
    // pure counter-thrust (one engine forward, one reverse), but stops early enough to coast
    // for the landing again.
    if (!st.isGrounded) {
      const tti = st.timeToImpact;
      if (st.coastReady && tti <= POD_CONFIG.thrustFlareWindowSec) {
        left = 1;
        right = 1;
      } else if (tti > 0.55 && Math.abs(diff) > 0.12) {
        const high = st.clearance > POD_CONFIG.highAirDamageClearance;
        const k = Math.max(-1, Math.min(1, diff)) * (high ? 0.45 : 0.8);
        left = -k;
        right = k;
      } else {
        left = 0;
        right = 0;
      }
      this.input.targetLeft = left;
      this.input.targetRight = right;
      return;
    }

    this.input.targetLeft = Math.max(-1, Math.min(1, left));
    this.input.targetRight = Math.max(-1, Math.min(1, right));
  }

  private heatCap(heat: number): number {
    if (heat > 93) return 0.45;
    if (heat > 82) return 0.78;
    return 1;
  }
}
