import {
  collection,
  doc,
  getDocs,
  query,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getFirebaseDb, isFirebaseConfigured } from './FirebaseClient';
import { MAP_REGISTRY } from '../maps/mapRegistry';
import {
  computeMasteryStars,
  computeScore,
  computeStarsAndScore,
  getPodiumMedalForRank,
} from './Scoring';
import type { StorageManager } from './StorageManager';
import type {
  CloudMapRecord,
  GlobalStandingEntry,
  GoogleUserProfile,
  MapRecord,
  PodModificationId,
  TrackLeaderboardEntry,
} from '../types';

const COLLECTION_NAME = 'podmania_map_records';
const SESSION_CACHE_KEY = 'podmania_leaderboard_cache_v1';
const CACHE_TTL_MS = 60_000;
const MIN_VALID_TIME_MS = 3000;
const MAX_VALID_TIME_MS = 36_000_000;
const MAX_PHOTO_URL_LEN = 512;
const VALID_MODS = new Set<PodModificationId>(['none', 'nitro', 'cooled', 'flying']);

function isValidCloudTimeMs(timeMs: number | null): timeMs is number {
  return (
    timeMs !== null &&
    Number.isFinite(timeMs) &&
    Math.round(timeMs) >= MIN_VALID_TIME_MS &&
    Math.round(timeMs) <= MAX_VALID_TIME_MS
  );
}

function sanitizePhotoUrl(url: string | undefined | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > MAX_PHOTO_URL_LEN) return null;
  if (!trimmed.startsWith('https://')) return null;
  return trimmed;
}

interface SessionCachePayload {
  fetchedAt: number;
  records: CloudMapRecord[];
}

function normalizeCloudRecord(raw: Record<string, unknown>): CloudMapRecord | null {
  const userId = typeof raw.userId === 'string' ? raw.userId : '';
  const mapId = typeof raw.mapId === 'string' ? raw.mapId : '';
  const displayName =
    typeof raw.displayName === 'string' && raw.displayName.trim()
      ? raw.displayName.trim()
      : 'PodRacer Pilot';
  const photoURL = typeof raw.photoURL === 'string' && raw.photoURL ? raw.photoURL : null;
  const bestTimeMs = typeof raw.bestTimeMs === 'number' ? Math.round(raw.bestTimeMs) : NaN;
  const achievedAt = typeof raw.achievedAt === 'number' ? Math.round(raw.achievedAt) : NaN;
  const modRaw = raw.modification as PodModificationId;
  const modification: PodModificationId = VALID_MODS.has(modRaw) ? modRaw : 'none';

  if (!userId || !mapId || !Number.isFinite(bestTimeMs) || bestTimeMs <= 0) {
    return null;
  }
  if (!Number.isFinite(achievedAt) || achievedAt <= 0) {
    return null;
  }

  return {
    userId,
    mapId,
    displayName,
    photoURL,
    bestTimeMs,
    achievedAt,
    modification,
  };
}

export class LeaderboardService {
  private cachedRecords: CloudMapRecord[] | null = null;
  private cacheFetchedAt = 0;
  private syncedUserId: string | null = null;
  private syncInFlight: { userId: string; promise: Promise<boolean> } | null = null;
  private lastSyncError: string | null = null;

  constructor() {
    this.loadSessionCache();
  }

  public isConfigured(): boolean {
    return isFirebaseConfigured();
  }

  public isUserSynced(userId: string): boolean {
    return this.syncedUserId === userId;
  }

  public getLastSyncError(): string | null {
    return this.lastSyncError;
  }

  public clearSessionSync(): void {
    this.syncedUserId = null;
    this.syncInFlight = null;
    this.lastSyncError = null;
  }

  /**
   * Ensures cloud records for `user` have been fetched and merged with local records
   * during the current session. Deduplicates concurrent calls for the same user.
   */
  public async ensureUserSynced(
    user: GoogleUserProfile,
    storage: StorageManager
  ): Promise<boolean> {
    if (this.syncedUserId === user.uid) {
      return true;
    }
    if (this.syncInFlight && this.syncInFlight.userId === user.uid) {
      return this.syncInFlight.promise;
    }

    const promise = this.performUserSync(user, storage).finally(() => {
      if (this.syncInFlight?.promise === promise) {
        this.syncInFlight = null;
      }
    });

    this.syncInFlight = { userId: user.uid, promise };
    return promise;
  }

