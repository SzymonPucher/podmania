export interface GamepadMenuHooks {
  /** Returns true when no menu/modal is open and the player is actively driving/wrecking. */
  isGameplayActive: () => boolean;
  /** Called when the B (Back / Cancel) button is pressed in a menu or modal. */
  onBack: () => void;
  /** Called on any gamepad button/stick interaction (e.g. to unlock WebAudio). */
  onAnyInteraction?: () => void;
}

type NavDirection = 'up' | 'down' | 'left' | 'right';

interface ActiveContext {
  id: string;
  root: HTMLElement;
  includeCookieBanner: boolean;
  scrollContainer: HTMLElement | null;
  defaultSelector: string;
  hasTabs: boolean;
}

// Standard Gamepad (Xbox) button indices
const BTN_A = 0;
const BTN_B = 1;
const BTN_X = 2;
const BTN_LB = 4;
const BTN_RB = 5;
const BTN_DPAD_UP = 12;
const BTN_DPAD_DOWN = 13;
const BTN_DPAD_LEFT = 14;
const BTN_DPAD_RIGHT = 15;

const STICK_NAV_DEADZONE = 0.52;
const STICK_SCROLL_DEADZONE = 0.22;
const REPEAT_INITIAL_DELAY_MS = 360;
const REPEAT_INTERVAL_MS = 115;
const SLIDER_REPEAT_INITIAL_MS = 260;
const SLIDER_REPEAT_INTERVAL_MS = 75;
const SLIDER_STEP_AMOUNT = 5;
const SCROLL_SPEED_PX_PER_SEC = 560;

const FOCUSABLE_SELECTOR =
  'button:not(:disabled), input[type="range"]:not(:disabled), select:not(:disabled)';

export class GamepadMenuNavigator {
  private readonly hooks: GamepadMenuHooks;
  private readonly hintBarEl: HTMLElement | null;
  private readonly hintAdjustEl: HTMLElement | null;
  private readonly hintTabsEl: HTMLElement | null;
  private readonly hintScrollEl: HTMLElement | null;
  private readonly hintCycleEl: HTMLElement | null;

  private focusedEl: HTMLElement | null = null;
  private lastContextId: string | null = null;
  private navActive = false;

  private prevButtons: boolean[] = [];
  private heldDir: NavDirection | null = null;
  private nextRepeatMs = 0;

  private lastMouseX = 0;
  private lastMouseY = 0;

  private readonly onPointerDownBound: (e: PointerEvent) => void;
  private readonly onPointerMoveBound: (e: PointerEvent) => void;

  constructor(hooks: GamepadMenuHooks) {
    this.hooks = hooks;
    this.hintBarEl = document.getElementById('gamepad-nav-hints');
    this.hintAdjustEl = document.getElementById('gp-hint-adjust');
    this.hintTabsEl = document.getElementById('gp-hint-tabs');
    this.hintScrollEl = document.getElementById('gp-hint-scroll');
    this.hintCycleEl = document.getElementById('gp-hint-cycle');

    this.onPointerDownBound = () => {
      this.deactivateNavVisuals();
    };
    this.onPointerMoveBound = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      if (dx * dx + dy * dy > 64) {
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
        this.deactivateNavVisuals();
      }
    };

