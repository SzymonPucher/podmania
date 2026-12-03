import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  type Firestore,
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

const LEADERBOARD_COLLECTION = 'podmania_leaderboard';
const LEADERBOARD_DOC_ID = 'all';
const LEGACY_COLLECTION_NAME = 'podmania_map_records';
const SESSION_CACHE_KEY = 'podmania_leaderboard_cache_v2';
const CACHE_TTL_MS = 60_000;
const MIN_VALID_TIME_MS = 3000;
const MAX_VALID_TIME_MS = 36_000_000;
const MAX_PHOTO_URL_LEN = 512;
const MAX_SINGLE_DOC_PLAYERS = 100;
const MAX_MAPS_PER_PLAYER = 50;
const VALID_MODS = new Set<PodModificationId>(['none', 'nitro', 'cooled', 'flying']);

interface CompactMapRecord {
  bestTimeMs: number;
  achievedAt: number;
  modification: PodModificationId;
}

interface CompactPlayerEntry {
  displayName: string;
  photoURL: string | null;
  maps: Record<string, CompactMapRecord>;
}

type SingleDocData = Record<string, CompactPlayerEntry>;

type CloudReadResult =
  | { ok: true; exists: boolean; records: CloudMapRecord[] }
  | { ok: false; errorCode: string };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidCloudTimeMs(timeMs: number | null): timeMs is number {
  return (
    timeMs !== null &&
    Number.isFinite(timeMs) &&
    Math.round(timeMs) >= MIN_VALID_TIME_MS &&
    Math.round(timeMs) <= MAX_VALID_TIME_MS
  );
}

function sanitizeDisplayName(name: string | undefined | null): string {
  const trimmed = typeof name === 'string' ? name.trim() : '';
  return trimmed.slice(0, 60) || 'PodRacer Pilot';
}

function sanitizePhotoUrl(url: string | undefined | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > MAX_PHOTO_URL_LEN) return null;
  if (!trimmed.startsWith('https://')) return null;
  return trimmed;
}

function extractErrorCode(err: unknown): string {
  return typeof err === 'object' && err !== null && 'code' in err
    ? String((err as { code?: unknown }).code)
    : 'unknown';
}

interface SessionCachePayload {
  fetchedAt: number;
  records: CloudMapRecord[];
}

