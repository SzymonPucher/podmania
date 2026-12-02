import type { MapRecord, PodModificationId } from '../types';

const CONSENT_COOKIE_NAME = 'podmania_cookie_consent';
const DECLINE_SESSION_KEY = 'podmania_cookie_declined_session';
const ONE_YEAR_SEC = 31536000;

export type CookieConsentStatus = 'accepted' | 'declined' | 'unset';

const MOD_TO_CODE: Record<PodModificationId, string> = {
  none: '0',
  nitro: 'n',
  cooled: 'c',
  flying: 'f',
};

const CODE_TO_MOD: Record<string, PodModificationId> = {
  '0': 'none',
  n: 'nitro',
  c: 'cooled',
  f: 'flying',
};

function shortUserHash(userId: string): string {
  let h = 2166136261;
  for (let i = 0; i < userId.length; i++) {
    h ^= userId.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

function getScopePrefix(userId: string | null): string {
  const scope = userId ? `u${shortUserHash(userId)}` : 'g';
  return `pm_r_${scope}_`;
}

export function setCookie(name: string, value: string, maxAgeSec = ONE_YEAR_SEC): void {
  try {
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; Max-Age=${maxAgeSec}; Path=/; SameSite=Lax${secure}`;
  } catch {
    // Ignore cookie write errors in restricted environments
  }
}

export function getAllCookies(): Record<string, string> {
  const result: Record<string, string> = {};
  try {
    const raw = document.cookie;
    if (!raw) return result;
    for (const part of raw.split(';')) {
      const idx = part.indexOf('=');
      if (idx <= 0) continue;
      const key = decodeURIComponent(part.slice(0, idx).trim());
      const val = decodeURIComponent(part.slice(idx + 1).trim());
      result[key] = val;
    }
  } catch {
    // Ignore malformed cookie strings
  }
  return result;
}

export function getCookieConsent(): CookieConsentStatus {
  const cookies = getAllCookies();
  if (cookies[CONSENT_COOKIE_NAME] === 'accepted') {
    return 'accepted';
  }
  try {
    if (window.sessionStorage.getItem(DECLINE_SESSION_KEY) === '1') {
      return 'declined';
    }
  } catch {
    // Ignore sessionStorage errors
  }
  return 'unset';
}

export function setCookieConsentAccepted(): void {
  setCookie(CONSENT_COOKIE_NAME, 'accepted', ONE_YEAR_SEC);
  try {
    window.sessionStorage.removeItem(DECLINE_SESSION_KEY);
  } catch {
    // Ignore sessionStorage errors
  }
}

export function setCookieConsentDeclined(): void {
  try {
    window.sessionStorage.setItem(DECLINE_SESSION_KEY, '1');
  } catch {
    // Ignore sessionStorage errors
  }
}

function serializeMapRecord(record: MapRecord): string | null {
  if (record.bestTimeMs === null || !Number.isFinite(record.bestTimeMs)) {
    return null;
  }
  const timePart = String(Math.round(record.bestTimeMs));
  const achievedPart = String(Math.round(record.achievedAt));
  const modPart = MOD_TO_CODE[record.modification] ?? '0';
  return `${timePart}|${achievedPart}|${modPart}`;
}

function deserializeMapRecord(raw: string): MapRecord | null {
  const parts = raw.split('|');
  if (parts.length !== 3) return null;

  const bestTimeMs = Number(parts[0]);
  if (!Number.isFinite(bestTimeMs) || bestTimeMs <= 0) {
    return null;
  }

  const achievedAt = Number(parts[1]);
  if (!Number.isFinite(achievedAt) || achievedAt <= 0) {
    return null;
  }

  const modification = CODE_TO_MOD[parts[2]] ?? 'none';

  return {
    bestTimeMs: Math.round(bestTimeMs),
    achievedAt: Math.round(achievedAt),
    modification,
  };
}

export function saveMapRecordToCookie(
  userId: string | null,
  mapId: string,
  record: MapRecord
): void {
  const serialized = serializeMapRecord(record);
  if (!serialized) return;
  const key = `${getScopePrefix(userId)}${mapId}`;
  setCookie(key, serialized, ONE_YEAR_SEC);
}

export function loadAllMapRecordsFromCookies(
  userId: string | null
): Record<string, MapRecord> {
  const prefix = getScopePrefix(userId);
  const cookies = getAllCookies();
  const records: Record<string, MapRecord> = {};

  for (const [key, val] of Object.entries(cookies)) {
    if (!key.startsWith(prefix)) continue;
    const mapId = key.slice(prefix.length);
    if (!mapId) continue;
    const parsed = deserializeMapRecord(val);
    if (parsed) {
      records[mapId] = parsed;
    }
  }
  return records;
}

const AUDIO_PREFS_COOKIE_NAME = 'pm_audio';

export interface AudioPrefs {
  sfxVolume: number;
  musicVolume: number;
}

function clampUnit(v: number): number {
  return Math.max(0, Math.min(1, v));
}

/** Persists device-wide audio volumes as "sfxPct|musicPct" (e.g. "80|50"). */
export function saveAudioPrefsToCookie(prefs: AudioPrefs): void {
  const sfxPct = Math.round(clampUnit(prefs.sfxVolume) * 100);
  const musicPct = Math.round(clampUnit(prefs.musicVolume) * 100);
  setCookie(AUDIO_PREFS_COOKIE_NAME, `${sfxPct}|${musicPct}`, ONE_YEAR_SEC);
}

export function loadAudioPrefsFromCookie(): AudioPrefs | null {
  const raw = getAllCookies()[AUDIO_PREFS_COOKIE_NAME];
  if (!raw) return null;
  const parts = raw.split('|');
  if (parts.length !== 2) return null;
  const sfxPct = Number(parts[0]);
  const musicPct = Number(parts[1]);
  if (!Number.isFinite(sfxPct) || !Number.isFinite(musicPct)) return null;
  return {
    sfxVolume: clampUnit(sfxPct / 100),
    musicVolume: clampUnit(musicPct / 100),
  };
}
