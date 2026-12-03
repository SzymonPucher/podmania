import type { KeyBindingAction, KeyBindings } from '../types';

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
