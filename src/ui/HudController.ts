import type { StorageManager } from '../core/StorageManager';
import {
  areKeyboardControlsDefault,
  cloneDefaultKeyBindings,
  cloneDefaultThrustLevels,
  DEFAULT_AVERAGE_THRUST,
  DEFAULT_KEY_BINDINGS,
  DEFAULT_THRUST_LEVELS,
  ENGINE_THRUST_SLOT_PAIRS,
  formatKeyCode,
  getThrustSlotBounds,
  getThrustSlotIndexForAction,
  isKeyBindingAction,
  isRemappableKeyCode,
  KEY_BINDING_META,
  type ThrustSlotIndex,
} from '../core/KeyBindings';
import {
  TOUCH_SLIDER_REV_FRAC,
  TOUCH_SLIDER_TOP_FRAC,
  TOUCH_SLIDER_ZERO_FRAC,
} from '../core/InputManager';
import {
  DIFFICULTY_TIERS,
  getMapById,
  MAP_REGISTRY,
} from '../maps/mapRegistry';
import { getRemaster } from '../maps/remasters';
import { DEV_MAP_CARDS } from '../maps/dev/devTestMaps';
import type { AiRaceStanding } from '../race/AiRaceManager';
import { BIOME_TILE_META, getMapBannerUrl } from './BiomeTileArt';
import {
  getHullPerformanceScale,
  getModificationById,
  POD_CONFIG,
  POD_MODIFICATIONS,
} from '../pod/PodConfig';
import { RECENT_UPDATES } from './RecentUpdatesData';
import { getLanguage, getLocale, LANGUAGES, setLanguage, t, t as tr, tMap } from '../i18n';
import { DEFAULT_VR_CONTROLS } from '../types';
import type {
  CameraView,
  GamepadControlScheme,
  VrControlSettings,
  EngineThrustLevels,
  GlobalStandingEntry,
  GoogleUserProfile,
  InputSnapshot,
  KeyBindingAction,
  KeyBindings,
  KeyboardControlSettings,
  MapDefinition,
  MapDifficulty,
  MasteryStars,
  PodModificationDef,
  PodModificationId,
  PodTelemetry,
  RaceState,
  TouchControlsState,
  TouchFingerState,
  TrackLeaderboardEntry,
  TrackVersion,
} from '../types';

const RAIL_ZERO_PCT =
  ((TOUCH_SLIDER_ZERO_FRAC - TOUCH_SLIDER_TOP_FRAC) /
    (TOUCH_SLIDER_REV_FRAC - TOUCH_SLIDER_TOP_FRAC)) *
  100;

const WRECKED_FUNNY_QUIPS: readonly string[] = [
  "Good news: both engines are still working. Bad news: they're now in different time zones.",
  'The good news is you found the track limit. The bad news is it was vertical.',
  'Your warranty expired roughly 0.003 seconds before impact.',
  "On the bright side, your pod is now 400% more aerodynamic—if you count 'confetti' as a shape.",
  'Physics just reminded you that brakes are a suggestion, not a feature.',
  'Pit crew report: we recovered the cockpit, half a turbine, and your dignity. Actually, scratch the last one.',
  'Gravity: 1. Your twin-turbine death trap: 0.',
];

export function formatTimeMs(ms: number): string {
  const totalMs = Math.max(0, Math.round(ms));
  const minutes = Math.floor(totalMs / 60000);
  const seconds = Math.floor((totalMs % 60000) / 1000);
  const millis = totalMs % 1000;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}

const TIER_DESCRIPTIONS: Record<MapDifficulty, string> = {
  easy: 'Forgiving canyon widths, sweeping banked turns & foundational terrain.',
  medium: 'Multi-tier split routes, banked wallrides, crosswinds & elemental hazards.',
  hard: 'High-risk cliff ledges, barrier chicanes, ion rails & continental marathons.',
  expert: 'True void leaps, crumbling spans, razor narrows & championship gauntlets.',
};

export type MenuScreen = 'home' | 'options' | 'map' | 'leaderboard' | 'updates';

export interface HudActions {
  onSelectMap: (mapId: string) => void;
  onSelectModification: (modId: PodModificationId) => void;
  onPause: () => void;
  onResume: () => void;
  onRestart: () => void;
  onRespawn: () => void;
  onTeleportCheckpoint: (gateIndex: number) => void;
  onBackToMenu: () => void;
  onToggleFullscreen: () => void;
  onOpenHowToPlay: () => void;
  /** Opens the Canyon Crown AI race campaign. */
  onOpenCampaign: () => void;
  shouldSuggestHowToPlay: () => boolean;
  onDismissHowToPlaySuggestion: () => void;
  onDismissNewPilotTip: () => void;
  onSfxVolumeChange: (volume: number) => void;
  onMusicVolumeChange: (volume: number) => void;
  onCameraViewChange: (view: CameraView) => void;
  onTrackVersionChange: (version: TrackVersion) => void;
  onGamepadSchemeChange: (scheme: GamepadControlScheme) => void;
  onVrControlsChange: (settings: VrControlSettings) => void;
  onToggleVr: () => void;
  onKeyBindingChange: (action: KeyBindingAction, code: string) => void;
  onThrustLevelChange: (slotIndex: ThrustSlotIndex, valuePct: number) => void;
  onAverageThrustChange: (enabled: boolean) => void;
  onKeyBindingsReset: () => void;
  onKeyBindCaptureChange: (capturing: boolean) => void;
  onGoogleSignIn: () => void;
  onGoogleSignOut: () => void;
  onAcceptCookies: () => void;
  onDeclineCookies: () => void;
  onOpenLeaderboards: (mapId?: string) => void;
  onFetchTrackLeaderboard: (mapId: string, forceRefresh: boolean) => Promise<TrackLeaderboardEntry[]>;
  onFetchGlobalLeaderboard: (forceRefresh: boolean) => Promise<GlobalStandingEntry[]>;
}

export class HudController {
  private readonly hudEl = document.getElementById('hud')!;
  private readonly touchControlsEl = document.getElementById('touch-controls')!;
  private readonly touchRailLeftEl = document.getElementById('touch-rail-fill-left')!;
  private readonly touchRailRightEl = document.getElementById('touch-rail-fill-right')!;
  private readonly touchMidCueEl = document.getElementById('touch-mid-cue')!;
  private readonly touchMidLabelEl = document.getElementById('touch-mid-label')!;
  private readonly touchFingerLeftEl = document.getElementById('touch-finger-left')!;
  private readonly touchFingerRightEl = document.getElementById('touch-finger-right')!;
  private readonly menuEl = document.getElementById('menu-overlay')!;
  private readonly menuModalCardEl = document.getElementById('menu-modal-card')!;
  private readonly menuScreenHomeEl = document.getElementById('menu-screen-home')!;
  private readonly menuScreenOptionsEl = document.getElementById('menu-screen-options')!;
  private readonly menuScreenMapEl = document.getElementById('menu-screen-map')!;
  private readonly menuScreenLeaderboardEl = document.getElementById('menu-screen-leaderboard')!;
  private readonly menuScreenUpdatesEl = document.getElementById('menu-screen-updates')!;
  private readonly updatesListEl = document.getElementById('updates-list')!;
  private readonly lbTabsEl = document.getElementById('lb-tabs')!;
  private readonly lbTabTrackBtn = document.getElementById('btn-lb-tab-track')!;
  private readonly lbTabGlobalBtn = document.getElementById('btn-lb-tab-global')!;
  private readonly lbTrackToolbarEl = document.getElementById('lb-track-toolbar')!;
  private readonly lbDiffSelectEl = document.getElementById('lb-diff-select') as HTMLSelectElement;
  private readonly lbMapSelectEl = document.getElementById('lb-map-select') as HTMLSelectElement;
  private readonly lbContentEl = document.getElementById('lb-content')!;
  private readonly lbPlayerDetailsEl = document.getElementById('lb-player-details')!;
  private readonly lbDetailsSummaryEl = document.getElementById('lb-details-summary')!;
  private readonly lbDetailsTableWrapEl = document.getElementById('lb-details-table-wrap')!;
  private readonly pauseEl = document.getElementById('pause-overlay')!;
  private readonly wreckedEl = document.getElementById('wrecked-overlay')!;
  private readonly finishEl = document.getElementById('finish-overlay')!;
  private readonly modGridEl = document.getElementById('mod-grid')!;
  private readonly podSpecSheetEl = document.getElementById('pod-spec-sheet')!;
  private readonly diffTabsEl = document.getElementById('difficulty-tabs')!;
  private readonly diffTierSummaryEl = document.getElementById('diff-tier-summary')!;
  private readonly totalStarsPillEl = document.getElementById('wizard-total-stars-pill')!;
  private readonly mapGridEl = document.getElementById('map-grid')!;
  private readonly pauseTeleportPanelEl = document.getElementById('pause-teleport-panel')!;
  private readonly pauseTeleportSelectEl = document.getElementById('pause-teleport-select') as HTMLSelectElement;
  private readonly devTerrainEl = document.getElementById('hud-dev-terrain')!;

  private readonly hudSpaceHintEl = document.getElementById('hud-space-hint')!;
  private readonly hudSpaceActionEl = document.getElementById('hud-space-action')!;
  private readonly timerEl = document.getElementById('hud-timer')!;
  private readonly fpsEl = document.getElementById('hud-fps')!;
  private readonly lapProgressEl = document.getElementById('hud-lap-progress')!;
  private readonly racePosEl = document.getElementById('hud-race-pos')!;
  private lastRacePosText: string | null = null;
  private readonly cpProgressEl = document.getElementById('hud-cp-progress')!;
  private readonly splitPillEl = document.getElementById('hud-split-pill')!;

  private readonly targetGoldEl = document.getElementById('hud-target-gold')!;
  private readonly targetSilverEl = document.getElementById('hud-target-silver')!;
  private readonly targetBronzeEl = document.getElementById('hud-target-bronze')!;
  private readonly targetPbEl = document.getElementById('hud-target-pb')!;

  private readonly hullPctEl = document.getElementById('hud-hull-pct')!;
  private readonly hullBarEl = document.getElementById('hud-hull-bar')!;

  private readonly countdownEl = document.getElementById('hud-countdown')!;
  private readonly eventBadgeEl = document.getElementById('hud-event-badge')!;
  private readonly wreckedFunnyTextEl = document.getElementById('wrecked-funny-text')!;

  private readonly speedEl = document.getElementById('hud-speed')!;
  private readonly modTankSectionEl = document.getElementById('hud-mod-tank-section')!;
  private readonly modTankLabelEl = document.getElementById('hud-mod-tank-label')!;
  private readonly modTankValEl = document.getElementById('hud-mod-tank-val')!;
  private readonly modTankBarEl = document.getElementById('hud-mod-tank-bar')!;

  private readonly leftWidgetEl = document.getElementById('hud-left-widget')!;
  private readonly rightWidgetEl = document.getElementById('hud-right-widget')!;
  private readonly leftPctEl = document.getElementById('hud-left-pct')!;
  private readonly rightPctEl = document.getElementById('hud-right-pct')!;
  private readonly leftBarEl = document.getElementById('hud-left-bar')!;
  private readonly rightBarEl = document.getElementById('hud-right-bar')!;
  private readonly leftHeatPctEl = document.getElementById('hud-left-heat-pct')!;
  private readonly rightHeatPctEl = document.getElementById('hud-right-heat-pct')!;
  private readonly leftHeatBarEl = document.getElementById('hud-left-heat-bar')!;
  private readonly rightHeatBarEl = document.getElementById('hud-right-heat-bar')!;

  private readonly leftKeycaps = Array.from(
    document.querySelectorAll<HTMLElement>('#hud-left-keys .keycap')
  );
  private readonly rightKeycaps = Array.from(
    document.querySelectorAll<HTMLElement>('#hud-right-keys .keycap')
  );

  private readonly finishTitleEl = document.getElementById('finish-title')!;
  private readonly finishTimeEl = document.getElementById('finish-time')!;
  private readonly finishMasteryEl = document.getElementById('finish-mastery')!;
  private readonly finishScoreEl = document.getElementById('finish-score')!;
  private readonly finishGuestBannerEl = document.getElementById('finish-guest-login-banner')!;
  private readonly finishGoogleSignInBtn = document.getElementById(
    'btn-finish-google-signin'
  ) as HTMLButtonElement;
  private readonly finishGoogleSignInLabelEl = document.getElementById(
    'btn-finish-google-signin-label'
  )!;
  private readonly finishGuestStatusEl = document.getElementById('finish-guest-status')!;
  private readonly finishSyncNoticeEl = document.getElementById('finish-sync-notice')!;
  private readonly finishLbWrapEl = document.getElementById('finish-leaderboard-wrap')!;
  private readonly finishLbRankEl = document.getElementById('finish-lb-rank')!;
  private readonly finishLbHeadingEl = document.getElementById('finish-lb-heading');
  private readonly finishLbTableEl = document.getElementById('finish-lb-table')!;

