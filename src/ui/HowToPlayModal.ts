import {
  HOW_TO_PLAY_TOPICS,
  renderHowToPlayFrame,
  type HowToPlaySceneId,
  type HowToPlayTabId,
  type HowToPlayTopic,
} from './HowToPlayAnimations';

interface SectionState {
  topic: HowToPlayTopic;
  sceneId: HowToPlaySceneId;
  sectionEl: HTMLElement;
  canvasEl: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  phaseBadgeEl: HTMLElement;
  progressFillEl: HTMLElement;
  subToggleEl: HTMLElement;
  takeawaysEl: HTMLElement;
  w: number;
  h: number;
  animStartMs: number;
  visible: boolean;
}

/**
 * How to Play — a single continuous, scrollable page with every topic stacked
 * vertically. The topic chips at the top act as jump links and highlight the
 * section currently in view. Each section has its own looping animation that
 * only renders while it is on-screen.
 */
export class HowToPlayModal {
  private readonly overlayEl = document.getElementById('how-to-play-overlay')!;
  private readonly scrollEl = document.getElementById('htp-scroll')!;
  private readonly stickyEl = document.getElementById('htp-sticky')!;
  private readonly tabsEl = document.getElementById('htp-tabs')!;
  private readonly sectionsEl = document.getElementById('htp-sections')!;
  private readonly scrollHintEl = document.getElementById('htp-scroll-hint')!;

  private readonly sections: SectionState[] = [];
  private readonly tabButtons: HTMLButtonElement[] = [];
  private activeIndex = 0;
  private rafId: number | null = null;
  private intersectionObserver: IntersectionObserver | null = null;
  private resizeObserver: ResizeObserver | null = null;

