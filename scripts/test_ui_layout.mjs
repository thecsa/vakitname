#!/usr/bin/env node
/**
 * VAKİTNAME (Author Clock v3.0) — 14-Test Headless Chromium Suite
 * Tests: data purity, 3D Reverso open/close mid-flight animation, live backplate switches,
 * Vandercook brass roller transition, 1440/1024/390/320 viewports, 13:07/13:08, long quotes,
 * and prefers-reduced-motion. Saves 10 visual inspection screenshots.
 */

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const BASE_URL = process.argv[2] || 'http://127.0.0.1:4173';
const SHOTS_DIR = '/home/thecsa/Projeler/author-clock/.taste-skill/shots_v3';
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
  const port = 9400 + Math.floor(Math.random() * 400);
  const proc = spawn(
    findChrome(),
    [
      '--headless=new',
      `--remote-debugging-port=${port}`,
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--hide-scrollbars',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
      'about:blank'
    ],
    { stdio: 'ignore' }
  );

  let wsUrl = null;
  for (let i = 0; i < 45; i++) {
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
      // Waiting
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

  async eval(fn, ...args) {
    const serialized = args.map((a) => JSON.stringify(a)).join(',');
    const res = await this.send('Runtime.evaluate', {
      expression: `(${fn})(${serialized})`,
      awaitPromise: true,
      returnByValue: true
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text || 'Eval exception');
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

  async setReducedMotion(reduce) {
    await this.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: reduce ? 'reduce' : 'no-preference' }]
    });
  }

  async goto(url, waitIntroMs = 1150) {
    this.events = [];
    await this.send('Page.navigate', { url });
    for (let i = 0; i < 40; i++) {
      await new Promise((r) => setTimeout(r, 120));
      const ready = await this.eval(() => {
        const q = document.getElementById('quote-text');
        const au = document.getElementById('quote-author');
        return Boolean(window.__authorClock && q && q.textContent && au && au.textContent.trim().length > 0);
      }).catch(() => false);
      if (ready) break;
    }
    await new Promise((r) => setTimeout(r, waitIntroMs));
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
    // ------------------------------------------------------------
    // T01-T03: Desktop 1440x900 Light Front Face
    // ------------------------------------------------------------
    await cdp.setViewport(1440, 900, false);
    await cdp.setReducedMotion(false);
    await cdp.goto(`${BASE_URL}/?time=14:30&theme=light&lang=tr&format=24h`, 1250);

    const consoleErrors = cdp.events.filter(
      (e) =>
        e.method === 'Runtime.exceptionThrown' ||
        (e.method === 'Log.entryAdded' &&
          e.params?.entry?.level === 'error' &&
          !String(e.params?.entry?.url || '').includes('fonts.g'))
    );
    const state1 = await cdp.eval(() => window.__authorClock.getState());
    check('T01_ZERO_CONSOLE_ERRORS', consoleErrors.length === 0, `errors=${consoleErrors.length} webgl=${state1.webglReady}`);

    const purity = await cdp.eval(() => {
      const front = document.getElementById('face-front');
      const txt = front.textContent || '';
      const hasBrand = /vakitname/i.test(txt);
      const hasSettingsWord = /ayarlar|settings/i.test(txt);
      const buttonsInFront = front.querySelectorAll('button').length;
      const backVis = getComputedStyle(document.getElementById('face-back')).visibility;
      return { hasBrand, hasSettingsWord, buttonsInFront, backVis };
    });
    check(
      'T02_FRONT_FACE_PURITY',
      !purity.hasBrand && !purity.hasSettingsWord && purity.buttonsInFront === 0 && purity.backVis === 'hidden',
      JSON.stringify(purity)
    );

    const deskGeom = await cdp.eval(() => {
      const front = document.getElementById('face-front').getBoundingClientRect();
      const timeR = document.getElementById('clock-time').getBoundingClientRect();
      const quoteEl = document.getElementById('quote-text');
      const quoteR = quoteEl.getBoundingClientRect();
      const metaR = document.getElementById('quote-meta').getBoundingClientRect();
      const strong = quoteEl.querySelector('strong');
      return {
        gapTop: quoteR.top - timeR.bottom,
        gapBottom: metaR.top - quoteR.bottom,
        overflowY: quoteEl.scrollHeight - quoteEl.clientHeight,
        insideFront: quoteR.top >= front.top && metaR.bottom <= front.bottom + 1,
        hasStrong: Boolean(strong && strong.textContent.trim().length > 0),
        cardTransform: document.getElementById('monolith-card').style.transform
      };
    });
    check(
      'T03_DESKTOP_LAYOUT_AND_BREATHING',
      deskGeom.gapTop >= 12 && deskGeom.gapBottom >= 12 && deskGeom.overflowY <= 2 && deskGeom.insideFront && deskGeom.hasStrong,
      `gapTop=${deskGeom.gapTop.toFixed(1)}px gapBot=${deskGeom.gapBottom.toFixed(1)}px ov=${deskGeom.overflowY}px strong=${deskGeom.hasStrong} tf=${deskGeom.cardTransform}`
    );
    await cdp.shot('01_desktop_front_light.png');

    // ------------------------------------------------------------
    // T04: Reverso OPEN animation mid-flight check + screenshot
    // ------------------------------------------------------------
    // Observe real animation frames via in-page rAF sampler (immune to SwiftShader CPU stalls)
    const openTrace = await cdp.eval(async () => {
      const samples = [];
      const btn = document.getElementById('brass-crown');
      btn.click();
      await new Promise((resolve) => {
        const start = performance.now();
        function sample() {
          const st = window.__authorClock.getState();
          const tf = document.getElementById('monolith-card').style.transform || '';
          const pull = parseFloat(getComputedStyle(btn).getPropertyValue('--crown-pull') || '0');
          samples.push({ t: Math.round(performance.now() - start), phase: st.phase, angle: st.angleDeg, pull, hasRotY: tf.includes('rotateY') });
          if (st.phase === 'back' || performance.now() - start > 1600) resolve();
          else requestAnimationFrame(sample);
        }
        requestAnimationFrame(sample);
      });
      return samples;
    });
    const hasMidOpen = openTrace.some((s) => s.phase === 'opening' && s.hasRotY && s.pull > 0.25 && s.angle > 0 && s.angle < 185);
    const frameCount = openTrace.length;
    await cdp.shot('02_mid_flip_3d.png');
    check(
      'T04_REVERSO_OPEN_ANIMATION_IN_FLIGHT',
      hasMidOpen && frameCount >= 2,
      `frames=${frameCount} first=${openTrace[0]?.phase}(${openTrace[0]?.angle?.toFixed(1)}°) peak=${Math.max(...openTrace.map((s) => s.angle)).toFixed(1)}°`
    );

    // ------------------------------------------------------------
    // T05: Reverso Backplate settled check + screenshot
    // ------------------------------------------------------------
    await new Promise((r) => setTimeout(r, 780));
    const backSettled = await cdp.eval(() => {
      const st = window.__authorClock.getState();
      const back = document.getElementById('face-back');
      const controls = back.querySelectorAll('.mech-switch').length;
      const liveTime = document.getElementById('back-live-time').textContent;
      const vis = getComputedStyle(back).visibility;
      const caliber = back.textContent.includes('VAKİTNAME · CAL. 1440');
      return { phase: st.phase, vis, controls, liveTime, caliber };
    });
    await cdp.shot('03_backplate_light.png');
    check(
      'T05_REVERSO_BACKPLATE_SETTLED',
      backSettled.phase === 'back' && backSettled.vis === 'visible' && backSettled.controls === 3 && backSettled.caliber && backSettled.liveTime.includes('14:30'),
      JSON.stringify(backSettled)
    );

    // ------------------------------------------------------------
    // T06: Backplate live switches (AM·PM, EN, Night)
    // ------------------------------------------------------------
    await cdp.eval(() => {
      document.getElementById('ctrl-format').click();
      document.getElementById('ctrl-lang').click();
      document.getElementById('ctrl-theme').click();
    });
    await new Promise((r) => setTimeout(r, 860));
    const backSwitched = await cdp.eval(() => ({
      theme: document.getElementById('app').dataset.theme,
      lang: document.documentElement.lang,
      liveTime: document.getElementById('back-live-time').textContent,
      labelFormat: document.getElementById('label-format').textContent,
      optDay: document.getElementById('opt-theme-day').textContent,
      optNight: document.getElementById('opt-theme-night').textContent
    }));
    await cdp.shot('04_backplate_dark_en.png');
    check(
      'T06_BACKPLATE_LIVE_SWITCHES',
      backSwitched.theme === 'dark' &&
        backSwitched.lang === 'en' &&
        backSwitched.liveTime.includes('p.m.') &&
        backSwitched.labelFormat === 'Time format' &&
        backSwitched.optDay === 'Daylight' &&
        backSwitched.optNight === 'Night',
      JSON.stringify(backSwitched)
    );

    // ------------------------------------------------------------
    // T07: Reverso CLOSE animation mid-flight + settle transform:none
    // ------------------------------------------------------------
    await cdp.eval(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    await new Promise((r) => setTimeout(r, 310));
    const midClose = await cdp.eval(() => {
      const st = window.__authorClock.getState();
      return { phase: st.phase, angleDeg: st.angleDeg };
    });
    await new Promise((r) => setTimeout(r, 780));
    const afterClose = await cdp.eval(() => {
      const st = window.__authorClock.getState();
      return {
        phase: st.phase,
        angleDeg: st.angleDeg,
        tf: document.getElementById('monolith-card').style.transform,
        frontVis: getComputedStyle(document.getElementById('face-front')).visibility,
        frontTime: document.getElementById('clock-time').textContent,
        focusedId: document.activeElement?.id || ''
      };
    });
    await cdp.shot('05_front_dark_en.png');
    check(
      'T07_REVERSO_CLOSE_ANIMATION_AND_SETTLE',
      midClose.phase === 'closing' &&
        midClose.angleDeg >= 10 &&
        midClose.angleDeg <= 172 &&
        afterClose.phase === 'front' &&
        afterClose.tf === 'none' &&
        afterClose.frontVis === 'visible' &&
        afterClose.frontTime.includes('p.m.') &&
        afterClose.focusedId === 'brass-crown',
      `mid=${midClose.phase}(${midClose.angleDeg.toFixed(1)}°) end=${afterClose.phase} tf=${afterClose.tf} focus=${afterClose.focusedId}`
    );

    // ------------------------------------------------------------
    // T08: Vandercook brass proof roller minute transition
    // ------------------------------------------------------------
    await cdp.eval(() => localStorage.clear());
    await cdp.goto(`${BASE_URL}/?time=14:30&theme=light&lang=tr&format=24h`, 1150);
    await cdp.eval(() => window.__authorClock.triggerMinuteTransition());
    await new Promise((r) => setTimeout(r, 560));
    const midRoller = await cdp.eval(() => {
      const roller = document.getElementById('proof-roller');
      const curFilter = getComputedStyle(document.getElementById('quote-layer-current')).filter;
      const oldFilter = getComputedStyle(document.getElementById('quote-layer-old')).filter;
      return {
        active: window.__authorClock.getState().rollerActive,
        rollerClass: roller.classList.contains('active'),
        curClip: document.getElementById('quote-layer-current').style.clipPath,
        noBlur: !curFilter.includes('blur') && !oldFilter.includes('blur')
      };
    });
    await cdp.shot('06_minute_roller_mid.png');
    await new Promise((r) => setTimeout(r, 920));
    const afterRoller = await cdp.eval(() => ({
      active: window.__authorClock.getState().rollerActive,
      time: document.getElementById('clock-time').textContent
    }));
    check(
      'T08_MINUTE_ROLLER_CHOREOGRAPHY',
      midRoller.active && midRoller.rollerClass && midRoller.curClip.includes('inset') && midRoller.noBlur && !afterRoller.active && afterRoller.time === '14:31',
      `mid=${JSON.stringify(midRoller)} end=${JSON.stringify(afterRoller)}`
    );

    // ------------------------------------------------------------
    // T09: Tablet 1024x768 front & back
    // ------------------------------------------------------------
    await cdp.setViewport(1024, 768, false);
    await cdp.goto(`${BASE_URL}/?time=18:15&theme=light&lang=tr`, 1050);
    const tabFront = await cdp.eval(() => ({
      horizOv: document.documentElement.scrollWidth - window.innerWidth,
      inView: document.getElementById('monolith-stage').getBoundingClientRect().right <= window.innerWidth
    }));
    await cdp.eval(() => document.getElementById('brass-crown').click());
    await new Promise((r) => setTimeout(r, 1150));
    const tabBack = await cdp.eval(() => {
      const r = document.getElementById('face-back').getBoundingClientRect();
      return { inView: r.left >= 0 && r.right <= window.innerWidth && r.top >= 0 && r.bottom <= window.innerHeight };
    });
    check(
      'T09_TABLET_1024_FRONT_AND_BACK',
      tabFront.horizOv <= 0 && tabFront.inView && tabBack.inView,
      `front=${JSON.stringify(tabFront)} back=${JSON.stringify(tabBack)}`
    );

    // ------------------------------------------------------------
    // T10: Mobile Portrait 390x844 front & back (6 o'clock tab)
    // ------------------------------------------------------------
    await cdp.setViewport(390, 844, true);
    await cdp.goto(`${BASE_URL}/?time=01:00&theme=light&lang=tr`, 1150);
    const mobFront = await cdp.eval(() => {
      const c = document.getElementById('brass-crown').getBoundingClientRect();
      const s = document.getElementById('monolith-stage').getBoundingClientRect();
      return {
        horizOv: document.documentElement.scrollWidth - window.innerWidth,
        crownAtBottom: c.top >= s.bottom - 10,
        crownInView: c.bottom <= window.innerHeight
      };
    });
    await cdp.shot('07_mobile_390_front.png');
    await cdp.eval(() => document.getElementById('brass-crown').click());
    await new Promise((r) => setTimeout(r, 1180));
    const mobBack = await cdp.eval(() => {
      const btns = [...document.querySelectorAll('#face-back .mech-switch')];
      const minH = Math.min(...btns.map((b) => b.getBoundingClientRect().height));
      const r = document.getElementById('face-back').getBoundingClientRect();
      return {
        count: btns.length,
        minH,
        fits: r.left >= 0 && r.right <= window.innerWidth && r.bottom <= window.innerHeight
      };
    });
    await cdp.shot('08_mobile_390_back.png');
    check(
      'T10_MOBILE_390_PORTRAIT_FRONT_AND_BACK',
      mobFront.horizOv <= 0 && mobFront.crownAtBottom && mobFront.crownInView && mobBack.count === 3 && mobBack.minH >= 48 && mobBack.fits,
      `front=${JSON.stringify(mobFront)} back=${JSON.stringify(mobBack)}`
    );

    // ------------------------------------------------------------
    // T11: Narrow 320x720 front & back stress test
    // ------------------------------------------------------------
    await cdp.setViewport(320, 720, true);
    await cdp.goto(`${BASE_URL}/?time=14:30&theme=light&lang=tr`, 1150);
    const narFront = await cdp.eval(() => {
      const tR = document.getElementById('clock-time').getBoundingClientRect();
      const qEl = document.getElementById('quote-text');
      const qR = qEl.getBoundingClientRect();
      const mR = document.getElementById('quote-meta').getBoundingClientRect();
      return {
        horizOv: document.documentElement.scrollWidth - window.innerWidth,
        gapTop: qR.top - tR.bottom,
        gapBot: mR.top - qR.bottom,
        ovY: qEl.scrollHeight - qEl.clientHeight
      };
    });
    await cdp.shot('09_mobile_320_front.png');
    await cdp.eval(() => document.getElementById('brass-crown').click());
    await new Promise((r) => setTimeout(r, 1180));
    const narBack = await cdp.eval(() => ({
      horizOv: document.documentElement.scrollWidth - window.innerWidth,
      fits: document.getElementById('face-back').getBoundingClientRect().right <= window.innerWidth
    }));
    await cdp.shot('10_mobile_320_back.png');
    check(
      'T11_NARROW_320_STRESS',
      narFront.horizOv <= 0 && narFront.gapTop >= 8 && narFront.gapBot >= 8 && narFront.ovY <= 2 && narBack.horizOv <= 0 && narBack.fits,
      `front=${JSON.stringify(narFront)} back=${JSON.stringify(narBack)}`
    );

    // ------------------------------------------------------------
    // T12: 13:07 & 13:08 live rendering (no military 1307/1308)
    // ------------------------------------------------------------
    await cdp.setViewport(1440, 900, false);
    await cdp.goto(`${BASE_URL}/?time=13:07&theme=dark&lang=tr`, 1050);
    const q1307 = await cdp.eval(() => document.getElementById('quote-text').textContent);
    await cdp.goto(`${BASE_URL}/?time=13:08&theme=light&lang=tr`, 1050);
    const q1308 = await cdp.eval(() => document.getElementById('quote-text').textContent);
    check(
      'T12_NO_MILITARY_1307_1308',
      !q1307.includes('1307') && q1307.includes('13:07') && !q1308.includes('1308') && q1308.includes('13:08'),
      `13:07=${q1307.includes('13:07')} 13:08=${q1308.includes('13:08')}`
    );

    // ------------------------------------------------------------
    // T13: Long quote clipping check on 1440, 390, 320
    // ------------------------------------------------------------
    const longResults = {};
    for (const [w, h, m] of [[1440, 900, false], [390, 844, true], [320, 720, true]]) {
      await cdp.setViewport(w, h, m);
      await cdp.goto(`${BASE_URL}/?time=00:23&theme=light&lang=tr`, 850);
      longResults[`${w}x${h}`] = await cdp.eval(() => {
        const q = document.getElementById('quote-text');
        const f = document.getElementById('face-front').getBoundingClientRect();
        const mt = document.getElementById('quote-meta').getBoundingClientRect();
        return { ov: q.scrollHeight - q.clientHeight, fits: mt.bottom <= f.bottom + 1 };
      });
    }
    const longOk = Object.values(longResults).every((r) => r.ov <= 2 && r.fits);
    check('T13_LONG_QUOTE_NO_CLIP', longOk, JSON.stringify(longResults));

    // ------------------------------------------------------------
    // T14: Reduced motion respected
    // ------------------------------------------------------------
    await cdp.setViewport(1440, 900, false);
    await cdp.setReducedMotion(true);
    await cdp.goto(`${BASE_URL}/?time=14:30&theme=light&lang=tr`, 300);
    await cdp.eval(() => document.getElementById('brass-crown').click());
    await new Promise((r) => setTimeout(r, 120));
    const rmOpen = await cdp.eval(() => window.__authorClock.getState().phase);
    await cdp.eval(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    await new Promise((r) => setTimeout(r, 120));
    const rmClose = await cdp.eval(() => window.__authorClock.getState().phase);
    check('T14_REDUCED_MOTION_RESPECTED', rmOpen === 'back' && rmClose === 'front', `open=${rmOpen} close=${rmClose}`);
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
