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
 * Heavy horology spring-damped curve: smooth launch with a crisp, subtle 0.65° overshoot.
 */
function easeReversoOpen(t: number): number {
  if (t >= 1) return 1;
  const c1 = 1.15;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/**
 * Asymmetric counterweight close curve: quicker drop, air-cushion deceleration on landing.
 */
function easeReversoClose(t: number): number {
  if (t >= 1) return 1;
  return 1 - Math.pow(1 - t, 3.6) * Math.cos(t * Math.PI * 0.48);
}

export interface ReversoCallbacks {
  onPhaseChange: (phase: ReversoPhase) => void;
  onSettledFront: () => void;
  onSettledBack: () => void;
}

export class ReversoController {
  private phase: ReversoPhase = 'front';
  private angleDeg = 0;
  private liftPx = 0;
  private crownPull = 0;
  private tiltXDeg = 0;
  private tiltYDeg = 0;
  private targetTiltXDeg = 0;
  private targetTiltYDeg = 0;
  private lastPointerMoveMs = 0;

  private animStartMs = 0;
  private animDurationMs = 980;
  private animFromDeg = 0;
  private reducedMotion = false;

  // Scrub / drag state on brass crown
  private dragging = false;
  private dragMoved = false;
  private dragStartCoord = 0;
  private dragBaseDeg = 0;
  private lastFrameMs = performance.now();
  private rafId: number | null = null;
  private running = true;

  // Keyframe choreography flags
  private lockSoundFired = false;
  private switchesBloomed = false;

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
    this.angleDeg = -11;
    this.tiltXDeg = 4.2;
    this.tiltYDeg = 0;
    this.animStartMs = performance.now();
    this.animDurationMs = 920;
    this.animFromDeg = -11;
    this.phase = 'closing';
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
    this.animDurationMs = 980;
    this.lockSoundFired = false;
    this.switchesBloomed = false;
    this.phase = 'opening';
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
    this.animDurationMs = 820;
    this.lockSoundFired = false;
    this.phase = 'closing';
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
    const isPortrait = window.matchMedia('(max-width: 680px) and (orientation: portrait), (max-width: 520px)').matches;
    if (this.scene) {
      this.scene.syncLayout(window.innerWidth, window.innerHeight, rect.width, rect.height, isPortrait);
      this.stageEl.style.setProperty('--persp', `${Math.round(this.scene.getPerspectivePx())}px`);
    } else {
      this.stageEl.style.setProperty('--persp', isPortrait ? '1050px' : '1500px');
    }
  }

  private settleFront(fromIntro: boolean): void {
    this.phase = 'front';
    this.angleDeg = 0;
    this.liftPx = 0;
    this.crownPull = 0;
    this.tiltXDeg = 0;
    this.tiltYDeg = 0;
    this.targetTiltXDeg = 0;
    this.targetTiltYDeg = 0;

    // Remove transform/will-change so DOM text sits at native Retina subpixel sharpness!
    this.cardEl.style.transform = 'none';
    this.cardEl.style.willChange = 'auto';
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
    this.crownEl.style.setProperty('--crown-pull', '0');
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
    this.tiltXDeg = 0;
    this.tiltYDeg = 0;

    this.cardEl.style.transform = 'none';
    this.cardEl.style.willChange = 'auto';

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
    this.crownEl.style.setProperty('--crown-pull', '1');
    this.stageEl.dataset.flipped = 'true';

    this.callbacks.onPhaseChange('back');
    this.callbacks.onSettledBack();
  }

  private bindInteractions(): void {
    // Support both instant click AND drag-to-scrub on the brass crown
    this.crownEl.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.stopPropagation();
      this.dragging = true;
      this.dragMoved = false;
      const isPortrait = window.matchMedia('(max-width: 680px) and (orientation: portrait), (max-width: 520px)').matches;
      this.dragStartCoord = isPortrait ? e.clientY : e.clientX;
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
      const delta = (isPortrait ? e.clientY : e.clientX) - this.dragStartCoord;
      if (Math.abs(delta) > 10) {
        this.dragMoved = true;
        if (this.phase !== 'scrubbing') {
          this.phase = 'scrubbing';
          this.callbacks.onPhaseChange('scrubbing');
        }
        const dragRange = 180;
        const raw = isPortrait
          ? this.dragBaseDeg + (delta / -dragRange) * 180
          : this.dragBaseDeg + (delta / dragRange) * 180;
        this.angleDeg = Math.max(0, Math.min(180, raw));
        this.crownPull = Math.max(0, Math.min(1, this.angleDeg / 45));
        this.liftPx = Math.sin((this.angleDeg / 180) * Math.PI) * 32;
      }
    });

    const endDrag = () => {
      if (!this.dragging) return;
      this.dragging = false;
      if (this.dragMoved) {
        if (this.angleDeg >= 63) {
          this.animFromDeg = this.angleDeg;
          this.animStartMs = performance.now();
          this.animDurationMs = 560;
          this.lockSoundFired = false;
          this.switchesBloomed = false;
          this.phase = 'opening';
          this.callbacks.onPhaseChange('opening');
        } else {
          this.animFromDeg = this.angleDeg;
          this.animStartMs = performance.now();
          this.animDurationMs = 460;
          this.lockSoundFired = false;
          this.phase = 'closing';
          this.callbacks.onPhaseChange('closing');
        }
      }
    };

    this.crownEl.addEventListener('pointerup', endDrag);
    this.crownEl.addEventListener('pointercancel', endDrag);

    this.crownEl.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.dragMoved) {
        this.dragMoved = false;
        return;
      }
      this.toggle();
    });

    // Subtle damped micro-tilt on fine-pointer desktops
    const canHover = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (canHover && !this.reducedMotion) {
      window.addEventListener(
        'pointermove',
        (ev) => {
          const nx = (ev.clientX / window.innerWidth) * 2 - 1;
          const ny = (ev.clientY / window.innerHeight) * 2 - 1;
          this.targetTiltYDeg = nx * 2.2;
          this.targetTiltXDeg = -ny * 1.6;
          this.lastPointerMoveMs = performance.now();
          this.stageEl.style.setProperty('--ptr-x', `${(50 + nx * 36).toFixed(1)}%`);
          this.stageEl.style.setProperty('--ptr-y', `${(40 + ny * 32).toFixed(1)}%`);
        },
        { passive: true }
      );
    }

    // Pause WebGL/rAF loop when tab is hidden to save battery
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
      const elapsed = nowMs - this.animStartMs;
      const p = Math.min(1, elapsed / this.animDurationMs);

      // Phase 1: Crown pull (0..180ms)
      this.crownPull = easeOutCubic(Math.min(1, elapsed / 175));
      // Phase 2: Lift forward (+Z) peaking midway through the 180° flip
      const flipP = Math.max(0, Math.min(1, (elapsed - 160) / (this.animDurationMs - 160)));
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
      const elapsed = nowMs - this.animStartMs;
      const p = Math.min(1, elapsed / this.animDurationMs);
      const eased = easeReversoClose(p);

      this.angleDeg = this.animFromDeg * (1 - eased);
      this.liftPx = Math.sin(Math.min(1, p) * Math.PI) * 26;
      this.crownPull = Math.max(0, 1 - easeInOutQuart(p));
      this.tiltXDeg = this.tiltXDeg * (1 - eased);

      if (!this.lockSoundFired && p >= 0.88) {
        this.lockSoundFired = true;
        horologyAudio.playReversoLock();
      }
      if (p >= 1) {
        const fromIntro = Math.abs(this.animFromDeg) < 20;
        this.settleFront(fromIntro);
      }
    } else if (this.phase === 'front' && !this.reducedMotion) {
      // Gentle damped micro-tilt that rests back to 0° -> native transform: none after 400ms idle
      const idle = nowMs - this.lastPointerMoveMs > 420;
      const tx = idle ? 0 : this.targetTiltXDeg;
      const ty = idle ? 0 : this.targetTiltYDeg;
      const damp = 1 - Math.exp(-dtSec * 6.5);
      this.tiltXDeg += (tx - this.tiltXDeg) * damp;
      this.tiltYDeg += (ty - this.tiltYDeg) * damp;
      if (idle && Math.abs(this.tiltXDeg) < 0.03 && Math.abs(this.tiltYDeg) < 0.03) {
        this.tiltXDeg = 0;
        this.tiltYDeg = 0;
      }
    }

    // Apply synchronized DOM transform ONLY when in motion or tilted
    const inMotion =
      this.phase === 'opening' ||
      this.phase === 'closing' ||
      this.phase === 'scrubbing' ||
      Math.abs(this.tiltXDeg) > 0.02 ||
      Math.abs(this.tiltYDeg) > 0.02;

    if (inMotion) {
      this.cardEl.style.willChange = 'transform';
      const showBack = this.angleDeg >= 89.5;
      // Rotate cleanly while swapping face visibility at 89.5° behind the 14mm brass edge!
      const domAngleY = showBack ? this.angleDeg - 180 : this.angleDeg;
      const isPortrait = window.matchMedia('(max-width: 680px) and (orientation: portrait), (max-width: 520px)').matches;
      const zPush = this.liftPx - Math.abs(Math.sin((this.angleDeg * Math.PI) / 180)) * (isPortrait ? 85 : 55);
      this.cardEl.style.transform = `translate3d(0, 0, ${zPush.toFixed(1)}px) rotateX(${this.tiltXDeg.toFixed(2)}deg) rotateY(${(domAngleY + this.tiltYDeg).toFixed(2)}deg)`;

      this.frontEl.style.visibility = showBack ? 'hidden' : 'visible';
      this.frontEl.style.opacity = showBack ? '0' : '1';
      this.frontEl.style.pointerEvents = showBack ? 'none' : 'auto';

      this.backEl.style.visibility = showBack ? 'visible' : 'hidden';
      this.backEl.style.opacity = showBack ? '1' : '0';
      this.backEl.style.pointerEvents = showBack ? 'auto' : 'none';
      this.stageEl.dataset.flipped = showBack ? 'true' : 'false';
    } else if (this.cardEl.style.transform !== 'none') {
      this.cardEl.style.transform = 'none';
      this.cardEl.style.willChange = 'auto';
    }

    // Update dynamic crown pull and cast shadow softness
    this.crownEl.style.setProperty('--crown-pull', this.crownPull.toFixed(3));
    const shadowScale = 1 + this.liftPx * 0.0055;
    this.stageEl.style.setProperty('--shadow-scale', shadowScale.toFixed(3));
    this.stageEl.style.setProperty('--edge-flash', Math.abs(Math.sin((this.angleDeg * Math.PI) / 180)).toFixed(3));

    // Synchronize procedural Three.js scene
    if (this.scene && this.scene.isWebGLReady()) {
      this.scene.setFlipAngle((this.angleDeg * Math.PI) / 180);
      this.scene.setLift(this.liftPx);
      this.scene.setTilt((this.tiltXDeg * Math.PI) / 180, (this.tiltYDeg * Math.PI) / 180);
      this.scene.setCrownPull(this.crownPull);
      this.scene.render(nowMs, dtSec);
    }
  }
}
