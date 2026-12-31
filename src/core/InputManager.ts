import type {
  EngineThrustLevels,
  GamepadControlScheme,
  GamepadControlsState,
  InputSnapshot,
  KeyBindings,
  KeyboardControlSettings,
  TouchControlsState,
  TouchFingerState,
  VrInputState,
} from '../types';
import {
  cloneDefaultKeyBindings,
  cloneDefaultThrustLevels,
  DEFAULT_AVERAGE_THRUST,
  normalizeThrustLevels,
} from './KeyBindings';

/** Vertical slider calibration in normalized viewport Y (0 = top, 1 = bottom) */
export const TOUCH_SLIDER_TOP_FRAC = 0.18;
export const TOUCH_SLIDER_ZERO_FRAC = 0.80;
export const TOUCH_SLIDER_ZERO_DEADZONE = 0.02;
export const TOUCH_SLIDER_REV_FRAC = 0.92;
/** Top 20% of the slider rail snaps to 100% throttle for reliable landing */
export const TOUCH_SLIDER_FULL_FRAC =
  TOUCH_SLIDER_TOP_FRAC + (TOUCH_SLIDER_REV_FRAC - TOUCH_SLIDER_TOP_FRAC) * 0.2;

/** Portrait phone slider calibration: half the length, from middle of screen to bottom */
export const TOUCH_SLIDER_PORTRAIT_TOP_FRAC = 0.55;
export const TOUCH_SLIDER_PORTRAIT_ZERO_FRAC = 0.86;
export const TOUCH_SLIDER_PORTRAIT_ZERO_DEADZONE = 0.015;
export const TOUCH_SLIDER_PORTRAIT_REV_FRAC = 0.92;
export const TOUCH_SLIDER_PORTRAIT_FULL_FRAC =
  TOUCH_SLIDER_PORTRAIT_TOP_FRAC +
  (TOUCH_SLIDER_PORTRAIT_REV_FRAC - TOUCH_SLIDER_PORTRAIT_TOP_FRAC) * 0.2;

/** Horizontal middle-zone thresholds in normalized viewport X (0 = left, 1 = right) */
export const TOUCH_MID_LEFT_THRESHOLD = 0.28;
export const TOUCH_MID_RIGHT_THRESHOLD = 0.72;

/** Xbox / Standard Gamepad stick & trigger calibration */
export const GAMEPAD_STICK_DEADZONE = 0.14;
export const GAMEPAD_STICK_SATURATION = 0.92;
export const GAMEPAD_TRIGGER_DEADZONE = 0.05;
const GAMEPAD_BUTTON_A = 0; // A (Xbox) / Cross (PS) -> Ability in quest2 scheme
const GAMEPAD_BUTTON_X = 2; // X (Xbox) / Square (PS) -> Ability (Nitro / Coolant) in triggers/quest2 scheme
const GAMEPAD_BUTTON_L1 = 4; // LB / L1 (Left Bumper) -> Left Engine Reverse (-30%) in triggers scheme
const GAMEPAD_BUTTON_R1 = 5; // RB / R1 (Right Bumper) -> Ability (sticks) or Right Engine Reverse (triggers)
const GAMEPAD_BUTTON_L2 = 6; // LT / L2 (Left Trigger) -> Left Engine Forward (0..100%) in triggers scheme
const GAMEPAD_BUTTON_R2 = 7; // RT / R2 (Right Trigger) -> Right Engine Forward (0..100%) in triggers scheme
const GAMEPAD_BUTTON_VIEW = 8; // View / Back -> Respawn at Checkpoint
const GAMEPAD_BUTTON_MENU = 9; // Menu / Start -> Pause / Resume

function mapTriggerValueToThrottle(rawValue: number): number {
  if (rawValue <= GAMEPAD_TRIGGER_DEADZONE) {
    return 0;
  }
  return Math.min(1, (rawValue - GAMEPAD_TRIGGER_DEADZONE) / (1 - GAMEPAD_TRIGGER_DEADZONE));
}

