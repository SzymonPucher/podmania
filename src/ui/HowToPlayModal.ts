import { t } from '../i18n';
import {
  HOW_TO_PLAY_PARAMS,
  HOW_TO_PLAY_TOPICS,
  renderHowToPlayFrame,
  type HowToPlaySceneId,
  type HowToPlayTabId,
  type HowToPlayTopic,
} from './HowToPlayAnimations';

interface TopicCardState {
  index: number;
  topic: HowToPlayTopic;
  sceneId: HowToPlaySceneId;
  sectionEl: HTMLElement;
  canvasEl: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  phaseBadgeEl: HTMLElement;
  progressFillEl: HTMLElement;
  takeawaysEl: HTMLUListElement;
  subButtons: Map<HowToPlaySceneId, HTMLButtonElement>;
  canvasW: number;
  canvasH: number;
}

const PREVIEW_TIME_SEC: Record<HowToPlaySceneId, number> = {
  controls_keyboard: 1.4,
  controls_mobile: 1.4,
  controls_xbox: 1.4,
  turning: 2.2,
  overheating: 3.1,
  hull: 2.8,
  landings_boost: 3.4,
  landings_avoid: 2.6,
  configs_stock: 1.5,
  configs_nitro: 2.4,
  configs_cooled: 3.2,
  configs_flying: 2.2,
};

const CONFIG_SCENE_DURATION_SEC: Partial<Record<HowToPlaySceneId, number>> = {
  configs_stock: 4.6,
  configs_nitro: 5.2,
  configs_cooled: 5.4,
  configs_flying: 4.6,
};

export class HowToPlayModal {
  private readonly overlayEl = document.getElementById('how-to-play-overlay')!;
  private readonly tabsEl = document.getElementById('htp-tabs')!;
  private readonly stepCounterEl = document.getElementById('htp-step-counter')!;
  private readonly feedEl = document.getElementById('htp-feed')!;

  private readonly tabButtons: HTMLButtonElement[] = [];
  private readonly cards: TopicCardState[] = [];

  private activeIndex = 0;
  private rafId: number | null = null;
  private scrollSyncRafId: number | null = null;
  private animStartMs = 0;
  private scrollLockUntilMs = 0;
  private resizeObserver: ResizeObserver | null = null;
  private configsAutoSwitch = true;

