#!/usr/bin/env node
/**
 * Red -> Green Headless Chromium UI, Layout, Accessibility & Visual Snapshot Suite
 * Runs against a live Author Clock URL (default: http://127.0.0.1:4173)
 * Zero external dependencies — talks directly to Chromium via CDP WebSocket.
 */

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const BASE_URL = process.argv[2] || 'http://127.0.0.1:4173';
const SHOTS_DIR = '/home/thecsa/Projeler/author-clock/.taste-skill/shots';
fs.mkdirSync(SHOTS_DIR, { recursive: true });

const RED = '\x1b[91m';
const GREEN = '\x1b[92m';
const RESET = '\x1b[0m';

const results = [];
function check(name, pass, detail = '') {
  results.push({ name, pass, detail });
  const tag = pass ? `${GREEN}[GREEN]${RESET}` : `${RED}[RED]  ${RESET}`;
  console.log(`${tag} ${name}${detail ? ' — ' + detail : ''}`);
}

function findChrome() {
  for (const bin of ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome']) {
    if (fs.existsSync(bin)) return bin;
  }
  throw new Error('Chromium binary not found');
}

async function launchChrome() {
  const port = 9222 + Math.floor(Math.random() * 500);
  const proc = spawn(
    findChrome(),
    [
      '--headless=new',
      `--remote-debugging-port=${port}`,
      '--no-sandbox',
      '--disable-gpu',
      '--disable-dev-shm-usage',
      '--hide-scrollbars',
      'about:blank'
    ],
    { stdio: 'ignore' }
  );

  let wsUrl = null;
  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 150));
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      const list = await res.json();
      const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      if (page) {
        wsUrl = page.webSocketDebuggerUrl;
        break;
      }
    } catch {
      // Wait for Chromium to listen
    }
  }
  if (!wsUrl) {
    proc.kill();
    throw new Error('Could not connect to headless Chromium CDP');
  }
  return { proc, wsUrl };
}

class CDPClient {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.events = [];
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method) {
        this.events.push(msg);
      }
    });
  }

  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++this.id;
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expr) {
    const res = await this.send('Runtime.evaluate', {
      expression: `(${expr})()`,
      awaitPromise: true,
      returnByValue: true
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.text || 'Eval exception');
    }
    return res.result?.value;
  }

  async setViewport(width, height, mobile = false) {
    await this.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: mobile ? 2 : 1,
      mobile
    });
  }

  async goto(url) {
    this.events = [];
    await this.send('Page.navigate', { url });
    await new Promise((r) => setTimeout(r, 650));
    // Wait until quote text is populated
    for (let i = 0; i < 20; i++) {
      const ready = await this.eval(() => {
        const el = document.getElementById('quote-text');
        const au = document.getElementById('quote-author');
        return Boolean(el && el.textContent && au && au.textContent.trim().length > 0);
      });
      if (ready) break;
      await new Promise((r) => setTimeout(r, 100));
    }
    await new Promise((r) => setTimeout(r, 250));
  }

  async shot(filename) {
    const { data } = await this.send('Page.captureScreenshot', { format: 'png' });
    const out = path.join(SHOTS_DIR, filename);
    fs.writeFileSync(out, Buffer.from(data, 'base64'));
    return out;
  }
}