function mapStickAxisToThrottle(rawAxisY: number): number {
  const up = -rawAxisY; // Standard Gamepad Y axis: -1 is UP (forward), +1 is DOWN (reverse)
  const mag = Math.abs(up);
  if (mag <= GAMEPAD_STICK_DEADZONE) {
    return 0;
  }
  const norm = Math.min(
    1,
    (mag - GAMEPAD_STICK_DEADZONE) /
      (GAMEPAD_STICK_SATURATION - GAMEPAD_STICK_DEADZONE)
  );
  return up > 0 ? norm : -0.3 * norm;
}

export interface InputCallbacks {
  onRespawn?: () => void;
  onRestart?: () => void;
  onEscape?: () => void;
  onToggleMute?: () => void;
  onToggleHud?: () => void;
  onAnyInteraction?: () => void;
}

function createEmptyFinger(): TouchFingerState {
  return {
    active: false,
    xNorm: 0,
    yNorm: TOUCH_SLIDER_ZERO_FRAC,
    clientX: 0,
    clientY: 0,
    throttle: 0,
    inMiddleZone: false,
  };
}

export class InputManager {
  private bindings: KeyBindings = cloneDefaultKeyBindings();
  private thrustLevels: EngineThrustLevels = cloneDefaultThrustLevels();
  private averageThrust: boolean = DEFAULT_AVERAGE_THRUST;
  private leftPowerMap: Record<string, number> = {};
  private rightPowerMap: Record<string, number> = {};
  private boundCodes = new Set<string>();
  private keyboardSuppressed = false;

  private leftStack: string[] = [];
  private rightStack: string[] = [];
  private spaceHeld = false;
  private callbacks: InputCallbacks;

  private touchElement: HTMLElement | null = null;
  private leftTouchId: number | null = null;
  private rightTouchId: number | null = null;
  private readonly touchState: TouchControlsState = {
    hasUsedTouch: false,
    left: createEmptyFinger(),
    right: createEmptyFinger(),
  };

  private activeGamepadIndex: number | null = null;
  private gamepadScheme: GamepadControlScheme = 'sticks';
  private prevGamepadMenuPressed = false;
  private prevGamepadViewPressed = false;
  private readonly gamepadState: GamepadControlsState = {
    connected: false,
    id: null,
    leftThrottle: 0,
    rightThrottle: 0,
    abilityHeld: false,
  };
  private readonly vrInputState: VrInputState = {
    active: false,
    leftThrottle: 0,
    rightThrottle: 0,
    abilityHeld: false,
  };

  private readonly handleKeyDownBound: (e: KeyboardEvent) => void;
  private readonly handleKeyUpBound: (e: KeyboardEvent) => void;
  private readonly handleBlurBound: () => void;
  private readonly handleVisibilityBound: () => void;
  private readonly handleTouchStartBound: (e: TouchEvent) => void;
  private readonly handleTouchMoveBound: (e: TouchEvent) => void;
  private readonly handleTouchEndBound: (e: TouchEvent) => void;
  private readonly handleContextMenuBound: (e: Event) => void;
  private readonly handleGamepadConnectedBound: (e: GamepadEvent) => void;
  private readonly handleGamepadDisconnectedBound: (e: GamepadEvent) => void;

