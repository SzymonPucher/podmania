import type {
  EngineThrustLevels,
  KeyBindingAction,
  KeyBindings,
  KeyboardControlSettings,
} from '../types';

export const THRUST_MIN_PCT = -30;
export const THRUST_MAX_PCT = 100;
/** At least one thrust slot must be strictly above 80% (integer step 1% => >= 81%). */
export const THRUST_MIN_TOP_PCT = 81;

export const DEFAULT_THRUST_LEVELS: Readonly<EngineThrustLevels> = [-30, 30, 70, 100];
export const DEFAULT_AVERAGE_THRUST = false;

export type ThrustSlotIndex = 0 | 1 | 2 | 3;

export interface EngineThrustSlotMeta {
  slotIndex: ThrustSlotIndex;
  leftAction: KeyBindingAction;
  rightAction: KeyBindingAction;
}

/** Ordered highest-to-lowest for Options UI display (slot 3 down to slot 0). */
export const ENGINE_THRUST_SLOT_PAIRS: readonly EngineThrustSlotMeta[] = [
  { slotIndex: 3, leftAction: 'left100', rightAction: 'right100' },
  { slotIndex: 2, leftAction: 'left70', rightAction: 'right70' },
  { slotIndex: 1, leftAction: 'left30', rightAction: 'right30' },
  { slotIndex: 0, leftAction: 'leftRev', rightAction: 'rightRev' },
];

const ACTION_TO_THRUST_SLOT: Partial<Record<KeyBindingAction, ThrustSlotIndex>> = {
  leftRev: 0,
  rightRev: 0,
  left30: 1,
  right30: 1,
  left70: 2,
  right70: 2,
  left100: 3,
  right100: 3,
};

export function getThrustSlotIndexForAction(
  action: KeyBindingAction
): ThrustSlotIndex | null {
  return ACTION_TO_THRUST_SLOT[action] ?? null;
}

export function getThrustSlotBounds(slotIndex: ThrustSlotIndex): {
  min: number;
  max: number;
} {
  const min =
    slotIndex === 3
      ? Math.max(THRUST_MIN_TOP_PCT, THRUST_MIN_PCT + 3)
      : THRUST_MIN_PCT + slotIndex;
  const max = THRUST_MAX_PCT - (3 - slotIndex);
  return { min, max };
}

export function cloneDefaultThrustLevels(): EngineThrustLevels {
  return [
    DEFAULT_THRUST_LEVELS[0],
    DEFAULT_THRUST_LEVELS[1],
    DEFAULT_THRUST_LEVELS[2],
    DEFAULT_THRUST_LEVELS[3],
  ];
}

export function areThrustLevelsDefault(levels: readonly number[]): boolean {
  if (levels.length !== 4) return false;
  for (let i = 0; i < 4; i++) {
    if (levels[i] !== DEFAULT_THRUST_LEVELS[i]) return false;
  }
  return true;
}