  private async performUserSync(
    user: GoogleUserProfile,
    storage: StorageManager
  ): Promise<boolean> {
    const db = getFirebaseDb();
    if (!db) return false;

    try {
      const q = query(
        collection(db, COLLECTION_NAME),
        where('userId', '==', user.uid)
      );
      const snap = await getDocs(q);
      const cloudMaps: Record<string, MapRecord> = {};

      snap.forEach((docSnap) => {
        const rec = normalizeCloudRecord(docSnap.data());
        if (!rec) return;
        const existing = cloudMaps[rec.mapId];
        if (!existing || existing.bestTimeMs === null || rec.bestTimeMs < existing.bestTimeMs) {
          cloudMaps[rec.mapId] = {
            bestTimeMs: rec.bestTimeMs,
            achievedAt: rec.achievedAt,
            modification: rec.modification,
          };
        }
      });

      const { toUpload } = storage.reconcileWithCloud(cloudMaps);
      const uploadEntries = Object.entries(toUpload);

      if (uploadEntries.length > 0) {
        const batch = writeBatch(db);
        const uploadedRecords: CloudMapRecord[] = [];
        for (const [mapId, rec] of uploadEntries) {
          if (!isValidCloudTimeMs(rec.bestTimeMs) || !mapId || mapId.length > 64) continue;
          const payload = this.buildPayload(user, mapId, rec);
          const ref = doc(db, COLLECTION_NAME, `${mapId}_${user.uid}`);
          batch.set(ref, payload);
          uploadedRecords.push(payload);
        }
        if (uploadedRecords.length > 0) {
          await batch.commit();
          for (const payload of uploadedRecords) {
            this.upsertInSessionCache(payload);
          }
        }
      }

      this.syncedUserId = user.uid;
      this.lastSyncError = null;
      return true;
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : 'unknown';
      this.lastSyncError = code;
      console.warn('[PodMania] Cloud sync failed:', code, err);
      return false;
    }
  }

  /**
   * Saves a strictly improved PB to Cloud Firestore, ONLY after confirming
   * that cloud times for this session have been fetched and merged.
   */
  public async submitImprovedRecord(
    user: GoogleUserProfile,
    mapId: string,
    record: MapRecord,
    storage: StorageManager
  ): Promise<boolean> {
    if (!isValidCloudTimeMs(record.bestTimeMs) || !mapId || mapId.length > 64) {
      return false;
    }

    const synced = await this.ensureUserSynced(user, storage);
    if (!synced) {
      return false;
    }

    const db = getFirebaseDb();
    if (!db) return false;

    const currentBest = storage.getMapRecord(mapId);
    if (
      currentBest.bestTimeMs !== null &&
      record.bestTimeMs > currentBest.bestTimeMs
    ) {
      return false;
    }

    try {
      const payload = this.buildPayload(user, mapId, record);
      const ref = doc(db, COLLECTION_NAME, `${mapId}_${user.uid}`);
      await setDoc(ref, payload);
      this.upsertInSessionCache(payload);
      return true;
    } catch {
      return false;
    }
  }

  public async fetchAllRecords(forceRefresh = false): Promise<CloudMapRecord[]> {
    const db = getFirebaseDb();
    if (!db) return [];

    const now = Date.now();
    if (
      !forceRefresh &&
      this.cachedRecords !== null &&
      now - this.cacheFetchedAt < CACHE_TTL_MS
    ) {
      return this.cachedRecords;
    }

    try {
      const snap = await getDocs(collection(db, COLLECTION_NAME));
      const records: CloudMapRecord[] = [];
      snap.forEach((docSnap) => {
        const parsed = normalizeCloudRecord(docSnap.data());
        if (parsed) records.push(parsed);
      });
      this.cachedRecords = records;
      this.cacheFetchedAt = now;
      this.saveSessionCache();
      return records;
    } catch {
      return this.cachedRecords ?? [];
    }
  }

