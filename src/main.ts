import './styles.css';
import { horologyAudio } from './audio';
import {
  formatDisplayTime,
  getDayPhase,
  getLengthTier,
  getMinuteKey,
  msUntilNextMinute,
  selectDailyQuote,
  splitHighlight
} from './clock';
import { CALIBER_PIVOTS, ESCAPEMENT_SPEC, type CadenceMode } from './caliber';
import { ExhibitionMovementCanvas } from './movement';
import { ReversoController } from './reverso';
import { HorologyScene } from './scene';
import type { ClockSettings, Language, QuoteDataset, QuoteEntry, ThemeMode } from './types';

const STORAGE_KEY = 'author-clock-settings-v1';

const UI_COPY: Record<
  Language,
  {
    formatLabel: string;
    format24: string;
    format12: string;
    langLabel: string;
    themeLabel: string;
    themeDay: string;
    themeNight: string;
    loupeAria: string;
    crownOpenAria: string;
    crownCloseAria: string;
    backplateAria: string;
    loading: string;
  }
> = {
  tr: {
    formatLabel: 'Saat biçimi',
    format24: '24 saat',
    format12: 'AM · PM',
    langLabel: 'Dil',
    themeLabel: 'Baskı',
    themeDay: 'Gündüz',
    themeNight: 'Gece',
    loupeAria: 'Mekanizma hızı',
    crownOpenAria: 'Saat ayarlarını aç',
    crownCloseAria: 'Saat ayarlarını kapat',
    backplateAria: 'Saat ayarları',
    loading: 'Saat okunuyor…'
  },
  en: {
    formatLabel: 'Time format',
    format24: '24-hour',
    format12: 'AM · PM',
    langLabel: 'Language',
    themeLabel: 'Edition',
    themeDay: 'Daylight',
    themeNight: 'Night',
    loupeAria: 'Movement speed',
    crownOpenAria: 'Open clock settings',
    crownCloseAria: 'Close clock settings',
    backplateAria: 'Clock settings',
    loading: 'Reading the time…'
  }
};

const datasetCache: Partial<Record<Language, QuoteDataset>> = {};

function detectSystemTheme(): ThemeMode {
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

function loadSettings(): ClockSettings {
  const defaults: ClockSettings = {
    lang: 'tr',
    format: '24h',
    theme: detectSystemTheme()
  };

  const params = new URLSearchParams(window.location.search);
  const qTheme = params.get('theme');
  const qLang = params.get('lang');
  const qFormat = params.get('format');

  let stored: Partial<ClockSettings> = {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) stored = JSON.parse(raw) as Partial<ClockSettings>;
  } catch {
    // Ignore storage errors
  }

  return {
    lang: qLang === 'en' || qLang === 'tr' ? qLang : stored.lang === 'en' ? 'en' : defaults.lang,
    format: qFormat === '12h' || qFormat === '24h' ? qFormat : stored.format === '12h' ? '12h' : defaults.format,
    theme:
      qTheme === 'light' || qTheme === 'dark'
        ? qTheme
        : stored.theme === 'dark' || stored.theme === 'light'
          ? stored.theme
          : defaults.theme
  };
}