function clampInt(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

/**
 * Sanitizes any 4-element thrust array into valid integer percentages in [-30, 100],
 * strictly increasing (slot0 < slot1 < slot2 < slot3) with slot3 >= 81.
 */
export function normalizeThrustLevels(raw: unknown): EngineThrustLevels {
  if (!Array.isArray(raw) || raw.length !== 4) {
    return cloneDefaultThrustLevels();
  }
  const parsed: number[] = [];
  for (let i = 0; i < 4; i++) {
    const n = Number(raw[i]);
    if (!Number.isFinite(n)) {
      return cloneDefaultThrustLevels();
    }
    parsed.push(Math.round(n));
  }

  const v0 = clampInt(parsed[0], THRUST_MIN_PCT, THRUST_MAX_PCT - 3);
  const v1 = clampInt(parsed[1], v0 + 1, THRUST_MAX_PCT - 2);
  const v2 = clampInt(parsed[2], v1 + 1, THRUST_MAX_PCT - 1);
  const v3 = clampInt(parsed[3], Math.max(THRUST_MIN_TOP_PCT, v2 + 1), THRUST_MAX_PCT);
  return [v0, v1, v2, v3];
}

/**
 * Updates a single thrust slot to `targetValue` (clamped to feasible bounds) and
 * nudges adjacent slots just enough to preserve strict increase and slot3 >= 81.
 */
export function updateThrustLevel(
  current: readonly number[],
  slotIndex: ThrustSlotIndex,
  targetValue: number
): EngineThrustLevels {
  const next = normalizeThrustLevels(current);
  if (!Number.isFinite(targetValue)) return next;

  const { min, max } = getThrustSlotBounds(slotIndex);
  next[slotIndex] = clampInt(targetValue, min, max);

  for (let j = slotIndex + 1; j < 4; j++) {
    if (next[j] <= next[j - 1]) {
      next[j] = next[j - 1] + 1;
    }
  }
  for (let j = slotIndex - 1; j >= 0; j--) {
    if (next[j] >= next[j + 1]) {
      next[j] = next[j + 1] - 1;
    }
  }

  return normalizeThrustLevels(next);
}

export function cloneDefaultKeyboardControls(): KeyboardControlSettings {
  return {
    bindings: cloneDefaultKeyBindings(),
    thrustLevels: cloneDefaultThrustLevels(),
    averageThrust: DEFAULT_AVERAGE_THRUST,
  };
}

export function areKeyboardControlsDefault(
  settings: KeyboardControlSettings
): boolean {
  return (
    areKeyBindingsDefault(settings.bindings) &&
    areThrustLevelsDefault(settings.thrustLevels) &&
    settings.averageThrust === DEFAULT_AVERAGE_THRUST
  );
}

export const DEFAULT_KEY_BINDINGS: Readonly<KeyBindings> = {
  leftRev: 'KeyA',
  left30: 'KeyS',
  left70: 'KeyD',
  left100: 'KeyF',
  right100: 'KeyK',
  right70: 'KeyL',
  right30: 'Semicolon',
  rightRev: 'Quote',
  ability: 'Space',
  respawn: 'Backspace',
  restart: 'KeyR',
  mute: 'KeyM',
  toggleHud: 'KeyH',
};

export interface KeyBindingActionMeta {
  action: KeyBindingAction;
  label: string;
  group: 'left' | 'right' | 'utility';
}

export const KEY_BINDING_META: readonly KeyBindingActionMeta[] = [
  { action: 'left100', label: '100% Thrust', group: 'left' },
  { action: 'left70', label: '70% Thrust', group: 'left' },
  { action: 'left30', label: '30% Thrust', group: 'left' },
  { action: 'leftRev', label: 'Reverse (-30%)', group: 'left' },
  { action: 'right100', label: '100% Thrust', group: 'right' },
  { action: 'right70', label: '70% Thrust', group: 'right' },
  { action: 'right30', label: '30% Thrust', group: 'right' },
  { action: 'rightRev', label: 'Reverse (-30%)', group: 'right' },
  { action: 'ability', label: 'Nitro / Coolant', group: 'utility' },
  { action: 'respawn', label: 'Last Checkpoint', group: 'utility' },
  { action: 'restart', label: 'Restart Run', group: 'utility' },
  { action: 'toggleHud', label: 'Minimal HUD', group: 'utility' },
  { action: 'mute', label: 'Toggle Mute', group: 'utility' },
];

export const ALL_KEY_BINDING_ACTIONS: readonly KeyBindingAction[] = KEY_BINDING_META.map(
  (m) => m.action
);

const VALID_ACTIONS = new Set<string>(ALL_KEY_BINDING_ACTIONS);

const DISALLOWED_CODES = new Set<string>([
  'Escape',
  'MetaLeft',
  'MetaRight',
  'OSLeft',
  'OSRight',
  'ContextMenu',
  'Unidentified',
  '',
]);

export function isRemappableKeyCode(code: string): boolean {
  return typeof code === 'string' && code.length > 0 && !DISALLOWED_CODES.has(code);
}

export function isKeyBindingAction(value: string): value is KeyBindingAction {
  return VALID_ACTIONS.has(value);
}

export function cloneDefaultKeyBindings(): KeyBindings {
  return { ...DEFAULT_KEY_BINDINGS };
}

export function areKeyBindingsDefault(bindings: KeyBindings): boolean {
  for (const action of ALL_KEY_BINDING_ACTIONS) {
    if (bindings[action] !== DEFAULT_KEY_BINDINGS[action]) {
      return false;
    }
  }
  return true;
}

/**
 * Normalizes a partial keybinding map onto defaults and guarantees unique key codes
 * across all actions.
 */
export function normalizeKeyBindings(
  partial: Partial<Record<string, unknown>> | null | undefined
): KeyBindings {
  const result = cloneDefaultKeyBindings();
  if (!partial) return result;

  for (const action of ALL_KEY_BINDING_ACTIONS) {
    const raw = partial[action];
    if (typeof raw !== 'string' || !isRemappableKeyCode(raw)) continue;
    const prevCode = result[action];
    if (prevCode === raw) continue;

    // If another action currently holds `raw`, swap them to keep all actions unique
    for (const other of ALL_KEY_BINDING_ACTIONS) {
      if (other !== action && result[other] === raw) {
        result[other] = prevCode;
        break;
      }
    }
    result[action] = raw;
  }

  return result;
}

/**
 * Returns a new KeyBindings with `action` assigned to `newCode`, swapping with
 * any conflicting action if `newCode` is already in use.
 */
export function reassignKeyBinding(
  current: KeyBindings,
  action: KeyBindingAction,
  newCode: string
): KeyBindings {
  if (!isRemappableKeyCode(newCode)) return { ...current };
  const next: KeyBindings = { ...current };
  const oldCode = next[action];
  if (oldCode === newCode) return next;

  for (const other of ALL_KEY_BINDING_ACTIONS) {
    if (other !== action && next[other] === newCode) {
      next[other] = oldCode;
      break;
    }
  }
  next[action] = newCode;
  return next;
}

const SYMBOL_MAP: Record<string, string> = {
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
  Backslash: '\\',
  BracketLeft: '[',
  BracketRight: ']',
  Minus: '-',
  Equal: '=',
  Backquote: '`',
  IntlBackslash: '\\',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  NumpadAdd: 'Num+',
  NumpadSubtract: 'Num-',
  NumpadMultiply: 'Num*',
  NumpadDivide: 'Num/',
  NumpadDecimal: 'Num.',
  NumpadEnter: 'Num↵',
};

const COMPACT_SPECIAL_MAP: Record<string, string> = {
  Space: 'Spc',
  Backspace: 'Bksp',
  Enter: 'Ent',
  Tab: 'Tab',
  CapsLock: 'Caps',
  ShiftLeft: 'LShf',
  ShiftRight: 'RShf',
  ControlLeft: 'LCtl',
  ControlRight: 'RCtl',
  AltLeft: 'LAlt',
  AltRight: 'RAlt',
  Delete: 'Del',
  Insert: 'Ins',
  PageUp: 'PgUp',
  PageDown: 'PgDn',
  Home: 'Home',
  End: 'End',
};

const FULL_SPECIAL_MAP: Record<string, string> = {
  Space: 'Space',
  Backspace: 'Backspace',
  Enter: 'Enter',
  Tab: 'Tab',
  CapsLock: 'Caps',
  ShiftLeft: 'L-Shift',
  ShiftRight: 'R-Shift',
  ControlLeft: 'L-Ctrl',
  ControlRight: 'R-Ctrl',
  AltLeft: 'L-Alt',
  AltRight: 'R-Alt',
  Delete: 'Delete',
  Insert: 'Insert',
  PageUp: 'PgUp',
  PageDown: 'PgDn',
  Home: 'Home',
  End: 'End',
};

/** Formats a KeyboardEvent.code into a clean human-readable label. */
export function formatKeyCode(code: string, compact = false): string {
  if (code in SYMBOL_MAP) return SYMBOL_MAP[code];
  if (compact && code in COMPACT_SPECIAL_MAP) return COMPACT_SPECIAL_MAP[code];
  if (!compact && code in FULL_SPECIAL_MAP) return FULL_SPECIAL_MAP[code];

  if (code.startsWith('Key') && code.length === 4) {
    return code.slice(3);
  }
  if (code.startsWith('Digit') && code.length === 6) {
    return code.slice(5);
  }
  if (code.startsWith('Numpad') && code.length === 7) {
    return `N${code.slice(6)}`;
  }
  return compact && code.length > 5 ? code.slice(0, 5) : code;
}