async function run() {
  const { proc, wsUrl } = await launchChrome();
  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve);
    ws.addEventListener('error', reject);
  });

  const cdp = new CDPClient(ws);
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Log.enable');

  try {
    // 1. Desktop 1440x900 Light TR at 14:30
    await cdp.setViewport(1440, 900, false);
    await cdp.goto(`${BASE_URL}/?time=14:30&theme=light&lang=tr&format=24h`);

    const consoleErrors = cdp.events.filter(
      (e) => e.method === 'Runtime.exceptionThrown' || (e.method === 'Log.entryAdded' && e.params?.entry?.level === 'error')
    );
    check('T01_ZERO_CONSOLE_ERRORS', consoleErrors.length === 0, `errors=${consoleErrors.length}`);

    const desktopGeom = await cdp.eval(() => {
      const enc = document.querySelector('.clock-enclosure').getBoundingClientRect();
      const cradle = document.querySelector('.brass-cradle').getBoundingClientRect();
      const screen = document.querySelector('.eink-screen').getBoundingClientRect();
      const timeR = document.getElementById('clock-time').getBoundingClientRect();
      const quoteEl = document.getElementById('quote-text');
      const quoteR = quoteEl.getBoundingClientRect();
      const metaR = document.getElementById('quote-meta').getBoundingClientRect();
      const strong = quoteEl.querySelector('strong');
      const drawerHidden = document.getElementById('settings-drawer').hidden;

      const encCenter = enc.left + enc.width / 2;
      const cradleCenter = cradle.left + cradle.width / 2;
      return {
        centerDelta: Math.abs(encCenter - cradleCenter),
        gapTop: quoteR.top - timeR.bottom,
        gapBottom: metaR.top - quoteR.bottom,
        overflowY: quoteEl.scrollHeight - quoteEl.clientHeight,
        insideScreen: quoteR.top >= screen.top && metaR.bottom <= screen.bottom + 1,
        hasStrong: Boolean(strong && strong.textContent.trim().length > 0),
        drawerHidden
      };
    });

    check(
      'T02_BRASS_CRADLE_CENTERED',
      desktopGeom.centerDelta <= 2.0,
      `delta=${desktopGeom.centerDelta.toFixed(2)}px (must be <= 2px)`
    );
    check(
      'T03_NO_QUOTE_OVERFLOW_DESKTOP',
      desktopGeom.gapTop >= 8 && desktopGeom.gapBottom >= 8 && desktopGeom.overflowY <= 2 && desktopGeom.insideScreen && desktopGeom.hasStrong,
      `gapTop=${desktopGeom.gapTop.toFixed(1)}px gapBottom=${desktopGeom.gapBottom.toFixed(1)}px overflowY=${desktopGeom.overflowY}px strong=${desktopGeom.hasStrong}`
    );
    await cdp.shot('01_desktop_day_light.png');

    // 2. Open brass crown drawer on desktop 1440x900
    await cdp.eval(() => document.getElementById('brass-knob').click());
    await new Promise((r) => setTimeout(r, 420));
    const drawerDesktop = await cdp.eval(() => {
      const screen = document.querySelector('.eink-screen').getBoundingClientRect();
      const card = document.getElementById('settings-drawer').getBoundingClientRect();
      const overlapX = Math.max(0, Math.min(screen.right, card.right) - Math.max(screen.left, card.left));
      const overlapY = Math.max(0, Math.min(screen.bottom, card.bottom) - Math.max(screen.top, card.top));
      const inView = card.left >= 4 && card.right <= window.innerWidth - 4 && card.top >= 4 && card.bottom <= window.innerHeight - 4;
      return { overlapArea: overlapX * overlapY, inView, cardRight: card.right, winW: window.innerWidth };
    });
    check(
      'T05_DRAWER_NO_SCREEN_OVERLAP_DESKTOP',
      drawerDesktop.overlapArea === 0 && drawerDesktop.inView,
      `overlapArea=${drawerDesktop.overlapArea.toFixed(0)} inView=${drawerDesktop.inView}`
    );
    await cdp.shot('02_desktop_drawer_open.png');

    // 3. Test interactive controls: AM/PM, EN, Night, Escape
    await cdp.eval(() => {
      document.querySelector('[data-setting="format"][data-value="12h"]').click();
      document.querySelector('[data-setting="lang"][data-value="en"]').click();
      document.querySelector('[data-setting="theme"][data-value="dark"]').click();
    });
    await new Promise((r) => setTimeout(r, 500));
    const switched = await cdp.eval(() => {
      return {
        theme: document.getElementById('app').dataset.theme,
        lang: document.documentElement.lang,
        timeText: document.getElementById('clock-time').textContent,
        formatLabel: document.getElementById('label-format').textContent,
        btn24: document.getElementById('btn-format-24h').textContent,
        btnLight: document.getElementById('btn-theme-light').textContent,
        btnDark: document.getElementById('btn-theme-dark').textContent,
        hasStrong: Boolean(document.querySelector('#quote-text strong'))
      };
    });
    await cdp.shot('03_desktop_dark_en_drawer.png');

    // Press Escape to close drawer and verify focus returns to brass knob
    await cdp.eval(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    await new Promise((r) => setTimeout(r, 350));
    const afterEsc = await cdp.eval(() => ({
      hidden: document.getElementById('settings-drawer').hidden,
      focusedId: document.activeElement?.id || ''
    }));
    check(
      'T07_INTERACTIVE_CONTROLS_AND_COPY',
      switched.theme === 'dark' &&
        switched.lang === 'en' &&
        switched.timeText.includes('p.m.') &&
        switched.formatLabel === 'Time format' &&
        switched.btn24 === '24-hour' &&
        switched.btnLight === 'Paper' &&
        switched.btnDark === 'Night' &&
        switched.hasStrong &&
        afterEsc.hidden &&
        afterEsc.focusedId === 'brass-knob',
      `theme=${switched.theme} time=${switched.timeText} label=${switched.formatLabel}/${switched.btn24} escHidden=${afterEsc.hidden} focus=${afterEsc.focusedId}`
    );

    // Clear localStorage so URL params control cleanly
    await cdp.eval(() => localStorage.clear());

    // 4. Tablet 1024x768 drawer overlap check
    await cdp.setViewport(1024, 768, false);
    await cdp.goto(`${BASE_URL}/?time=18:15&theme=light&lang=tr`);
    await cdp.eval(() => document.getElementById('brass-knob').click());
    await new Promise((r) => setTimeout(r, 400));
    const drawerTab = await cdp.eval(() => {
      const screen = document.querySelector('.eink-screen').getBoundingClientRect();
      const card = document.getElementById('settings-drawer').getBoundingClientRect();
      const overlapX = Math.max(0, Math.min(screen.right, card.right) - Math.max(screen.left, card.left));
      const overlapY = Math.max(0, Math.min(screen.bottom, card.bottom) - Math.max(screen.top, card.top));
      const inView = card.left >= 4 && card.right <= window.innerWidth - 4 && card.top >= 4 && card.bottom <= window.innerHeight - 4;
      return { overlapArea: overlapX * overlapY, inView, cardBottom: card.bottom, winH: window.innerHeight };
    });

    // 5. Mobile 390x844 drawer overlap check + portrait shot
    await cdp.setViewport(390, 844, true);
    await cdp.goto(`${BASE_URL}/?time=01:00&theme=light&lang=tr`);
    await cdp.shot('04_mobile_portrait_light.png');
    await cdp.eval(() => document.getElementById('brass-knob').click());
    await new Promise((r) => setTimeout(r, 400));
    const drawerMob = await cdp.eval(() => {
      const screen = document.querySelector('.eink-screen').getBoundingClientRect();
      const card = document.getElementById('settings-drawer').getBoundingClientRect();
      const enc = document.querySelector('.clock-enclosure').getBoundingClientRect();
      const cradle = document.querySelector('.brass-cradle').getBoundingClientRect();
      const overlapX = Math.max(0, Math.min(screen.right, card.right) - Math.max(screen.left, card.left));
      const overlapY = Math.max(0, Math.min(screen.bottom, card.bottom) - Math.max(screen.top, card.top));
      const inView = card.left >= 4 && card.right <= window.innerWidth - 4 && card.top >= 4 && card.bottom <= window.innerHeight - 4;
      return {
        overlapArea: overlapX * overlapY,
        inView,
        mobCenterDelta: Math.abs((enc.left + enc.width / 2) - (cradle.left + cradle.width / 2))
      };
    });
    await cdp.shot('05_mobile_drawer_open.png');
    check(
      'T06_DRAWER_NO_SCREEN_OVERLAP_TABLET_AND_MOBILE',
      drawerTab.overlapArea === 0 && drawerTab.inView && drawerMob.overlapArea === 0 && drawerMob.inView,
      `tab=(ov:${drawerTab.overlapArea.toFixed(0)},inView:${drawerTab.inView},b:${drawerTab.cardBottom.toFixed(0)}/${drawerTab.winH}) mob=(ov:${drawerMob.overlapArea.toFixed(0)},inView:${drawerMob.inView},cradleDelta:${drawerMob.mobCenterDelta.toFixed(1)}px)`
    );

    // 6. Narrow 320x720 portrait stress test
    await cdp.setViewport(320, 720, true);
    await cdp.goto(`${BASE_URL}/?time=14:30&theme=light&lang=tr`);
    const narrowGeom = await cdp.eval(() => {
      const timeR = document.getElementById('clock-time').getBoundingClientRect();
      const quoteEl = document.getElementById('quote-text');
      const quoteR = quoteEl.getBoundingClientRect();
      const metaR = document.getElementById('quote-meta').getBoundingClientRect();
      const horizOverflow = document.documentElement.scrollWidth - window.innerWidth;
      return {
        gapTop: quoteR.top - timeR.bottom,
        gapBottom: metaR.top - quoteR.bottom,
        overflowY: quoteEl.scrollHeight - quoteEl.clientHeight,
        horizOverflow
      };
    });
    check(
      'T04_NO_QUOTE_OVERFLOW_NARROW',
      narrowGeom.gapTop >= 8 && narrowGeom.gapBottom >= 8 && narrowGeom.overflowY <= 2 && narrowGeom.horizOverflow <= 0,
      `gapTop=${narrowGeom.gapTop.toFixed(1)}px gapBottom=${narrowGeom.gapBottom.toFixed(1)}px overflowY=${narrowGeom.overflowY}px horizOverflow=${narrowGeom.horizOverflow}px`
    );
    await cdp.shot('06_narrow_320_portrait.png');

    // 7. Circadian phases check
    await cdp.setViewport(1440, 900, false);
    const phases = {};
    for (const [t, exp] of [['06:30', 'dawn'], ['14:30', 'day'], ['18:15', 'golden'], ['22:30', 'night']]) {
      await cdp.goto(`${BASE_URL}/?time=${t}&theme=light&lang=tr`);
      phases[t] = await cdp.eval(() => document.getElementById('app').dataset.phase);
      if (t === '18:15') await cdp.shot('07_desktop_golden_hour.png');
    }
    const phasesOk = phases['06:30'] === 'dawn' && phases['14:30'] === 'day' && phases['18:15'] === 'golden' && phases['22:30'] === 'night';
    check('T08_CIRCADIAN_PHASES', phasesOk, JSON.stringify(phases));

    // 8. 13:07 & 13:08 live rendering check (no 1307/1308 compact military time!)
    await cdp.goto(`${BASE_URL}/?time=13:07&theme=dark&lang=tr`);
    const q1307 = await cdp.eval(() => document.getElementById('quote-text').textContent);
    await cdp.shot('08_desktop_dark_1307.png');
    await cdp.goto(`${BASE_URL}/?time=13:08&theme=light&lang=tr`);
    const q1308 = await cdp.eval(() => document.getElementById('quote-text').textContent);
    check(
      'T09_NO_MILITARY_1307_1308_RENDER',
      !q1307.includes('1307') && q1307.includes('13:07') && !q1308.includes('1308') && q1308.includes('13:08'),
      `13:07="${q1307.slice(0, 55)}..." | 13:08="${q1308.slice(0, 55)}..."`
    );

    // 9. Long quote clipping stress test (01:04 ~280+ chars) on desktop & mobile
    await cdp.goto(`${BASE_URL}/?time=00:23&theme=light&lang=tr`);
    const longDesk = await cdp.eval(() => {
      const q = document.getElementById('quote-text');
      const s = document.querySelector('.eink-screen').getBoundingClientRect();
      const m = document.getElementById('quote-meta').getBoundingClientRect();
      return { ov: q.scrollHeight - q.clientHeight, metaFits: m.bottom <= s.bottom + 1, len: q.textContent.length };
    });
    await cdp.setViewport(390, 844, true);
    await cdp.goto(`${BASE_URL}/?time=00:23&theme=light&lang=tr`);
    const longMob = await cdp.eval(() => {
      const q = document.getElementById('quote-text');
      const s = document.querySelector('.eink-screen').getBoundingClientRect();
      const m = document.getElementById('quote-meta').getBoundingClientRect();
      return { ov: q.scrollHeight - q.clientHeight, metaFits: m.bottom <= s.bottom + 1, len: q.textContent.length };
    });
    check(
      'T10_LONG_QUOTE_NO_CLIP',
      longDesk.ov <= 2 && longDesk.metaFits && longMob.ov <= 2 && longMob.metaFits,
      `len=${longDesk.len} desk=(ov:${longDesk.ov},fits:${longDesk.metaFits}) mob=(ov:${longMob.ov},fits:${longMob.metaFits})`
    );
  } finally {
    ws.close();
    proc.kill();
  }

  const failed = results.filter((r) => !r.pass);
  console.log(`\nSummary: ${results.length - failed.length}/${results.length} GREEN, ${failed.length} RED`);
  process.exit(failed.length === 0 ? 0 : 1);
}

run().catch((err) => {
  console.error('Test runner fatal error:', err);
  process.exit(1);
});