  constructor() {
    document.getElementById('btn-htp-close')?.addEventListener('click', () => this.close());
    document.getElementById('btn-htp-done')?.addEventListener('click', () => this.close());
    this.scrollHintEl.addEventListener('click', () => this.scrollToSection(this.activeIndex + 1));

    this.overlayEl.addEventListener('click', (e) => {
      if (e.target === this.overlayEl) {
        this.close();
      }
    });

    window.addEventListener('keydown', (e) => {
      if (!this.isOpen()) return;
      if (e.code === 'ArrowLeft') {
        e.preventDefault();
        this.scrollToSection(this.activeIndex - 1);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        this.scrollToSection(this.activeIndex + 1);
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

    this.scrollEl.addEventListener('scroll', () => this.updateScrollState(), { passive: true });

    if (typeof IntersectionObserver !== 'undefined') {
      this.intersectionObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            const s = this.sections.find((sec) => sec.canvasEl === entry.target);
            if (!s) continue;
            const wasVisible = s.visible;
            s.visible = entry.isIntersecting;
            // Restart the animation when a section scrolls into view so the
            // user always sees it from the beginning.
            if (s.visible && !wasVisible) s.animStartMs = performance.now();
          }
        },
        { root: this.scrollEl, threshold: 0 }
      );
    }

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const s = this.sections.find((sec) => sec.canvasEl === entry.target);
          if (s) this.syncCanvasSize(s);
        }
      });
    }

    this.buildSections();
  }

  public isOpen(): boolean {
    return !this.overlayEl.classList.contains('hidden');
  }

  public open(initialTab?: HowToPlayTabId): void {
    this.applyInputPreference();
    this.overlayEl.classList.remove('hidden');

    const now = performance.now();
    for (const s of this.sections) {
      s.animStartMs = now;
      this.syncCanvasSize(s);
    }

    const idx = initialTab ? HOW_TO_PLAY_TOPICS.findIndex((t) => t.id === initialTab) : 0;
    if (idx > 0) {
      this.scrollToSection(idx, 'auto');
    } else {
      this.scrollEl.scrollTop = 0;
    }
    this.updateScrollState();
    this.startLoop();
  }

  public close(): void {
    this.stopLoop();
    this.overlayEl.classList.add('hidden');
  }

  private isTouchPreferred(): boolean {
    return (
      document.body.classList.contains('touch-mode') ||
      window.matchMedia('(hover: none) and (pointer: coarse)').matches
    );
  }

  /** Default the controls section to the user's likely input method. */
  private applyInputPreference(): void {
    const controls = this.sections.find((s) => s.topic.id === 'controls');
    if (!controls) return;
    controls.sceneId = this.isTouchPreferred() ? 'controls_mobile' : 'controls_keyboard';
    this.renderSectionDetails(controls);
  }

  private buildSections(): void {
    this.tabsEl.innerHTML = '';
    this.sectionsEl.innerHTML = '';

    HOW_TO_PLAY_TOPICS.forEach((topic, idx) => {
      // Jump-link chip
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `htp-tab ${idx === 0 ? 'active' : ''}`;
      btn.textContent = topic.tabLabel;
      btn.addEventListener('click', () => this.scrollToSection(idx));
      this.tabsEl.appendChild(btn);
      this.tabButtons.push(btn);

      // Section
      const sectionEl = document.createElement('section');
      sectionEl.className = 'htp-section';
      sectionEl.dataset.topic = topic.id;
      sectionEl.innerHTML = `
        <div class="htp-stage-bar">
          <h3><span class="htp-section-num">${idx + 1}</span>${topic.title}</h3>
          <div class="htp-sub-toggle hidden"></div>
        </div>
        <div class="htp-canvas-wrap">
          <canvas class="htp-canvas"></canvas>
          <div class="htp-phase-badge" data-tone="neutral"></div>
          <div class="htp-progress-track"><div class="htp-progress-fill"></div></div>
        </div>
        <ul class="htp-takeaways"></ul>
      `;
      this.sectionsEl.appendChild(sectionEl);

      const canvasEl = sectionEl.querySelector('canvas') as HTMLCanvasElement;
      const state: SectionState = {
        topic,
        sceneId: topic.defaultScene,
        sectionEl,
        canvasEl,
        ctx: canvasEl.getContext('2d')!,
        phaseBadgeEl: sectionEl.querySelector('.htp-phase-badge') as HTMLElement,
        progressFillEl: sectionEl.querySelector('.htp-progress-fill') as HTMLElement,
        subToggleEl: sectionEl.querySelector('.htp-sub-toggle') as HTMLElement,
        takeawaysEl: sectionEl.querySelector('.htp-takeaways') as HTMLElement,
        w: 720,
        h: 300,
        animStartMs: 0,
        // Without IntersectionObserver support, just render everything.
        visible: !this.intersectionObserver,
      };
      this.sections.push(state);
      this.renderSectionDetails(state);

      this.intersectionObserver?.observe(canvasEl);
      this.resizeObserver?.observe(canvasEl);
    });
  }

  private renderSectionDetails(s: SectionState): void {
    const { topic } = s;
    s.subToggleEl.innerHTML = '';
    if (topic.subOptions && topic.subOptions.length > 0) {
      s.subToggleEl.classList.remove('hidden');
      for (const opt of topic.subOptions) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `htp-sub-btn ${s.sceneId === opt.id ? 'active' : ''}`;
        btn.textContent = opt.label;
        btn.addEventListener('click', () => {
          s.sceneId = opt.id;
          s.animStartMs = performance.now();
          this.renderSectionDetails(s);
        });
        s.subToggleEl.appendChild(btn);
      }
    } else {
      s.subToggleEl.classList.add('hidden');
    }

    const bullets = topic.takeaways[s.sceneId] ?? [];
    s.takeawaysEl.innerHTML = bullets.map((b) => `<li>${b}</li>`).join('');
  }

  private scrollToSection(index: number, behavior: ScrollBehavior = 'smooth'): void {
    if (index < 0 || index >= this.sections.length) return;
    const target = this.sections[index].sectionEl;
    const top = target.offsetTop - this.stickyEl.offsetHeight - 8;
    this.scrollEl.scrollTo({ top: Math.max(0, top), behavior });
  }

  /** Highlights the chip of the section in view and toggles the scroll hint. */
  private updateScrollState(): void {
    const scrollTop = this.scrollEl.scrollTop;
    const viewportH = this.scrollEl.clientHeight;
    const atBottom = scrollTop + viewportH >= this.scrollEl.scrollHeight - 24;
    const line = scrollTop + this.stickyEl.offsetHeight + viewportH * 0.25;

    let active = 0;
    if (atBottom) {
      active = this.sections.length - 1;
    } else {
      this.sections.forEach((s, idx) => {
        if (s.sectionEl.offsetTop <= line) active = idx;
      });
    }

    if (active !== this.activeIndex) {
      this.activeIndex = active;
      this.tabButtons.forEach((b, idx) => b.classList.toggle('active', idx === active));
    }

    this.scrollHintEl.classList.toggle('htp-scroll-hint-hidden', atBottom);
  }

  private syncCanvasSize(s: SectionState): void {
    const rect = s.canvasEl.getBoundingClientRect();
    const w = Math.max(280, Math.round(rect.width || 720));
    const h = Math.max(180, Math.round(rect.height || 300));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    s.w = w;
    s.h = h;
    s.canvasEl.width = Math.round(w * dpr);
    s.canvasEl.height = Math.round(h * dpr);
    s.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.isOpen()) this.renderSection(s, performance.now());
  }

  private renderSection(s: SectionState, now: number): void {
    const elapsedSec = (now - s.animStartMs) / 1000;
    const res = renderHowToPlayFrame(s.ctx, s.w, s.h, s.sceneId, elapsedSec);
    s.phaseBadgeEl.textContent = res.phaseText;
    s.phaseBadgeEl.dataset.tone = res.phaseTone;
    s.progressFillEl.style.width = `${Math.round(res.progress * 100)}%`;
  }

  private startLoop(): void {
    if (this.rafId !== null) return;
    const tick = (now: number) => {
      if (!this.isOpen()) {
        this.rafId = null;
        return;
      }
      for (const s of this.sections) {
        if (s.visible) this.renderSection(s, now);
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
