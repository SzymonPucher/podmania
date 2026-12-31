import {
  getCookieConsent,
  loadAllMapRecordsFromCookies,
  loadAudioPrefsFromCookie,
  saveAudioPrefsToCookie,
  saveMapRecordToCookie,
  setCookieConsentAccepted,
  setCookieConsentDeclined,
  type AudioPrefs,
  type CookieConsentStatus,
} from './CookieStorage';
import {
  computeMasteryStars,
  computeStarsAndScore,
  computeTotalScore,
} from './Scoring';
import { DEFAULT_VR_CONTROLS } from '../types';
import type {
  CameraView,
  GamepadControlScheme,
  MapRecord,
  MasteryStars,
  PodModificationId,
  SaveData,
  TrackVersion,
  VrControlSettings,
} from '../types';

const VALID_MODS = new Set<PodModificationId>(['none', 'nitro', 'cooled', 'flying']);

const STORAGE_KEY = 'podmania_save_v2';
const AUDIO_PREFS_KEY = 'podmania_audio_v1';
const CAMERA_VIEW_KEY = 'podmania_camera_view';
const GAMEPAD_SCHEME_KEY = 'podmania_gamepad_scheme';
const TRACK_VERSION_KEY = 'podmania_track_version';
const VR_CONTROLS_KEY = 'podmania_vr_controls';
const DEFAULT_SFX_VOLUME = 0.8;
const DEFAULT_MUSIC_VOLUME = 0.5;

