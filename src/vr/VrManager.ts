import * as THREE from 'three';
import type { PodModificationId, PodTelemetry, RaceState, VrInputState } from '../types';

/** Comfortable partial pitch/roll follow in VR so the horizon stays calm and avoids motion sickness. */
const VR_PITCH_ROLL_FOLLOW = 0.3;
const VR_TRIGGER_DEADZONE = 0.05;
const VR_STICK_DEADZONE = 0.16;
const VR_STICK_SATURATION = 0.92;

/** Standard `xr-standard` Meta Quest 2 / Oculus Touch button indices. */
const XR_BTN_TRIGGER = 0; // Index trigger -> forward thrust 0..100%
const XR_BTN_GRIP = 1; // Side grip / squeeze -> reverse -30%
const XR_BTN_THUMBSTICK = 3; // Stick press (Left = Pause/Resume, Right = Restart)
const XR_BTN_PRIMARY = 4; // X (left) / A (right) -> Nitro / Coolant
const XR_BTN_SECONDARY = 5; // Y (left) -> Recenter VR, B (right) -> Respawn CP

export interface VrCallbacks {
  onSupportChange?: (supported: boolean) => void;
  onSessionStart?: () => void;
  onSessionEnd?: () => void;
  onRespawn?: () => void;
  onRestart?: () => void;
  onPauseToggle?: () => void;
  onAnyInteraction?: () => void;
}

export interface VrHudSnapshot {
  raceState: RaceState;
  speedKmh: number;
  raceTimeMs: number;
  countdownSec: number;
  cpNum: number;
  totalCps: number;
  lap: number;
  totalLaps: number;
  hullIntegrity: number;
  mod: PodModificationId;
  modTankSec: number;
  modTankMaxSec: number;
  statusBanner: string;
}

function mapVrTrigger(raw: number): number {
  if (raw <= VR_TRIGGER_DEADZONE) return 0;
  return Math.min(1, (raw - VR_TRIGGER_DEADZONE) / (1 - VR_TRIGGER_DEADZONE));
}

function mapVrStickY(rawAxisY: number): number {
  const up = -rawAxisY;
  const mag = Math.abs(up);
  if (mag <= VR_STICK_DEADZONE) return 0;
  const norm = Math.min(
    1,
    (mag - VR_STICK_DEADZONE) / (VR_STICK_SATURATION - VR_STICK_DEADZONE)
  );
  return up > 0 ? norm : -0.3 * norm;
}

function formatVrTime(ms: number): string {
  const totalSec = Math.max(0, ms) / 1000;
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec - mins * 60;
  const secStr = secs < 10 ? `0${secs.toFixed(2)}` : secs.toFixed(2);
  return `${mins}:${secStr}`;
}

/**
 * Manages WebXR immersive-vr sessions for Meta Quest 2:
 * - Seated first-person cockpit camera rig with horizon stabilization & Y-button recentering
 * - Oculus Touch controller polling (Triggers = forward, Grips = -30% reverse, A/X = Nitro/Coolant,
 *   B = Respawn, Y = Recenter, L-Stick click = Pause, R-Stick click = Restart)
 * - Lightweight 3D in-cockpit VR HUD overlay for countdown, timer, speed, hull & status banners
 */
export class VrManager {
  public readonly rig = new THREE.Group();
  private readonly recenterGroup = new THREE.Group();

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly callbacks: VrCallbacks;

  private session: XRSession | null = null;
  private supported = false;
  private presenting = false;
  private needsRecenter = true;

  private readonly rigEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  private smoothedPitch = 0;
  private smoothedRoll = 0;
  private snapNext = true;

  private readonly tmpHeadForward = new THREE.Vector3();
  private readonly tmpHeadPos = new THREE.Vector3();
  private readonly tmpEyePos = new THREE.Vector3();

  // Edge-trigger state for Oculus Touch buttons
  private prevRespawnPressed = false;
  private prevRecenterPressed = false;
  private prevPausePressed = false;
  private prevRestartPressed = false;