  private readonly authSignedOutEl = document.getElementById('menu-auth-signed-out')!;
  private readonly authSignInBtn = document.getElementById('btn-menu-google-signin') as HTMLButtonElement;
  private readonly authSignInLabelEl = document.getElementById('btn-menu-google-signin-label')!;
  private readonly authAccountCardEl = document.getElementById('menu-account-card')!;
  private readonly authAvatarEl = document.getElementById('menu-account-avatar') as HTMLImageElement;
  private readonly authNameEl = document.getElementById('menu-account-name')!;
  private readonly authScoreEl = document.getElementById('menu-account-score')!;
  private readonly authStatusEl = document.getElementById('menu-auth-status')!;
  private readonly cookieBannerEl = document.getElementById('cookie-banner')!;
  private readonly messengerBannerEl = document.getElementById('messenger-browser-banner');
  private readonly messengerCopyLinkBtn = document.getElementById(
    'btn-messenger-copy-link'
  ) as HTMLButtonElement | null;
  private readonly htpSuggestionEl = document.getElementById('htp-suggestion-overlay')!;
  private readonly newPilotTipEl = document.getElementById('new-pilot-tip-overlay')!;
  private readonly mobileFsPromptEl = document.getElementById('hud-mobile-fs-prompt');
  private readonly keybindsEnginesListEl = document.getElementById('keybinds-engines-list')!;
  private readonly keybindsUtilityListEl = document.getElementById('keybinds-utility-list')!;
  private readonly avgThrustToggleBtn = document.getElementById(
    'btn-avg-thrust-toggle'
  ) as HTMLButtonElement;
  private readonly keybindsCustomPillEl = document.getElementById('keybinds-custom-pill')!;
  private readonly keybindsResetBtn = document.getElementById(
    'btn-keybinds-reset'
  ) as HTMLButtonElement;
  private readonly keybindsStatusEl = document.getElementById('keybinds-status')!;
  private readonly langSwitchEl = document.getElementById('menu-lang-switch');
  private readonly keybindButtons = new Map<KeyBindingAction, HTMLButtonElement>();
  private readonly keybindLabels = new Map<KeyBindingAction, HTMLElement>();
  private readonly thrustSliders = new Map<ThrustSlotIndex, HTMLInputElement>();
  private readonly thrustNumberInputs = new Map<ThrustSlotIndex, HTMLInputElement>();
  private readonly thrustNumberWraps = new Map<ThrustSlotIndex, HTMLElement>();

  private keyBindings: KeyBindings = cloneDefaultKeyBindings();
  private thrustLevels: EngineThrustLevels = cloneDefaultThrustLevels();
  private averageThrust: boolean = DEFAULT_AVERAGE_THRUST;
  private listeningAction: KeyBindingAction | null = null;
  private keybindsStatusTimeout: number | null = null;

  private splitHideTimeout: number | null = null;
  private badgeHideTimeout: number | null = null;
  /** In the hot part of another pod's exhaust (AI races). */
  private inHotWash = false;
  private goFlashTimeout: number | null = null;
  private fsPromptTimeout: number | null = null;
  private isFullscreen = false;
  private isFullscreenSupported = false;
  private fsPromptDismissed = false;
  private activeDifficultyFilter: MapDifficulty | 'devmaps' = 'easy';
  private lastStorage: StorageManager | null = null;
  private minimalHud = HudController.readMinimalHudPref();
  private lastWreckQuipIdx = -1;
  private currentMod: PodModificationId = 'none';
  private lastGamepadConnected = false;
  private gamepadScheme: GamepadControlScheme = 'sticks';
  private vrControls: VrControlSettings = { ...DEFAULT_VR_CONTROLS };
  private trackVersion: TrackVersion = 'original';
  private isVrPresenting = false;
  private isVrSupported = false;
  private activeLbTab: 'track' | 'global' = 'global';
  private activeMenuScreen: MenuScreen = 'home';
  private lbReturnScreen: 'home' | 'map' = 'home';
  private leaderboardRequestId = 0;
  private selectedGlobalUserId: string | null = null;
  private lastGlobalEntries: GlobalStandingEntry[] = [];
  private worldRecords: Record<string, TrackLeaderboardEntry> = {};
  private lastRenderedFps = -1;

  private static readMinimalHudPref(): boolean {
    try {
      return window.localStorage.getItem('podmania.hudMinimal') === '1';
    } catch {
      return false;
    }
  }

  constructor(private readonly actions: HudActions) {
    document.getElementById('btn-resume')?.addEventListener('click', () => this.actions.onResume());
    document.getElementById('btn-pause-restart')?.addEventListener('click', () => this.actions.onRestart());
    document.getElementById('btn-pause-menu')?.addEventListener('click', () => this.actions.onBackToMenu());
    document.getElementById('btn-wreck-respawn')?.addEventListener('click', () => this.actions.onRespawn());
    document.getElementById('btn-wreck-restart')?.addEventListener('click', () => this.actions.onRestart());
    document.getElementById('btn-finish-menu')?.addEventListener('click', () => this.actions.onBackToMenu());
    document.getElementById('btn-finish-retry')?.addEventListener('click', () => this.actions.onRestart());
    document.getElementById('btn-hud-respawn')?.addEventListener('click', () => this.actions.onRespawn());
    document.getElementById('btn-hud-restart')?.addEventListener('click', () => this.actions.onRestart());
    document.getElementById('btn-hud-pause')?.addEventListener('click', () => this.actions.onPause());
    document.getElementById('btn-hud-toggle')?.addEventListener('click', () => this.toggleMinimalHud());
    document.getElementById('btn-pause-hud')?.addEventListener('click', () => this.toggleMinimalHud());
    document.getElementById('btn-pause-teleport')?.addEventListener('click', () => {
      const idx = Number(this.pauseTeleportSelectEl.value);
      if (!Number.isNaN(idx)) {
        this.actions.onTeleportCheckpoint(idx);
      }
    });
    document.getElementById('btn-hud-fullscreen')?.addEventListener('click', () => this.actions.onToggleFullscreen());
    document.getElementById('btn-pause-fullscreen')?.addEventListener('click', () => this.actions.onToggleFullscreen());
    document.getElementById('btn-menu-fullscreen')?.addEventListener('click', () => this.actions.onToggleFullscreen());
    document.getElementById('btn-home-vr')?.addEventListener('click', () => this.actions.onToggleVr());
    document.getElementById('btn-pause-vr')?.addEventListener('click', () => this.actions.onToggleVr());
    document.getElementById('btn-options-vr')?.addEventListener('click', () => this.actions.onToggleVr());
    document.getElementById('btn-home-fullscreen')?.addEventListener('click', () => this.actions.onToggleFullscreen());
    document.getElementById('btn-hud-fs-prompt-enter')?.addEventListener('click', () => {
      this.hideMobileFullscreenPrompt();
      this.actions.onToggleFullscreen();
    });
    document.getElementById('btn-hud-fs-prompt-dismiss')?.addEventListener('click', () => {
      this.fsPromptDismissed = true;
      this.hideMobileFullscreenPrompt();
    });
    document.getElementById('btn-menu-htp')?.addEventListener('click', () => this.actions.onOpenHowToPlay());
    document.getElementById('btn-pause-htp')?.addEventListener('click', () => this.actions.onOpenHowToPlay());

    // Unified Race Setup Navigation
    document.getElementById('btn-menu-start')?.addEventListener('click', () => {
      if (this.currentMod !== 'none') {
        this.actions.onSelectModification('none');
      }
      if (this.actions.shouldSuggestHowToPlay()) {
        this.setHowToPlaySuggestionVisible(true);
        return;
      }
      this.setMenuScreen('map');
    });
    document.getElementById('btn-htp-suggest-read')?.addEventListener('click', () => {
      this.actions.onDismissHowToPlaySuggestion();
      this.setHowToPlaySuggestionVisible(false);
      this.setMenuScreen('map');
      this.actions.onOpenHowToPlay();
    });
    document.getElementById('btn-htp-suggest-skip')?.addEventListener('click', () => {
      this.actions.onDismissHowToPlaySuggestion();
      this.setHowToPlaySuggestionVisible(false);
      this.setMenuScreen('map');
    });
    document.getElementById('btn-new-pilot-tip-fly')?.addEventListener('click', () => {
      this.setNewPilotTipVisible(false);
      this.actions.onDismissNewPilotTip();
    });
    document.getElementById('btn-new-pilot-tip-htp')?.addEventListener('click', () => {
      this.setNewPilotTipVisible(false);
      if (this.pauseEl.classList.contains('hidden') && this.wreckedEl.classList.contains('hidden')) {
        this.setState('PAUSED');
      }
      this.actions.onOpenHowToPlay();
    });
    document.getElementById('btn-menu-campaign')?.addEventListener('click', () => this.actions.onOpenCampaign());
    document.getElementById('btn-menu-leaderboards')?.addEventListener('click', () => {
      this.lbReturnScreen = 'home';
      this.actions.onOpenLeaderboards();
    });
    document.getElementById('btn-menu-options')?.addEventListener('click', () => this.setMenuScreen('options'));
    document.getElementById('btn-menu-updates')?.addEventListener('click', () => this.setMenuScreen('updates'));
    document.getElementById('btn-options-back')?.addEventListener('click', () => this.setMenuScreen('home'));
    document.getElementById('btn-updates-back')?.addEventListener('click', () => this.setMenuScreen('home'));
    document.getElementById('btn-map-back')?.addEventListener('click', () => this.setMenuScreen('home'));
    document.getElementById('btn-lb-back')?.addEventListener('click', () => {
      if (this.selectedGlobalUserId !== null) {
        this.closeGlobalPlayerDetails();
        return;
      }
      this.setMenuScreen(this.lbReturnScreen);
    });
    document.getElementById('btn-lb-details-back')?.addEventListener('click', () => {
      this.closeGlobalPlayerDetails();
    });
    document.getElementById('btn-lb-refresh')?.addEventListener('click', () => void this.refreshActiveLeaderboard(true));
    this.lbTabTrackBtn.addEventListener('click', () => {
      this.selectedGlobalUserId = null;
      this.activeLbTab = 'track';
      void this.refreshActiveLeaderboard(false);
    });
    this.lbTabGlobalBtn.addEventListener('click', () => {
      this.selectedGlobalUserId = null;
      this.activeLbTab = 'global';
      void this.refreshActiveLeaderboard(false);
    });
    this.lbDiffSelectEl.addEventListener('change', () => {
      this.populateLeaderboardMapSelect();
      void this.refreshActiveLeaderboard(false);
    });
    this.lbMapSelectEl.addEventListener('change', () => {
      void this.refreshActiveLeaderboard(false);
    });
    this.initLeaderboardSelectors();
    this.authSignInBtn?.addEventListener('click', () => this.actions.onGoogleSignIn());
    this.finishGoogleSignInBtn?.addEventListener('click', () => this.actions.onGoogleSignIn());
    document.getElementById('btn-menu-google-signout')?.addEventListener('click', () => this.actions.onGoogleSignOut());
    document.getElementById('btn-cookie-accept')?.addEventListener('click', () => this.actions.onAcceptCookies());
    document.getElementById('btn-cookie-decline')?.addEventListener('click', () => this.actions.onDeclineCookies());
    document.getElementById('btn-messenger-dismiss')?.addEventListener('click', () => {
      this.setMessengerBannerVisible(false);
    });
    this.messengerCopyLinkBtn?.addEventListener('click', () => {
      void this.copyGameUrlToClipboard();
    });

    this.bindVolumeSliders('sfx', (vol) => this.actions.onSfxVolumeChange(vol));
    this.bindVolumeSliders('music', (vol) => this.actions.onMusicVolumeChange(vol));
    this.bindCameraViewButtons();
    this.bindTrackVersionButtons();
    this.bindGamepadSchemeButtons();
    this.bindVrControlToggles();
    this.initKeyBindingsUi();
    this.renderRecentUpdatesUi();
    this.applyMinimalHud();
    this.renderLanguageSwitch();
  }

  private renderLanguageSwitch(): void {
    const container = this.langSwitchEl;
    if (!container) return;
    const active = getLanguage();
    container.textContent = '';
    container.setAttribute('aria-label', t('Language'));
    for (const lang of LANGUAGES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `menu-lang-btn${lang.id === active ? ' active' : ''}`;
      btn.textContent = lang.short;
      btn.title = lang.label;
      btn.lang = lang.id;
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', lang.id === active ? 'true' : 'false');
      btn.setAttribute('aria-label', lang.label);
      btn.addEventListener('click', () => setLanguage(lang.id));
      container.appendChild(btn);
    }
  }

  /** Re-renders every script-generated label after the UI language changes. */
  public refreshLanguage(): void {
    this.renderLanguageSwitch();
    this.renderKeyBindingsUi();
    this.syncDynamicKeyLabels();
    this.setFullscreenState(this.isFullscreen, this.isFullscreenSupported);
    this.setVrState(this.isVrPresenting, this.isVrSupported);
    if (this.lastStorage) {
      this.renderMapMenu(this.lastStorage, this.currentMod);
    }
    const lbDiff = this.lbDiffSelectEl.value;
    const lbMap = this.lbMapSelectEl.value;
    this.initLeaderboardSelectors();
    if (lbDiff) {
      this.lbDiffSelectEl.value = lbDiff;
      this.populateLeaderboardMapSelect();
      if (lbMap) this.lbMapSelectEl.value = lbMap;
    }
    if (this.activeMenuScreen === 'leaderboard') {
      void this.refreshActiveLeaderboard(false);
    }
  }

  private renderRecentUpdatesUi(): void {
    this.updatesListEl.textContent = '';
    for (const update of RECENT_UPDATES) {
      const card = document.createElement('article');
      card.className = `update-card accent-${update.accent}`;

      const header = document.createElement('div');
      header.className = 'update-card-header';

      const title = document.createElement('h3');
      title.className = 'update-card-title';
      title.textContent = update.title;

      const dateEl = document.createElement('span');
      dateEl.className = 'update-card-date';
      dateEl.textContent = update.date;

      header.appendChild(title);
      header.appendChild(dateEl);

      const reason = document.createElement('p');
      reason.className = 'update-card-summary';
      reason.textContent = update.reason;

      card.appendChild(header);
      card.appendChild(reason);

      for (const category of update.categories) {
        const catGroup = document.createElement('div');
        catGroup.className = 'update-category-group';

        const catTitle = document.createElement('h4');
        catTitle.className = 'update-category-title';
        catTitle.textContent = category.title;

        const list = document.createElement('ul');
        list.className = 'update-changes-list';

        for (const itemText of category.items) {
          const li = document.createElement('li');
          li.className = 'update-change-item';
          li.textContent = itemText;
          list.appendChild(li);
        }

        catGroup.appendChild(catTitle);
        catGroup.appendChild(list);
        card.appendChild(catGroup);
      }

      this.updatesListEl.appendChild(card);
    }
  }

