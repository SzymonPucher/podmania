import './campaign.css';
import {
  CAMPAIGN_ACTS,
  CAMPAIGN_EVENTS,
  CAMPAIGN_INTRO,
  CAMPAIGN_TITLE,
  SIDE_EVENTS,
  SPEAKER_COLORS,
  SPEAKER_NAMES,
  STORY_RACES,
  getCampaignEvent,
  objectiveText,
  type CampaignEvent,
  type CampaignSpeaker,
  type StoryLine,
} from '../campaign/CampaignData';
import { CampaignProgress, KNOCKOUT_MIN_RIVALS } from '../campaign/CampaignProgress';
import {
  PLAY_KIND_META,
  describePaddockTier,
  getEventPaddock,
  getFinaleReputationLines,
  getPaddockOutroLines,
  resolveEventPaddock,
  type ArmedPaddockPlay,
  type PaddockPlayDef,
  type PaddockStoryLine,
} from '../campaign/PaddockPlays';
import { getCampaignMap } from '../maps/campaign/campaignMaps';
import { BIOME_TILE_META } from './BiomeTileArt';
import { POD_MODIFICATIONS, getModificationById } from '../pod/PodConfig';
import {
  RIVALS,
  RIVAL_IDS,
  contrastTextForHex,
  hexColor,
  resolveRivalMod,
  rivalUiColor,
  type RivalId,
} from '../race/RivalRoster';
import type { AiRaceEntry, AiRaceEvent, AiRaceStanding } from '../race/AiRaceManager';
import { RACE_FORMATS, RACE_FORMAT_ORDER, isRaceFormat, knockoutLaps, type RaceFormat } from '../race/RaceFormat';
import type { PodModificationId } from '../types';
import { getLanguage, t, tc, tMap, tn } from '../i18n';

/** Everything main.ts needs to start an AI race. */
export interface AiRaceRequest {
  mapId: string;
  format: RaceFormat;
  laps: number;
  rivals: AiRaceEntry[];
  featured?: RivalId;
  /** Start order from the front, when the event sets one. */
  grid?: RivalId[];
  /** Optional 0-based grid slot for the player (0 = pole; set by grid/ally Paddock Plays). */
  playerGridSlot?: number;
  /** Campaign event id, or null for a Free Race. */
  eventId: string | null;
  /** Snapshot of armed Paddock Plays for this attempt (campaign events only). */
  armedPlays?: ArmedPaddockPlay[];
  /** Whether Paddock Plays were already visible before this attempt began (tracks Race 1 unlock). */
  hadPaddockBefore?: boolean;
}

export interface CampaignRaceOutcome {
  request: AiRaceRequest;
  standings: AiRaceStanding[];
  playerPlace: number;
  totalRacers: number;
}