  private readonly inputState: VrInputState = {
    active: false,
    leftThrottle: 0,
    rightThrottle: 0,
    abilityHeld: false,
  };

  // Lightweight 3D VR HUD floating gently above the cockpit dashboard
  private readonly hudCanvas: HTMLCanvasElement;
  private readonly hudCtx: CanvasRenderingContext2D;
  private readonly hudTexture: THREE.CanvasTexture;
  private readonly hudMesh: THREE.Mesh;
  private lastHudDrawMs = 0;
  private statusBanner = '';
  private statusBannerUntilMs = 0;

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    callbacks: VrCallbacks = {}
  ) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.callbacks = callbacks;

    this.renderer.xr.enabled = true;
    this.renderer.xr.setReferenceSpaceType('local');

    this.rig.name = 'vr-cockpit-rig';
    this.recenterGroup.name = 'vr-recenter-group';
    this.rig.add(this.recenterGroup);
    this.scene.add(this.rig);

    this.hudCanvas = document.createElement('canvas');
    this.hudCanvas.width = 512;
    this.hudCanvas.height = 160;
    this.hudCtx = this.hudCanvas.getContext('2d', { willReadFrequently: true })!;
    this.hudTexture = new THREE.CanvasTexture(this.hudCanvas);
    this.hudTexture.colorSpace = THREE.SRGBColorSpace;
    this.hudTexture.minFilter = THREE.LinearFilter;
    this.hudTexture.generateMipmaps = false;

    const hudGeo = new THREE.PlaneGeometry(0.68, 0.2125);
    const hudMat = new THREE.MeshBasicMaterial({
      map: this.hudTexture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    this.hudMesh = new THREE.Mesh(hudGeo, hudMat);
    this.hudMesh.position.set(0, 0.24, -1.05);
    this.hudMesh.rotation.x = 0.08;
    this.hudMesh.renderOrder = 999;
    this.hudMesh.visible = false;
    this.rig.add(this.hudMesh);

    void this.detectSupport();
  }

  public isSupported(): boolean {
    return this.supported;
  }

  public isPresenting(): boolean {
    return this.presenting;
  }

  public snap(): void {
    this.snapNext = true;
  }

  public recenter(): void {
    this.needsRecenter = true;
  }

  public showBanner(text: string, durationMs = 2200): void {
    this.statusBanner = text;
    this.statusBannerUntilMs = performance.now() + durationMs;
  }

  private async detectSupport(): Promise<void> {
    if (typeof navigator === 'undefined' || !navigator.xr) {
      this.supported = false;
      this.callbacks.onSupportChange?.(false);
      return;
    }
    try {
      this.supported = await navigator.xr.isSessionSupported('immersive-vr');
    } catch {
      this.supported = false;
    }
    this.callbacks.onSupportChange?.(this.supported);
  }

  public async toggleVr(): Promise<void> {
    if (this.presenting) {
      await this.exitVr();
    } else {
      await this.enterVr();
    }
  }

  public async enterVr(): Promise<boolean> {
    if (this.presenting) return true;
    if (typeof navigator === 'undefined' || !navigator.xr) return false;

    try {
      const session = await navigator.xr.requestSession('immersive-vr', {
        optionalFeatures: ['local-floor', 'local'],
      });
      this.session = session;
      session.addEventListener('end', () => this.handleSessionEnded());

      this.renderer.xr.setReferenceSpaceType('local');
      await this.renderer.xr.setSession(session);

      this.presenting = true;
      this.needsRecenter = true;
      this.snapNext = true;
      this.prevRespawnPressed = false;
      this.prevRecenterPressed = false;
      this.prevPausePressed = false;
      this.prevRestartPressed = false;

      // Mount camera inside the seated cockpit VR rig
      this.recenterGroup.position.set(0, 0, 0);
      this.recenterGroup.rotation.set(0, 0, 0);
      this.camera.position.set(0, 0, 0);
      this.camera.quaternion.identity();
      this.recenterGroup.add(this.camera);
      this.hudMesh.visible = true;

      this.callbacks.onSessionStart?.();
      this.showBanner('VR READY • L2/R2 THRUST • GRIP REV • A/X BOOST • Y RECENTER', 4000);
      return true;
    } catch (err) {
      console.warn('Failed to start WebXR immersive-vr session:', err);
      this.session = null;
      return false;
    }
  }

  public async exitVr(): Promise<void> {
    if (!this.session) return;
    try {
      await this.session.end();
    } catch {
      this.handleSessionEnded();
    }
  }

  private handleSessionEnded(): void {
    if (!this.presenting && !this.session) return;
    this.session = null;
    this.presenting = false;
    this.hudMesh.visible = false;
    this.inputState.active = false;
    this.inputState.leftThrottle = 0;
    this.inputState.rightThrottle = 0;
    this.inputState.abilityHeld = false;

    if (this.camera.parent === this.recenterGroup) {
      this.recenterGroup.remove(this.camera);
    }

    this.callbacks.onSessionEnd?.();
  }

  /**
   * Polls Meta Quest 2 / WebXR `xr-standard` Touch controllers and returns thrust/ability state.
   */
  public pollControllers(): VrInputState {
    if (!this.presenting || !this.session) {
      this.inputState.active = false;
      this.inputState.leftThrottle = 0;
      this.inputState.rightThrottle = 0;
      this.inputState.abilityHeld = false;
      return this.inputState;
    }

    let leftThrottle = 0;
    let rightThrottle = 0;
    let abilityHeld = false;
    let respawnPressed = false;
    let recenterPressed = false;
    let pausePressed = false;
    let restartPressed = false;
    let hasController = false;

    for (const source of this.session.inputSources) {
      const gp = source.gamepad;
      if (!gp) continue;

      if (source.handedness === 'left' || source.handedness === 'right') {
        hasController = true;
        const triggerBtn = gp.buttons[XR_BTN_TRIGGER];
        const gripBtn = gp.buttons[XR_BTN_GRIP];
        const stickBtn = gp.buttons[XR_BTN_THUMBSTICK];
        const primaryBtn = gp.buttons[XR_BTN_PRIMARY];
        const secondaryBtn = gp.buttons[XR_BTN_SECONDARY];

        const gripHeld = Boolean(gripBtn && (gripBtn.pressed || gripBtn.value > 0.5));
        const triggerVal = mapVrTrigger(triggerBtn ? triggerBtn.value : 0);
        // On xr-standard Quest 2 Touch controllers, thumbstick is axes[2] (X) and axes[3] (Y)
        const stickY = gp.axes.length >= 4 ? gp.axes[3] : gp.axes[1] ?? 0;
        const throttle = gripHeld
          ? -0.3
          : triggerVal > 0
            ? triggerVal
            : mapVrStickY(stickY);

        if (source.handedness === 'left') {
          leftThrottle = throttle;
          if (primaryBtn && (primaryBtn.pressed || primaryBtn.value > 0.5)) {
            abilityHeld = true;
          }
          if (secondaryBtn && (secondaryBtn.pressed || secondaryBtn.value > 0.5)) {
            recenterPressed = true;
          }
          if (stickBtn && (stickBtn.pressed || stickBtn.value > 0.5)) {
            pausePressed = true;
          }
        } else {
          rightThrottle = throttle;
          if (primaryBtn && (primaryBtn.pressed || primaryBtn.value > 0.5)) {
            abilityHeld = true;
          }
          if (secondaryBtn && (secondaryBtn.pressed || secondaryBtn.value > 0.5)) {
            respawnPressed = true;
          }
          if (stickBtn && (stickBtn.pressed || stickBtn.value > 0.5)) {
            restartPressed = true;
          }
        }
      }
    }

    this.inputState.active = hasController;
    this.inputState.leftThrottle = leftThrottle;
    this.inputState.rightThrottle = rightThrottle;
    this.inputState.abilityHeld = abilityHeld;

    if (leftThrottle !== 0 || rightThrottle !== 0 || abilityHeld) {
      this.callbacks.onAnyInteraction?.();
    }

    if (recenterPressed && !this.prevRecenterPressed) {
      this.recenter();
      this.showBanner('VR VIEW RECENTERED', 1500);
      this.callbacks.onAnyInteraction?.();
    }
    this.prevRecenterPressed = recenterPressed;

    if (respawnPressed && !this.prevRespawnPressed) {
      this.callbacks.onAnyInteraction?.();
      this.callbacks.onRespawn?.();
    }
    this.prevRespawnPressed = respawnPressed;

    if (pausePressed && !this.prevPausePressed) {
      this.callbacks.onAnyInteraction?.();
      this.callbacks.onPauseToggle?.();
    }
    this.prevPausePressed = pausePressed;

    if (restartPressed && !this.prevRestartPressed) {
      this.callbacks.onAnyInteraction?.();
      this.callbacks.onRestart?.();
    }
    this.prevRestartPressed = restartPressed;

    return this.inputState;
  }

  /**
   * Positions the VR rig at the pilot's eye inside the 3D cockpit, aligned with the pod's heading
   * and a horizon-stabilized pitch/roll for comfortable VR racing.
   */
  public updateCockpitRig(eye: THREE.Object3D, t: PodTelemetry, dt: number): void {
    if (!this.presenting) return;

    this.tmpEyePos.setFromMatrixPosition(eye.matrixWorld);
    this.rig.position.copy(this.tmpEyePos);

    const wantPitch = (t.pitch + t.cockpitPitchOffset) * VR_PITCH_ROLL_FOLLOW;
    const wantRoll = (t.roll + t.cockpitRollOffset) * VR_PITCH_ROLL_FOLLOW;
    const ease = this.snapNext ? 1 : 1 - Math.exp(-9 * dt);
    this.smoothedPitch += (wantPitch - this.smoothedPitch) * ease;
    this.smoothedRoll += (wantRoll - this.smoothedRoll) * ease;
    this.snapNext = false;

    this.rigEuler.set(this.smoothedPitch, t.yaw, this.smoothedRoll);
    this.rig.quaternion.setFromEuler(this.rigEuler);

    this.applyPendingRecenter();
  }

  /**
   * Comfort-mode VR camera during wreck disassembly: stays level with the horizon and watches the wreck.
   */
  public updateWreckRig(focusPos: THREE.Vector3): void {
    if (!this.presenting) return;
    this.rig.position.set(focusPos.x, focusPos.y + 3.2, focusPos.z + 6.5);
    this.rigEuler.set(0, 0, 0);
    this.rig.quaternion.setFromEuler(this.rigEuler);
    this.applyPendingRecenter();
  }

  private applyPendingRecenter(): void {
    if (!this.needsRecenter || !this.presenting) return;

    // Wait until Three.js XR has updated the camera's local pose from the headset
    const xrCam = this.renderer.xr.getCamera();
    if (!xrCam) return;

    this.tmpHeadPos.copy(this.camera.position);
    this.tmpHeadForward.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
    this.tmpHeadForward.y = 0;
    let headYaw = 0;
    if (this.tmpHeadForward.lengthSq() > 1e-4) {
      this.tmpHeadForward.normalize();
      headYaw = Math.atan2(-this.tmpHeadForward.x, -this.tmpHeadForward.z);
    }

    // Rotate recenterGroup by -headYaw, then shift so rotated headPos lands at (0, 0, 0)
    this.recenterGroup.rotation.set(0, -headYaw, 0);
    const cos = Math.cos(-headYaw);
    const sin = Math.sin(-headYaw);
    const rx = this.tmpHeadPos.x * cos + this.tmpHeadPos.z * sin;
    const rz = -this.tmpHeadPos.x * sin + this.tmpHeadPos.z * cos;
    this.recenterGroup.position.set(-rx, -this.tmpHeadPos.y, -rz);

    this.needsRecenter = false;
  }

  public updateVrHud(nowMs: number, snap: VrHudSnapshot): void {
    if (!this.presenting) return;
    if (nowMs - this.lastHudDrawMs < 50) return;
    this.lastHudDrawMs = nowMs;

    const ctx = this.hudCtx;
    const w = this.hudCanvas.width;
    const h = this.hudCanvas.height;
    ctx.clearRect(0, 0, w, h);

    // Subtle translucent HUD pill
    ctx.fillStyle = 'rgba(7, 13, 24, 0.52)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(8, 8, w - 16, h - 16, 16);
    ctx.fill();
    ctx.stroke();

    // Top row: Speed | Time | CP & Lap
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 34px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'left';
    ctx.fillText(`${Math.round(snap.speedKmh)} KM/H`, 26, 44);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 30px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(formatVrTime(snap.raceTimeMs), w / 2, 44);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 22px "Segoe UI", system-ui, sans-serif';
    const cpLabel =
      snap.totalLaps > 1
        ? `L${snap.lap}/${snap.totalLaps} • CP ${snap.cpNum}/${snap.totalCps}`
        : `CP ${snap.cpNum}/${snap.totalCps}`;
    ctx.fillText(cpLabel, w - 26, 44);

    // Hull bar
    const hullFrac = Math.max(0, Math.min(1, snap.hullIntegrity / 100));
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(26, 76, 210, 14);
    ctx.fillStyle = hullFrac < 0.3 ? '#ef4444' : hullFrac < 0.6 ? '#f59e0b' : '#22c55e';
    ctx.fillRect(26, 76, 210 * hullFrac, 14);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`HULL ${Math.round(snap.hullIntegrity)}%`, 26, 108);

    // Mod tank bar (Nitro / Coolant)
    if (snap.modTankMaxSec > 0 && (snap.mod === 'nitro' || snap.mod === 'cooled')) {
      const tankFrac = Math.max(0, Math.min(1, snap.modTankSec / snap.modTankMaxSec));
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(w - 236, 76, 210, 14);
      ctx.fillStyle = snap.mod === 'nitro' ? '#f97316' : '#38bdf8';
      ctx.fillRect(w - 236, 76, 210 * tankFrac, 14);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(
        `${snap.mod === 'nitro' ? 'NITRO' : 'COOLANT'} [A/X]`,
        w - 26,
        108
      );
    }

    // Center / bottom banner: countdown, wreck, finish, or active status badge
    let banner = '';
    let bannerColor = '#fbbf24';
    if (snap.raceState === 'COUNTDOWN') {
      const step = Math.max(1, Math.ceil(snap.countdownSec / 0.8));
      banner = `START IN ${step}...`;
      bannerColor = '#fbbf24';
    } else if (snap.raceState === 'WRECKED') {
      banner = 'WRECKED — PRESS B (RESPAWN) OR R-STICK (RESTART)';
      bannerColor = '#f87171';
    } else if (snap.raceState === 'FINISHED') {
      banner = `FINISHED ${formatVrTime(snap.raceTimeMs)} — PRESS R-STICK TO RACE AGAIN`;
      bannerColor = '#4ade80';
    } else if (snap.raceState === 'PAUSED') {
      banner = 'PAUSED — PRESS L-STICK TO RESUME';
      bannerColor = '#93c5fd';
    } else if (snap.statusBanner) {
      banner = snap.statusBanner;
      bannerColor = '#38bdf8';
    } else if (this.statusBanner && nowMs < this.statusBannerUntilMs) {
      banner = this.statusBanner;
      bannerColor = '#38bdf8';
    }

    if (banner) {
      ctx.textAlign = 'center';
      ctx.fillStyle = bannerColor;
      ctx.font = 'bold 20px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(banner, w / 2, 136);
    }

    this.hudTexture.needsUpdate = true;
  }
}
