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
import { CampaignProgress, isAiDifficulty } from '../campaign/CampaignProgress';
import { getCampaignMap } from '../maps/campaign/campaignMaps';
import { BIOME_TILE_META } from './BiomeTileArt';
import { POD_MODIFICATIONS, getModificationById } from '../pod/PodConfig';
import {
  AI_DIFFICULTIES,
  RIVALS,
  RIVAL_IDS,
  contrastTextForHex,
  hexColor,
  resolveRivalMod,
  rivalUiColor,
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
  /** Called when navigating away from post-race results into hub/briefing/free race. */
  onLeaveResults?: () => void;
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

const ACT_ROMAN = ['I', 'II', 'III', 'IV'] as const;

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

function actRoman(act: number): string {
  return ACT_ROMAN[act - 1] ?? String(act);
}

function lapsLabel(laps: number): string {
  return `${laps} ${laps === 1 ? 'lap' : 'laps'}`;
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
  if (s === 'mags' || s === 'announcer') return SPEAKER_NAMES[s];
  return RIVALS[s].name;
}

function speakerColor(s: CampaignSpeaker): string {
  if (s === 'mags' || s === 'announcer') return SPEAKER_COLORS[s];
  return rivalUiColor(RIVALS[s]);
}

function isModId(v: string): v is PodModificationId {
  return POD_MODIFICATIONS.some((m) => m.id === v);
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
  private openerEl: HTMLElement | null = null;
  private readonly radioTimers = new Set<number>();
  private readonly onClickBound: (e: MouseEvent) => void;
  private readonly onKeyDownBound: (e: KeyboardEvent) => void;

  constructor(private readonly actions: CampaignUiActions) {
    const app = document.getElementById('app') ?? document.body;
    this.overlay = document.createElement('div');
    this.overlay.id = 'cc-overlay';
    this.overlay.className = 'cc-overlay hidden';
    this.overlay.setAttribute('role', 'dialog');
    this.overlay.setAttribute('aria-modal', 'true');
    this.overlay.setAttribute('aria-labelledby', 'cc-title');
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

    this.onClickBound = (e) => this.onClick(e);
    this.onKeyDownBound = (e) => this.onKeyDown(e);
    this.card.addEventListener('click', this.onClickBound);
    this.overlay.addEventListener('keydown', this.onKeyDownBound);
  }

  public dispose(): void {
    this.clearRadioTimers();
    this.card.removeEventListener('click', this.onClickBound);
    this.overlay.removeEventListener('keydown', this.onKeyDownBound);
    this.close();
    this.setRaceHudVisible(false);
    this.overlay.remove();
    this.tower.remove();
    this.radio.remove();
  }

  // ------------------------------------------------------------------------------------------
  // Screens
  // ------------------------------------------------------------------------------------------

  public isOpen(): boolean {
    return !this.overlay.classList.contains('hidden');
  }

  public openHub(): void {
    const fromResults = this.screen === 'results' && this.isOpen();
    this.screen = 'hub';
    this.render();
    this.show();
    if (fromResults) this.actions.onLeaveResults?.();
  }

  public openBriefing(eventId: string): void {
    const ev = getCampaignEvent(eventId);
    if (!ev || !this.progress.isUnlocked(ev)) {
      this.openHub();
      return;
    }
    const fromResults = this.screen === 'results' && this.isOpen();
    this.briefingEvent = ev;
    this.screen = 'briefing';
    this.render();
    this.show();
    if (fromResults) this.actions.onLeaveResults?.();
  }

  public openFreeRace(): void {
    const fromResults = this.screen === 'results' && this.isOpen();
    this.screen = 'free';
    this.render();
    this.show();
    if (fromResults) this.actions.onLeaveResults?.();
  }

  /** Back to where an AI race was started from (briefing or free race). */
  public openForRequest(req: AiRaceRequest | null): void {
    if (req?.eventId) this.openBriefing(req.eventId);
    else if (req) this.openFreeRace();
    else this.openHub();
  }

  public close(): void {
    const wasOpen = this.isOpen();
    this.overlay.classList.add('hidden');
    document.body.classList.remove('cc-open');
    if (wasOpen && this.openerEl && this.openerEl.isConnected) {
      this.openerEl.focus();
    }
    this.openerEl = null;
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
    if (!this.isOpen() && document.activeElement instanceof HTMLElement) {
      this.openerEl = document.activeElement;
    }
    this.overlay.dataset.screen = this.screen;
    this.overlay.classList.remove('hidden');
    // Hides the main menu behind the campaign screens (and keeps gamepad focus off it)
    document.body.classList.add('cc-open');
    this.card.scrollTop = 0;
    const focusTarget = this.card.querySelector<HTMLElement>(
      '.cc-race-btn, .cc-actions .btn-primary, .cc-event:not(:disabled), button:not(:disabled)'
    );
    focusTarget?.focus({ preventScroll: true });
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (e.key !== 'Tab' || !this.isOpen()) return;
    const focusables = Array.from(
      this.card.querySelectorAll<HTMLElement>('button:not(:disabled), [tabindex]:not([tabindex="-1"])')
    );
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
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
    return `<div class="cc-diff-tabs" role="radiogroup" aria-label="Rival difficulty">${DIFFICULTY_ORDER.map((d) => {
      const def = AI_DIFFICULTIES[d];
      return `<button type="button" class="cc-diff-tab${d === active ? ' is-active' : ''}" data-action="${action}" data-value="${d}" role="radio" aria-checked="${d === active}" title="${esc(def.blurb)}">${esc(def.label)}</button>`;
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
                <span class="cc-event-track">${esc(map?.name ?? ev.mapId)} · ${lapsLabel(ev.laps)} · ${esc(BIOME_TILE_META[map?.biome ?? 'desert'].label)}</span>
                <span class="cc-event-obj">${esc(objectiveText(ev.objective, (id) => RIVALS[id].name))}</span>
              </span>
              <span class="cc-event-side">
                <span class="cc-event-rival" style="--rival:${rivalUiColor(featured)}">${esc(featured.name)}</span>
                ${status}
              </span>
            </button>`;
        })
        .join('');
      return `
        <section class="cc-act">
          <div class="cc-act-head"><span class="cc-act-num">Act ${actRoman(act.number)}</span><span class="cc-act-title">${esc(act.title)}</span></div>
          <p class="cc-act-blurb">${esc(act.blurb)}</p>
          <div class="cc-event-list">${events}</div>
        </section>`;
    }).join('');
    return `
      <div class="cc-header">
        <button type="button" class="btn btn-secondary cc-back" data-action="close">← Back</button>
        <div class="cc-title-wrap">
          <h2 class="cc-title" id="cc-title">${esc(CAMPAIGN_TITLE)}</h2>
          <div class="cc-subtitle">AI race campaign · ${done} / ${CAMPAIGN_EVENTS.length} events completed</div>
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
      <div class="cc-pod-grid" role="radiogroup" aria-label="Your pod">${POD_MODIFICATIONS.map(
        (m) =>
          `<button type="button" class="cc-pod${m.id === sel ? ' is-active' : ''}" data-action="pod" data-value="${m.id}" style="--pod:${esc(m.accentColor)}" role="radio" aria-checked="${m.id === sel}">${esc(m.shortName)}</button>`
      ).join('')}</div>
      <div class="cc-pod-summary">${esc(def.summary)}</div>`;
  }

  private rivalCards(rivals: AiRaceEntry[]): string {
    return rivals
      .map((r) => {
        const def = RIVALS[r.id];
        const mod = resolveRivalMod(def, r.mod);
        const primary = rivalUiColor(def);
        const accent = hexColor(def.accent);
        const chipFg = contrastTextForHex(primary);
        return `
          <div class="cc-rival" style="--rival:${primary};--rival2:${accent};--rival-fg:${chipFg}">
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
          <div class="cc-eyebrow">Act ${actRoman(ev.act)} · Race ${ev.number} of ${CAMPAIGN_EVENTS.length}</div>
          <h2 class="cc-title" id="cc-title">${esc(ev.title)}</h2>
          <div class="cc-subtitle">${esc(map?.name ?? ev.mapId)} · ${esc(map?.subtitle ?? '')}</div>
        </div>
        <span class="cc-header-spacer"></span>
      </div>
      ${this.dialogue(ev.briefing)}
      <div class="cc-objective">
        <span class="cc-objective-label">Objective</span>
        <span class="cc-objective-text">${esc(objectiveText(ev.objective, (id) => RIVALS[id].name))}</span>
        <span class="cc-objective-meta">${lapsLabel(ev.laps)} · ${esc(AI_DIFFICULTIES[this.progress.difficulty].label)} rivals ${best}</span>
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
    const stepper = (label: string, action: string, value: number, min: number, max: number): string => {
      const noun = label.toLowerCase();
      return `
      <div class="cc-stepper" data-stepper="${action}" data-min="${min}" data-max="${max}">
        <span class="cc-stepper-label">${label}</span>
        <button type="button" class="cc-step" data-action="${action}" data-value="-1" ${value <= min ? 'disabled' : ''} aria-label="Fewer ${noun}">−</button>
        <span class="cc-step-val">${value}</span>
        <button type="button" class="cc-step" data-action="${action}" data-value="1" ${value >= max ? 'disabled' : ''} aria-label="More ${noun}">+</button>
      </div>`;
    };
    const locked = CAMPAIGN_EVENTS.length - ids.length;
    return `
      <div class="cc-header">
        <button type="button" class="btn btn-secondary cc-back" data-action="hub">← Campaign</button>
        <div class="cc-title-wrap">
          <h2 class="cc-title" id="cc-title">Free Race</h2>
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
      const next = CAMPAIGN_EVENTS.find((e) => e.number === ev.number + 1) ?? null;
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
            <td><span class="cc-dot" style="background:${esc(s.color)}"></span>${esc(s.name)}</td>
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
      <div class="cc-header cc-header-centered">
        <span class="cc-header-spacer"></span>
        <div class="cc-title-wrap">
          <div class="cc-eyebrow">${ev ? `Race ${ev.number} · ${esc(ev.title)}` : 'Free Race'}</div>
          <h2 class="cc-title" id="cc-title">${title}</h2>
          <div class="cc-subtitle">${esc(map?.name ?? '')} · ${lapsLabel(o.request.laps)} · ${esc(AI_DIFFICULTIES[o.request.difficulty].label)} rivals</div>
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
        return o.playerPlace >= 1 && o.playerPlace <= 3;
      case 'win':
        return o.playerPlace === 1;
      case 'beat': {
        const targetRival = ev.objective.rival;
        const idxPlayer = o.standings.findIndex((s) => s.isPlayer);
        const idxRival = o.standings.findIndex((s) => !s.isPlayer && s.rivalId === targetRival);
        return idxPlayer >= 0 && idxRival >= 0 && idxPlayer < idxRival;
      }
    }
  }

  // ------------------------------------------------------------------------------------------
  // In-place control updates (keeps keyboard & gamepad focus intact without wiping innerHTML)
  // ------------------------------------------------------------------------------------------

  private syncDifficultyTabsInPlace(action: string, active: AiDifficulty): void {
    this.card.querySelectorAll<HTMLElement>(`[data-action="${action}"]`).forEach((btn) => {
      const isAct = btn.dataset.value === active;
      btn.classList.toggle('is-active', isAct);
      btn.setAttribute('aria-checked', String(isAct));
    });
    const blurb = this.card.querySelector<HTMLElement>('.cc-diff-blurb');
    if (blurb) blurb.textContent = AI_DIFFICULTIES[active].blurb;
  }

  private syncPodPickerInPlace(selected: PodModificationId): void {
    this.card.querySelectorAll<HTMLElement>('[data-action="pod"]').forEach((btn) => {
      const isAct = btn.dataset.value === selected;
      btn.classList.toggle('is-active', isAct);
      btn.setAttribute('aria-checked', String(isAct));
    });
    const summary = this.card.querySelector<HTMLElement>('.cc-pod-summary');
    if (summary) summary.textContent = getModificationById(selected).summary;
  }

  private syncFreeMapInPlace(mapId: string): void {
    this.card.querySelectorAll<HTMLElement>('[data-action="free-map"]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.value === mapId);
    });
    const raceBtn = this.card.querySelector<HTMLElement>('[data-action="race-free"]');
    if (raceBtn) raceBtn.dataset.value = mapId;
  }

  private syncStepperInPlace(action: string, value: number, clicked: HTMLElement): void {
    const wrap = this.card.querySelector<HTMLElement>(`[data-stepper="${action}"]`);
    if (!wrap) return;
    const min = Number(wrap.dataset.min ?? '1');
    const max = Number(wrap.dataset.max ?? '5');
    const valEl = wrap.querySelector<HTMLElement>('.cc-step-val');
    if (valEl) valEl.textContent = String(value);
    const dec = wrap.querySelector<HTMLButtonElement>('[data-value="-1"]');
    const inc = wrap.querySelector<HTMLButtonElement>('[data-value="1"]');
    if (dec) dec.disabled = value <= min;
    if (inc) inc.disabled = value >= max;
    // If the button just clicked reached its limit and became disabled, move focus to its sibling.
    if (clicked === dec && dec?.disabled && inc && !inc.disabled) inc.focus();
    else if (clicked === inc && inc?.disabled && dec && !dec.disabled) dec.focus();
  }

  // ------------------------------------------------------------------------------------------
  // Actions
  // ------------------------------------------------------------------------------------------

  private onClick(e: MouseEvent): void {
    const target = e.target instanceof Element ? e.target : null;
    const el = target?.closest<HTMLElement>('[data-action]');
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
        if (!isAiDifficulty(value)) return;
        this.progress.setDifficulty(value);
        this.syncDifficultyTabsInPlace('difficulty', value);
        return;
      case 'pod':
        if (!isModId(value)) return;
        this.actions.onSelectModification(value);
        this.syncPodPickerInPlace(value);
        return;
      case 'free-map':
      case 'free-laps':
      case 'free-opponents':
      case 'free-difficulty': {
        const fr = this.progress.freeRace;
        if (action === 'free-map') {
          if (!this.progress.freeRaceMapIds().includes(value)) return;
          fr.mapId = value;
          this.progress.setFreeRace(fr);
          this.syncFreeMapInPlace(value);
          return;
        }
        if (action === 'free-laps') {
          fr.laps = Math.max(1, Math.min(5, fr.laps + Number(value)));
          this.progress.setFreeRace(fr);
          this.syncStepperInPlace('free-laps', fr.laps, el);
          return;
        }
        if (action === 'free-opponents') {
          fr.opponents = Math.max(1, Math.min(7, fr.opponents + Number(value)));
          this.progress.setFreeRace(fr);
          this.syncStepperInPlace('free-opponents', fr.opponents, el);
          return;
        }
        if (action === 'free-difficulty') {
          if (!isAiDifficulty(value)) return;
          fr.difficulty = value;
          this.progress.setFreeRace(fr);
          this.syncDifficultyTabsInPlace('free-difficulty', value);
          return;
        }
        return;
      }
      case 'race-event': {
        const ev = getCampaignEvent(value);
        if (!ev || !this.progress.isUnlocked(ev)) return;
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
      case 'race-free': {
        const allowed = this.progress.freeRaceMapIds();
        const mapId = allowed.includes(value) ? value : allowed[0];
        if (!mapId) return;
        this.start(this.freeRaceRequest(mapId));
        return;
      }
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

  /** Free Race grid: rivals met in unlocked events first, only filling from locked rivals if needed. */
  private freeRaceRequest(mapId: string): AiRaceRequest {
    const fr = this.progress.freeRace;
    const shuffle = <T>(arr: T[]): void => {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
    };
    const unlocked: AiRaceEntry[] = [];
    const seenIds = new Set<RivalId>();
    for (const ev of CAMPAIGN_EVENTS) {
      if (!this.progress.isUnlocked(ev)) continue;
      for (const r of ev.rivals) {
        if (seenIds.has(r.id)) continue;
        seenIds.add(r.id);
        unlocked.push({ id: r.id, mod: r.mod });
      }
    }
    shuffle(unlocked);
    const pool = unlocked.slice();
    if (pool.length < fr.opponents) {
      const locked: AiRaceEntry[] = [];
      for (const id of RIVAL_IDS) {
        if (seenIds.has(id)) continue;
        const d = RIVALS[id];
        locked.push({ id, mod: resolveRivalMod(d) });
      }
      shuffle(locked);
      pool.push(...locked);
    }
    const rivals = pool.slice(0, fr.opponents);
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

  private clearRadioTimers(): void {
    for (const id of this.radioTimers) window.clearTimeout(id);
    this.radioTimers.clear();
  }

  public setRaceHudVisible(visible: boolean): void {
    this.tower.classList.toggle('hidden', !visible);
    document.body.classList.toggle('cc-racing', visible);
    if (!visible) {
      this.clearRadioTimers();
      this.radio.innerHTML = '';
      this.towerKey = '';
    }
  }

  public updateTower(standings: AiRaceStanding[]): void {
    if (standings.length === 0) {
      if (this.towerKey !== '') {
        this.towerKey = '';
        this.tower.innerHTML = '';
      }
      return;
    }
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
        if (s.finishedMs !== null && leader.finishedMs !== null) {
          gap = `+${(Math.max(0, s.finishedMs - leader.finishedMs) / 1000).toFixed(1)}s`;
        } else {
          gap = `+${Math.max(0, Math.round(leader.progress - s.progress))} m`;
        }
      } else if (s.finishedMs !== null) {
        gap = 'FIN';
      }
      const sep = k > 0 && i > idx[k - 1] + 1 ? '<div class="cc-tower-sep"></div>' : '';
      return `${sep}<div class="cc-tower-row${s.isPlayer ? ' is-player' : ''}${s.finishedMs !== null ? ' is-fin' : ''}"><span class="cc-tower-pos">${i + 1}</span><span class="cc-tower-bar" style="background:${esc(s.color)}"></span><span class="cc-tower-tag">${esc(s.tag)}</span><span class="cc-tower-gap">${gap}</span></div>`;
    });
    const key = rows.join('');
    if (key === this.towerKey) return;
    this.towerKey = key;
    this.tower.innerHTML = key;
  }

  public pushRadio(ev: AiRaceEvent): void {
    const el = document.createElement('div');
    el.className = `cc-radio-msg cc-radio-${ev.kind}`;
    el.style.setProperty('--rival', rivalUiColor(ev.rival));
    el.innerHTML = `<span class="cc-radio-who">${esc(ev.rival.name)}</span><span class="cc-radio-text">${esc(ev.text)}</span>`;
    this.radio.appendChild(el);
    while (this.radio.children.length > MAX_RADIO) this.radio.firstElementChild?.remove();
    const fadeId = window.setTimeout(() => {
      this.radioTimers.delete(fadeId);
      if (!el.isConnected) return;
      el.classList.add('is-leaving');
      const rmId = window.setTimeout(() => {
        this.radioTimers.delete(rmId);
        el.remove();
      }, 400);
      this.radioTimers.add(rmId);
    }, RADIO_MS);
    this.radioTimers.add(fadeId);
  }
}
