import {
  getCookieConsent,
  loadAllMapRecordsFromCookies,
  saveMapRecordToCookie,
  setCookieConsentAccepted,
  setCookieConsentDeclined,
  type CookieConsentStatus,
} from './CookieStorage';
import {
  compareMedals,
  computeMedal,
  computeMedalAndScore,
  computeTotalScore,
} from './Scoring';
import type {
  MapDefinition,
  MapRecord,
  MedalTier,
  PodModificationId,
  SaveData,
} from '../types';

const VALID_MODS = new Set<PodModificationId>(['none', 'nitro', 'cooled', 'flying']);

const STORAGE_KEY = 'podmania_save_v2';

function getStorageKey(userId: string | null): string {
  return userId ? `${STORAGE_KEY}_${userId}` : STORAGE_KEY;
}

export { compareMedals };

export class StorageManager {
  private activeUserId: string | null = null;
  private data: SaveData;

  constructor(userId: string | null = null) {
    this.activeUserId = userId;
    this.data = this.load(getStorageKey(userId));
    this.mergeCookiesIfAccepted();
  }

  public getActiveUserId(): string | null {
    return this.activeUserId;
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

  /**
   * Switches active user bucket.
   * Guest records are strictly isolated and NEVER merged into a signed-in account.
   */
  public setActiveUser(userId: string | null): void {
    if (this.activeUserId === userId) return;
    this.activeUserId = userId;
    this.data = this.load(getStorageKey(userId));
    this.mergeCookiesIfAccepted();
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
      if (record.bestTimeMs !== null) {
        saveMapRecordToCookie(this.activeUserId, mapId, record);
      }
    }
  }

  private mergeMapRecords(
    target: Record<string, MapRecord>,
    source: Record<string, MapRecord>
  ): boolean {
    let changed = false;
    for (const [mapId, src] of Object.entries(source)) {
      if (src.bestTimeMs === null || !Number.isFinite(src.bestTimeMs)) continue;
      const existing = target[mapId];
      const srcFaster =
        !existing ||
        existing.bestTimeMs === null ||
        src.bestTimeMs < existing.bestTimeMs;

      if (srcFaster) {
        target[mapId] = {
          bestTimeMs: Math.round(src.bestTimeMs),
          achievedAt: src.achievedAt,
          modification: VALID_MODS.has(src.modification) ? src.modification : 'none',
        };
        changed = true;
      }
    }
    return changed;
  }

  /**
   * Two-way reconciliation between the signed-in user's local/cookie records and Firestore.
   * Lower bestTimeMs always wins:
   * - If cloud is faster (or local missing), overwrites local & cookies.
   * - If local is strictly faster (or cloud missing), returns it in `toUpload`.
   */
  public reconcileWithCloud(cloudMaps: Record<string, MapRecord>): {
    toUpload: Record<string, MapRecord>;
    localUpdated: boolean;
  } {
    const toUpload: Record<string, MapRecord> = {};
    let localUpdated = false;

    const allMapIds = new Set([
      ...Object.keys(this.data.maps),
      ...Object.keys(cloudMaps),
    ]);

    for (const mapId of allMapIds) {
      const localRec = this.data.maps[mapId];
      const cloudRec = cloudMaps[mapId];
      const localTime = localRec?.bestTimeMs ?? null;
      const cloudTime = cloudRec?.bestTimeMs ?? null;

      if (cloudTime !== null && (localTime === null || cloudTime < localTime)) {
        const normalized: MapRecord = {
          bestTimeMs: Math.round(cloudTime),
          achievedAt: cloudRec!.achievedAt,
          modification: VALID_MODS.has(cloudRec!.modification)
            ? cloudRec!.modification
            : 'none',
        };
        this.data.maps[mapId] = normalized;
        if (getCookieConsent() === 'accepted') {
          saveMapRecordToCookie(this.activeUserId, mapId, normalized);
        }
        localUpdated = true;
      } else if (localTime !== null && (cloudTime === null || localTime < cloudTime)) {
        toUpload[mapId] = {
          bestTimeMs: Math.round(localTime),
          achievedAt: localRec!.achievedAt,
          modification: VALID_MODS.has(localRec!.modification)
            ? localRec!.modification
            : 'none',
        };
      }
    }

    if (localUpdated) {
      this.save();
    }

    return { toUpload, localUpdated };
  }

  public getAllMapRecords(): Record<string, MapRecord> {
    return { ...this.data.maps };
  }

  public getTotalBestScore(): number {
    return computeTotalScore(this.data.maps);
  }

  public getMapRecord(mapId: string): MapRecord {
    return (
      this.data.maps[mapId] ?? {
        bestTimeMs: null,
        achievedAt: 0,
        modification: 'none',
      }
    );
  }

  public getMapBestMedal(mapId: string): MedalTier {
    return computeMedal(mapId, this.getMapRecord(mapId).bestTimeMs);
  }

  public getCheckpointSplits(mapId: string): number[] {
    return this.data.checkpointSplits?.[mapId] ?? [];
  }

  public isMapUnlocked(map: MapDefinition): boolean {
    if (!map.unlockRequirement) return true;
    const reqMedal = this.getMapBestMedal(map.unlockRequirement.mapId);
    return compareMedals(reqMedal, map.unlockRequirement.minMedal) >= 0;
  }

  public recordRun(
    mapId: string,
    timeMs: number,
    modification: PodModificationId,
    splitsMs: number[],
    achievedAt: number = Date.now()
  ): {
    isNewPB: boolean;
    prevBestMedal: MedalTier;
    newMedal: MedalTier;
    score: number;
    record: MapRecord;
  } {
    const roundedTimeMs = Math.round(timeMs);
    const existing = this.getMapRecord(mapId);
    const prevBestMedal = computeMedal(mapId, existing.bestTimeMs);
    const { medal: newMedal, score } = computeMedalAndScore(mapId, roundedTimeMs);
    const isNewPB = existing.bestTimeMs === null || roundedTimeMs < existing.bestTimeMs;

    if (!isNewPB) {
      return {
        isNewPB: false,
        prevBestMedal,
        newMedal,
        score,
        record: existing,
      };
    }

    const updated: MapRecord = {
      bestTimeMs: roundedTimeMs,
      achievedAt: Math.round(achievedAt),
      modification: VALID_MODS.has(modification) ? modification : 'none',
    };

    this.data.maps[mapId] = updated;
    if (!this.data.checkpointSplits) {
      this.data.checkpointSplits = {};
    }
    this.data.checkpointSplits[mapId] = [...splitsMs];
    this.save();

    if (getCookieConsent() === 'accepted') {
      saveMapRecordToCookie(this.activeUserId, mapId, updated);
    }

    return {
      isNewPB: true,
      prevBestMedal,
      newMedal,
      score,
      record: updated,
    };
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
