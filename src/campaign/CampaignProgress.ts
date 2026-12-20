import { isRaceFormat, type RaceFormat } from '../race/RaceFormat';
import { RIVAL_IDS, type RivalId } from '../race/RivalRoster';
import { CAMPAIGN_EVENTS, SIDE_EVENTS, STORY_RACES, getCampaignEvent, type CampaignEvent } from './CampaignData';

/** Best result per campaign event. */
export interface CampaignEventResult {
  completed: boolean;
  /** Best finishing position (1 = win). */
  bestPlace: number | null;
}

export interface FreeRaceSettings {
  mapId: string | null;
  format: RaceFormat;
  laps: number;
  opponents: number;
  /** Opponent picked for duels (null = not picked yet). */
  duelRival: RivalId | null;
}

/** A knockout needs a field: with a single rival it would just be a one-lap duel. */
export const KNOCKOUT_MIN_RIVALS = 2;

interface CampaignSave {
  version: 1;
  /** Highest story race the player may start (1-based). */
  unlocked: number;
  results: Record<string, CampaignEventResult>;
  /** Free race settings, remembered between visits. */
  freeRace: FreeRaceSettings;
}

const STORAGE_KEY = 'podmania_campaign_v1';

function defaultSave(): CampaignSave {
  return {
    version: 1,
    unlocked: 1,
    results: {},
    freeRace: { mapId: null, format: 'race', laps: 3, opponents: 5, duelRival: null },
  };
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
      if (typeof data.unlocked === 'number' && Number.isFinite(data.unlocked)) {
        base.unlocked = Math.max(1, Math.min(STORY_RACES.length, Math.floor(data.unlocked)));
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
        if (isRaceFormat(fr.format)) base.freeRace.format = fr.format;
        if (RIVAL_IDS.includes(fr.duelRival as RivalId)) base.freeRace.duelRival = fr.duelRival as RivalId;
        if (typeof fr.laps === 'number' && Number.isFinite(fr.laps)) {
          base.freeRace.laps = Math.max(1, Math.min(5, Math.round(fr.laps)));
        }
        if (typeof fr.opponents === 'number' && Number.isFinite(fr.opponents)) {
          base.freeRace.opponents = Math.max(1, Math.min(7, Math.round(fr.opponents)));
        }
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

  /** Story races open one after the other, side events once the race before them is completed. */
  public isUnlocked(ev: CampaignEvent): boolean {
    if (this.unlockAll) return true;
    if (ev.number !== null) return ev.number <= this.save.unlocked;
    const race = ev.after ? getCampaignEvent(ev.after) : null;
    return race !== null && this.result(race).completed;
  }

  public result(ev: CampaignEvent): CampaignEventResult {
    return this.save.results[ev.id] ?? { completed: false, bestPlace: null };
  }

  public completedStoryRaces(): number {
    return STORY_RACES.filter((ev) => this.result(ev).completed).length;
  }

  public completedSideEvents(): number {
    return SIDE_EVENTS.filter((ev) => this.result(ev).completed).length;
  }

  /**
   * Records a finished race (`place` null = no place worth keeping). Returns the events this
   * result opened.
   */
  public recordResult(ev: CampaignEvent, place: number | null, objectiveMet: boolean): CampaignEvent[] {
    const locked = CAMPAIGN_EVENTS.filter((e) => !this.isUnlocked(e));
    const prev = this.result(ev);
    const validPlace = place !== null && Number.isFinite(place) && place >= 1 ? Math.floor(place) : null;
    const bestPlace =
      validPlace === null
        ? prev.bestPlace
        : prev.bestPlace === null
          ? validPlace
          : Math.min(prev.bestPlace, validPlace);
    this.save.results[ev.id] = { completed: prev.completed || objectiveMet, bestPlace };
    // Never let `?campaign=unlockall` permanently write higher unlock progression to storage.
    if (!this.unlockAll && objectiveMet && ev.number !== null) {
      this.save.unlocked = Math.max(this.save.unlocked, Math.min(STORY_RACES.length, ev.number + 1));
    }
    this.persist();
    return locked.filter((e) => this.isUnlocked(e));
  }

  /** Tracks available in Free Race: every unlocked story race's track. */
  public freeRaceMapIds(): string[] {
    return STORY_RACES.filter((ev) => this.isUnlocked(ev)).map((ev) => ev.mapId);
  }

  public get freeRace(): FreeRaceSettings {
    return { ...this.save.freeRace };
  }

  public setFreeRace(fr: FreeRaceSettings): void {
    const cur = this.save.freeRace;
    this.save.freeRace = {
      mapId: typeof fr.mapId === 'string' ? fr.mapId : null,
      format: fr.format,
      duelRival: fr.duelRival,
      laps: Number.isFinite(fr.laps) ? Math.max(1, Math.min(5, Math.round(fr.laps))) : cur.laps,
      opponents: Number.isFinite(fr.opponents) ? Math.max(1, Math.min(7, Math.round(fr.opponents))) : cur.opponents,
    };
    this.persist();
  }
}
