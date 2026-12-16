import './campaign.css';
import {
  CAMPAIGN_ACTS,
  CAMPAIGN_EVENTS,
  CAMPAIGN_INTRO,
  CAMPAIGN_TITLE,
  SPEAKER_COLORS,
  SPEAKER_NAMES,
  getCampaignEvent,
  objectiveText,
  type CampaignEvent,
  type CampaignSpeaker,
  type StoryLine,
} from '../campaign/CampaignData';
import { CampaignProgress } from '../campaign/CampaignProgress';
import { getCampaignMap } from '../maps/campaign/campaignMaps';
import { BIOME_TILE_META } from './BiomeTileArt';
import { POD_MODIFICATIONS, getModificationById } from '../pod/PodConfig';
import {
  AI_DIFFICULTIES,
  RIVALS,
  RIVAL_IDS,
  type AiDifficulty,
  type RivalId,
} from '../race/RivalRoster';
import type { AiRaceEntry, AiRaceEvent, AiRaceStanding } from '../race/AiRaceManager';
import type { PodModificationId } from '../types';

/** Everything main.ts needs to start an AI race. */
export interface AiRaceRequest {
  mapId: string;
  laps: number;
  difficulty: AiDifficulty;
  rivals: AiRaceEntry[];
  featured?: RivalId;
  /** Start order from the front, when the event sets one. */
  grid?: RivalId[];
  /** Campaign event id, or null for a Free Race. */
  eventId: string | null;
}

export interface CampaignRaceOutcome {
  request: AiRaceRequest;
  standings: AiRaceStanding[];
  playerPlace: number;
  totalRacers: number;
}

interface RecordedOutcome extends CampaignRaceOutcome {
  /** Campaign events only: whether the objective was met and the next race unlocked. */
  objectiveMet: boolean;
  unlockedNext: boolean;
}

export interface CampaignUiActions {
  onStartRace: (req: AiRaceRequest) => void;
  /** Leave the campaign screens (back to the home menu). */
  onClose: () => void;
  onSelectModification: (id: PodModificationId) => void;
  getSelectedModification: () => PodModificationId;
}

type Screen = 'hub' | 'briefing' | 'free' | 'results';

const MOD_LABEL: Record<PodModificationId, string> = {
  none: 'Stock',
  nitro: 'Nitro',
  cooled: 'Coolant',
  flying: 'Flying',
};

const DIFFICULTY_ORDER: AiDifficulty[] = ['rookie', 'pro', 'legend'];
const RADIO_MS = 4200;
const MAX_RADIO = 3;

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

function hex(n: number): string {
  return `#${n.toString(16).padStart(6, '0')}`;
}

function formatTime(ms: number): string {
  const total = Math.max(0, Math.round(ms));
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const t = total % 1000;
  return `${m}:${s.toString().padStart(2, '0')}.${t.toString().padStart(3, '0')}`;
}