  private createKeybindButton(action: KeyBindingAction): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'keybind-btn';
    btn.dataset.action = action;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.listeningAction === action) {
        this.cancelKeyListening();
      } else {
        this.startListeningForKey(action);
      }
    });
    this.keybindButtons.set(action, btn);
    return btn;
  }

  private getActionDisplayLabel(action: KeyBindingAction): string {
    const slotIdx = getThrustSlotIndexForAction(action);
    const meta = KEY_BINDING_META.find((m) => m.action === action);
    if (slotIdx !== null && meta) {
      const pct = this.thrustLevels[slotIdx];
      return t(meta.group === 'left' ? 'Left {pct}%' : 'Right {pct}%', { pct });
    }
    return meta ? t(meta.label) : action;
  }

  private initKeyBindingsUi(): void {
    // Paired Left/Right engine thrust rows (ordered highest to lowest)
    for (const pair of ENGINE_THRUST_SLOT_PAIRS) {
      const row = document.createElement('div');
      row.className = 'keybind-engine-row';

      const leftBtn = this.createKeybindButton(pair.leftAction);
      const rightBtn = this.createKeybindButton(pair.rightAction);

      const thrustControl = document.createElement('div');
      thrustControl.className = 'keybind-thrust-control';

      const bounds = getThrustSlotBounds(pair.slotIndex);
      const slider = document.createElement('input');
      slider.type = 'range';
      slider.className = 'audio-range keybind-thrust-range';
      slider.min = String(bounds.min);
      slider.max = String(bounds.max);
      slider.step = '1';
      slider.value = String(this.thrustLevels[pair.slotIndex]);
      slider.addEventListener('input', () => {
        this.actions.onThrustLevelChange(pair.slotIndex, Number(slider.value));
      });

      const numWrap = document.createElement('div');
      numWrap.className = 'keybind-thrust-num-wrap';

      const numInput = document.createElement('input');
      numInput.type = 'number';
      numInput.className = 'keybind-thrust-input';
      numInput.min = String(bounds.min);
      numInput.max = String(bounds.max);
      numInput.step = '1';
      numInput.value = String(this.thrustLevels[pair.slotIndex]);
      numInput.addEventListener('change', () => {
        const parsed = numInput.value.trim() === '' ? NaN : Number(numInput.value);
        if (Number.isFinite(parsed)) {
          this.actions.onThrustLevelChange(pair.slotIndex, parsed);
        }
        numInput.value = String(this.thrustLevels[pair.slotIndex]);
      });
      numInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          numInput.blur();
        }
      });

      const unit = document.createElement('span');
      unit.className = 'keybind-thrust-unit';
      unit.textContent = '%';

      numWrap.appendChild(numInput);
      numWrap.appendChild(unit);
      thrustControl.appendChild(slider);
      thrustControl.appendChild(numWrap);

      row.appendChild(leftBtn);
      row.appendChild(thrustControl);
      row.appendChild(rightBtn);
      this.keybindsEnginesListEl.appendChild(row);

      this.thrustSliders.set(pair.slotIndex, slider);
      this.thrustNumberInputs.set(pair.slotIndex, numInput);
      this.thrustNumberWraps.set(pair.slotIndex, numWrap);
    }

    // Mod & Utility bindings
    for (const meta of KEY_BINDING_META) {
      if (meta.group !== 'utility') continue;
      const row = document.createElement('div');
      row.className = 'keybind-row';

      const label = document.createElement('span');
      label.className = 'keybind-label';
      label.textContent = t(meta.label);
      this.keybindLabels.set(meta.action, label);

      const btn = this.createKeybindButton(meta.action);
      row.appendChild(label);
      row.appendChild(btn);
      this.keybindsUtilityListEl.appendChild(row);
    }

    this.avgThrustToggleBtn.addEventListener('click', () => {
      this.cancelKeyListening();
      const next = !this.averageThrust;
      this.actions.onAverageThrustChange(next);
      this.showKeybindsStatus(
        t(
          next
            ? 'Average thrust enabled (saved to player cookie).'
            : 'Average thrust disabled.'
        ),
        false
      );
    });

    this.keybindsResetBtn.addEventListener('click', () => {
      this.cancelKeyListening();
      this.actions.onKeyBindingsReset();
      this.showKeybindsStatus(t('Restored default keyboard controls.'), false);
    });

    window.addEventListener(
      'keydown',
      (e) => {
        if (!this.listeningAction) return;
        e.preventDefault();
        e.stopPropagation();
        if (e.repeat) return;

        if (e.code === 'Escape') {
          this.cancelKeyListening();
          return;
        }

        if (!isRemappableKeyCode(e.code)) {
          this.showKeybindsStatus(
            t('That key cannot be bound. Press another key or Esc.'),
            true
          );
          return;
        }

        const action = this.listeningAction;
        const conflicting = KEY_BINDING_META.find(
          (m) => m.action !== action && this.keyBindings[m.action] === e.code
        );
        this.cancelKeyListening();
        this.actions.onKeyBindingChange(action, e.code);
        if (conflicting) {
          this.showKeybindsStatus(
            t('Bound {key} (swapped with {other}).', {
              key: formatKeyCode(e.code),
              other: this.getActionDisplayLabel(conflicting.action),
            }),
            false
          );
        } else {
          this.showKeybindsStatus(
            t('Saved {key} to player cookie.', { key: formatKeyCode(e.code) }),
            false
          );
        }
      },
      true
    );

    window.addEventListener('pointerdown', (e) => {
      if (!this.listeningAction) return;
      const target = e.target as HTMLElement | null;
      if (target && target.closest('.keybind-btn')) return;
      this.cancelKeyListening();
    });

    this.renderKeyBindingsUi();
  }

  private startListeningForKey(action: KeyBindingAction): void {
    const wasListening = this.listeningAction !== null;
    this.listeningAction = action;
    if (!wasListening) {
      this.actions.onKeyBindCaptureChange(true);
    }
    this.renderKeyBindingsUi();
    this.showKeybindsStatus(t('Press any key to bind, or Esc to cancel.'), false);
  }

  public cancelKeyListening(): void {
    if (this.listeningAction === null) return;
    this.listeningAction = null;
    this.actions.onKeyBindCaptureChange(false);
    this.renderKeyBindingsUi();
  }

  public isKeyListening(): boolean {
    return this.listeningAction !== null;
  }

  private showKeybindsStatus(message: string, warn: boolean): void {
    this.keybindsStatusEl.textContent = message;
    this.keybindsStatusEl.classList.toggle('warn', warn);
    this.keybindsStatusEl.classList.remove('hidden');
    if (this.keybindsStatusTimeout !== null) {
      window.clearTimeout(this.keybindsStatusTimeout);
    }
    this.keybindsStatusTimeout = window.setTimeout(() => {
      if (!this.listeningAction) {
        this.keybindsStatusEl.classList.add('hidden');
      }
      this.keybindsStatusTimeout = null;
    }, 3200);
  }

  public setKeyboardControls(settings: KeyboardControlSettings): void {
    this.keyBindings = { ...settings.bindings };
    this.thrustLevels = [...settings.thrustLevels] as EngineThrustLevels;
    this.averageThrust = Boolean(settings.averageThrust);
    this.renderKeyBindingsUi();
    this.syncDynamicKeyLabels();
  }

  public setKeyBindings(bindings: KeyBindings): void {
    this.keyBindings = { ...bindings };
    this.renderKeyBindingsUi();
    this.syncDynamicKeyLabels();
  }

  private renderKeyBindingsUi(): void {
    const isDefault = areKeyboardControlsDefault({
      bindings: this.keyBindings,
      thrustLevels: this.thrustLevels,
      averageThrust: this.averageThrust,
    });
    this.keybindsCustomPillEl.classList.toggle('hidden', isDefault);
    this.keybindsResetBtn.disabled = isDefault;
    this.avgThrustToggleBtn.setAttribute(
      'aria-checked',
      this.averageThrust ? 'true' : 'false'
    );

    for (const pair of ENGINE_THRUST_SLOT_PAIRS) {
      const pct = this.thrustLevels[pair.slotIndex];
      const isModified = pct !== DEFAULT_THRUST_LEVELS[pair.slotIndex];
      const ariaLabel = t('Thrust level {slot}', { slot: pair.slotIndex + 1 });

      const slider = this.thrustSliders.get(pair.slotIndex);
      if (slider) {
        slider.value = String(pct);
        slider.setAttribute('aria-label', ariaLabel);
      }
      const numInput = this.thrustNumberInputs.get(pair.slotIndex);
      if (numInput && document.activeElement !== numInput) {
        numInput.value = String(pct);
        numInput.setAttribute('aria-label', ariaLabel);
      }
      const numWrap = this.thrustNumberWraps.get(pair.slotIndex);
      if (numWrap) {
        numWrap.classList.toggle('is-modified', isModified);
        numWrap.classList.toggle('is-rev', pct < 0);
      }
    }

    for (const meta of KEY_BINDING_META) {
      const btn = this.keybindButtons.get(meta.action);
      if (!btn) continue;
      const isListening = this.listeningAction === meta.action;
      const code = this.keyBindings[meta.action];
      const isModified = code !== DEFAULT_KEY_BINDINGS[meta.action];

      btn.classList.toggle('is-listening', isListening);
      btn.classList.toggle('is-modified', !isListening && isModified);
      btn.textContent = isListening ? t('Press key…') : formatKeyCode(code);
      btn.title = isListening
        ? t('Press any key to assign, or Esc to cancel')
        : `${this.getActionDisplayLabel(meta.action)}: ${formatKeyCode(code)} (${code})`;
      const labelEl = this.keybindLabels.get(meta.action);
      if (labelEl) labelEl.textContent = t(meta.label);
    }
  }

  private syncDynamicKeyLabels(): void {
    // Bottom HUD engine keycaps
    for (const el of [...this.leftKeycaps, ...this.rightKeycaps]) {
      const actionAttr = el.dataset.action;
      if (!actionAttr || !isKeyBindingAction(actionAttr)) continue;
      const code = this.keyBindings[actionAttr];
      el.dataset.code = code;
      const slotIdx = getThrustSlotIndexForAction(actionAttr);
      const pctText = slotIdx !== null ? `${this.thrustLevels[slotIdx]}%` : '';
      el.textContent = formatKeyCode(code, true);
      const span = document.createElement('span');
      span.textContent = pctText;
      el.appendChild(span);
    }

    // Mini HUD <kbd> labels
    const labelEls = document.querySelectorAll<HTMLElement>('[data-key-label]');
    for (const el of labelEls) {
      const actionAttr = el.dataset.keyLabel;
      if (!actionAttr || !isKeyBindingAction(actionAttr)) continue;
      el.textContent = formatKeyCode(this.keyBindings[actionAttr]);
    }

    // Mod tank label + overlay action buttons
    this.updateModTankLabel();
    this.applyMinimalHud();

    const restartLabel = formatKeyCode(this.keyBindings.restart);
    const respawnLabel = formatKeyCode(this.keyBindings.respawn);
    const pauseRestartBtn = document.getElementById('btn-pause-restart');
    if (pauseRestartBtn) pauseRestartBtn.textContent = t('Restart ({key})', { key: restartLabel });
    const wreckRespawnBtn = document.getElementById('btn-wreck-respawn');
    if (wreckRespawnBtn) wreckRespawnBtn.textContent = t('Respawn CP ({key})', { key: respawnLabel });
    const wreckRestartBtn = document.getElementById('btn-wreck-restart');
    if (wreckRestartBtn) wreckRestartBtn.textContent = t('Restart Run ({key})', { key: restartLabel });
    const finishRetryBtn = document.getElementById('btn-finish-retry');
    if (finishRetryBtn) finishRetryBtn.textContent = t('Race Again ({key})', { key: restartLabel });
  }

  private bindCameraViewButtons(): void {
    for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-camera-view]')) {
      btn.addEventListener('click', () => {
        const view: CameraView = btn.dataset.cameraView === 'cockpit' ? 'cockpit' : 'chase';
        this.setCameraView(view);
        this.actions.onCameraViewChange(view);
      });
    }
  }

  /** Marks the active view in both the Options screen and the pause menu. */
  public setCameraView(view: CameraView): void {
    for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-camera-view]')) {
      btn.setAttribute('aria-checked', btn.dataset.cameraView === view ? 'true' : 'false');
    }
  }

  private bindTrackVersionButtons(): void {
    for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-track-version]')) {
      btn.addEventListener('click', () => {
        const version: TrackVersion =
          btn.dataset.trackVersion === 'remastered' ? 'remastered' : 'original';
        this.setTrackVersion(version);
        this.actions.onTrackVersionChange(version);
      });
    }
  }

  /** Marks the active version in Options and on the cards of tracks that have a remaster. */
  public setTrackVersion(version: TrackVersion): void {
    this.trackVersion = version;
    for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-track-version]')) {
      btn.setAttribute('aria-checked', String(btn.dataset.trackVersion === version));
    }
    if (this.lastStorage) {
      this.renderFilteredMapGrid(this.lastStorage);
    }
  }

  private bindGamepadSchemeButtons(): void {
    for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-gamepad-scheme]')) {
      btn.addEventListener('click', () => {
        const raw = btn.dataset.gamepadScheme;
        const scheme: GamepadControlScheme =
          raw === 'triggers' ? 'triggers' : raw === 'quest2' ? 'quest2' : 'sticks';
        this.setGamepadScheme(scheme);
        this.actions.onGamepadSchemeChange(scheme);
      });
    }
  }

  public setGamepadScheme(scheme: GamepadControlScheme): void {
    this.gamepadScheme = scheme;
    for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-gamepad-scheme]')) {
      btn.setAttribute('aria-checked', btn.dataset.gamepadScheme === scheme ? 'true' : 'false');
    }
    this.updateModTankLabel();
  }

  private bindVrControlToggles(): void {
    const bind = (id: string, key: keyof VrControlSettings): void => {
      document.getElementById(id)?.addEventListener('click', () => {
        const next = { ...this.vrControls, [key]: !this.vrControls[key] };
        this.setVrControls(next);
        this.actions.onVrControlsChange(next);
      });
    };
    bind('btn-vr-reverse-hands', 'reverseHands');
    bind('btn-vr-push-forward', 'pushForward');
  }

  public setVrControls(settings: VrControlSettings): void {
    this.vrControls = { ...settings };
    document
      .getElementById('btn-vr-reverse-hands')
      ?.setAttribute('aria-checked', String(settings.reverseHands));
    document
      .getElementById('btn-vr-push-forward')
      ?.setAttribute('aria-checked', String(settings.pushForward));
    // The support hint describes the lever direction
    this.setVrState(this.isVrPresenting, this.isVrSupported);
  }

  private bindVolumeSliders(
    kind: 'sfx' | 'music',
    onChange: (volume: number) => void
  ): void {
    const sliders = [
      document.getElementById(`slider-menu-${kind}`) as HTMLInputElement | null,
      document.getElementById(`slider-pause-${kind}`) as HTMLInputElement | null,
    ].filter((el): el is HTMLInputElement => Boolean(el));

    for (const slider of sliders) {
      slider.addEventListener('input', () => {
        const pct = Math.max(0, Math.min(100, Math.round(Number(slider.value))));
        this.syncVolumeUi(kind, pct);
        onChange(pct / 100);
      });
    }
  }

  private syncVolumeUi(kind: 'sfx' | 'music', pct: number): void {
    for (const scope of ['menu', 'pause']) {
      const slider = document.getElementById(`slider-${scope}-${kind}`) as HTMLInputElement | null;
      const valEl = document.getElementById(`val-${scope}-${kind}`);
      if (slider) slider.value = String(pct);
      if (valEl) valEl.textContent = `${pct}%`;
    }
  }

  public setCookieBannerVisible(visible: boolean): void {
    this.cookieBannerEl.classList.toggle('hidden', !visible);
  }

  public setMessengerBannerVisible(visible: boolean): void {
    this.messengerBannerEl?.classList.toggle('hidden', !visible);
  }

  private async copyGameUrlToClipboard(): Promise<void> {
    const btn = this.messengerCopyLinkBtn;
    if (!btn) return;

    const url = window.location.href;
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied) {
      const input = document.createElement('input');
      input.value = url;
      input.setAttribute('readonly', '');
      input.style.position = 'fixed';
      input.style.opacity = '0';
      document.body.appendChild(input);
      input.select();
      try {
        copied = document.execCommand('copy');
      } catch {
        copied = false;
      }
      document.body.removeChild(input);
    }

    btn.textContent = copied ? t('Copied!') : t('Copy Failed');
    window.setTimeout(() => {
      btn.textContent = t('Copy Link');
    }, 2000);
  }

  public setHowToPlaySuggestionVisible(visible: boolean): void {
    this.htpSuggestionEl.classList.toggle('hidden', !visible);
  }

  public isHowToPlaySuggestionVisible(): boolean {
    return !this.htpSuggestionEl.classList.contains('hidden');
  }

  public dismissHowToPlaySuggestionAndContinue(): void {
    this.actions.onDismissHowToPlaySuggestion();
    this.setHowToPlaySuggestionVisible(false);
    this.setMenuScreen('map');
  }

  public setNewPilotTipVisible(visible: boolean): void {
    this.newPilotTipEl.classList.toggle('hidden', !visible);
  }

  public isNewPilotTipVisible(): boolean {
    return !this.newPilotTipEl.classList.contains('hidden');
  }

  public setAudioVolumes(sfxVolume: number, musicVolume: number): void {
    this.syncVolumeUi('sfx', Math.round(Math.max(0, Math.min(1, sfxVolume)) * 100));
    this.syncVolumeUi('music', Math.round(Math.max(0, Math.min(1, musicVolume)) * 100));
  }

  public setAuthState(
    user: GoogleUserProfile | null,
    totalScore: number,
    options?: {
      busy?: boolean;
      statusText?: string | null;
      statusTone?: 'info' | 'error';
    }
  ): void {
    const busy = options?.busy ?? false;
    this.authSignInBtn.disabled = busy;
    this.authSignInLabelEl.textContent = busy ? t('Signing in…') : t('Login with Google');
    this.finishGoogleSignInBtn.disabled = busy;
    this.finishGoogleSignInLabelEl.textContent = busy ? t('Signing in…') : t('Login with Google');

    if (user) {
      this.authSignedOutEl.classList.add('hidden');
      this.authAccountCardEl.classList.remove('hidden');
      this.finishGuestBannerEl.classList.add('hidden');
      this.authNameEl.textContent = user.name;
      this.authScoreEl.textContent = t('Total Score: {score}', {
        score: totalScore.toLocaleString(getLocale()),
      });
      const safeAvatarUrl = this.sanitizePhotoUrl(user.picture);
      if (safeAvatarUrl) {
        this.authAvatarEl.src = safeAvatarUrl;
        this.authAvatarEl.alt = user.name;
        this.authAvatarEl.classList.remove('hidden');
      } else {
        this.authAvatarEl.classList.add('hidden');
      }
    } else {
      this.authSignedOutEl.classList.remove('hidden');
      this.authAccountCardEl.classList.add('hidden');
    }

    const statusText = options?.statusText ?? null;
    if (statusText) {
      this.authStatusEl.textContent = statusText;
      this.authStatusEl.classList.toggle('error', options?.statusTone === 'error');
      this.authStatusEl.classList.remove('hidden');
      if (!user) {
        this.finishGuestStatusEl.textContent = statusText;
        this.finishGuestStatusEl.classList.toggle('error', options?.statusTone === 'error');
        this.finishGuestStatusEl.classList.remove('hidden');
      } else {
        this.finishGuestStatusEl.textContent = '';
        this.finishGuestStatusEl.classList.remove('error');
        this.finishGuestStatusEl.classList.add('hidden');
      }
    } else {
      this.authStatusEl.textContent = '';
      this.authStatusEl.classList.remove('error');
      this.authStatusEl.classList.add('hidden');
      this.finishGuestStatusEl.textContent = '';
      this.finishGuestStatusEl.classList.remove('error');
      this.finishGuestStatusEl.classList.add('hidden');
    }
  }

  private isMobileDevice(): boolean {
    return (
      document.body.classList.contains('touch-mode') ||
      window.matchMedia('(hover: none) and (pointer: coarse)').matches
    );
  }

  private isStandaloneDisplayMode(): boolean {
    const nav = navigator as Navigator & { standalone?: boolean };
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches ||
      Boolean(nav.standalone)
    );
  }

  public showMobileFullscreenPromptIfNeeded(): void {
    if (!this.mobileFsPromptEl) return;
    if (
      !this.isFullscreenSupported ||
      this.isFullscreen ||
      this.fsPromptDismissed ||
      this.isStandaloneDisplayMode() ||
      !this.isMobileDevice()
    ) {
      this.hideMobileFullscreenPrompt();
      return;
    }

    this.mobileFsPromptEl.classList.remove('hidden');
    if (this.fsPromptTimeout !== null) {
      window.clearTimeout(this.fsPromptTimeout);
    }
    this.fsPromptTimeout = window.setTimeout(() => {
      this.hideMobileFullscreenPrompt();
    }, 7500);
  }

  public hideMobileFullscreenPrompt(): void {
    if (this.fsPromptTimeout !== null) {
      window.clearTimeout(this.fsPromptTimeout);
      this.fsPromptTimeout = null;
    }
    this.mobileFsPromptEl?.classList.add('hidden');
  }

  public setVrState(isPresenting: boolean, isSupported: boolean): void {
    this.isVrPresenting = isPresenting;
    this.isVrSupported = isSupported;

    const homeBtn = document.getElementById('btn-home-vr') as HTMLButtonElement | null;
    const pauseBtn = document.getElementById('btn-pause-vr') as HTMLButtonElement | null;
    const optionsBtn = document.getElementById('btn-options-vr') as HTMLButtonElement | null;
    const hintEl = document.getElementById('vr-support-hint');

    if (homeBtn) {
      homeBtn.classList.toggle('hidden', !isSupported);
      homeBtn.setAttribute('aria-pressed', isPresenting ? 'true' : 'false');
      homeBtn.textContent = isPresenting ? t('🥽 Exit VR') : t('🥽 Enter VR (Quest 2)');
    }
    if (pauseBtn) {
      pauseBtn.classList.toggle('hidden', !isSupported);
      pauseBtn.setAttribute('aria-pressed', isPresenting ? 'true' : 'false');
      pauseBtn.textContent = isPresenting ? t('🥽 Exit VR') : t('🥽 Enter VR');
    }
    if (optionsBtn) {
      optionsBtn.disabled = !isSupported;
      optionsBtn.setAttribute('aria-pressed', isPresenting ? 'true' : 'false');
      optionsBtn.textContent = isPresenting
        ? t('🥽 Exit VR')
        : t('🥽 Enter VR (First Person)');
    }
    if (hintEl) {
      hintEl.textContent = isSupported
        ? this.vrControls.pushForward
          ? t('WebXR VR ready! Hold Grip to grab levers: push forward for thrust, pull back for reverse. Press Y to recenter.')
          : t('WebXR VR ready! Hold Grip to grab levers: pull back for thrust, push forward for reverse. Press Y to recenter.')
        : t('Open PodMania in Meta Quest Browser to race in first-person WebXR VR.');
    }
  }

  public setFullscreenState(isFullscreen: boolean, isSupported: boolean): void {
    this.isFullscreen = isFullscreen;
    this.isFullscreenSupported = isSupported;
    const isStandalone = this.isStandaloneDisplayMode();

    const hudBtn = document.getElementById('btn-hud-fullscreen');
    const pauseBtn = document.getElementById('btn-pause-fullscreen');
    const menuBtn = document.getElementById('btn-menu-fullscreen');
    const homeBtn = document.getElementById('btn-home-fullscreen');

    for (const btn of [hudBtn, pauseBtn, menuBtn]) {
      if (!btn) continue;
      btn.classList.toggle('hidden', !isSupported);
      btn.setAttribute('aria-pressed', isFullscreen ? 'true' : 'false');
    }

    if (homeBtn) {
      homeBtn.classList.toggle('hidden', !isSupported || isStandalone);
      homeBtn.setAttribute('aria-pressed', isFullscreen ? 'true' : 'false');
      homeBtn.classList.toggle('active-fs', isFullscreen);
      homeBtn.textContent = isFullscreen ? t('⛶ Exit Fullscreen') : t('⛶ Enable Fullscreen');
    }

    if (hudBtn) {
      hudBtn.classList.toggle('active-fs', isFullscreen);
      hudBtn.classList.toggle('fs-available', !isFullscreen && isSupported && !isStandalone);
      hudBtn.title = isFullscreen ? t('Exit Fullscreen') : t('Enter Fullscreen');
    }
    if (pauseBtn) {
      pauseBtn.textContent = isFullscreen ? t('Exit Fullscreen') : t('Fullscreen');
    }
    if (menuBtn) {
      menuBtn.textContent = isFullscreen ? t('Exit Fullscreen') : t('Fullscreen');
    }
    if (isFullscreen || !isSupported) {
      this.hideMobileFullscreenPrompt();
    }
  }

  public toggleMinimalHud(): void {
    this.minimalHud = !this.minimalHud;
    try {
      localStorage.setItem('podmania.hudMinimal', this.minimalHud ? '1' : '0');
    } catch {
      /* ignore storage errors */
    }
    this.applyMinimalHud();
  }

  private applyMinimalHud(): void {
    this.hudEl.classList.toggle('hud-minimal', this.minimalHud);
    const pauseBtn = document.getElementById('btn-pause-hud');
    const hudKey = formatKeyCode(this.keyBindings.toggleHud);
    if (pauseBtn) {
      pauseBtn.textContent = this.minimalHud
        ? t('HUD: Minimal ({key})', { key: hudKey })
        : t('HUD: Full ({key})', { key: hudKey });
    }
  }

  public setState(state: RaceState, menuScreen: MenuScreen = 'home'): void {
    if (state !== 'MENU') {
      this.cancelKeyListening();
    }
    const showTouch = state === 'COUNTDOWN' || state === 'RACING';
    this.touchControlsEl.classList.toggle('hidden', !showTouch);
    this.hudEl.classList.toggle('hidden', state === 'MENU');
    this.menuEl.classList.toggle('hidden', state !== 'MENU');
    this.pauseEl.classList.toggle('hidden', state !== 'PAUSED');
    this.wreckedEl.classList.toggle('hidden', state !== 'WRECKED');
    this.finishEl.classList.toggle('hidden', state !== 'FINISHED');
    if (state === 'MENU') {
      this.setMenuScreen(menuScreen);
    } else {
      this.setHowToPlaySuggestionVisible(false);
    }
    if (state !== 'COUNTDOWN' && state !== 'RACING') {
      this.clearGoFlashTimer();
      this.countdownEl.classList.add('hidden');
      this.hideMobileFullscreenPrompt();
      this.setExhaustWash(0);
    }
    if (state === 'WRECKING' || state === 'WRECKED') {
      this.clearBadgeTimer();
      this.eventBadgeEl.dataset.livePrompt = '0';
      this.eventBadgeEl.classList.add('hidden');
    }
    if (state === 'WRECKED') {
      let idx = Math.floor(Math.random() * WRECKED_FUNNY_QUIPS.length);
      if (WRECKED_FUNNY_QUIPS.length > 1 && idx === this.lastWreckQuipIdx) {
        idx = (idx + 1) % WRECKED_FUNNY_QUIPS.length;
      }
      this.lastWreckQuipIdx = idx;
      this.wreckedFunnyTextEl.textContent = t(WRECKED_FUNNY_QUIPS[idx]);
    }
  }

  private setMenuScreen(screen: MenuScreen): void {
    this.activeMenuScreen = screen;
    if (screen !== 'options') {
      this.cancelKeyListening();
    }
    this.menuModalCardEl.classList.toggle('menu-modal-compact', screen === 'home');
    this.menuModalCardEl.classList.toggle('menu-modal-wizard', screen === 'map');
    this.menuModalCardEl.classList.toggle('menu-modal-options', screen === 'options');
    this.menuModalCardEl.classList.toggle('menu-modal-updates', screen === 'updates');
    this.menuScreenHomeEl.classList.toggle('hidden', screen !== 'home');
    this.menuScreenOptionsEl.classList.toggle('hidden', screen !== 'options');
    this.menuScreenMapEl.classList.toggle('hidden', screen !== 'map');
    this.menuScreenLeaderboardEl.classList.toggle('hidden', screen !== 'leaderboard');
    this.menuScreenUpdatesEl.classList.toggle('hidden', screen !== 'updates');
    this.menuModalCardEl.scrollTop = 0;
  }

  public handleMenuBack(): boolean {
    if (
      this.activeMenuScreen === 'options' ||
      this.activeMenuScreen === 'map' ||
      this.activeMenuScreen === 'updates'
    ) {
      this.setMenuScreen('home');
      return true;
    }
    if (this.activeMenuScreen === 'leaderboard') {
      this.setMenuScreen(this.lbReturnScreen);
      return true;
    }
    return false;
  }

  private updatePodSpecSheet(mod: PodModificationDef): void {
    const bonusesHtml = mod.bonuses
      .map((b) => `<div class="mod-effect-pro"><span class="spec-glyph">+</span><span>${t(b)}</span></div>`)
      .join('');
    const drawbacksHtml = mod.drawbacks
      .map((d) => `<div class="mod-effect-con"><span class="spec-glyph">&minus;</span><span>${t(d)}</span></div>`)
      .join('');
    this.podSpecSheetEl.innerHTML = `
      <div class="pod-spec-col pod-spec-pros">${bonusesHtml}</div>
      <div class="pod-spec-col pod-spec-cons">${drawbacksHtml}</div>
    `;
    this.podSpecSheetEl.style.setProperty('--mod-accent', mod.accentColor);
  }

  public renderModificationMenu(selectedMod: PodModificationId): void {
    this.currentMod = selectedMod;
    const activeDef = getModificationById(selectedMod);
    this.updatePodSpecSheet(activeDef);

    this.modGridEl.innerHTML = '';
    for (const mod of POD_MODIFICATIONS) {
      const isSelected = mod.id === selectedMod;
      const card = document.createElement('button');
      card.type = 'button';
      card.role = 'tab';
      card.className = `mod-card mod-type-${mod.id}${isSelected ? ' selected' : ''}`;
      card.setAttribute('aria-selected', isSelected ? 'true' : 'false');
      card.style.setProperty('--mod-accent', mod.accentColor);

      card.innerHTML = `
        <div class="mod-card-top">
          <span class="mod-card-dot" aria-hidden="true"></span>
          <span class="mod-card-tag">${t(mod.tag)}</span>
        </div>
        <h3>${t(mod.name)}</h3>
      `;

      card.addEventListener('click', () => {
        if (this.currentMod === mod.id) return;
        this.actions.onSelectModification(mod.id);
      });

      this.modGridEl.appendChild(card);
    }
  }

  public renderMapMenu(storage: StorageManager, selectedMod: PodModificationId): void {
    this.lastStorage = storage;
    this.renderModificationMenu(selectedMod);
    this.renderDifficultyTabs(storage);
    this.renderFilteredMapGrid(storage);
  }

  private renderDifficultyTabs(storage: StorageManager): void {
    this.diffTabsEl.innerHTML = '';
    const devMode = new URLSearchParams(window.location.search).get('dev') === 'true';
    if (!devMode && this.activeDifficultyFilter === 'devmaps') {
      this.activeDifficultyFilter = 'easy';
    }

    let totalEarnedStars = 0;
    let totalMaxStars = 0;

    for (const tier of DIFFICULTY_TIERS) {
      const tierMaps = MAP_REGISTRY.filter((m) => (m.difficulty ?? 'easy') === tier.id);
      if (tierMaps.length === 0) continue;

      const earnedStars = tierMaps.reduce(
        (sum, m) => sum + storage.getMapBestStars(m.id),
        0
      );
      const maxTierStars = tierMaps.length * 3;
      totalEarnedStars += earnedStars;
      totalMaxStars += maxTierStars;

      const completedCount = tierMaps.filter(
        (m) => storage.getMapRecord(m.id).bestTimeMs !== null
      ).length;
      const isActive = this.activeDifficultyFilter === tier.id;

      const tab = document.createElement('button');
      tab.type = 'button';
      tab.role = 'tab';
      tab.className = `diff-tab-btn tier-${tier.id}${isActive ? ' active' : ''}`;
      tab.setAttribute('aria-selected', isActive ? 'true' : 'false');
      tab.style.setProperty('--tier-color', tier.color);
      tab.innerHTML = `
        <span class="diff-tab-head">
          <span class="diff-tab-dot" aria-hidden="true"></span>
          <span class="diff-tab-label">${t(tier.label)}</span>
        </span>
        <span class="diff-tab-meta">
          <span class="diff-tab-stars">★ ${earnedStars}/${maxTierStars}</span>
          <span class="diff-tab-cleared">${completedCount}/${tierMaps.length}</span>
        </span>
      `;

      tab.addEventListener('click', () => {
        if (this.activeDifficultyFilter === tier.id) return;
        this.activeDifficultyFilter = tier.id;
        this.renderDifficultyTabs(storage);
        this.renderFilteredMapGrid(storage);
      });

      this.diffTabsEl.appendChild(tab);
    }

    if (devMode) {
      const isActive = this.activeDifficultyFilter === 'devmaps';
      const devTab = document.createElement('button');
      devTab.type = 'button';
      devTab.role = 'tab';
      devTab.className = `diff-tab-btn tier-devmaps${isActive ? ' active' : ''}`;
      devTab.setAttribute('aria-selected', isActive ? 'true' : 'false');
      devTab.style.setProperty('--tier-color', '#a78bfa');
      devTab.innerHTML = `
        <span class="diff-tab-head">
          <span class="diff-tab-dot" aria-hidden="true"></span>
          <span class="diff-tab-label">Devmaps</span>
        </span>
        <span class="diff-tab-meta">
          <span class="diff-tab-cleared">${t('{count} Showcases', { count: DEV_MAP_CARDS.length })}</span>
        </span>
      `;

      devTab.addEventListener('click', () => {
        if (this.activeDifficultyFilter === 'devmaps') return;
        this.activeDifficultyFilter = 'devmaps';
        this.renderDifficultyTabs(storage);
        this.renderFilteredMapGrid(storage);
      });

      this.diffTabsEl.appendChild(devTab);
    }

    this.totalStarsPillEl.textContent = t('★ {earned} / {max} Stars', {
      earned: totalEarnedStars,
      max: totalMaxStars,
    });
  }

  public setDevTeleportOptions(
    checkpoints: { index: number; name: string }[],
    visible: boolean
  ): void {
    this.pauseTeleportPanelEl.classList.toggle('hidden', !visible);
    this.pauseTeleportSelectEl.innerHTML = '';
    if (!visible) return;

    const startOpt = document.createElement('option');
    startOpt.value = '-1';
    startOpt.textContent = t('Start');
    this.pauseTeleportSelectEl.appendChild(startOpt);

    for (const cp of checkpoints) {
      const opt = document.createElement('option');
      opt.value = String(cp.index);
      opt.textContent = `${cp.index + 1}. ${cp.name}`;
      this.pauseTeleportSelectEl.appendChild(opt);
    }
  }

  public setDevTerrainLabel(label: string | null): void {
    if (!label) {
      this.devTerrainEl.classList.add('hidden');
      return;
    }
    this.devTerrainEl.textContent = label;
    this.devTerrainEl.classList.remove('hidden');
  }

  private renderFilteredMapGrid(storage: StorageManager): void {
    this.mapGridEl.innerHTML = '';

    if (this.activeDifficultyFilter === 'devmaps') {
      this.diffTierSummaryEl.style.setProperty('--tier-color', '#a78bfa');
      this.diffTierSummaryEl.textContent = `Biome terrain showcases & test tracks · ${DEV_MAP_CARDS.length} Devmaps`;

      const devGridEl = document.createElement('div');
      devGridEl.className = 'devmap-grid';
      for (const entry of DEV_MAP_CARDS) {
        const devMap = entry.map;
        const cpCount = devMap.stations.filter((s) => s.checkpoint).length;

        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'devmap-card';
        card.dataset.mapId = devMap.id;
        card.style.setProperty('--tier-color', entry.color);
        card.innerHTML = `
          <div>
            <div class="map-badges-row">
              <span class="map-pill" style="border-color: ${entry.color}; color: ${entry.color};">Devmap</span>
              <span class="map-pill">${cpCount} Checkpoints</span>
            </div>
            <h3>${entry.label}</h3>
            <p>${entry.subtitle}</p>
          </div>
          <div class="devmap-card-meta">
            <span>${devMap.subtitle}</span>
            <strong>Launch »</strong>
          </div>
        `;
        card.addEventListener('click', () => {
          this.actions.onSelectMap(devMap.id);
        });
        devGridEl.appendChild(card);
      }
      this.mapGridEl.appendChild(devGridEl);
      return;
    }

    const tier =
      DIFFICULTY_TIERS.find((t) => t.id === this.activeDifficultyFilter) ??
      DIFFICULTY_TIERS[0];
    const tierMaps = MAP_REGISTRY.filter((m) => (m.difficulty ?? 'easy') === tier.id);

    this.diffTierSummaryEl.style.setProperty('--tier-color', tier.color);
    this.diffTierSummaryEl.textContent = `${t(TIER_DESCRIPTIONS[tier.id])} · ${t('Tracks 1–{count}', { count: tierMaps.length })}`;

    const gridEl = document.createElement('div');
    gridEl.className = 'map-grid';

    tierMaps.forEach((map, idx) => {
      const trackNum = idx + 1;
      const biome = map.biome ?? 'desert';
      const biomeMeta = BIOME_TILE_META[biome];
      const record = storage.getMapRecord(map.id);
      const bestStars = storage.getMapBestStars(map.id);
      const wr = this.worldRecords[map.id];

      const hasRemaster = getRemaster(map) !== null;
      const isRemaster = hasRemaster && this.trackVersion === 'remastered';

      const card = document.createElement('div');
      card.className = `map-card biome-${biome} ${map.playable ? 'selected-playable' : ''}`;
      card.classList.toggle('has-remaster', hasRemaster);
      card.classList.toggle('is-remaster', isRemaster);
      const bannerUrl = getMapBannerUrl(map.id);

      const starsHtml = this.renderMasteryStarsHtml(bestStars);
      const pbText = record.bestTimeMs !== null ? formatTimeMs(record.bestTimeMs) : '--:--.---';
      const threeStarText = map.medalsMs ? formatTimeMs(map.medalsMs.gold) : '--:--.---';
      const laps = map.laps ?? 1;
      const isMarathon = (map.medalsMs?.gold ?? 0) >= 180000;

      const badges: string[] = [
        `<span class="map-pill" style="border-color: ${tier.color}; color: ${tier.color};">${t(tier.label)} ${trackNum}</span>`,
        `<span class="map-pill map-pill-biome">${t(biomeMeta.label)}</span>`,
      ];
      if (map.isLoop || laps > 1) {
        badges.push(`<span class="map-pill map-pill-loop">${t('{laps}-Lap Loop', { laps })}</span>`);
      }
      if (hasRemaster) {
        badges.push(
          `<span class="map-pill map-pill-remaster">${isRemaster ? t('Remastered') : t('Remaster available')}</span>`
        );
      }
      if (isMarathon) {
        badges.push(`<span class="map-pill map-pill-marathon">${t('3+ Min Epic')}</span>`);
      }

      const wrHtml = wr
        ? `<div class="map-wr-row"><span>🥇 #1: <strong>${this.escapeHtml(wr.displayName)}</strong></span><span><strong>${formatTimeMs(wr.bestTimeMs)}</strong></span></div>`
        : '';

      let statusHtml = '';
      if (!map.playable) {
        statusHtml = `<button class="btn btn-secondary btn-race" disabled>${t('Coming Soon')}</button>`;
      } else {
        // Stagger the idle glint so it ripples across the grid card by card.
        const raceDelay = ((idx % 12) * 0.3).toFixed(2);
        statusHtml = `<button class="btn btn-primary btn-race" data-map-id="${map.id}" style="--race-delay: ${raceDelay}s">
              <span class="btn-race-frame" aria-hidden="true"><span class="btn-race-rim"></span></span>
              <span class="btn-race-core" aria-hidden="true"><span class="btn-race-fill"></span><span class="btn-race-lines"></span><span class="btn-race-sheen"></span><span class="btn-race-flash"></span></span>
              <span class="btn-race-label">${t('Race')}</span>
              <span class="btn-race-chevrons" aria-hidden="true"><i></i><i></i><i></i></span>
            </button>`;
      }

      card.innerHTML = `
        <div class="map-card-banner">
          <div class="map-card-banner-img" style="background-image: url('${bannerUrl}'); background-position: 50% 50%;"></div>
          <div class="map-badges-row">${badges.join('')}</div>
        </div>
        <div class="map-card-body">
          <div>
            <div class="map-title-tag">${tMap(map.id, 'subtitle', map.subtitle)}</div>
            <h3>${map.name}</h3>
            <p>${tMap(map.id, 'description', map.description)}</p>
          </div>
          <div>
            <div class="map-stats">
              <span>★★★: <strong>${threeStarText}</strong></span>
              <span>${t('Best:')} <strong>${pbText}</strong></span>
              <span>${t('Mastery:')} ${starsHtml}</span>
            </div>
            ${wrHtml}
            <div class="map-card-actions">
              ${statusHtml}
              <button type="button" class="btn btn-map-lb" data-lb-map-id="${map.id}" title="${t('View Track Rankings')}">🏆 ${t('Ranks')}</button>
            </div>
          </div>
        </div>
      `;

      const playBtn = card.querySelector<HTMLButtonElement>('button[data-map-id]');
      if (playBtn) {
        // One-shot launch burst (purely visual; the race still starts on click).
        playBtn.addEventListener('pointerdown', () => {
          playBtn.classList.remove('is-launching');
          void playBtn.offsetWidth;
          playBtn.classList.add('is-launching');
        });
        playBtn.addEventListener('animationend', (e) => {
          if (e.animationName === 'raceShockwave') playBtn.classList.remove('is-launching');
        });
        playBtn.addEventListener('click', () => this.actions.onSelectMap(map.id));
      }
      const lbBtn = card.querySelector<HTMLButtonElement>('button[data-lb-map-id]');
      if (lbBtn) {
        lbBtn.addEventListener('click', () => {
          this.lbReturnScreen = 'map';
          this.actions.onOpenLeaderboards(map.id);
        });
      }

      gridEl.appendChild(card);
    });

    this.mapGridEl.appendChild(gridEl);
  }

  private updateModTankLabel(): void {
    const keyHint = this.lastGamepadConnected
      ? this.gamepadScheme === 'quest2'
        ? 'A / X'
        : this.gamepadScheme === 'triggers'
          ? 'X'
          : 'RB'
      : formatKeyCode(this.keyBindings.ability);
    if (this.currentMod === 'nitro') {
      this.modTankLabelEl.textContent = `${t('Nitro')} [${keyHint}]`;
    } else if (this.currentMod === 'cooled') {
      this.modTankLabelEl.textContent = `${t('Coolant')} [${keyHint}]`;
    }
  }

  public configureMapHud(
    map: MapDefinition,
    storage: StorageManager,
    totalCps: number,
    totalLaps: number,
    selectedMod: PodModificationId
  ): void {
    this.currentMod = selectedMod;

    if (selectedMod === 'nitro') {
      this.hudSpaceHintEl.classList.remove('hidden');
      this.hudSpaceActionEl.textContent = t('Nitro Boost');
      this.modTankSectionEl.classList.remove('hidden');
      this.updateModTankLabel();
      this.modTankBarEl.style.background = '#f97316';
      this.touchMidCueEl.classList.remove('hidden');
      this.touchMidCueEl.style.color = '#f97316';
      this.touchMidLabelEl.textContent = t('NITRO');
    } else if (selectedMod === 'cooled') {
      this.hudSpaceHintEl.classList.remove('hidden');
      this.hudSpaceActionEl.textContent = t('Engine Coolant');
      this.modTankSectionEl.classList.remove('hidden');
      this.updateModTankLabel();
      this.modTankBarEl.style.background = '#38bdf8';
      this.touchMidCueEl.classList.remove('hidden');
      this.touchMidCueEl.style.color = '#38bdf8';
      this.touchMidLabelEl.textContent = t('COOL');
    } else {
      this.hudSpaceHintEl.classList.add('hidden');
      this.modTankSectionEl.classList.add('hidden');
      this.touchMidCueEl.classList.add('hidden');
    }

    if (totalLaps > 1) {
      this.lapProgressEl.classList.remove('hidden');
      this.lapProgressEl.textContent = t('LAP {lap} / {total}', { lap: 1, total: totalLaps });
    } else {
      this.lapProgressEl.classList.add('hidden');
    }
    this.cpProgressEl.textContent = t('CP {cp} / {total}', { cp: 0, total: totalCps });
    this.splitPillEl.classList.add('hidden');
    this.eventBadgeEl.classList.add('hidden');

    if (map.medalsMs) {
      this.targetGoldEl.textContent = formatTimeMs(map.medalsMs.gold);
      this.targetSilverEl.textContent = formatTimeMs(map.medalsMs.silver);
      this.targetBronzeEl.textContent = formatTimeMs(map.medalsMs.bronze);
    }

    const rec = storage.getMapRecord(map.id);
    this.targetPbEl.textContent =
      rec.bestTimeMs !== null ? formatTimeMs(rec.bestTimeMs) : '--:--.---';
  }

  private clearGoFlashTimer(): void {
    if (this.goFlashTimeout !== null) {
      window.clearTimeout(this.goFlashTimeout);
      this.goFlashTimeout = null;
    }
  }

  public updateCountdown(remainingSec: number): void {
    this.clearGoFlashTimer();
    this.countdownEl.classList.remove('hidden');
    if (remainingSec > 1.6) {
      this.countdownEl.textContent = '3';
      this.countdownEl.style.color = '#f87171';
    } else if (remainingSec > 0.8) {
      this.countdownEl.textContent = '2';
      this.countdownEl.style.color = '#fbbf24';
    } else if (remainingSec > 0) {
      this.countdownEl.textContent = '1';
      this.countdownEl.style.color = '#38bdf8';
    }
  }

  public showGoFlash(): void {
    this.clearGoFlashTimer();
    this.countdownEl.classList.remove('hidden');
    this.countdownEl.textContent = t('GO!');
    this.countdownEl.style.color = '#34d399';
    this.goFlashTimeout = window.setTimeout(() => {
      this.goFlashTimeout = null;
      this.countdownEl.classList.add('hidden');
    }, 550);
  }

  public showCheckpointSplit(cpNum: number, totalCps: number, deltaMs: number | null): void {
    this.cpProgressEl.textContent = t('CP {cp} / {total}', { cp: cpNum, total: totalCps });
    if (deltaMs === null) {
      this.splitPillEl.classList.add('hidden');
      return;
    }

    const sign = deltaMs <= 0 ? '-' : '+';
    const secStr = (Math.abs(deltaMs) / 1000).toFixed(3);
    this.splitPillEl.textContent = `${sign}${secStr}s`;
    this.splitPillEl.className = `split-pill ${deltaMs <= 0 ? 'split-ahead' : 'split-behind'}`;

    if (this.splitHideTimeout !== null) {
      window.clearTimeout(this.splitHideTimeout);
    }
    this.splitHideTimeout = window.setTimeout(() => {
      this.splitPillEl.classList.add('hidden');
    }, 2600);
  }

  public showEventBadge(
    text: string,
    kind: 'vector_boost' | 'perfect_damp' | 'hard_impact' | 'false_start',
    holdMs = 1450
  ): void {
    this.eventBadgeEl.dataset.livePrompt = '0';
    this.eventBadgeEl.textContent = text;
    const badgeClass =
      kind === 'vector_boost'
        ? 'badge-vector-boost'
        : kind === 'perfect_damp'
          ? 'badge-perfect-damp'
          : kind === 'false_start'
            ? 'badge-overload-warn'
            : 'badge-hard-impact';
    this.eventBadgeEl.className = `event-badge ${badgeClass}`;

    if (this.badgeHideTimeout !== null) {
      window.clearTimeout(this.badgeHideTimeout);
    }
    this.badgeHideTimeout = window.setTimeout(() => {
      this.eventBadgeEl.classList.add('hidden');
      this.badgeHideTimeout = null;
    }, holdMs);
  }

  public showFinishScreen(params: {
    timeMs: number;
    stars: MasteryStars;
    score: number;
    isNewPB: boolean;
    isSignedIn?: boolean;
    syncNotice?: string | null;
  }): void {
    const isSignedIn = Boolean(params.isSignedIn);
    this.finishTitleEl.textContent = params.isNewPB ? t('NEW PERSONAL BEST!') : t('Run Complete');
    this.finishTimeEl.textContent = formatTimeMs(params.timeMs);
    this.finishMasteryEl.innerHTML = this.renderMasteryStarsHtml(params.stars);
    this.finishScoreEl.textContent = params.score.toLocaleString(getLocale());

    this.finishGuestBannerEl.classList.toggle('hidden', isSignedIn);
    if (!this.finishGoogleSignInBtn.disabled) {
      this.finishGuestStatusEl.textContent = '';
      this.finishGuestStatusEl.classList.remove('error');
      this.finishGuestStatusEl.classList.add('hidden');
    }

    if (params.syncNotice) {
      this.finishSyncNoticeEl.textContent = params.syncNotice;
      this.finishSyncNoticeEl.classList.remove('hidden');
    } else {
      this.finishSyncNoticeEl.textContent = '';
      this.finishSyncNoticeEl.classList.add('hidden');
    }

    this.finishLbWrapEl.classList.remove('hidden');
    if (this.finishLbHeadingEl) this.finishLbHeadingEl.textContent = t('Track Standings');
    this.finishLbRankEl.textContent = t('Loading…');
    this.finishLbTableEl.innerHTML = `<div class="lb-empty">${t('Loading track standings…')}</div>`;
  }

  /** Shows the race position pill (e.g. "P2 / 4") in AI races; `null` hides it. */
  /** `danger`: the player is about to be knocked out of the race. */
  public setRacePosition(text: string | null, danger = false): void {
    this.racePosEl.classList.toggle('is-danger', danger);
    if (text === this.lastRacePosText) return;
    this.lastRacePosText = text;
    this.racePosEl.classList.toggle('hidden', text === null);
    if (text !== null) this.racePosEl.textContent = text;
  }

  /** AI campaign races show their own results screen instead of the time-trial finish card. */
  public setFinishOverlayVisible(visible: boolean): void {
    this.finishEl.classList.toggle('hidden', !visible);
  }

  /** Replaces the finish screen's leaderboard with the AI race finishing order. */
  public showAiRaceResults(standings: AiRaceStanding[], position: number, total: number): void {
    this.finishTitleEl.textContent =
      position === 1 ? t('VICTORY! P1') : t('Finished P{position} of {total}', { position, total });
    this.finishGuestBannerEl.classList.add('hidden');
    this.finishSyncNoticeEl.textContent = '';
    this.finishSyncNoticeEl.classList.add('hidden');
    this.finishLbWrapEl.classList.remove('hidden');
    if (this.finishLbHeadingEl) this.finishLbHeadingEl.textContent = t('Race Results');
    this.finishLbRankEl.textContent = t('AI race · not saved to records');
    const rows = standings
      .map((s, i) => {
        const rank = i + 1;
        const rankCls = rank <= 3 ? `lb-rank-${rank}` : '';
        const result =
          s.finishedMs !== null
            ? formatTimeMs(s.finishedMs)
            : t('{m} m to go', { m: Math.round(s.gapM) });
        return `
          <tr class="${s.isPlayer ? 'lb-row-me' : ''}">
            <td class="lb-rank ${rankCls}">${this.formatRankWithPodium(rank)}</td>
            <td><span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${s.color};margin-right:7px;"></span>${this.escapeHtml(s.isPlayer ? t('You') : s.name)}</td>
            <td class="lb-time">${result}</td>
          </tr>
        `;
      })
      .join('');
    this.finishLbTableEl.innerHTML = `
      <table class="lb-table">
        <thead><tr><th>#</th><th>${t('Pilot')}</th><th>${t('Time')}</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    `;
  }

  public setWorldRecords(records: Record<string, TrackLeaderboardEntry>): void {
    this.worldRecords = records;
    if (this.lastStorage) {
      this.renderFilteredMapGrid(this.lastStorage);
    }
  }

  public async openLeaderboardScreen(initialMapId?: string): Promise<void> {
    this.selectedGlobalUserId = null;
    if (initialMapId) {
      const map = getMapById(initialMapId);
      const diff = map.difficulty ?? 'easy';
      this.lbDiffSelectEl.value = diff;
      this.populateLeaderboardMapSelect();
      this.lbMapSelectEl.value = map.id;
      this.activeLbTab = 'track';
    } else {
      this.activeLbTab = 'global';
    }
    this.updateLeaderboardDetailsVisibility();
    this.setMenuScreen('leaderboard');
    await this.refreshActiveLeaderboard(false);
  }

  private initLeaderboardSelectors(): void {
    this.lbDiffSelectEl.innerHTML = '';
    for (const tier of DIFFICULTY_TIERS) {
      const opt = document.createElement('option');
      opt.value = tier.id;
      opt.textContent = t('{tier} Tracks', { tier: t(tier.label) });
      this.lbDiffSelectEl.appendChild(opt);
    }
    this.populateLeaderboardMapSelect();
  }

  private populateLeaderboardMapSelect(): void {
    const diff = (this.lbDiffSelectEl.value || 'easy') as MapDifficulty;
    const maps = MAP_REGISTRY.filter((m) => (m.difficulty ?? 'easy') === diff);
    this.lbMapSelectEl.innerHTML = '';
    maps.forEach((m, idx) => {
      const opt = document.createElement('option');
      opt.value = m.id;
      opt.textContent = `${idx + 1}. ${m.name}`;
      this.lbMapSelectEl.appendChild(opt);
    });
  }

  private updateLeaderboardDetailsVisibility(): void {
    const showingDetails =
      this.activeLbTab === 'global' && this.selectedGlobalUserId !== null;
    this.lbTabsEl.classList.toggle('hidden', showingDetails);
    this.lbContentEl.classList.toggle('hidden', showingDetails);
    this.lbTrackToolbarEl.classList.toggle(
      'hidden',
      showingDetails || this.activeLbTab !== 'track'
    );
    this.lbPlayerDetailsEl.classList.toggle('hidden', !showingDetails);
  }

  private async refreshActiveLeaderboard(forceRefresh: boolean): Promise<void> {
    const requestId = ++this.leaderboardRequestId;
    const isTrack = this.activeLbTab === 'track';
    this.lbTabTrackBtn.classList.toggle('active', isTrack);
    this.lbTabGlobalBtn.classList.toggle('active', !isTrack);
    this.updateLeaderboardDetailsVisibility();
    this.lbContentEl.innerHTML = `<div class="lb-empty">${t('Loading rankings…')}</div>`;

    if (isTrack) {
      const mapId = this.lbMapSelectEl.value || MAP_REGISTRY[0].id;
      const entries = await this.actions.onFetchTrackLeaderboard(mapId, forceRefresh);
      if (requestId !== this.leaderboardRequestId) return;
      this.renderTrackLeaderboardTable(entries);
    } else {
      const entries = await this.actions.onFetchGlobalLeaderboard(forceRefresh);
      if (requestId !== this.leaderboardRequestId) return;
      this.lastGlobalEntries = entries;
      this.renderGlobalLeaderboardTable(entries);
      if (this.selectedGlobalUserId !== null) {
        const stillExists = entries.some((e) => e.userId === this.selectedGlobalUserId);
        if (stillExists) {
          this.openGlobalPlayerDetails(this.selectedGlobalUserId);
        } else {
          this.closeGlobalPlayerDetails();
        }
      }
    }
  }

  private renderTrackLeaderboardTable(entries: TrackLeaderboardEntry[]): void {
    if (entries.length === 0) {
      this.lbContentEl.innerHTML =
        `<div class="lb-empty">${t('No cloud times recorded on this track yet. Sign in with Google and set the first record!')}</div>`;
      return;
    }

    const rowsHtml = entries
      .map((entry) => {
        const modDef = getModificationById(entry.modification);
        const rankCls = entry.rank <= 3 ? `lb-rank-${entry.rank}` : '';
        const rowCls = entry.isCurrentUser ? 'lb-row-me' : '';
        const gapText =
          entry.rank === 1 ? '—' : `+${(entry.deltaToFirstMs / 1000).toFixed(3)}s`;
        const starsHtml = this.renderMasteryStarsHtml(entry.stars);
        const rankLabel = this.formatRankWithPodium(entry.rank);
        const dateStr = this.formatShortDate(entry.achievedAt);
        const fullDate = new Date(entry.achievedAt).toLocaleString(getLocale());

        return `
          <tr class="${rowCls}">
            <td class="lb-rank ${rankCls}">${rankLabel}</td>
            <td>${this.renderPilotCell(entry.displayName, entry.photoURL)}</td>
            <td><span class="lb-mod-pill" style="color:${modDef.accentColor};">${this.escapeHtml(t(modDef.shortName))}</span></td>
            <td>${starsHtml}</td>
            <td class="lb-time">${formatTimeMs(entry.bestTimeMs)}</td>
            <td class="lb-gap">${gapText}</td>
            <td class="lb-date" title="${this.escapeHtml(fullDate)}">${this.escapeHtml(dateStr)}</td>
          </tr>
        `;
      })
      .join('');

    this.lbContentEl.innerHTML = `
      <table class="lb-table">
        <thead>
          <tr>
            <th>#</th>
            <th>${t('Pilot')}</th>
            <th>${t('Pod')}</th>
            <th>${t('Mastery')}</th>
            <th>${t('Time')}</th>
            <th>${t('Gap')}</th>
            <th>${t('Date')}</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;
  }

  private renderGlobalLeaderboardTable(entries: GlobalStandingEntry[]): void {
    if (entries.length === 0) {
      this.lbContentEl.innerHTML =
        `<div class="lb-empty">${t('No global standings yet. Sign in with Google and complete a track to appear here!')}</div>`;
      return;
    }

    const rowsHtml = entries
      .map((entry) => {
        const rankCls = entry.rank <= 3 ? `lb-rank-${entry.rank}` : '';
        const rowCls = entry.isCurrentUser ? 'lb-row-me' : '';
        const rankLabel = this.formatRankWithPodium(entry.rank);
        const safeUserId = this.escapeHtml(entry.userId);
        return `
          <tr class="${rowCls} lb-row-clickable" data-user-id="${safeUserId}" tabindex="0" role="button" aria-label="${this.escapeHtml(t('View track details for {name}', { name: entry.displayName }))}">
            <td class="lb-rank ${rankCls}">${rankLabel}</td>
            <td>${this.renderPilotCell(entry.displayName, entry.photoURL, '<span class="lb-pilot-chevron" aria-hidden="true">›</span>')}</td>
            <td style="white-space:nowrap;" title="${t('Track Podiums: #1 Gold · #2 Silver · #3 Bronze')}">
              <span style="color:var(--accent-gold);font-weight:700;">🥇${entry.goldCount}</span> ·
              <span style="color:var(--accent-silver);font-weight:700;">🥈${entry.silverCount}</span> ·
              <span style="color:var(--accent-bronze);font-weight:700;">🥉${entry.bronzeCount}</span>
            </td>
            <td style="white-space:nowrap;" title="${t('Track Mastery Stars earned across all tracks')}">
              <span class="lb-stars-summary">★ ${entry.totalStars}<span class="lb-stars-max">/${entry.maxStars}</span></span>
            </td>
            <td class="lb-time">${entry.totalScore.toLocaleString(getLocale())}</td>
          </tr>
        `;
      })
      .join('');

    this.lbContentEl.innerHTML = `
      <table class="lb-table">
        <thead>
          <tr>
            <th>#</th>
            <th>${t('Pilot')}</th>
            <th title="${t('Track Leaderboard Podiums (#1 / #2 / #3)')}">${t('Podiums')}</th>
            <th title="${t('Track Mastery Stars')}">${t('Stars')}</th>
            <th>${t('Total Score')}</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;

    const clickableRows = this.lbContentEl.querySelectorAll<HTMLTableRowElement>(
      'tbody tr[data-user-id]'
    );
    for (const row of clickableRows) {
      const userId = row.dataset.userId;
      if (!userId) continue;
      row.addEventListener('click', () => this.openGlobalPlayerDetails(userId));
      row.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          this.openGlobalPlayerDetails(userId);
        }
      });
    }
  }

  private openGlobalPlayerDetails(userId: string): void {
    const entry = this.lastGlobalEntries.find((e) => e.userId === userId);
    if (!entry) return;

    this.selectedGlobalUserId = userId;
    this.updateLeaderboardDetailsVisibility();

    const rankLabel = this.formatRankWithPodium(entry.rank);
    const safePhoto = this.sanitizePhotoUrl(entry.photoURL);
    const initial = this.escapeHtml(entry.displayName.trim().charAt(0).toUpperCase() || 'P');
    const avatarHtml = safePhoto
      ? `<img class="lb-avatar" src="${this.escapeHtml(safePhoto)}" alt="" referrerpolicy="no-referrer" />`
      : `<span class="lb-avatar-fallback">${initial}</span>`;

    this.lbDetailsSummaryEl.innerHTML = `
      ${avatarHtml}
      <div style="min-width: 0;">
        <div class="lb-details-pilot-name">${this.escapeHtml(entry.displayName)}</div>
        <div class="lb-details-meta">${t('Global {rank} · {score} pts', { rank: rankLabel, score: entry.totalScore.toLocaleString(getLocale()) })} · ★ ${entry.totalStars}/${entry.maxStars}</div>
      </div>
    `;

    const tierById = new Map(DIFFICULTY_TIERS.map((t) => [t.id, t]));
    const rowsHtml = entry.trackDetails
      .map((detail) => {
        const tier = tierById.get(detail.difficulty) ?? DIFFICULTY_TIERS[0];
        const hasTime = detail.bestTimeMs !== null && detail.rank !== null;
        const rowCls = hasTime ? '' : 'lb-row-unplayed';
        const rankCls = detail.rank !== null && detail.rank <= 3 ? `lb-rank-${detail.rank}` : '';
        const rankText = detail.rank !== null ? this.formatRankWithPodium(detail.rank) : '—';
        const timeText = detail.bestTimeMs !== null ? formatTimeMs(detail.bestTimeMs) : '--:--.---';
        const starsHtml = this.renderMasteryStarsHtml(detail.stars);

        return `
          <tr class="${rowCls}">
            <td><strong>${this.escapeHtml(detail.mapName)}</strong></td>
            <td><span class="lb-diff-pill" style="color:${tier.color};">${this.escapeHtml(t(tier.label))}</span></td>
            <td class="lb-rank ${rankCls}">${rankText}</td>
            <td class="lb-time">${timeText}</td>
            <td>${starsHtml}</td>
          </tr>
        `;
      })
      .join('');

    this.lbDetailsTableWrapEl.innerHTML = `
      <table class="lb-table">
        <thead>
          <tr>
            <th>${t('Track')}</th>
            <th>${t('Difficulty')}</th>
            <th>${t('Rank')}</th>
            <th>${t('Time')}</th>
            <th>${t('Mastery')}</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;
  }

  private closeGlobalPlayerDetails(): void {
    this.selectedGlobalUserId = null;
    this.updateLeaderboardDetailsVisibility();
  }

  public renderFinishLeaderboard(
    entries: TrackLeaderboardEntry[],
    isSignedIn: boolean,
    notConfigured = false
  ): void {
    if (notConfigured) {
      this.finishLbWrapEl.classList.add('hidden');
      return;
    }
    this.finishLbWrapEl.classList.remove('hidden');

    if (entries.length === 0) {
      this.finishLbRankEl.textContent = isSignedIn ? '' : t('Guest Run');
      this.finishLbTableEl.innerHTML = `<div class="lb-empty">${
        isSignedIn
          ? t('No cloud times recorded on this track yet.')
          : t('No cloud times recorded on this track yet. Log in above to set the first record!')
      }</div>`;
      return;
    }

    const myEntry = entries.find((e) => e.isCurrentUser);
    this.finishLbRankEl.textContent = myEntry
      ? t('Your Rank: {rank} / {total}', {
          rank: this.formatRankWithPodium(myEntry.rank),
          total: entries.length,
        })
      : isSignedIn
        ? t('{count} Pilots', { count: entries.length })
        : t('Not ranked (Guest)');

    const topRows = entries.slice(0, 5);
    if (myEntry && myEntry.rank > 5) {
      topRows.push(myEntry);
    }

    const rowsHtml = topRows
      .map((entry) => {
        const modDef = getModificationById(entry.modification);
        const rankCls = entry.rank <= 3 ? `lb-rank-${entry.rank}` : '';
        const rowCls = entry.isCurrentUser ? 'lb-row-me' : '';
        const dateStr = this.formatShortDate(entry.achievedAt);
        const rankLabel = this.formatRankWithPodium(entry.rank);
        return `
          <tr class="${rowCls}">
            <td class="lb-rank ${rankCls}">${rankLabel}</td>
            <td>${this.renderPilotCell(entry.displayName, entry.photoURL)}</td>
            <td><span class="lb-mod-pill" style="color:${modDef.accentColor};">${this.escapeHtml(t(modDef.shortName))}</span></td>
            <td class="lb-time">${formatTimeMs(entry.bestTimeMs)}</td>
            <td class="lb-date">${this.escapeHtml(dateStr)}</td>
          </tr>
        `;
      })
      .join('');

    this.finishLbTableEl.innerHTML = `
      <table class="lb-table">
        <thead>
          <tr>
            <th>#</th>
            <th>${t('Pilot')}</th>
            <th>${t('Pod')}</th>
            <th>${t('Time')}</th>
            <th>${t('Date')}</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;
  }

  private sanitizePhotoUrl(url: string | null | undefined): string | null {
    if (!url) return null;
    const trimmed = url.trim();
    if (!trimmed || trimmed.length > 512 || !trimmed.startsWith('https://')) {
      return null;
    }
    return trimmed;
  }

  private renderPilotCell(
    displayName: string,
    photoURL: string | null,
    trailingHtml = ''
  ): string {
    const safeName = this.escapeHtml(displayName);
    const initial = this.escapeHtml(displayName.trim().charAt(0).toUpperCase() || 'P');
    const safePhoto = this.sanitizePhotoUrl(photoURL);
    const avatarHtml = safePhoto
      ? `<img class="lb-avatar" src="${this.escapeHtml(safePhoto)}" alt="" referrerpolicy="no-referrer" />`
      : `<span class="lb-avatar-fallback">${initial}</span>`;
    return `<div class="lb-pilot">${avatarHtml}<span class="lb-pilot-name" title="${safeName}">${safeName}</span>${trailingHtml}</div>`;
  }

  private formatRankWithPodium(rank: number): string {
    if (rank === 1) return '🥇 #1';
    if (rank === 2) return '🥈 #2';
    if (rank === 3) return '🥉 #3';
    return `#${rank}`;
  }

  private renderMasteryStarsHtml(stars: MasteryStars): string {
    const filled = '★'.repeat(stars);
    const empty = '☆'.repeat(3 - stars);
    const label = t('{stars} / 3 Mastery Stars', { stars });
    const cls = stars === 3 ? 'mastery-stars mastery-stars-3' : 'mastery-stars';
    return `<span class="${cls}" title="${label}" aria-label="${label}"><span class="star-filled">${filled}</span><span class="star-empty">${empty}</span></span>`;
  }

  private formatShortDate(epochMs: number): string {
    try {
      return new Date(epochMs).toLocaleDateString(getLocale(), {
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return '';
    }
  }

  private escapeHtml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  public updateFps(fps: number): void {
    const rounded = Math.max(0, Math.round(fps));
    if (rounded === this.lastRenderedFps) return;
    this.lastRenderedFps = rounded;
    this.fpsEl.textContent = `${rounded} FPS`;
    const isLow = rounded < 30;
    const isWarn = !isLow && rounded < 40;
    this.fpsEl.classList.toggle('fps-low', isLow);
    this.fpsEl.classList.toggle('fps-warn', isWarn);
  }

  /** Exhaust wash felt by the player's pod: warns while it heats the engines (call before updateTelemetry). */
  public setExhaustWash(heatPerSec: number): void {
    this.inHotWash = heatPerSec > (this.inHotWash ? 1 : 2.5);
    this.leftWidgetEl.classList.toggle('in-wash', this.inHotWash);
    this.rightWidgetEl.classList.toggle('in-wash', this.inHotWash);
  }

  public updateTelemetry(
    t: PodTelemetry,
    input: InputSnapshot,
    raceTimeMs: number,
    cpCount: number,
    totalCps: number,
    currentLap = 1,
    totalLaps = 1
  ): void {
    this.timerEl.textContent = formatTimeMs(raceTimeMs);
    if (totalLaps > 1) {
      this.lapProgressEl.textContent = tr('LAP {lap} / {total}', { lap: currentLap, total: totalLaps });
    }
    this.cpProgressEl.textContent = tr('CP {cp} / {total}', { cp: cpCount, total: totalCps });
    this.speedEl.textContent = String(Math.round(t.speedKmh));

    // Hull bar (aligned with <75% -5%, <50% -10%, <25% -20% slowdown tiers)
    const hullPct = Math.round(t.hullIntegrity);
    const hullSlowPct = Math.round((1 - getHullPerformanceScale(t.hullIntegrity)) * 100);
    this.hullPctEl.textContent =
      hullSlowPct > 0 && t.hullIntegrity > 0 ? `${hullPct}% (-${hullSlowPct}%)` : `${hullPct}%`;
    this.hullBarEl.style.width = `${hullPct}%`;
    if (t.hullIntegrity >= 75) {
      this.hullBarEl.style.background = '#38bdf8';
      this.hullBarEl.classList.remove('hull-low');
    } else if (t.hullIntegrity >= 50) {
      this.hullBarEl.style.background = '#facc15';
      this.hullBarEl.classList.remove('hull-low');
    } else if (t.hullIntegrity >= 25) {
      this.hullBarEl.style.background = '#f59e0b';
      this.hullBarEl.classList.remove('hull-low');
    } else {
      this.hullBarEl.style.background = '#f87171';
      this.hullBarEl.classList.add('hull-low');
    }

    // Active Modification Tank Bar (Nitro / Coolant)
    if (input.gamepadConnected !== this.lastGamepadConnected) {
      this.lastGamepadConnected = input.gamepadConnected;
      this.updateModTankLabel();
    }
    if (t.modTankMaxSec > 0) {
      const tankFrac = Math.max(0, Math.min(1, t.modTankSec / t.modTankMaxSec));
      this.modTankValEl.textContent =
        t.modTankSec > 0.01 ? `${t.modTankSec.toFixed(1)}s` : tr('EMPTY');
      this.modTankBarEl.style.width = `${Math.round(tankFrac * 100)}%`;
      const isActive = t.nitroActive || t.coolantActive;
      this.modTankSectionEl.classList.toggle('active-pulse', isActive);
      if (t.modification === 'nitro') {
        this.modTankBarEl.style.background = t.nitroActive
          ? 'linear-gradient(90deg, #f97316, #ec4899)'
          : '#f97316';
      } else {
        this.modTankBarEl.style.background = t.coolantActive
          ? 'linear-gradient(90deg, #38bdf8, #a5f3fc)'
          : '#38bdf8';
      }
    }

    // Contextual airborne sequence coaching & overload warning
    if (this.badgeHideTimeout === null) {
      if (t.airborneOverload) {
        this.eventBadgeEl.dataset.livePrompt = '1';
        this.eventBadgeEl.textContent = 'AIR OVERLOAD — CUT THRUST!';
        this.eventBadgeEl.className = 'event-badge badge-overload-warn';
      } else if (!t.isGrounded && t.airTime > 0.28 && t.vel.y < -6.5) {
        const bothEnginesActive = input.targetLeft > 0 && input.targetRight > 0;
        if (t.modification === 'flying') {
          if (t.timeToImpact <= 0.45 && !bothEnginesActive) {
            this.eventBadgeEl.dataset.livePrompt = '1';
            this.eventBadgeEl.textContent = tr('ENGINES ON TO LAND!');
            this.eventBadgeEl.className = 'event-badge badge-vector-prompt';
          } else if (this.eventBadgeEl.dataset.livePrompt === '1') {
            this.eventBadgeEl.dataset.livePrompt = '0';
            this.eventBadgeEl.classList.add('hidden');
          }
        } else if (
          t.coastReady &&
          t.timeToImpact <= POD_CONFIG.thrustFlareWindowSec &&
          !bothEnginesActive
        ) {
          this.eventBadgeEl.dataset.livePrompt = '1';
          this.eventBadgeEl.textContent = tr('ENGINES ON NOW — BOOST!');
          this.eventBadgeEl.className = 'event-badge badge-vector-prompt';
        } else if (!t.coastReady && (input.targetLeft > 0 || input.targetRight > 0)) {
          this.eventBadgeEl.dataset.livePrompt = '1';
          this.eventBadgeEl.textContent = tr('CUT BOTH ENGINES ({sec}s)', {
            sec: POD_CONFIG.minEnginesOffSec,
          });
          this.eventBadgeEl.className = 'event-badge badge-damp-prompt';
        } else if (this.eventBadgeEl.dataset.livePrompt === '1') {
          this.eventBadgeEl.dataset.livePrompt = '0';
          this.eventBadgeEl.classList.add('hidden');
        }
      } else if (this.inHotWash) {
        this.eventBadgeEl.dataset.livePrompt = '1';
        this.eventBadgeEl.textContent = tr('EXHAUST WASH! PULL OUT');
        this.eventBadgeEl.className = 'event-badge badge-wash-warn';
      } else if (this.eventBadgeEl.dataset.livePrompt === '1') {
        this.eventBadgeEl.dataset.livePrompt = '0';
        this.eventBadgeEl.classList.add('hidden');
      }
    }

    // Engine bars & keycaps
    const lPct = Math.round(t.pLeft * 100);
    const rPct = Math.round(t.pRight * 100);
    this.leftPctEl.textContent = `${lPct}%`;
    this.rightPctEl.textContent = `${rPct}%`;
    this.leftBarEl.style.width = `${Math.min(100, Math.abs(lPct))}%`;
    this.rightBarEl.style.width = `${Math.min(100, Math.abs(rPct))}%`;
    this.leftBarEl.style.background =
      t.pLeft < 0
        ? '#f87171'
        : t.nitroActive && !t.overheatedLeft
          ? 'linear-gradient(90deg, #f97316, #ec4899)'
          : 'linear-gradient(90deg, #f59e0b, #38bdf8)';
    this.rightBarEl.style.background =
      t.pRight < 0
        ? '#f87171'
        : t.nitroActive && !t.overheatedRight
          ? 'linear-gradient(90deg, #f97316, #ec4899)'
          : 'linear-gradient(90deg, #f59e0b, #38bdf8)';

    this.leftWidgetEl.classList.toggle('nitro-active', t.nitroActive && !t.overheatedLeft);
    this.rightWidgetEl.classList.toggle('nitro-active', t.nitroActive && !t.overheatedRight);
    this.leftWidgetEl.classList.toggle('coolant-active', t.coolantActive);
    this.rightWidgetEl.classList.toggle('coolant-active', t.coolantActive);

    this.updateEngineHeatHud(
      this.leftWidgetEl,
      this.leftHeatPctEl,
      this.leftHeatBarEl,
      t.heatLeft,
      t.overheatedLeft
    );
    this.updateEngineHeatHud(
      this.rightWidgetEl,
      this.rightHeatPctEl,
      this.rightHeatBarEl,
      t.heatRight,
      t.overheatedRight
    );

    const leftActiveCodes =
      input.leftActiveCodes ?? (input.leftActiveCode ? [input.leftActiveCode] : []);
    for (const el of this.leftKeycaps) {
      const code = el.dataset.code;
      const active = Boolean(code && leftActiveCodes.includes(code));
      const action = el.dataset.action;
      const slotIdx =
        action && isKeyBindingAction(action)
          ? getThrustSlotIndexForAction(action)
          : null;
      const isRev = slotIdx !== null ? this.thrustLevels[slotIdx] < 0 : action === 'leftRev';
      el.classList.toggle('active-pos', active && !isRev);
      el.classList.toggle('active-rev', active && isRev);
    }
    const rightActiveCodes =
      input.rightActiveCodes ?? (input.rightActiveCode ? [input.rightActiveCode] : []);
    for (const el of this.rightKeycaps) {
      const code = el.dataset.code;
      const active = Boolean(code && rightActiveCodes.includes(code));
      const action = el.dataset.action;
      const slotIdx =
        action && isKeyBindingAction(action)
          ? getThrustSlotIndexForAction(action)
          : null;
      const isRev = slotIdx !== null ? this.thrustLevels[slotIdx] < 0 : action === 'rightRev';
      el.classList.toggle('active-pos', active && !isRev);
      el.classList.toggle('active-rev', active && isRev);
    }
  }

  private updateEngineHeatHud(
    widgetEl: HTMLElement,
    pctEl: HTMLElement,
    barEl: HTMLElement,
    heat: number,
    overheated: boolean
  ): void {
    const heatPct = Math.round(heat);
    widgetEl.classList.toggle('overheated', overheated);
    pctEl.textContent = overheated ? t('OVERHEAT {pct}%', { pct: heatPct }) : `${heatPct}%`;
    barEl.style.width = `${heatPct}%`;
    if (overheated || heatPct >= 85) {
      barEl.style.background = '#ef4444';
    } else if (heatPct >= 55) {
      barEl.style.background = '#f97316';
    } else {
      barEl.style.background = '#f59e0b';
    }
  }

  public updateTouchControls(touch: TouchControlsState, t: PodTelemetry): void {
    if (touch.hasUsedTouch) {
      this.touchControlsEl.classList.add('touch-visible');
      document.body.classList.add('touch-mode');
    }

    const hasModTank = t.modification === 'nitro' || t.modification === 'cooled';
    const modTriggered =
      hasModTank &&
      ((touch.left.active && touch.left.inMiddleZone) ||
        (touch.right.active && touch.right.inMiddleZone));
    this.touchMidCueEl.classList.toggle('active', modTriggered && t.modTankSec > 0);

    this.updateFingerVisual(
      this.touchFingerLeftEl,
      this.touchRailLeftEl,
      touch.left,
      t.overheatedLeft,
      t.modification,
      t.modTankSec > 0
    );
    this.updateFingerVisual(
      this.touchFingerRightEl,
      this.touchRailRightEl,
      touch.right,
      t.overheatedRight,
      t.modification,
      t.modTankSec > 0
    );
  }

  private updateFingerVisual(
    fingerEl: HTMLElement,
    railFillEl: HTMLElement,
    finger: TouchFingerState,
    overheated: boolean,
    mod: PodModificationId,
    hasTankLeft: boolean
  ): void {
    const isNitroZone = finger.active && finger.inMiddleZone && mod === 'nitro' && hasTankLeft;
    const isCooledZone = finger.active && finger.inMiddleZone && mod === 'cooled' && hasTankLeft;

    fingerEl.classList.toggle('active', finger.active);
    fingerEl.classList.toggle(
      'full-throttle',
      finger.active && finger.throttle >= 0.99 && !overheated && !isNitroZone && !isCooledZone
    );
    fingerEl.classList.toggle(
      'reverse',
      finger.active && finger.throttle < 0 && !overheated && !isNitroZone && !isCooledZone
    );
    fingerEl.classList.toggle('overheated', finger.active && overheated);
    fingerEl.classList.toggle('mod-nitro', isNitroZone);
    fingerEl.classList.toggle('mod-cooled', isCooledZone);

    if (finger.active) {
      fingerEl.style.transform = `translate3d(${finger.clientX}px, ${finger.clientY}px, 0) translate(-50%, -50%)`;
    }

    if (!finger.active || Math.abs(finger.throttle) < 0.005) {
      railFillEl.classList.remove('active');
      return;
    }

    railFillEl.classList.add('active');
    if (finger.throttle > 0) {
      const hPct = finger.throttle * RAIL_ZERO_PCT;
      railFillEl.style.top = `${RAIL_ZERO_PCT - hPct}%`;
      railFillEl.style.height = `${hPct}%`;
      railFillEl.style.background = overheated
        ? 'rgba(239, 68, 68, 0.85)'
        : isNitroZone
          ? '#f97316'
          : isCooledZone
            ? '#38bdf8'
            : finger.throttle >= 0.99
              ? 'rgba(245, 158, 11, 0.85)'
              : 'rgba(255, 255, 255, 0.65)';
    } else {
      const revFrac = Math.min(1, Math.abs(finger.throttle) / 0.3);
      const hPct = revFrac * (100 - RAIL_ZERO_PCT);
      railFillEl.style.top = `${RAIL_ZERO_PCT}%`;
      railFillEl.style.height = `${hPct}%`;
      railFillEl.style.background = 'rgba(248, 113, 113, 0.8)';
    }
  }

  public clearBadgeTimer(): void {
    if (this.badgeHideTimeout !== null) {
      window.clearTimeout(this.badgeHideTimeout);
      this.badgeHideTimeout = null;
    }
  }

  public updateWreckSequence(
    _remainingSec: number,
    _totalSec: number,
    raceTimeMs: number,
    wreckSpeedKmh: number
  ): void {
    this.timerEl.textContent = formatTimeMs(raceTimeMs);
    this.speedEl.textContent = String(Math.max(0, Math.round(wreckSpeedKmh)));

    this.hullPctEl.textContent = '0%';
    this.hullBarEl.style.width = '0%';
    this.hullBarEl.style.background = '#f87171';
    this.hullBarEl.classList.add('hull-low');

    this.leftPctEl.textContent = '0%';
    this.rightPctEl.textContent = '0%';
    this.leftBarEl.style.width = '0%';
    this.rightBarEl.style.width = '0%';
    this.leftWidgetEl.classList.remove('nitro-active', 'coolant-active');
    this.rightWidgetEl.classList.remove('nitro-active', 'coolant-active');
    this.modTankSectionEl.classList.remove('active-pulse');

    for (const el of this.leftKeycaps) {
      el.classList.remove('active-pos', 'active-rev');
    }
    for (const el of this.rightKeycaps) {
      el.classList.remove('active-pos', 'active-rev');
    }
  }
}