function saveSettings(settings: ClockSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

async function getDataset(lang: Language): Promise<QuoteDataset> {
  const cached = datasetCache[lang];
  if (cached) return cached;

  const res = await fetch(`./data/quotes-${lang}.json`);
  if (!res.ok) {
    throw new Error(`Could not load quotes-${lang}.json (${res.status})`);
  }
  const data = (await res.json()) as QuoteDataset;
  datasetCache[lang] = data;
  return data;
}

function renderQuoteInto(el: HTMLElement, entry: QuoteEntry | null): void {
  el.textContent = '';
  if (!entry) return;

  const tier = getLengthTier(entry.quote);
  const parts = splitHighlight(entry.quote, entry.highlight);
  el.dataset.tier = tier;
  el.dataset.hanging = /^[“"«‘]/.test(entry.quote.trimStart()) ? 'true' : 'false';

  const folioCol = el.closest<HTMLElement>('.folio-column');
  if (folioCol && el.id === 'quote-text') {
    folioCol.dataset.tier = tier;
  }

  if (parts.before) {
    el.appendChild(document.createTextNode(parts.before));
  }
  if (parts.match) {
    const strong = document.createElement('strong');
    strong.textContent = parts.match;
    el.appendChild(strong);
  }
  if (parts.after) {
    el.appendChild(document.createTextNode(parts.after));
  }
}

class VakitnameApp {
  private settings: ClockSettings;
  private minuteTimerId: number | null = null;
  private secondsIntervalId: number | null = null;
  private manualTimeOverride: string | null = null;
  private lastMinuteKey = '';
  private currentEntry: QuoteEntry | null = null;
  private dirtyFrontOnClose = false;
  private rollerActive = false;

  private readonly stageEl = document.getElementById('app') as HTMLElement;
  private readonly webglCanvas = document.getElementById('webgl-canvas') as HTMLCanvasElement;
  private readonly cardEl = document.getElementById('monolith-card') as HTMLElement;
  private readonly frontEl = document.getElementById('face-front') as HTMLElement;
  private readonly backEl = document.getElementById('face-back') as HTMLElement;
  private readonly crownEl = document.getElementById('brass-crown') as HTMLButtonElement;

  private readonly frontTimeEl = document.getElementById('clock-time') as HTMLTimeElement;
  private readonly backTimeEl = document.getElementById('back-live-time') as HTMLTimeElement;
  private readonly quoteLayerOld = document.getElementById('quote-layer-old') as HTMLElement;
  private readonly quoteLayerCur = document.getElementById('quote-layer-current') as HTMLElement;
  private readonly quoteOldEl = document.getElementById('quote-text-old') as HTMLElement;
  private readonly quoteEl = document.getElementById('quote-text') as HTMLElement;
  private readonly authorEl = document.getElementById('quote-author') as HTMLElement;
  private readonly titleEl = document.getElementById('quote-title') as HTMLElement;
  private readonly rollerEl = document.getElementById('proof-roller') as HTMLElement;
  private readonly secondsPipEl = document.getElementById('seconds-pip') as HTMLElement;
  private readonly slitGlintEl = document.querySelector<HTMLElement>('.slit-glint');
  private lastSlitGlintStr = '';
  private pulseRafId: number | null = null;

  // Controls on backplate
  private readonly ctrlFormat = document.getElementById('ctrl-format') as HTMLButtonElement;
  private readonly ctrlLang = document.getElementById('ctrl-lang') as HTMLButtonElement;
  private readonly ctrlTheme = document.getElementById('ctrl-theme') as HTMLButtonElement;

  private readonly labelFormat = document.getElementById('label-format') as HTMLElement;
  private readonly optFormat24 = document.getElementById('opt-format-24') as HTMLElement;
  private readonly optFormat12 = document.getElementById('opt-format-12') as HTMLElement;
  private readonly labelLang = document.getElementById('label-lang') as HTMLElement;
  private readonly langFaceEl = document.getElementById('lang-face') as HTMLElement;
  private readonly langHintEl = document.getElementById('lang-hint') as HTMLElement;
  private readonly labelTheme = document.getElementById('label-theme') as HTMLElement;
  private readonly optThemeDay = document.getElementById('opt-theme-day') as HTMLElement;
  private readonly optThemeNight = document.getElementById('opt-theme-night') as HTMLElement;
  private readonly loupeCadenceEl = document.getElementById('loupe-cadence') as HTMLElement;
  private readonly loupeBtns = [...document.querySelectorAll<HTMLButtonElement>('.loupe-btn')];

  private readonly scene: HorologyScene;
  private readonly movement: ExhibitionMovementCanvas;
  private readonly reverso: ReversoController;

  constructor() {
    this.settings = loadSettings();

    const params = new URLSearchParams(window.location.search);
    const tParam = params.get('time');
    if (tParam && /^([01]\d|2[0-3]):([0-5]\d)$/.test(tParam)) {
      this.manualTimeOverride = tParam;
    }

    // Initialize procedural Three.js PBR horology scene (auto-falls back cleanly if unavailable)
    this.scene = new HorologyScene(this.webglCanvas);
    this.stageEl.dataset.webgl = this.scene.isWebGLReady() ? 'ready' : 'fallback';
    this.scene.setThemeTarget(this.settings.theme === 'dark' ? 1 : 0);

    // Initialize crisp high-DPI exhibition Cal. 1440 horology movement inside backplate window
    const movCanvas = document.getElementById('movement-canvas') as HTMLCanvasElement;
    this.movement = new ExhibitionMovementCanvas(movCanvas);
    this.movement.setTheme(this.settings.theme === 'dark');

    // Initialize 180° Reverso controller coupled to Three.js scene
    this.reverso = new ReversoController(
      this.stageEl,
      this.cardEl,
      this.frontEl,
      this.backEl,
      this.crownEl,
      this.scene,
      {
        onPhaseChange: (phase) => {
          this.updateCrownAria();
          if (phase === 'opening' || phase === 'back' || phase === 'scrubbing') {
            this.movement.resize();
            this.movement.start();
          } else if (phase === 'front') {
            this.movement.stop();
          }
        },
        onSettledFront: () => {
          this.updateCrownAria();
          this.movement.stop();
          if (this.dirtyFrontOnClose) {
            this.dirtyFrontOnClose = false;
            this.frontEl.classList.remove('wet-ink');
            void this.frontEl.offsetWidth;
            this.frontEl.classList.add('wet-ink');
            window.setTimeout(() => this.frontEl.classList.remove('wet-ink'), 420);
          }
        },
        onSettledBack: () => {
          this.updateCrownAria();
          this.movement.resize();
          this.movement.start();
          this.ctrlFormat.focus({ preventScroll: true });
        },
        onCrownWind: (deltaRad) => {
          this.movement.windCrown(deltaRad);
          this.movement.triggerSettingClutch();
          if (this.slitGlintEl) {
            this.lastSlitGlintStr = '0.96';
            this.slitGlintEl.style.opacity = '0.96';
          }
        },
        onPointer: (nx, ny) => {
          this.movement.setPointer(nx, ny);
        }
      }
    );

    window.addEventListener('resize', () => {
      if (this.reverso.isOpen()) this.movement.resize();
    });

    this.bindEvents();
    this.applySettingsUI();
    this.exposeTestHook();
  }

  public async start(): Promise<void> {
    this.quoteEl.textContent = UI_COPY[this.settings.lang].loading;
    await this.renderNow(false);
    this.reverso.playIntro();
    this.scheduleNextMinute();
    this.startSecondsTrack();
    this.startBeatPulse();
    this.registerServiceWorker();
  }

  private bindEvents(): void {
    this.ctrlFormat.addEventListener('click', (e) => {
      e.stopPropagation();
      horologyAudio.playSwitchSlide();
      this.settings.format = this.settings.format === '24h' ? '12h' : '24h';
      this.dirtyFrontOnClose = true;
      saveSettings(this.settings);
      this.applySettingsUI();
      this.updateClockDisplays(this.getCurrentDate());
    });

    this.ctrlLang.addEventListener('click', (e) => {
      e.stopPropagation();
      horologyAudio.playDrumFlip();
      this.settings.lang = this.settings.lang === 'tr' ? 'en' : 'tr';
      this.dirtyFrontOnClose = true;
      saveSettings(this.settings);
      this.applySettingsUI();
      this.langFaceEl.classList.remove('lang-swap');
      void this.langFaceEl.offsetWidth;
      this.langFaceEl.classList.add('lang-swap');
      window.setTimeout(() => this.langFaceEl.classList.remove('lang-swap'), 200);
      void this.renderNow(false);
    });

    for (const btn of this.loupeBtns) {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const raw = Number(btn.dataset.cadence);
        if (raw === 0.25 || raw === 1 || raw === 10) {
          horologyAudio.playRatchetClick();
          this.movement.setCadence(raw);
          this.syncLoupeUI(raw);
        }
      });
    }

    this.ctrlTheme.addEventListener('click', (e) => {
      e.stopPropagation();
      horologyAudio.playSwitchSlide();
      this.settings.theme = this.settings.theme === 'light' ? 'dark' : 'light';
      saveSettings(this.settings);
      this.applySettingsUI();
      this.scene.setThemeTarget(this.settings.theme === 'dark' ? 1 : 0);
      this.movement.setTheme(this.settings.theme === 'dark');
    });

    // Click outside monolith closes backplate
    this.stageEl.addEventListener('click', (e) => {
      if (!this.reverso.isOpen()) return;
      const target = e.target as HTMLElement;
      if (!this.cardEl.contains(target) && !this.crownEl.contains(target)) {
        this.reverso.close();
      }
    });

    // Keyboard shortcuts: Escape closes, S toggles Reverso
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.reverso.isOpen()) {
        e.preventDefault();
        this.reverso.close();
        this.crownEl.focus({ preventScroll: true });
      } else if ((e.key === 's' || e.key === 'S') && !e.metaKey && !e.ctrlKey && !e.altKey) {
        this.reverso.toggle();
      }
    });

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        void this.renderNow(false);
        this.scheduleNextMinute();
      }
    });
  }

  private updateCrownAria(): void {
    const copy = UI_COPY[this.settings.lang];
    const open = this.reverso.isOpen();
    const label = open ? copy.crownCloseAria : copy.crownOpenAria;
    this.crownEl.setAttribute('aria-label', label);
    this.crownEl.title = label;
  }

  private syncLoupeUI(mode: CadenceMode): void {
    for (const btn of this.loupeBtns) {
      btn.setAttribute('aria-checked', String(Number(btn.dataset.cadence) === mode));
    }
  }

  private applySettingsUI(): void {
    this.stageEl.dataset.theme = this.settings.theme;
    document.documentElement.lang = this.settings.lang;

    const copy = UI_COPY[this.settings.lang];
    this.labelFormat.textContent = copy.formatLabel;
    this.optFormat24.textContent = copy.format24;
    this.optFormat12.textContent = copy.format12;
    this.labelLang.textContent = copy.langLabel;
    this.langFaceEl.textContent = this.settings.lang === 'tr' ? 'Türkçe' : 'English';
    this.langFaceEl.dataset.lang = this.settings.lang;
    this.langHintEl.textContent = this.settings.lang === 'tr' ? 'EN' : 'TR';
    this.labelTheme.textContent = copy.themeLabel;
    this.optThemeDay.textContent = copy.themeDay;
    this.optThemeNight.textContent = copy.themeNight;
    this.loupeCadenceEl.setAttribute('aria-label', copy.loupeAria);
    this.backEl.setAttribute('aria-label', copy.backplateAria);

    this.ctrlFormat.setAttribute('aria-checked', String(this.settings.format === '12h'));
    this.ctrlLang.setAttribute('aria-checked', String(this.settings.lang === 'en'));
    this.ctrlTheme.setAttribute('aria-checked', String(this.settings.theme === 'dark'));
    this.syncLoupeUI(this.movement.getCadence());

    this.updateCrownAria();

    const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.content = this.settings.theme === 'dark' ? '#131210' : '#e2dad0';
    }
  }

  private getCurrentDate(): Date {
    if (this.manualTimeOverride) {
      const [h, m] = this.manualTimeOverride.split(':').map(Number);
      const d = new Date();
      d.setHours(h, m, d.getSeconds(), d.getMilliseconds());
      return d;
    }
    return new Date();
  }

  private updateClockDisplays(now: Date): void {
    const formatted = formatDisplayTime(now, this.settings.format, this.settings.lang);
    const minuteKey = getMinuteKey(now);
    this.frontTimeEl.textContent = formatted;
    this.frontTimeEl.dateTime = minuteKey;
    this.backTimeEl.textContent = formatted;
    this.backTimeEl.dateTime = minuteKey;
  }

  private async renderNow(useRollerTransition: boolean, forceRoller = false): Promise<void> {
    const now = this.getCurrentDate();
    const minuteKey = getMinuteKey(now);
    const dayPhase = getDayPhase(now);

    this.stageEl.dataset.phase = dayPhase;
    this.scene.setDayPhase(dayPhase);
    this.scene.setMinutesOfDay(now.getHours() * 60 + now.getMinutes());
    this.updateClockDisplays(now);

    try {
      const dataset = await getDataset(this.settings.lang);
      const nextEntry = selectDailyQuote(dataset, now);

      const isTopOfHour = now.getMinutes() === 0;
      const canAnimate =
        this.currentEntry !== null &&
        nextEntry !== null &&
        this.reverso.getPhase() === 'front' &&
        !this.reverso.isReducedMotion();
      const shouldAnimate =
        canAnimate &&
        (forceRoller ||
          (useRollerTransition && !this.manualTimeOverride && minuteKey !== this.lastMinuteKey));

      if (shouldAnimate) {
        if (isTopOfHour) this.scene.pulseHourChime();
        this.runVandercookRoller(this.currentEntry!, nextEntry!, isTopOfHour ? 1560 : 1320);
      } else {
        renderQuoteInto(this.quoteEl, nextEntry);
        this.authorEl.textContent = nextEntry?.author ?? '';
        this.titleEl.textContent = nextEntry?.title ?? '';
      }

      this.currentEntry = nextEntry;
      this.lastMinuteKey = minuteKey;
    } catch (err) {
      console.error('Author Clock data error:', err);
    }
  }

  /**
   * Zero-blur Vandercook satin-brass proof roller transition:
   * Two razor-sharp live DOM layers split by synchronized clip-path curtains
   * beneath a sweeping metallic proof cylinder.
   */
  private runVandercookRoller(oldEntry: QuoteEntry, nextEntry: QuoteEntry | null, durationMs: number): void {
    if (!nextEntry) return;
    this.rollerActive = true;
    renderQuoteInto(this.quoteOldEl, oldEntry);
    renderQuoteInto(this.quoteEl, nextEntry);
    this.authorEl.textContent = nextEntry.author;
    this.titleEl.textContent = nextEntry.title;

    this.quoteLayerOld.style.opacity = '1';
    this.quoteLayerOld.style.clipPath = 'inset(0% 0% 0% 0%)';
    this.quoteLayerCur.style.clipPath = 'inset(0% 0% 100% 0%)';
    this.rollerEl.classList.add('active');

    const zoneEl = this.rollerEl.parentElement;
    const zoneHeight = Math.max(120, zoneEl?.clientHeight || 220);
    const quoteTop = Math.max(0, this.quoteEl.offsetTop - 22);
    const quoteBot = Math.min(zoneHeight - 8, this.quoteEl.offsetTop + this.quoteEl.offsetHeight + 18);
    const travelStart = Math.max(0, quoteTop);
    const travelSpan = Math.max(80, quoteBot - travelStart);
    const start = performance.now();

    const step = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      // Smooth press-roller ease
      const p = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const rollerY = travelStart + p * travelSpan;
      const pct = Math.max(0, Math.min(100, (rollerY / zoneHeight) * 100)).toFixed(2);
      const invPct = Math.max(0, Math.min(100, 100 - (rollerY / zoneHeight) * 100)).toFixed(2);

      this.quoteLayerOld.style.clipPath = `inset(${pct}% 0% 0% 0%)`;
      this.quoteLayerOld.style.opacity = String((1 - p * 0.55).toFixed(3));
      this.quoteLayerCur.style.clipPath = `inset(0% 0% ${invPct}% 0%)`;
      this.quoteLayerCur.style.transform = `translateY(${((1 - p) * 2.5).toFixed(2)}px)`;
      this.rollerEl.style.transform = `translateY(${(rollerY - 11).toFixed(1)}px)`;

      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        this.quoteLayerOld.style.opacity = '0';
        this.quoteLayerOld.style.clipPath = 'none';
        this.quoteLayerCur.style.clipPath = 'none';
        this.quoteLayerCur.style.transform = 'none';
        this.rollerEl.classList.remove('active');
        this.rollerEl.style.transform = 'translateY(-20px)';
        this.rollerActive = false;
      }
    };
    requestAnimationFrame(step);
  }

  private startSecondsTrack(): void {
    const updatePip = () => {
      const s = new Date().getSeconds();
      this.secondsPipEl.style.left = `${((s / 59) * 100).toFixed(2)}%`;
    };
    updatePip();
    this.secondsIntervalId = window.setInterval(updatePip, 1000);
  }

  private startBeatPulse(): void {
    if (this.reverso.isReducedMotion()) return;
    const tick = (nowMs: number) => {
      if (document.hidden) {
        this.pulseRafId = requestAnimationFrame(tick);
        return;
      }
      if (this.reverso.getPhase() === 'front' && this.slitGlintEl) {
        const beat = this.movement.getBeatPhase(nowMs);
        const val = beat.slitGlint.toFixed(2);
        if (this.lastSlitGlintStr !== val) {
          this.lastSlitGlintStr = val;
          this.slitGlintEl.style.opacity = val;
        }
      }
      this.pulseRafId = requestAnimationFrame(tick);
    };
    this.pulseRafId = requestAnimationFrame(tick);
  }

  private scheduleNextMinute(): void {
    if (this.minuteTimerId !== null) {
      window.clearTimeout(this.minuteTimerId);
    }
    const wait = msUntilNextMinute(new Date());
    this.minuteTimerId = window.setTimeout(() => {
      void this.renderNow(true);
      this.scheduleNextMinute();
    }, wait);
  }

  private exposeTestHook(): void {
    const stoneWorldRadius = (local: { x: number; y: number }, palletAngleRad: number): number => {
      const cosA = Math.cos(palletAngleRad);
      const sinA = Math.sin(palletAngleRad);
      const wx = CALIBER_PIVOTS.pallet.x + local.x * cosA - local.y * sinA;
      const wy = CALIBER_PIVOTS.pallet.y + local.x * sinA + local.y * cosA;
      return Math.hypot(wx - CALIBER_PIVOTS.escape.x, wy - CALIBER_PIVOTS.escape.y);
    };

    window.__authorClock = {
      triggerMinuteTransition: () => {
        if (!this.currentEntry) return;
        const nextDate = this.getCurrentDate();
        nextDate.setMinutes(nextDate.getMinutes() + 1);
        this.manualTimeOverride = getMinuteKey(nextDate);
        void this.renderNow(true, true);
      },
      probeMinuteRender: (useRollerTransition: boolean) => {
        void this.renderNow(useRollerTransition, false);
      },
      setTimeOverride: (hhmm: string | null) => {
        this.manualTimeOverride = hhmm;
        void this.renderNow(false);
      },
      windCrown: (deltaRad: number) => {
        this.movement.windCrown(deltaRad);
      },
      setCadence: (mode: CadenceMode) => {
        this.movement.setCadence(mode);
        this.syncLoupeUI(mode);
      },
      getCadence: () => this.movement.getCadence(),
      getCaliberSnapshot: () => {
        const k = this.movement.getKinematicsSnapshot();
        return {
          simTimeMs: this.movement.getSimTimeMs(),
          crownAngleRad: k.crownAngleRad,
          ratchetAngleRad: k.ratchetAngleRad,
          barrelAngleRad: k.barrelAngleRad,
          centerAngleRad: k.centerAngleRad,
          thirdAngleRad: k.thirdAngleRad,
          fourthAngleRad: k.fourthAngleRad,
          escapeAngleRad: k.escapeAngleRad,
          palletAngleRad: k.palletAngleRad,
          balanceAngleRad: k.balanceAngleRad,
          rollerAngleRad: k.rollerAngleRad,
          entryStoneR: stoneWorldRadius(ESCAPEMENT_SPEC.entryStoneLocal, k.palletAngleRad),
          exitStoneR: stoneWorldRadius(ESCAPEMENT_SPEC.exitStoneLocal, k.palletAngleRad),
          cliquetFlex: k.cliquetFlex,
          phaseName: k.phaseName,
          slitGlint: k.slitGlint
        };
      },
      getState: () => ({
        phase: this.reverso.getPhase(),
        angleDeg: this.reverso.getAngleDeg(),
        theme: this.settings.theme,
        lang: this.settings.lang,
        format: this.settings.format,
        dayPhase: getDayPhase(this.getCurrentDate()),
        webglReady: this.scene.isWebGLReady(),
        rollerActive: this.rollerActive,
        minuteKey: this.lastMinuteKey,
        reducedMotion: this.reverso.isReducedMotion()
      })
    };
  }

  private registerServiceWorker(): void {
    if ('serviceWorker' in navigator && window.location.protocol !== 'file:') {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  public dispose(): void {
    if (this.minuteTimerId !== null) window.clearTimeout(this.minuteTimerId);
    if (this.secondsIntervalId !== null) window.clearInterval(this.secondsIntervalId);
    if (this.pulseRafId !== null) cancelAnimationFrame(this.pulseRafId);
    this.scene.dispose();
  }
}

const app = new VakitnameApp();
void app.start();