function ordinal(n: number): string {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

function speakerName(s: CampaignSpeaker): string {
  if (s === 'mags' || s === 'you' || s === 'announcer') return SPEAKER_NAMES[s];
  return RIVALS[s].name;
}

function speakerColor(s: CampaignSpeaker): string {
  if (s === 'mags' || s === 'you' || s === 'announcer') return SPEAKER_COLORS[s];
  return hex(RIVALS[s].primary);
}

function trophyFor(place: number | null): string {
  if (place === 1) return '<span class="cc-trophy cc-trophy-gold" title="Won">🏆</span>';
  if (place === 2) return '<span class="cc-trophy cc-trophy-silver" title="2nd place">🥈</span>';
  if (place === 3) return '<span class="cc-trophy cc-trophy-bronze" title="3rd place">🥉</span>';
  return '';
}

/**
 * Campaign and Free Race screens, plus the in-race position tower and radio feed. Builds its own
 * DOM so the time-trial menus stay untouched.
 */
export class CampaignUi {
  private readonly progress = new CampaignProgress();
  private readonly overlay: HTMLDivElement;
  private readonly card: HTMLDivElement;
  private readonly tower: HTMLDivElement;
  private readonly radio: HTMLDivElement;
  private screen: Screen = 'hub';
  private briefingEvent: CampaignEvent | null = null;
  private lastOutcome: RecordedOutcome | null = null;
  private towerKey = '';

  constructor(private readonly actions: CampaignUiActions) {
    const app = document.getElementById('app') ?? document.body;
    this.overlay = document.createElement('div');
    this.overlay.id = 'cc-overlay';
    this.overlay.className = 'cc-overlay hidden';
    this.overlay.setAttribute('role', 'dialog');
    this.overlay.setAttribute('aria-modal', 'true');
    this.card = document.createElement('div');
    this.card.className = 'cc-card';
    this.overlay.appendChild(this.card);
    app.appendChild(this.overlay);

    const hud = document.getElementById('hud') ?? app;
    this.tower = document.createElement('div');
    this.tower.className = 'cc-tower hidden';
    this.tower.setAttribute('aria-label', 'Race positions');
    // Stacks under the race timer in the top-right HUD column
    (hud.querySelector('.hud-corner-right') ?? hud).appendChild(this.tower);
    this.radio = document.createElement('div');
    this.radio.className = 'cc-radio';
    this.radio.setAttribute('aria-live', 'polite');
    hud.appendChild(this.radio);

    this.card.addEventListener('click', (e) => this.onClick(e));
  }

  // ------------------------------------------------------------------------------------------
  // Screens
  // ------------------------------------------------------------------------------------------

  public isOpen(): boolean {
    return !this.overlay.classList.contains('hidden');
  }

  public openHub(): void {
    this.screen = 'hub';
    this.render();
    this.show();
  }

  public openBriefing(eventId: string): void {
    const ev = getCampaignEvent(eventId);
    if (!ev || !this.progress.isUnlocked(ev)) {
      this.openHub();
      return;
    }
    this.briefingEvent = ev;
    this.screen = 'briefing';
    this.render();
    this.show();
  }

  public openFreeRace(): void {
    this.screen = 'free';
    this.render();
    this.show();
  }

  /** Back to where an AI race was started from (briefing or free race). */
  public openForRequest(req: AiRaceRequest | null): void {
    if (req?.eventId) this.openBriefing(req.eventId);
    else if (req) this.openFreeRace();
    else this.openHub();
  }

  public close(): void {
    this.overlay.classList.add('hidden');
    document.body.classList.remove('cc-open');
  }

  /** Escape / gamepad back: results, briefings and Free Race go to the hub; the hub closes. */
  public back(): void {
    if (this.screen === 'hub') {
      this.close();
      this.actions.onClose();
    } else {
      this.openHub();
    }
  }

  private show(): void {
    this.overlay.classList.remove('hidden');
    // Hides the main menu behind the campaign screens (and keeps gamepad focus off it)
    document.body.classList.add('cc-open');
    this.card.scrollTop = 0;
  }

  /** Records the result (campaign) and shows the results screen. */
  public showResults(outcome: CampaignRaceOutcome): void {
    const ev = outcome.request.eventId ? getCampaignEvent(outcome.request.eventId) : null;
    let objectiveMet = false;
    let unlockedNext = false;
    if (ev) {
      objectiveMet = this.objectiveMet(ev, outcome);
      unlockedNext = this.progress.recordResult(ev, outcome.playerPlace, objectiveMet);
    }
    this.lastOutcome = { ...outcome, objectiveMet, unlockedNext };
    this.screen = 'results';
    this.render();
    this.show();
  }

  private render(): void {
    switch (this.screen) {
      case 'hub':
        this.card.innerHTML = this.renderHub();
        break;
      case 'briefing':
        this.card.innerHTML = this.briefingEvent ? this.renderBriefing(this.briefingEvent) : '';
        break;
      case 'free':
        this.card.innerHTML = this.renderFreeRace();
        break;
      case 'results':
        this.card.innerHTML = this.lastOutcome ? this.renderResults(this.lastOutcome) : '';
        break;
    }
  }

  private difficultyTabs(active: AiDifficulty, action: string): string {
    return `<div class="cc-diff-tabs" role="tablist">${DIFFICULTY_ORDER.map((d) => {
      const def = AI_DIFFICULTIES[d];
      return `<button type="button" class="cc-diff-tab${d === active ? ' is-active' : ''}" data-action="${action}" data-value="${d}" role="tab" aria-selected="${d === active}" title="${esc(def.blurb)}">${esc(def.label)}</button>`;
    }).join('')}</div><div class="cc-diff-blurb">${esc(AI_DIFFICULTIES[active].blurb)}</div>`;
  }

  private renderHub(): string {
    const done = this.progress.completedCount();
    const acts = CAMPAIGN_ACTS.map((act) => {
      const events = CAMPAIGN_EVENTS.filter((e) => e.act === act.number)
        .map((ev) => {
          const map = getCampaignMap(ev.mapId);
          const unlocked = this.progress.isUnlocked(ev);
          const res = this.progress.result(ev);
          const featured = RIVALS[ev.featured];
          const status = res.completed
            ? `<span class="cc-status cc-status-done">${trophyFor(res.bestPlace)} ${res.bestPlace ? ordinal(res.bestPlace) : 'Done'}</span>`
            : unlocked
              ? '<span class="cc-status cc-status-open">Ready</span>'
              : '<span class="cc-status cc-status-locked">🔒 Locked</span>';
          return `
            <button type="button" class="cc-event${unlocked ? '' : ' is-locked'}${res.completed ? ' is-done' : ''}" data-action="briefing" data-value="${ev.id}" ${unlocked ? '' : 'disabled'}>
              <span class="cc-event-num">${ev.number}</span>
              <span class="cc-event-main">
                <span class="cc-event-title">${esc(ev.title)}</span>
                <span class="cc-event-track">${esc(map?.name ?? ev.mapId)} · ${ev.laps} laps · ${esc(BIOME_TILE_META[map?.biome ?? 'desert'].label)}</span>
                <span class="cc-event-obj">${esc(objectiveText(ev.objective, (id) => RIVALS[id].name))}</span>
              </span>
              <span class="cc-event-side">
                <span class="cc-event-rival" style="--rival:${hex(featured.primary)}">${esc(featured.name)}</span>
                ${status}
              </span>
            </button>`;
        })
        .join('');
      return `
        <section class="cc-act">
          <div class="cc-act-head"><span class="cc-act-num">Act ${['I', 'II', 'III', 'IV'][act.number - 1]}</span><span class="cc-act-title">${esc(act.title)}</span></div>
          <p class="cc-act-blurb">${esc(act.blurb)}</p>
          <div class="cc-event-list">${events}</div>
        </section>`;
    }).join('');
    return `
      <div class="cc-header">
        <button type="button" class="btn btn-secondary cc-back" data-action="close">← Back</button>
        <div class="cc-title-wrap">
          <h2 class="cc-title">${esc(CAMPAIGN_TITLE)}</h2>
          <div class="cc-subtitle">AI race campaign · ${done} / ${CAMPAIGN_EVENTS.length} races won</div>
        </div>
        <button type="button" class="btn btn-secondary cc-free-btn" data-action="free">Free Race</button>
      </div>
      <p class="cc-intro">${esc(CAMPAIGN_INTRO)}</p>
      <div class="cc-block">
        <div class="cc-block-title">Rival difficulty</div>
        ${this.difficultyTabs(this.progress.difficulty, 'difficulty')}
      </div>
      ${acts}`;
  }

  private podPicker(): string {
    const sel = this.actions.getSelectedModification();
    const def = getModificationById(sel);
    return `
      <div class="cc-pod-grid" role="tablist">${POD_MODIFICATIONS.map(
        (m) =>
          `<button type="button" class="cc-pod${m.id === sel ? ' is-active' : ''}" data-action="pod" data-value="${m.id}" style="--pod:${m.accentColor}" role="tab" aria-selected="${m.id === sel}">${esc(m.shortName)}</button>`
      ).join('')}</div>
      <div class="cc-pod-summary">${esc(def.summary)}</div>`;
  }

  private rivalCards(rivals: AiRaceEntry[]): string {
    return rivals
      .map((r) => {
        const def = RIVALS[r.id];
        const mod = r.mod ?? (def.mod === 'adaptive' ? 'nitro' : def.mod);
        return `
          <div class="cc-rival" style="--rival:${hex(def.primary)};--rival2:${hex(def.accent)}">
            <span class="cc-rival-chip">${esc(def.tag)}</span>
            <span class="cc-rival-main">
              <span class="cc-rival-name">${esc(def.name)}</span>
              <span class="cc-rival-title">${esc(def.title)}</span>
            </span>
            <span class="cc-rival-mod cc-mod-${mod}">${MOD_LABEL[mod]}</span>
          </div>`;
      })
      .join('');
  }

  private dialogue(lines: StoryLine[]): string {
    return `<div class="cc-dialogue">${lines
      .map(
        (l) => `
        <div class="cc-line" style="--speaker:${speakerColor(l.speaker)}">
          <span class="cc-line-who">${esc(speakerName(l.speaker))}</span>
          <span class="cc-line-text">${esc(l.text)}</span>
        </div>`
      )
      .join('')}</div>`;
  }

  private renderBriefing(ev: CampaignEvent): string {
    const map = getCampaignMap(ev.mapId);
    const res = this.progress.result(ev);
    const best = res.bestPlace ? `<span class="cc-best">Best: ${trophyFor(res.bestPlace)} ${ordinal(res.bestPlace)}</span>` : '';
    return `
      <div class="cc-header">
        <button type="button" class="btn btn-secondary cc-back" data-action="hub">← Campaign</button>
        <div class="cc-title-wrap">
          <div class="cc-eyebrow">Act ${['I', 'II', 'III', 'IV'][ev.act - 1]} · Race ${ev.number} of ${CAMPAIGN_EVENTS.length}</div>
          <h2 class="cc-title">${esc(ev.title)}</h2>
          <div class="cc-subtitle">${esc(map?.name ?? ev.mapId)} · ${esc(map?.subtitle ?? '')}</div>
        </div>
        <span class="cc-header-spacer"></span>
      </div>
      ${this.dialogue(ev.briefing)}
      <div class="cc-objective">
        <span class="cc-objective-label">Objective</span>
        <span class="cc-objective-text">${esc(objectiveText(ev.objective, (id) => RIVALS[id].name))}</span>
        <span class="cc-objective-meta">${ev.laps} laps · ${esc(AI_DIFFICULTIES[this.progress.difficulty].label)} rivals ${best}</span>
      </div>
      <div class="cc-track-desc">${esc(map?.description ?? '')}</div>
      <div class="cc-tip"><strong>Mags' tip:</strong> ${esc(ev.tip)}</div>
      <div class="cc-block">
        <div class="cc-block-title">On the grid</div>
        <div class="cc-rival-grid">${this.rivalCards(ev.rivals)}</div>
      </div>
      <div class="cc-block">
        <div class="cc-block-title">Your pod</div>
        ${this.podPicker()}
      </div>
      <div class="cc-actions">
        <button type="button" class="btn btn-primary cc-race-btn" data-action="race-event" data-value="${ev.id}">Race</button>
      </div>`;
  }

  private renderFreeRace(): string {
    const fr = this.progress.freeRace;
    const ids = this.progress.freeRaceMapIds();
    const mapId = fr.mapId && ids.includes(fr.mapId) ? fr.mapId : ids[0];
    const tracks = ids
      .map((id) => {
        const m = getCampaignMap(id);
        if (!m) return '';
        return `<button type="button" class="cc-track${id === mapId ? ' is-active' : ''}" data-action="free-map" data-value="${id}">
            <span class="cc-track-name">${esc(m.name)}</span>
            <span class="cc-track-meta">${esc(BIOME_TILE_META[m.biome ?? 'desert'].label)} · ${esc(m.subtitle)}</span>
          </button>`;
      })
      .join('');
    const stepper = (label: string, action: string, value: number, min: number, max: number): string => `
      <div class="cc-stepper">
        <span class="cc-stepper-label">${label}</span>
        <button type="button" class="cc-step" data-action="${action}" data-value="-1" ${value <= min ? 'disabled' : ''} aria-label="Fewer">−</button>
        <span class="cc-step-val">${value}</span>
        <button type="button" class="cc-step" data-action="${action}" data-value="1" ${value >= max ? 'disabled' : ''} aria-label="More">+</button>
      </div>`;
    const locked = CAMPAIGN_EVENTS.length - ids.length;
    return `
      <div class="cc-header">
        <button type="button" class="btn btn-secondary cc-back" data-action="hub">← Campaign</button>
        <div class="cc-title-wrap">
          <h2 class="cc-title">Free Race</h2>
          <div class="cc-subtitle">Any unlocked campaign track, your rules</div>
        </div>
        <span class="cc-header-spacer"></span>
      </div>
      <div class="cc-block">
        <div class="cc-block-title">Track</div>
        <div class="cc-track-grid">${tracks}</div>
        ${locked > 0 ? `<div class="cc-hint">${locked} more track${locked === 1 ? '' : 's'} unlock as you progress through the campaign.</div>` : ''}
      </div>
      <div class="cc-block cc-steppers">
        ${stepper('Laps', 'free-laps', fr.laps, 1, 5)}
        ${stepper('Rivals', 'free-opponents', fr.opponents, 1, 7)}
      </div>
      <div class="cc-block">
        <div class="cc-block-title">Rival difficulty</div>
        ${this.difficultyTabs(fr.difficulty, 'free-difficulty')}
      </div>
      <div class="cc-block">
        <div class="cc-block-title">Your pod</div>
        ${this.podPicker()}
      </div>
      <div class="cc-actions">
        <button type="button" class="btn btn-primary cc-race-btn" data-action="race-free" data-value="${mapId}">Race</button>
      </div>`;
  }

  private renderResults(o: RecordedOutcome): string {
    const ev = o.request.eventId ? getCampaignEvent(o.request.eventId) : null;
    let objectiveHtml = '';
    let story = '';
    let actions = '';
    if (ev) {
      const met = o.objectiveMet;
      const unlockedNext = o.unlockedNext;
      const next = CAMPAIGN_EVENTS[ev.number] ?? null;
      objectiveHtml = `
        <div class="cc-objective ${met ? 'is-met' : 'is-failed'}">
          <span class="cc-objective-label">${met ? 'Objective complete' : 'Objective failed'}</span>
          <span class="cc-objective-text">${esc(objectiveText(ev.objective, (id) => RIVALS[id].name))}</span>
          ${unlockedNext && next ? `<span class="cc-objective-meta">Unlocked: Race ${next.number}, ${esc(next.title)}</span>` : ''}
          ${met && !next ? '<span class="cc-objective-meta">You are the Canyon Crown champion!</span>' : ''}
        </div>`;
      story = this.dialogue(met ? ev.outroWin : ev.outroLose);
      actions = `
        <button type="button" class="btn btn-secondary" data-action="hub">Campaign</button>
        <button type="button" class="btn btn-secondary" data-action="retry">Retry</button>
        ${met && next && this.progress.isUnlocked(next) ? `<button type="button" class="btn btn-primary" data-action="briefing" data-value="${next.id}">Next race →</button>` : ''}`;
    } else {
      actions = `
        <button type="button" class="btn btn-secondary" data-action="free">Free Race</button>
        <button type="button" class="btn btn-primary" data-action="retry">Race again</button>`;
    }
    const rows = o.standings
      .map((s, i) => {
        const place = i + 1;
        const time =
          s.finishedMs !== null
            ? formatTime(s.finishedMs)
            : s.estimatedMs !== null
              ? `~${formatTime(s.estimatedMs)}`
              : 'DNF';
        const best = s.bestLapMs !== null ? formatTime(s.bestLapMs) : '—';
        const mod = MOD_LABEL[s.mod];
        return `<tr class="${s.isPlayer ? 'is-player' : ''}">
            <td class="cc-res-pos">${place <= 3 ? trophyFor(place) : place}</td>
            <td><span class="cc-dot" style="background:${s.color}"></span>${esc(s.name)}</td>
            <td class="cc-res-mod cc-mod-${s.mod}">${mod}</td>
            <td class="cc-res-time">${time}</td>
            <td class="cc-res-lap">${best}</td>
          </tr>`;
      })
      .join('');
    const title =
      o.playerPlace === 1 ? 'Victory!' : `${ordinal(o.playerPlace)} of ${o.totalRacers}`;
    const map = getCampaignMap(o.request.mapId);
    return `
      <div class="cc-header">
        <span class="cc-header-spacer"></span>
        <div class="cc-title-wrap">
          <div class="cc-eyebrow">${ev ? `Race ${ev.number} · ${esc(ev.title)}` : 'Free Race'}</div>
          <h2 class="cc-title">${title}</h2>
          <div class="cc-subtitle">${esc(map?.name ?? '')} · ${o.request.laps} laps · ${esc(AI_DIFFICULTIES[o.request.difficulty].label)} rivals</div>
        </div>
        <span class="cc-header-spacer"></span>
      </div>
      ${objectiveHtml}
      <div class="cc-results-wrap">
        <table class="cc-results">
          <thead><tr><th>#</th><th>Pilot</th><th>Pod</th><th>Time</th><th>Best lap</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <div class="cc-hint">Races against rivals are not saved to time trial records. Unfinished rivals show a projected time.</div>
      </div>
      ${story}
      <div class="cc-actions">${actions}</div>`;
  }

  private objectiveMet(ev: CampaignEvent, o: CampaignRaceOutcome): boolean {
    switch (ev.objective.kind) {
      case 'podium':
        return o.playerPlace <= 3;
      case 'win':
        return o.playerPlace === 1;
      case 'beat': {
        const target = RIVALS[ev.objective.rival].name;
        const idxPlayer = o.standings.findIndex((s) => s.isPlayer);
        const idxRival = o.standings.findIndex((s) => !s.isPlayer && s.name === target);
        return idxPlayer >= 0 && (idxRival < 0 || idxPlayer < idxRival);
      }
    }
  }

  // ------------------------------------------------------------------------------------------
  // Actions
  // ------------------------------------------------------------------------------------------

  private onClick(e: MouseEvent): void {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
    if (!el || (el as HTMLButtonElement).disabled) return;
    const action = el.dataset.action ?? '';
    const value = el.dataset.value ?? '';
    switch (action) {
      case 'close':
        this.close();
        this.actions.onClose();
        return;
      case 'hub':
        this.openHub();
        return;
      case 'free':
        this.openFreeRace();
        return;
      case 'briefing':
        this.openBriefing(value);
        return;
      case 'difficulty':
        this.progress.setDifficulty(value as AiDifficulty);
        this.render();
        return;
      case 'pod':
        this.actions.onSelectModification(value as PodModificationId);
        this.render();
        return;
      case 'free-map':
      case 'free-laps':
      case 'free-opponents':
      case 'free-difficulty': {
        const fr = this.progress.freeRace;
        if (action === 'free-map') fr.mapId = value;
        if (action === 'free-laps') fr.laps = Math.max(1, Math.min(5, fr.laps + Number(value)));
        if (action === 'free-opponents') fr.opponents = Math.max(1, Math.min(7, fr.opponents + Number(value)));
        if (action === 'free-difficulty') fr.difficulty = value as AiDifficulty;
        this.progress.setFreeRace(fr);
        this.render();
        return;
      }
      case 'race-event': {
        const ev = getCampaignEvent(value);
        if (!ev) return;
        this.start({
          mapId: ev.mapId,
          laps: ev.laps,
          difficulty: this.progress.difficulty,
          rivals: ev.rivals.map((r) => ({ id: r.id, mod: r.mod })),
          featured: ev.featured,
          grid: ev.grid,
          eventId: ev.id,
        });
        return;
      }
      case 'race-free':
        this.start(this.freeRaceRequest(value));
        return;
      case 'retry':
        // Same grid, laps and difficulty as the race just run
        if (this.lastOutcome) this.start(this.lastOutcome.request);
        return;
    }
  }

  private start(req: AiRaceRequest): void {
    this.close();
    this.actions.onStartRace(req);
  }

  /** Free Race grid: rivals met in unlocked events first, mods as they run them in the campaign. */
  private freeRaceRequest(mapId: string): AiRaceRequest {
    const fr = this.progress.freeRace;
    const seen: AiRaceEntry[] = [];
    const add = (id: RivalId, mod: PodModificationId): void => {
      if (!seen.some((r) => r.id === id)) seen.push({ id, mod });
    };
    for (const ev of CAMPAIGN_EVENTS) {
      if (!this.progress.isUnlocked(ev)) continue;
      for (const r of ev.rivals) add(r.id, r.mod);
    }
    for (const id of RIVAL_IDS) {
      if (seen.length >= 12) break;
      const d = RIVALS[id];
      add(id, d.mod === 'adaptive' ? 'nitro' : d.mod);
    }
    // Shuffle so every free race brings a different grid
    for (let i = seen.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [seen[i], seen[j]] = [seen[j], seen[i]];
    }
    const rivals = seen.slice(0, fr.opponents);
    return {
      mapId,
      laps: fr.laps,
      difficulty: fr.difficulty,
      rivals,
      featured: rivals[0]?.id,
      eventId: null,
    };
  }

  // ------------------------------------------------------------------------------------------
  // In-race HUD: position tower and radio feed
  // ------------------------------------------------------------------------------------------

  public setRaceHudVisible(visible: boolean): void {
    this.tower.classList.toggle('hidden', !visible);
    document.body.classList.toggle('cc-racing', visible);
    if (!visible) {
      this.radio.innerHTML = '';
      this.towerKey = '';
    }
  }

  public updateTower(standings: AiRaceStanding[]): void {
    const playerIdx = standings.findIndex((s) => s.isPlayer);
    // Show the leader, then a window around the player (shorter on short screens)
    const compact = window.innerHeight < 520;
    const reach = compact ? 1 : 2;
    const maxRows = compact ? 4 : 6;
    const shown = new Set<number>([0]);
    for (let i = Math.max(0, playerIdx - reach); i <= Math.min(standings.length - 1, playerIdx + reach); i++) shown.add(i);
    for (let i = 0; shown.size < Math.min(maxRows, standings.length) && i < standings.length; i++) shown.add(i);
    const idx = [...shown].sort((a, b) => a - b);
    const leader = standings[0];
    const rows = idx.map((i, k) => {
      const s = standings[i];
      let gap = '';
      if (i > 0) {
        if (s.finishedMs !== null && leader.finishedMs !== null) gap = `+${((s.finishedMs - leader.finishedMs) / 1000).toFixed(1)}s`;
        else gap = `+${Math.max(0, Math.round(leader.progress - s.progress))} m`;
      } else if (s.finishedMs !== null) {
        gap = 'FIN';
      }
      const sep = k > 0 && i > idx[k - 1] + 1 ? '<div class="cc-tower-sep"></div>' : '';
      return `${sep}<div class="cc-tower-row${s.isPlayer ? ' is-player' : ''}${s.finishedMs !== null ? ' is-fin' : ''}"><span class="cc-tower-pos">${i + 1}</span><span class="cc-tower-bar" style="background:${s.color}"></span><span class="cc-tower-tag">${esc(s.tag)}</span><span class="cc-tower-gap">${gap}</span></div>`;
    });
    const key = rows.join('');
    if (key === this.towerKey) return;
    this.towerKey = key;
    this.tower.innerHTML = key;
  }

  public pushRadio(ev: AiRaceEvent): void {
    const el = document.createElement('div');
    el.className = `cc-radio-msg cc-radio-${ev.kind}`;
    el.style.setProperty('--rival', hex(ev.rival.primary));
    el.innerHTML = `<span class="cc-radio-who">${esc(ev.rival.name)}</span><span class="cc-radio-text">${esc(ev.text)}</span>`;
    this.radio.appendChild(el);
    while (this.radio.children.length > MAX_RADIO) this.radio.firstElementChild?.remove();
    window.setTimeout(() => {
      el.classList.add('is-leaving');
      window.setTimeout(() => el.remove(), 400);
    }, RADIO_MS);
  }
}
