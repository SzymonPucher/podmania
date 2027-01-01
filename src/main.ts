import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import { AudioEngine } from './core/AudioEngine';
import type { RivalEngineSound } from './core/RivalEngineAudio';
import { isMessengerInAppBrowser } from './core/BrowserEnv';
import {
  hasHowToPlaySuggestionCookie,
  hasNewPilotTipCookie,
  loadKeyboardControlsFromCookie,
  saveKeyboardControlsToCookie,
  setHowToPlaySuggestionCookie,
  setNewPilotTipCookie,
} from './core/CookieStorage';
import { FullscreenManager } from './core/FullscreenManager';
import { GoogleAuthManager } from './core/GoogleAuthManager';
import { InputManager } from './core/InputManager';
import {
  cloneDefaultKeyboardControls,
  reassignKeyBinding,
  updateThrustLevel,
  type ThrustSlotIndex,
} from './core/KeyBindings';
import { LeaderboardService } from './core/LeaderboardService';
import { computeStarsAndScore } from './core/Scoring';
import { StorageManager } from './core/StorageManager';
import { getMapById } from './maps/mapRegistry';
import { getRemaster } from './maps/remasters';
import { getDevTestMap } from './maps/dev/devTestMaps';
import { isCampaignMap } from './maps/campaign/campaignMaps';
import { findDevMapForFeature } from './maps/dev/terrainCatalog';
import { getTerrainLabel } from './maps/featureLabels';
import { applyStaticTranslations, onLanguageChange, t, tMap } from './i18n';
import { FIXED_DT, WRECK_ANIM_DURATION_SEC } from './pod/PodConfig';
import { CockpitInterior } from './pod/CockpitInterior';
import { PodDisassembly } from './pod/PodDisassembly';
import { PodMeshBuilder } from './pod/PodMeshBuilder';
import { PlayerPodModel } from './pod/PlayerPodModel';
import { PodPhysics } from './pod/PodPhysics';
import { PodVFX } from './pod/PodVFX';
import type {
  CameraView,
  GamepadControlScheme,
  GoogleUserProfile,
  KeyBindingAction,
  KeyboardControlSettings,
  MapDefinition,
  PodModificationId,
  PodTelemetry,
  RaceState,
  TrackVersion,
} from './types';
import { GamepadMenuNavigator } from './ui/GamepadMenuNavigator';
import { HowToPlayModal } from './ui/HowToPlayModal';
import { HudController, MenuScreen } from './ui/HudController';
import { ChaseCamera } from './world/ChaseCamera';
import { CockpitCamera } from './world/CockpitCamera';
import { CheckpointSystem } from './world/CheckpointSystem';
import { EnvironmentSetup } from './world/EnvironmentSetup';
import { TrackBuilder } from './world/TrackBuilder';
import { loadRockKit, type RockKit } from './world/track/dustveil/kit';
import { VrManager } from './vr/VrManager';
import { AiRaceManager, type AiRaceSetup } from './race/AiRaceManager';
import type { AiCourse } from './race/AiCourse';
import { CampaignUi, type AiRaceRequest } from './ui/CampaignUi';
import {
  buildAiCourse,
  formatHarnessResult,
  runAiHarness,
  runCampaignEventHarness,
  type AiHarnessOptions,
} from './race/AiHarness';
import { findMapById } from './maps/mapLookup';
import { GoldGhost } from './race/ghost/GoldGhost';
import { getRival, type RivalModelId } from './race/RivalRoster';
import { getRivalSculpt } from './race/pods/RivalSculpt';
import { loadRivalSculpts, rivalSculptsSettled } from './race/pods/rivalSculptLoader';

/** Engine lock after a jump start in an AI race (rivals share the race clock, so no time penalty). */
const AI_FALSE_START_LOCK_SEC = 1.5;
/** Seconds a respawned player passes through rivals. */
const AI_PLAYER_RESPAWN_GHOST_SEC = 2.0;
/** How often the race position tower is redrawn. */
const AI_TOWER_REFRESH_SEC = 0.2;
/** A knocked-out player rolls on this long before the results show. */
const AI_OUT_ROLL_SEC = 1.8;
/** Longest the loading screen waits for rival pod models before racing with the simple ones. */
const RIVAL_MODEL_TIMEOUT_MS = 8000;

/** Longest the loading screen waits for the first person cabin before racing without it. */
const INTERIOR_TIMEOUT_MS = 8000;

/** Longest the loading screen waits for the gold time ghost; later it just joins the race. */
const GHOST_TIMEOUT_MS = 5000;

/** Near plane outside the pod, and closer in for the dashboard and levers. */
const CAMERA_NEAR_M = 0.2;
const COCKPIT_NEAR_M = 0.12;

/** Resolves after the browser has had a chance to render a frame (with a fallback for hidden tabs). */
function waitForPaint(): Promise<void> {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      resolve();
    };
    requestAnimationFrame(() => window.setTimeout(finish, 0));
    window.setTimeout(finish, 250);
  });
}

class PodManiaApp {
  private readonly appEl: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly composer: EffectComposer;
  private readonly bloomPass: UnrealBloomPass;
  private readonly env: EnvironmentSetup;

  private readonly auth = new GoogleAuthManager();
  private readonly storage = new StorageManager(this.auth.getUser()?.uid ?? null);
  private readonly leaderboard = new LeaderboardService();
  private readonly audio = new AudioEngine();
  private readonly fullscreen: FullscreenManager;
  private readonly input: InputManager;
  private readonly hud: HudController;
  private readonly howToPlay = new HowToPlayModal();
  private readonly gamepadMenu: GamepadMenuNavigator;
  private resizeRafId: number | null = null;
  private fullscreenResizeTimer: number | null = null;

  private readonly physics = new PodPhysics();
  private readonly podMesh = new PodMeshBuilder();
  private readonly podVfx = new PodVFX();
  private readonly disassembly = new PodDisassembly();
  private readonly chaseCam = new ChaseCamera();
  private readonly cockpitCam = new CockpitCamera();
  private readonly vr: VrManager;
  private cameraView: CameraView = 'chase';
  private gamepadScheme: GamepadControlScheme = 'sticks';
  /** The first person cabin, loaded the first time that view is used. */
  private interiorLoad: Promise<void> | null = null;

  private activeMap: MapDefinition = getMapById('map1_dustveil');
  private selectedMod: PodModificationId = 'none';
  private keyboardControls: KeyboardControlSettings = cloneDefaultKeyboardControls();
  private track: TrackBuilder | null = null;
  private checkpoints: CheckpointSystem | null = null;
  private isDevMap = false;
  private initialDevFeat: string | null = null;
  /** AI race to run when `aiRaceMapId` starts (campaign / free race); null = time trial. */
  private aiRaceSetup: AiRaceSetup | null = null;
  private aiRaceMapId: string | null = null;
  private aiRace: AiRaceManager | null = null;
  /** The setup the live `aiRace` was built from (a new setup rebuilds the field). */
  private aiRaceBuiltFrom: AiRaceSetup | null = null;
  /** Racing lines for the loaded track, reused when a new field is built on it. */
  private aiCourseCache: { track: TrackBuilder; course: AiCourse } | null = null;
  /** Campaign event or Free Race the current AI race came from. */
  private aiRaceRequest: AiRaceRequest | null = null;
  private readonly campaignUi: CampaignUi;
  /** Hologram driving the gold time in time trials the player has not won gold on yet. */
  private readonly goldGhost: GoldGhost;
  /** Seconds the player's engines stay locked after a false start in an AI race. */
  private engineLockSec = 0;
  /** Seconds a knocked-out player still rolls before the results show (0 = not knocked out). */
  private outRollSec = 0;
  /** Lap on which the player was last warned about being in last place (knockout). */
  private lastPlaceWarnedLap = 0;
  private towerRefreshSec = 0;

  private raceState: RaceState = 'MENU';
  private lastFinishedRun: {
    mapId: string;
    finishMs: number;
    modification: PodModificationId;
    splits: number[];
    achievedAt: number;
    submittedForUid: string | null;
  } | null = null;
  private countdownSec = 2.4;
  /** Phase the race was in when the pause menu opened, restored on resume. */
  private pausedFromState: 'RACING' | 'COUNTDOWN' = 'RACING';
  private wreckTimerSec = 0;
  private lastBeepStep = 3;
  private falseStartTriggered = false;
  private raceTimeMs = 0;
  private accumulator = 0;
  private lastFrameTime = performance.now();
  private elapsedTime = 0;
  private mapCollisionCrashCount = 0;
  private lastMapCollisionCrashTimeSec = -Infinity;
  private newPilotTipShownThisSession = false;
  private pendingNewPilotTipAfterWreck = false;
  private bootLoaderDismissed = false;
  private isLoadingMap = false;
  private trackVersion: TrackVersion = 'original';
  private authChangeChain: Promise<void> = Promise.resolve();
  private fpsFrameCount = 0;
  private fpsSampleStart = performance.now();
  private menuFrameMs = Infinity;
  private menuFrameCount = 0;
  private menuSampleSec = 0;

  private readonly tmpWreckFocusPos = new THREE.Vector3();
  private readonly tmpWreckFocusVel = new THREE.Vector3();
  private readonly rivalSounds: RivalEngineSound[] = [];
  private readonly tmpCamRight = new THREE.Vector3();