  public async getTrackLeaderboard(
    mapId: string,
    currentUserId: string | null,
    forceRefresh = false
  ): Promise<TrackLeaderboardEntry[]> {
    const all = await this.fetchAllRecords(forceRefresh);
    const filtered = all
      .filter((r) => r.mapId === mapId)
      .sort((a, b) => {
        if (a.bestTimeMs !== b.bestTimeMs) return a.bestTimeMs - b.bestTimeMs;
        return a.achievedAt - b.achievedAt;
      });

    const firstTime = filtered[0]?.bestTimeMs ?? 0;
    return filtered.map((rec, idx) => {
      const rank = idx + 1;
      const { stars, score } = computeStarsAndScore(rec.mapId, rec.bestTimeMs);
      return {
        rank,
        userId: rec.userId,
        displayName: rec.displayName,
        photoURL: rec.photoURL,
        bestTimeMs: rec.bestTimeMs,
        achievedAt: rec.achievedAt,
        modification: rec.modification,
        score,
        podiumMedal: getPodiumMedalForRank(rank),
        stars,
        deltaToFirstMs: idx === 0 ? 0 : rec.bestTimeMs - firstTime,
        isCurrentUser: currentUserId !== null && rec.userId === currentUserId,
      };
    });
  }

  public async getTrackWorldRecords(
    forceRefresh = false
  ): Promise<Record<string, TrackLeaderboardEntry>> {
    const all = await this.fetchAllRecords(forceRefresh);
    const bestByMap: Record<string, CloudMapRecord> = {};

    for (const rec of all) {
      const curr = bestByMap[rec.mapId];
      if (
        !curr ||
        rec.bestTimeMs < curr.bestTimeMs ||
        (rec.bestTimeMs === curr.bestTimeMs && rec.achievedAt < curr.achievedAt)
      ) {
        bestByMap[rec.mapId] = rec;
      }
    }

    const result: Record<string, TrackLeaderboardEntry> = {};
    for (const [mapId, rec] of Object.entries(bestByMap)) {
      const { stars, score } = computeStarsAndScore(mapId, rec.bestTimeMs);
      result[mapId] = {
        rank: 1,
        userId: rec.userId,
        displayName: rec.displayName,
        photoURL: rec.photoURL,
        bestTimeMs: rec.bestTimeMs,
        achievedAt: rec.achievedAt,
        modification: rec.modification,
        score,
        podiumMedal: 'gold',
        stars,
        deltaToFirstMs: 0,
        isCurrentUser: false,
      };
    }
    return result;
  }