  constructor() {
    document.getElementById('btn-htp-close')?.addEventListener('click', () => this.close());

    this.overlayEl.addEventListener('click', (e) => {
      if (e.target === this.overlayEl) {
        this.close();
      }
    });

    window.addEventListener('keydown', (e) => {
      if (!this.isOpen()) return;
      if (e.code === 'ArrowLeft') {
        e.preventDefault();
        this.jumpToTopic(
          (this.activeIndex - 1 + this.cards.length) % this.cards.length,
          true
        );
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        this.jumpToTopic((this.activeIndex + 1) % this.cards.length, true);
      }
    });

    document.addEventListener('visibilitychange', () => {
      if (!this.isOpen()) return;
      if (document.hidden) {
        this.stopLoop();
      } else {
        this.startLoop();
      }
    });

    this.feedEl.addEventListener('scroll', () => this.scheduleScrollSync(), {
      passive: true,
    });

    this.buildTabs();
    this.buildFeed();

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        if (this.isOpen()) {
          this.syncAllCanvasSizes();
        }
      });
      this.resizeObserver.observe(this.feedEl);
    }

    window.addEventListener('resize', () => {
      if (this.isOpen()) {
        this.syncAllCanvasSizes();
      }
    });
  }

  /** Rebuilds the tab strip and topic feed in the active UI language. */
  public refreshLanguage(): void {
    const wasOpen = this.isOpen();
    const activeIndex = this.activeIndex;
    const scenes = new Map(this.cards.map((c) => [c.topic.id, c.sceneId]));
    this.stopLoop();
    this.buildTabs();
    this.buildFeed();
    for (const card of this.cards) {
      const scene = scenes.get(card.topic.id);
      if (scene) this.setCardScene(card, scene, false);
    }
    if (wasOpen) {
      this.syncAllCanvasSizes();
      this.setActiveIndex(activeIndex, true);
      this.scrollToCard(activeIndex, false);
      this.startLoop();
    }
  }

  public isOpen(): boolean {
    return !this.overlayEl.classList.contains('hidden');
  }

  public open(initialTab?: HowToPlayTabId): void {
    this.configsAutoSwitch = true;
    const controlsCard = this.cards.find((c) => c.topic.id === 'controls');
    if (controlsCard) {
      const preferredScene: HowToPlaySceneId = this.isGamepadConnected()
        ? 'controls_xbox'
        : this.isTouchPreferred()
          ? 'controls_mobile'
          : 'controls_keyboard';
      this.setCardScene(controlsCard, preferredScene, false);
    }

    let targetIndex = 0;
    if (initialTab) {
      const idx = HOW_TO_PLAY_TOPICS.findIndex((t) => t.id === initialTab);
      targetIndex = idx >= 0 ? idx : 0;
    }

    this.overlayEl.classList.remove('hidden');
    this.syncAllCanvasSizes();
    this.setActiveIndex(targetIndex, true);
    this.scrollToCard(targetIndex, false);
    this.startLoop();
  }

  public close(): void {
    this.stopLoop();
    if (this.scrollSyncRafId !== null) {
      cancelAnimationFrame(this.scrollSyncRafId);
      this.scrollSyncRafId = null;
    }
    this.overlayEl.classList.add('hidden');
  }

  private isTouchPreferred(): boolean {
    return (
      document.body.classList.contains('touch-mode') ||
      window.matchMedia('(hover: none) and (pointer: coarse)').matches
    );
  }

  private getCanvasZoom(): number {
    const isPortrait = window.matchMedia('(orientation: portrait)').matches;
    if (isPortrait && (this.isTouchPreferred() || window.innerWidth <= 640)) {
      return 0.8;
    }
    const isCompactLandscape =
      window.matchMedia('(orientation: landscape)').matches &&
      (window.innerHeight <= 540 || this.isTouchPreferred());
    if (isCompactLandscape) {
      return 0.8;
    }
    return 1;
  }

  private isGamepadConnected(): boolean {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return false;
    }
    const pads = navigator.getGamepads();
    if (!pads) return false;
    for (let i = 0; i < pads.length; i++) {
      const gp = pads[i];
      if (gp && gp.connected && gp.axes.length >= 4) {
        return true;
      }
    }
    return false;
  }

  private buildTabs(): void {
    this.tabsEl.innerHTML = '';
    this.tabButtons.length = 0;

    HOW_TO_PLAY_TOPICS.forEach((topic, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.role = 'tab';
      btn.className = 'htp-tab';
      btn.setAttribute('aria-selected', idx === 0 ? 'true' : 'false');
      btn.innerHTML = `<span class="htp-tab-num">${idx + 1}</span><span>${t(topic.tabLabel)}</span>`;
      btn.addEventListener('click', () => this.jumpToTopic(idx, true));
      this.tabsEl.appendChild(btn);
      this.tabButtons.push(btn);
    });
  }

  private buildFeed(): void {
    this.feedEl.innerHTML = '';
    this.cards.length = 0;

    HOW_TO_PLAY_TOPICS.forEach((topic, idx) => {
      const section = document.createElement('section');
      section.className = 'htp-section';
      section.dataset.topicId = topic.id;

      const stageBar = document.createElement('div');
      stageBar.className = 'htp-stage-bar';

      const titleWrap = document.createElement('div');
      titleWrap.className = 'htp-stage-title-wrap';

      const indexBadge = document.createElement('span');
      indexBadge.className = 'htp-section-index';
      indexBadge.textContent = String(idx + 1).padStart(2, '0');

      const heading = document.createElement('h3');
      heading.textContent = t(topic.title);

      titleWrap.appendChild(indexBadge);
      titleWrap.appendChild(heading);
      stageBar.appendChild(titleWrap);

      const subButtons = new Map<HowToPlaySceneId, HTMLButtonElement>();
      if (topic.subOptions && topic.subOptions.length > 0) {
        const subToggle = document.createElement('div');
        subToggle.className = 'htp-sub-toggle';

        for (const opt of topic.subOptions) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'htp-sub-btn';
          btn.textContent = t(opt.label);
          btn.addEventListener('click', () => {
            const card = this.cards[idx];
            if (!card) return;
            if (card.topic.id === 'configs') {
              this.configsAutoSwitch = false;
            }
            this.setCardScene(card, opt.id, true);
            if (this.activeIndex !== idx) {
              this.jumpToTopic(idx, true);
            } else {
              this.animStartMs = performance.now();
            }
          });
          subToggle.appendChild(btn);
          subButtons.set(opt.id, btn);
        }
        stageBar.appendChild(subToggle);
      }

      const canvasWrap = document.createElement('div');
      canvasWrap.className = 'htp-canvas-wrap';

      const canvas = document.createElement('canvas');
      canvas.className = 'htp-canvas';
      const ctx = canvas.getContext('2d')!;

      const phaseBadge = document.createElement('div');
      phaseBadge.className = 'htp-phase-badge';
      phaseBadge.dataset.tone = 'amber';

      const progressTrack = document.createElement('div');
      progressTrack.className = 'htp-progress-track';
      const progressFill = document.createElement('div');
      progressFill.className = 'htp-progress-fill';
      progressTrack.appendChild(progressFill);

      canvasWrap.appendChild(canvas);
      canvasWrap.appendChild(phaseBadge);
      canvasWrap.appendChild(progressTrack);

      canvasWrap.addEventListener('click', () => {
        if (this.activeIndex !== idx) {
          this.jumpToTopic(idx, true);
        }
      });

      const takeaways = document.createElement('ul');
      takeaways.className = 'htp-takeaways';

      section.appendChild(stageBar);
      section.appendChild(canvasWrap);
      section.appendChild(takeaways);
      this.feedEl.appendChild(section);

      const card: TopicCardState = {
        index: idx,
        topic,
        sceneId: topic.defaultScene,
        sectionEl: section,
        canvasEl: canvas,
        ctx,
        phaseBadgeEl: phaseBadge,
        progressFillEl: progressFill,
        takeawaysEl: takeaways,
        subButtons,
        canvasW: 720,
        canvasH: 252,
      };
      this.cards.push(card);
      this.setCardScene(card, topic.defaultScene, false);
    });

    const endFooter = document.createElement('div');
    endFooter.className = 'htp-feed-end';
    endFooter.innerHTML = `
      <span class="htp-feed-end-text">${t("You've reached the end of all {count} pilot mechanics.", { count: HOW_TO_PLAY_TOPICS.length })}</span>
      <div class="htp-feed-end-actions">
        <button type="button" class="btn btn-secondary" id="btn-htp-top">${t('↑ Back to Top')}</button>
        <button type="button" class="btn btn-primary" id="btn-htp-done">${t('Got It — Close')}</button>
      </div>
    `;
    this.feedEl.appendChild(endFooter);

    endFooter.querySelector('#btn-htp-top')?.addEventListener('click', () => {
      this.jumpToTopic(0, true);
    });
    endFooter.querySelector('#btn-htp-done')?.addEventListener('click', () => {
      this.close();
    });
  }

  private setCardScene(
    card: TopicCardState,
    sceneId: HowToPlaySceneId,
    renderIfOpen: boolean
  ): void {
    card.sceneId = sceneId;
    card.subButtons.forEach((btn, id) => {
      btn.classList.toggle('active', id === sceneId);
    });
    const bullets = card.topic.takeaways[sceneId] ?? [];
    card.takeawaysEl.innerHTML = bullets.map((b) => `<li>${t(b, HOW_TO_PLAY_PARAMS)}</li>`).join('');

    if (renderIfOpen && this.isOpen()) {
      this.renderCardAt(card, PREVIEW_TIME_SEC[sceneId]);
    }
  }

  private jumpToTopic(index: number, smooth: boolean): void {
    this.scrollLockUntilMs = performance.now() + (smooth ? 600 : 100);
    this.setActiveIndex(index, true);
    this.scrollToCard(index, smooth);
  }

  private scrollToCard(index: number, smooth: boolean): void {
    const card = this.cards[index];
    if (!card) return;
    const targetTop = Math.max(0, card.sectionEl.offsetTop - 12);
    this.feedEl.scrollTo({
      top: targetTop,
      behavior: smooth ? 'smooth' : 'auto',
    });
  }

  private setActiveIndex(index: number, restartAnim: boolean): void {
    const clamped = Math.max(0, Math.min(this.cards.length - 1, index));
    const changed = clamped !== this.activeIndex;
    this.activeIndex = clamped;

    if (changed || restartAnim) {
      this.animStartMs = performance.now();
    }

    this.stepCounterEl.textContent = `${clamped + 1} / ${this.cards.length}`;

    this.tabButtons.forEach((btn, idx) => {
      const isActive = idx === clamped;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });

    const activeTab = this.tabButtons[clamped];
    if (activeTab && this.isOpen()) {
      activeTab.scrollIntoView({
        inline: 'nearest',
        block: 'nearest',
        behavior: 'smooth',
      });
    }

    this.cards.forEach((card, idx) => {
      const isActive = idx === clamped;
      card.sectionEl.classList.toggle('is-active', isActive);
    });
  }

  private scheduleScrollSync(): void {
    if (this.scrollSyncRafId !== null) return;
    this.scrollSyncRafId = requestAnimationFrame(() => {
      this.scrollSyncRafId = null;
      if (!this.isOpen()) return;
      if (performance.now() < this.scrollLockUntilMs) return;
      this.syncActiveFromScroll();
    });
  }

  private syncActiveFromScroll(): void {
    const feed = this.feedEl;
    if (feed.scrollTop <= 10) {
      if (this.activeIndex !== 0) this.setActiveIndex(0, true);
      return;
    }

    if (feed.scrollTop + feed.clientHeight >= feed.scrollHeight - 10) {
      const last = this.cards.length - 1;
      if (this.activeIndex !== last) this.setActiveIndex(last, true);
      return;
    }

    const feedRect = feed.getBoundingClientRect();
    const focusY = feedRect.top + feedRect.height * 0.42;

    let bestIdx = this.activeIndex;
    let bestDist = Infinity;

    for (const card of this.cards) {
      const rect = card.sectionEl.getBoundingClientRect();
      if (rect.bottom <= feedRect.top || rect.top >= feedRect.bottom) {
        continue;
      }
      const centerY = (rect.top + rect.bottom) * 0.5;
      const dist = Math.abs(centerY - focusY);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = card.index;
      }
    }

    if (bestIdx !== this.activeIndex) {
      this.setActiveIndex(bestIdx, true);
    }
  }

  private syncAllCanvasSizes(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const zoom = this.getCanvasZoom();
    for (const card of this.cards) {
      const rect = card.canvasEl.getBoundingClientRect();
      const cssW = Math.max(240, Math.round(rect.width || 720));
      const cssH = Math.max(150, Math.round(rect.height || 252));
      card.canvasW = Math.round(cssW / zoom);
      card.canvasH = Math.round(cssH / zoom);
      card.canvasEl.width = Math.round(cssW * dpr);
      card.canvasEl.height = Math.round(cssH * dpr);
      card.ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, 0, 0);

      const t =
        card.index === this.activeIndex
          ? (performance.now() - this.animStartMs) / 1000
          : PREVIEW_TIME_SEC[card.sceneId];
      this.renderCardAt(card, t);
    }
  }

  private renderCardAt(card: TopicCardState, elapsedSec: number): void {
    const res = renderHowToPlayFrame(
      card.ctx,
      card.canvasW,
      card.canvasH,
      card.sceneId,
      elapsedSec
    );
    card.phaseBadgeEl.textContent = res.phaseText ? t(res.phaseText) : '';
    card.phaseBadgeEl.dataset.tone = res.phaseTone;
    card.phaseBadgeEl.style.display = res.phaseText ? '' : 'none';
    card.progressFillEl.style.width = `${Math.round(res.progress * 100)}%`;
  }

  private startLoop(): void {
    if (this.rafId !== null) return;
    this.animStartMs = performance.now();
    const tick = (now: number) => {
      if (!this.isOpen()) {
        this.rafId = null;
        return;
      }
      const activeCard = this.cards[this.activeIndex];
      if (activeCard) {
        let elapsedSec = (now - this.animStartMs) / 1000;
        if (
          activeCard.topic.id === 'configs' &&
          this.configsAutoSwitch &&
          activeCard.topic.subOptions &&
          activeCard.topic.subOptions.length > 1
        ) {
          const segDur = CONFIG_SCENE_DURATION_SEC[activeCard.sceneId] ?? 5.0;
          if (elapsedSec >= segDur * 2) {
            const opts = activeCard.topic.subOptions;
            const curIdx = opts.findIndex((o) => o.id === activeCard.sceneId);
            const nextOpt = opts[(curIdx + 1) % opts.length];
            this.setCardScene(activeCard, nextOpt.id, false);
            this.animStartMs = now;
            elapsedSec = 0;
          }
        }
        this.renderCardAt(activeCard, elapsedSec);
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}
