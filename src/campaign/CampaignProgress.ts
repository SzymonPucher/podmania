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

function isDifficulty(v: unknown): v is AiDifficulty {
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
      if (isDifficulty(data.difficulty)) base.difficulty = data.difficulty;
      if (typeof data.unlocked === 'number' && Number.isFinite(data.unlocked)) {
        base.unlocked = Math.max(1, Math.min(CAMPAIGN_EVENTS.length, Math.floor(data.unlocked)));
      }
      if (data.results && typeof data.results === 'object') {
        for (const ev of CAMPAIGN_EVENTS) {
          const r = (data.results as Record<string, Partial<CampaignEventResult>>)[ev.id];
          if (!r) continue;
          base.results[ev.id] = {
            completed: r.completed === true,
            bestPlace: typeof r.bestPlace === 'number' ? Math.max(1, Math.floor(r.bestPlace)) : null,
          };
        }
      }
      const fr = data.freeRace;
      if (fr && typeof fr === 'object') {
        if (typeof fr.mapId === 'string') base.freeRace.mapId = fr.mapId;
        if (typeof fr.laps === 'number') base.freeRace.laps = Math.max(1, Math.min(5, Math.round(fr.laps)));
        if (typeof fr.opponents === 'number') {
          base.freeRace.opponents = Math.max(1, Math.min(7, Math.round(fr.opponents)));
        }
        if (isDifficulty(fr.difficulty)) base.freeRace.difficulty = fr.difficulty;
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
    this.save.difficulty = d;
    this.persist();
  }

  public isUnlocked(ev: CampaignEvent): boolean {
    return this.unlockAll || ev.number <= this.save.unlocked;
  }

  public result(ev: CampaignEvent): CampaignEventResult {
    return this.save.results[ev.id] ?? { completed: false, bestPlace: null };
  }

  /** The first event that is unlocked but not completed, or the last one. */
  public nextEvent(): CampaignEvent {
    for (const ev of CAMPAIGN_EVENTS) {
      if (this.isUnlocked(ev) && !this.result(ev).completed) return ev;
    }
    return CAMPAIGN_EVENTS[CAMPAIGN_EVENTS.length - 1];
  }

  public completedCount(): number {
    return CAMPAIGN_EVENTS.filter((ev) => this.result(ev).completed).length;
  }

  /** Records a finished race. Returns true when this result unlocked the next event. */
  public recordResult(ev: CampaignEvent, place: number, objectiveMet: boolean): boolean {
    const prev = this.result(ev);
    const bestPlace = prev.bestPlace === null ? place : Math.min(prev.bestPlace, place);
    this.save.results[ev.id] = { completed: prev.completed || objectiveMet, bestPlace };
    let unlockedNext = false;
    if (objectiveMet && ev.number >= this.save.unlocked && ev.number < CAMPAIGN_EVENTS.length) {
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
    this.save.freeRace = { ...fr };
    this.persist();
  }
}
