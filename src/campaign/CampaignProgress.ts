import type { AiDifficulty } from '../race/RivalRoster';
import { CAMPAIGN_EVENTS, type CampaignEvent } from './CampaignData';

/** Best result per campaign event. */
export interface CampaignEventResult {
  completed: boolean;
  /** Best finishing position (1 = win). */
  bestPlace: number | null;
}

interface CampaignSave {
  version: 1;
  difficulty: AiDifficulty;
  /** Highest event number the player may start (1-based). */
  unlocked: number;
  results: Record<string, CampaignEventResult>;
  /** Free race settings, remembered between visits. */
  freeRace: { mapId: string | null; laps: number; opponents: number; difficulty: AiDifficulty };
}

const STORAGE_KEY = 'podmania_campaign_v1';

function defaultSave(): CampaignSave {
  return {
    version: 1,
    difficulty: 'rookie',
    unlocked: 1,
    results: {},
    freeRace: { mapId: null, laps: 3, opponents: 5, difficulty: 'rookie' },
  };
}

export function isAiDifficulty(v: unknown): v is AiDifficulty {
  return v === 'rookie' || v === 'pro' || v === 'legend';
}

/** Campaign progress in localStorage. `?campaign=unlockall` opens every event (testing). */
export class CampaignProgress {
  private save: CampaignSave;
  private readonly unlockAll: boolean;

  constructor() {
    this.save = this.load();
    const params = new URLSearchParams(window.location.search);
    this.unlockAll = params.get('campaign') === 'unlockall';
  }

  private load(): CampaignSave {
    const base = defaultSave();
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return base;
      const data = JSON.parse(raw) as Partial<CampaignSave>;
      if (!data || typeof data !== 'object' || data.version !== 1) return base;
      if (isAiDifficulty(data.difficulty)) base.difficulty = data.difficulty;
      if (typeof data.unlocked === 'number' && Number.isFinite(data.unlocked)) {
        base.unlocked = Math.max(1, Math.min(CAMPAIGN_EVENTS.length, Math.floor(data.unlocked)));
      }
      if (data.results && typeof data.results === 'object') {
        for (const ev of CAMPAIGN_EVENTS) {
          const r = (data.results as Record<string, unknown>)[ev.id];
          if (!r || typeof r !== 'object') continue;
          const rec = r as Partial<CampaignEventResult>;
          base.results[ev.id] = {
            completed: rec.completed === true,
            bestPlace:
              typeof rec.bestPlace === 'number' && Number.isFinite(rec.bestPlace) && rec.bestPlace >= 1
                ? Math.floor(rec.bestPlace)
                : null,
          };
        }
      }
      const fr = data.freeRace;
      if (fr && typeof fr === 'object') {
        if (typeof fr.mapId === 'string') base.freeRace.mapId = fr.mapId;
        if (typeof fr.laps === 'number' && Number.isFinite(fr.laps)) {
          base.freeRace.laps = Math.max(1, Math.min(5, Math.round(fr.laps)));
        }
        if (typeof fr.opponents === 'number' && Number.isFinite(fr.opponents)) {
          base.freeRace.opponents = Math.max(1, Math.min(7, Math.round(fr.opponents)));
        }
        if (isAiDifficulty(fr.difficulty)) base.freeRace.difficulty = fr.difficulty;
      }
    } catch {
      /* corrupt or blocked storage: start fresh */
    }
    return base;
  }

  private persist(): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.save));
    } catch {
      /* storage full or blocked: progress lives for this session only */
    }
  }

  public get difficulty(): AiDifficulty {
    return this.save.difficulty;
  }

  public setDifficulty(d: AiDifficulty): void {
    if (!isAiDifficulty(d)) return;
    this.save.difficulty = d;
    this.persist();
  }

  public isUnlocked(ev: CampaignEvent): boolean {
    return this.unlockAll || ev.number <= this.save.unlocked;
  }

  public result(ev: CampaignEvent): CampaignEventResult {
    return this.save.results[ev.id] ?? { completed: false, bestPlace: null };
  }

  public completedCount(): number {
    return CAMPAIGN_EVENTS.filter((ev) => this.result(ev).completed).length;
  }

  /** Records a finished race. Returns true when this result unlocked the next event. */
  public recordResult(ev: CampaignEvent, place: number, objectiveMet: boolean): boolean {
    const prev = this.result(ev);
    const validPlace = Number.isFinite(place) && place >= 1 ? Math.floor(place) : null;
    const bestPlace =
      validPlace === null
        ? prev.bestPlace
        : prev.bestPlace === null
          ? validPlace
          : Math.min(prev.bestPlace, validPlace);
    this.save.results[ev.id] = { completed: prev.completed || objectiveMet, bestPlace };
    let unlockedNext = false;
    // Never let `?campaign=unlockall` permanently write higher unlock progression to storage.
    if (!this.unlockAll && objectiveMet && ev.number >= this.save.unlocked && ev.number < CAMPAIGN_EVENTS.length) {
      this.save.unlocked = ev.number + 1;
      unlockedNext = true;
    }
    this.persist();
    return unlockedNext;
  }

  /** Tracks available in Free Race: every unlocked event's track. */
  public freeRaceMapIds(): string[] {
    return CAMPAIGN_EVENTS.filter((ev) => this.isUnlocked(ev)).map((ev) => ev.mapId);
  }

  public get freeRace(): CampaignSave['freeRace'] {
    return { ...this.save.freeRace };
  }

  public setFreeRace(fr: CampaignSave['freeRace']): void {
    const cur = this.save.freeRace;
    this.save.freeRace = {
      mapId: typeof fr.mapId === 'string' ? fr.mapId : null,
      laps: Number.isFinite(fr.laps) ? Math.max(1, Math.min(5, Math.round(fr.laps))) : cur.laps,
      opponents: Number.isFinite(fr.opponents) ? Math.max(1, Math.min(7, Math.round(fr.opponents))) : cur.opponents,
      difficulty: isAiDifficulty(fr.difficulty) ? fr.difficulty : cur.difficulty,
    };
    this.persist();
  }
}
