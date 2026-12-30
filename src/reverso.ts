import { horologyAudio } from './audio';
import { HorologyScene } from './scene';
import type { ReversoPhase } from './types';

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutQuart(t: number): number {
  return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;
}

/**
 * Heavy horology spring-damped curve: smooth launch with a whisper-crisp ~0.35° overshoot.
 */
function easeReversoOpen(t: number): number {
  if (t >= 1) return 1;
  const c1 = 0.28;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/**
 * Asymmetric counterweight close curve: confident drop, air-cushion deceleration on landing.
 */
function easeReversoClose(t: number): number {
  if (t >= 1) return 1;
  return 1 - Math.pow(1 - t, 3.6) * Math.cos(t * Math.PI * 0.48);
}

export interface ReversoCallbacks {
  onPhaseChange: (phase: ReversoPhase) => void;
  onSettledFront: () => void;
  onSettledBack: () => void;
  onCrownWind?: (deltaRad: number) => void;
  onPointer?: (nx: number, ny: number) => void;
}

export class ReversoController {
  private phase: ReversoPhase = 'front';
  private angleDeg = 0;
  private liftPx = 0;
  private crownPull = 0;
  private cardW = 1066;

  private animStartMs = 0;
  private animDurationMs = 1120;
  private animFromDeg = 0;
  private reducedMotion = false;

  // Two-stage brass crown interaction state (micro-drag 4–20px winds, >20px scrubs flip, click toggles)
  private dragging = false;
  private mode: 'idle' | 'wind' | 'scrub' = 'idle';
  private dragStartX = 0;
  private dragStartY = 0;
  private lastWindCoord = 0;
  private windTickAccum = 0;
  private dragBaseDeg = 0;
  private suppressNextClick = false;

  private lastFrameMs = performance.now();
  private rafId: number | null = null;
  private running = true;

  private lockSoundFired = false;
  private switchesBloomed = false;

  // Dirty-check caches so idle rAF frames perform zero DOM mutations
  private lastCrownPullStr = '';
  private lastShadowScaleStr = '';
  private lastEdgeFlashStr = '';

  constructor(
    private readonly stageEl: HTMLElement,
    private readonly cardEl: HTMLElement,
    private readonly frontEl: HTMLElement,
    private readonly backEl: HTMLElement,
    private readonly crownEl: HTMLElement,
    private readonly scene: HorologyScene | null,
    private readonly callbacks: ReversoCallbacks
  ) {
    this.reducedMotion =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    this.bindInteractions();
    this.syncDimensions();
    this.startLoop();
  }

  public getPhase(): ReversoPhase {
    return this.phase;
  }

  public getAngleDeg(): number {
    return this.angleDeg;
  }

  public isReducedMotion(): boolean {
    return this.reducedMotion;
  }

  public isOpen(): boolean {
    return this.phase === 'back' || this.phase === 'opening';
  }

  public playIntro(): void {
    if (this.reducedMotion) {
      this.settleFront(true);
      return;
    }
    this.angleDeg = -8.5;
    this.animStartMs = performance.now();
    this.animDurationMs = 920;
    this.animFromDeg = -8.5;
    this.phase = 'closing';
    this.cardEl.classList.add('in-motion');
    this.callbacks.onPhaseChange(this.phase);
    this.lockSoundFired = true; // Intro stays silent!

    window.setTimeout(() => {
      this.crownEl.classList.add('crown-glint');
      window.setTimeout(() => this.crownEl.classList.remove('crown-glint'), 950);
    }, 980);
  }

  public open(): void {
    if (this.phase === 'back' || this.phase === 'opening') return;
    horologyAudio.playCrownPull();

    if (this.reducedMotion) {
      this.settleBack();
      return;
    }

    this.animFromDeg = this.angleDeg;
    this.animStartMs = performance.now();
    this.animDurationMs = 1120;
    this.lockSoundFired = false;
    this.switchesBloomed = false;
    this.phase = 'opening';
    this.cardEl.classList.add('in-motion');
    this.crownEl.setAttribute('aria-expanded', 'true');
    this.backEl.classList.remove('switches-bloom');
    this.backEl.setAttribute('aria-hidden', 'false');
    this.callbacks.onPhaseChange('opening');
  }

  public close(): void {
    if (this.phase === 'front' || this.phase === 'closing') return;
    horologyAudio.playCrownPull();

    if (this.reducedMotion) {
      this.settleFront(false);
      return;
    }

    this.backEl.classList.remove('switches-bloom');
    this.animFromDeg = this.angleDeg;
    this.animStartMs = performance.now();
    this.animDurationMs = 920;
    this.lockSoundFired = false;
    this.phase = 'closing';
    this.cardEl.classList.add('in-motion');
    this.crownEl.setAttribute('aria-expanded', 'false');
    this.frontEl.setAttribute('aria-hidden', 'false');
    this.callbacks.onPhaseChange('closing');
  }

  public toggle(): void {
    if (this.phase === 'back' || this.phase === 'opening') {
      this.close();
    } else {
      this.open();
    }
  }

  public syncDimensions(): void {
    const rect = this.cardEl.getBoundingClientRect();
    this.cardW = Math.max(240, rect.width || 1066);
    const isPortrait = window.matchMedia('(max-width: 680px) and (orientation: portrait), (max-width: 520px)').matches;
    const perspPx = Math.max(1150, this.cardW * 2.15);
    if (this.scene) {
      this.scene.syncLayout(window.innerWidth, window.innerHeight, this.cardW, rect.height || 720, isPortrait, perspPx);
    }
    this.stageEl.style.setProperty('--persp', `${Math.round(perspPx)}px`);
  }

  private setCrownPullVar(val: string): void {
    if (this.lastCrownPullStr === val) return;
    this.lastCrownPullStr = val;
    this.crownEl.style.setProperty('--crown-pull', val);
  }

  private setShadowScaleVar(val: string): void {
    if (this.lastShadowScaleStr === val) return;
    this.lastShadowScaleStr = val;
    this.stageEl.style.setProperty('--shadow-scale', val);
  }

  private setEdgeFlashVar(val: string): void {
    if (this.lastEdgeFlashStr === val) return;
    this.lastEdgeFlashStr = val;
    this.stageEl.style.setProperty('--edge-flash', val);
  }

  private settleFront(fromIntro: boolean): void {
    this.phase = 'front';
    this.angleDeg = 0;
    this.liftPx = 0;
    this.crownPull = 0;

    // Decoupled light & geometry: settled face stays strictly transform: none & flat for razor-sharp subpixel text!
    this.cardEl.classList.remove('in-motion');
    this.cardEl.style.transform = 'none';
    if (this.scene && this.scene.isWebGLReady()) {
      this.scene.setFlipAngle((this.angleDeg * Math.PI) / 180);
      this.scene.setLift(0);
      this.scene.setTilt(0, 0);
    }
    this.frontEl.style.visibility = 'visible';
    this.frontEl.style.opacity = '1';
    this.frontEl.style.pointerEvents = 'auto';
    this.frontEl.setAttribute('aria-hidden', 'false');

    this.backEl.style.visibility = 'hidden';
    this.backEl.style.opacity = '0';
    this.backEl.style.pointerEvents = 'none';
    this.backEl.setAttribute('aria-hidden', 'true');
    this.backEl.classList.remove('switches-bloom');

    this.crownEl.setAttribute('aria-expanded', 'false');
    this.setCrownPullVar('0');
    this.setShadowScaleVar('1.000');
    this.setEdgeFlashVar('0.000');
    this.stageEl.dataset.flipped = 'false';

    this.callbacks.onPhaseChange('front');
    if (!fromIntro) {
      this.callbacks.onSettledFront();
    }
  }

  private settleBack(): void {
    this.phase = 'back';
    this.angleDeg = 180;
    this.liftPx = 0;
    this.crownPull = 1;

    this.cardEl.classList.remove('in-motion');
    this.cardEl.style.transform = 'none';
    if (this.scene && this.scene.isWebGLReady()) {
      this.scene.setFlipAngle((this.angleDeg * Math.PI) / 180);
      this.scene.setLift(0);
      this.scene.setTilt(0, 0);
    }

    this.frontEl.style.visibility = 'hidden';
    this.frontEl.style.opacity = '0';
    this.frontEl.style.pointerEvents = 'none';
    this.frontEl.setAttribute('aria-hidden', 'true');

    this.backEl.style.visibility = 'visible';
    this.backEl.style.opacity = '1';
    this.backEl.style.pointerEvents = 'auto';
    this.backEl.setAttribute('aria-hidden', 'false');
    this.backEl.classList.add('switches-bloom');

    this.crownEl.setAttribute('aria-expanded', 'true');
    this.setCrownPullVar('1');
    this.setShadowScaleVar('1.000');
    this.setEdgeFlashVar('0.000');
    this.stageEl.dataset.flipped = 'true';

    this.callbacks.onPhaseChange('back');
    this.callbacks.onSettledBack();
  }

  private bindInteractions(): void {
    // Two-stage brass crown: micro-drag (4–20px) winds keyless works, >20px scrubs Reverso flip, click toggles
    this.crownEl.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.stopPropagation();
      this.dragging = true;
      this.mode = 'idle';
      this.suppressNextClick = false;
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
      const isPortrait = window.matchMedia('(max-width: 680px) and (orientation: portrait), (max-width: 520px)').matches;
      this.lastWindCoord = isPortrait ? e.clientX : e.clientY;
      this.windTickAccum = 0;
      this.dragBaseDeg = this.angleDeg;
      try {
        this.crownEl.setPointerCapture(e.pointerId);
      } catch {
        // Ignore synthetic events
      }
    });

    this.crownEl.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const isPortrait = window.matchMedia('(max-width: 680px) and (orientation: portrait), (max-width: 520px)').matches;
      const pullAxisDelta = isPortrait ? e.clientY - this.dragStartY : e.clientX - this.dragStartX;
      const windAxisDelta = isPortrait ? e.clientX - this.lastWindCoord : e.clientY - this.lastWindCoord;
      const totalDist = Math.hypot(e.clientX - this.dragStartX, e.clientY - this.dragStartY);

      if (this.mode === 'idle' && totalDist >= 4) {
        if (Math.abs(pullAxisDelta) > 20 || (Math.abs(pullAxisDelta) > Math.abs(windAxisDelta) * 1.4 && Math.abs(pullAxisDelta) > 10)) {
          this.mode = 'scrub';
        } else {
          this.mode = 'wind';
        }
      }

      if (this.mode === 'wind') {
        if (Math.abs(pullAxisDelta) > 22) {
          this.mode = 'scrub';
        } else if (Math.abs(windAxisDelta) > 0.5) {
          this.suppressNextClick = true;
          const deltaRad = windAxisDelta * 0.065;
          this.lastWindCoord = isPortrait ? e.clientX : e.clientY;
          this.callbacks.onCrownWind?.(deltaRad);
          this.windTickAccum += Math.abs(deltaRad);
          if (this.windTickAccum >= (7.5 * Math.PI) / 180) {
            this.windTickAccum = 0;
            horologyAudio.playRatchetClick();
          }
          return;
        }
      }

      if (this.mode === 'scrub') {
        this.suppressNextClick = true;
        if (this.phase !== 'scrubbing') {
          this.phase = 'scrubbing';
          this.cardEl.classList.add('in-motion');
          this.callbacks.onPhaseChange('scrubbing');
        }
        const dragRange = 180;
        const raw = isPortrait
          ? this.dragBaseDeg + (pullAxisDelta / -dragRange) * 180
          : this.dragBaseDeg + (pullAxisDelta / dragRange) * 180;
        this.angleDeg = Math.max(0, Math.min(180, raw));
        this.crownPull = Math.max(0, Math.min(1, this.angleDeg / 45));
        this.liftPx = Math.sin((this.angleDeg / 180) * Math.PI) * 32;
      }
    });

    const endDrag = () => {
      if (!this.dragging) return;
      const endedMode = this.mode;
      this.dragging = false;
      this.mode = 'idle';

      if (endedMode === 'scrub') {
        if (this.angleDeg >= 63) {
          this.animFromDeg = this.angleDeg;
          this.animStartMs = performance.now();
          this.animDurationMs = 640;
          this.lockSoundFired = false;
          this.switchesBloomed = false;
          this.phase = 'opening';
          this.crownEl.setAttribute('aria-expanded', 'true');
          this.backEl.classList.remove('switches-bloom');
          this.backEl.setAttribute('aria-hidden', 'false');
          this.cardEl.classList.add('in-motion');
          this.callbacks.onPhaseChange('opening');
        } else {
          this.animFromDeg = this.angleDeg;
          this.animStartMs = performance.now();
          this.animDurationMs = 520;
          this.lockSoundFired = false;
          this.phase = 'closing';
          this.crownEl.setAttribute('aria-expanded', 'false');
          this.frontEl.setAttribute('aria-hidden', 'false');
          this.backEl.classList.remove('switches-bloom');
          this.cardEl.classList.add('in-motion');
          this.callbacks.onPhaseChange('closing');
        }
      }
    };

    this.crownEl.addEventListener('pointerup', endDrag);
    this.crownEl.addEventListener('pointercancel', endDrag);

    this.crownEl.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.suppressNextClick) {
        this.suppressNextClick = false;
        return;
      }
      this.toggle();
    });

    // Forward pointer coordinates strictly to exhibition backplate loupe sheen (zero front-face DOM mutation!)
    const canHover = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (canHover) {
      window.addEventListener(
        'pointermove',
        (ev) => {
          if (!this.isOpen()) return;
          const nx = Math.max(0, Math.min(1, ev.clientX / window.innerWidth));
          const ny = Math.max(0, Math.min(1, ev.clientY / window.innerHeight));
          this.callbacks.onPointer?.(nx, ny);
        },
        { passive: true }
      );
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.running = false;
        if (this.rafId !== null) {
          cancelAnimationFrame(this.rafId);
          this.rafId = null;
        }
      } else if (!this.running) {
        this.running = true;
        this.lastFrameMs = performance.now();
        this.startLoop();
      }
    });

    window.addEventListener('resize', () => this.syncDimensions());
  }

  private startLoop(): void {
    const tick = (nowMs: number) => {
      if (!this.running) return;
      const dtSec = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
      this.lastFrameMs = nowMs;

      this.update(nowMs, dtSec);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private update(nowMs: number, dtSec: number): void {
    if (this.phase === 'opening') {
      const elapsed = Math.max(0, nowMs - this.animStartMs);
      const p = Math.min(1, elapsed / this.animDurationMs);

      this.crownPull = easeOutCubic(Math.min(1, elapsed / 185));
      const flipP = Math.max(0, Math.min(1, (elapsed - 165) / (this.animDurationMs - 165)));
      const easedFlip = easeReversoOpen(flipP);
      this.angleDeg = this.animFromDeg + (180 - this.animFromDeg) * easedFlip;
      this.liftPx = Math.sin(Math.min(1, flipP) * Math.PI) * 34;

      if (!this.switchesBloomed && p >= 0.78) {
        this.switchesBloomed = true;
        this.backEl.classList.add('switches-bloom');
      }
      if (!this.lockSoundFired && p >= 0.92) {
        this.lockSoundFired = true;
        horologyAudio.playReversoLock();
      }
      if (p >= 1) {
        this.settleBack();
      }
    } else if (this.phase === 'closing') {
      const elapsed = Math.max(0, nowMs - this.animStartMs);
      const p = Math.min(1, elapsed / this.animDurationMs);
      const eased = easeReversoClose(p);

      this.angleDeg = this.animFromDeg * (1 - eased);
      this.liftPx = Math.sin(Math.min(1, p) * Math.PI) * 26;
      this.crownPull = Math.max(0, 1 - easeInOutQuart(p));

      if (!this.lockSoundFired && p >= 0.88) {
        this.lockSoundFired = true;
        horologyAudio.playReversoLock();
      }
      if (p >= 1) {
        const fromIntro = Math.abs(this.animFromDeg) < 20;
        this.settleFront(fromIntro);
      }
    }

    // Apply DOM 3D transform ONLY during active flip/scrub; settled faces stay transform: none!
    const inMotion = this.phase === 'opening' || this.phase === 'closing' || this.phase === 'scrubbing';
    if (inMotion) {
      const showBack = this.angleDeg >= 89.5;
      const domAngleY = showBack ? this.angleDeg - 180 : this.angleDeg;
      const isPortrait = window.matchMedia('(max-width: 680px) and (orientation: portrait), (max-width: 520px)').matches;
      const rad = (this.angleDeg * Math.PI) / 180;
      const zPush = this.liftPx - Math.sin(rad) * this.cardW * (isPortrait ? 0.25 : 0.24);
      this.cardEl.style.transform = `translate3d(0, 0, ${zPush.toFixed(1)}px) rotateY(${domAngleY.toFixed(2)}deg)`;

      this.frontEl.style.visibility = showBack ? 'hidden' : 'visible';
      this.frontEl.style.opacity = showBack ? '0' : '1';
      this.frontEl.style.pointerEvents = showBack ? 'none' : 'auto';

      this.backEl.style.visibility = showBack ? 'visible' : 'hidden';
      this.backEl.style.opacity = showBack ? '1' : '0';
      this.backEl.style.pointerEvents = showBack ? 'auto' : 'none';
      this.stageEl.dataset.flipped = showBack ? 'true' : 'false';
    } else if (this.cardEl.style.transform !== 'none') {
      this.cardEl.style.transform = 'none';
    }

    const crownPullStr = this.crownPull === 0 ? '0' : this.crownPull === 1 ? '1' : this.crownPull.toFixed(3);
    this.setCrownPullVar(crownPullStr);
    const shadowScale = 1 + this.liftPx * 0.0052;
    this.setShadowScaleVar(shadowScale.toFixed(3));
    this.setEdgeFlashVar(Math.abs(Math.sin((this.angleDeg * Math.PI) / 180)).toFixed(3));

    if (this.scene && this.scene.isWebGLReady() && (inMotion || this.scene.needsRender())) {
      this.scene.setFlipAngle((this.angleDeg * Math.PI) / 180);
      this.scene.setLift(this.liftPx);
      this.scene.setTilt(0, 0);
      this.scene.setCrownPull(this.crownPull);
      this.scene.render(nowMs, dtSec);
    }
  }
}