  constructor() {
    this.appEl = document.getElementById('app')!;
    const versionEl = document.getElementById('app-version');
    if (versionEl) {
      versionEl.textContent = `v${__APP_VERSION__}`;
    }
    const { width: initW, height: initH } = this.getViewportSize();

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    const initDpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(initDpr);
    this.renderer.setSize(initW, initH, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.appEl.prepend(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      62,
      initW / initH,
      CAMERA_NEAR_M,
      3600
    );

    this.env = new EnvironmentSetup(this.scene, this.renderer);
    this.scene.add(this.podMesh.podRoot);
    // The procedural pod stays in place if the sculpted model can't be loaded.
    const playerPod = PlayerPodModel.load();
    this.goldGhost = new GoldGhost(this.scene, () => playerPod);
    playerPod
      .then((model) => this.podMesh.applySculptedModel(model))
      .catch((err) => console.warn('Player pod model unavailable, using the built-in pod', err));
    this.scene.add(this.disassembly.group);
    this.scene.add(this.podVfx.group);

    // Post-processing with quarter-res bloom (UnrealBloomPass.setSize halves its input internally)
    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(initDpr);
    this.composer.setSize(initW, initH);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(initW / 2)), Math.max(1, Math.floor(initH / 2))),
      0.35,
      0.35,
      1.05
    );
    this.composer.addPass(this.bloomPass);
    this.setBloomQuarterRes(initW, initH, initDpr);
    this.composer.addPass(new OutputPass());

    this.keyboardControls = loadKeyboardControlsFromCookie(this.auth.getUser()?.uid ?? null);
    this.input = new InputManager(
      {
        onAnyInteraction: () => this.audio.unlock(),
        onRespawn: () => {
          if (!this.campaignUi.isOpen()) this.respawnAtCheckpoint();
        },
        onRestart: () => {
          if (this.raceState !== 'MENU' && !this.campaignUi.isOpen()) this.startCountdown();
        },
        onEscape: () => this.handleEscape(),
        onToggleMute: () => this.audio.toggleMute(),
        onToggleHud: () => this.hud.toggleMinimalHud(),
      },
      this.keyboardControls
    );
    const touchEl = document.getElementById('touch-controls');
    if (touchEl) {
      this.input.attachTouchElement(touchEl);
    }

    this.fullscreen = new FullscreenManager({
      onChange: (isFullscreen, didExit) => {
        this.hud.setFullscreenState(isFullscreen, this.fullscreen.isSupported());
        this.scheduleResize();
        if (this.fullscreenResizeTimer !== null) {
          window.clearTimeout(this.fullscreenResizeTimer);
        }
        // Catch delayed Android/Firefox system bar animations
        this.fullscreenResizeTimer = window.setTimeout(() => {
          this.fullscreenResizeTimer = null;
          this.scheduleResize();
        }, 160);

        if (didExit) {
          this.pauseRace();
        }
      },
    });

    this.hud = new HudController({
      onSelectMap: (mapId) => {
        this.initialDevFeat = null;
        this.aiRaceSetup = null;
        this.aiRaceMapId = null;
        this.aiRaceRequest = null;
        this.loadAndStartMap(mapId);
      },
      onSelectModification: (modId) => this.selectModification(modId),
      onPause: () => this.handleEscape(),
      onResume: () => this.resumeRace(),
      onRestart: () => this.startCountdown(),
      onRespawn: () => this.respawnAtCheckpoint(),
      onTeleportCheckpoint: (gateIndex) => this.teleportToCheckpoint(gateIndex),
      onBackToMenu: () => {
        if (this.aiRaceRequest) {
          this.returnToCampaign();
          return;
        }
        this.showMenu(
          this.raceState === 'FINISHED' || this.raceState === 'PAUSED'
            ? 'map'
            : 'home'
        );
      },
      onToggleFullscreen: () => this.fullscreen.toggle(),
      onOpenHowToPlay: () => this.howToPlay.open(),
      onOpenCampaign: () => this.campaignUi.openHub(),
      shouldSuggestHowToPlay: () => {
        if (hasHowToPlaySuggestionCookie()) return false;
        if (this.auth.getUser() !== null && this.storage.hasAnyBestTime()) return false;
        return true;
      },
      onDismissHowToPlaySuggestion: () => setHowToPlaySuggestionCookie(),
      onDismissNewPilotTip: () => this.dismissNewPilotTip(),
      onSfxVolumeChange: (volume) => {
        this.audio.setSfxVolume(volume);
        this.storage.setSfxVolume(volume);
      },
      onMusicVolumeChange: (volume) => {
        this.audio.setMusicVolume(volume);
        this.storage.setMusicVolume(volume);
      },
      onCameraViewChange: (view) => this.changeCameraView(view),
      onTrackVersionChange: (version) => {
        this.trackVersion = version;
        this.storage.setTrackVersion(version);
      },
      onGamepadSchemeChange: (scheme) => this.changeGamepadScheme(scheme),
      onVrControlsChange: (settings) => {
        this.storage.setVrControls(settings);
        this.vr.setControls(settings);
      },
      onToggleVr: () => void this.vr.toggleVr(),
      onKeyBindingChange: (action, code) => this.handleKeyBindingChange(action, code),
      onThrustLevelChange: (slotIndex, valuePct) =>
        this.handleThrustLevelChange(slotIndex, valuePct),
      onAverageThrustChange: (enabled) => this.handleAverageThrustChange(enabled),
      onKeyBindingsReset: () => this.handleKeyBindingsReset(),
      onKeyBindCaptureChange: (capturing) => this.input.setKeyboardSuppressed(capturing),
      onGoogleSignIn: () => void this.handleGoogleSignIn(),
      onGoogleSignOut: () => void this.handleGoogleSignOut(),
      onAcceptCookies: () => this.handleAcceptCookies(),
      onDeclineCookies: () => this.handleDeclineCookies(),
      onOpenLeaderboards: (mapId) => void this.openLeaderboards(mapId),
      onFetchTrackLeaderboard: (mapId, forceRefresh) =>
        this.leaderboard.getTrackLeaderboard(mapId, this.auth.getUser()?.uid ?? null, forceRefresh),
      onFetchGlobalLeaderboard: (forceRefresh) =>
        this.leaderboard.getGlobalLeaderboard(this.auth.getUser()?.uid ?? null, forceRefresh),
    });
    this.campaignUi = new CampaignUi({
      onStartRace: (req) => this.startAiRace(req),
      onClose: () => {
        if (this.raceState !== 'MENU') this.showMenu('home');
      },
      onLeaveResults: () => {
        if (this.raceState === 'FINISHED') this.showMenu('home');
      },
      onSelectModification: (modId) => this.selectModification(modId),
      getSelectedModification: () => this.selectedMod,
    });
    const savedSfxVolume = this.storage.getSfxVolume();
    const savedMusicVolume = this.storage.getMusicVolume();
    this.audio.setSfxVolume(savedSfxVolume);
    this.audio.setMusicVolume(savedMusicVolume);
    this.hud.setAudioVolumes(savedSfxVolume, savedMusicVolume);
    this.vr = new VrManager(this.renderer, this.scene, this.camera, {
      onSupportChange: (supported) => {
        this.hud.setVrState(this.vr.isPresenting(), supported);
      },
      onSessionStart: () => {
        this.hud.setVrState(true, this.vr.isSupported());
        this.syncCockpitView();
        this.vr.snap();
        if (this.raceState === 'MENU' && !this.isLoadingMap) {
          void this.loadAndStartMap(this.activeMap.id);
        } else if (this.raceState === 'PAUSED') {
          this.resumeRace();
        }
      },
      onSessionEnd: () => {
        this.hud.setVrState(false, this.vr.isSupported());
        this.syncCockpitView();
        this.onResize();
        if (this.raceState === 'RACING' || this.raceState === 'COUNTDOWN') {
          this.pauseRace();
        }
      },
      onRespawn: () => {
        if (!this.campaignUi.isOpen()) this.respawnAtCheckpoint();
      },
      onRestart: () => {
        if (this.raceState !== 'MENU' && !this.campaignUi.isOpen()) this.startCountdown();
      },
      onPauseToggle: () => this.handleEscape(),
      onAnyInteraction: () => this.audio.unlock(),
    });

    this.cameraView = this.storage.getCameraView();
    this.hud.setCameraView(this.cameraView);
    this.trackVersion = this.storage.getTrackVersion();
    this.hud.setTrackVersion(this.trackVersion);
    this.gamepadScheme = this.storage.getGamepadScheme();
    this.input.setGamepadScheme(this.gamepadScheme);
    this.hud.setGamepadScheme(this.gamepadScheme);
    const vrControls = this.storage.getVrControls();
    this.vr.setControls(vrControls);
    this.hud.setVrControls(vrControls);
    this.syncCockpitView();
    this.hud.setKeyboardControls(this.keyboardControls);
    this.hud.setFullscreenState(
      this.fullscreen.isFullscreen(),
      this.fullscreen.isSupported()
    );
    this.hud.setCookieBannerVisible(
      this.storage.getCookieConsentStatus() === 'unset'
    );
    this.hud.setMessengerBannerVisible(isMessengerInAppBrowser());
    onLanguageChange(() => {
      this.hud.refreshLanguage();
      this.howToPlay.refreshLanguage();
      this.syncAuthUi();
    });

    this.gamepadMenu = new GamepadMenuNavigator({
      isGameplayActive: () =>
        (this.raceState === 'COUNTDOWN' ||
          this.raceState === 'RACING' ||
          this.raceState === 'WRECKING') &&
        !this.howToPlay.isOpen() &&
        !this.hud.isNewPilotTipVisible() &&
        !this.hud.isHowToPlaySuggestionVisible(),
      onBack: () => this.handleGamepadBack(),
      onAnyInteraction: () => this.audio.unlock(),
    });

    this.selectedMod = this.storage.getSelectedModification();
    this.physics.setModification(this.selectedMod);
    this.podMesh.setModification(this.selectedMod);

    this.showMenu();

    // Developer-only biome test maps: open with ?devmap=<id|biome> and/or ?devfeat=<feature>
    const urlParams = new URLSearchParams(window.location.search);
    const devfeatParam = urlParams.get('devfeat');
    const devMap =
      getDevTestMap(urlParams.get('devmap')) ??
      findDevMapForFeature(devfeatParam);
    if (devMap) {
      this.initialDevFeat = devfeatParam;
      this.loadAndStartMap(devMap.id);
    }

    this.auth.onAuthChange((user) => {
      this.enqueueAuthStateChange(user);
    });
    const initialUser = this.auth.getUser();
    if (initialUser) {
      this.enqueueAuthStateChange(initialUser);
    }
    void this.refreshWorldRecords();

    window.addEventListener('resize', () => this.scheduleResize());
    window.visualViewport?.addEventListener('resize', () => this.scheduleResize());
    screen.orientation?.addEventListener('change', () => this.scheduleResize());
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => this.scheduleResize());
      ro.observe(this.appEl);
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.pauseRace();
        this.audio.suspend();
      } else {
        this.audio.resume();
        this.scheduleResize();
      }
    });

    this.registerServiceWorker();
    if (import.meta.env.DEV) {
      // Dev-only headless race simulator: await __aiHarness.run({ mapId: 'map7_emerald_oasis_loop' })
      (window as unknown as Record<string, unknown>).__aiHarness = {
        run: async (opts: AiHarnessOptions) => formatHarnessResult(await runAiHarness(opts, findMapById)),
        raw: (opts: AiHarnessOptions) => runAiHarness(opts, findMapById),
        event: async (eventId: string, plays: number | string[] = 0, seed = 7) =>
          formatHarnessResult(await runCampaignEventHarness(eventId, findMapById, plays, seed)),
        eventRaw: (eventId: string, plays: number | string[] = 0, seed = 7) =>
          runCampaignEventHarness(eventId, findMapById, plays, seed),
        course: (mapId: string) => buildAiCourse(mapId, findMapById),
      };
    }

    this.renderer.setAnimationLoop((t, frame) => this.loop(t, frame));
  }

  private loadMapScene(map: MapDefinition, kit?: RockKit): void {
    if (this.aiRace) {
      this.aiRace.dispose();
      this.aiRace = null;
      this.aiRaceBuiltFrom = null;
    }
    this.aiCourseCache = null;
    if (this.track) {
      this.scene.remove(this.track.group);
      this.track.dispose();
    }
    if (this.checkpoints) {
      this.scene.remove(this.checkpoints.group);
      this.checkpoints.dispose();
    }

    this.activeMap = map;
    this.isDevMap = getDevTestMap(map.id) !== null;
    const biome = this.activeMap.biome ?? 'desert';
    this.env.setBiome(
      biome,
      Boolean(this.activeMap.dustveil),
      Boolean(this.activeMap.sculptedWalls || this.activeMap.lunarDetail)
    );
    this.bloomPass.threshold = this.activeMap.dustveil ? 1.75 : 1.05;
    this.bloomPass.strength = this.activeMap.dustveil ? .18 : .35;
    this.podVfx.setBiomeDustColor(biome);
    this.track = new TrackBuilder(this.activeMap, undefined, undefined, kit);
    this.onResize();
    this.checkpoints = new CheckpointSystem(
      this.track,
      this.activeMap.laps ?? 1,
      Boolean(this.activeMap.isLoop),
      biome
    );
    this.hud.setDevTeleportOptions(
      this.checkpoints.getCheckpoints().filter((c) => !c.isFinish),
      this.isDevMap
    );
    this.hud.setDevTerrainLabel(this.isDevMap ? 'Normal Canyon' : null);

    this.scene.add(this.track.group);
    this.scene.add(this.checkpoints.group);
    // Build opponents now so their meshes are compiled behind the loading screen.
    this.syncAiRace();

    this.resetPodToStart();
  }

  private selectModification(modId: PodModificationId): void {
    this.selectedMod = modId;
    this.storage.setSelectedModification(modId);
    this.physics.setModification(modId);
    this.podMesh.setModification(modId);
    this.hud.renderModificationMenu(modId);
  }

  /** The version of a track the player chose in Options; tracks without a remaster stay as they are. */
  private resolveMap(mapId: string): MapDefinition {
    const map = findMapById(mapId) ?? getMapById(mapId);
    return (this.trackVersion === 'remastered' ? getRemaster(map) : null) ?? map;
  }

  private loadAndStartMap(mapId: string): void {
    if (this.isLoadingMap) return;
    this.audio.unlock();
    if (this.activeMap !== this.resolveMap(mapId) || !this.track || !rivalSculptsSettled(this.rivalModelsFor(mapId))) {
      void this.loadMapWithLoadingScreen(mapId);
      return;
    }
    this.audio.startRaceMusic();
    this.startCountdown();
  }

  /** Pod models of the opponents in the race about to start on this map; empty for a time trial. */
  private rivalModelsFor(mapId: string): RivalModelId[] {
    if (!this.aiRaceSetup || this.aiRaceMapId !== mapId) return [];
    return this.aiRaceSetup.rivals.map((r) => getRival(r.id).model);
  }

  /**
   * Builds the track behind a full-screen loading overlay so the heavy synchronous
   * geometry generation and shader compilation do not appear as a frozen menu.
   */
  private async loadMapWithLoadingScreen(mapId: string): Promise<void> {
    this.isLoadingMap = true;
    const shownAt = performance.now();
    const map = this.resolveMap(mapId);
    this.input.clearAll();
    (document.activeElement as HTMLElement | null)?.blur();
    this.showRaceLoader(map.name, tMap(map.id, 'subtitle', map.subtitle));
    const eyebrowEl = document.getElementById('race-loader-eyebrow');
    if (eyebrowEl) {
      const req = this.aiRaceSetup && this.aiRaceMapId === mapId ? this.aiRaceRequest : null;
      eyebrowEl.textContent = req
        ? req.eventId
          ? t('Canyon Crown Campaign')
          : t('Free Race vs AI')
        : isCampaignMap(mapId)
          ? t('Race vs AI')
          : t('Time Trial');
    }

    try {
      // Let the overlay fade in and paint before blocking the main thread.
      this.setRaceLoaderStatus(t('Building track'));
      await waitForPaint();
      await waitForPaint();
      const needsTrack = this.activeMap !== map || !this.track;
      const [kit] = await Promise.all([
        needsTrack && (map.dustveil || map.sculptedWalls || map.lunarDetail)
          ? loadRockKit(map.dustveil ? undefined : map.biome) : undefined,
        loadRivalSculpts(this.rivalModelsFor(mapId), RIVAL_MODEL_TIMEOUT_MS),
        this.interiorLoad &&
          Promise.race([
            this.interiorLoad,
            new Promise((resolve) => window.setTimeout(resolve, INTERIOR_TIMEOUT_MS)),
          ]),
      ]);
      if (needsTrack) this.loadMapScene(map, kit);
      else this.syncAiRace();
      await Promise.race([
        this.syncGoldGhost(),
        new Promise((resolve) => window.setTimeout(resolve, GHOST_TIMEOUT_MS)),
      ]);

      this.setRaceLoaderStatus(t('Warming up turbines'));
      this.updateRaceCamera(this.physics.state, 0.016);
      await waitForPaint();
      try {
        await this.renderer.compileAsync(this.scene, this.camera);
      } catch {
        this.renderer.compile(this.scene, this.camera);
      }

      // Render a warmup frame (texture uploads) while the race loader is still covering the screen.
      if (this.vr.isPresenting()) {
        this.renderer.render(this.scene, this.camera);
      } else {
        this.composer.render();
      }
      await waitForPaint();
      await waitForPaint();

      const minVisibleMs = 450;
      const elapsed = performance.now() - shownAt;
      if (elapsed < minVisibleMs) {
        await new Promise((resolve) => window.setTimeout(resolve, minVisibleMs - elapsed));
      }
    } finally {
      this.isLoadingMap = false;
      this.hideRaceLoader();
    }

    if (this.raceState !== 'MENU') return;
    this.audio.startRaceMusic();
    this.startCountdown();
  }

  private showRaceLoader(title: string, subtitle: string): void {
    const loader = document.getElementById('race-loader');
    if (!loader) return;
    const titleEl = document.getElementById('race-loader-title');
    const subtitleEl = document.getElementById('race-loader-subtitle');
    if (titleEl) titleEl.textContent = title;
    if (subtitleEl) subtitleEl.textContent = subtitle;
    loader.setAttribute('aria-hidden', 'false');
    loader.classList.add('is-visible');
  }

  private setRaceLoaderStatus(text: string): void {
    const statusEl = document.getElementById('race-loader-status');
    if (statusEl) statusEl.textContent = text;
  }

  private hideRaceLoader(): void {
    const loader = document.getElementById('race-loader');
    if (!loader) return;
    loader.classList.remove('is-visible');
    loader.setAttribute('aria-hidden', 'true');
  }

  private changeCameraView(view: CameraView): void {
    if (view === this.cameraView) return;
    this.cameraView = view;
    this.storage.setCameraView(view);
    this.syncCockpitView();
    if (this.raceState === 'PAUSED') this.refreshPausedView();
  }

  private changeGamepadScheme(scheme: GamepadControlScheme): void {
    if (scheme === this.gamepadScheme) return;
    this.gamepadScheme = scheme;
    this.storage.setGamepadScheme(scheme);
    this.input.setGamepadScheme(scheme);
    this.hud.setGamepadScheme(scheme);
  }

  /** Shows the pod from inside or outside, loading the cabin the first time it is needed. */
  private syncCockpitView(): void {
    const inside = this.cameraView === 'cockpit' || Boolean(this.vr?.isPresenting());
    this.setInsideCockpit(inside && !this.disassembly.isActive);
    if (!inside || this.interiorLoad) return;
    this.interiorLoad = CockpitInterior.load()
      .then((interior) => {
        this.podMesh.attachInterior(interior);
        if (this.raceState === 'PAUSED') this.refreshPausedView();
      })
      .catch((err) => {
        this.interiorLoad = null;
        console.warn('Cockpit interior unavailable, using the plain first person view', err);
      });
  }

  private setInsideCockpit(inside: boolean): void {
    this.podMesh.setCockpitView(inside);
    this.camera.near = inside ? COCKPIT_NEAR_M : CAMERA_NEAR_M;
    this.camera.updateProjectionMatrix();
  }

  /** Lets the player see the chosen view behind the pause menu straight away. */
  private refreshPausedView(): void {
    const st = this.physics.updateRenderState(this.accumulator / FIXED_DT);
    this.podMesh.update(st, 0.016, this.elapsedTime);
    this.chaseCam.snapToPod(st);
    this.cockpitCam.snap();
    this.updateRaceCamera(st, 0.016);
  }

  private updateRaceCamera(t: PodTelemetry, dt: number): void {
    if (this.vr.isPresenting()) {
      this.vr.updateCockpitRig(this.podMesh.pilotEye, t, dt);
    } else if (this.cameraView === 'cockpit') {
      this.cockpitCam.update(this.camera, this.podMesh.pilotEye, t, dt);
    } else {
      this.chaseCam.update(this.camera, t, dt);
    }
  }

  /** Puts the camera in place for a new run or respawn, with the pod whole again. */
  private snapCamera(): void {
    this.syncCockpitView();
    this.chaseCam.snapToPod(this.physics.state);
    this.cockpitCam.snap();
    this.vr.snap();
  }

  private shakeCamera(amount: number): void {
    this.chaseCam.addTrauma(amount);
    this.cockpitCam.addTrauma(amount);
  }

  private holdCameraShake(level: number): void {
    this.chaseCam.holdTrauma(level);
    this.cockpitCam.holdTrauma(level);
  }

  private resetPodToStart(): void {
    if (!this.track || !this.checkpoints) return;
    this.disassembly.reassemble(this.podMesh, this.selectedMod);
    this.podVfx.clearAll();
    const start = this.track.startSlice;
    const startYaw = Math.atan2(-start.tangent.x, -start.tangent.z);
    const startPos = new THREE.Vector3(
      start.center.x,
      start.center.y + 1.85,
      start.center.z
    );
    this.physics.resetToPose(startPos, startYaw, 0);
    this.checkpoints.reset(startPos, startYaw, this.physics.state.modTankSec);
    if (this.isDevMap && this.initialDevFeat) {
      const cpIdx = this.checkpoints.findCheckpointIndexForFeature(this.initialDevFeat);
      if (cpIdx !== null) {
        const snap = this.checkpoints.teleportTo(cpIdx, this.physics.state.modTankSec);
        if (snap) {
          this.physics.resetToPose(snap.pos, snap.yaw, snap.pitch, snap.modTankSec);
        }
      }
    }
    this.snapCamera();
    this.podMesh.update(this.physics.state, 0.016, 0);
  }

  private startCountdown(): void {
    if (!this.checkpoints) return;
    if (this.howToPlay.isOpen()) {
      this.howToPlay.close();
    }
    (document.activeElement as HTMLElement | null)?.blur();
    this.syncAiRace();
    void this.syncGoldGhost();
    this.resetPodToStart();
    this.aiRace?.resetGrid(this.physics.state.pos);
    this.hud.setRacePosition(this.aiRace ? `P${this.aiRace.getPlayerPosition()} / ${this.aiRace.totalRacers}` : null);
    this.campaignUi.close();
    this.campaignUi.setRaceHudVisible(this.aiRace !== null);
    this.engineLockSec = 0;
    this.outRollSec = 0;
    this.lastPlaceWarnedLap = 0;
    this.towerRefreshSec = 0;
    this.lastFinishedRun = null;
    this.raceTimeMs = 0;
    this.countdownSec = 2.4;
    this.wreckTimerSec = 0;
    this.accumulator = 0;
    this.lastBeepStep = 3;
    this.falseStartTriggered = false;
    this.pendingNewPilotTipAfterWreck = false;
    this.hud.setNewPilotTipVisible(false);
    this.raceState = 'COUNTDOWN';
    this.hud.configureMapHud(
      this.activeMap,
      this.storage,
      this.checkpoints.totalCheckpoints,
      this.checkpoints.totalLaps,
      this.selectedMod
    );
    this.hud.setState('COUNTDOWN');
    this.hud.showMobileFullscreenPromptIfNeeded();
    this.hud.updateCountdown(this.countdownSec);
    if (this.aiRace) {
      this.campaignUi.updateTower(this.aiRace.getStandings(), this.aiRace.format, this.aiRace.lastOneOut);
      // The rule of the race stays up for the whole countdown
      const rule =
        this.aiRace.format === 'knockout'
          ? t('KNOCKOUT! LAST ONE OUT, EVERY LAP')
          : this.aiRace.format === 'nowreck'
            ? t('ONE WRECK AND YOU ARE OUT')
            : null;
      if (rule) this.hud.showEventBadge(rule, 'vector_boost', this.countdownSec * 1000);
    }
    this.fullscreen.setWakeLockActive(true);
    this.audio.playCountdownBeep(false);
    this.audio.resumeRaceMusic();
  }

  /** Shows the gold ghost in time trials until the player's best time is worth gold. */
  private syncGoldGhost(): Promise<void> {
    const wanted =
      this.aiRace === null &&
      !this.isDevMap &&
      !isCampaignMap(this.activeMap.id) &&
      this.storage.getMapBestStars(this.activeMap.id) < 3;
    return this.goldGhost.setMap(wanted ? this.activeMap : null);
  }

  /** Creates or removes the AI opponents to match the requested mode and the loaded track. */
  private syncAiRace(): void {
    const wanted =
      this.aiRaceSetup !== null && this.track !== null && this.activeMap.id === this.aiRaceMapId;
    if (
      this.aiRace &&
      (!wanted || this.aiRace.track !== this.track || this.aiRaceBuiltFrom !== this.aiRaceSetup)
    ) {
      this.aiRace.dispose();
      this.aiRace = null;
      this.aiRaceBuiltFrom = null;
    }
    if (wanted && !this.aiRace && this.track && this.aiRaceSetup) {
      const course = this.aiCourseCache?.track === this.track ? this.aiCourseCache.course : undefined;
      this.aiRace = new AiRaceManager(this.scene, this.track, this.aiRaceSetup, course);
      this.aiCourseCache = { track: this.track, course: this.aiRace.course };
      this.aiRaceBuiltFrom = this.aiRaceSetup;
      // Upload every rival's textures now: pods outside the first frame would stutter in later.
      for (const model of this.rivalModelsFor(this.activeMap.id)) {
        for (const tex of getRivalSculpt(model)?.textures ?? []) this.renderer.initTexture(tex);
      }
      this.aiRace.bindPlayer(this.physics);
    }
    // AI races pick their own lap count; time trials use the map's
    this.checkpoints?.setTotalLaps(this.aiRace ? this.aiRace.laps : this.activeMap.laps ?? 1);
    if (import.meta.env.DEV) {
      const w = window as unknown as Record<string, unknown>;
      w.__aiRace = this.aiRace;
    }
  }

  /** Starts a campaign event or Free Race from the campaign screens. */
  private startAiRace(req: AiRaceRequest): void {
    if (this.isLoadingMap) return;
    this.initialDevFeat = null;
    this.aiRaceRequest = req;
    this.aiRaceSetup = {
      rivals: req.rivals.map((r) => ({ ...r })),
      laps: req.laps,
      format: req.format,
      featured: req.featured,
      grid: req.grid,
      playerGridSlot: req.playerGridSlot,
      seed: Math.floor(Math.random() * 1e9),
    };
    this.aiRaceMapId = req.mapId;
    if (this.raceState !== 'MENU') {
      // Coming from a results screen: leave the finished race without flashing the menu
      // (the race music keeps playing; a new map shows the loading screen first).
      this.input.clearAll();
      this.raceState = 'MENU';
      this.hud.setRacePosition(null);
      this.hud.setState('MENU', 'home');
    }
    this.loadAndStartMap(req.mapId);
  }

  /** Leaves an AI race for the campaign screen it was started from. */
  private returnToCampaign(): void {
    const req = this.aiRaceRequest;
    this.showMenu('home');
    this.campaignUi.openForRequest(req);
  }

  /** Position tower and rival radio, refreshed a few times a second. */
  private updateAiRaceHud(dt: number): void {
    const race = this.aiRace;
    if (!race) return;
    for (const ev of race.popEvents()) {
      this.campaignUi.pushRadio(ev);
      if (ev.kind === 'out' && !race.playerOut) {
        this.hud.showEventBadge(
          t('{name} IS OUT! {left} LEFT', { name: ev.rival.name.toUpperCase(), left: race.racersLeft }),
          'vector_boost'
        );
      }
    }
    this.towerRefreshSec -= dt;
    if (this.towerRefreshSec > 0) return;
    this.towerRefreshSec = AI_TOWER_REFRESH_SEC;
    const standings = race.getStandings();
    this.campaignUi.updateTower(standings, race.format, race.lastOneOut);
    if (race.playerOut) {
      this.hud.setRacePosition(t('OUT'), true);
      return;
    }
    const place = standings.findIndex((s) => s.isPlayer) + 1;
    const last = race.lastOneOut && place === race.racersLeft;
    this.hud.setRacePosition(`P${place} / ${race.racersLeft}`, last);
    // One warning a lap, while there is still track left to do something about it
    const lap = this.checkpoints?.getCurrentLap() ?? 1;
    const lapPart = (standings[place - 1]?.progress ?? 0) / race.course.lapLength - (lap - 1);
    if (last && lapPart > 0.6 && this.raceState === 'RACING' && this.lastPlaceWarnedLap !== lap) {
      this.lastPlaceWarnedLap = lap;
      this.hud.showEventBadge(t('LAST PLACE! PASS SOMEONE'), 'false_start');
      this.audio.playCheckpoint(false);
    }
  }

  private respawnAtCheckpoint(): void {
    if (
      !this.checkpoints ||
      (this.raceState !== 'RACING' &&
        this.raceState !== 'WRECKING' &&
        this.raceState !== 'WRECKED')
    ) {
      return;
    }
    if (this.aiRace?.playerOut) {
      // Nothing to go back to: a wreck in a no-wreck run skips ahead to the results
      if (this.raceState === 'WRECKING') this.onRaceFinished();
      return;
    }
    if (this.aiRace?.format === 'nowreck') {
      this.hud.showEventBadge(t('NO RESETS IN A NO-WRECK RUN'), 'false_start');
      return;
    }
    this.disassembly.reassemble(this.podMesh, this.selectedMod);
    this.podVfx.clearAll();
    const snap = this.checkpoints.getSnapshot();
    this.physics.resetToPose(snap.pos, snap.yaw, snap.pitch, snap.modTankSec);
    this.checkpoints.syncPrevPos(snap.pos);
    // Rivals pass through a freshly respawned pod for a moment, as the player does through theirs
    this.aiRace?.resetPlayerNav(snap.pos, this.checkpoints.getCurrentLap());
    this.aiRace?.setPlayerGhost(AI_PLAYER_RESPAWN_GHOST_SEC);
    this.podMesh.update(this.physics.state, 0.016, this.elapsedTime);
    this.snapCamera();
    this.wreckTimerSec = 0;
    this.accumulator = 0;
    this.raceState = 'RACING';
    this.hud.setState('RACING');
    this.fullscreen.setWakeLockActive(true);
  }

  private teleportToCheckpoint(gateIndex: number): void {
    if (!this.checkpoints || !this.isDevMap) return;
    const snap = this.checkpoints.teleportTo(gateIndex, this.physics.state.modTankSec);
    if (!snap) return;
    this.disassembly.reassemble(this.podMesh, this.selectedMod);
    this.podVfx.clearAll();
    this.physics.resetToPose(snap.pos, snap.yaw, snap.pitch, snap.modTankSec);
    this.checkpoints.syncPrevPos(snap.pos);
    this.podMesh.update(this.physics.state, 0.016, this.elapsedTime);
    this.snapCamera();
    this.wreckTimerSec = 0;
    this.accumulator = 0;
    this.raceState = 'RACING';
    this.hud.setState('RACING');
    this.fullscreen.setWakeLockActive(true);
    this.audio.resumeRaceMusic();
  }

  private syncAuthUi(options?: {
    busy?: boolean;
    statusText?: string | null;
    statusTone?: 'info' | 'error';
  }): void {
    const user = this.auth.getUser();
    this.hud.setAuthState(
      user,
      this.storage.getTotalBestScore(),
      options
    );
  }

  private enqueueAuthStateChange(user: GoogleUserProfile | null): Promise<void> {
    this.authChangeChain = this.authChangeChain
      .then(() => this.handleAuthStateChanged(user))
      .catch(() => {
        /* keep auth chain alive on transient errors */
      });
    return this.authChangeChain;
  }

  private async handleGoogleSignIn(): Promise<void> {
    this.syncAuthUi({ busy: true, statusText: null });
    const result = await this.auth.signIn();
    if (!result.ok) {
      this.syncAuthUi({
        busy: false,
        statusText: result.message,
        statusTone: result.reason === 'missing_config' || result.reason === 'redirecting' ? 'info' : 'error',
      });
      return;
    }
    await this.authChangeChain;
    this.syncAuthUi({ busy: false });
  }

  private applyPlayerKeyBindings(userId: string | null): void {
    this.keyboardControls = loadKeyboardControlsFromCookie(userId);
    this.input.setKeyboardControls(this.keyboardControls);
    this.hud.setKeyboardControls(this.keyboardControls);
  }

  private commitKeyboardControls(next: KeyboardControlSettings): void {
    this.keyboardControls = next;
    this.input.setKeyboardControls(next);
    this.hud.setKeyboardControls(next);
    saveKeyboardControlsToCookie(this.auth.getUser()?.uid ?? null, next);
  }

  private handleKeyBindingChange(action: KeyBindingAction, code: string): void {
    const nextBindings = reassignKeyBinding(this.keyboardControls.bindings, action, code);
    if (nextBindings[action] === this.keyboardControls.bindings[action]) return;
    this.commitKeyboardControls({
      ...this.keyboardControls,
      bindings: nextBindings,
    });
  }

  private handleThrustLevelChange(slotIndex: ThrustSlotIndex, valuePct: number): void {
    const nextLevels = updateThrustLevel(
      this.keyboardControls.thrustLevels,
      slotIndex,
      valuePct
    );
    this.commitKeyboardControls({
      ...this.keyboardControls,
      thrustLevels: nextLevels,
    });
  }

  private handleAverageThrustChange(enabled: boolean): void {
    if (this.keyboardControls.averageThrust === enabled) return;
    this.commitKeyboardControls({
      ...this.keyboardControls,
      averageThrust: enabled,
    });
  }

  private handleKeyBindingsReset(): void {
    this.commitKeyboardControls(cloneDefaultKeyboardControls());
  }

  private async handleGoogleSignOut(): Promise<void> {
    await this.auth.signOut();
    await this.authChangeChain;
  }

  private async handleAuthStateChanged(user: GoogleUserProfile | null): Promise<void> {
    if (!user) {
      this.leaderboard.clearSessionSync();
      this.storage.setActiveUser(null);
      this.applyPlayerKeyBindings(null);
      this.hud.renderMapMenu(this.storage, this.selectedMod);
      this.syncAuthUi({ busy: false, statusText: null });
      return;
    }

    this.storage.setActiveUser(user.uid);
    this.applyPlayerKeyBindings(user.uid);
    this.hud.renderMapMenu(this.storage, this.selectedMod);
    await this.syncAuthenticatedUser(user);

    if (
      this.raceState === 'FINISHED' &&
      this.lastFinishedRun &&
      this.lastFinishedRun.submittedForUid !== user.uid
    ) {
      const run = this.lastFinishedRun;
      run.submittedForUid = user.uid;
      await this.submitFinishedRunForSignedInUser(user, run);
    }
  }

  private getSyncErrorNotice(): string {
    const code = this.leaderboard.getLastSyncError();
    if (code === 'permission-denied') {
      return t('Cloud sync blocked by Firestore rules — publish firebase/firestore.rules in Firebase Console.');
    }
    if (code === 'not-found' || code === 'failed-precondition') {
      return t('Firestore database not ready — create Cloud Firestore in Firebase Console.');
    }
    return t('Offline — cloud times could not be synced yet, so PB was not saved.');
  }

  private async syncAuthenticatedUser(user: GoogleUserProfile): Promise<void> {
    this.syncAuthUi({ busy: false, statusText: t('Syncing cloud times…'), statusTone: 'info' });
    const synced = await this.leaderboard.ensureUserSynced(user, this.storage);
    this.hud.renderMapMenu(this.storage, this.selectedMod);
    this.syncAuthUi({
      busy: false,
      statusText:
        !synced && this.leaderboard.isConfigured()
          ? this.getSyncErrorNotice()
          : null,
      statusTone: !synced && this.leaderboard.getLastSyncError() === 'permission-denied' ? 'error' : 'info',
    });
    void this.refreshWorldRecords();
  }

  private async refreshWorldRecords(): Promise<void> {
    if (!this.leaderboard.isConfigured()) return;
    const records = await this.leaderboard.getTrackWorldRecords(false);
    this.hud.setWorldRecords(records);
  }

  private async openLeaderboards(initialMapId?: string): Promise<void> {
    await this.hud.openLeaderboardScreen(initialMapId);
  }

  private handleAcceptCookies(): void {
    this.storage.acceptCookies();
    this.hud.setCookieBannerVisible(false);
    this.hud.renderMapMenu(this.storage, this.selectedMod);
    this.syncAuthUi();
  }

  private handleDeclineCookies(): void {
    this.storage.declineCookies();
    this.hud.setCookieBannerVisible(false);
  }

  private showMenu(menuScreen: MenuScreen = 'home'): void {
    this.input.clearAll();
    this.resetPodToStart();
    this.lastFinishedRun = null;
    this.wreckTimerSec = 0;
    this.raceState = 'MENU';
    this.hud.setRacePosition(null);
    this.campaignUi.setRaceHudVisible(false);
    this.hud.renderMapMenu(this.storage, this.selectedMod);
    this.syncAuthUi();
    this.hud.setState('MENU', menuScreen);
    this.fullscreen.setWakeLockActive(false);
    this.audio.updateEngines(0, 0, 0, 0, false, false);
    this.audio.startMenuMusic();
  }

  private pauseRace(showPauseOverlay = true): void {
    if (this.raceState !== 'RACING' && this.raceState !== 'COUNTDOWN') return;
    this.input.clearTouch();
    this.pausedFromState = this.raceState;
    this.raceState = 'PAUSED';
    if (showPauseOverlay) {
      this.hud.setState('PAUSED');
    }
    this.fullscreen.setWakeLockActive(false);
    this.audio.updateEngines(0, 0, 0, 0, false, false);
    this.audio.pauseRaceMusic();
  }

  private resumeRace(): void {
    if (this.raceState !== 'PAUSED') return;
    // Return to whichever phase was paused. The countdown stays frozen while
    // paused (the loop only ticks it in COUNTDOWN) and continues from where it stopped.
    const resumeState = this.pausedFromState;
    this.raceState = resumeState;
    this.hud.setState(resumeState);
    if (resumeState === 'COUNTDOWN') {
      this.hud.updateCountdown(this.countdownSec);
    }
    this.fullscreen.setWakeLockActive(true);
    this.audio.resumeRaceMusic();
  }

  private handleEscape(): void {
    if (this.howToPlay.isOpen()) {
      this.howToPlay.close();
      return;
    }
    if (this.hud.isNewPilotTipVisible()) {
      this.dismissNewPilotTip();
      return;
    }
    if (this.hud.isHowToPlaySuggestionVisible()) {
      this.hud.dismissHowToPlaySuggestionAndContinue();
      return;
    }
    if (this.campaignUi.isOpen()) {
      this.campaignUi.back();
      return;
    }
    if (this.raceState === 'MENU') {
      this.hud.handleMenuBack();
    } else if (this.raceState === 'RACING' || this.raceState === 'COUNTDOWN') {
      this.pauseRace();
    } else if (this.raceState === 'PAUSED') {
      this.resumeRace();
    } else if (this.raceState === 'FINISHED') {
      if (this.aiRaceRequest) this.returnToCampaign();
      else this.showMenu('map');
    } else if (
      this.raceState === 'WRECKING' ||
      this.raceState === 'WRECKED'
    ) {
      if (this.aiRaceRequest) this.returnToCampaign();
      else this.showMenu();
    }
  }

  private handleGamepadBack(): void {
    if (this.howToPlay.isOpen()) {
      this.howToPlay.close();
      return;
    }
    if (this.hud.isNewPilotTipVisible()) {
      this.dismissNewPilotTip();
      return;
    }
    if (this.hud.isHowToPlaySuggestionVisible()) {
      this.hud.dismissHowToPlaySuggestionAndContinue();
      return;
    }
    if (this.hud.isKeyListening()) {
      this.hud.cancelKeyListening();
      return;
    }
    if (this.campaignUi.isOpen()) {
      this.campaignUi.back();
      return;
    }
    if (this.raceState === 'MENU') {
      this.hud.handleMenuBack();
    } else if (this.raceState === 'PAUSED') {
      this.resumeRace();
    } else if (this.raceState === 'FINISHED') {
      if (this.aiRaceRequest) this.returnToCampaign();
      else this.showMenu('map');
    }
  }

  private isEligibleForNewPilotTip(): boolean {
    if (this.newPilotTipShownThisSession || hasNewPilotTipCookie()) return false;
    if (this.storage.hasAnyBestTime() || this.storage.hasAnyStar()) return false;
    return true;
  }

  private showNewPilotTip(): void {
    this.newPilotTipShownThisSession = true;
    setNewPilotTipCookie();
    this.hud.setNewPilotTipVisible(true);
  }

  private dismissNewPilotTip(): void {
    this.hud.setNewPilotTipVisible(false);
    if (this.raceState === 'PAUSED') {
      this.resumeRace();
    }
  }

  private recordMapCollisionCrash(st: { lastLandingDamage: number; lastLandingEvent: string }, isFatal: boolean): boolean {
    // Never pause an AI race for the new-pilot tip (rival contact counts as a collision)
    if (this.aiRace) return false;
    const isMapCollision =
      st.lastLandingDamage > 0 &&
      (st.lastLandingEvent === 'hard_impact' ||
        st.lastLandingEvent === 'wall_scrape' ||
        st.lastLandingEvent === 'object_collision');
    if (
      !isMapCollision ||
      !this.isEligibleForNewPilotTip() ||
      this.elapsedTime - this.lastMapCollisionCrashTimeSec < 1.2
    ) {
      return false;
    }

    this.lastMapCollisionCrashTimeSec = this.elapsedTime;
    this.mapCollisionCrashCount += 1;
    if (this.mapCollisionCrashCount < 3) {
      return false;
    }

    if (isFatal) {
      this.newPilotTipShownThisSession = true;
      setNewPilotTipCookie();
      this.pendingNewPilotTipAfterWreck = true;
      return false;
    }

    this.pauseRace(false);
    this.showNewPilotTip();
    return true;
  }

  private triggerWreckSequence(): void {
    const st = this.physics.state;
    st.hullIntegrity = 0;
    if (this.cameraView === 'cockpit') {
      // Crashes are always watched from outside, starting behind the pod
      this.setInsideCockpit(false);
      this.chaseCam.snapToPod(st);
    }
    this.aiRace?.markPlayerWreck();
    this.input.clearAll();

    // Sync intact pod mesh to exact wreck pose before detaching parts into world space
    this.podMesh.update(st, FIXED_DT, this.elapsedTime);
    this.disassembly.start(
      st,
      this.physics.lastWreckInfo,
      this.podMesh,
      this.podVfx,
      this.audio
    );
    this.shakeCamera(1.0);
    this.audio.updateEngines(0, 0, 0, 0, false, false);

    this.wreckTimerSec = WRECK_ANIM_DURATION_SEC;
    this.accumulator = 0;
    this.raceState = 'WRECKING';
    this.hud.setState('WRECKING');
    this.fullscreen.setWakeLockActive(false);
    this.hud.updateTouchControls(this.input.getTouchState(), st);
    this.hud.updateWreckSequence(
      this.wreckTimerSec,
      WRECK_ANIM_DURATION_SEC,
      this.raceTimeMs,
      st.speedKmh
    );
  }

  private onRaceFinished(exactFinishMs?: number): void {
    if (!this.checkpoints) return;
    this.input.clearTouch();
    this.raceState = 'FINISHED';

    if (exactFinishMs !== undefined) {
      this.raceTimeMs = exactFinishMs;
    }
    const finishMs = Math.round(this.raceTimeMs);
    const splits = [...this.checkpoints.getSplits()];
    const achievedAt = Date.now();
    const { stars, score } = computeStarsAndScore(this.activeMap.id, finishMs);
    const user = this.auth.getUser();

    if (this.aiRace) {
      // Races against AI never save records, PBs or leaderboard times: contact with
      // opponents and their pace change lap times, so they are not comparable runs.
      const out = this.aiRace.playerOut;
      if (!out) this.aiRace.markPlayerFinished(finishMs);
      this.lastFinishedRun = null;
      const standings = this.aiRace.getStandings();
      const playerPlace = standings.findIndex((s) => s.isPlayer) + 1;
      this.hud.setState('FINISHED');
      this.fullscreen.setWakeLockActive(false);
      this.hud.setRacePosition(null);
      this.campaignUi.setRaceHudVisible(false);
      if (this.aiRaceRequest) {
        this.hud.setFinishOverlayVisible(false);
        this.campaignUi.showResults({
          request: this.aiRaceRequest,
          standings,
          playerPlace,
          totalRacers: this.aiRace.totalRacers,
        });
      } else {
        this.hud.showFinishScreen({ timeMs: finishMs, stars, score, isNewPB: false, isSignedIn: true });
        this.hud.showAiRaceResults(standings, playerPlace, this.aiRace.totalRacers);
      }
      this.audio.playCheckpoint(!out);
      this.audio.updateEngines(0, 0, 0, 0, false, false);
      return;
    }

    if (this.isDevMap) {
      // Dev test maps never save records or submit to leaderboards
      this.lastFinishedRun = null;
      this.hud.setState('FINISHED');
      this.fullscreen.setWakeLockActive(false);
      this.hud.showFinishScreen({ timeMs: finishMs, stars, score, isNewPB: false, isSignedIn: false });
      this.audio.playCheckpoint(true);
      this.audio.updateEngines(0, 0, 0, 0, false, false);
      return;
    }

    this.lastFinishedRun = {
      mapId: this.activeMap.id,
      finishMs,
      modification: this.selectedMod,
      splits,
      achievedAt,
      submittedForUid: user?.uid ?? null,
    };

    this.hud.setState('FINISHED');
    this.fullscreen.setWakeLockActive(false);
    this.hud.showFinishScreen({
      timeMs: finishMs,
      stars,
      score,
      isNewPB: false,
      isSignedIn: Boolean(user),
    });
    this.audio.playCheckpoint(true);
    this.audio.updateEngines(0, 0, 0, 0, false, false);

    void this.handleRaceFinishedAsync(this.activeMap.id, finishMs, splits, achievedAt);
  }

  private async handleRaceFinishedAsync(
    mapId: string,
    finishMs: number,
    splits: number[],
    achievedAt: number
  ): Promise<void> {
    const user = this.auth.getUser();
    const { stars, score } = computeStarsAndScore(mapId, finishMs);

    let isNewPB = false;
    let syncBlocked = false;

    if (user) {
      // Must fetch and merge cloud times in current session before saving any better time
      const cloudReady = !this.leaderboard.isConfigured() || (await this.leaderboard.ensureUserSynced(user, this.storage));
      if (!cloudReady) {
        syncBlocked = true;
      } else {
        const res = this.storage.recordRun(
          mapId,
          finishMs,
          this.selectedMod,
          splits,
          achievedAt
        );
        isNewPB = res.isNewPB;

        if (isNewPB && this.leaderboard.isConfigured()) {
          await this.leaderboard.submitImprovedRecord(
            user,
            mapId,
            res.record,
            this.storage
          );
          void this.refreshWorldRecords();
        }
      }
    } else {
      const res = this.storage.recordRun(
        mapId,
        finishMs,
        this.selectedMod,
        splits,
        achievedAt
      );
      isNewPB = res.isNewPB;
    }

    if (this.raceState !== 'FINISHED' || this.lastFinishedRun?.achievedAt !== achievedAt) return;
    // If guest signed in while this async step was in flight, let the auth handler own the finish UI
    if (!user && this.auth.getUser()) return;

    this.hud.showFinishScreen({
      timeMs: finishMs,
      stars,
      score,
      isNewPB,
      isSignedIn: Boolean(user),
      syncNotice: syncBlocked ? this.getSyncErrorNotice() : null,
    });

    if (this.leaderboard.isConfigured()) {
      const entries = await this.leaderboard.getTrackLeaderboard(
        mapId,
        user?.uid ?? null,
        false
      );
      if (
        this.raceState === 'FINISHED' &&
        this.lastFinishedRun?.achievedAt === achievedAt &&
        (!user ? !this.auth.getUser() : true)
      ) {
        this.hud.renderFinishLeaderboard(entries, Boolean(user));
      }
    } else {
      this.hud.renderFinishLeaderboard([], Boolean(user), true);
    }
  }

  private async submitFinishedRunForSignedInUser(
    user: GoogleUserProfile,
    run: {
      mapId: string;
      finishMs: number;
      modification: PodModificationId;
      splits: number[];
      achievedAt: number;
    }
  ): Promise<void> {
    const { stars, score } = computeStarsAndScore(run.mapId, run.finishMs);
    const cloudReady =
      !this.leaderboard.isConfigured() ||
      (await this.leaderboard.ensureUserSynced(user, this.storage));

    let isNewPB = false;
    const syncBlocked = !cloudReady;

    if (!syncBlocked) {
      const res = this.storage.recordRun(
        run.mapId,
        run.finishMs,
        run.modification,
        run.splits,
        run.achievedAt
      );
      isNewPB = res.isNewPB;

      if (isNewPB && this.leaderboard.isConfigured()) {
        await this.leaderboard.submitImprovedRecord(
          user,
          run.mapId,
          res.record,
          this.storage
        );
        void this.refreshWorldRecords();
      }
      this.syncAuthUi();
    }

    if (this.raceState !== 'FINISHED' || this.lastFinishedRun?.achievedAt !== run.achievedAt) {
      return;
    }

    this.hud.showFinishScreen({
      timeMs: run.finishMs,
      stars,
      score,
      isNewPB,
      isSignedIn: true,
      syncNotice: syncBlocked ? this.getSyncErrorNotice() : null,
    });

    if (this.leaderboard.isConfigured()) {
      const entries = await this.leaderboard.getTrackLeaderboard(
        run.mapId,
        user.uid,
        isNewPB
      );
      if (this.raceState === 'FINISHED' && this.lastFinishedRun?.achievedAt === run.achievedAt) {
        this.hud.renderFinishLeaderboard(entries, true);
      }
    } else {
      this.hud.renderFinishLeaderboard([], true, true);
    }
  }

  private loop(now: number, xrFrame?: XRFrame): void {
    const rawDt = (now - this.lastFrameTime) / 1000;
    this.lastFrameTime = now;
    if (this.raceState === 'MENU' && !this.isLoadingMap && rawDt > 0 && rawDt < .05) {
      this.menuSampleSec += rawDt;
      if (++this.menuFrameCount === 30) {
        this.menuFrameMs = Math.min(this.menuFrameMs, this.menuSampleSec * 1000 / 30);
        this.menuFrameCount = this.menuSampleSec = 0;
      }
    }
    const dt = Math.min(0.05, Math.max(0.0001, rawDt));
    this.elapsedTime += dt;

    const fpsElapsed = now - this.fpsSampleStart;
    if (fpsElapsed > 2000) {
      this.fpsFrameCount = 0;
      this.fpsSampleStart = now;
    } else {
      this.fpsFrameCount++;
      if (fpsElapsed >= 250) {
        this.hud.updateFps((this.fpsFrameCount * 1000) / fpsElapsed);
        this.fpsFrameCount = 0;
        this.fpsSampleStart = now;
      }
    }

    this.input.setVrInput(this.vr.pollControllers(xrFrame));
    const inputSnap = this.input.getSnapshot();
    this.gamepadMenu.update(now, dt, this.input.getActiveGamepad());

    if (this.raceState === 'COUNTDOWN') {
      const nitroJumpStart = this.selectedMod === 'nitro' && inputSnap.spaceHeld;
      if (
        !this.falseStartTriggered &&
        (inputSnap.targetLeft !== 0 || inputSnap.targetRight !== 0 || nitroJumpStart)
      ) {
        this.falseStartTriggered = true;
        if (this.aiRace) {
          // Rivals share the race clock, so a jump start costs engine time instead of +5 s
          this.engineLockSec = AI_FALSE_START_LOCK_SEC;
          this.hud.showEventBadge(t('FALSE START! ENGINES LOCKED'), 'false_start');
        } else {
          this.raceTimeMs += 5000;
          this.hud.showEventBadge(t('FALSE START! +5.0s PENALTY'), 'false_start');
        }
        this.audio.playImpact(0.45, 'generic');
      }

      this.countdownSec -= dt;
      const step = Math.ceil(this.countdownSec / 0.8);
      if (step < this.lastBeepStep && step >= 1) {
        this.lastBeepStep = step;
        this.audio.playCountdownBeep(false);
      }
      this.hud.updateCountdown(this.countdownSec);

      if (this.countdownSec <= 0) {
        this.raceState = 'RACING';
        this.hud.setState('RACING');
        this.hud.showGoFlash();
        this.audio.playCountdownBeep(true);
      }
    }

    if (
      this.track &&
      this.checkpoints &&
      (this.raceState === 'COUNTDOWN' || this.raceState === 'RACING')
    ) {
      const allowDrive =
        this.raceState === 'RACING' || this.raceState === 'COUNTDOWN';
      this.accumulator += dt;

      while (this.accumulator >= FIXED_DT) {
        // In AI races the engines stay off until GO (and through a false-start lock)
        const driveNow =
          allowDrive &&
          (!this.aiRace ||
            (this.raceState === 'RACING' && this.engineLockSec <= 0 && !this.aiRace.playerOut));
        if (this.raceState === 'RACING' && this.engineLockSec > 0) {
          this.engineLockSec = Math.max(0, this.engineLockSec - FIXED_DT);
        }
        const prevRaceTimeMs = this.raceTimeMs;
        if (this.raceState === 'RACING') {
          this.raceTimeMs += FIXED_DT * 1000;
        }
        this.physics.step(
          FIXED_DT,
          inputSnap,
          this.track,
          driveNow,
          this.raceState === 'RACING'
        );
        if (this.aiRace) {
          const phase = this.raceState === 'RACING' ? 'RACING' : 'COUNTDOWN';
          this.aiRace.step(FIXED_DT, phase, this.raceTimeMs, true);
          this.aiRace.resolveCollisions(phase === 'RACING');
        }
        this.accumulator -= FIXED_DT;

        const st = this.physics.state;
        if (st.airborneOverload) {
          this.shakeCamera(FIXED_DT * 1.4);
        } else if (st.nitroActive) {
          this.shakeCamera(FIXED_DT * 0.45);
        }

        if (st.lastLandingEvent === 'vector_boost') {
          this.podVfx.triggerShockwave(st.pos, st.groundHeight);
          this.shakeCamera(0.22);
          this.hud.showEventBadge(
            t('VECTOR BOOST! +{kmh} KM/H', { kmh: st.lastLandingBoostKmh }),
            'vector_boost'
          );
          this.audio.playPerfectDamp(true);
        } else if (st.lastLandingEvent === 'damped_landing') {
          this.podVfx.triggerShockwave(st.pos, st.groundHeight);
          this.hud.showEventBadge(t('DAMPED LANDING'), 'perfect_damp');
          this.audio.playPerfectDamp(false);
        } else if (st.lastLandingEvent === 'hard_impact') {
          this.podVfx.triggerSparks(st.pos, 32);
          this.shakeCamera(Math.min(1, st.lastLandingDamage / 30));
          this.hud.showEventBadge(
            t('HARD IMPACT -{pct}%', { pct: Math.round(st.lastLandingDamage) }),
            'hard_impact'
          );
          this.audio.playImpact(
            Math.min(1.3, Math.max(0.25, st.lastLandingDamage / 35)),
            'ground',
            0
          );
        } else if (st.lastLandingEvent === 'wall_scrape') {
          const scrapeSeverity = Math.min(1, Math.max(0.22, st.lastLandingDamage / 18));
          this.podVfx.triggerSparks(st.pos, Math.round(12 + scrapeSeverity * 12));
          this.shakeCamera(0.18 + scrapeSeverity * 0.34);
          this.audio.playImpact(
            Math.min(1.2, Math.max(0.22, st.lastLandingDamage / 15)),
            'wall',
            st.lastImpactPan
          );
        } else if (st.lastLandingEvent === 'wall_slide') {
          this.podVfx.triggerSparks(st.pos, 6, st.vel, 0.45);
          this.shakeCamera(0.06);
        } else if (st.lastLandingEvent === 'object_collision') {
          this.podVfx.triggerSparks(st.pos, 24);
          this.shakeCamera(Math.min(0.75, 0.28 + st.lastLandingDamage / 26));
          this.audio.playImpact(
            Math.min(1.3, Math.max(0.32, st.lastLandingDamage / 14)),
            'object',
            st.lastImpactPan
          );
        }

        if (st.lastOverheatDamage > 0) {
          this.podVfx.triggerSparks(st.pos, 24);
          this.shakeCamera(0.35);
          this.hud.showEventBadge(
            t('ENGINE OVERHEAT -{pct}%', { pct: Math.round(st.lastOverheatDamage) }),
            'hard_impact'
          );
          this.audio.playImpact(0.35, 'generic');
        }

        if (allowDrive && st.hullIntegrity <= 0) {
          this.recordMapCollisionCrash(st, true);
          this.triggerWreckSequence();
          break;
        }

        if (allowDrive && this.recordMapCollisionCrash(st, false)) {
          break;
        }

        if (this.raceState === 'RACING' && !this.aiRace?.playerOut) {
          const cpRes = this.checkpoints.update(
            st.pos,
            this.raceTimeMs,
            st.modTankSec,
            prevRaceTimeMs
          );
          if (cpRes.crossedCp !== null && cpRes.splitTimeMs !== null) {
            const pbSplits = this.storage.getCheckpointSplits(this.activeMap.id);
            const idx = (cpRes.splitIndex ?? cpRes.crossedCp) - 1;
            const refSplit =
              pbSplits && pbSplits[idx] !== undefined ? pbSplits[idx] : null;
            const delta = refSplit !== null ? cpRes.splitTimeMs - refSplit : null;
            this.hud.showCheckpointSplit(
              cpRes.crossedCp,
              this.checkpoints.totalCheckpoints,
              delta
            );
            this.audio.playCheckpoint(delta === null || delta <= 0);
          } else if (
            cpRes.completedLap !== null &&
            !cpRes.finished &&
            cpRes.splitTimeMs !== null
          ) {
            if (st.modTankMaxSec > 0) {
              st.modTankSec = st.modTankMaxSec;
              this.checkpoints.setLastSnapshotTank(st.modTankSec);
            }
            const pbSplits = this.storage.getCheckpointSplits(this.activeMap.id);
            const idx = (cpRes.splitIndex ?? 1) - 1;
            const refSplit =
              pbSplits && pbSplits[idx] !== undefined ? pbSplits[idx] : null;
            const delta = refSplit !== null ? cpRes.splitTimeMs - refSplit : null;
            this.hud.showCheckpointSplit(
              0,
              this.checkpoints.totalCheckpoints,
              delta
            );
            this.aiRace?.markPlayerLap(cpRes.splitTimeMs);
            const nextLap = this.checkpoints.getCurrentLap();
            const lapText =
              nextLap === this.checkpoints.totalLaps
                ? t('FINAL LAP! ({lap} / {total})', { lap: nextLap, total: this.checkpoints.totalLaps })
                : t('LAP {lap} / {total}', { lap: nextLap, total: this.checkpoints.totalLaps });
            this.hud.showEventBadge(lapText, 'vector_boost');
            this.audio.playCheckpoint(true);
          } else if (cpRes.finished) {
            this.onRaceFinished(cpRes.splitTimeMs ?? this.raceTimeMs);
            break;
          }
        } else {
          // Keep checkpoint crossing baseline aligned during countdown (e.g. jump starts)
          this.checkpoints.syncPrevPos(st.pos);
        }
      }

      if (this.raceState === 'RACING' && this.aiRace?.playerOut) {
        // Knocked out: the engines cut, the pod rolls on for a moment, then the results show
        if (this.outRollSec <= 0) {
          this.outRollSec = AI_OUT_ROLL_SEC;
          this.hud.showEventBadge(t('KNOCKED OUT!'), 'hard_impact');
          this.audio.playImpact(0.5, 'generic');
        } else {
          this.outRollSec -= dt;
          if (this.outRollSec <= 0) this.onRaceFinished();
        }
      }

      if (this.raceState === 'COUNTDOWN' || this.raceState === 'RACING') {
        const st = this.physics.state;
        const renderSt = this.physics.updateRenderState(this.accumulator / FIXED_DT);
        const nearSlice = this.track.findNearestSlice(
          renderSt.pos.x,
          renderSt.pos.z,
          renderSt.pos.y
        );
        const lateralOffset =
          (renderSt.pos.x - nearSlice.center.x) * nearSlice.right.x +
          (renderSt.pos.z - nearSlice.center.z) * nearSlice.right.z;
        this.podMesh.update(renderSt, dt, this.elapsedTime);
        if (this.aiRace) {
          this.aiRace.updateVisuals(this.accumulator / FIXED_DT, this.elapsedTime, this.camera.position);
          this.updateAiRaceHud(dt);
        }
        this.podVfx.update(renderSt, dt, {
          feature: nearSlice.feature,
          lateralOffset,
          canyonWidth: nearSlice.canyonWidth,
          distance: nearSlice.distance,
        });
        this.updateRaceCamera(renderSt, dt);
        // The pod is drawn between its last two physics ticks: same moment for the ghost
        this.goldGhost.update(
          this.raceTimeMs - (FIXED_DT - this.accumulator) * 1000,
          this.elapsedTime,
          renderSt.pos,
          this.camera.position
        );
        const inCave = nearSlice.feature === 'cave' || nearSlice.feature === 'stalactite_corridor';
        const refreshMs = Number.isFinite(this.menuFrameMs) ? this.menuFrameMs : undefined;
        if (this.raceState === 'RACING' && this.track.landscape?.quality.sample(rawDt, refreshMs)) {
          this.onResize();
        }
        this.track.update(renderSt.pos, this.elapsedTime);
        this.env.update(renderSt.pos, inCave, this.elapsedTime, dt);
        this.audio.updateEngines(
          st.pLeft,
          st.pRight,
          st.speedMs,
          st.landingBoost,
          st.airborneOverload,
          true,
          st.nitroActive,
          st.coolantActive,
          this.physics.wash.buffet
        );
        const wash = this.physics.wash;
        if (wash.buffet > 0.05) this.holdCameraShake(0.12 + 0.22 * wash.buffet);
        this.hud.setExhaustWash(wash.heatPerSec);
        this.hud.updateTelemetry(
          st,
          inputSnap,
          this.raceTimeMs,
          this.checkpoints.getCurrentCpNumber(),
          this.checkpoints.totalCheckpoints,
          this.checkpoints.getCurrentLap(),
          this.checkpoints.totalLaps
        );
        this.hud.updateTouchControls(this.input.getTouchState(), st);
        if (this.isDevMap && this.track) {
          const terrain = this.track.getTerrainAt(st.pos.x, st.pos.y, st.pos.z);
          this.hud.setDevTerrainLabel(getTerrainLabel(terrain));
        }
      }
    } else if (this.raceState === 'WRECKING' && this.track) {
      const st = this.physics.state;
      const wreckClockDt = Math.min(0.2, Math.max(0.0001, rawDt));
      this.wreckTimerSec -= wreckClockDt;
      this.accumulator += dt;
      this.tmpCamRight.set(1, 0, 0).applyQuaternion(this.camera.quaternion);

      while (this.accumulator >= FIXED_DT) {
        const { majorImpactTrauma } = this.disassembly.step(
          FIXED_DT,
          this.elapsedTime,
          st,
          this.physics.lastWreckInfo,
          this.track,
          this.podMesh,
          this.podVfx,
          this.audio,
          this.camera.position,
          this.tmpCamRight
        );
        if (majorImpactTrauma > 0) {
          this.shakeCamera(majorImpactTrauma);
        }
        if (this.aiRace) {
          // The race goes on while the player's pod is in pieces
          this.raceTimeMs += FIXED_DT * 1000;
          this.aiRace.step(FIXED_DT, 'RACING', this.raceTimeMs, false);
          this.aiRace.resolveCollisions(false);
        }
        this.accumulator -= FIXED_DT;
      }
      if (this.aiRace) {
        this.aiRace.updateVisuals(this.accumulator / FIXED_DT, this.elapsedTime, this.camera.position);
        this.updateAiRaceHud(dt);
      }

      this.goldGhost.update(this.raceTimeMs, this.elapsedTime, st.pos, this.camera.position);
      this.podVfx.stepParticlesOnly(dt);
      this.disassembly.getFocusTarget(this.tmpWreckFocusPos, this.tmpWreckFocusVel);

      const wreckElapsed =
        WRECK_ANIM_DURATION_SEC - Math.max(0, this.wreckTimerSec);
      if (this.vr.isPresenting()) {
        this.vr.updateWreckRig(this.tmpWreckFocusPos);
      } else {
        this.chaseCam.updateWreckCamera(
          this.camera,
          this.tmpWreckFocusPos,
          this.tmpWreckFocusVel,
          this.track,
          wreckElapsed,
          dt
        );
      }

      const nearFeat = this.track.findNearestSlice(
        this.tmpWreckFocusPos.x,
        this.tmpWreckFocusPos.z,
        this.tmpWreckFocusPos.y
      ).feature;
      const inCave = nearFeat === 'cave' || nearFeat === 'stalactite_corridor';
      this.track.update(this.tmpWreckFocusPos, this.elapsedTime);
      this.env.update(this.tmpWreckFocusPos, inCave, this.elapsedTime, dt);

      this.hud.updateWreckSequence(
        this.wreckTimerSec,
        WRECK_ANIM_DURATION_SEC,
        this.raceTimeMs,
        this.disassembly.getCockpitSpeedKmh()
      );

      if (this.wreckTimerSec <= 0 && this.aiRace) {
        // AI races keep the clock running, so respawn straight away instead of waiting on a menu
        this.wreckTimerSec = 0;
        if (this.aiRace.playerOut) {
          this.onRaceFinished();
        } else {
          this.respawnAtCheckpoint();
          this.hud.showEventBadge(t('BACK IN THE RACE'), 'vector_boost');
        }
      } else if (this.wreckTimerSec <= 0) {
        this.wreckTimerSec = 0;
        this.raceState = 'WRECKED';
        this.hud.setState('WRECKED');
        if (this.pendingNewPilotTipAfterWreck) {
          this.pendingNewPilotTipAfterWreck = false;
          this.showNewPilotTip();
        }
      }
    } else if (this.raceState === 'WRECKED') {
      this.podVfx.stepParticlesOnly(dt);
    }

    this.updateRivalSound();
    if (this.vr.isPresenting()) {
      const st = this.physics.state;
      this.vr.updateVrHud(now, {
        raceState: this.raceState,
        speedKmh: st.speedKmh,
        raceTimeMs: this.raceTimeMs,
        countdownSec: this.countdownSec,
        cpNum: this.checkpoints ? this.checkpoints.getCurrentCpNumber() : 0,
        totalCps: this.checkpoints ? this.checkpoints.totalCheckpoints : 0,
        lap: this.checkpoints ? this.checkpoints.getCurrentLap() : 1,
        totalLaps: this.checkpoints ? this.checkpoints.totalLaps : 1,
        hullIntegrity: st.hullIntegrity,
        mod: this.selectedMod,
        modTankSec: st.modTankSec,
        modTankMaxSec: st.modTankMaxSec,
        statusBanner: '',
      });
      this.renderer.render(this.scene, this.camera);
    } else if (this.raceState !== 'MENU') {
      this.composer.render();
    }
    if (!this.bootLoaderDismissed) {
      this.bootLoaderDismissed = true;
      requestAnimationFrame(() => this.dismissBootLoader());
    }
  }

  /** Rival engines around the camera: heard while the race runs, also during the player's own wreck. */
  private updateRivalSound(): void {
    const heard = this.rivalSounds;
    const wrecking = this.raceState === 'WRECKING';
    if (this.aiRace && (wrecking || this.raceState === 'RACING' || this.raceState === 'COUNTDOWN')) {
      this.camera.updateMatrixWorld();
      const earVel = wrecking ? this.tmpWreckFocusVel : this.physics.state.vel;
      this.aiRace.collectEngineSounds(this.camera.matrixWorld, earVel, this.elapsedTime, heard);
    } else {
      heard.length = 0;
    }
    this.audio.updateRivals(heard);
  }

  private dismissBootLoader(): void {
    const loader = document.getElementById('boot-loader');
    if (!loader) return;
    loader.classList.add('is-ready');
    let removed = false;
    const cleanup = () => {
      if (removed) return;
      removed = true;
      loader.remove();
    };
    loader.addEventListener('transitionend', cleanup, { once: true });
    window.setTimeout(cleanup, 500);
  }

  private getViewportSize(): { width: number; height: number } {
    const rawW =
      this.appEl.clientWidth ||
      window.visualViewport?.width ||
      window.innerWidth;
    const rawH =
      this.appEl.clientHeight ||
      window.visualViewport?.height ||
      window.innerHeight;
    return {
      width: Math.max(1, Math.round(rawW)),
      height: Math.max(1, Math.round(rawH)),
    };
  }

  private scheduleResize(): void {
    if (this.resizeRafId !== null) return;
    this.resizeRafId = requestAnimationFrame(() => {
      this.resizeRafId = null;
      this.onResize();
    });
  }

  private setBloomQuarterRes(w: number, h: number, dpr: number): void {
    const bw = Math.max(32, Math.floor((w * dpr) / 2));
    const bh = Math.max(32, Math.floor((h * dpr) / 2));
    this.bloomPass.setSize(bw, bh);
  }

  private onResize(): void {
    if (this.vr?.isPresenting()) return;
    const { width: w, height: h } = this.getViewportSize();
    const quality = this.track?.landscape?.quality;
    this.bloomPass.enabled = (quality?.level ?? 0) < 3;
    this.env.setShadowResolution(quality?.level ? 1024 : 2048);
    const dpr = Math.min(window.devicePixelRatio || 1, 2) * (quality?.scale ?? 1);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(w, h);
    this.setBloomQuarterRes(w, h, dpr);
  }

  private registerServiceWorker(): void {
    const isProd = Boolean(
      (import.meta as unknown as { env?: { PROD?: boolean } }).env?.PROD
    );
    if (!isProd || !('serviceWorker' in navigator)) {
      return;
    }
    window.addEventListener('load', () => {
      void navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {
        /* ignore service worker registration errors */
      });
    });
  }
}

// Translate the static index.html markup before any UI script rewrites it.
applyStaticTranslations();
new PodManiaApp();