    window.addEventListener('pointerdown', this.onPointerDownBound, { passive: true });
    window.addEventListener('pointermove', this.onPointerMoveBound, { passive: true });
  }

  public dispose(): void {
    window.removeEventListener('pointerdown', this.onPointerDownBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    this.clearFocus();
    this.setHintBarVisible(false);
  }

  /** Called every animation frame from the main loop. */
  public update(nowMs: number, dtSec: number, gp: Gamepad | null): void {
    if (!gp || !gp.connected || document.hidden) {
      this.prevButtons.length = 0;
      this.heldDir = null;
      this.setHintBarVisible(false);
      return;
    }

    const buttons = this.readButtons(gp);
    const context = this.resolveActiveContext();

    if (!context || this.hooks.isGameplayActive()) {
      this.prevButtons = buttons;
      this.heldDir = null;
      if (this.focusedEl) {
        this.clearFocus();
      }
      this.lastContextId = null;
      this.setHintBarVisible(false);
      return;
    }

    // Context switched (e.g. home -> pod, or pause opened)
    const contextChanged = context.id !== this.lastContextId;
    if (contextChanged) {
      this.lastContextId = context.id;
      this.heldDir = null;
      if (this.navActive) {
        this.focusDefaultInContext(context);
      } else {
        this.clearFocus();
      }
    } else if (this.navActive && (!this.focusedEl || !this.isElementNavigable(this.focusedEl, context))) {
      // Previously focused element disappeared or became disabled (e.g. async leaderboard/auth update)
      this.focusDefaultInContext(context);
    }

    // Detect edge-triggered buttons
    const aPressed = this.isJustPressed(buttons, BTN_A);
    const bPressed = this.isJustPressed(buttons, BTN_B);
    const xPressed = this.isJustPressed(buttons, BTN_X);
    const lbPressed = this.isJustPressed(buttons, BTN_LB);
    const rbPressed = this.isJustPressed(buttons, BTN_RB);

    // Detect directional input (D-Pad + Left Stick)
    const dir = this.readDirection(gp, buttons);
    let triggerDir: NavDirection | null = null;
    if (dir !== this.heldDir) {
      this.heldDir = dir;
      if (dir !== null) {
        triggerDir = dir;
        const isSliderAdjust =
          this.focusedEl instanceof HTMLInputElement &&
          this.focusedEl.type === 'range' &&
          (dir === 'left' || dir === 'right');
        this.nextRepeatMs =
          nowMs + (isSliderAdjust ? SLIDER_REPEAT_INITIAL_MS : REPEAT_INITIAL_DELAY_MS);
      }
    } else if (dir !== null && nowMs >= this.nextRepeatMs) {
      triggerDir = dir;
      const isSliderAdjust =
        this.focusedEl instanceof HTMLInputElement &&
        this.focusedEl.type === 'range' &&
        (dir === 'left' || dir === 'right');
      this.nextRepeatMs =
        nowMs + (isSliderAdjust ? SLIDER_REPEAT_INTERVAL_MS : REPEAT_INTERVAL_MS);
    }

    // Right stick vertical scrolling
    const rightStickY = gp.axes[3] ?? 0;
    const scrollActive = Math.abs(rightStickY) > STICK_SCROLL_DEADZONE;

    const anyMenuInput =
      aPressed ||
      bPressed ||
      xPressed ||
      lbPressed ||
      rbPressed ||
      triggerDir !== null ||
      scrollActive;

    if (anyMenuInput) {
      this.hooks.onAnyInteraction?.();
      this.activateNavVisuals();
    }

    if (scrollActive && context.scrollContainer) {
      const sign = Math.sign(rightStickY);
      const norm =
        (Math.abs(rightStickY) - STICK_SCROLL_DEADZONE) / (1 - STICK_SCROLL_DEADZONE);
      context.scrollContainer.scrollTop +=
        sign * norm * norm * SCROLL_SPEED_PX_PER_SEC * dtSec;
    }

    // Handle Back (B)
    if (bPressed) {
      this.hooks.onBack();
      this.prevButtons = buttons;
      this.updateHintBar(context);
      return;
    }

    // Handle LB / RB tab switching
    if (context.hasTabs && (lbPressed || rbPressed)) {
      this.switchTab(context, rbPressed ? 1 : -1);
      this.prevButtons = buttons;
      this.updateHintBar(context);
      return;
    }

    // Handle directional navigation or slider adjustment
    if (triggerDir !== null) {
      if (!this.focusedEl || !this.isElementNavigable(this.focusedEl, context)) {
        this.focusDefaultInContext(context);
      } else if (
        this.focusedEl instanceof HTMLInputElement &&
        this.focusedEl.type === 'range' &&
        (triggerDir === 'left' || triggerDir === 'right')
      ) {
        this.adjustRangeSlider(
          this.focusedEl,
          triggerDir === 'right' ? SLIDER_STEP_AMOUNT : -SLIDER_STEP_AMOUNT
        );
      } else {
        this.moveFocus(context, triggerDir);
      }
    }

    // Handle Confirm (A) / Reverse-cycle Select (X)
    if (aPressed) {
      if (!this.focusedEl || !this.isElementNavigable(this.focusedEl, context)) {
        this.focusDefaultInContext(context);
      } else {
        this.activateElement(this.focusedEl, 1);
      }
    } else if (xPressed && this.focusedEl instanceof HTMLSelectElement) {
      this.activateElement(this.focusedEl, -1);
    }

    this.prevButtons = buttons;
    this.updateHintBar(context);
  }

  private activateNavVisuals(): void {
    if (!this.navActive) {
      this.navActive = true;
      document.body.classList.add('gamepad-nav-active');
    }
  }

  private deactivateNavVisuals(): void {
    if (!this.navActive) return;
    this.navActive = false;
    document.body.classList.remove('gamepad-nav-active');
    this.clearFocus();
  }

  private readButtons(gp: Gamepad): boolean[] {
    const out: boolean[] = new Array(gp.buttons.length);
    for (let i = 0; i < gp.buttons.length; i++) {
      const b = gp.buttons[i];
      out[i] = Boolean(b && (b.pressed || b.value > 0.5));
    }
    return out;
  }

  private isJustPressed(buttons: boolean[], index: number): boolean {
    return Boolean(buttons[index]) && !Boolean(this.prevButtons[index]);
  }

  private readDirection(gp: Gamepad, buttons: boolean[]): NavDirection | null {
    if (buttons[BTN_DPAD_UP]) return 'up';
    if (buttons[BTN_DPAD_DOWN]) return 'down';
    if (buttons[BTN_DPAD_LEFT]) return 'left';
    if (buttons[BTN_DPAD_RIGHT]) return 'right';

    const ax = gp.axes[0] ?? 0;
    const ay = gp.axes[1] ?? 0;
    const absX = Math.abs(ax);
    const absY = Math.abs(ay);

    if (absX < STICK_NAV_DEADZONE && absY < STICK_NAV_DEADZONE) {
      return null;
    }
    if (absY >= absX) {
      return ay < 0 ? 'up' : 'down';
    }
    return ax < 0 ? 'left' : 'right';
  }

  private resolveActiveContext(): ActiveContext | null {
    const raceLoader = document.getElementById('race-loader');
    if (raceLoader?.classList.contains('is-visible')) {
      return null;
    }

    // Priority order from highest z-index modal down to main menu
    const htpOverlay = document.getElementById('how-to-play-overlay');
    if (htpOverlay && !htpOverlay.classList.contains('hidden')) {
      return {
        id: 'how-to-play',
        root: htpOverlay,
        includeCookieBanner: false,
        scrollContainer: document.getElementById('htp-feed'),
        defaultSelector: '.htp-tab.active, #btn-htp-close',
        hasTabs: true,
      };
    }

    const newPilotTip = document.getElementById('new-pilot-tip-overlay');
    if (newPilotTip && !newPilotTip.classList.contains('hidden')) {
      return {
        id: 'new-pilot-tip',
        root: newPilotTip,
        includeCookieBanner: false,
        scrollContainer: newPilotTip.querySelector<HTMLElement>('.modal-card'),
        defaultSelector: '#btn-new-pilot-tip-fly',
        hasTabs: false,
      };
    }

    const htpSuggestion = document.getElementById('htp-suggestion-overlay');
    if (htpSuggestion && !htpSuggestion.classList.contains('hidden')) {
      return {
        id: 'htp-suggestion',
        root: htpSuggestion,
        includeCookieBanner: false,
        scrollContainer: htpSuggestion.querySelector<HTMLElement>('.modal-card'),
        defaultSelector: '#btn-htp-suggest-read',
        hasTabs: false,
      };
    }

    const campaignOverlay = document.getElementById('cc-overlay');
    if (campaignOverlay && !campaignOverlay.classList.contains('hidden')) {
      const screen = campaignOverlay.dataset.screen || 'hub';
      return {
        id: `campaign:${screen}`,
        root: campaignOverlay,
        includeCookieBanner: true,
        scrollContainer: campaignOverlay.querySelector<HTMLElement>('.cc-card'),
        defaultSelector: '.cc-play-tab.is-selected, .cc-race-btn, .cc-actions .btn-primary, .cc-event:not(:disabled)',
        hasTabs: false,
      };
    }

    const finishOverlay = document.getElementById('finish-overlay');
    if (finishOverlay && !finishOverlay.classList.contains('hidden')) {
      return {
        id: 'finish',
        root: finishOverlay,
        includeCookieBanner: false,
        scrollContainer:
          document.getElementById('finish-lb-table') ??
          finishOverlay.querySelector<HTMLElement>('.modal-card'),
        defaultSelector: '#btn-finish-retry',
        hasTabs: false,
      };
    }

    const wreckedOverlay = document.getElementById('wrecked-overlay');
    if (wreckedOverlay && !wreckedOverlay.classList.contains('hidden')) {
      return {
        id: 'wrecked',
        root: wreckedOverlay,
        includeCookieBanner: false,
        scrollContainer: wreckedOverlay.querySelector<HTMLElement>('.modal-card'),
        defaultSelector: '#btn-wreck-respawn',
        hasTabs: false,
      };
    }

    const pauseOverlay = document.getElementById('pause-overlay');
    if (pauseOverlay && !pauseOverlay.classList.contains('hidden')) {
      return {
        id: 'pause',
        root: pauseOverlay,
        includeCookieBanner: false,
        scrollContainer: pauseOverlay.querySelector<HTMLElement>('.modal-card'),
        defaultSelector: '#btn-resume',
        hasTabs: false,
      };
    }

    const menuOverlay = document.getElementById('menu-overlay');
    if (menuOverlay && !menuOverlay.classList.contains('hidden')) {
      const modalCard = document.getElementById('menu-modal-card');
      const screens: Array<{
        id: string;
        elId: string;
        defaultSelector: string;
        scrollId?: string;
        hasTabs?: boolean;
      }> = [
        { id: 'menu-home', elId: 'menu-screen-home', defaultSelector: '#btn-menu-start' },
        { id: 'menu-options', elId: 'menu-screen-options', defaultSelector: '#slider-menu-sfx' },
        {
          id: 'menu-map',
          elId: 'menu-screen-map',
          defaultSelector: 'button[data-map-id], .diff-tab-btn.active, .mod-card.selected',
          hasTabs: true,
        },
        {
          id: 'menu-leaderboard',
          elId: 'menu-screen-leaderboard',
          defaultSelector: '#btn-lb-tab-global',
          scrollId: 'lb-content',
          hasTabs: true,
        },
        {
          id: 'menu-updates',
          elId: 'menu-screen-updates',
          defaultSelector: '#btn-updates-back',
        },
      ];

      for (const s of screens) {
        const screenEl = document.getElementById(s.elId);
        if (screenEl && !screenEl.classList.contains('hidden')) {
          return {
            id: s.id,
            root: screenEl,
            includeCookieBanner: true,
            scrollContainer: s.scrollId
              ? document.getElementById(s.scrollId) ?? modalCard
              : modalCard,
            defaultSelector: s.defaultSelector,
            hasTabs: Boolean(s.hasTabs),
          };
        }
      }
    }

    return null;
  }

  private getFocusableElements(context: ActiveContext): HTMLElement[] {
    const raw = Array.from(context.root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));

    if (context.includeCookieBanner) {
      const cookieBanner = document.getElementById('cookie-banner');
      if (cookieBanner && !cookieBanner.classList.contains('hidden')) {
        raw.push(...Array.from(cookieBanner.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)));
      }
    }

    return raw.filter((el) => this.isElementVisible(el));
  }

  private isElementVisible(el: HTMLElement): boolean {
    if (!el.isConnected) return false;
    if ((el as HTMLButtonElement).disabled) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.pointerEvents === 'none') {
      return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  private isElementNavigable(el: HTMLElement, context: ActiveContext): boolean {
    if (!this.isElementVisible(el)) return false;
    if (context.root.contains(el)) return true;
    if (context.includeCookieBanner) {
      const cookieBanner = document.getElementById('cookie-banner');
      if (cookieBanner && !cookieBanner.classList.contains('hidden') && cookieBanner.contains(el)) {
        return true;
      }
    }
    return false;
  }

  private focusDefaultInContext(context: ActiveContext): void {
    const candidates = this.getFocusableElements(context);
    if (candidates.length === 0) {
      this.clearFocus();
      return;
    }

    const preferred = context.root.querySelector<HTMLElement>(context.defaultSelector);
    if (preferred && this.isElementVisible(preferred)) {
      this.setFocus(preferred, false);
      return;
    }

    this.setFocus(candidates[0], false);
  }

  private setFocus(el: HTMLElement, shouldScroll = true): void {
    if (this.focusedEl === el) {
      if (shouldScroll) {
        this.scrollElementIntoView(el);
      }
      return;
    }
    if (this.focusedEl) {
      this.focusedEl.classList.remove('gp-focused');
    }
    this.focusedEl = el;
    el.classList.add('gp-focused');
    el.focus({ preventScroll: true });
    if (shouldScroll) {
      this.scrollElementIntoView(el);
    }
  }

  private clearFocus(): void {
    if (this.focusedEl) {
      this.focusedEl.classList.remove('gp-focused');
      if (document.activeElement === this.focusedEl) {
        this.focusedEl.blur();
      }
      this.focusedEl = null;
    }
  }

  private scrollElementIntoView(el: HTMLElement): void {
    try {
      el.scrollIntoView({
        block: 'nearest',
        inline: 'nearest',
        behavior: 'smooth',
      });
    } catch {
      el.scrollIntoView();
    }
  }

  private moveFocus(context: ActiveContext, dir: NavDirection): void {
    const candidates = this.getFocusableElements(context);
    if (candidates.length === 0) return;

    const current = this.focusedEl;
    if (!current || !candidates.includes(current)) {
      this.setFocus(candidates[0]);
      return;
    }

    const curRect = current.getBoundingClientRect();
    const curCx = (curRect.left + curRect.right) * 0.5;
    const curCy = (curRect.top + curRect.bottom) * 0.5;

    let bestEl: HTMLElement | null = null;
    let bestScore = Infinity;

    for (const cand of candidates) {
      if (cand === current) continue;
      const r = cand.getBoundingClientRect();
      const cx = (r.left + r.right) * 0.5;
      const cy = (r.top + r.bottom) * 0.5;

      let primary = 0;
      let perp = 0;
      let overlapsPerp = false;

      if (dir === 'up') {
        primary = curCy - cy;
        if (primary <= 2) continue;
        overlapsPerp = r.left < curRect.right - 2 && r.right > curRect.left + 2;
        perp = overlapsPerp
          ? Math.abs(cx - curCx) * 0.15
          : Math.min(Math.abs(r.right - curRect.left), Math.abs(r.left - curRect.right)) +
            Math.abs(cx - curCx) * 0.5;
      } else if (dir === 'down') {
        primary = cy - curCy;
        if (primary <= 2) continue;
        overlapsPerp = r.left < curRect.right - 2 && r.right > curRect.left + 2;
        perp = overlapsPerp
          ? Math.abs(cx - curCx) * 0.15
          : Math.min(Math.abs(r.right - curRect.left), Math.abs(r.left - curRect.right)) +
            Math.abs(cx - curCx) * 0.5;
      } else if (dir === 'left') {
        primary = curCx - cx;
        if (primary <= 2) continue;
        overlapsPerp = r.top < curRect.bottom - 2 && r.bottom > curRect.top + 2;
        perp = overlapsPerp
          ? Math.abs(cy - curCy) * 0.15
          : Math.min(Math.abs(r.bottom - curRect.top), Math.abs(r.top - curRect.bottom)) +
            Math.abs(cy - curCy) * 0.5;
      } else {
        primary = cx - curCx;
        if (primary <= 2) continue;
        overlapsPerp = r.top < curRect.bottom - 2 && r.bottom > curRect.top + 2;
        perp = overlapsPerp
          ? Math.abs(cy - curCy) * 0.15
          : Math.min(Math.abs(r.bottom - curRect.top), Math.abs(r.top - curRect.bottom)) +
            Math.abs(cy - curCy) * 0.5;
      }

      // Strongly prefer candidates aligned along the movement axis
      const score = primary + perp * 2.6 + (overlapsPerp ? 0 : 140);
      if (score < bestScore) {
        bestScore = score;
        bestEl = cand;
      }
    }

    if (bestEl) {
      this.setFocus(bestEl);
      return;
    }

    // Wrap around on single-column vertical navigation (e.g. Home / Pause)
    if (dir === 'up' || dir === 'down') {
      let wrapCandidate: HTMLElement | null = null;
      let extremeY = dir === 'down' ? Infinity : -Infinity;
      for (const cand of candidates) {
        if (cand === current) continue;
        const r = cand.getBoundingClientRect();
        const overlapsX = r.left < curRect.right - 2 && r.right > curRect.left + 2;
        if (!overlapsX) continue;
        const cy = (r.top + r.bottom) * 0.5;
        if (dir === 'down' ? cy < extremeY : cy > extremeY) {
          extremeY = cy;
          wrapCandidate = cand;
        }
      }
      if (wrapCandidate) {
        this.setFocus(wrapCandidate);
      }
    }
  }

  private adjustRangeSlider(slider: HTMLInputElement, delta: number): void {
    const min = Number(slider.min || '0');
    const max = Number(slider.max || '100');
    const current = Number(slider.value || '0');
    const next = Math.max(min, Math.min(max, Math.round(current + delta)));
    if (next === current) return;
    slider.value = String(next);
    slider.dispatchEvent(new Event('input', { bubbles: true }));
    slider.dispatchEvent(new Event('change', { bubbles: true }));
  }

  private activateElement(el: HTMLElement, selectStep: 1 | -1): void {
    if (el instanceof HTMLSelectElement) {
      const len = el.options.length;
      if (len <= 1) return;
      el.selectedIndex = (el.selectedIndex + selectStep + len) % len;
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }

    if (el instanceof HTMLInputElement && el.type === 'range') {
      // Pressing A on a range slider nudges it forward by 10% (wraps at max -> min) for convenience
      const min = Number(el.min || '0');
      const max = Number(el.max || '100');
      const cur = Number(el.value || '0');
      const next = cur >= max ? min : Math.min(max, cur + 10);
      el.value = String(next);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }

    el.click();
  }

  private switchTab(context: ActiveContext, delta: 1 | -1): void {
    if (context.id === 'how-to-play') {
      const tabs = Array.from(document.querySelectorAll<HTMLButtonElement>('#htp-tabs .htp-tab'));
      if (tabs.length <= 1) return;
      const curIdx = Math.max(
        0,
        tabs.findIndex((t) => t.classList.contains('active'))
      );
      const nextTab = tabs[(curIdx + delta + tabs.length) % tabs.length];
      nextTab.click();
      this.setFocus(nextTab);
      return;
    }

    if (context.id === 'menu-map') {
      const tabs = Array.from(
        document.querySelectorAll<HTMLButtonElement>('#difficulty-tabs .diff-tab-btn')
      );
      if (tabs.length <= 1) return;
      const curIdx = Math.max(
        0,
        tabs.findIndex((t) => t.classList.contains('active'))
      );
      const nextTab = tabs[(curIdx + delta + tabs.length) % tabs.length];
      nextTab.click();
      this.setFocus(nextTab);
      return;
    }

    if (context.id === 'menu-leaderboard') {
      const tabs = [
        document.getElementById('btn-lb-tab-global') as HTMLButtonElement | null,
        document.getElementById('btn-lb-tab-track') as HTMLButtonElement | null,
      ].filter((t): t is HTMLButtonElement => Boolean(t));
      if (tabs.length <= 1) return;
      const curIdx = Math.max(
        0,
        tabs.findIndex((t) => t.classList.contains('active'))
      );
      const nextTab = tabs[(curIdx + delta + tabs.length) % tabs.length];
      nextTab.click();
      this.setFocus(nextTab);
    }
  }

  private setHintBarVisible(visible: boolean): void {
    if (!this.hintBarEl) return;
    this.hintBarEl.classList.toggle('hidden', !visible);
  }

  private updateHintBar(context: ActiveContext): void {
    if (!this.hintBarEl) return;
    this.setHintBarVisible(true);

    const isSlider =
      this.navActive &&
      this.focusedEl instanceof HTMLInputElement &&
      this.focusedEl.type === 'range';
    const isSelect = this.navActive && this.focusedEl instanceof HTMLSelectElement;
    const isScrollable = Boolean(
      context.scrollContainer &&
        context.scrollContainer.scrollHeight > context.scrollContainer.clientHeight + 8
    );

    this.hintAdjustEl?.classList.toggle('hidden', !isSlider);
    this.hintCycleEl?.classList.toggle('hidden', !isSelect);
    this.hintTabsEl?.classList.toggle('hidden', !context.hasTabs);
    this.hintScrollEl?.classList.toggle('hidden', !isScrollable);
  }
}