  public async getGlobalLeaderboard(
    currentUserId: string | null,
    forceRefresh = false
  ): Promise<GlobalStandingEntry[]> {
    const all = await this.fetchAllRecords(forceRefresh);
    const maxStars = MAP_REGISTRY.filter((m) => m.playable).length * 3;
    const byUser = new Map<
      string,
      {
        userId: string;
        displayName: string;
        photoURL: string | null;
        latestAchievedAt: number;
        totalScore: number;
        mapsCompleted: number;
        goldCount: number;
        silverCount: number;
        bronzeCount: number;
        totalStars: number;
      }
    >();

    // Group records by map to compute true podium positions (#1 Gold, #2 Silver, #3 Bronze)
    const byMap = new Map<string, CloudMapRecord[]>();
    for (const rec of all) {
      let list = byMap.get(rec.mapId);
      if (!list) {
        list = [];
        byMap.set(rec.mapId, list);
      }
      list.push(rec);
    }

    for (const records of byMap.values()) {
      records.sort((a, b) => {
        if (a.bestTimeMs !== b.bestTimeMs) return a.bestTimeMs - b.bestTimeMs;
        return a.achievedAt - b.achievedAt;
      });

      records.forEach((rec, idx) => {
        const stars = computeMasteryStars(rec.mapId, rec.bestTimeMs);
        const score = computeScore(rec.mapId, rec.bestTimeMs);
        let entry = byUser.get(rec.userId);
        if (!entry) {
          entry = {
            userId: rec.userId,
            displayName: rec.displayName,
            photoURL: rec.photoURL,
            latestAchievedAt: rec.achievedAt,
            totalScore: 0,
            mapsCompleted: 0,
            goldCount: 0,
            silverCount: 0,
            bronzeCount: 0,
            totalStars: 0,
          };
          byUser.set(rec.userId, entry);
        } else if (rec.achievedAt >= entry.latestAchievedAt) {
          entry.displayName = rec.displayName;
          entry.photoURL = rec.photoURL;
          entry.latestAchievedAt = rec.achievedAt;
        }

        entry.totalScore += score;
        entry.mapsCompleted += 1;
        entry.totalStars += stars;
        if (idx === 0) entry.goldCount += 1;
        else if (idx === 1) entry.silverCount += 1;
        else if (idx === 2) entry.bronzeCount += 1;
      });
    }

    const sorted = Array.from(byUser.values()).sort((a, b) => {
      if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
      if (b.goldCount !== a.goldCount) return b.goldCount - a.goldCount;
      if (b.silverCount !== a.silverCount) return b.silverCount - a.silverCount;
      if (b.bronzeCount !== a.bronzeCount) return b.bronzeCount - a.bronzeCount;
      if (b.totalStars !== a.totalStars) return b.totalStars - a.totalStars;
      return b.mapsCompleted - a.mapsCompleted;
    });

    return sorted.map((item, idx) => ({
      rank: idx + 1,
      userId: item.userId,
      displayName: item.displayName,
      photoURL: item.photoURL,
      totalScore: item.totalScore,
      mapsCompleted: item.mapsCompleted,
      goldCount: item.goldCount,
      silverCount: item.silverCount,
      bronzeCount: item.bronzeCount,
      totalStars: item.totalStars,
      maxStars,
      isCurrentUser: currentUserId !== null && item.userId === currentUserId,
    }));
  }

  private buildPayload(
    user: GoogleUserProfile,
    mapId: string,
    record: MapRecord
  ): CloudMapRecord {
    const achievedAt = Math.round(record.achievedAt);
    return {
      userId: user.uid,
      mapId,
      displayName: user.name.trim().slice(0, 60) || 'PodRacer Pilot',
      photoURL: sanitizePhotoUrl(user.picture),
      bestTimeMs: Math.round(record.bestTimeMs!),
      achievedAt: Number.isFinite(achievedAt) && achievedAt > 0 ? achievedAt : Date.now(),
      modification: VALID_MODS.has(record.modification) ? record.modification : 'none',
    };
  }

  private upsertInSessionCache(record: CloudMapRecord): void {
    // Do not persist a partial 1-record cache before the full collection has been fetched
    if (!this.cachedRecords) {
      return;
    }
    const idx = this.cachedRecords.findIndex(
      (r) => r.userId === record.userId && r.mapId === record.mapId
    );
    if (idx >= 0) {
      this.cachedRecords[idx] = record;
    } else {
      this.cachedRecords.push(record);
    }
    this.saveSessionCache();
  }

  private loadSessionCache(): void {
    try {
      const raw = window.sessionStorage.getItem(SESSION_CACHE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<SessionCachePayload>;
      if (
        !parsed ||
        typeof parsed.fetchedAt !== 'number' ||
        !Array.isArray(parsed.records)
      ) {
        return;
      }
      const valid: CloudMapRecord[] = [];
      for (const item of parsed.records) {
        if (item && typeof item === 'object') {
          const norm = normalizeCloudRecord(item as unknown as Record<string, unknown>);
          if (norm) valid.push(norm);
        }
      }
      this.cachedRecords = valid;
      this.cacheFetchedAt = parsed.fetchedAt;
    } catch {
      // Ignore sessionStorage errors
    }
  }

  private saveSessionCache(): void {
    if (!this.cachedRecords) return;
    try {
      const payload: SessionCachePayload = {
        fetchedAt: this.cacheFetchedAt || Date.now(),
        records: this.cachedRecords,
      };
      window.sessionStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore sessionStorage quota errors
    }
  }
}
