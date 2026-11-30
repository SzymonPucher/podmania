import type { MapRecord, MedalTier } from '../types';

const CONSENT_COOKIE_NAME = 'podmania_cookie_consent';
const DECLINE_SESSION_KEY = 'podmania_cookie_declined_session';
const ONE_YEAR_SEC = 31536000;

export type CookieConsentStatus = 'accepted' | 'declined' | 'unset';

const MEDAL_TO_CODE: Record<MedalTier, string> = {
  none: 'n',
  bronze: 'b',
  silver: 's',
  gold: 'g',
};

const CODE_TO_MEDAL: Record<string, MedalTier> = {
  n: 'none',
  b: 'bronze',
  s: 'silver',
  g: 'gold',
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
  return `pm_s_${scope}_`;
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

function serializeMapRecord(record: MapRecord): string {
  const timePart = record.bestTimeMs !== null ? String(Math.round(record.bestTimeMs)) : '';
  const scorePart = String(Math.round(record.bestScore));
  const medalPart = MEDAL_TO_CODE[record.bestMedal] ?? 'n';
  const splitsPart = (record.checkpointSplitsMs ?? []).map((s) => Math.round(s)).join(',');
  return `${timePart}|${scorePart}|${medalPart}|${splitsPart}`;
}

function deserializeMapRecord(raw: string): MapRecord | null {
  const parts = raw.split('|');
  if (parts.length < 3) return null;

  const timeStr = parts[0];
  const bestTimeMs = timeStr === '' ? null : Number(timeStr);
  if (bestTimeMs !== null && (!Number.isFinite(bestTimeMs) || bestTimeMs < 0)) {
    return null;
  }

  const bestScore = Number(parts[1]);
  if (!Number.isFinite(bestScore) || bestScore < 0) return null;

  const bestMedal = CODE_TO_MEDAL[parts[2]] ?? 'none';
  const splitsRaw = parts[3] ?? '';
  const checkpointSplitsMs = splitsRaw
    ? splitsRaw
        .split(',')
        .map((n) => Number(n))
        .filter((n) => Number.isFinite(n) && n >= 0)
    : [];

  return {
    bestTimeMs,
    bestScore,
    bestMedal,
    checkpointSplitsMs,
  };
}

export function saveMapRecordToCookie(
  userId: string | null,
  mapId: string,
  record: MapRecord
): void {
  const key = `${getScopePrefix(userId)}${mapId}`;
  setCookie(key, serializeMapRecord(record), ONE_YEAR_SEC);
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