interface RecordedOutcome extends CampaignRaceOutcome {
  /** Campaign events only: whether the objective was met, and the events that opened. */
  objectiveMet: boolean;
  opened: CampaignEvent[];
  /** True right after Race 1's very first failed attempt when Paddock Plays reveal themselves. */
  firstRacePaddockUnlocked: boolean;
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

type Screen = 'hub' | 'briefing' | 'paddock' | 'free' | 'results';

const MOD_LABEL: Record<PodModificationId, string> = {
  none: 'Stock',
  nitro: 'Nitro',
  cooled: 'Coolant',
  flying: 'Flying',
};

const RADIO_MS = 4600;
const MAX_RADIO = 3;

const ACT_ROMAN = ['I', 'II', 'III', 'IV'] as const;

/** Escapes for HTML, translating campaign/story text on the way (English text is its own key). */
function esc(s: string): string {
  return raw(tc(s));
}

/** Escapes for HTML without translating (names, colours, already-translated text). */
function raw(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

function actRoman(act: number): string {
  return ACT_ROMAN[act - 1] ?? String(act);
}

function lapsLabel(laps: number): string {
  return tn(laps, '{n} lap', '{n} laps');
}

/** "Race 3" for story races, "side event" for the optional ones. */
function eventLabel(ev: CampaignEvent): string {
  return ev.number !== null ? t('Race {n}', { n: ev.number }) : t('Side event');
}

function formatTime(ms: number): string {
  const total = Math.max(0, Math.round(ms));
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const t = total % 1000;
  return `${m}:${s.toString().padStart(2, '0')}.${t.toString().padStart(3, '0')}`;
}

function ordinal(n: number): string {
  if (getLanguage() === 'pl') return `${n}.`;
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

function speakerName(s: CampaignSpeaker): string {
  if (s === 'mags' || s === 'announcer') return SPEAKER_NAMES[s];
  return RIVALS[s].name;
}

/** Objective sentence in the active language. */
function objective(ev: CampaignEvent): string {
  return ev.objective.kind === 'beat'
    ? t('Finish ahead of {name}', { name: RIVALS[ev.objective.rival].name })
    : tc(objectiveText(ev.objective, (id) => RIVALS[id].name));
}

/** Campaign track subtitle/description in the active language. */
function mapText(mapId: string, field: 'subtitle' | 'description', fallback: string): string {
  return tMap(mapId, field, fallback);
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
  /** Armed Paddock Plays per event (`eventId -> playId -> approachId`), kept across retries. */
  private readonly armedPlays = new Map<string, Map<string, string>>();
  /** Previewed approach per `${eventId}:${playId}` while browsing the Paddock screen. */
  private readonly previewApproaches = new Map<string, string>();
  /** Currently focused play card on the Paddock screen. */
  private selectedPlayId: string | null = null;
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
    this.tower.setAttribute('aria-label', t('Race positions'));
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

  public openPaddock(eventId: string): void {
    const ev = getCampaignEvent(eventId);
    const cfg = ev ? getEventPaddock(ev.id) : null;
    if (!ev || !this.progress.isUnlocked(ev) || !this.progress.isPaddockVisible(ev) || !cfg || cfg.plays.length === 0) {
      if (ev && this.progress.isUnlocked(ev)) this.openBriefing(ev.id);
      else this.openHub();
      return;
    }
    const fromResults = this.screen === 'results' && this.isOpen();
    this.briefingEvent = ev;
    if (!cfg.plays.some((p) => p.id === this.selectedPlayId)) {
      this.selectedPlayId = cfg.plays[0].id;
    }
    this.screen = 'paddock';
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

  /** Escape / gamepad back: paddock returns to briefing; results, briefings and Free Race go to hub; hub closes. */
  public back(): void {
    if (this.screen === 'hub') {
      this.close();
      this.actions.onClose();
    } else if (this.screen === 'paddock' && this.briefingEvent) {
      this.openBriefing(this.briefingEvent.id);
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
      '.cc-arm-btn, .cc-play-tab.is-selected, .cc-race-btn, .cc-actions .btn-primary, .cc-event:not(:disabled), button:not(:disabled)'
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
    let opened: CampaignEvent[] = [];
    let firstRacePaddockUnlocked = false;
    if (ev) {
      objectiveMet = this.objectiveMet(ev, outcome);
      const usedPlays = (outcome.request.armedPlays?.length ?? 0) > 0;
      // A no-wreck run that ended in a wreck has no place worth remembering
      const me = outcome.standings.find((s) => s.isPlayer);
      const place = ev.format === 'nowreck' && me?.outLap != null ? null : outcome.playerPlace;
      opened = this.progress.recordResult(ev, place, objectiveMet, usedPlays);
      firstRacePaddockUnlocked =
        ev.id === 'cc01' &&
        !objectiveMet &&
        outcome.request.hadPaddockBefore === false &&
        this.progress.isPaddockVisible(ev);
      // Clear armed plays once an event is won cleanly so replaying starts fresh
      if (objectiveMet && !usedPlays) this.armedPlays.delete(ev.id);
    }
    this.lastOutcome = { ...outcome, objectiveMet, opened, firstRacePaddockUnlocked };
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
      case 'paddock':
        this.card.innerHTML = this.briefingEvent ? this.renderPaddock(this.briefingEvent) : '';
        break;
      case 'free':
        this.card.innerHTML = this.renderFreeRace();
        break;
      case 'results':
        this.card.innerHTML = this.lastOutcome ? this.renderResults(this.lastOutcome) : '';
        break;
    }
  }

  private getArmedMap(eventId: string): Map<string, string> {
    let m = this.armedPlays.get(eventId);
    if (!m) {
      m = new Map<string, string>();
      this.armedPlays.set(eventId, m);
    }
    return m;
  }

  private renderHub(): string {
    const completedStory = this.progress.completedStoryRaces();
    const cleanStory = this.progress.cleanStoryRaces();
    const acts = CAMPAIGN_ACTS.map((act) => {
      const events = CAMPAIGN_EVENTS.filter((e) => e.act === act.number)
        .map((ev) => {
          const map = getCampaignMap(ev.mapId);
          const unlocked = this.progress.isUnlocked(ev);
          const res = this.progress.result(ev);
          const featured = RIVALS[ev.featured];
          const side = ev.number === null;
          const fmt = RACE_FORMATS[ev.format ?? 'race'];
          const after = ev.after ? getCampaignEvent(ev.after) : null;
          const styleMark = res.completed
            ? res.cleanCompleted
              ? `<span class="cc-clean-badge" title="${raw(t('Completed Clean (no Paddock Plays)'))}">✨ ${raw(t('Clean'))}</span>`
              : `<span class="cc-schemer-badge" title="${raw(t('Completed with Paddock Plays — beat clean for a laurel'))}">🔧 ${raw(t('Plays'))}</span>`
            : '';
          const status = res.completed
            ? `<span class="cc-status cc-status-done">${trophyFor(res.bestPlace)} ${res.bestPlace ? ordinal(res.bestPlace) : raw(t('Done'))} ${styleMark}</span>`
            : unlocked
              ? `<span class="cc-status cc-status-open">${raw(t('Ready'))}</span>`
              : `<span class="cc-status cc-status-locked">🔒 ${raw(after ? t('After race {n}', { n: after.number ?? '' }) : t('Locked'))}</span>`;
          return `
            <button type="button" class="cc-event${side ? ' is-side' : ''}${unlocked ? '' : ' is-locked'}${res.completed ? ' is-done' : ''}" data-action="briefing" data-value="${ev.id}" ${unlocked ? '' : 'disabled'}>
              <span class="cc-event-num" aria-hidden="${side}">${side ? fmt.icon : ev.number}</span>
              <span class="cc-event-main">
                <span class="cc-event-title">${esc(ev.title)}${side ? ` <span class="cc-type">${raw(t('Side event'))}: ${esc(fmt.label)}</span>` : ''}</span>
                <span class="cc-event-track">${raw(map?.name ?? ev.mapId)} · ${lapsLabel(ev.laps)} · ${esc(BIOME_TILE_META[map?.biome ?? 'desert'].label)}</span>
                <span class="cc-event-obj">${raw(objective(ev))}</span>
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
          <div class="cc-act-head"><span class="cc-act-num">${raw(t('Act {n}', { n: actRoman(act.number) }))}</span><span class="cc-act-title">${esc(act.title)}</span></div>
          <p class="cc-act-blurb">${esc(act.blurb)}</p>
          <div class="cc-event-list">${events}</div>
        </section>`;
    }).join('');
    const cleanNote =
      completedStory > 0
        ? ` · <strong>✨ ${raw(t('{done} / {total} clean', { done: cleanStory, total: STORY_RACES.length }))}</strong>`
        : '';
    return `
      <div class="cc-header">
        <button type="button" class="btn btn-secondary cc-back" data-action="close">← ${raw(t('Back'))}</button>
        <div class="cc-title-wrap">
          <h2 class="cc-title" id="cc-title">${esc(CAMPAIGN_TITLE)}</h2>
          <div class="cc-subtitle">${raw(
            t('AI race campaign · {races} / {totalRaces} races · {side} / {totalSide} side events', {
              races: completedStory,
              totalRaces: STORY_RACES.length,
              side: this.progress.completedSideEvents(),
              totalSide: SIDE_EVENTS.length,
            })
          )}${cleanNote}</div>
        </div>
        <button type="button" class="btn btn-secondary cc-free-btn" data-action="free">${raw(t('Free Race'))}</button>
      </div>
      <p class="cc-intro">${esc(CAMPAIGN_INTRO)}</p>
      <div class="cc-paddock-banner">${t('Full-speed rivals on every grid — fly them <strong>Clean</strong> for a ✨ laurel, or tilt the odds with pre-race <strong>Paddock Plays</strong>.')}</div>
      ${acts}`;
  }

  private podSpecSheetInner(mod: ReturnType<typeof getModificationById>): string {
    const bonusesHtml = mod.bonuses
      .map((b) => `<div class="mod-effect-pro"><span class="spec-glyph">+</span><span>${esc(b)}</span></div>`)
      .join('');
    const drawbacksHtml = mod.drawbacks
      .map((d) => `<div class="mod-effect-con"><span class="spec-glyph">&minus;</span><span>${esc(d)}</span></div>`)
      .join('');
    return `
      <div class="pod-spec-col pod-spec-pros">${bonusesHtml}</div>
      <div class="pod-spec-col pod-spec-cons">${drawbacksHtml}</div>`;
  }

  private podPicker(): string {
    const sel = this.actions.getSelectedModification();
    const def = getModificationById(sel);
    return `
      <div class="mod-grid" role="tablist" aria-label="${raw(t('Pod loadout'))}">${POD_MODIFICATIONS.map((m) => {
        const isSelected = m.id === sel;
        return `<button type="button" class="mod-card mod-type-${m.id}${isSelected ? ' selected' : ''}" data-action="pod" data-value="${m.id}" style="--mod-accent:${esc(m.accentColor)}" role="tab" aria-selected="${isSelected}">
          <div class="mod-card-top">
            <span class="mod-card-dot" aria-hidden="true"></span>
            <span class="mod-card-tag">${esc(m.tag)}</span>
          </div>
          <h3>${raw(t(m.name))}</h3>
        </button>`;
      }).join('')}</div>
      <div class="pod-spec-sheet" style="--mod-accent:${esc(def.accentColor)}">${this.podSpecSheetInner(def)}</div>`;
  }

  private rivalCards(rivals: AiRaceEntry[], badges?: Map<RivalId, string[]>): string {
    return rivals
      .map((r) => {
        const def = RIVALS[r.id];
        const mod = resolveRivalMod(def, r.mod);
        const primary = rivalUiColor(def);
        const accent = hexColor(def.accent);
        const chipFg = contrastTextForHex(primary);
        const tags = badges?.get(r.id) ?? [];
        const tagHtml =
          tags.length > 0
            ? `<div class="cc-rival-tags">${tags.map((t) => `<span class="cc-rival-tag">${esc(t)}</span>`).join('')}</div>`
            : '';
        return `
          <div class="cc-rival${tags.length > 0 ? ' is-tampered' : ''}" style="--rival:${primary};--rival2:${accent};--rival-fg:${chipFg}">
            <span class="cc-rival-chip">${esc(def.tag)}</span>
            <span class="cc-rival-main">
              <span class="cc-rival-name">${raw(def.name)}</span>
              <span class="cc-rival-title">${esc(def.title)}</span>
              ${tagHtml}
            </span>
            <span class="cc-rival-mod cc-mod-${mod}">${raw(t(MOD_LABEL[mod]))}</span>
          </div>`;
      })
      .join('');
  }

  private dialogue(lines: (StoryLine | PaddockStoryLine)[], compact = false): string {
    if (lines.length === 0) return '';
    return `<div class="cc-dialogue${compact ? ' is-compact' : ''}">${lines
      .map((l) => {
        if (l.speaker === 'narrator') {
          return `<div class="cc-line is-narrator"><span class="cc-line-text">${esc(l.text)}</span></div>`;
        }
        return `
        <div class="cc-line" style="--speaker:${speakerColor(l.speaker)}">
          <span class="cc-line-who">${esc(speakerName(l.speaker))}</span>
          <span class="cc-line-text">${esc(l.text)}</span>
        </div>`;
      })
      .join('')}</div>`;
  }

  private getPreviewApproachId(eventId: string, play: PaddockPlayDef): string {
    const armedId = this.armedPlays.get(eventId)?.get(play.id);
    if (armedId && play.approaches.some((a) => a.id === armedId)) return armedId;
    const saved = this.previewApproaches.get(`${eventId}:${play.id}`);
    if (saved && play.approaches.some((a) => a.id === saved)) return saved;
    return play.approaches[0].id;
  }

  /** Compact single-row Paddock entry strip shown on the Briefing screen (keeps Briefing uncluttered). */
  private renderBriefingPaddockBar(ev: CampaignEvent, armed: ReadonlyMap<string, string>): string {
    if (!this.progress.isPaddockVisible(ev)) return '';
    const cfg = getEventPaddock(ev.id);
    if (!cfg) return '';
    if (cfg.lockedNote) {
      return `
        <div class="cc-paddock-bar is-locked">
          <div class="cc-paddock-bar-main">
            <div class="cc-paddock-bar-top">
              <span class="cc-paddock-bar-title">${raw(t('Paddock Plays'))}</span>
              <span class="cc-tier-pill is-clean">✨ ${raw(t('Fair Fight Only'))}</span>
            </div>
            <div class="cc-paddock-bar-sub is-italic">${esc(cfg.lockedNote)}</div>
          </div>
        </div>`;
    }
    if (cfg.plays.length === 0) return '';

    const tier = describePaddockTier(armed.size, cfg.plays.length);
    const armedChips = cfg.plays
      .filter((p) => armed.has(p.id))
      .map((p) => `<span class="cc-armed-chip">${p.icon} ${esc(p.title)}</span>`)
      .join('');
    const subHtml =
      armed.size > 0
        ? `<div class="cc-armed-chips">${armedChips}</div>`
        : `<div class="cc-paddock-bar-sub">${raw(t('Optional pre-race schemes to rattle rivals or tamper with their pods.'))}</div>`;
    const resetBtn =
      armed.size > 0
        ? `<button type="button" class="cc-paddock-reset" data-action="clear-plays">${raw(t('Reset'))}</button>`
        : '';

    return `
      <div class="cc-paddock-bar${armed.size > 0 ? ' has-plays' : ''}">
        <div class="cc-paddock-bar-main">
          <div class="cc-paddock-bar-top">
            <span class="cc-paddock-bar-title">${raw(t('Paddock Plays'))}</span>
            <span class="cc-tier-pill is-${tier.tone}">${tier.tone === 'clean' ? '✨ ' : ''}${esc(tier.label)}</span>
          </div>
          ${subHtml}
        </div>
        <div class="cc-paddock-bar-actions">
          ${resetBtn}
          <button type="button" class="btn btn-secondary cc-paddock-open-btn" data-action="open-paddock" data-value="${ev.id}">${raw(armed.size > 0 ? t('Edit Plays →') : t('Visit Paddock →'))}</button>
        </div>
      </div>`;
  }

  /** Dedicated, spacious Paddock screen: 3 tidy selector cards on top + 1 focused story & choice stage below. */
  private renderPaddock(ev: CampaignEvent): string {
    const cfg = getEventPaddock(ev.id);
    if (!cfg || cfg.plays.length === 0) return this.renderBriefing(ev);

    const armed = this.getArmedMap(ev.id);
    const resolved = resolveEventPaddock(ev, armed);
    const tier = describePaddockTier(armed.size, cfg.plays.length);
    const selected = cfg.plays.find((p) => p.id === this.selectedPlayId) ?? cfg.plays[0];
    this.selectedPlayId = selected.id;

    const tabs = cfg.plays
      .map((play) => {
        const isSelected = play.id === selected.id;
        const isArmed = armed.has(play.id);
        const kindMeta = PLAY_KIND_META[play.kind];
        return `
          <button type="button" class="cc-play-tab is-kind-${kindMeta.tone}${isSelected ? ' is-selected' : ''}${isArmed ? ' is-armed' : ''}" data-action="select-play" data-value="${play.id}" aria-pressed="${isSelected}">
            <span class="cc-play-tab-top">
              <span class="cc-play-tab-icon" aria-hidden="true">${play.icon}</span>
              ${isArmed ? `<span class="cc-play-tab-badge">✓ ${raw(t('Armed'))}</span>` : ''}
            </span>
            <span class="cc-play-tab-title">${esc(play.title)}</span>
            <span class="cc-play-tab-meta">${esc(kindMeta.label)} · ${esc(play.targetLabel)}</span>
          </button>`;
      })
      .join('');

    const isSelectedArmed = armed.has(selected.id);
    const approachId = this.getPreviewApproachId(ev.id, selected);
    const approach = selected.approaches.find((a) => a.id === approachId) ?? selected.approaches[0];
    const kindMeta = PLAY_KIND_META[selected.kind];

    const approachPicker =
      selected.approaches.length > 1
        ? `
          <div class="cc-stage-choices">
            <div class="cc-stage-choices-label">${raw(t('How do you play it?'))}</div>
            <div class="cc-approach-grid" role="radiogroup" aria-label="${esc(selected.title)}">${selected.approaches
              .map((a) => {
                const on = a.id === approach.id;
                return `<button type="button" class="cc-approach-choice${on ? ' is-active' : ''}" data-action="pick-approach" data-play="${selected.id}" data-value="${a.id}" role="radio" aria-checked="${on}">${esc(a.label)}</button>`;
              })
              .join('')}</div>
          </div>`
        : '';

    const affectedParts: string[] = [];
    if (resolved.playerGridSlot !== undefined) {
      affectedParts.push(`<span class="cc-impact-item"><strong>${raw(t('Grid:'))}</strong> ${raw(t('Start P{n}', { n: resolved.playerGridSlot + 1 }))}</span>`);
    }
    for (const r of ev.rivals) {
      const tags = resolved.rivalBadges.get(r.id);
      if (tags && tags.length > 0) {
        affectedParts.push(`<span class="cc-impact-item"><strong>${raw(RIVALS[r.id].name)}:</strong> ${raw(tags.map((tag) => tc(tag)).join(', '))}</span>`);
      }
    }
    const summaryStrip =
      affectedParts.length > 0
        ? `<div class="cc-paddock-impact">${affectedParts.join('')}</div>`
        : `<div class="cc-paddock-impact is-clean">${esc(tier.hint)}</div>`;

    const activeCount = resolved.activePlays.length;
    const raceBtnLabel =
      activeCount > 0 ? tn(activeCount, 'Race · {n} play', 'Race · {n} plays') : t('Race Clean');
    const resetBtn =
      activeCount > 0
        ? `<button type="button" class="btn btn-secondary cc-paddock-clear" data-action="clear-plays">${raw(t('Keep It Clean'))}</button>`
        : '';

    return `
      <div class="cc-header">
        <button type="button" class="btn btn-secondary cc-back" data-action="briefing" data-value="${ev.id}">← ${raw(t('Briefing'))}</button>
        <div class="cc-title-wrap">
          <div class="cc-eyebrow">${raw(eventLabel(ev))} · ${esc(ev.title)}</div>
          <h2 class="cc-title" id="cc-title">${raw(t('The Paddock'))}</h2>
        </div>
        <span class="cc-tier-pill is-${tier.tone}">${tier.tone === 'clean' ? '✨ ' : ''}${esc(tier.label)}</span>
      </div>
      <p class="cc-paddock-lead">${esc(cfg.paddockIntro)}</p>
      <div class="cc-play-tabs is-count-${cfg.plays.length}" role="group" aria-label="${raw(t('Available paddock plays'))}">${tabs}</div>
      <section class="cc-play-stage is-kind-${kindMeta.tone}${isSelectedArmed ? ' is-armed' : ''}">
        <div class="cc-stage-head">
          <div class="cc-stage-head-main">
            <div class="cc-stage-eyebrow">${esc(kindMeta.label)} · ${esc(selected.targetLabel)}</div>
            <h3 class="cc-stage-title">${selected.icon} ${esc(selected.title)}</h3>
          </div>
          <button type="button" class="btn ${isSelectedArmed ? 'btn-secondary' : 'btn-primary'} cc-arm-btn${isSelectedArmed ? ' is-armed' : ''}" data-action="arm-play" data-value="${selected.id}">${raw(isSelectedArmed ? t('✓ Armed · Remove') : t('Arm This Play'))}</button>
        </div>
        <div class="cc-stage-story">
          ${this.dialogue(selected.setup)}
          ${approachPicker}
          ${this.dialogue(approach.lines)}
        </div>
        <div class="cc-stage-effect"><strong>${raw(t('On track:'))}</strong> ${esc(approach.effectSummary)}</div>
      </section>
      ${summaryStrip}
      <div class="cc-actions cc-paddock-footer">
        ${resetBtn}
        <button type="button" class="btn btn-secondary" data-action="briefing" data-value="${ev.id}">${raw(t('Back to Briefing'))}</button>
        <button type="button" class="btn btn-primary cc-race-btn" data-action="race-event" data-value="${ev.id}">${raw(raceBtnLabel)}</button>
      </div>`;
  }

  private renderBriefing(ev: CampaignEvent): string {
    const map = getCampaignMap(ev.mapId);
    const res = this.progress.result(ev);
    const cleanMark = res.cleanCompleted ? ` <span class="cc-clean-badge">✨ ${raw(t('Clean'))}</span>` : '';
    const best = res.bestPlace
      ? `<span class="cc-best">${raw(t('Best:'))} ${trophyFor(res.bestPlace)} ${ordinal(res.bestPlace)}${cleanMark}</span>`
      : '';
    const fmt = RACE_FORMATS[ev.format ?? 'race'];
    const side = ev.number === null;
    const eyebrow = side
      ? `${raw(t('Side event'))} · ${esc(fmt.label)}`
      : raw(t('Race {n} of {total}', { n: ev.number ?? '', total: STORY_RACES.length }));
    // Side events are optional: the next story race is one tap away
    const onward = side ? this.nextStoryRace(ev) : null;
    const skip =
      onward && this.progress.isUnlocked(onward) && !this.progress.result(onward).completed
        ? `<button type="button" class="btn btn-secondary" data-action="briefing" data-value="${onward.id}">${raw(t('Skip to race {n}', { n: onward.number ?? '' }))}</button>`
        : '';

    const armed = this.progress.isPaddockVisible(ev) ? this.getArmedMap(ev.id) : new Map<string, string>();
    const resolved = resolveEventPaddock(ev, armed);

    // Finale (Race 10): Sable reacts to whether you raced Clean or Schemer across Acts I–III
    const briefingLines: (StoryLine | PaddockStoryLine)[] = [...ev.briefing];
    if (ev.id === 'cc10') {
      const rep = this.progress.preFinaleReputation();
      briefingLines.push(...getFinaleReputationLines(rep.clean, rep.total));
    }

    const activeCount = resolved.activePlays.length;
    const gridPosNote =
      resolved.playerGridSlot !== undefined ? ` · ${raw(t('Starting P{n}', { n: resolved.playerGridSlot + 1 }))}` : '';
    const raceBtnLabel =
      activeCount > 0 ? tn(activeCount, 'Race · {n} play', 'Race · {n} plays') : t('Race');

    return `
      <div class="cc-header">
        <button type="button" class="btn btn-secondary cc-back" data-action="hub">← ${raw(t('Campaign'))}</button>
        <div class="cc-title-wrap">
          <div class="cc-eyebrow">${raw(t('Act {n}', { n: actRoman(ev.act) }))} · ${eyebrow}</div>
          <h2 class="cc-title" id="cc-title">${esc(ev.title)}</h2>
          <div class="cc-subtitle">${raw(map?.name ?? ev.mapId)} · ${raw(mapText(ev.mapId, 'subtitle', map?.subtitle ?? ''))}</div>
        </div>
        <span class="cc-header-spacer"></span>
      </div>
      ${this.dialogue(briefingLines)}
      <div class="cc-objective">
        <span class="cc-objective-label">${raw(t('Objective'))}</span>
        <span class="cc-objective-text">${raw(objective(ev))}</span>
        <span class="cc-objective-meta">${lapsLabel(ev.laps)} · ${tn(ev.rivals.length, '{n} rival', '{n} rivals')}${gridPosNote} ${best}</span>
        ${side ? `<span class="cc-objective-meta">${fmt.icon} ${esc(fmt.label)}: ${esc(fmt.blurb)}</span>` : ''}
      </div>
      <div class="cc-track-desc">${raw(mapText(ev.mapId, 'description', map?.description ?? ''))}</div>
      <div class="cc-tip"><strong>${raw(t("Mags' tip:"))}</strong> ${esc(ev.tip)}</div>
      <div class="cc-block">
        <div class="cc-block-title">${raw(ev.rivals.length === 1 ? t('Your opponent') : t('On the grid'))}</div>
        <div class="cc-rival-grid">${this.rivalCards(ev.rivals, resolved.rivalBadges)}</div>
      </div>
      ${this.renderBriefingPaddockBar(ev, armed)}
      <div class="cc-block">
        <div class="cc-block-title">${raw(t('Your pod'))}</div>
        ${this.podPicker()}
      </div>
      <div class="cc-actions">
        ${skip}
        <button type="button" class="btn btn-primary cc-race-btn" data-action="race-event" data-value="${ev.id}">${raw(raceBtnLabel)}</button>
      </div>`;
  }

  /** The story race that follows an event. */
  private nextStoryRace(ev: CampaignEvent): CampaignEvent | null {
    return CAMPAIGN_EVENTS.slice(CAMPAIGN_EVENTS.indexOf(ev) + 1).find((e) => e.number !== null) ?? null;
  }

  /** The next thing to do in story order: an open side event still to complete, or the next race. */
  private nextEvent(ev: CampaignEvent): CampaignEvent | null {
    for (const e of CAMPAIGN_EVENTS.slice(CAMPAIGN_EVENTS.indexOf(ev) + 1)) {
      const open = this.progress.isUnlocked(e);
      if (e.number !== null) return open ? e : null;
      if (open && !this.progress.result(e).completed) return e;
    }
    return null;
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
            <span class="cc-track-name">${raw(m.name)}</span>
            <span class="cc-track-meta">${esc(BIOME_TILE_META[m.biome ?? 'desert'].label)} · ${raw(mapText(id, 'subtitle', m.subtitle))}</span>
          </button>`;
      })
      .join('');
    const stepper = (label: string, action: string, value: number, min: number, max: number): string => {
      const noun = label.toLowerCase();
      return `
      <div class="cc-stepper" data-stepper="${action}" data-min="${min}" data-max="${max}">
        <span class="cc-stepper-label">${raw(t(label))}</span>
        <button type="button" class="cc-step" data-action="${action}" data-value="-1" ${value <= min ? 'disabled' : ''} aria-label="${raw(t('Fewer ' + noun))}">−</button>
        <span class="cc-step-val">${value}</span>
        <button type="button" class="cc-step" data-action="${action}" data-value="1" ${value >= max ? 'disabled' : ''} aria-label="${raw(t('More ' + noun))}">+</button>
      </div>`;
    };
    const locked = STORY_RACES.length - ids.length;
    const fmt = RACE_FORMATS[fr.format];
    const types = RACE_FORMAT_ORDER.map((id) => {
      const f = RACE_FORMATS[id];
      const on = id === fr.format;
      return `<button type="button" class="cc-diff-tab${on ? ' is-active' : ''}" data-action="free-format" data-value="${id}" role="radio" aria-checked="${on}">${f.icon} ${esc(f.label)}</button>`;
    }).join('');
    const rivalsStepper = (min: number): string =>
      stepper('Rivals', 'free-opponents', Math.max(min, fr.opponents), min, 7);
    const lapsStepper = stepper('Laps', 'free-laps', fr.laps, 1, 5);
    let field: string;
    if (fr.format === 'duel') {
      const foes = this.metRivals();
      const picked = this.duelRival(foes).id;
      field = `
      <div class="cc-block">
        <div class="cc-block-title">${raw(t('Opponent'))}</div>
        <div class="cc-pod-grid" role="radiogroup" aria-label="${raw(t('Opponent'))}">${foes
          .map((r) => {
            const def = RIVALS[r.id];
            const on = r.id === picked;
            return `<button type="button" class="cc-pod${on ? ' is-active' : ''}" data-action="free-rival" data-value="${r.id}" style="--pod:${rivalUiColor(def)}" role="radio" aria-checked="${on}">${raw(def.name)}</button>`;
          })
          .join('')}</div>
      </div>
      <div class="cc-block cc-steppers">${lapsStepper}</div>`;
    } else if (fr.format === 'knockout') {
      field = `
      <div class="cc-block cc-steppers">
        ${rivalsStepper(KNOCKOUT_MIN_RIVALS)}
        <span class="cc-hint cc-ko-laps">${this.knockoutLapsText(Math.max(KNOCKOUT_MIN_RIVALS, fr.opponents))}</span>
      </div>`;
    } else {
      field = `
      <div class="cc-block cc-steppers">
        ${lapsStepper}
        ${rivalsStepper(1)}
      </div>`;
    }
    return `
      <div class="cc-header">
        <button type="button" class="btn btn-secondary cc-back" data-action="hub">← ${raw(t('Campaign'))}</button>
        <div class="cc-title-wrap">
          <h2 class="cc-title" id="cc-title">${raw(t('Free Race'))}</h2>
          <div class="cc-subtitle">${raw(t('Any unlocked campaign track, full-speed rivals'))}</div>
        </div>
        <span class="cc-header-spacer"></span>
      </div>
      <div class="cc-block">
        <div class="cc-block-title">${raw(t('Track'))}</div>
        <div class="cc-track-grid">${tracks}</div>
        ${locked > 0 ? `<div class="cc-hint">${raw(tn(locked, '{n} more track unlocks as you progress through the campaign.', '{n} more tracks unlock as you progress through the campaign.'))}</div>` : ''}
      </div>
      <div class="cc-block">
        <div class="cc-block-title">${raw(t('Race type'))}</div>
        <div class="cc-diff-tabs cc-type-tabs" role="radiogroup" aria-label="${raw(t('Race type'))}">${types}</div>
        <div class="cc-diff-blurb">${esc(fmt.blurb)}</div>
      </div>
      ${field}
      <div class="cc-block">
        <div class="cc-block-title">${raw(t('Your pod'))}</div>
        ${this.podPicker()}
      </div>
      <div class="cc-actions">
        <button type="button" class="btn btn-primary cc-race-btn" data-action="race-free" data-value="${mapId}">${raw(t('Race'))}</button>
      </div>`;
  }

  private renderResults(o: RecordedOutcome): string {
    const ev = o.request.eventId ? getCampaignEvent(o.request.eventId) : null;
    const usedPlays = o.request.armedPlays ?? [];
    let objectiveHtml = '';
    let story = '';
    let actions = '';
    if (ev) {
      const met = o.objectiveMet;
      const opened = o.opened.map((e) => `${eventLabel(e)}, ${tc(e.title)}`).join(' · ');
      const champion = met && ev.number === STORY_RACES.length;
      const paddockCfg = getEventPaddock(ev.id);
      const hasPaddock = Boolean(paddockCfg && paddockCfg.plays.length > 0 && this.progress.isPaddockVisible(ev));
      // A side event never holds up the story, won or lost
      const next = met || ev.number === null ? this.nextEvent(ev) : null;

      let runStyleHtml = '';
      if (met && usedPlays.length === 0) {
        runStyleHtml = `<span class="cc-objective-meta"><span class="cc-clean-badge">✨ ${raw(tc('Clean Run'))}</span> ${raw(t('— Full-speed rivals, zero tricks.'))}</span>`;
      } else if (usedPlays.length > 0) {
        const names = usedPlays.map((p) => `${p.play.icon} ${tc(p.play.title)}`).join(' · ');
        runStyleHtml = `<span class="cc-objective-meta"><span class="cc-schemer-badge">🔧 ${raw(t('Paddock Plays'))}</span> ${raw(names)}</span>`;
      }
      const unlockCallout = o.firstRacePaddockUnlocked
        ? `<span class="cc-objective-meta cc-paddock-unlocked-note">🃏 ${raw(t('Paddock Plays unlocked — talk to Mags before your next run!'))}</span>`
        : '';

      objectiveHtml = `
        <div class="cc-objective ${met ? 'is-met' : 'is-failed'}">
          <span class="cc-objective-label">${raw(met ? t('Objective complete') : t('Objective failed'))}</span>
          <span class="cc-objective-text">${raw(objective(ev))}</span>
          ${champion ? `<span class="cc-objective-meta">${raw(t('You are the Canyon Crown champion!'))}</span>` : ''}
          ${runStyleHtml}
          ${unlockCallout}
          ${opened ? `<span class="cc-objective-meta">${raw(t('Unlocked:'))} ${raw(opened)}</span>` : ''}
        </div>`;

      const outroLines: (StoryLine | PaddockStoryLine)[] = [
        ...(met ? ev.outroWin : ev.outroLose),
        ...getPaddockOutroLines(ev, met, usedPlays, o.firstRacePaddockUnlocked),
      ];
      story = this.dialogue(outroLines);

      const paddockBtn =
        !met && hasPaddock
          ? `<button type="button" class="btn ${o.firstRacePaddockUnlocked ? 'btn-primary' : 'btn-secondary'}" data-action="open-paddock" data-value="${ev.id}">${raw(usedPlays.length > 0 ? t('Adjust Paddock Plays') : t('Visit Paddock →'))}</button>`
          : '';
      const retryClass = !met && o.firstRacePaddockUnlocked ? 'btn-secondary' : 'btn-secondary';

      actions = `
        <button type="button" class="btn btn-secondary" data-action="hub">${raw(t('Campaign'))}</button>
        ${paddockBtn}
        <button type="button" class="btn ${retryClass}" data-action="retry">${raw(t('Retry'))}</button>
        ${next ? `<button type="button" class="btn btn-primary" data-action="briefing" data-value="${next.id}">${raw(next.number !== null ? t('Next race') : t('Side event'))} →</button>` : ''}`;
    } else {
      actions = `
        <button type="button" class="btn btn-secondary" data-action="free">${raw(t('Free Race'))}</button>
        <button type="button" class="btn btn-primary" data-action="retry">${raw(t('Race again'))}</button>`;
    }
    const rows = o.standings
      .map((s, i) => {
        const place = i + 1;
        const time =
          s.finishedMs !== null
            ? formatTime(s.finishedMs)
            : s.outLap !== null
              ? raw(t('Out, lap {n}', { n: s.outLap }))
              : s.estimatedMs !== null
                ? `~${formatTime(s.estimatedMs)}`
                : raw(t('DNF'));
        const best = s.bestLapMs !== null ? formatTime(s.bestLapMs) : '—';
        const mod = raw(t(MOD_LABEL[s.mod]));
        return `<tr class="${s.isPlayer ? 'is-player' : ''}${s.outLap !== null ? ' is-out' : ''}">
            <td class="cc-res-pos">${place <= 3 ? trophyFor(place) : place}</td>
            <td><span class="cc-dot" style="background:${raw(s.color)}"></span>${raw(s.isPlayer ? t('You') : s.name)}</td>
            <td class="cc-res-mod cc-mod-${s.mod}">${mod}</td>
            <td class="cc-res-time">${time}</td>
            <td class="cc-res-lap">${best}</td>
          </tr>`;
      })
      .join('');
    const title = this.resultTitle(o);
    const fmt = RACE_FORMATS[o.request.format];
    const map = getCampaignMap(o.request.mapId);
    const playSubtitle =
      usedPlays.length > 0
        ? ` · ${tn(usedPlays.length, '{n} paddock play', '{n} paddock plays')}`
        : ev
          ? ` · ${t('Clean')}`
          : '';
    return `
      <div class="cc-header cc-header-centered">
        <span class="cc-header-spacer"></span>
        <div class="cc-title-wrap">
          <div class="cc-eyebrow">${ev ? `${raw(eventLabel(ev))} · ${esc(ev.title)}` : raw(t('Free Race'))}${o.request.format !== 'race' ? ` · ${esc(fmt.label)}` : ''}</div>
          <h2 class="cc-title" id="cc-title">${raw(title)}</h2>
          <div class="cc-subtitle">${raw(map?.name ?? '')} · ${lapsLabel(o.request.laps)} · ${tn(o.request.rivals.length, '{n} rival', '{n} rivals')}${raw(playSubtitle)}</div>
        </div>
        <span class="cc-header-spacer"></span>
      </div>
      ${objectiveHtml}
      <div class="cc-results-wrap">
        <table class="cc-results">
          <thead><tr><th>#</th><th>${raw(t('Pilot'))}</th><th>${raw(t('Pod'))}</th><th>${raw(t('Time'))}</th><th>${raw(t('Best lap'))}</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <div class="cc-hint">${raw(t('Races against rivals are not saved to time trial records. Unfinished rivals show a projected time.'))}</div>
      </div>
      ${story}
      <div class="cc-actions">${actions}</div>`;
  }

  private resultTitle(o: CampaignRaceOutcome): string {
    const me = o.standings.find((s) => s.isPlayer);
    const place = t('{place} of {total}', { place: ordinal(o.playerPlace), total: o.totalRacers });
    if (me && me.outLap !== null)
      return o.request.format === 'nowreck' ? t('Wrecked out') : t('Knocked out, {place}', { place });
    if (o.playerPlace === 1) return o.request.format === 'knockout' ? t('Last pod standing!') : t('Victory!');
    if (o.request.format === 'duel') return t('{name} wins', { name: o.standings[0]?.name ?? t('Your rival') });
    return place;
  }

  private objectiveMet(ev: CampaignEvent, o: CampaignRaceOutcome): boolean {
    const me = o.standings.find((s) => s.isPlayer);
    // Knocked out, or wrecked in a no-wreck run
    if (!me || me.outLap !== null) return false;
    switch (ev.objective.kind) {
      case 'podium':
        return o.playerPlace >= 1 && o.playerPlace <= 3;
      case 'survive':
        return true;
      case 'clean':
        return me.wrecks === 0 && o.playerPlace >= 1 && o.playerPlace <= 3;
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

  private syncPodPickerInPlace(selected: PodModificationId): void {
    const def = getModificationById(selected);
    this.card.querySelectorAll<HTMLElement>('[data-action="pod"]').forEach((btn) => {
      const isAct = btn.dataset.value === selected;
      btn.classList.toggle('selected', isAct);
      btn.setAttribute('aria-selected', String(isAct));
    });
    const sheet = this.card.querySelector<HTMLElement>('.pod-spec-sheet');
    if (sheet) {
      sheet.innerHTML = this.podSpecSheetInner(def);
      sheet.style.setProperty('--mod-accent', def.accentColor);
    }
  }

  private syncFreeMapInPlace(mapId: string): void {
    this.card.querySelectorAll<HTMLElement>('[data-action="free-map"]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.value === mapId);
    });
    const raceBtn = this.card.querySelector<HTMLElement>('[data-action="race-free"]');
    if (raceBtn) raceBtn.dataset.value = mapId;
  }

  private syncDuelRivalInPlace(id: RivalId): void {
    this.card.querySelectorAll<HTMLElement>('[data-action="free-rival"]').forEach((btn) => {
      const on = btn.dataset.value === id;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-checked', String(on));
    });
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
    const koLaps = this.card.querySelector<HTMLElement>('.cc-ko-laps');
    if (koLaps && action === 'free-opponents') koLaps.textContent = this.knockoutLapsText(value);
    // If the button just clicked reached its limit and became disabled, move focus to its sibling.
    if (clicked === dec && dec?.disabled && inc && !inc.disabled) inc.focus();
    else if (clicked === inc && inc?.disabled && dec && !dec.disabled) dec.focus();
  }

  private rerenderBriefingKeepFocus(selector: string): void {
    const top = this.card.scrollTop;
    this.render();
    this.card.scrollTop = top;
    this.card.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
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
      case 'open-paddock':
        this.openPaddock(value);
        return;
      case 'select-play': {
        const ev = this.briefingEvent;
        if (!ev) return;
        const cfg = getEventPaddock(ev.id);
        if (!cfg?.plays.some((p) => p.id === value)) return;
        this.selectedPlayId = value;
        this.rerenderBriefingKeepFocus(`[data-action="select-play"][data-value="${value}"]`);
        return;
      }
      case 'arm-play': {
        const ev = this.briefingEvent;
        if (!ev || !this.progress.isPaddockVisible(ev)) return;
        const cfg = getEventPaddock(ev.id);
        const play = cfg?.plays.find((p) => p.id === value);
        if (!play) return;
        const armed = this.getArmedMap(ev.id);
        if (armed.has(play.id)) {
          armed.delete(play.id);
        } else {
          armed.set(play.id, this.getPreviewApproachId(ev.id, play));
        }
        this.rerenderBriefingKeepFocus(`[data-action="arm-play"][data-value="${play.id}"]`);
        return;
      }
      case 'pick-approach': {
        const ev = this.briefingEvent;
        const playId = el.dataset.play ?? '';
        if (!ev || !playId) return;
        const cfg = getEventPaddock(ev.id);
        const play = cfg?.plays.find((p) => p.id === playId);
        if (!play || !play.approaches.some((a) => a.id === value)) return;
        this.previewApproaches.set(`${ev.id}:${play.id}`, value);
        const armed = this.getArmedMap(ev.id);
        if (armed.has(play.id)) armed.set(play.id, value);
        this.rerenderBriefingKeepFocus(`[data-action="pick-approach"][data-play="${play.id}"][data-value="${value}"]`);
        return;
      }
      case 'clear-plays': {
        const ev = this.briefingEvent;
        if (!ev) return;
        this.armedPlays.delete(ev.id);
        this.rerenderBriefingKeepFocus('.cc-arm-btn, .cc-paddock-open-btn, .cc-race-btn');
        return;
      }
      case 'pod':
        if (!isModId(value)) return;
        this.actions.onSelectModification(value);
        this.syncPodPickerInPlace(value);
        return;
      case 'free-map':
      case 'free-format':
      case 'free-rival':
      case 'free-laps':
      case 'free-opponents': {
        const fr = this.progress.freeRace;
        if (action === 'free-format') {
          if (!isRaceFormat(value) || value === fr.format) return;
          fr.format = value;
          this.progress.setFreeRace(fr);
          // Other types have other settings: draw the screen again, keeping place and focus
          const top = this.card.scrollTop;
          this.render();
          this.card.scrollTop = top;
          this.card.querySelector<HTMLElement>(`[data-action="free-format"][data-value="${value}"]`)?.focus({ preventScroll: true });
          return;
        }
        if (action === 'free-rival') {
          const foe = this.metRivals().find((r) => r.id === value);
          if (!foe) return;
          fr.duelRival = foe.id;
          this.progress.setFreeRace(fr);
          this.syncDuelRivalInPlace(foe.id);
          return;
        }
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
          const min = fr.format === 'knockout' ? KNOCKOUT_MIN_RIVALS : 1;
          fr.opponents = Math.max(min, Math.min(7, Math.max(min, fr.opponents) + Number(value)));
          this.progress.setFreeRace(fr);
          this.syncStepperInPlace('free-opponents', fr.opponents, el);
          return;
        }
        return;
      }
      case 'race-event': {
        const ev = getCampaignEvent(value);
        if (!ev || !this.progress.isUnlocked(ev)) return;
        const hadPaddockBefore = this.progress.isPaddockVisible(ev);
        const armed = hadPaddockBefore ? this.getArmedMap(ev.id) : new Map<string, string>();
        const resolved = resolveEventPaddock(ev, armed);
        this.progress.recordAttempt(ev);
        this.start({
          mapId: ev.mapId,
          format: ev.format ?? 'race',
          laps: ev.laps,
          rivals: resolved.rivals,
          featured: ev.featured,
          grid: resolved.grid,
          playerGridSlot: resolved.playerGridSlot,
          eventId: ev.id,
          armedPlays: resolved.activePlays,
          hadPaddockBefore,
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
      case 'retry': {
        if (!this.lastOutcome) return;
        const prevReq = this.lastOutcome.request;
        if (prevReq.eventId) {
          const ev = getCampaignEvent(prevReq.eventId);
          if (ev) this.progress.recordAttempt(ev);
          this.start({ ...prevReq, hadPaddockBefore: true });
        } else {
          this.start(prevReq);
        }
        return;
      }
    }
  }

  private start(req: AiRaceRequest): void {
    this.close();
    this.actions.onStartRace(req);
  }

  /** Rivals met in unlocked story races, with the pod they brought. */
  private metRivals(): AiRaceEntry[] {
    const met = new Map<RivalId, AiRaceEntry>();
    for (const ev of STORY_RACES) {
      if (!this.progress.isUnlocked(ev)) continue;
      for (const r of ev.rivals) if (!met.has(r.id)) met.set(r.id, { id: r.id, mod: r.mod });
    }
    return [...met.values()];
  }

  private duelRival(met: AiRaceEntry[]): AiRaceEntry {
    return met.find((r) => r.id === this.progress.freeRace.duelRival) ?? met[0];
  }

  private knockoutLapsText(rivals: number): string {
    return t('{laps}: one pod goes out on each but the last', { laps: lapsLabel(knockoutLaps(rivals + 1)) });
  }

  /** Free Race grid: rivals met in unlocked events first, only filling from locked rivals if needed. */
  private freeRaceRequest(mapId: string): AiRaceRequest {
    const fr = this.progress.freeRace;
    const met = this.metRivals();
    if (fr.format === 'duel') {
      const foe = this.duelRival(met);
      return {
        mapId,
        format: 'duel',
        laps: fr.laps,
        rivals: [foe],
        featured: foe.id,
        eventId: null,
      };
    }
    const count = fr.format === 'knockout' ? Math.max(KNOCKOUT_MIN_RIVALS, fr.opponents) : fr.opponents;
    const shuffle = <T>(arr: T[]): void => {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
    };
    const seenIds = new Set<RivalId>(met.map((r) => r.id));
    const pool = met;
    shuffle(pool);
    if (pool.length < count) {
      const locked: AiRaceEntry[] = [];
      for (const id of RIVAL_IDS) {
        if (seenIds.has(id)) continue;
        const d = RIVALS[id];
        locked.push({ id, mod: resolveRivalMod(d) });
      }
      shuffle(locked);
      pool.push(...locked);
    }
    const rivals = pool.slice(0, count);
    return {
      mapId,
      format: fr.format,
      laps: fr.format === 'knockout' ? knockoutLaps(rivals.length + 1) : fr.laps,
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

  /** `lastOneOut`: knockout lap under way, whoever is last over the line goes out. */
  public updateTower(standings: AiRaceStanding[], format: RaceFormat = 'race', lastOneOut = false): void {
    if (standings.length === 0) {
      if (this.towerKey !== '') {
        this.towerKey = '';
        this.tower.innerHTML = '';
      }
      return;
    }
    const playerIdx = standings.findIndex((s) => s.isPlayer);
    const activeCount = standings.filter((s) => s.outLap === null).length;
    // Show the leader, then a window around the player (shorter on short screens)
    const compact = window.innerHeight < 520;
    const reach = compact ? 1 : 2;
    const maxRows = compact ? 4 : 6;
    const shown = new Set<number>([0]);
    for (let i = Math.max(0, playerIdx - reach); i <= Math.min(standings.length - 1, playerIdx + reach); i++) shown.add(i);
    for (let i = 0; shown.size < Math.min(maxRows, standings.length) && i < standings.length; i++) shown.add(i);
    // Short screens have no room to spare for pods that are out
    const idx = [...shown].filter((i) => !compact || i < activeCount || i === playerIdx).sort((a, b) => a - b);
    const leader = standings[0];
    const rows = idx.map((i, k) => {
      const s = standings[i];
      let gap = '';
      if (s.outLap !== null) {
        gap = t('OUT');
      } else if (i > 0) {
        if (s.finishedMs !== null && leader.finishedMs !== null) {
          gap = `+${(Math.max(0, s.finishedMs - leader.finishedMs) / 1000).toFixed(1)}s`;
        } else {
          gap = `+${Math.max(0, Math.round(leader.progress - s.progress))} m`;
        }
      } else if (s.finishedMs !== null) {
        gap = t('FIN');
      }
      const sep = k > 0 && i > idx[k - 1] + 1 ? '<div class="cc-tower-sep"></div>' : '';
      const state =
        (s.isPlayer ? ' is-player' : '') +
        (s.finishedMs !== null ? ' is-fin' : '') +
        (s.outLap !== null ? ' is-out' : '') +
        (lastOneOut && i === activeCount - 1 ? ' is-danger' : '');
      return `${sep}<div class="cc-tower-row${state}"><span class="cc-tower-pos">${i + 1}</span><span class="cc-tower-bar" style="background:${esc(s.color)}"></span><span class="cc-tower-tag">${raw(s.isPlayer ? t('YOU') : s.tag)}</span><span class="cc-tower-gap">${gap}</span></div>`;
    });
    if (format === 'knockout') {
      rows.unshift(`<div class="cc-tower-note${lastOneOut ? ' is-danger' : ''}">${raw(lastOneOut ? t('Last one out') : t('Final lap'))}</div>`);
    } else if (format === 'nowreck') {
      rows.unshift(`<div class="cc-tower-note">${raw(tc('No wrecks'))}</div>`);
    }
    const key = rows.join('');
    if (key === this.towerKey) return;
    this.towerKey = key;
    this.tower.innerHTML = key;
  }

  public pushRadio(ev: AiRaceEvent): void {
    const el = document.createElement('div');
    el.className = `cc-radio-msg cc-radio-${ev.kind}`;
    el.style.setProperty('--rival', rivalUiColor(ev.rival));
    el.innerHTML = `<span class="cc-radio-who">${raw(ev.rival.name)}</span><span class="cc-radio-text">${esc(ev.text)}</span>`;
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