  constructor(
    callbacks: InputCallbacks = {},
    initialControls?: KeyboardControlSettings | KeyBindings
  ) {
    this.callbacks = callbacks;
    if (initialControls && 'bindings' in initialControls) {
      this.thrustLevels = normalizeThrustLevels(initialControls.thrustLevels);
      this.averageThrust = Boolean(initialControls.averageThrust);
      this.rebuildBindingMaps(initialControls.bindings);
    } else {
      this.rebuildBindingMaps(
        (initialControls as KeyBindings | undefined) ?? cloneDefaultKeyBindings()
      );
    }
    this.handleKeyDownBound = this.handleKeyDown.bind(this);
    this.handleKeyUpBound = this.handleKeyUp.bind(this);
    this.handleBlurBound = this.clearAll.bind(this);
    this.handleVisibilityBound = () => {
      if (document.hidden) this.clearAll();
    };
    this.handleTouchStartBound = this.handleTouchStart.bind(this);
    this.handleTouchMoveBound = this.handleTouchMove.bind(this);
    this.handleTouchEndBound = this.handleTouchEnd.bind(this);
    this.handleContextMenuBound = (e: Event) => e.preventDefault();
    this.handleGamepadConnectedBound = this.handleGamepadConnected.bind(this);
    this.handleGamepadDisconnectedBound = this.handleGamepadDisconnected.bind(this);

    window.addEventListener('keydown', this.handleKeyDownBound);
    window.addEventListener('keyup', this.handleKeyUpBound);
    window.addEventListener('blur', this.handleBlurBound);
    document.addEventListener('visibilitychange', this.handleVisibilityBound);
    window.addEventListener('gamepadconnected', this.handleGamepadConnectedBound);
    window.addEventListener('gamepaddisconnected', this.handleGamepadDisconnectedBound);
  }

  public attachTouchElement(el: HTMLElement): void {
    this.detachTouchElement();
    this.touchElement = el;
    el.addEventListener('touchstart', this.handleTouchStartBound, { passive: false });
    el.addEventListener('touchmove', this.handleTouchMoveBound, { passive: false });
    el.addEventListener('touchend', this.handleTouchEndBound, { passive: false });
    el.addEventListener('touchcancel', this.handleTouchEndBound, { passive: false });
    el.addEventListener('contextmenu', this.handleContextMenuBound);
  }

  public detachTouchElement(): void {
    if (!this.touchElement) return;
    this.touchElement.removeEventListener('touchstart', this.handleTouchStartBound);
    this.touchElement.removeEventListener('touchmove', this.handleTouchMoveBound);
    this.touchElement.removeEventListener('touchend', this.handleTouchEndBound);
    this.touchElement.removeEventListener('touchcancel', this.handleTouchEndBound);
    this.touchElement.removeEventListener('contextmenu', this.handleContextMenuBound);
    this.touchElement = null;
  }

  public setCallbacks(callbacks: InputCallbacks): void {
    this.callbacks = callbacks;
  }

  public setKeyboardControls(settings: KeyboardControlSettings): void {
    this.thrustLevels = normalizeThrustLevels(settings.thrustLevels);
    this.averageThrust = Boolean(settings.averageThrust);
    this.rebuildBindingMaps(settings.bindings);
    this.leftStack.length = 0;
    this.rightStack.length = 0;
    this.spaceHeld = false;
  }

  public getKeyboardControls(): KeyboardControlSettings {
    return {
      bindings: { ...this.bindings },
      thrustLevels: [...this.thrustLevels] as EngineThrustLevels,
      averageThrust: this.averageThrust,
    };
  }

  public setKeyBindings(bindings: KeyBindings): void {
    this.rebuildBindingMaps(bindings);
    this.leftStack.length = 0;
    this.rightStack.length = 0;
    this.spaceHeld = false;
  }

  public getKeyBindings(): KeyBindings {
    return { ...this.bindings };
  }

  public setKeyboardSuppressed(suppressed: boolean): void {
    this.keyboardSuppressed = suppressed;
    if (suppressed) {
      this.leftStack.length = 0;
      this.rightStack.length = 0;
      this.spaceHeld = false;
    }
  }

