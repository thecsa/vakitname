import './styles.css';
import {
  formatDisplayTime,
  getDayPhase,
  getLengthTier,
  getMinuteKey,
  msUntilNextMinute,
  selectDailyQuote,
  splitHighlight
} from './clock';
import type { ClockSettings, Language, QuoteDataset, ThemeMode, TimeFormat } from './types';

const STORAGE_KEY = 'author-clock-settings-v1';

const UI_COPY: Record<Language, {
  formatLabel: string;
  format24h: string;
  format12h: string;
  langLabel: string;
  themeLabel: string;
  themeLight: string;
  themeDark: string;
  crownAria: string;
  drawerAria: string;
  loading: string;
}> = {
  tr: {
    formatLabel: 'Saat biçimi',
    format24h: '24 saat',
    format12h: 'AM · PM',
    langLabel: 'Alıntı dili',
    themeLabel: 'Ekran',
    themeLight: 'Kâğıt',
    themeDark: 'Gece',
    crownAria: 'Saat ayarlarını aç',
    drawerAria: 'Saat ayarları',
    loading: 'Saat okunuyor…'
  },
  en: {
    formatLabel: 'Time format',
    format24h: '24-hour',
    format12h: 'AM · PM',
    langLabel: 'Quotes',
    themeLabel: 'Display',
    themeLight: 'Paper',
    themeDark: 'Night',
    crownAria: 'Open clock settings',
    drawerAria: 'Clock settings',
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
    // Ignore private mode / storage errors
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

class AuthorClockApp {
  private settings: ClockSettings;
  private timerId: number | null = null;
  private lastMinuteKey = '';
  private drawerOpen = false;

  private readonly stageEl = document.getElementById('app') as HTMLElement;
  private readonly rigEl = document.getElementById('clock-rig') as HTMLElement;
  private readonly screenEl = document.getElementById('eink-screen') as HTMLElement;
  private readonly timeEl = document.getElementById('clock-time') as HTMLTimeElement;
  private readonly quoteEl = document.getElementById('quote-text') as HTMLElement;
  private readonly authorEl = document.getElementById('quote-author') as HTMLElement;
  private readonly titleEl = document.getElementById('quote-title') as HTMLElement;
  private readonly knobEl = document.getElementById('brass-knob') as HTMLButtonElement;
  private readonly drawerEl = document.getElementById('settings-drawer') as HTMLElement;

  private readonly labelFormatEl = document.getElementById('label-format') as HTMLElement;
  private readonly btnFormat24hEl = document.getElementById('btn-format-24h') as HTMLButtonElement;
  private readonly btnFormat12hEl = document.getElementById('btn-format-12h') as HTMLButtonElement;
  private readonly labelLangEl = document.getElementById('label-lang') as HTMLElement;
  private readonly labelThemeEl = document.getElementById('label-theme') as HTMLElement;
  private readonly btnLightEl = document.getElementById('btn-theme-light') as HTMLButtonElement;
  private readonly btnDarkEl = document.getElementById('btn-theme-dark') as HTMLButtonElement;

  constructor() {
    this.settings = loadSettings();
    this.bindEvents();
    this.applySettingsUI();
  }

  public async start(): Promise<void> {
    this.quoteEl.textContent = UI_COPY[this.settings.lang].loading;
    await this.renderNow(false);
    this.scheduleNextTick();
    this.registerServiceWorker();
  }

  private bindEvents(): void {
    this.knobEl.addEventListener('click', (e) => {
      e.stopPropagation();
      this.setDrawerOpen(!this.drawerOpen);
    });

    this.drawerEl.addEventListener('click', (e) => {
      e.stopPropagation();
      const target = (e.target as HTMLElement).closest<HTMLButtonElement>('.rocker-btn');
      if (!target) return;
      const key = target.dataset.setting as keyof ClockSettings | undefined;
      const val = target.dataset.value;
      if (!key || !val) return;
      this.updateSetting(key, val);
    });

    document.addEventListener('click', () => {
      if (this.drawerOpen) {
        this.setDrawerOpen(false);
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.drawerOpen) {
        this.setDrawerOpen(false);
        this.knobEl.focus();
      }
    });

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        void this.renderNow(true);
        this.scheduleNextTick();
      }
    });

    // Subtle physical specular light response on fine-pointer desktops (wood + brushed brass)
    const canHover = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (canHover && !reducedMotion) {
      let rafPending = false;
      let targetX = 50;
      let targetY = 35;

      window.addEventListener(
        'pointermove',
        (ev) => {
          targetX = Math.max(8, Math.min(92, (ev.clientX / window.innerWidth) * 100));
          targetY = Math.max(8, Math.min(88, (ev.clientY / window.innerHeight) * 100));
          if (!rafPending) {
            rafPending = true;
            window.requestAnimationFrame(() => {
              this.stageEl.style.setProperty('--ptr-x', `${targetX.toFixed(1)}%`);
              this.stageEl.style.setProperty('--ptr-y', `${targetY.toFixed(1)}%`);
              rafPending = false;
            });
          }
        },
        { passive: true }
      );
    }
  }

  private setDrawerOpen(open: boolean): void {
    this.drawerOpen = open;
    this.drawerEl.hidden = !open;
    this.rigEl.classList.toggle('drawer-open', open);
    this.knobEl.setAttribute('aria-expanded', String(open));
  }

  private updateSetting(key: keyof ClockSettings, value: string): void {
    if (key === 'format' && (value === '24h' || value === '12h')) {
      this.settings.format = value as TimeFormat;
    } else if (key === 'lang' && (value === 'tr' || value === 'en')) {
      this.settings.lang = value as Language;
    } else if (key === 'theme' && (value === 'light' || value === 'dark')) {
      this.settings.theme = value as ThemeMode;
    } else {
      return;
    }

    saveSettings(this.settings);
    this.applySettingsUI();
    void this.renderNow(key === 'lang');
  }

  private applySettingsUI(): void {
    this.stageEl.dataset.theme = this.settings.theme;
    document.documentElement.lang = this.settings.lang;

    const copy = UI_COPY[this.settings.lang];
    this.labelFormatEl.textContent = copy.formatLabel;
    this.btnFormat24hEl.textContent = copy.format24h;
    this.btnFormat12hEl.textContent = copy.format12h;
    this.labelLangEl.textContent = copy.langLabel;
    this.labelThemeEl.textContent = copy.themeLabel;
    this.btnLightEl.textContent = copy.themeLight;
    this.btnDarkEl.textContent = copy.themeDark;
    this.knobEl.setAttribute('aria-label', copy.crownAria);
    this.knobEl.title = copy.crownAria;
    this.drawerEl.setAttribute('aria-label', copy.drawerAria);

    const buttons = this.drawerEl.querySelectorAll<HTMLButtonElement>('.rocker-btn');
    buttons.forEach((btn) => {
      const k = btn.dataset.setting as keyof ClockSettings;
      const v = btn.dataset.value;
      btn.setAttribute('aria-pressed', String(this.settings[k] === v));
    });

    const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.content = this.settings.theme === 'dark' ? '#141312' : '#e6dfd2';
    }
  }

  private getCurrentDate(): Date {
    const params = new URLSearchParams(window.location.search);
    const override = params.get('time');
    if (override && /^([01]\d|2[0-3]):([0-5]\d)$/.test(override)) {
      const [h, m] = override.split(':').map(Number);
      const d = new Date();
      d.setHours(h, m, 0, 0);
      return d;
    }
    return new Date();
  }

  private async renderNow(animate: boolean): Promise<void> {
    const now = this.getCurrentDate();
    const minuteKey = getMinuteKey(now);
    const minuteChanged = minuteKey !== this.lastMinuteKey;
    this.lastMinuteKey = minuteKey;

    this.stageEl.dataset.phase = getDayPhase(now);
    this.timeEl.textContent = formatDisplayTime(now, this.settings.format, this.settings.lang);
    this.timeEl.dateTime = minuteKey;

    try {
      const dataset = await getDataset(this.settings.lang);
      const entry = selectDailyQuote(dataset, now);

      if (animate && (minuteChanged || true)) {
        this.triggerEinkRefresh();
      }

      if (!entry) {
        this.quoteEl.textContent = '';
        this.authorEl.textContent = '';
        this.titleEl.textContent = '';
        return;
      }

      const parts = splitHighlight(entry.quote, entry.highlight);
      this.quoteEl.dataset.tier = getLengthTier(entry.quote);
      this.quoteEl.textContent = '';

      if (parts.before) {
        this.quoteEl.appendChild(document.createTextNode(parts.before));
      }
      if (parts.match) {
        const strong = document.createElement('strong');
        strong.textContent = parts.match;
        this.quoteEl.appendChild(strong);
      }
      if (parts.after) {
        this.quoteEl.appendChild(document.createTextNode(parts.after));
      }

      this.authorEl.textContent = entry.author;
      this.titleEl.textContent = entry.title;
    } catch (err) {
      console.error('Author Clock data error:', err);
    }
  }

  private triggerEinkRefresh(): void {
    this.screenEl.classList.remove('refreshing');
    void this.screenEl.offsetWidth;
    this.screenEl.classList.add('refreshing');
  }

  private scheduleNextTick(): void {
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
    }
    const wait = msUntilNextMinute(new Date());
    this.timerId = window.setTimeout(() => {
      void this.renderNow(true);
      this.scheduleNextTick();
    }, wait);
  }

  private registerServiceWorker(): void {
    if ('serviceWorker' in navigator && window.location.protocol !== 'file:') {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }
}

const app = new AuthorClockApp();
void app.start();
