import * as THREE from 'three';
import type { PodTelemetry } from '../types';

/** How much of the cockpit's lean and swing the pilot's head follows; the rest shows as cabin movement. */
const HEAD_FOLLOW = 0.6;
/** Resting gaze, slightly below the horizon so the road and both engines stay in frame. */
const GAZE_PITCH_RAD = -0.045;

/**
 * First person view from the pilot's seat. The eye is fixed to the cockpit, so the canopy never
 * clips into view, while the head is partly stabilised: the cockpit swings on its tethers around a
 * calmer horizon.
 */
export class CockpitCamera {
  private readonly euler = new THREE.Euler(0, 0, 0, 'YXZ');
  private pitch = 0;
  private roll = 0;
  private yawLead = 0;
  private trauma = 0;
  private shakeTime = 0;
  private snapNext = true;

  /** Jump to the seat on the next update instead of easing in (new run, respawn, view switch). */
  public snap(): void {
    this.snapNext = true;
    this.trauma = 0;
  }

  public addTrauma(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  public holdTrauma(level: number): void {
    this.trauma = Math.max(this.trauma, Math.min(1, level));
  }

  /** `eye` is the pilot's eye point; its world matrix must be current. */
  public update(
    camera: THREE.PerspectiveCamera,
    eye: THREE.Object3D,
    t: PodTelemetry,
    dt: number
  ): void {
    camera.position.setFromMatrixPosition(eye.matrixWorld);

    // Look into the corner and, when airborne, towards where the pod is going to land
    const lead = THREE.MathUtils.clamp(t.omegaYaw * 0.11, -0.16, 0.16);
    const fall = t.isGrounded ? 0 : THREE.MathUtils.clamp(t.vel.y * 0.006, -0.16, 0.05);
    const wantYaw = lead + t.cockpitYawOffset * HEAD_FOLLOW;
    const wantPitch = GAZE_PITCH_RAD + (t.pitch + t.cockpitPitchOffset) * HEAD_FOLLOW + fall;
    const wantRoll = (t.roll + t.cockpitRollOffset) * HEAD_FOLLOW;

    const ease = this.snapNext ? 1 : 1 - Math.exp(-11 * dt);
    this.yawLead += (wantYaw - this.yawLead) * ease;
    this.pitch += (wantPitch - this.pitch) * ease;
    this.roll += (wantRoll - this.roll) * ease;

    let shakePitch = 0;
    let shakeYaw = 0;
    let shakeRoll = 0;
    if (this.trauma > 0.001) {
      // Smooth noise instead of per-frame jitter: a shaking horizon this close is hard to read
      this.shakeTime += dt;
      const s = this.shakeTime;
      const amp = this.trauma * this.trauma * 0.038;
      shakePitch = amp * (Math.sin(s * 47) * 0.6 + Math.sin(s * 71 + 1.3) * 0.4);
      shakeYaw = amp * 0.7 * (Math.sin(s * 41 + 2.1) * 0.6 + Math.sin(s * 67 + 0.4) * 0.4);
      shakeRoll = amp * 0.8 * Math.sin(s * 37 + 0.9);
      this.trauma = Math.max(0, this.trauma - dt * 2.2);
    }

    // The heading itself is never eased, so steering stays as direct as in the chase view
    this.euler.set(
      this.pitch + shakePitch,
      t.yaw + this.yawLead + shakeYaw,
      this.roll + shakeRoll
    );
    camera.quaternion.setFromEuler(this.euler);

    const speedFrac = THREE.MathUtils.clamp(t.speedMs / 80, 0, 1);
    const boost = Math.max(
      THREE.MathUtils.clamp((t.speedMs - 80) / 34, 0, 1),
      t.landingBoost * 0.75,
      t.nitroActive ? 0.85 : 0
    );
    const portrait =
      camera.aspect < 1 ? THREE.MathUtils.clamp((1 - camera.aspect) * 28, 0, 18) : 0;
    const targetFov = THREE.MathUtils.lerp(68, 78, speedFrac) + boost * 7 + portrait;
    if (this.snapNext || Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov = this.snapNext
        ? targetFov
        : THREE.MathUtils.lerp(camera.fov, targetFov, 1 - Math.exp(-7.5 * dt));
      camera.updateProjectionMatrix();
    }
    this.snapNext = false;
  }
}