  private rebuildBindingMaps(bindings: KeyBindings): void {
    this.bindings = { ...bindings };
    const [t0, t1, t2, t3] = this.thrustLevels;
    this.leftPowerMap = {
      [this.bindings.leftRev]: t0 / 100,
      [this.bindings.left30]: t1 / 100,
      [this.bindings.left70]: t2 / 100,
      [this.bindings.left100]: t3 / 100,
    };
    this.rightPowerMap = {
      [this.bindings.rightRev]: t0 / 100,
      [this.bindings.right30]: t1 / 100,
      [this.bindings.right70]: t2 / 100,
      [this.bindings.right100]: t3 / 100,
    };
    this.boundCodes = new Set<string>([
      ...Object.keys(this.leftPowerMap),
      ...Object.keys(this.rightPowerMap),
      this.bindings.ability,
      this.bindings.respawn,
      this.bindings.restart,
      this.bindings.mute,
      this.bindings.toggleHud,
      'Escape',
    ]);
  }

  public clearTouch(): void {
    this.leftTouchId = null;
    this.rightTouchId = null;
    this.resetFinger(this.touchState.left);
    this.resetFinger(this.touchState.right);
  }

  public setVrInput(state: VrInputState): void {
    this.vrInputState.active = state.active;
    this.vrInputState.leftThrottle = state.leftThrottle;
    this.vrInputState.rightThrottle = state.rightThrottle;
    this.vrInputState.abilityHeld = state.abilityHeld;
  }

  public clearAll(): void {
    this.leftStack.length = 0;
    this.rightStack.length = 0;
    this.spaceHeld = false;
    this.gamepadState.leftThrottle = 0;
    this.gamepadState.rightThrottle = 0;
    this.gamepadState.abilityHeld = false;
    this.vrInputState.active = false;
    this.vrInputState.leftThrottle = 0;
    this.vrInputState.rightThrottle = 0;
    this.vrInputState.abilityHeld = false;
    this.clearTouch();
  }

  public getTouchState(): TouchControlsState {
    return this.touchState;
  }

  public getGamepadState(): GamepadControlsState {
    return this.gamepadState;
  }

  public setGamepadScheme(scheme: GamepadControlScheme): void {
    this.gamepadScheme = scheme;
  }

  public getGamepadScheme(): GamepadControlScheme {
    return this.gamepadScheme;
  }

  public getActiveGamepad(): Gamepad | null {
    if (document.hidden) return null;
    return this.findActiveGamepad();
  }

  private computeKeyboardThrottle(
    stack: readonly string[],
    powerMap: Record<string, number>
  ): number | null {
    if (stack.length === 0) return null;
    if (!this.averageThrust || stack.length === 1) {
      const top = stack[stack.length - 1];
      return powerMap[top] ?? 0;
    }
    let sum = 0;
    for (let i = 0; i < stack.length; i++) {
      sum += powerMap[stack[i]] ?? 0;
    }
    return sum / stack.length;
  }

