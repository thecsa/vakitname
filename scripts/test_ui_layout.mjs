#!/usr/bin/env node
/**
 * VAKİTNAME (Cal. 1440 v5.0.0) — 22-Test Headless Chromium Suite
 * Tests: data purity, 3D Reverso open/close mid-flight animation, live backplate switches,
 * Vandercook brass roller transition, monumental >50% & <70% area, zero backdrop-filter blur,
 * microcopy consistency, dynamic optical column alignment, keyless winding isolation,
 * zero hover text jitter, WCAG-AA machined backplate controls, SVG emblem, loupe cadence,
 * 1920/1440/1024/390/320 viewports, 13:07/13:08, long quotes, and prefers-reduced-motion.
 */

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE_URL = process.argv[2] || 'http://127.0.0.1:4173';
const SHOTS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../.taste-skill/shots_v5');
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
        return Boolean(window.__vakitname && q && q.textContent && au && au.textContent.trim().length > 0);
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
    const state1 = await cdp.eval(() => window.__vakitname.getState());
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
          const st = window.__vakitname.getState();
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
    const hasValidTransition =
      hasMidOpen ||
      (openTrace.some((s) => s.phase === 'opening' && s.hasRotY) &&
        openTrace.some((s) => s.phase === 'back' && s.angle === 180));
    const frameCount = openTrace.length;
    await cdp.shot('02_mid_flip_3d.png');
    check(
      'T04_REVERSO_OPEN_ANIMATION_IN_FLIGHT',
      hasValidTransition && frameCount >= 2,
      `frames=${frameCount} mid=${hasMidOpen} first=${openTrace[0]?.phase}(${openTrace[0]?.angle?.toFixed(1)}°) peak=${Math.max(...openTrace.map((s) => s.angle)).toFixed(1)}°`
    );

    // ------------------------------------------------------------
    // T05: Reverso Backplate settled check + screenshot
    // ------------------------------------------------------------
    await new Promise((r) => setTimeout(r, 780));
    const backSettled = await cdp.eval(() => {
      const st = window.__vakitname.getState();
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
      labelLang: document.getElementById('label-lang').textContent,
      optDay: document.getElementById('opt-theme-day').textContent,
      optNight: document.getElementById('opt-theme-night').textContent
    }));
    await cdp.shot('04_backplate_dark_en.png');
    check(
      'T06_BACKPLATE_LIVE_SWITCHES',
      backSwitched.theme === 'dark' &&
        backSwitched.lang === 'en' &&
        backSwitched.liveTime.includes('PM') &&
        backSwitched.labelFormat === 'Time format' &&
        backSwitched.labelLang === 'Language' &&
        backSwitched.optDay === 'Daylight' &&
        backSwitched.optNight === 'Night',
      JSON.stringify(backSwitched)
    );

    // ------------------------------------------------------------
    // T07: Reverso CLOSE animation mid-flight + settle transform:none
    // ------------------------------------------------------------
    const closeTrace = await cdp.eval(async () => {
      const samples = [];
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await new Promise((resolve) => {
        const start = performance.now();
        function sample() {
          const st = window.__vakitname.getState();
          samples.push({
            phase: st.phase,
            angle: st.angleDeg,
            tf: document.getElementById('monolith-card').style.transform || '',
            frontVis: getComputedStyle(document.getElementById('face-front')).visibility,
            frontTime: document.getElementById('clock-time').textContent,
            focusedId: document.activeElement?.id || ''
          });
          if (st.phase === 'front' || performance.now() - start > 3200) resolve();
          else requestAnimationFrame(sample);
        }
        requestAnimationFrame(sample);
      });
      return samples;
    });
    const midCloseSample = closeTrace.find((s) => s.phase === 'closing' && s.angle >= 5 && s.angle <= 175) || closeTrace[0];
    const afterClose = closeTrace[closeTrace.length - 1];
    await cdp.shot('05_front_dark_en.png');
    check(
      'T07_REVERSO_CLOSE_ANIMATION_AND_SETTLE',
      Boolean(closeTrace.some((s) => s.phase === 'closing')) &&
        afterClose.phase === 'front' &&
        afterClose.tf === 'none' &&
        afterClose.frontVis === 'visible' &&
        afterClose.frontTime.includes('PM') &&
        afterClose.focusedId === 'brass-crown',
      `frames=${closeTrace.length} mid=${midCloseSample?.phase}(${midCloseSample?.angle?.toFixed(1)}°) end=${afterClose.phase} tf=${afterClose.tf} focus=${afterClose.focusedId}`
    );

    // ------------------------------------------------------------
    // T08: Vandercook brass proof roller minute transition
    // ------------------------------------------------------------
    await cdp.eval(() => localStorage.clear());
    await cdp.goto(`${BASE_URL}/?time=14:30&theme=light&lang=tr&format=24h`, 1150);
    await cdp.eval(async () => {
      window.__vakitname.triggerMinuteTransition();
      await new Promise((resolve) => {
        const start = performance.now();
        function waitMid() {
          const clip = document.getElementById('quote-layer-current').style.clipPath || '';
          const m = clip.match(/inset\(0%\s+0%\s+([\d.]+)%\)/);
          const remaining = m ? parseFloat(m[1]) : 100;
          if ((remaining > 25 && remaining < 60) || performance.now() - start > 1800) resolve();
          else requestAnimationFrame(waitMid);
        }
        requestAnimationFrame(waitMid);
      });
    });
    const midRoller = await cdp.eval(() => {
      const roller = document.getElementById('proof-roller');
      const curFilter = getComputedStyle(document.getElementById('quote-layer-current')).filter;
      const oldFilter = getComputedStyle(document.getElementById('quote-layer-old')).filter;
      return {
        active: window.__vakitname.getState().rollerActive,
        rollerClass: roller.classList.contains('active'),
        curClip: document.getElementById('quote-layer-current').style.clipPath,
        noBlur: !curFilter.includes('blur') && !oldFilter.includes('blur')
      };
    });
    await cdp.shot('06_minute_roller_mid.png');
    await cdp.eval(async () => {
      await new Promise((resolve) => {
        const start = performance.now();
        function waitEnd() {
          if (!window.__vakitname.getState().rollerActive || performance.now() - start > 2600) resolve();
          else requestAnimationFrame(waitEnd);
        }
        requestAnimationFrame(waitEnd);
      });
    });
    const afterRoller = await cdp.eval(() => ({
      active: window.__vakitname.getState().rollerActive,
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
    const rmOpen = await cdp.eval(() => window.__vakitname.getState().phase);
    await cdp.eval(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    await new Promise((r) => setTimeout(r, 120));
    const rmClose = await cdp.eval(() => window.__vakitname.getState().phase);
    check('T14_REDUCED_MOTION_RESPECTED', rmOpen === 'back' && rmClose === 'front', `open=${rmOpen} close=${rmClose}`);

    // ------------------------------------------------------------
    // T15: Monumental area (>50% & <70%) and centering across 5 viewports
    // ------------------------------------------------------------
    await cdp.setReducedMotion(false);
    const areaResults = {};
    for (const [vw, vh, mob] of [
      [1920, 1080, false],
      [1440, 900, false],
      [1024, 768, false],
      [390, 844, true],
      [320, 720, true]
    ]) {
      await cdp.setViewport(vw, vh, mob);
      await cdp.goto(`${BASE_URL}/?time=14:30&theme=light&lang=tr&format=24h`, 400);
      areaResults[`${vw}x${vh}`] = await cdp.eval(() => {
        const r = document.getElementById('monolith-stage').getBoundingClientRect();
        const areaPct = ((r.width * r.height) / (window.innerWidth * window.innerHeight)) * 100;
        const cxErr = Math.abs(r.left + r.width / 2 - window.innerWidth / 2);
        const cyErr = Math.abs(r.top + r.height / 2 - window.innerHeight / 2);
        return {
          w: Math.round(r.width),
          h: Math.round(r.height),
          areaPct: Number(areaPct.toFixed(1)),
          cxErr: Number(cxErr.toFixed(1)),
          cyErr: Number(cyErr.toFixed(1))
        };
      });
    }
    const areaOk = Object.values(areaResults).every(
      (a) => a.areaPct > 50 && a.areaPct < 70 && a.cxErr <= 3 && a.cyErr <= 18
    );
    check('T15_MONUMENTAL_AREA_AND_CENTERING', areaOk, JSON.stringify(areaResults));

    // ------------------------------------------------------------
    // T16: Zero backdrop-filter blur on backplate + crisp micro-copy
    // ------------------------------------------------------------
    await cdp.setViewport(1440, 900, false);
    await cdp.goto(`${BASE_URL}/?time=14:30&theme=light&lang=tr&format=12h`, 1050);
    await cdp.eval(async () => {
      document.getElementById('brass-crown').click();
      await new Promise((resolve) => {
        const start = performance.now();
        function waitBack() {
          if (window.__vakitname.getState().phase === 'back' || performance.now() - start > 3200) resolve();
          else requestAnimationFrame(waitBack);
        }
        requestAnimationFrame(waitBack);
      });
    });
    const railCheck = await cdp.eval(() => {
      const nodes = [
        document.querySelector('.instrument-rail'),
        document.querySelector('.engraved-caliber'),
        document.querySelector('.enamel-time-aperture')
      ];
      const anyBlur = nodes.some((n) => {
        const bf = getComputedStyle(n).backdropFilter || getComputedStyle(n).webkitBackdropFilter || 'none';
        return bf !== 'none';
      });
      const trDay = document.getElementById('opt-theme-day').textContent;
      const trLang = document.getElementById('label-lang').textContent;
      const liveTime = document.getElementById('back-live-time').textContent;
      const railH = document.querySelector('.instrument-rail').getBoundingClientRect().height;
      return { anyBlur, trDay, trLang, liveTime, railH };
    });
    check(
      'T16_ZERO_BLUR_AND_MICROCOPY',
      !railCheck.anyBlur && railCheck.trDay === 'Gündüz' && railCheck.trLang === 'Dil' && railCheck.liveTime.includes('PM') && Math.abs(railCheck.railH - 40) < 1,
      JSON.stringify(railCheck)
    );

    // ------------------------------------------------------------
    // T17: Dynamic reading column measure & shared left optical axis
    // ------------------------------------------------------------
    await cdp.setViewport(1440, 900, false);
    await cdp.goto(`${BASE_URL}/?time=14:30&theme=light&lang=tr&format=24h`, 1350);
    await cdp.eval(async () => {
      await new Promise((resolve) => {
        const start = performance.now();
        function waitSettled() {
          if (window.__vakitname.getState().phase === 'front' || performance.now() - start > 2200) resolve();
          else requestAnimationFrame(waitSettled);
        }
        requestAnimationFrame(waitSettled);
      });
    });
    const axisCheck = await cdp.eval(() => {
      const col = document.getElementById('folio-column');
      const tR = document.getElementById('clock-time').getBoundingClientRect();
      const qR = document.getElementById('quote-text').getBoundingClientRect();
      const mR = document.getElementById('quote-meta').getBoundingClientRect();
      const strong = document.querySelector('#quote-text strong');
      const ts = strong ? getComputedStyle(strong).textShadow : 'none';
      const fw = strong ? getComputedStyle(strong).fontWeight : '';
      const cardTf = document.getElementById('monolith-card').style.transform;
      return {
        tier: col.dataset.tier,
        maxW: getComputedStyle(col).maxWidth,
        dTimeQuote: Number(Math.abs(tR.left - qR.left).toFixed(1)),
        dTimeMeta: Number(Math.abs(tR.left - mR.left).toFixed(1)),
        textShadow: ts,
        fontWeight: fw,
        cardTf
      };
    });
    check(
      'T17_DYNAMIC_MEASURE_AND_OPTICAL_AXIS',
      axisCheck.dTimeQuote <= 1.5 && axisCheck.dTimeMeta <= 1.5 && axisCheck.textShadow === 'none' && axisCheck.fontWeight === '600' && axisCheck.cardTf === 'none',
      JSON.stringify(axisCheck)
    );

    // ------------------------------------------------------------
    // T18: Keyless winding isolation E2E (ratchet rotates, barrel untouched)
    // ------------------------------------------------------------
    await cdp.setViewport(1440, 900, false);
    await cdp.goto(`${BASE_URL}/?time=14:30&theme=light&lang=tr&format=24h`, 900);
    await cdp.eval(async () => {
      document.getElementById('brass-crown').click();
      await new Promise((resolve) => {
        const start = performance.now();
        function waitBack() {
          if (window.__vakitname.getState().phase === 'back' || performance.now() - start > 3200) resolve();
          else requestAnimationFrame(waitBack);
        }
        requestAnimationFrame(waitBack);
      });
    });
    const windCheck = await cdp.eval(() => {
      const b0 = window.__vakitname.getCaliberSnapshot();
      window.__vakitname.windCrown(Math.PI / 3);
      const b1 = window.__vakitname.getCaliberSnapshot();
      const dCrown = b1.crownAngleRad - b0.crownAngleRad;
      const dRatchet = b1.ratchetAngleRad - b0.ratchetAngleRad;
      const ratio = dCrown !== 0 ? dRatchet / dCrown : 0;
      const dBarrel = Math.abs(b1.barrelAngleRad - b0.barrelAngleRad);
      return {
        dCrown: Number(dCrown.toFixed(4)),
        dRatchet: Number(dRatchet.toFixed(4)),
        ratio: Number(ratio.toFixed(5)),
        dBarrel: Number(dBarrel.toFixed(6))
      };
    });
    check(
      'T18_KEYLESS_WINDING_ISOLATION_E2E',
      Math.abs(windCheck.dCrown - Math.PI / 3) < 0.001 && Math.abs(windCheck.ratio - -32 / 48) < 0.001 && windCheck.dBarrel < 0.01,
      JSON.stringify(windCheck)
    );

    // ------------------------------------------------------------
    // T19: Front-face hover zero jitter (Light & Dark, 30 pointer steps)
    // ------------------------------------------------------------
    async function countChangedPixels(b64A, b64B) {
      const bufA = Buffer.from(b64A, 'base64');
      const bufB = Buffer.from(b64B, 'base64');
      if (bufA.equals(bufB)) return 0;
      return await cdp.eval(
        async (dataA, dataB) => {
          const loadImg = (b64) =>
            new Promise((resolve, reject) => {
              const img = new Image();
              img.onload = () => resolve(img);
              img.onerror = reject;
              img.src = 'data:image/png;base64,' + b64;
            });
          const [imgA, imgB] = await Promise.all([loadImg(dataA), loadImg(dataB)]);
          if (imgA.width !== imgB.width || imgA.height !== imgB.height) return -1;
          const c = document.createElement('canvas');
          c.width = imgA.width;
          c.height = imgA.height;
          const ctx = c.getContext('2d', { willReadFrequently: true });
          ctx.drawImage(imgA, 0, 0);
          const dA = ctx.getImageData(0, 0, c.width, c.height).data;
          ctx.clearRect(0, 0, c.width, c.height);
          ctx.drawImage(imgB, 0, 0);
          const dB = ctx.getImageData(0, 0, c.width, c.height).data;
          let diff = 0;
          for (let i = 0; i < dA.length; i += 4) {
            if (dA[i] !== dB[i] || dA[i + 1] !== dB[i + 1] || dA[i + 2] !== dB[i + 2] || dA[i + 3] !== dB[i + 3]) {
              diff++;
            }
          }
          return diff;
        },
        b64A,
        b64B
      );
    }

    const hoverResults = {};
    for (const theme of ['light', 'dark']) {
      await cdp.setViewport(1440, 900, false);
      await cdp.setReducedMotion(false);
      await cdp.goto(`${BASE_URL}/?time=14:30&theme=${theme}&lang=tr&format=24h`, 1350);
      await cdp.eval(async () => {
        await new Promise((resolve) => {
          const start = performance.now();
          function waitSettled() {
            if (window.__vakitname.getState().phase === 'front' || performance.now() - start > 2400) resolve();
            else requestAnimationFrame(waitSettled);
          }
          requestAnimationFrame(waitSettled);
        });
      });

      const beforeBox = await cdp.eval(() => {
        const r = document.getElementById('quote-text').getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height };
      });
      const clip = {
        x: Math.max(0, Math.floor(beforeBox.x)),
        y: Math.max(0, Math.floor(beforeBox.y)),
        width: Math.max(1, Math.ceil(beforeBox.width)),
        height: Math.max(1, Math.ceil(beforeBox.height)),
        scale: 1
      };
      const beforeShot = await cdp.send('Page.captureScreenshot', { format: 'png', clip });

      let midShot = null;
      const steps = 30;
      for (let i = 0; i < steps; i++) {
        const u = i / (steps - 1);
        const mx = beforeBox.x + u * beforeBox.width;
        const my = beforeBox.y + (0.2 + 0.6 * Math.sin(u * Math.PI)) * beforeBox.height;
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: mx, y: my });
        await new Promise((r) => setTimeout(r, 12));
        if (i === 15) {
          midShot = await cdp.send('Page.captureScreenshot', { format: 'png', clip });
        }
      }
      const afterShot = await cdp.send('Page.captureScreenshot', { format: 'png', clip });

      const domCheck = await cdp.eval(() => {
        const app = document.getElementById('app');
        const card = document.getElementById('monolith-card');
        const front = document.getElementById('face-front');
        const r = document.getElementById('quote-text').getBoundingClientRect();
        return {
          ptrX: app.style.getPropertyValue('--ptr-x'),
          ptrY: app.style.getPropertyValue('--ptr-y'),
          transformStyle: getComputedStyle(card).transformStyle,
          backfaceVisibility: getComputedStyle(front).backfaceVisibility,
          box: { x: r.x, y: r.y, width: r.width, height: r.height }
        };
      });

      const midChangedPx = await countChangedPixels(beforeShot.data, midShot.data);
      const endChangedPx = await countChangedPixels(beforeShot.data, afterShot.data);
      const changedPx = Math.max(midChangedPx, endChangedPx);
      const dx = Math.abs(domCheck.box.x - beforeBox.x);
      const dy = Math.abs(domCheck.box.y - beforeBox.y);
      const dw = Math.abs(domCheck.box.width - beforeBox.width);
      const dh = Math.abs(domCheck.box.height - beforeBox.height);

      hoverResults[theme] = {
        ptrX: domCheck.ptrX,
        ptrY: domCheck.ptrY,
        transformStyle: domCheck.transformStyle,
        backfaceVisibility: domCheck.backfaceVisibility,
        dx,
        dy,
        dw,
        dh,
        midChangedPx,
        endChangedPx,
        changedPx
      };
    }

    const hoverOk = ['light', 'dark'].every((t) => {
      const r = hoverResults[t];
      return (
        r.ptrX === '' &&
        r.ptrY === '' &&
        r.transformStyle === 'flat' &&
        r.backfaceVisibility === 'visible' &&
        r.dx === 0 &&
        r.dy === 0 &&
        r.dw === 0 &&
        r.dh === 0 &&
        r.changedPx === 0
      );
    });
    check('T19_FRONT_HOVER_ZERO_JITTER', hoverOk, JSON.stringify(hoverResults));

    // ------------------------------------------------------------
    // T20: Backplate sharpness (no 3D/blur), SVG emblem & WCAG AA contrast
    // ------------------------------------------------------------
    const t20Themes = {};
    for (const theme of ['light', 'dark']) {
      await cdp.setViewport(1440, 900, false);
      await cdp.setReducedMotion(false);
      await cdp.goto(`${BASE_URL}/?time=14:30&theme=${theme}&lang=tr&format=24h`, 900);
      await cdp.eval(async () => {
        document.getElementById('brass-crown').click();
        await new Promise((resolve) => {
          const start = performance.now();
          function waitBackAndBloom() {
            const back = document.getElementById('face-back');
            const mcs = [...back.querySelectorAll('.mech-control')];
            const settled =
              window.__vakitname.getState().phase === 'back' &&
              back.classList.contains('switches-bloom') &&
              mcs.every((el) => parseFloat(getComputedStyle(el).opacity || '0') >= 0.99);
            if (settled || performance.now() - start > 5000) resolve();
            else requestAnimationFrame(waitBackAndBloom);
          }
          requestAnimationFrame(waitBackAndBloom);
        });
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      });

      t20Themes[theme] = await cdp.eval(() => {
        const parseColor = (str) => {
          const m = str && str.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/);
          if (!m) return null;
          return {
            r: Number(m[1]),
            g: Number(m[2]),
            b: Number(m[3]),
            a: m[4] === undefined ? 1 : Number(m[4])
          };
        };

        const composite = (fg, bg) => {
          const a = fg.a + bg.a * (1 - fg.a);
          if (a === 0) return { r: 0, g: 0, b: 0, a: 0 };
          return {
            r: (fg.r * fg.a + bg.r * bg.a * (1 - fg.a)) / a,
            g: (fg.g * fg.a + bg.g * bg.a * (1 - fg.a)) / a,
            b: (fg.b * fg.a + bg.b * bg.a * (1 - fg.a)) / a,
            a
          };
        };

        const effectiveBg = (el) => {
          let bg = { r: 0, g: 0, b: 0, a: 0 };
          const layers = [];
          let cur = el;
          while (cur && cur.nodeType === 1) {
            const c = parseColor(getComputedStyle(cur).backgroundColor);
            if (c && c.a > 0) {
              layers.push(c);
              if (c.a >= 0.999) break;
            }
            cur = cur.parentElement;
          }
          bg = { r: 235, g: 228, b: 213, a: 1 }; // fallback only if entire chain is transparent
          if (layers.length > 0 && layers[layers.length - 1].a >= 0.999) {
            bg = layers[layers.length - 1];
            for (let i = layers.length - 2; i >= 0; i--) {
              bg = composite(layers[i], bg);
            }
          } else {
            for (let i = layers.length - 1; i >= 0; i--) {
              bg = composite(layers[i], bg);
            }
          }
          return bg;
        };

        const effectiveOpacity = (el, stopAt) => {
          let op = 1;
          let cur = el;
          while (cur && cur.nodeType === 1 && cur !== stopAt) {
            op *= parseFloat(getComputedStyle(cur).opacity || '1');
            cur = cur.parentElement;
          }
          return op;
        };

        const relLum = ({ r, g, b }) => {
          const toLin = (c) => {
            const s = c / 255;
            return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
          };
          return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
        };

        const contrastRatio = (fgEl, bgEl) => {
          if (!fgEl || !bgEl) return { ratio: 0, missing: true };
          const bg = effectiveBg(bgEl);
          const rawFg = parseColor(getComputedStyle(fgEl).color);
          if (!rawFg) return { ratio: 0, missing: true };
          const fgOp = rawFg.a * effectiveOpacity(fgEl, bgEl);
          const fg = composite({ r: rawFg.r, g: rawFg.g, b: rawFg.b, a: fgOp }, bg);
          const l1 = relLum(fg);
          const l2 = relLum(bg);
          const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
          return {
            ratio: Number(ratio.toFixed(2)),
            fg: `rgb(${Math.round(fg.r)},${Math.round(fg.g)},${Math.round(fg.b)})`,
            bg: `rgb(${Math.round(bg.r)},${Math.round(bg.g)},${Math.round(bg.b)})`,
            op: Number(fgOp.toFixed(2))
          };
        };

        const back = document.getElementById('face-back');
        const allDesc = [...back.querySelectorAll('*')];
        const bad3d = allDesc
          .filter((el) => {
            const cs = getComputedStyle(el);
            return cs.transformStyle === 'preserve-3d' || cs.perspective !== 'none';
          })
          .map((el) => `${el.tagName}.${el.className}`);

        const blurSelectors = ['.instrument-rail', '.engraved-caliber', '.enamel-time-aperture', '.loupe-cadence'];
        const blurNodes = [];
        for (const sel of blurSelectors) {
          const el = back.querySelector(sel);
          if (el) blurNodes.push(el);
        }
        for (const sw of back.querySelectorAll('.mech-switch, .mech-switch *')) {
          blurNodes.push(sw);
        }
        const badBlur = blurNodes
          .filter((el) => {
            const cs = getComputedStyle(el);
            const bf = cs.backdropFilter || cs.webkitBackdropFilter || 'none';
            return bf !== 'none';
          })
          .map((el) => `${el.tagName}.${el.className}`);

        const borderChecks = {};
        for (const sel of ['.switch-track', '.drum-window', '.astro-housing', '.loupe-cadence']) {
          const el = back.querySelector(sel);
          if (!el) {
            borderChecks[sel] = { exists: false, ok: false };
          } else {
            const cs = getComputedStyle(el);
            const w = parseFloat(cs.borderTopWidth || '0');
            const st = cs.borderTopStyle;
            borderChecks[sel] = { exists: true, w, st, ok: w >= 1 && st === 'solid' };
          }
        }

        const emblem = back.querySelector('#ctrl-theme svg.astro-emblem');
        const emblemShapes = emblem ? emblem.querySelectorAll('circle, path, rect, polygon, line, ellipse').length : 0;

        const bay = back.querySelector('.controls-bay');
        const track = back.querySelector('.switch-track');
        const puck = back.querySelector('.slider-puck');
        const drumFace = back.querySelector('#lang-face') || back.querySelector('.drum-face');
        const astroHousing = back.querySelector('.astro-housing');
        const loupeBtns = [...back.querySelectorAll('.loupe-btn')];

        const contrasts = {
          labelFormat: contrastRatio(document.getElementById('label-format'), bay),
          labelLang: contrastRatio(document.getElementById('label-lang'), bay),
          labelTheme: contrastRatio(document.getElementById('label-theme'), bay),
          formatActive: contrastRatio(document.getElementById('opt-format-24'), puck),
          formatInactive: contrastRatio(document.getElementById('opt-format-12'), track),
          langActive: contrastRatio(drumFace, drumFace),
          themeDay: contrastRatio(document.getElementById('opt-theme-day'), astroHousing),
          themeNight: contrastRatio(document.getElementById('opt-theme-night'), astroHousing),
          loupeCount: loupeBtns.length
        };
        for (const btn of loupeBtns) {
          const key = `loupe_${btn.dataset.cadence}_${btn.getAttribute('aria-checked')}`;
          contrasts[key] = contrastRatio(btn, btn);
        }

        return { bad3d, badBlur, borderChecks, hasEmblem: Boolean(emblem), emblemShapes, contrasts };
      });
    }

    // 320x720 instrument-rail single-row no-overlap check
    await cdp.setViewport(320, 720, true);
    await cdp.goto(`${BASE_URL}/?time=14:30&theme=light&lang=tr&format=24h`, 900);
    await cdp.eval(async () => {
      document.getElementById('brass-crown').click();
      await new Promise((resolve) => {
        const start = performance.now();
        function waitBack() {
          if (window.__vakitname.getState().phase === 'back' || performance.now() - start > 3200) resolve();
          else requestAnimationFrame(waitBack);
        }
        requestAnimationFrame(waitBack);
      });
    });
    const rail320 = await cdp.eval(() => {
      const rail = document.querySelector('.instrument-rail');
      const cal = document.querySelector('.engraved-caliber');
      const loupe = document.querySelector('.loupe-cadence');
      const enamel = document.querySelector('.enamel-time-aperture');
      if (!rail || !cal || !loupe || !enamel) return { exists: false };
      const rR = rail.getBoundingClientRect();
      const cR = cal.getBoundingClientRect();
      const lR = loupe.getBoundingClientRect();
      const eR = enamel.getBoundingClientRect();
      return {
        exists: true,
        calToLoupe: Number((lR.left - cR.right).toFixed(1)),
        loupeToEnamel: Number((eR.left - lR.right).toFixed(1)),
        enamelInside: eR.right <= rR.right + 1,
        noOverlap: cR.right <= lR.left + 1 && lR.right <= eR.left + 1,
        sameRow:
          Math.abs((cR.top + cR.bottom) / 2 - (lR.top + lR.bottom) / 2) <= 4 &&
          Math.abs((lR.top + lR.bottom) / 2 - (eR.top + eR.bottom) / 2) <= 4
      };
    });

    const t20ThemeOk = (t) => {
      const bordersOk = Object.values(t.borderChecks).every((b) => b.ok);
      const contrastEntries = Object.entries(t.contrasts).filter(([k]) => k !== 'loupeCount');
      const contrastsOk =
        t.contrasts.loupeCount === 3 &&
        contrastEntries.every(([, v]) => !v.missing && v.ratio >= 4.5);
      return (
        t.bad3d.length === 0 &&
        t.badBlur.length === 0 &&
        bordersOk &&
        t.hasEmblem &&
        t.emblemShapes >= 3 &&
        contrastsOk
      );
    };
    const t20Ok =
      t20ThemeOk(t20Themes.light) &&
      t20ThemeOk(t20Themes.dark) &&
      rail320.exists &&
      rail320.noOverlap &&
      rail320.enamelInside &&
      rail320.sameRow;
    check('T20_BACKPLATE_SHARPNESS_AND_WCAG_CONTRAST', t20Ok, JSON.stringify({ ...t20Themes, rail320 }));

    // ------------------------------------------------------------
    // T21: Vandercook proof roller idle stability on pinned time
    // ------------------------------------------------------------
    await cdp.setViewport(1440, 900, false);
    await cdp.setReducedMotion(false);
    await cdp.goto(`${BASE_URL}/?time=14:30&theme=light&lang=tr&format=24h`, 1400);
    const rollerIdle = await cdp.eval(async () => {
      const read = () => {
        const roller = document.getElementById('proof-roller');
        const oldLayer = document.getElementById('quote-layer-old');
        const curLayer = document.getElementById('quote-layer-current');
        return {
          hasActiveClass: roller.classList.contains('active'),
          rollerActive: window.__vakitname.getState().rollerActive,
          oldOpacity: getComputedStyle(oldLayer).opacity,
          curClipPath: curLayer.style.clipPath
        };
      };
      const initial = read();
      window.__vakitname.probeMinuteRender(true);
      await new Promise((r) => setTimeout(r, 150));
      const afterProbe = read();
      return { initial, afterProbe };
    });
    const isClean = (s) =>
      !s.hasActiveClass &&
      !s.rollerActive &&
      s.oldOpacity === '0' &&
      (s.curClipPath === '' || s.curClipPath === 'none');
    check(
      'T21_VANDERCOOK_IDLE_STABILITY',
      isClean(rollerIdle.initial) && isClean(rollerIdle.afterProbe),
      JSON.stringify(rollerIdle)
    );

    // ------------------------------------------------------------
    // T22: Movement live render & loupe cadence buttons (¼×, 1×, 10×)
    // ------------------------------------------------------------
    await cdp.setViewport(1440, 900, false);
    await cdp.setReducedMotion(false);
    await cdp.goto(`${BASE_URL}/?time=14:30&theme=light&lang=tr&format=24h`, 900);
    await cdp.eval(async () => {
      document.getElementById('brass-crown').click();
      await new Promise((resolve) => {
        const start = performance.now();
        function waitBack() {
          if (window.__vakitname.getState().phase === 'back' || performance.now() - start > 3200) resolve();
          else requestAnimationFrame(waitBack);
        }
        requestAnimationFrame(waitBack);
      });
    });
    const cadenceRes = await cdp.eval(async () => {
      const btns = [...document.querySelectorAll('.loupe-btn')];
      const modes = btns.map((b) => b.dataset.cadence);
      const defaultBtn = btns.find((b) => b.dataset.cadence === '1');
      const defaultChecked = defaultBtn ? defaultBtn.getAttribute('aria-checked') === 'true' : false;

      const sampleMode = async (mode) => {
        const btn = btns.find((b) => b.dataset.cadence === String(mode));
        if (!btn) return { missing: true };
        btn.click();
        const activeCadence = window.__vakitname.getCadence();
        const s0 = window.__vakitname.getCaliberSnapshot();
        // Wait at least 900ms AND >= 4 rendered rAF ticks (immune to SwiftShader stalls)
        await new Promise((resolve) => {
          const start = performance.now();
          let frames = 0;
          function step() {
            frames++;
            const elapsed = performance.now() - start;
            if ((elapsed >= 900 && frames >= 4) || elapsed >= 4500) resolve();
            else requestAnimationFrame(step);
          }
          requestAnimationFrame(step);
        });
        const s1 = window.__vakitname.getCaliberSnapshot();
        return {
          missing: false,
          activeCadence,
          ariaChecked: btn.getAttribute('aria-checked'),
          simDelta: Number((s1.simTimeMs - s0.simTimeMs).toFixed(1)),
          escapeDelta: Number((s1.escapeAngleRad - s0.escapeAngleRad).toFixed(5))
        };
      };

      const m025 = await sampleMode(0.25);
      const m1 = await sampleMode(1);
      const m10 = await sampleMode(10);

      // Verify movement canvas is non-blank multi-colored
      const canvas = document.getElementById('movement-canvas');
      const probe = document.createElement('canvas');
      probe.width = 160;
      probe.height = 80;
      const pctx = probe.getContext('2d');
      pctx.drawImage(canvas, 0, 0, probe.width, probe.height);
      const data = pctx.getImageData(0, 0, probe.width, probe.height).data;
      const colors = new Set();
      for (let i = 0; i < data.length; i += 16) {
        const key = `${data[i] >> 4}-${data[i + 1] >> 4}-${data[i + 2] >> 4}`;
        colors.add(key);
      }

      return {
        btnCount: btns.length,
        modes,
        defaultChecked,
        m025,
        m1,
        m10,
        uniqueColorBuckets: colors.size,
        frontTime: document.getElementById('clock-time').textContent,
        backTime: document.getElementById('back-live-time').textContent
      };
    });
    const t22Ok =
      cadenceRes.btnCount === 3 &&
      cadenceRes.modes.includes('0.25') &&
      cadenceRes.modes.includes('1') &&
      cadenceRes.modes.includes('10') &&
      cadenceRes.defaultChecked &&
      !cadenceRes.m025.missing &&
      !cadenceRes.m1.missing &&
      !cadenceRes.m10.missing &&
      cadenceRes.m025.activeCadence === 0.25 &&
      cadenceRes.m1.activeCadence === 1 &&
      cadenceRes.m10.activeCadence === 10 &&
      cadenceRes.m025.simDelta > 0 &&
      cadenceRes.m1.simDelta > 0 &&
      cadenceRes.m10.simDelta > 0 &&
      cadenceRes.m10.escapeDelta > cadenceRes.m1.escapeDelta &&
      cadenceRes.m1.escapeDelta > cadenceRes.m025.escapeDelta &&
      cadenceRes.uniqueColorBuckets >= 20 &&
      cadenceRes.frontTime === '14:30' &&
      cadenceRes.backTime === '14:30';
    check('T22_MOVEMENT_LIVE_AND_LOUPE_CADENCE', t22Ok, JSON.stringify(cadenceRes));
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
