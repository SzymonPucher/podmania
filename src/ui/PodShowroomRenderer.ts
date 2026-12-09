import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { PodMeshBuilder } from '../pod/PodMeshBuilder';
import type { PodModificationId, PodTelemetry } from '../types';

const MOD_LIGHT_COLORS: Record<PodModificationId, { rim: number; floor: number; accent: number }> = {
  none: { rim: 0xfbbf24, floor: 0x38bdf8, accent: 0xe2e8f0 },
  nitro: { rim: 0xf97316, floor: 0xef4444, accent: 0xfde047 },
  cooled: { rim: 0x38bdf8, floor: 0x0ea5e9, accent: 0xbae6fd },
  flying: { rim: 0x34d399, floor: 0x10b981, accent: 0xa7f3d0 },
};

function createIdleTelemetry(): PodTelemetry {
  return {
    pos: new THREE.Vector3(0, 0, 0),
    vel: new THREE.Vector3(0, 0, 0),
    yaw: 0,
    pitch: 0,
    roll: 0,
    omegaYaw: 0,
    pLeft: 0.06,
    pRight: 0.06,
    heatLeft: 0,
    heatRight: 0,
    overheatedLeft: false,
    overheatedRight: false,
    speedMs: 0,
    speedKmh: 0,
    groundHeight: 0,
    clearance: 1.85,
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
}

/**
 * Interactive Three.js 3D showroom for Step 1 ("Choose Your Pod").
 * Renders the actual in-game `PodMeshBuilder` on a sleek dark turntable pedestal
 * with real-time 3D modification swaps, studio lighting, and optional drag-to-orbit.
 * Automatically pauses rendering when Step 1 is hidden (zero GPU cost in-race).
 */
export class PodShowroomRenderer {
  private readonly container: HTMLElement;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private pod: PodMeshBuilder | null = null;
  private turntableGroup: THREE.Group | null = null;
  private rimLight: THREE.PointLight | null = null;
  private underLight: THREE.PointLight | null = null;
  private ringMat: THREE.MeshBasicMaterial | null = null;
  private pmremTarget: THREE.WebGLRenderTarget | null = null;

  private readonly telemetry = createIdleTelemetry();
  private currentMod: PodModificationId = 'none';
  private targetRimColor = new THREE.Color(MOD_LIGHT_COLORS.none.rim);
  private targetFloorColor = new THREE.Color(MOD_LIGHT_COLORS.none.floor);

  private rafId: number | null = null;
  private lastTimeMs = 0;
  private elapsedSec = 0;
  private orbitYaw = 0.72;
  private orbitPitch = 0.27;
  private dragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private userDragCooldownSec = 0;
  private initFailed = false;
  private resizeObserver: ResizeObserver | null = null;

  constructor(container: HTMLElement) {
    this.container = container;
  }

  public setModification(mod: PodModificationId): void {
    this.currentMod = mod;
    const palette = MOD_LIGHT_COLORS[mod];
    this.targetRimColor.setHex(palette.rim);
    this.targetFloorColor.setHex(palette.floor);
    this.telemetry.modification = mod;
    this.telemetry.nitroActive = mod === 'nitro';
    this.telemetry.coolantActive = mod === 'cooled';
    this.telemetry.pLeft = 0.06;
    this.telemetry.pRight = 0.06;

    if (this.pod) {
      this.pod.setModification(mod);
    }
  }

  public start(): void {
    if (this.initFailed) return;
    if (!this.renderer) {
      if (!this.init()) {
        this.initFailed = true;
        return;
      }
    }
    this.handleResize();
    if (this.rafId !== null) return;
    this.lastTimeMs = performance.now();
    const tick = (nowMs: number) => {
      this.rafId = window.requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastTimeMs) / 1000));
      this.lastTimeMs = nowMs;
      this.renderFrame(dt);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  public stop(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private init(): boolean {
    try {
      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'default',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;
      renderer.domElement.className = 'pod-showroom-canvas';
      this.container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();

      // Studio environment reflections for crisp metallic chrome turbines
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      const roomEnv = new RoomEnvironment();
      this.pmremTarget = pmrem.fromScene(roomEnv, 0.04);
      scene.environment = this.pmremTarget.texture;
      roomEnv.dispose();
      pmrem.dispose();

      // Studio 3-point lighting + dynamic mod rim & underglow
      const hemi = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 0.85);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.2);
      keyLight.position.set(8, 12, 9);
      scene.add(keyLight);

      const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.95);
      fillLight.position.set(-10, 6, -6);
      scene.add(fillLight);

      const palette = MOD_LIGHT_COLORS[this.currentMod];
      const rimLight = new THREE.PointLight(palette.rim, 14, 24, 1.5);
      rimLight.position.set(-5.5, 3.2, 5.5);
      scene.add(rimLight);

      const underLight = new THREE.PointLight(palette.floor, 9, 18, 1.5);
      underLight.position.set(0, -1.2, 0.7);
      scene.add(underLight);

      // Sleek dark circular hangar turntable pedestal centered beneath the pod
      const turntableGroup = new THREE.Group();
      scene.add(turntableGroup);

      const discGeo = new THREE.CylinderGeometry(6.1, 6.5, 0.24, 56);
      const discMat = new THREE.MeshStandardMaterial({
        color: 0x0a111c,
        metalness: 0.72,
        roughness: 0.34,
      });
      const disc = new THREE.Mesh(discGeo, discMat);
      disc.position.set(0, -1.68, 0.7);
      turntableGroup.add(disc);

      const ringGeo = new THREE.RingGeometry(5.65, 5.84, 64);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: palette.floor,
        transparent: true,
        opacity: 0.68,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.set(0, -1.55, 0.7);
      turntableGroup.add(ring);

      const innerRingGeo = new THREE.RingGeometry(3.5, 3.57, 48);
      innerRingGeo.rotateX(-Math.PI / 2);
      const innerRingMat = new THREE.MeshBasicMaterial({
        color: 0x94a3b8,
        transparent: true,
        opacity: 0.2,
        side: THREE.DoubleSide,
      });
      const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
      innerRing.position.set(0, -1.55, 0.7);
      turntableGroup.add(innerRing);

      // Instantiate actual in-game 3D Podracer
      const pod = new PodMeshBuilder();
      pod.setModification(this.currentMod);
      turntableGroup.add(pod.podRoot);

      const camera = new THREE.PerspectiveCamera(36, 16 / 10, 0.2, 90);

      this.renderer = renderer;
      this.scene = scene;
      this.camera = camera;
      this.pod = pod;
      this.turntableGroup = turntableGroup;
      this.rimLight = rimLight;
      this.underLight = underLight;
      this.ringMat = ringMat;

      this.bindOrbitControls(renderer.domElement);

      if (typeof ResizeObserver !== 'undefined') {
        this.resizeObserver = new ResizeObserver(() => this.handleResize());
        this.resizeObserver.observe(this.container);
      }

      this.handleResize();
      return true;
    } catch {
      return false;
    }
  }

  private bindOrbitControls(canvas: HTMLCanvasElement): void {
    canvas.addEventListener('pointerdown', (e) => {
      this.dragging = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.userDragCooldownSec = 2.5;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failure on synthetic events
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.orbitYaw -= dx * 0.0085;
      this.orbitPitch = THREE.MathUtils.clamp(this.orbitPitch + dy * 0.0055, 0.06, 0.72);
      this.userDragCooldownSec = 2.5;
    });

    const stopDrag = () => {
      this.dragging = false;
    };
    canvas.addEventListener('pointerup', stopDrag);
    canvas.addEventListener('pointercancel', stopDrag);
  }

  private handleResize(): void {
    if (!this.renderer || !this.camera) return;
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private renderFrame(dt: number): void {
    if (!this.renderer || !this.scene || !this.camera || !this.pod || !this.turntableGroup) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    this.elapsedSec += dt;

    if (this.userDragCooldownSec > 0) {
      this.userDragCooldownSec = Math.max(0, this.userDragCooldownSec - dt);
    } else if (!this.dragging && !prefersReduced) {
      this.orbitYaw += dt * 0.28;
    }

    // Smoothly blend studio rim & turntable lights to the active modification color
    const blend = Math.min(1, dt * 6.5);
    this.rimLight?.color.lerp(this.targetRimColor, blend);
    this.underLight?.color.lerp(this.targetFloorColor, blend);
    this.ringMat?.color.lerp(this.targetFloorColor, blend);

    // Subtle elevation boost when Flying Engines are equipped
    const hoverTargetY = this.currentMod === 'flying' ? 0.34 : 0.0;
    this.telemetry.pos.y = THREE.MathUtils.lerp(this.telemetry.pos.y, hoverTargetY, blend);

    // Animate actual 3D pod fans, plasma binder, cables, and subtle idle hover
    this.pod.update(this.telemetry, dt, this.elapsedSec);

    // Frame the entire ~11m podracer centered cleanly in the upper-center above the HUD caption
    const center = new THREE.Vector3(0, -0.58, 0.7);
    const radius = 16.4;
    const cosP = Math.cos(this.orbitPitch);
    this.camera.position.set(
      center.x + Math.sin(this.orbitYaw) * cosP * radius,
      center.y + Math.sin(this.orbitPitch) * radius + 0.9,
      center.z + Math.cos(this.orbitYaw) * cosP * radius
    );
    this.camera.lookAt(center);

    this.renderer.render(this.scene, this.camera);
  }
}