  public getSnapshot(): InputSnapshot {
    this.pollGamepad();

    const leftActiveCode =
      this.leftStack.length > 0 ? this.leftStack[this.leftStack.length - 1] : null;
    const rightActiveCode =
      this.rightStack.length > 0 ? this.rightStack[this.rightStack.length - 1] : null;

    const leftActiveCodes = this.averageThrust
      ? [...this.leftStack]
      : leftActiveCode !== null
        ? [leftActiveCode]
        : [];
    const rightActiveCodes = this.averageThrust
      ? [...this.rightStack]
      : rightActiveCode !== null
        ? [rightActiveCode]
        : [];

    const leftKeyboardThrottle = this.computeKeyboardThrottle(
      this.leftStack,
      this.leftPowerMap
    );
    const rightKeyboardThrottle = this.computeKeyboardThrottle(
      this.rightStack,
      this.rightPowerMap
    );

    const targetLeft = this.vrInputState.active
      ? this.vrInputState.leftThrottle
      : this.touchState.left.active
        ? this.touchState.left.throttle
        : leftKeyboardThrottle !== null
          ? leftKeyboardThrottle
          : this.gamepadState.connected
            ? this.gamepadState.leftThrottle
            : 0;
    const targetRight = this.vrInputState.active
      ? this.vrInputState.rightThrottle
      : this.touchState.right.active
        ? this.touchState.right.throttle
        : rightKeyboardThrottle !== null
          ? rightKeyboardThrottle
          : this.gamepadState.connected
            ? this.gamepadState.rightThrottle
            : 0;

    const touchModHeld =
      (this.touchState.left.active && this.touchState.left.inMiddleZone) ||
      (this.touchState.right.active && this.touchState.right.inMiddleZone);

    return {
      targetLeft,
      targetRight,
      leftActiveCode,
      rightActiveCode,
      leftActiveCodes,
      rightActiveCodes,
      spaceHeld:
        this.spaceHeld ||
        touchModHeld ||
        this.gamepadState.abilityHeld ||
        (this.vrInputState.active && this.vrInputState.abilityHeld),
      gamepadConnected: this.gamepadState.connected || this.vrInputState.active,
    };
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.handleKeyDownBound);
    window.removeEventListener('keyup', this.handleKeyUpBound);
    window.removeEventListener('blur', this.handleBlurBound);
    document.removeEventListener('visibilitychange', this.handleVisibilityBound);
    window.removeEventListener('gamepadconnected', this.handleGamepadConnectedBound);
    window.removeEventListener('gamepaddisconnected', this.handleGamepadDisconnectedBound);
    this.detachTouchElement();
  }

  private handleGamepadConnected(e: GamepadEvent): void {
    const gp = e.gamepad;
    if (gp.axes.length >= 4 && gp.buttons.length > GAMEPAD_BUTTON_R1) {
      this.activeGamepadIndex = gp.index;
      this.gamepadState.connected = true;
      this.gamepadState.id = gp.id;
    }
  }

  private handleGamepadDisconnected(e: GamepadEvent): void {
    if (e.gamepad.index === this.activeGamepadIndex) {
      this.activeGamepadIndex = null;
      this.resetGamepadState();
    }
  }

  private resetGamepadState(): void {
    this.gamepadState.connected = false;
    this.gamepadState.id = null;
    this.gamepadState.leftThrottle = 0;
    this.gamepadState.rightThrottle = 0;
    this.gamepadState.abilityHeld = false;
    this.prevGamepadMenuPressed = false;
    this.prevGamepadViewPressed = false;
  }

  private findActiveGamepad(): Gamepad | null {
    if (
      typeof navigator === 'undefined' ||
      typeof navigator.getGamepads !== 'function'
    ) {
      return null;
    }
    const pads = navigator.getGamepads();
    if (!pads) return null;

    let preferred: Gamepad | null = null;
    let fallback: Gamepad | null = null;

    for (let i = 0; i < pads.length; i++) {
      const gp = pads[i];
      if (!gp || !gp.connected) continue;
      if (gp.axes.length < 4 || gp.buttons.length <= GAMEPAD_BUTTON_R1) continue;

      if (this.activeGamepadIndex !== null && gp.index === this.activeGamepadIndex) {
        return gp;
      }

      const isXboxOrStandard =
        gp.mapping === 'standard' || /xbox|xinput|045e/i.test(gp.id);
      if (isXboxOrStandard && !preferred) {
        preferred = gp;
      }
      if (!fallback) {
        fallback = gp;
      }
    }

    const chosen = preferred ?? fallback;
    this.activeGamepadIndex = chosen ? chosen.index : null;
    return chosen;
  }

  private pollGamepad(): void {
    if (document.hidden) {
      this.gamepadState.leftThrottle = 0;
      this.gamepadState.rightThrottle = 0;
      this.gamepadState.abilityHeld = false;
      this.prevGamepadMenuPressed = false;
      this.prevGamepadViewPressed = false;
      return;
    }

    const gp = this.findActiveGamepad();
    if (!gp) {
      if (this.gamepadState.connected) {
        this.resetGamepadState();
      }
      return;
    }

    this.gamepadState.connected = true;
    this.gamepadState.id = gp.id;

    let leftThrottle = 0;
    let rightThrottle = 0;
    let abilityHeld = false;

    if (this.gamepadScheme === 'quest2') {
      // Meta Quest 2 / Oculus Touch fallback when polled as a standard gamepad:
      // Triggers (L2/R2) = forward thrust, Grips (L1/R1) = -30% reverse, Sticks = fallback, A or X = Nitro/Coolant
      const l1Btn = gp.buttons[GAMEPAD_BUTTON_L1];
      const r1Btn = gp.buttons[GAMEPAD_BUTTON_R1];
      const l2Btn = gp.buttons[GAMEPAD_BUTTON_L2];
      const r2Btn = gp.buttons[GAMEPAD_BUTTON_R2];
      const aBtn = gp.buttons[GAMEPAD_BUTTON_A];
      const xBtn = gp.buttons[GAMEPAD_BUTTON_X];

      const l1Pressed = Boolean(l1Btn && (l1Btn.pressed || l1Btn.value > 0.5));
      const r1Pressed = Boolean(r1Btn && (r1Btn.pressed || r1Btn.value > 0.5));
      const l2Throttle = mapTriggerValueToThrottle(l2Btn ? l2Btn.value : 0);
      const r2Throttle = mapTriggerValueToThrottle(r2Btn ? r2Btn.value : 0);

      leftThrottle = l1Pressed
        ? -0.3
        : l2Throttle > 0
          ? l2Throttle
          : mapStickAxisToThrottle(gp.axes[1] ?? 0);
      rightThrottle = r1Pressed
        ? -0.3
        : r2Throttle > 0
          ? r2Throttle
          : mapStickAxisToThrottle(gp.axes[3] ?? 0);
      abilityHeld = Boolean(
        (aBtn && (aBtn.pressed || aBtn.value > 0.5)) ||
          (xBtn && (xBtn.pressed || xBtn.value > 0.5))
      );
    } else if (this.gamepadScheme === 'triggers') {
      // L2/R2 analog triggers control forward thrust; L1/R1 override with 30% reverse; X activates Nitro/Coolant
      const l1Btn = gp.buttons[GAMEPAD_BUTTON_L1];
      const r1Btn = gp.buttons[GAMEPAD_BUTTON_R1];
      const l2Btn = gp.buttons[GAMEPAD_BUTTON_L2];
      const r2Btn = gp.buttons[GAMEPAD_BUTTON_R2];
      const xBtn = gp.buttons[GAMEPAD_BUTTON_X];

      const l1Pressed = Boolean(l1Btn && (l1Btn.pressed || l1Btn.value > 0.5));
      const r1Pressed = Boolean(r1Btn && (r1Btn.pressed || r1Btn.value > 0.5));

      leftThrottle = l1Pressed ? -0.3 : mapTriggerValueToThrottle(l2Btn ? l2Btn.value : 0);
      rightThrottle = r1Pressed ? -0.3 : mapTriggerValueToThrottle(r2Btn ? r2Btn.value : 0);
      abilityHeld = Boolean(xBtn && (xBtn.pressed || xBtn.value > 0.5));
    } else {
      // Left stick Y (axes[1]) controls Left Engine; Right stick Y (axes[3]) controls Right Engine
      leftThrottle = mapStickAxisToThrottle(gp.axes[1] ?? 0);
      rightThrottle = mapStickAxisToThrottle(gp.axes[3] ?? 0);

      // R1 / RB (buttons[5]) activates Nitro or Engine Coolant if equipped
      const r1Btn = gp.buttons[GAMEPAD_BUTTON_R1];
      abilityHeld = Boolean(r1Btn && (r1Btn.pressed || r1Btn.value > 0.5));
    }

    this.gamepadState.leftThrottle = leftThrottle;
    this.gamepadState.rightThrottle = rightThrottle;
    this.gamepadState.abilityHeld = abilityHeld;

    if (leftThrottle !== 0 || rightThrottle !== 0 || abilityHeld) {
      this.callbacks.onAnyInteraction?.();
    }

    // Edge-triggered utility buttons: Menu/Start (Pause) and View/Back (Respawn CP)
    const menuBtn = gp.buttons[GAMEPAD_BUTTON_MENU];
    const menuPressed = Boolean(menuBtn && (menuBtn.pressed || menuBtn.value > 0.5));
    if (menuPressed && !this.prevGamepadMenuPressed) {
      this.callbacks.onAnyInteraction?.();
      this.callbacks.onEscape?.();
    }
    this.prevGamepadMenuPressed = menuPressed;

    const viewBtn = gp.buttons[GAMEPAD_BUTTON_VIEW];
    const viewPressed = Boolean(viewBtn && (viewBtn.pressed || viewBtn.value > 0.5));
    if (viewPressed && !this.prevGamepadViewPressed) {
      this.callbacks.onAnyInteraction?.();
      this.callbacks.onRespawn?.();
    }
    this.prevGamepadViewPressed = viewPressed;
  }

  private handleTouchStart(e: TouchEvent): void {
    const target = e.target as HTMLElement | null;
    if (target && target.closest('button, a, input, [data-touch-ignore]')) {
      return;
    }

    e.preventDefault();
    this.touchState.hasUsedTouch = true;
    this.callbacks.onAnyInteraction?.();

    const rect = this.touchElement?.getBoundingClientRect();
    const left = rect ? rect.left : 0;
    const width = Math.max(1, rect && rect.width > 0 ? rect.width : window.innerWidth);
    const midX = left + width * 0.5;

    for (let i = 0; i < e.changedTouches.length; i++) {
      const touch = e.changedTouches[i];
      if (touch.clientX < midX) {
        if (this.leftTouchId === null) {
          this.leftTouchId = touch.identifier;
          this.updateFingerFromTouch('left', touch);
        }
      } else {
        if (this.rightTouchId === null) {
          this.rightTouchId = touch.identifier;
          this.updateFingerFromTouch('right', touch);
        }
      }
    }
  }

  private handleTouchMove(e: TouchEvent): void {
    if (this.leftTouchId === null && this.rightTouchId === null) {
      return;
    }

    e.preventDefault();

    for (let i = 0; i < e.changedTouches.length; i++) {
      const touch = e.changedTouches[i];
      if (touch.identifier === this.leftTouchId) {
        this.updateFingerFromTouch('left', touch);
      } else if (touch.identifier === this.rightTouchId) {
        this.updateFingerFromTouch('right', touch);
      }
    }
  }

  private handleTouchEnd(e: TouchEvent): void {
    if (this.leftTouchId === null && this.rightTouchId === null) {
      return;
    }

    e.preventDefault();

    for (let i = 0; i < e.changedTouches.length; i++) {
      const touch = e.changedTouches[i];
      if (touch.identifier === this.leftTouchId) {
        this.leftTouchId = null;
        this.resetFinger(this.touchState.left);
      } else if (touch.identifier === this.rightTouchId) {
        this.rightTouchId = null;
        this.resetFinger(this.touchState.right);
      }
    }
  }

  private updateFingerFromTouch(side: 'left' | 'right', touch: Touch): void {
    const rect = this.touchElement?.getBoundingClientRect();
    const left = rect ? rect.left : 0;
    const top = rect ? rect.top : 0;
    const width = Math.max(1, rect && rect.width > 0 ? rect.width : window.innerWidth);
    const height = Math.max(1, rect && rect.height > 0 ? rect.height : window.innerHeight);
    const localX = touch.clientX - left;
    const localY = touch.clientY - top;
    const xNorm = Math.max(0, Math.min(1, localX / width));
    const yNorm = Math.max(0, Math.min(1, localY / height));

    const finger = side === 'left' ? this.touchState.left : this.touchState.right;
    finger.active = true;
    finger.clientX = localX;
    finger.clientY = localY;
    finger.xNorm = xNorm;
    finger.yNorm = yNorm;
    finger.throttle = this.computeThrottleFromY(yNorm);
    finger.inMiddleZone =
      side === 'left'
        ? xNorm >= TOUCH_MID_LEFT_THRESHOLD
        : xNorm <= TOUCH_MID_RIGHT_THRESHOLD;
  }

  private computeThrottleFromY(yNorm: number): number {
    const isPortraitPhone =
      window.innerHeight > window.innerWidth && window.innerWidth <= 900;
    const fullFrac = isPortraitPhone
      ? TOUCH_SLIDER_PORTRAIT_FULL_FRAC
      : TOUCH_SLIDER_FULL_FRAC;
    const zeroFrac = isPortraitPhone
      ? TOUCH_SLIDER_PORTRAIT_ZERO_FRAC
      : TOUCH_SLIDER_ZERO_FRAC;
    const zeroDeadzone = isPortraitPhone
      ? TOUCH_SLIDER_PORTRAIT_ZERO_DEADZONE
      : TOUCH_SLIDER_ZERO_DEADZONE;
    const revFrac = isPortraitPhone
      ? TOUCH_SLIDER_PORTRAIT_REV_FRAC
      : TOUCH_SLIDER_REV_FRAC;

    const zeroTop = zeroFrac - zeroDeadzone;
    const zeroBottom = zeroFrac + zeroDeadzone;

    if (yNorm <= fullFrac) {
      return 1.0;
    }
    if (yNorm < zeroTop) {
      return (zeroTop - yNorm) / (zeroTop - fullFrac);
    }
    if (yNorm <= zeroBottom) {
      return 0;
    }
    if (yNorm >= revFrac) {
      return -0.3;
    }
    return -0.3 * ((yNorm - zeroBottom) / (revFrac - zeroBottom));
  }

  private resetFinger(finger: TouchFingerState): void {
    finger.active = false;
    finger.throttle = 0;
    finger.inMiddleZone = false;
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (this.keyboardSuppressed) {
      return;
    }

    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
      return;
    }

    if (this.boundCodes.has(e.code)) {
      e.preventDefault();
    }

    this.callbacks.onAnyInteraction?.();

    if (e.repeat) {
      return;
    }

    if (e.code in this.leftPowerMap) {
      this.pushToStack(this.leftStack, e.code);
      return;
    }
    if (e.code in this.rightPowerMap) {
      this.pushToStack(this.rightStack, e.code);
      return;
    }

    if (e.code === this.bindings.ability) {
      this.spaceHeld = true;
      return;
    }

    if (e.code === 'Escape') {
      this.callbacks.onEscape?.();
      return;
    }

    if (e.code === this.bindings.respawn) {
      this.callbacks.onRespawn?.();
    } else if (e.code === this.bindings.restart) {
      this.callbacks.onRestart?.();
    } else if (e.code === this.bindings.mute) {
      this.callbacks.onToggleMute?.();
    } else if (
      e.code === this.bindings.toggleHud &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey
    ) {
      this.callbacks.onToggleHud?.();
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    if (e.code in this.leftPowerMap) {
      this.removeFromStack(this.leftStack, e.code);
      return;
    }
    if (e.code in this.rightPowerMap) {
      this.removeFromStack(this.rightStack, e.code);
      return;
    }
    if (e.code === this.bindings.ability) {
      this.spaceHeld = false;
    }
  }

  private pushToStack(stack: string[], code: string): void {
    this.removeFromStack(stack, code);
    stack.push(code);
  }

  private removeFromStack(stack: string[], code: string): void {
    const idx = stack.indexOf(code);
    if (idx !== -1) {
      stack.splice(idx, 1);
    }
  }
}