function normalizeCloudRecord(raw: Record<string, unknown>): CloudMapRecord | null {
  const userId = typeof raw.userId === 'string' ? raw.userId : '';
  const mapId = typeof raw.mapId === 'string' ? raw.mapId : '';
  const displayName = sanitizeDisplayName(
    typeof raw.displayName === 'string' ? raw.displayName : null
  );
  const photoURL = sanitizePhotoUrl(typeof raw.photoURL === 'string' ? raw.photoURL : null);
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

function parseSingleDocData(raw: Record<string, unknown>): CloudMapRecord[] {
  const records: CloudMapRecord[] = [];
  for (const [userId, playerRaw] of Object.entries(raw)) {
    if (!userId || !isPlainObject(playerRaw)) continue;
    const displayName = sanitizeDisplayName(
      typeof playerRaw.displayName === 'string' ? playerRaw.displayName : null
    );
    const photoURL = sanitizePhotoUrl(
      typeof playerRaw.photoURL === 'string' ? playerRaw.photoURL : null
    );
    const mapsRaw = playerRaw.maps;
    if (!isPlainObject(mapsRaw)) continue;

    for (const [mapId, recRaw] of Object.entries(mapsRaw)) {
      if (!mapId || !isPlainObject(recRaw)) continue;
      const bestTimeMs =
        typeof recRaw.bestTimeMs === 'number' ? Math.round(recRaw.bestTimeMs) : NaN;
      const achievedAt =
        typeof recRaw.achievedAt === 'number' ? Math.round(recRaw.achievedAt) : NaN;
      const modRaw = recRaw.modification as PodModificationId;
      const modification: PodModificationId = VALID_MODS.has(modRaw) ? modRaw : 'none';

      if (!Number.isFinite(bestTimeMs) || bestTimeMs <= 0) continue;
      if (!Number.isFinite(achievedAt) || achievedAt <= 0) continue;

      records.push({
        userId,
        mapId,
        displayName,
        photoURL,
        bestTimeMs,
        achievedAt,
        modification,
      });
    }
  }
  return records;
}

function buildSingleDocFromRecords(records: CloudMapRecord[]): SingleDocData {
  const byUser = new Map<
    string,
    {
      displayName: string;
      photoURL: string | null;
      latestAchievedAt: number;
      maps: Record<string, CompactMapRecord>;
    }
  >();

  for (const rec of records) {
    if (!rec.userId || !rec.mapId || rec.mapId.length > 64) continue;
    if (!isValidCloudTimeMs(rec.bestTimeMs)) continue;
    const achievedAt =
      Number.isFinite(rec.achievedAt) && rec.achievedAt > 0
        ? Math.round(rec.achievedAt)
        : Date.now();
    const modification: PodModificationId = VALID_MODS.has(rec.modification)
      ? rec.modification
      : 'none';

    let entry = byUser.get(rec.userId);
    if (!entry) {
      if (byUser.size >= MAX_SINGLE_DOC_PLAYERS) continue;
      entry = {
        displayName: sanitizeDisplayName(rec.displayName),
        photoURL: sanitizePhotoUrl(rec.photoURL),
        latestAchievedAt: achievedAt,
        maps: {},
      };
      byUser.set(rec.userId, entry);
    } else if (achievedAt >= entry.latestAchievedAt) {
      entry.displayName = sanitizeDisplayName(rec.displayName);
      entry.photoURL = sanitizePhotoUrl(rec.photoURL);
      entry.latestAchievedAt = achievedAt;
    }

    const existing = entry.maps[rec.mapId];
    const bestTimeMs = Math.round(rec.bestTimeMs);
    if (!existing && Object.keys(entry.maps).length >= MAX_MAPS_PER_PLAYER) {
      continue;
    }
    if (
      !existing ||
      bestTimeMs < existing.bestTimeMs ||
      (bestTimeMs === existing.bestTimeMs && achievedAt < existing.achievedAt)
    ) {
      entry.maps[rec.mapId] = {
        bestTimeMs,
        achievedAt,
        modification,
      };
    }
  }

  const out: SingleDocData = {};
  for (const [uid, entry] of byUser.entries()) {
    out[uid] = {
      displayName: entry.displayName,
      photoURL: entry.photoURL,
      maps: entry.maps,
    };
  }
  return out;
}

export class LeaderboardService {
  private cachedRecords: CloudMapRecord[] | null = null;
  private cacheFetchedAt = 0;
  private hasFetchedThisSession = false;
  private singleDocKnownExists = false;
  private cloudReadInFlight: Promise<CloudReadResult> | null = null;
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

  private readSingleDoc(db: Firestore, forceNetwork = false): Promise<CloudReadResult> {
    const now = Date.now();
    if (
      !forceNetwork &&
      this.hasFetchedThisSession &&
      this.singleDocKnownExists &&
      this.cachedRecords !== null &&
      now - this.cacheFetchedAt < CACHE_TTL_MS
    ) {
      return Promise.resolve({
        ok: true,
        exists: true,
        records: this.cachedRecords,
      });
    }

    if (this.cloudReadInFlight) {
      return this.cloudReadInFlight;
    }

    const promise: Promise<CloudReadResult> = (async () => {
      try {
        const ref = doc(db, LEADERBOARD_COLLECTION, LEADERBOARD_DOC_ID);
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          return { ok: true as const, exists: false, records: [] };
        }
        const records = parseSingleDocData(snap.data());
        this.cachedRecords = records;
        this.cacheFetchedAt = Date.now();
        this.hasFetchedThisSession = true;
        this.singleDocKnownExists = true;
        this.saveSessionCache();
        return { ok: true as const, exists: true, records };
      } catch (err: unknown) {
        return { ok: false as const, errorCode: extractErrorCode(err) };
      }
    })().finally(() => {
      if (this.cloudReadInFlight === promise) {
        this.cloudReadInFlight = null;
      }
    });

    this.cloudReadInFlight = promise;
    return promise;
  }

  private async fetchLegacyRecords(db: Firestore): Promise<CloudMapRecord[]> {
    const snap = await getDocs(collection(db, LEGACY_COLLECTION_NAME));
    const records: CloudMapRecord[] = [];
    snap.forEach((docSnap) => {
      const parsed = normalizeCloudRecord(docSnap.data());
      if (parsed) records.push(parsed);
    });
    return records;
  }

  private extractUserMaps(
    records: CloudMapRecord[],
    userId: string
  ): Record<string, MapRecord> {
    const cloudMaps: Record<string, MapRecord> = {};
    for (const rec of records) {
      if (rec.userId !== userId) continue;
      const existing = cloudMaps[rec.mapId];
      if (!existing || existing.bestTimeMs === null || rec.bestTimeMs < existing.bestTimeMs) {
        cloudMaps[rec.mapId] = {
          bestTimeMs: rec.bestTimeMs,
          achievedAt: rec.achievedAt,
          modification: rec.modification,
        };
      }
    }
    return cloudMaps;
  }

  private async performUserSync(
    user: GoogleUserProfile,
    storage: StorageManager
  ): Promise<boolean> {
    const db = getFirebaseDb();
    if (!db) return false;

    try {
      let readRes = await this.readSingleDoc(db, !this.hasFetchedThisSession);
      if (!readRes.ok) {
        this.lastSyncError = readRes.errorCode;
        console.warn('[PodMania] Cloud sync failed:', readRes.errorCode);
        return false;
      }

      const allRef = doc(db, LEADERBOARD_COLLECTION, LEADERBOARD_DOC_ID);

      // Single one-time migration from legacy `podmania_map_records` into `podmania_leaderboard/all`
      if (!readRes.exists) {
        const legacyRecords = await this.fetchLegacyRecords(db);
        const cloudMaps = this.extractUserMaps(legacyRecords, user.uid);
        const { toUpload } = storage.reconcileWithCloud(cloudMaps);

        const mergedRecords = [...legacyRecords];
        for (const [mapId, rec] of Object.entries(toUpload)) {
          if (!isValidCloudTimeMs(rec.bestTimeMs) || !mapId || mapId.length > 64) continue;
          mergedRecords.push(this.buildCloudRecord(user, mapId, rec));
        }

        const seedDoc = buildSingleDocFromRecords(mergedRecords);
        try {
          await setDoc(allRef, seedDoc);
          const seededRecords = parseSingleDocData(seedDoc);
          this.cachedRecords = seededRecords;
          this.cacheFetchedAt = Date.now();
          this.hasFetchedThisSession = true;
          this.singleDocKnownExists = true;
          this.saveSessionCache();
          this.syncedUserId = user.uid;
          this.lastSyncError = null;
          return true;
        } catch (seedErr: unknown) {
          const seedCode = extractErrorCode(seedErr);
          if (seedCode === 'permission-denied' || seedCode === 'already-exists') {
            // Another pilot may have created `podmania_leaderboard/all` concurrently; re-read once.
            readRes = await this.readSingleDoc(db, true);
            if (!readRes.ok || !readRes.exists) {
              this.lastSyncError = seedCode;
              console.warn('[PodMania] Cloud migration failed:', seedCode, seedErr);
              return false;
            }
          } else {
            throw seedErr;
          }
        }
      }

      // Normal steady-state sync: 0 extra reads (reuses the single doc), at most 1 merged write for user.uid
      const cloudMaps = this.extractUserMaps(readRes.records, user.uid);
      const { toUpload } = storage.reconcileWithCloud(cloudMaps);
      const mapsPatch: Record<string, CompactMapRecord> = {};
      const uploadedRecords: CloudMapRecord[] = [];

      for (const [mapId, rec] of Object.entries(toUpload)) {
        if (!isValidCloudTimeMs(rec.bestTimeMs) || !mapId || mapId.length > 64) continue;
        mapsPatch[mapId] = this.buildCompactMapRecord(rec);
        uploadedRecords.push(this.buildCloudRecord(user, mapId, rec));
      }

      if (uploadedRecords.length > 0) {
        const playerPatch: CompactPlayerEntry = {
          displayName: sanitizeDisplayName(user.name),
          photoURL: sanitizePhotoUrl(user.picture),
          maps: mapsPatch,
        };
        await setDoc(allRef, { [user.uid]: playerPatch }, { merge: true });
        for (const payload of uploadedRecords) {
          this.upsertInSessionCache(payload);
        }
      }

      this.syncedUserId = user.uid;
      this.lastSyncError = null;
      return true;
    } catch (err: unknown) {
      const code = extractErrorCode(err);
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
      const allRef = doc(db, LEADERBOARD_COLLECTION, LEADERBOARD_DOC_ID);
      const playerPatch: CompactPlayerEntry = {
        displayName: sanitizeDisplayName(user.name),
        photoURL: sanitizePhotoUrl(user.picture),
        maps: {
          [mapId]: this.buildCompactMapRecord(record),
        },
      };
      await setDoc(allRef, { [user.uid]: playerPatch }, { merge: true });
      this.upsertInSessionCache(this.buildCloudRecord(user, mapId, record));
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

    const readRes = await this.readSingleDoc(db, forceRefresh);
    if (!readRes.ok) {
      return this.cachedRecords ?? [];
    }

    if (readRes.exists) {
      return readRes.records;
    }

    // Fallback for guests before the first signed-in user runs the one-time migration
    try {
      const legacyRecords = await this.fetchLegacyRecords(db);
      this.cachedRecords = legacyRecords;
      this.cacheFetchedAt = Date.now();
      this.saveSessionCache();
      return legacyRecords;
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

  private buildCompactMapRecord(record: MapRecord): CompactMapRecord {
    const achievedAt = Math.round(record.achievedAt);
    return {
      bestTimeMs: Math.round(record.bestTimeMs!),
      achievedAt: Number.isFinite(achievedAt) && achievedAt > 0 ? achievedAt : Date.now(),
      modification: VALID_MODS.has(record.modification) ? record.modification : 'none',
    };
  }

  private buildCloudRecord(
    user: GoogleUserProfile,
    mapId: string,
    record: MapRecord
  ): CloudMapRecord {
    const compact = this.buildCompactMapRecord(record);
    return {
      userId: user.uid,
      mapId,
      displayName: sanitizeDisplayName(user.name),
      photoURL: sanitizePhotoUrl(user.picture),
      bestTimeMs: compact.bestTimeMs,
      achievedAt: compact.achievedAt,
      modification: compact.modification,
    };
  }

  private upsertInSessionCache(record: CloudMapRecord): void {
    // Do not persist a partial 1-record cache before the full leaderboard has been fetched
    if (!this.cachedRecords) {
      return;
    }
    let found = false;
    for (let i = 0; i < this.cachedRecords.length; i++) {
      const existing = this.cachedRecords[i];
      if (existing.userId === record.userId) {
        if (existing.mapId === record.mapId) {
          this.cachedRecords[i] = record;
          found = true;
        } else {
          // Keep player's displayName/photoURL consistent across all cached maps
          existing.displayName = record.displayName;
          existing.photoURL = record.photoURL;
        }
      }
    }
    if (!found) {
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
