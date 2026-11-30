import {
  getCookieConsent,
  loadAllMapRecordsFromCookies,
  saveMapRecordToCookie,
  setCookieConsentAccepted,
  setCookieConsentDeclined,
  type CookieConsentStatus,
} from './CookieStorage';
import type {
  MapDefinition,
  MapRecord,
  MedalTier,
  PodModificationId,
  SaveData,
} from '../types';

const VALID_MODS = new Set<PodModificationId>(['none', 'nitro', 'cooled', 'flying']);

const STORAGE_KEY = 'podmania_save_v1';

function getStorageKey(userId: string | null): string {
  return userId ? `${STORAGE_KEY}_${userId}` : STORAGE_KEY;
}

const MEDAL_RANK: Record<MedalTier, number> = {
  none: 0,
  bronze: 1,
  silver: 2,
  gold: 3,
};

export function compareMedals(a: MedalTier, b: MedalTier): number {
  return MEDAL_RANK[a] - MEDAL_RANK[b];
}

export class StorageManager {
  private activeUserId: string | null = null;
  private data: SaveData;

  constructor(userId: string | null = null) {
    this.activeUserId = userId;
    this.data = this.load(getStorageKey(userId));
    this.mergeCookiesIfAccepted();
  }

  public getCookieConsentStatus(): CookieConsentStatus {
    return getCookieConsent();
  }

  public acceptCookies(): void {
    setCookieConsentAccepted();
    this.mergeCookiesIfAccepted();
    this.saveAllMapsToCookies();
  }

  public declineCookies(): void {
    setCookieConsentDeclined();
  }

  public setActiveUser(userId: string | null): void {
    if (this.activeUserId === userId) return;
    const prevGuestMaps = this.activeUserId === null ? this.data.maps : null;
    this.activeUserId = userId;
    this.data = this.load(getStorageKey(userId));
    this.mergeCookiesIfAccepted();

    // Merge any guest records into the signed-in account so local scores aren't lost on login
    if (userId && prevGuestMaps && this.mergeMapRecords(this.data.maps, prevGuestMaps)) {
      this.save();
      if (getCookieConsent() === 'accepted') {
        this.saveAllMapsToCookies();
      }
    }
  }

  private mergeCookiesIfAccepted(): void {
    if (getCookieConsent() !== 'accepted') return;
    const cookieMaps = loadAllMapRecordsFromCookies(this.activeUserId);
    if (this.mergeMapRecords(this.data.maps, cookieMaps)) {
      this.save();
    }
  }

  private saveAllMapsToCookies(): void {
    for (const [mapId, record] of Object.entries(this.data.maps)) {
      saveMapRecordToCookie(this.activeUserId, mapId, record);
    }
  }

  private mergeMapRecords(
    target: Record<string, MapRecord>,
    source: Record<string, MapRecord>
  ): boolean {
    let changed = false;
    for (const [mapId, src] of Object.entries(source)) {
      const existing = target[mapId];
      if (!existing) {
        target[mapId] = { ...src };
        changed = true;
        continue;
      }
      const srcFaster =
        src.bestTimeMs !== null &&
        (existing.bestTimeMs === null || src.bestTimeMs < existing.bestTimeMs);
      const betterScore = Math.max(existing.bestScore, src.bestScore);
      const betterMedal =
        compareMedals(src.bestMedal, existing.bestMedal) > 0
          ? src.bestMedal
          : existing.bestMedal;
      if (
        srcFaster ||
        betterScore !== existing.bestScore ||
        betterMedal !== existing.bestMedal
      ) {
        target[mapId] = {
          bestTimeMs: srcFaster ? src.bestTimeMs : existing.bestTimeMs,
          bestScore: betterScore,
          bestMedal: betterMedal,
          checkpointSplitsMs: srcFaster
            ? [...(src.checkpointSplitsMs ?? [])]
            : existing.checkpointSplitsMs,
        };
        changed = true;
      }
    }
    return changed;
  }

  public getTotalBestScore(): number {
    let total = 0;
    for (const record of Object.values(this.data.maps)) {
      if (typeof record.bestScore === 'number' && Number.isFinite(record.bestScore)) {
        total += record.bestScore;
      }
    }
    return total;
  }

  public getMapRecord(mapId: string): MapRecord {
    return (
      this.data.maps[mapId] ?? {
        bestTimeMs: null,
        bestScore: 0,
        bestMedal: 'none',
        checkpointSplitsMs: [],
      }
    );
  }

  public isMapUnlocked(map: MapDefinition): boolean {
    if (!map.unlockRequirement) return true;
    const reqRecord = this.getMapRecord(map.unlockRequirement.mapId);
    return compareMedals(reqRecord.bestMedal, map.unlockRequirement.minMedal) >= 0;
  }

  public recordRun(
    mapId: string,
    timeMs: number,
    score: number,
    medal: MedalTier,
    splitsMs: number[]
  ): { isNewPB: boolean; prevBestMedal: MedalTier } {
    const existing = this.getMapRecord(mapId);
    const prevBestMedal = existing.bestMedal;
    const isNewPB = existing.bestTimeMs === null || timeMs < existing.bestTimeMs;

    const updated: MapRecord = {
      bestTimeMs: isNewPB ? timeMs : existing.bestTimeMs,
      bestScore: Math.max(existing.bestScore, score),
      bestMedal: compareMedals(medal, existing.bestMedal) > 0 ? medal : existing.bestMedal,
      checkpointSplitsMs: isNewPB ? [...splitsMs] : existing.checkpointSplitsMs,
    };

    this.data.maps[mapId] = updated;
    this.save();
    if (getCookieConsent() === 'accepted') {
      saveMapRecordToCookie(this.activeUserId, mapId, updated);
    }
    return { isNewPB, prevBestMedal };
  }

  public getSelectedModification(): PodModificationId {
    const mod = this.data.selectedModification;
    return mod && VALID_MODS.has(mod) ? mod : 'none';
  }

  public setSelectedModification(mod: PodModificationId): void {
    this.data.selectedModification = VALID_MODS.has(mod) ? mod : 'none';
    this.save();
  }

  public getSfxVolume(): number {
    const v = this.data.sfxVolume;
    return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 1;
  }

  public setSfxVolume(volume: number): void {
    this.data.sfxVolume = Math.max(0, Math.min(1, volume));
    this.save();
  }

  public getMusicVolume(): number {
    const v = this.data.musicVolume;
    return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 1;
  }

  public setMusicVolume(volume: number): void {
    this.data.musicVolume = Math.max(0, Math.min(1, volume));
    this.save();
  }

  private load(key: string = getStorageKey(this.activeUserId)): SaveData {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return { maps: {} };
      const parsed = JSON.parse(raw) as SaveData;
      if (!parsed || typeof parsed.maps !== 'object') return { maps: {} };
      return parsed;
    } catch {
      return { maps: {} };
    }
  }

  private save(): void {
    try {
      window.localStorage.setItem(
        getStorageKey(this.activeUserId),
        JSON.stringify(this.data)
      );
    } catch {
      // Ignore storage quota or private browsing errors
    }
  }
}