function clampUnit(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function isUnitNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function getStorageKey(userId: string | null): string {
  return userId ? `${STORAGE_KEY}_${userId}` : STORAGE_KEY;
}

export class StorageManager {
  private activeUserId: string | null = null;
  private data: SaveData;
  /** Null until the player customizes volumes (defaults apply). */
  private audioPrefs: AudioPrefs | null;

  constructor(userId: string | null = null) {
    this.activeUserId = userId;
    this.data = this.load(getStorageKey(userId));
    this.mergeCookiesIfAccepted();
    this.audioPrefs = this.loadAudioPrefs();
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
    if (this.audioPrefs) {
      saveAudioPrefsToCookie(this.audioPrefs);
    }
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

  public hasAnyBestTime(): boolean {
    return Object.values(this.data.maps).some(
      (rec) => rec.bestTimeMs !== null && Number.isFinite(rec.bestTimeMs)
    );
  }

  public hasAnyStar(): boolean {
    return Object.entries(this.data.maps).some(
      ([mapId, rec]) =>
        rec.bestTimeMs !== null &&
        Number.isFinite(rec.bestTimeMs) &&
        computeMasteryStars(mapId, rec.bestTimeMs) >= 1
    );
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

  public getMapBestStars(mapId: string): MasteryStars {
    return computeMasteryStars(mapId, this.getMapRecord(mapId).bestTimeMs);
  }

  public getCheckpointSplits(mapId: string): number[] {
    return this.data.checkpointSplits?.[mapId] ?? [];
  }

  public recordRun(
    mapId: string,
    timeMs: number,
    modification: PodModificationId,
    splitsMs: number[],
    achievedAt: number = Date.now()
  ): {
    isNewPB: boolean;
    prevBestStars: MasteryStars;
    newStars: MasteryStars;
    score: number;
    record: MapRecord;
  } {
    const roundedTimeMs = Math.round(timeMs);
    const existing = this.getMapRecord(mapId);
    const prevBestStars = computeMasteryStars(mapId, existing.bestTimeMs);
    const { stars: newStars, score } = computeStarsAndScore(mapId, roundedTimeMs);
    const isNewPB = existing.bestTimeMs === null || roundedTimeMs < existing.bestTimeMs;

    if (!isNewPB) {
      return {
        isNewPB: false,
        prevBestStars,
        newStars,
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
      prevBestStars,
      newStars,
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

  /** The camera view is device-wide, like the audio volumes. */
  public getCameraView(): CameraView {
    try {
      return window.localStorage.getItem(CAMERA_VIEW_KEY) === 'cockpit' ? 'cockpit' : 'chase';
    } catch {
      return 'chase';
    }
  }

  public setCameraView(view: CameraView): void {
    try {
      window.localStorage.setItem(CAMERA_VIEW_KEY, view);
    } catch {
      /* the choice still applies until the page is closed */
    }
  }

  /** The preferred track version is device-wide, like the camera view. */
  public getTrackVersion(): TrackVersion {
    try {
      return window.localStorage.getItem(TRACK_VERSION_KEY) === 'remastered'
        ? 'remastered'
        : 'original';
    } catch {
      return 'original';
    }
  }

  public setTrackVersion(version: TrackVersion): void {
    try {
      window.localStorage.setItem(TRACK_VERSION_KEY, version);
    } catch {
      /* the choice still applies until the page is closed */
    }
  }

  /** The gamepad control scheme is device-wide, like the camera view and audio volumes. */
  public getGamepadScheme(): GamepadControlScheme {
    try {
      const saved = window.localStorage.getItem(GAMEPAD_SCHEME_KEY);
      if (saved === 'triggers' || saved === 'quest2') return saved;
      return 'sticks';
    } catch {
      return 'sticks';
    }
  }

  public setGamepadScheme(scheme: GamepadControlScheme): void {
    try {
      window.localStorage.setItem(GAMEPAD_SCHEME_KEY, scheme);
    } catch {
      /* the choice still applies until the page is closed */
    }
  }

  /** VR lever controls are device-wide, like the gamepad scheme. */
  public getVrControls(): VrControlSettings {
    const settings = { ...DEFAULT_VR_CONTROLS };
    try {
      const raw = window.localStorage.getItem(VR_CONTROLS_KEY);
      const saved = raw ? (JSON.parse(raw) as Partial<VrControlSettings> | null) : null;
      if (typeof saved?.reverseHands === 'boolean') settings.reverseHands = saved.reverseHands;
      if (typeof saved?.pushForward === 'boolean') settings.pushForward = saved.pushForward;
    } catch {
      /* fall back to the defaults */
    }
    return settings;
  }

  public setVrControls(settings: VrControlSettings): void {
    try {
      window.localStorage.setItem(VR_CONTROLS_KEY, JSON.stringify(settings));
    } catch {
      /* the choice still applies until the page is closed */
    }
  }

  public getSfxVolume(): number {
    return this.audioPrefs?.sfxVolume ?? DEFAULT_SFX_VOLUME;
  }

  public setSfxVolume(volume: number): void {
    this.saveAudioPrefs({
      sfxVolume: clampUnit(volume),
      musicVolume: this.getMusicVolume(),
    });
  }

  public getMusicVolume(): number {
    return this.audioPrefs?.musicVolume ?? DEFAULT_MUSIC_VOLUME;
  }

  public setMusicVolume(volume: number): void {
    this.saveAudioPrefs({
      sfxVolume: this.getSfxVolume(),
      musicVolume: clampUnit(volume),
    });
  }

  /**
   * Audio volumes are device-wide (not per account). Priority:
   * cookie → device localStorage → legacy per-save values → defaults.
   */
  private loadAudioPrefs(): AudioPrefs | null {
    const fromCookie = loadAudioPrefsFromCookie();
    if (fromCookie) return fromCookie;

    try {
      const raw = window.localStorage.getItem(AUDIO_PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AudioPrefs>;
        if (isUnitNumber(parsed.sfxVolume) && isUnitNumber(parsed.musicVolume)) {
          return {
            sfxVolume: clampUnit(parsed.sfxVolume),
            musicVolume: clampUnit(parsed.musicVolume),
          };
        }
      }
    } catch {
      // Ignore storage errors
    }

    const legacySfx = this.data.sfxVolume;
    const legacyMusic = this.data.musicVolume;
    if (isUnitNumber(legacySfx) || isUnitNumber(legacyMusic)) {
      return {
        sfxVolume: isUnitNumber(legacySfx) ? clampUnit(legacySfx) : DEFAULT_SFX_VOLUME,
        musicVolume: isUnitNumber(legacyMusic) ? clampUnit(legacyMusic) : DEFAULT_MUSIC_VOLUME,
      };
    }
    return null;
  }

  private saveAudioPrefs(prefs: AudioPrefs): void {
    this.audioPrefs = prefs;
    try {
      window.localStorage.setItem(AUDIO_PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage quota or private browsing errors
    }
    if (getCookieConsent() === 'accepted') {
      saveAudioPrefsToCookie(prefs);
    }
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
