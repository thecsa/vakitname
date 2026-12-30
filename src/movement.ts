/**
 * VAKİTNAME Cal. 1440 v5.0.0 — Rolex Cal. 4161-Inspired Haute Horlogerie Exhibition Renderer
 * Driven strictly by parametric geometry & 4-phase 18,000 vph kinematics in src/caliber.ts.
 * Fitted uncropped (scale = Math.min(w/720, h/300)) on desktop, tablet, and mobile.
 *
 * Layer stack:
 *   L0   High-contrast rhodium/anthracite perlage mainplate (2× DPR cached) + stepped milled wells + banking pins
 *   L1   Center golden wheel + Sunburst brass barrel drum (visible blued mainspring coil) + 12-leaf steel center pinion
 *   L2   Third golden wheel + 8-leaf steel third pinion
 *   L3   Fourth golden wheel + 8-leaf steel fourth pinion + 15-club-tooth Escape wheel + 7-leaf steel escape pinion
 *   L4   Sculpted Swiss lever pallet fork (maşa: curved twin arms, ruby clamping slots, escape-circle stones, guard dart, curved horns)
 *        & 1:1 Double Roller (safety hollow + ruby impulse pin) + Free-Sprung 4-spoke gold Balance Wheel (8 inner Microstella screws)
 *   L5   5 sculpted openwork chamfered bridges (barrelBridge w/ mainspring aperture, trainBridge, escapeCock, palletBridge, balanceBridge)
 *   L5.5 Upper black-polish keyless works steel (stem y=150.0, Breguet pinion, sliding clutch, 5-spoke skeletonized sunburst Ratchet 48,
 *        sunburst Crown 32, flexing click/cliquet + curved blued spring)
 *   L6   Anti-reflective sapphire crystal bezel & pointer-driven loupe specular sheen
 */

import {
  BRIDGES,
  CALIBER_H,
  CALIBER_PIVOTS,
  CALIBER_W,
  CALIBER_WHEELS,
  ESCAPEMENT_SPEC,
  STEM_AXIS_Y,
  advanceSimTime,
  applyCrownWind,
  computeMeshPhases,
  createInitialWindingState,
  evaluateCaliberState,
  type CadenceMode,
  type CaliberKinematics,
  type Pt,
  type WheelSpec,
  type WindingState
} from './caliber';

interface Palette {
  plateA: string;
  plateB: string;
  perlageOuter: string;
  perlageInner: string;
  recessEdgeHi: string;
  recessEdgeLo: string;
  bridgeHi: string;
  bridgeMid: string;
  bridgeLo: string;
  bridgeDeep: string;
  anglageHi: string;
  anglageLo: string;
  brassHi: string;
  brassMid: string;
  brassLo: string;
  barrelDrumHi: string;
  barrelDrumLo: string;
  steelHi: string;
  steelMid: string;
  steelLo: string;
  steelDark: string;
  rubyCore: string;
  rubyRim: string;
  rubyHi: string;
  bluedHi: string;
  bluedMid: string;
  bluedLo: string;
  hairline: string;
  goldChaton: string;
}

function getPalette(dark: number): Palette {
  const isNight = dark > 0.5;
  if (isNight) {
    // 2700K Night Bench Edition: deep anthracite-black rhodium perlage, warm maillechort bridges, rose-gold train
    return {
      plateA: '#151519',
      plateB: '#0a0a0d',
      perlageOuter: 'rgba(232, 192, 122, 0.09)',
      perlageInner: 'rgba(232, 192, 122, 0.05)',
      recessEdgeHi: 'rgba(232, 192, 122, 0.24)',
      recessEdgeLo: 'rgba(0, 0, 0, 0.65)',
      bridgeHi: '#564d40',
      bridgeMid: '#3b352c',
      bridgeLo: '#27221c',
      bridgeDeep: '#171410',
      anglageHi: 'rgba(246, 212, 146, 0.74)',
      anglageLo: 'rgba(8, 7, 5, 0.8)',
      brassHi: '#f0ca82',
      brassMid: '#be8e48',
      brassLo: '#6b491f',
      barrelDrumHi: '#4f3a20',
      barrelDrumLo: '#19130c',
      steelHi: '#dce2ec',
      steelMid: '#8a93a0',
      steelLo: '#3e444e',
      steelDark: '#1c2026',
      rubyCore: '#e62e5c',
      rubyRim: '#4d0718',
      rubyHi: '#ffa2bf',
      bluedHi: '#7ab0f5',
      bluedMid: '#244f8c',
      bluedLo: '#0b1b33',
      hairline: '#7cb3f8',
      goldChaton: '#dfb664'
    };
  }
  // Daylight North-Light Edition: gunmetal-rhodium perlage plate, luminous silver-rhodium bridges, yellow-gold train
  return {
    plateA: '#333840',
    plateB: '#1f2329',
    perlageOuter: 'rgba(242, 246, 252, 0.145)',
    perlageInner: 'rgba(220, 226, 236, 0.085)',
    recessEdgeHi: 'rgba(242, 246, 252, 0.34)',
    recessEdgeLo: 'rgba(0, 0, 0, 0.56)',
    bridgeHi: '#edf0f4',
    bridgeMid: '#d2d7df',
    bridgeLo: '#aeb6c2',
    bridgeDeep: '#6c7481',
    anglageHi: 'rgba(255, 255, 255, 0.94)',
    anglageLo: 'rgba(26, 30, 38, 0.56)',
    brassHi: '#fbe9a8',
    brassMid: '#d4a644',
    brassLo: '#87601a',
    barrelDrumHi: '#5e4921',
    barrelDrumLo: '#1c160c',
    steelHi: '#f8fafc',
    steelMid: '#b5becb',
    steelLo: '#5a6370',
    steelDark: '#232830',
    rubyCore: '#c81b4a',
    rubyRim: '#420416',
    rubyHi: '#ff99b8',
    bluedHi: '#7cb4f8',
    bluedMid: '#1e4b8a',
    bluedLo: '#091a36',
    hairline: '#3a78d8',
    goldChaton: '#ebc970'
  };
}

export class ExhibitionMovementCanvas {
  private ctx: CanvasRenderingContext2D | null;
  private rafId: number | null = null;
  private running = false;
  private dark = 0;
  private targetDark = 0;
  private reducedMotion = false;
  private w = 640;
  private h = 266;
  private dpr = 1;
  private ptrX = 0.5;
  private ptrY = 0.35;

  // Continuous simulation clock (zero angle jump on cadence switch!)
  private cadence: CadenceMode = 1;
  private simTimeMs = 0;
  private lastFrameMs: number | null = null;

  private winding: WindingState = createInitialWindingState();
  private lastKinematics: CaliberKinematics;
  private readonly meshPhases = computeMeshPhases();

  // Cached offscreen mainplate (L0)
  private plateCache: HTMLCanvasElement | null = null;
  private plateCacheKey = '';

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d');
    this.reducedMotion =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    this.lastKinematics = evaluateCaliberState(0, this.winding);
    this.resize();
  }

  public setCadence(mode: CadenceMode): void {
    if (mode !== 0.25 && mode !== 1 && mode !== 10) return;
    this.cadence = mode;
  }

  public getCadence(): CadenceMode {
    return this.cadence;
  }

  public getSimTimeMs(): number {
    return this.simTimeMs;
  }

  public setTheme(isDark: boolean): void {
    this.targetDark = isDark ? 1 : 0;
    this.dark = this.targetDark;
    this.plateCacheKey = '';
    this.renderFrame();
  }

  public setPointer(nx: number, ny: number): void {
    if (!Number.isFinite(nx) || !Number.isFinite(ny)) return;
    this.ptrX = Math.max(0, Math.min(1, nx));
    this.ptrY = Math.max(0, Math.min(1, ny));
  }

  public windCrown(deltaRad: number): void {
    this.winding = applyCrownWind(this.winding, deltaRad, this.simTimeMs);
    this.lastKinematics = evaluateCaliberState(this.reducedMotion ? 0 : this.simTimeMs, this.winding);
    if (!this.running) this.renderFrame();
  }

  public triggerSettingClutch(): void {
    this.winding = {
      ...this.winding,
      settingClutchPulse: 1.0
    };
  }

  public getBeatPhase(nowMs = this.simTimeMs): CaliberKinematics {
    return evaluateCaliberState(this.reducedMotion ? 0 : nowMs, this.winding);
  }

  public getKinematicsSnapshot(): CaliberKinematics {
    return this.lastKinematics;
  }

  public start(): void {
    if (this.running) return;
    this.running = true;
    this.lastFrameMs = null;
    const loop = (now: number) => {
      if (!this.running) return;
      this.draw(now);
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public stop(): void {
    this.running = false;
    this.lastFrameMs = null;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = Math.max(180, Math.round(rect.width || 640));
    this.h = Math.max(110, Math.round(rect.height || 266));
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    if (this.ctx) {
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }
    this.plateCacheKey = '';
    this.renderFrame();
  }

  private ensurePlateCache(pal: Palette, isNight: boolean): HTMLCanvasElement {
    const key = `${CALIBER_W}x${CALIBER_H}-${isNight ? 'N' : 'D'}`;
    if (this.plateCache && this.plateCacheKey === key) return this.plateCache;

    const c = document.createElement('canvas');
    c.width = CALIBER_W * 2;
    c.height = CALIBER_H * 2;
    const g = c.getContext('2d');
    if (g) {
      g.scale(2, 2);

      // Rich gunmetal-rhodium (Daylight) or anthracite-rhodium (Night) base
      const bg = g.createLinearGradient(0, 0, 0, CALIBER_H);
      bg.addColorStop(0, pal.plateA);
      bg.addColorStop(1, pal.plateB);
      g.fillStyle = bg;
      g.fillRect(0, 0, CALIBER_W, CALIBER_H);

      // Crisp overlapping circular graining (perlage) with luminous highlight arcs
      const rowStep = 13;
      const colStep = 15;
      for (let row = 0, py = 5; py < CALIBER_H + 18; row++, py += rowStep) {
        const offset = (row % 2) * (colStep * 0.5);
        for (let px = -10 + offset; px < CALIBER_W + 20; px += colStep) {
          g.beginPath();
          g.arc(px, py, 9.2, 0, Math.PI * 2);
          g.strokeStyle = pal.perlageOuter;
          g.lineWidth = 0.9;
          g.stroke();

          // Asymmetric top-left specular crescent inside each perlage swirl
          g.beginPath();
          g.arc(px, py, 6.2, -Math.PI * 0.85, Math.PI * 0.12);
          g.strokeStyle = pal.perlageOuter;
          g.lineWidth = 0.7;
          g.stroke();

          g.beginPath();
          g.arc(px, py, 3.6, 0, Math.PI * 2);
          g.strokeStyle = pal.perlageInner;
          g.lineWidth = 0.65;
          g.stroke();
        }
      }

      // Stepped machined circular recesses for Barrel, Center, Escape, and Balance cavities
      const recesses = [
        { x: CALIBER_PIVOTS.balance.x, y: CALIBER_PIVOTS.balance.y, r: ESCAPEMENT_SPEC.balanceWeightedR + 13 },
        { x: CALIBER_PIVOTS.escape.x, y: CALIBER_PIVOTS.escape.y, r: 44 },
        { x: CALIBER_PIVOTS.third.x, y: CALIBER_PIVOTS.third.y, r: 63 },
        { x: CALIBER_PIVOTS.fourth.x, y: CALIBER_PIVOTS.fourth.y, r: 69 },
        { x: CALIBER_PIVOTS.center.x, y: CALIBER_PIVOTS.center.y, r: 70 },
        { x: CALIBER_PIVOTS.barrel.x, y: CALIBER_PIVOTS.barrel.y, r: 84 }
      ];
      for (const rec of recesses) {
        // Outer recessed wall shadow
        const rg = g.createRadialGradient(rec.x, rec.y, rec.r * 0.52, rec.x, rec.y, rec.r);
        rg.addColorStop(0, 'rgba(0, 0, 0, 0.24)');
        rg.addColorStop(0.84, 'rgba(0, 0, 0, 0.44)');
        rg.addColorStop(0.96, 'rgba(0, 0, 0, 0.58)');
        rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
        g.fillStyle = rg;
        g.beginPath();
        g.arc(rec.x, rec.y, rec.r, 0, Math.PI * 2);
        g.fill();

        // Crisp machined silver-rhodium chamfer ring along outer step
        g.strokeStyle = pal.recessEdgeLo;
        g.lineWidth = 2.0;
        g.beginPath();
        g.arc(rec.x, rec.y, rec.r - 1.2, 0, Math.PI * 2);
        g.stroke();

        g.strokeStyle = pal.recessEdgeHi;
        g.lineWidth = 0.85;
        g.beginPath();
        g.arc(rec.x, rec.y, rec.r - 0.6, Math.PI * 0.08, Math.PI * 1.15);
        g.stroke();

        g.strokeStyle = pal.recessEdgeHi;
        g.globalAlpha = 0.55;
        g.lineWidth = 0.65;
        g.beginPath();
        g.arc(rec.x, rec.y, rec.r - 3.6, 0, Math.PI * 2);
        g.stroke();
        g.globalAlpha = 1;
      }

      // Subtle milled slot recess along winding stem axis (y = 150.0)
      g.fillStyle = 'rgba(0, 0, 0, 0.36)';
      g.fillRect(CALIBER_PIVOTS.breguetPinion.x - 16, STEM_AXIS_Y - 12, CALIBER_W - CALIBER_PIVOTS.breguetPinion.x + 20, 24);
      g.strokeStyle = pal.recessEdgeHi;
      g.lineWidth = 0.7;
      g.beginPath();
      g.moveTo(CALIBER_PIVOTS.breguetPinion.x - 16, STEM_AXIS_Y - 12);
      g.lineTo(CALIBER_W, STEM_AXIS_Y - 12);
      g.moveTo(CALIBER_PIVOTS.breguetPinion.x - 16, STEM_AXIS_Y + 12);
      g.lineTo(CALIBER_W, STEM_AXIS_Y + 12);
      g.stroke();
    }

    this.plateCache = c;
    this.plateCacheKey = key;
    return c;
  }

  /**
   * Fixed polished steel banking pins bounding the ±5.5° pallet fork shaft travel.
   */
  private drawBankingPin(ctx: CanvasRenderingContext2D, pt: Pt, pal: Palette): void {
    const pinR = ESCAPEMENT_SPEC.bankingPinRadius;
    ctx.save();
    ctx.translate(pt.x, pt.y);

    // Base recessed shadow
    ctx.beginPath();
    ctx.arc(0.8, 1.2, pinR + 0.75, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
    ctx.fill();

    // Slim brass seating collar
    ctx.beginPath();
    ctx.arc(0, 0, pinR + 0.5, 0, Math.PI * 2);
    ctx.fillStyle = pal.brassMid;
    ctx.fill();
    ctx.strokeStyle = pal.brassLo;
    ctx.lineWidth = 0.45;
    ctx.stroke();

    // Chamfered vertical steel pin matching exact contact radius (1.8 px)
    const pg = ctx.createRadialGradient(-0.55, -0.55, 0.2, 0, 0, pinR);
    pg.addColorStop(0, '#ffffff');
    pg.addColorStop(0.42, pal.steelHi);
    pg.addColorStop(1, pal.steelLo);
    ctx.beginPath();
    ctx.arc(0, 0, pinR, 0, Math.PI * 2);
    ctx.fillStyle = pg;
    ctx.fill();

    ctx.restore();
  }

  private drawBluedScrew(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, slotAngle: number, pal: Palette): void {
    ctx.save();
    ctx.translate(x, y);

    // Countersunk chamfer ring
    ctx.beginPath();
    ctx.arc(0, 0, r + 1.45, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.46)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = 0.45;
    ctx.stroke();

    // Rounded domed blued screw head
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    const g = ctx.createRadialGradient(-r * 0.34, -r * 0.34, 0.3, 0, 0, r);
    g.addColorStop(0, pal.bluedHi);
    g.addColorStop(0.5, pal.bluedMid);
    g.addColorStop(1, pal.bluedLo);
    ctx.fillStyle = g;
    ctx.fill();

    ctx.strokeStyle = 'rgba(220, 238, 255, 0.32)';
    ctx.lineWidth = 0.5;
    ctx.stroke();

    // Machined diametral slot
    ctx.rotate(slotAngle);
    ctx.strokeStyle = 'rgba(3, 8, 18, 0.92)';
    ctx.lineWidth = Math.max(1.2, r * 0.25);
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(-r * 0.92, 0);
    ctx.lineTo(r * 0.92, 0);
    ctx.stroke();

    // Crisp slot bevel glint
    ctx.strokeStyle = 'rgba(190, 220, 255, 0.48)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(-r * 0.82, -r * 0.14);
    ctx.lineTo(r * 0.82, -r * 0.14);
    ctx.stroke();

    ctx.restore();
  }

  private drawRubyChaton(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, pal: Palette, spark = 0): void {
    ctx.save();
    ctx.translate(x, y);
    const chatonPad = Math.abs(r - 6.2) < 0.05 ? 1.2 : 2.0;

    // Countersunk bevel shadow on bridge
    ctx.beginPath();
    ctx.arc(0, 0, r + chatonPad + 0.65, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.fill();

    // 18k gold chaton ring
    ctx.beginPath();
    ctx.arc(0, 0, r + chatonPad, 0, Math.PI * 2);
    const cg = ctx.createLinearGradient(-r, -r, r, r);
    cg.addColorStop(0, pal.brassHi);
    cg.addColorStop(0.5, pal.goldChaton);
    cg.addColorStop(1, pal.brassLo);
    ctx.fillStyle = cg;
    ctx.fill();

    // Deep ruby setting seat
    ctx.beginPath();
    ctx.arc(0, 0, r + 0.45, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(20, 3, 8, 0.72)';
    ctx.fill();

    // Translucent magenta-ruby bearing
    const rg = ctx.createRadialGradient(-r * 0.28, -r * 0.28, r * 0.08, 0, 0, r);
    rg.addColorStop(0, pal.rubyHi);
    rg.addColorStop(0.45, pal.rubyCore);
    rg.addColorStop(1, pal.rubyRim);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = rg;
    ctx.fill();

    // Specular jewel dome catchlight
    ctx.beginPath();
    ctx.arc(-r * 0.26, -r * 0.26, Math.max(0.7, r * 0.22), 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 224, 236, 0.65)';
    ctx.fill();

    if (spark > 0.04) {
      const sg = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 2.2);
      sg.addColorStop(0, `rgba(255, 130, 170, ${(spark * 0.56).toFixed(3)})`);
      sg.addColorStop(1, 'rgba(255, 60, 108, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(0, 0, r * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Polished steel pivot pin centered in jewel hole
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(1.25, r * 0.28), 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = pal.steelLo;
    ctx.lineWidth = 0.4;
    ctx.stroke();

    ctx.restore();
  }

  /**
   * Traces an involute gear perimeter where the CENTER of tooth 0's tip lies STRICTLY at angle 0 (+X),
   * and tooth valley 0 center lies strictly at angle +π / teeth.
   * This guarantees exact sub-pixel meshing with computeMeshPhases() in src/caliber.ts!
   */
  private traceSymmetricGearPath(
    ctx: CanvasRenderingContext2D,
    teeth: number,
    outerR: number,
    rootR: number
  ): void {
    const step = (Math.PI * 2) / teeth;
    const midR = rootR + (outerR - rootR) * 0.54;
    ctx.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a = i * step;
      const aRootL = a - step * 0.34;
      const aMidL = a - step * 0.2;
      const aTipL = a - step * 0.1;
      const aTipR = a + step * 0.1;
      const aMidR = a + step * 0.2;
      const aRootR = a + step * 0.34;

      if (i === 0) ctx.moveTo(Math.cos(aRootL) * rootR, Math.sin(aRootL) * rootR);
      else ctx.lineTo(Math.cos(aRootL) * rootR, Math.sin(aRootL) * rootR);
      ctx.lineTo(Math.cos(aMidL) * midR, Math.sin(aMidL) * midR);
      ctx.lineTo(Math.cos(aTipL) * outerR, Math.sin(aTipL) * outerR);
      ctx.lineTo(Math.cos(aTipR) * outerR, Math.sin(aTipR) * outerR);
      ctx.lineTo(Math.cos(aMidR) * midR, Math.sin(aMidR) * midR);
      ctx.lineTo(Math.cos(aRootR) * rootR, Math.sin(aRootR) * rootR);
    }
    ctx.closePath();
  }

  /**
   * Bright polished steel pinion wheel with tooth-0 tip strictly at local angle 0 (+X)
   * and valley-0 center strictly at +π / pinionTeeth!
   */
  private drawPinion(ctx: CanvasRenderingContext2D, spec: WheelSpec, pinionAngleRad: number, pal: Palette): void {
    if (!spec.pinionTeeth || !spec.pinionOuterR || !spec.pinionRootR) return;
    const pTeeth = spec.pinionTeeth;
    const pOuterR = spec.pinionOuterR;
    const pRootR = spec.pinionRootR;
    const pStep = (Math.PI * 2) / pTeeth;
    const pMidR = pRootR + (pOuterR - pRootR) * 0.56;

    ctx.save();
    ctx.translate(spec.center.x, spec.center.y);
    ctx.rotate(pinionAngleRad);

    // Crisp contact shadow beneath pinion leaves for unmistakable Z-plane separation
    ctx.save();
    ctx.translate(1.2, 1.8);
    ctx.beginPath();
    ctx.arc(0, 0, pOuterR * 0.98, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.54)';
    ctx.fill();
    ctx.restore();

    // Rounded ogival steel pinion leaves centered symmetrically at i * pStep
    ctx.beginPath();
    for (let i = 0; i < pTeeth; i++) {
      const a = i * pStep;
      const aRootL = a - pStep * 0.3;
      const aMidL = a - pStep * 0.18;
      const aTip = a;
      const aMidR = a + pStep * 0.18;
      const aRootR = a + pStep * 0.3;

      if (i === 0) ctx.moveTo(Math.cos(aRootL) * pRootR, Math.sin(aRootL) * pRootR);
      else ctx.lineTo(Math.cos(aRootL) * pRootR, Math.sin(aRootL) * pRootR);
      ctx.lineTo(Math.cos(aMidL) * pMidR, Math.sin(aMidL) * pMidR);
      const midEndX = 0.5 * (Math.cos(aMidL) + Math.cos(aMidR)) * pMidR;
      const midEndY = 0.5 * (Math.sin(aMidL) + Math.sin(aMidR)) * pMidR;
      ctx.quadraticCurveTo(
        2 * Math.cos(aTip) * pOuterR - midEndX,
        2 * Math.sin(aTip) * pOuterR - midEndY,
        Math.cos(aMidR) * pMidR,
        Math.sin(aMidR) * pMidR
      );
      ctx.lineTo(Math.cos(aRootR) * pRootR, Math.sin(aRootR) * pRootR);
    }
    ctx.closePath();

    const pg = ctx.createRadialGradient(-pOuterR * 0.3, -pOuterR * 0.3, 1.0, 0, 0, pOuterR);
    pg.addColorStop(0, '#ffffff');
    pg.addColorStop(0.4, pal.steelHi);
    pg.addColorStop(0.75, pal.steelMid);
    pg.addColorStop(1, pal.steelLo);
    ctx.fillStyle = pg;
    ctx.fill();

    ctx.strokeStyle = 'rgba(20, 24, 30, 0.55)';
    ctx.lineWidth = 0.55;
    ctx.stroke();

    // Inner chamfered steel shoulder ring
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(2.6, pRootR * 0.66), 0, Math.PI * 2);
    ctx.fillStyle = pal.steelDark;
    ctx.fill();
    ctx.strokeStyle = pal.steelHi;
    ctx.lineWidth = 0.6;
    ctx.stroke();

    ctx.restore();
  }

  private drawSpokedWheel(
    ctx: CanvasRenderingContext2D,
    spec: WheelSpec,
    angleRad: number,
    pal: Palette,
    options?: { steel?: boolean; sunburst?: boolean; slenderSpokes?: boolean; strongShadow?: boolean }
  ): void {
    ctx.save();
    ctx.translate(spec.center.x, spec.center.y);
    ctx.rotate(angleRad);

    const { teeth, outerR, rootR, spokes } = spec;
    const innerRim = rootR * (options?.slenderSpokes ? 0.87 : 0.85);
    const hubR = Math.max(10.5, rootR * (options?.steel ? 0.25 : 0.22));
    const spokeHalfOuter = options?.slenderSpokes ? 0.068 : 0.105;
    const spokeHalfInner = options?.slenderSpokes ? 0.135 : 0.165;

    const traceSpokeCutouts = () => {
      if (spokes <= 0) return;
      const gap = (Math.PI * 2) / spokes;
      for (let s = 0; s < spokes; s++) {
        const s0Out = s * gap + spokeHalfOuter;
        const s1Out = (s + 1) * gap - spokeHalfOuter;
        const s0In = s * gap + spokeHalfInner;
        const s1In = (s + 1) * gap - spokeHalfInner;
        ctx.moveTo(Math.cos(s0Out) * innerRim, Math.sin(s0Out) * innerRim);
        ctx.arc(0, 0, innerRim, s0Out, s1Out, false);
        ctx.lineTo(Math.cos(s1In) * hubR, Math.sin(s1In) * hubR);
        ctx.arc(0, 0, hubR, s1In, s0In, true);
        ctx.closePath();
      }
    };

    // Crisp cast contact shadow onto lower plane (stronger for barrel over center wheel!)
    ctx.save();
    if (options?.strongShadow) {
      ctx.translate(2.8, 3.8);
      this.traceSymmetricGearPath(ctx, teeth, outerR * 1.015, rootR * 1.005);
      traceSpokeCutouts();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
      ctx.fill('evenodd');
    } else {
      ctx.translate(1.8, 2.7);
      this.traceSymmetricGearPath(ctx, teeth, outerR * 0.99, rootR * 0.99);
      traceSpokeCutouts();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
      ctx.fill('evenodd');
    }
    ctx.restore();

    // Main toothed rim + tapered spoked cutouts (tooth 0 tip strictly at angle 0!)
    this.traceSymmetricGearPath(ctx, teeth, outerR, rootR);
    traceSpokeCutouts();

    const grad = ctx.createLinearGradient(-outerR, -outerR, outerR, outerR);
    if (options?.steel) {
      grad.addColorStop(0, pal.steelHi);
      grad.addColorStop(0.45, pal.steelMid);
      grad.addColorStop(1, pal.steelLo);
    } else {
      grad.addColorStop(0, pal.brassHi);
      grad.addColorStop(0.48, pal.brassMid);
      grad.addColorStop(1, pal.brassLo);
    }
    ctx.fillStyle = grad;
    ctx.fill('evenodd');

    // Crisp rim bevel strokes
    ctx.strokeStyle = options?.steel ? 'rgba(255, 255, 255, 0.48)' : 'rgba(255, 250, 218, 0.38)';
    ctx.lineWidth = 0.6;
    ctx.stroke();

    // Inner chamfered bevel highlights along entire spoked cutout perimeter (inner rim + spoke edges + hub!)
    if (spokes > 0) {
      ctx.beginPath();
      traceSpokeCutouts();
      ctx.strokeStyle = options?.steel ? 'rgba(14, 18, 24, 0.48)' : 'rgba(62, 40, 10, 0.52)';
      ctx.lineWidth = 1.45;
      ctx.stroke();

      ctx.beginPath();
      traceSpokeCutouts();
      ctx.strokeStyle = options?.steel ? 'rgba(255, 255, 255, 0.56)' : 'rgba(255, 248, 208, 0.54)';
      ctx.lineWidth = 0.55;
      ctx.stroke();
    }

    // Radial sunburst brushing on Ratchet & Crown wheels (clipped to wheel body only so ratchet cutouts stay transparent!)
    if (options?.sunburst) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, rootR * 0.98, 0, Math.PI * 2);
      if (spokes > 0) {
        const gap = (Math.PI * 2) / spokes;
        const spokeHalfOuter = options?.slenderSpokes ? 0.068 : 0.105;
        const spokeHalfInner = options?.slenderSpokes ? 0.135 : 0.165;
        for (let s = 0; s < spokes; s++) {
          const s0Out = s * gap + spokeHalfOuter;
          const s1Out = (s + 1) * gap - spokeHalfOuter;
          const s0In = s * gap + spokeHalfInner;
          const s1In = (s + 1) * gap - spokeHalfInner;
          ctx.moveTo(Math.cos(s0Out) * innerRim, Math.sin(s0Out) * innerRim);
          ctx.arc(0, 0, innerRim, s0Out, s1Out, false);
          ctx.lineTo(Math.cos(s1In) * hubR, Math.sin(s1In) * hubR);
          ctx.arc(0, 0, hubR, s1In, s0In, true);
          ctx.closePath();
        }
      }
      ctx.clip('evenodd');

      const rays = 40;
      for (let k = 0; k < rays; k++) {
        const a = (k * Math.PI * 2) / rays;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * rootR, Math.sin(a) * rootR);
        ctx.strokeStyle = k % 2 === 0 ? 'rgba(255, 255, 255, 0.2)' : 'rgba(0, 0, 0, 0.14)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      ctx.restore();

      // Concentric snailing ring on solid crown wheels
      if (spokes === 0) {
        ctx.beginPath();
        ctx.arc(0, 0, rootR * 0.66, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.2)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  /**
   * 15-club-tooth Swiss Lever Escape Wheel with authentic wider club teeth (~3.2° tip bevel),
   * sturdy tapered stems, crisp forward locking planes, and 3 beveled skeletonized arms.
   * Exact tooth-0 locking corner lies strictly at local angle 0 (+X, r = 38.0).
   */
  private drawClubEscapeWheel(ctx: CanvasRenderingContext2D, spec: WheelSpec, angleRad: number, pal: Palette): void {
    ctx.save();
    ctx.translate(spec.center.x, spec.center.y);
    ctx.rotate(angleRad);

    const teeth = spec.teeth; // 15
    const rOuter = spec.outerR; // 38.0
    const rRoot = spec.rootR; // 25.5
    const step = (Math.PI * 2) / teeth;

    const traceClub = (ox = 0, oy = 0) => {
      ctx.beginPath();
      for (let i = 0; i < teeth; i++) {
        const a = i * step;
        // Authentic wider CW club tooth: sturdy tapered stem, ~3.2° angled club impulse bevel, sharp locking corner at (a, rOuter)
        const pTrailRoot = a - step * 0.38;
        const pTrailNeck = a - step * 0.2;
        const pClubHeel = a - step * 0.135; // 3.24° club width
        const pTip = a;                     // exact locking corner
        const pUndercut = a - step * 0.065; // crisp draw-angle locking plane
        const pFrontRoot = a + step * 0.08;

        if (i === 0) ctx.moveTo(Math.cos(pTrailRoot) * rRoot + ox, Math.sin(pTrailRoot) * rRoot + oy);
        else ctx.lineTo(Math.cos(pTrailRoot) * rRoot + ox, Math.sin(pTrailRoot) * rRoot + oy);
        ctx.lineTo(Math.cos(pTrailNeck) * (rRoot + 5.2) + ox, Math.sin(pTrailNeck) * (rRoot + 5.2) + oy);
        ctx.lineTo(Math.cos(pClubHeel) * (rOuter - 1.25) + ox, Math.sin(pClubHeel) * (rOuter - 1.25) + oy);
        ctx.lineTo(Math.cos(pTip) * rOuter + ox, Math.sin(pTip) * rOuter + oy);
        ctx.lineTo(Math.cos(pUndercut) * (rRoot + 4.8) + ox, Math.sin(pUndercut) * (rRoot + 4.8) + oy);
        ctx.lineTo(Math.cos(pFrontRoot) * rRoot + ox, Math.sin(pFrontRoot) * rRoot + oy);
      }
      ctx.closePath();

      // 3 skeletonized beveled arms
      const gap = (Math.PI * 2) / 3;
      const rIn = rRoot - 3.2;
      const rHub = 8.4;
      for (let s = 0; s < 3; s++) {
        const s0Out = s * gap + 0.095;
        const s1Out = (s + 1) * gap - 0.095;
        const s0In = s * gap + 0.19;
        const s1In = (s + 1) * gap - 0.19;
        ctx.moveTo(Math.cos(s0Out) * rIn + ox, Math.sin(s0Out) * rIn + oy);
        ctx.arc(ox, oy, rIn, s0Out, s1Out, false);
        ctx.lineTo(Math.cos(s1In) * rHub + ox, Math.sin(s1In) * rHub + oy);
        ctx.arc(ox, oy, rHub, s1In, s0In, true);
        ctx.closePath();
      }
    };

    // Cast shadow
    traceClub(1.5, 2.3);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.fill('evenodd');

    // Gold escape wheel fill
    traceClub(0, 0);
    const eg = ctx.createLinearGradient(-rOuter, -rOuter, rOuter, rOuter);
    eg.addColorStop(0, pal.brassHi);
    eg.addColorStop(0.5, pal.brassMid);
    eg.addColorStop(1, pal.brassLo);
    ctx.fillStyle = eg;
    ctx.fill('evenodd');
    ctx.strokeStyle = 'rgba(255, 252, 224, 0.56)';
    ctx.lineWidth = 0.6;
    ctx.stroke();

    // Crisp specular edge highlights across each club impulse bevel
    ctx.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a = i * step;
      const pClubHeel = a - step * 0.135;
      ctx.moveTo(Math.cos(pClubHeel) * (rOuter - 1.25), Math.sin(pClubHeel) * (rOuter - 1.25));
      ctx.lineTo(Math.cos(a) * rOuter, Math.sin(a) * rOuter);
    }
    ctx.strokeStyle = 'rgba(255, 254, 240, 0.78)';
    ctx.lineWidth = 0.65;
    ctx.stroke();

    // Recessed inner bevel ring
    ctx.beginPath();
    ctx.arc(0, 0, rRoot - 2.3, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(72, 46, 10, 0.5)';
    ctx.lineWidth = 0.9;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, rRoot - 3.3, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 246, 204, 0.48)';
    ctx.lineWidth = 0.55;
    ctx.stroke();

    ctx.restore();
  }

  /**
   * Sunburst brass mainspring barrel drum with Geneva-style curved spiral brushing
   * and coiled blued-steel mainspring visibly responding to winding.reserveRatio.
   */
  private drawBarrelDrum(ctx: CanvasRenderingContext2D, spec: WheelSpec, angleRad: number, reserve: number, pal: Palette): void {
    this.drawSpokedWheel(ctx, spec, angleRad, pal, { strongShadow: true });
    ctx.save();
    ctx.translate(spec.center.x, spec.center.y);
    ctx.rotate(angleRad);

    const drumR = spec.rootR * 0.92;
    ctx.beginPath();
    ctx.arc(0, 0, drumR, 0, Math.PI * 2);
    const dg = ctx.createRadialGradient(-14, -14, 10, 0, 0, drumR);
    dg.addColorStop(0, pal.barrelDrumHi);
    dg.addColorStop(0.76, pal.barrelDrumLo);
    dg.addColorStop(1, '#120e09');
    ctx.fillStyle = dg;
    ctx.fill();

    // Curved Geneva-style spiral sunburst rays on barrel perimeter
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, drumR, 0, Math.PI * 2);
    ctx.clip();
    const spiralRays = 28;
    for (let k = 0; k < spiralRays; k++) {
      const a0 = (k * Math.PI * 2) / spiralRays;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a0) * 14, Math.sin(a0) * 14);
      ctx.quadraticCurveTo(
        Math.cos(a0 + 0.42) * (drumR * 0.58),
        Math.sin(a0 + 0.42) * (drumR * 0.58),
        Math.cos(a0 + 0.22) * drumR,
        Math.sin(a0 + 0.22) * drumR
      );
      ctx.strokeStyle = k % 2 === 0 ? 'rgba(255, 224, 148, 0.14)' : 'rgba(0, 0, 0, 0.16)';
      ctx.lineWidth = 2.0;
      ctx.stroke();
    }
    ctx.restore();

    // Crisp recessed drum lip bevel
    ctx.beginPath();
    ctx.arc(0, 0, drumR, 0, Math.PI * 2);
    ctx.strokeStyle = pal.brassMid;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Coiled blued-steel mainspring (tension responds dynamically to reserveRatio!)
    const turns = 4.6 + reserve * 2.6;
    const steps = 135;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const a = u * turns * Math.PI * 2;
      const r = 13 + u * (drumR - 17) * (0.86 + 0.14 * (1 - reserve));
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.lineWidth = 3.1;
    ctx.stroke();
    ctx.strokeStyle = pal.bluedMid;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.strokeStyle = pal.bluedHi;
    ctx.lineWidth = 0.75;
    ctx.stroke();

    ctx.restore();
  }

  /**
   * Sculpted Swiss Lever Pallet Fork (Maşa):
   * - Tapered mirror-beveled steel shaft reaching leftward to lForkTip (78.59)
   * - Curved precision fork horns cradling the 1:1 ruby impulse pin at ±26°
   * - Fine tapered guard pin (dart) pointing to -lDart (78.03, exact 0.80 px clearance!)
   * - Sculpted twin curved anchor arms sweeping directly to entryStoneLocal & exitStoneLocal
   * - Machined ruby jewel clamping slots framing both escape-circle stones (r = 38.0!)
   */
  private drawSwissLeverPalletFork(ctx: CanvasRenderingContext2D, kin: CaliberKinematics, pal: Palette): void {
    const p = CALIBER_PIVOTS.pallet;
    const lTip = ESCAPEMENT_SPEC.lForkTip; // 78.59
    const lDart = ESCAPEMENT_SPEC.lDart; // 78.03
    const entry = ESCAPEMENT_SPEC.entryStoneLocal;
    const exit = ESCAPEMENT_SPEC.exitStoneLocal;

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(kin.palletAngleRad);

    const steelGrad = ctx.createLinearGradient(0, -18, 0, 18);
    steelGrad.addColorStop(0, pal.steelHi);
    steelGrad.addColorStop(0.45, pal.steelMid);
    steelGrad.addColorStop(1, pal.steelLo);

    const bankHalfW = ESCAPEMENT_SPEC.forkShaftHalfW; // 3.2 px — kisses cylindrical banking pins at ±5.5°!
    const drawForkBody = (c: CanvasRenderingContext2D, ox = 0, oy = 0) => {
      // Sculpted hub + parallel banking-contact flanks (±3.2 across x = -12..-28) + tapered lever shaft + curved fork horns
      c.beginPath();
      c.moveTo(4.0 + ox, -3.6 + oy);
      c.lineTo(-9 + ox, -3.8 + oy);
      c.lineTo(-12 + ox, -bankHalfW + oy);
      c.lineTo(-28 + ox, -bankHalfW + oy);
      c.quadraticCurveTo(-41 + ox, -2.0 + oy, -54 + ox, -1.7 + oy);
      c.lineTo(-lTip + 14.5 + ox, -1.8 + oy);
      // Upper curved fork horn cradling impulse pin
      c.quadraticCurveTo(-lTip + 9 + ox, -4.4 + oy, -lTip + 0.8 + ox, -7.8 + oy);
      c.quadraticCurveTo(-lTip - 0.6 + ox, -7.0 + oy, -lTip + 1.6 + ox, -5.6 + oy);
      c.quadraticCurveTo(-lTip + 7.2 + ox, -2.6 + oy, -lTip + 10.6 + ox, -1.5 + oy);
      // Inner horn concavity slot
      c.lineTo(-lTip + 11.4 + ox, 0 + oy);
      c.lineTo(-lTip + 10.6 + ox, 1.5 + oy);
      // Lower curved fork horn
      c.quadraticCurveTo(-lTip + 7.2 + ox, 2.6 + oy, -lTip + 1.6 + ox, 5.6 + oy);
      c.quadraticCurveTo(-lTip - 0.6 + ox, 7.0 + oy, -lTip + 0.8 + ox, 7.8 + oy);
      c.quadraticCurveTo(-lTip + 9 + ox, 4.4 + oy, -lTip + 14.5 + ox, 1.8 + oy);
      c.lineTo(-54 + ox, 1.7 + oy);
      c.quadraticCurveTo(-41 + ox, 2.0 + oy, -28 + ox, bankHalfW + oy);
      c.lineTo(-12 + ox, bankHalfW + oy);
      c.lineTo(-9 + ox, 3.8 + oy);
      c.lineTo(4.0 + ox, 3.6 + oy);
      c.closePath();
    };

    const drawAnchorArm = (c: CanvasRenderingContext2D, stone: Pt, signY: 1 | -1, ox = 0, oy = 0) => {
      // Curved twin anchor arm sweeping smoothly from hub directly to exact ruby stone center
      const len = Math.hypot(stone.x, stone.y);
      const ang = Math.atan2(stone.y, stone.x);
      c.save();
      c.translate(ox, oy);
      c.rotate(ang);
      c.beginPath();
      c.moveTo(0, -signY * 2.1);
      c.quadraticCurveTo(len * 0.48, -signY * 7.6, len - 2.6, -signY * 2.6);
      // Clamping slot framing the ruby stone
      c.lineTo(len + 1.8, -signY * 2.2);
      c.lineTo(len + 2.0, -signY * 0.9);
      c.lineTo(len - 2.2, -signY * 0.9);
      c.lineTo(len - 2.2, signY * 1.4);
      c.lineTo(len + 1.4, signY * 1.4);
      c.lineTo(len + 1.0, signY * 2.8);
      c.lineTo(len - 3.6, signY * 2.6);
      c.quadraticCurveTo(len * 0.46, -signY * 2.2, 0, signY * 2.8);
      c.closePath();
      c.fill();
      if (ox === 0 && oy === 0) c.stroke();
      c.restore();
    };

    // Soft drop shadow beneath entire fork assembly
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
    drawForkBody(ctx, 1.3, 2.0);
    ctx.fill();
    drawAnchorArm(ctx, entry, -1, 1.3, 2.0);
    drawAnchorArm(ctx, exit, 1, 1.3, 2.0);
    ctx.restore();

    // Sculpted anchor arms with mirror bevel outlines
    ctx.fillStyle = steelGrad;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
    ctx.lineWidth = 0.5;
    drawAnchorArm(ctx, entry, -1);
    drawAnchorArm(ctx, exit, 1);

    // Pallet fork body
    drawForkBody(ctx);
    ctx.fillStyle = steelGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
    ctx.lineWidth = 0.5;
    ctx.stroke();

    // Polished dark-steel center spine specular ridge along shaft
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.lineTo(-lTip + 14, 0);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)';
    ctx.lineWidth = 0.7;
    ctx.stroke();

    // Delicate mirror-steel rim highlight along the inner concave curve of both fork horns
    ctx.beginPath();
    ctx.moveTo(-lTip + 1.6, -5.6);
    ctx.quadraticCurveTo(-lTip + 7.2, -2.6, -lTip + 10.6, -1.5);
    ctx.lineTo(-lTip + 11.4, 0);
    ctx.lineTo(-lTip + 10.6, 1.5);
    ctx.quadraticCurveTo(-lTip + 7.2, 2.6, -lTip + 1.6, 5.6);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.86)';
    ctx.lineWidth = 0.68;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Fine tapered guard pin (dart) in gleaming gold/steel pointing to exact -lDart (0.80 px clearance!)
    ctx.beginPath();
    ctx.moveTo(-lTip + 12.2, -0.75);
    ctx.lineTo(-lDart, 0);
    ctx.lineTo(-lTip + 12.2, 0.75);
    ctx.closePath();
    ctx.fillStyle = pal.brassHi;
    ctx.fill();
    ctx.strokeStyle = pal.brassLo;
    ctx.lineWidth = 0.35;
    ctx.stroke();

    // Translucent magenta-ruby pallet stones seated STRICTLY at entryStoneLocal & exitStoneLocal (r = 38.0!)
    const drawPalletStone = (stone: Pt, isEntry: boolean, spark: number) => {
      const escRest = {
        x: CALIBER_PIVOTS.escape.x - p.x,
        y: CALIBER_PIVOTS.escape.y - p.y
      };
      // Inward radial orientation toward escape wheel center so impulse plane & locking corner face the CW club teeth
      const radAng = Math.atan2(escRest.y - stone.y, escRest.x - stone.x);
      const tangAng = radAng + (isEntry ? 0.28 : -0.28);

      ctx.save();
      ctx.translate(stone.x, stone.y);
      ctx.rotate(tangAng);

      // Subtle impulse glint ONLY when rubySpark > 0.04
      if (spark > 0.04) {
        const gg = ctx.createRadialGradient(0, 0, 0.4, 0, 0, 8.8);
        gg.addColorStop(0, `rgba(255, 134, 178, ${(spark * 0.82).toFixed(3)})`);
        gg.addColorStop(0.55, `rgba(232, 48, 102, ${(spark * 0.34).toFixed(3)})`);
        gg.addColorStop(1, 'rgba(232, 48, 102, 0)');
        ctx.fillStyle = gg;
        ctx.beginPath();
        ctx.arc(0, 0, 8.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Synthetic ruby prism with distinct locking face & angled impulse plane
      ctx.beginPath();
      ctx.moveTo(-3.4, -1.55);
      ctx.lineTo(2.4, -1.55);
      ctx.lineTo(3.8, -0.15); // angled impulse plane
      ctx.lineTo(2.9, 1.55);  // locking corner
      ctx.lineTo(-3.4, 1.55);
      ctx.closePath();

      const sg = ctx.createLinearGradient(-3, -1.5, 3, 1.5);
      sg.addColorStop(0, pal.rubyHi);
      sg.addColorStop(0.45, pal.rubyCore);
      sg.addColorStop(1, pal.rubyRim);
      ctx.fillStyle = sg;
      ctx.fill();

      ctx.strokeStyle = pal.rubyHi;
      ctx.lineWidth = 0.52;
      ctx.stroke();

      // Highlight bevel on impulse plane
      ctx.beginPath();
      ctx.moveTo(2.2, -1.35);
      ctx.lineTo(3.55, -0.15);
      ctx.lineTo(2.8, 1.25);
      ctx.strokeStyle = 'rgba(255, 232, 242, 0.82)';
      ctx.lineWidth = 0.65;
      ctx.stroke();

      ctx.restore();
    };

    drawPalletStone(entry, true, kin.rubySpark);
    drawPalletStone(exit, false, kin.rubySpark * 0.78);

    ctx.restore();
  }

  /**
   * 1:1 Double Roller & Free-Sprung Balance Assembly (Rolex Cal. 4161 style):
   * - Safety roller (r = 10.67) rotating strictly 1:1 with kin.rollerAngleRad,
   *   carrying a machined crescent passing hollow centered at local angle 0 (+X).
   * - Concentric impulse roller (r = 14.5) rotating strictly 1:1 with kin.rollerAngleRad,
   *   carrying the crescent magenta-ruby impulse pin at local (rImp = 16.42, 0).
   * - Breathing blued Parachrom-style overcoil hairspring with outer Breguet terminal curve & brass stud.
   * - 4-spoke chamfered gold balance wheel (R = 62.0) with 8 inward-facing Microstella regulating screws!
   */
  private drawBalanceAssembly(ctx: CanvasRenderingContext2D, kin: CaliberKinematics, pal: Palette): void {
    const b = CALIBER_PIVOTS.balance;
    const rBal = ESCAPEMENT_SPEC.balanceR; // 62.0
    const rSafe = ESCAPEMENT_SPEC.rSafety; // 10.67
    const rImpRoller = 14.5;
    const rImpPin = ESCAPEMENT_SPEC.rImp; // 16.42

    ctx.save();
    ctx.translate(b.x, b.y);

    // 1. 1:1 Double Roller Assembly (Impulse Roller underneath + Safety Roller w/ crescent hollow on top)
    ctx.save();
    ctx.rotate(kin.rollerAngleRad);

    // Impulse roller shadow
    ctx.beginPath();
    ctx.arc(0.9, 1.3, rImpRoller, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.fill();

    // Impulse roller disc (r = 14.5)
    ctx.beginPath();
    ctx.arc(0, 0, rImpRoller, 0, Math.PI * 2);
    const irg = ctx.createRadialGradient(-3.5, -3.5, 1.2, 0, 0, rImpRoller);
    irg.addColorStop(0, pal.steelHi);
    irg.addColorStop(0.55, pal.steelMid);
    irg.addColorStop(1, pal.steelDark);
    ctx.fillStyle = irg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.lineWidth = 0.6;
    ctx.stroke();

    // Impulse pin mounting boss reaching from roller rim out to rImpPin = 16.42
    ctx.beginPath();
    ctx.moveTo(rImpRoller - 2.6, -2.5);
    ctx.lineTo(rImpPin + 1.8, -1.7);
    ctx.lineTo(rImpPin + 1.8, 1.7);
    ctx.lineTo(rImpRoller - 2.6, 2.5);
    ctx.closePath();
    ctx.fillStyle = pal.brassMid;
    ctx.fill();

    // Bright synthetic ruby crescent impulse pin strictly at (rImp = 16.42, 0)
    if (kin.rubySpark > 0.04) {
      const ig = ctx.createRadialGradient(rImpPin, 0, 0.4, rImpPin, 0, 7.2);
      ig.addColorStop(0, `rgba(255, 134, 178, ${(kin.rubySpark * 0.72).toFixed(3)})`);
      ig.addColorStop(1, 'rgba(255, 64, 108, 0)');
      ctx.fillStyle = ig;
      ctx.beginPath();
      ctx.arc(rImpPin, 0, 7.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(rImpPin, 0, 2.05, -Math.PI * 0.45, Math.PI * 0.45, false);
    ctx.closePath();
    ctx.fillStyle = pal.rubyCore;
    ctx.fill();
    ctx.strokeStyle = pal.rubyHi;
    ctx.lineWidth = 0.65;
    ctx.stroke();

    // Safety roller (r = 10.67) with machined crescent passing hollow facing local angle 0 (+X)!
    ctx.beginPath();
    const hollowHalf = 0.36; // ~20.6° arc crescent
    ctx.arc(0, 0, rSafe, hollowHalf, Math.PI * 2 - hollowHalf, false);
    ctx.quadraticCurveTo(rSafe * 0.56, 0, Math.cos(hollowHalf) * rSafe, Math.sin(hollowHalf) * rSafe);
    ctx.closePath();
    const srg = ctx.createRadialGradient(-2.8, -2.8, 0.8, 0, 0, rSafe);
    srg.addColorStop(0, '#ffffff');
    srg.addColorStop(0.5, pal.steelHi);
    srg.addColorStop(1, pal.steelLo);
    ctx.fillStyle = srg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(20, 24, 30, 0.55)';
    ctx.lineWidth = 0.55;
    ctx.stroke();

    ctx.restore();

    // 2. Breathing Blued Parachrom-Style Overcoil Hairspring
    // Archimedean spiral terminates cleanly at endA = -2.62 rad (rMax = outerH) so the outward
    // tangential cubic Bézier Breguet overcoil sweeps strictly outside rMax into the stationary brass stud!
    const turns = 5.4;
    const steps = 180;
    const innerH = 8.4;
    const outerH = rBal * 0.66; // 40.92
    const endA = -2.62;
    const startA = endA - turns * Math.PI * 2;
    const studA = -1.95;
    const rStud = outerH + 7.0; // 47.92
    const studX = Math.cos(studA) * rStud;
    const studY = Math.sin(studA) * rStud;

    const drda = (outerH - innerH) / (turns * Math.PI * 2);
    const txRaw = drda * Math.cos(endA) - outerH * Math.sin(endA);
    const tyRaw = drda * Math.sin(endA) + outerH * Math.cos(endA);
    const tLen = Math.hypot(txRaw, tyRaw) || 1;
    const tux = txRaw / tLen;
    const tuy = tyRaw / tLen;
    const stx = -Math.sin(studA) * 0.94 + Math.cos(studA) * 0.34;
    const sty = Math.cos(studA) * 0.94 + Math.sin(studA) * 0.34;

    const sH = kin.hairspringScale;
    const endX = Math.cos(endA) * outerH * sH;
    const endY = Math.sin(endA) * outerH * sH;
    const cp1x = endX + tux * 12;
    const cp1y = endY + tuy * 12;
    const cp2x = studX - stx * 13;
    const cp2y = studY - sty * 13;

    const traceHairspring = () => {
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const a = startA + u * (endA - startA);
        const r = (innerH + u * (outerH - innerH)) * sH;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, studX, studY);
    };

    traceHairspring();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.lineWidth = 2.05;
    ctx.stroke();

    traceHairspring();
    ctx.strokeStyle = pal.hairline;
    ctx.lineWidth = 1.22;
    ctx.stroke();

    // Specular highlight along outer Breguet overcoil terminal curve
    ctx.beginPath();
    ctx.moveTo(endX, endY);
    ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, studX, studY);
    ctx.strokeStyle = pal.bluedHi;
    ctx.lineWidth = 1.28;
    ctx.stroke();

    // Stationary brass hairspring stud (piton) mounted outside rMax in top-left cavity
    ctx.beginPath();
    ctx.arc(studX, studY, 2.75, 0, Math.PI * 2);
    ctx.fillStyle = pal.brassHi;
    ctx.fill();
    ctx.strokeStyle = pal.brassLo;
    ctx.lineWidth = 0.55;
    ctx.stroke();

    // 3. Free-Sprung 4-Spoke Gold Balance Wheel (Rolex Cal. 4161 Glucydur/Microstella style!)
    ctx.save();
    ctx.rotate(kin.balanceAngleRad);

    // Dynamic rim cast shadow
    ctx.beginPath();
    ctx.arc(1.8, 2.8, rBal, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.lineWidth = 5.8;
    ctx.stroke();

    // 4 slender chamfered tapered spokes (at 45° offset so horizontal 0° stays crisp and airy!)
    for (let s = 0; s < 4; s++) {
      ctx.save();
      ctx.rotate(s * (Math.PI / 2) + Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(9.0, -2.5);
      ctx.lineTo(rBal - 2.6, -1.55);
      ctx.lineTo(rBal - 2.6, 1.55);
      ctx.lineTo(9.0, 2.5);
      ctx.closePath();
      const spg = ctx.createLinearGradient(0, -2.5, 0, 2.5);
      spg.addColorStop(0, pal.brassHi);
      spg.addColorStop(0.5, pal.brassMid);
      spg.addColorStop(1, pal.brassLo);
      ctx.fillStyle = spg;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 250, 224, 0.38)';
      ctx.lineWidth = 0.45;
      ctx.stroke();
      ctx.restore();
    }

    // Balance rim specular gold gradient
    const rg = ctx.createLinearGradient(-rBal, -rBal, rBal, rBal);
    rg.addColorStop(0, pal.brassHi);
    rg.addColorStop(0.42, pal.brassMid);
    rg.addColorStop(0.75, pal.brassHi);
    rg.addColorStop(1, pal.brassLo);
    ctx.beginPath();
    ctx.arc(0, 0, rBal, 0, Math.PI * 2);
    ctx.strokeStyle = rg;
    ctx.lineWidth = 5.2;
    ctx.stroke();

    // Outer & inner rim bevel crispness
    ctx.beginPath();
    ctx.arc(0, 0, rBal + 2.6, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 252, 228, 0.45)';
    ctx.lineWidth = 0.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, rBal - 2.6, 0, Math.PI * 2);
    ctx.strokeStyle = pal.brassLo;
    ctx.lineWidth = 0.75;
    ctx.stroke();

    // 8 inward-facing Microstella regulating screws on inner rim bevel (R ≈ 57.2)
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI * 2) / 8;
      const mx = Math.cos(a) * 57.2;
      const my = Math.sin(a) * 57.2;
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.arc(0, 0, 2.25, 0, Math.PI * 2);
      ctx.fillStyle = pal.brassHi;
      ctx.fill();
      ctx.strokeStyle = pal.brassLo;
      ctx.lineWidth = 0.45;
      ctx.stroke();
      // Tiny Microstella star/nut slot mark
      ctx.strokeStyle = 'rgba(72, 48, 12, 0.78)';
      ctx.lineWidth = 0.55;
      ctx.beginPath();
      ctx.moveTo(-1.2, 0);
      ctx.lineTo(1.2, 0);
      ctx.moveTo(0, -1.2);
      ctx.lineTo(0, 1.2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
    ctx.restore();
  }

  /**
   * Chamfered haute-horlogerie openwork bridge with clipped Côtes de Genève stripes,
   * optional evenodd circular mainspring aperture, genuine 45° mirror bevel anglage,
   * 18k gold chatons, magenta-ruby bearings, compact Paraflex/Incabloc shock spring, and blued screws.
   */
  private drawBridge(
    ctx: CanvasRenderingContext2D,
    poly: readonly Pt[],
    pal: Palette,
    options: {
      jewels: readonly { readonly x: number; readonly y: number; readonly r: number }[];
      screws: readonly { readonly x: number; readonly y: number; readonly r: number; readonly angle: number }[];
      aperture?: { readonly x: number; readonly y: number; readonly r: number };
      skipJewelAt?: Pt;
      spark?: number;
      shockSpring?: Pt;
      cornerR?: number;
    }
  ): void {
    const cornerR = options.cornerR ?? 11;
    const ap = options.aperture;

    const traceOuter = (c: CanvasRenderingContext2D, ox = 0, oy = 0) => {
      const n = poly.length;
      c.beginPath();
      for (let i = 0; i < n; i++) {
        const curr = poly[i];
        const next = poly[(i + 1) % n];
        const prev = poly[(i - 1 + n) % n];
        const v1x = prev.x - curr.x;
        const v1y = prev.y - curr.y;
        const v2x = next.x - curr.x;
        const v2y = next.y - curr.y;
        const l1 = Math.hypot(v1x, v1y) || 1;
        const l2 = Math.hypot(v2x, v2y) || 1;
        const rad = Math.min(cornerR, l1 * 0.28, l2 * 0.28);
        const ax = curr.x + (v1x / l1) * rad + ox;
        const ay = curr.y + (v1y / l1) * rad + oy;
        const bx = curr.x + (v2x / l2) * rad + ox;
        const by = curr.y + (v2y / l2) * rad + oy;
        if (i === 0) c.moveTo(ax, ay);
        else c.lineTo(ax, ay);
        c.quadraticCurveTo(curr.x + ox, curr.y + oy, bx, by);
      }
      c.closePath();
    };

    const traceBridgeShape = (c: CanvasRenderingContext2D, ox = 0, oy = 0) => {
      traceOuter(c, ox, oy);
      if (ap) {
        c.moveTo(ap.x + ap.r + ox, ap.y + oy);
        c.arc(ap.x + ox, ap.y + oy, ap.r, 0, Math.PI * 2, true);
        c.closePath();
      }
    };

    // 1. Grounded cast shadow & milled bridge wall thickness
    ctx.save();
    traceBridgeShape(ctx, 2.8, 4.6);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.fill('evenodd');
    traceBridgeShape(ctx, 0, 1.9);
    ctx.fillStyle = pal.bridgeDeep;
    ctx.fill('evenodd');
    ctx.restore();

    // 2. Clipped Côtes de Genève brushed stripes + subtle pointer-swept sheen
    ctx.save();
    traceBridgeShape(ctx);
    ctx.clip('evenodd');

    const stripeW = 19;
    const shift = (this.ptrX - 0.5) * 12;
    for (let sx = -stripeW * 2; sx < CALIBER_W + stripeW * 2; sx += stripeW) {
      const sg = ctx.createLinearGradient(sx + shift, 0, sx + stripeW + shift, 0);
      sg.addColorStop(0, pal.bridgeLo);
      sg.addColorStop(0.32, pal.bridgeHi);
      sg.addColorStop(0.68, pal.bridgeMid);
      sg.addColorStop(1, pal.bridgeDeep);
      ctx.fillStyle = sg;
      ctx.fillRect(sx, 0, stripeW + 1, CALIBER_H);
    }

    const sweep = ctx.createRadialGradient(
      this.ptrX * CALIBER_W,
      this.ptrY * CALIBER_H,
      16,
      this.ptrX * CALIBER_W,
      this.ptrY * CALIBER_H,
      240
    );
    sweep.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
    sweep.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sweep;
    ctx.fillRect(0, 0, CALIBER_W, CALIBER_H);

    ctx.restore();

    // 3. Genuine 45° hand-beveled mirror anglage (dark undercut wall + gleaming catchlight rim)
    ctx.save();
    traceBridgeShape(ctx);
    ctx.strokeStyle = pal.anglageLo;
    ctx.lineWidth = 2.8;
    ctx.stroke();

    traceBridgeShape(ctx);
    ctx.strokeStyle = pal.anglageHi;
    ctx.lineWidth = 1.15;
    ctx.stroke();
    ctx.restore();

    // Inner chamfered bevel ring specifically around barrel mainspring aperture
    if (ap) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(ap.x, ap.y, ap.r + 1.8, 0, Math.PI * 2);
      ctx.strokeStyle = pal.anglageHi;
      ctx.lineWidth = 0.85;
      ctx.stroke();
      ctx.restore();
    }

    // 4. 18k gold chatons & magenta-ruby bearings (skip floating aperture center jewel — mounted in ratchet hub in L5.5!)
    for (const j of options.jewels) {
      if (options.skipJewelAt && Math.hypot(j.x - options.skipJewelAt.x, j.y - options.skipJewelAt.y) < 1.0) {
        continue;
      }
      this.drawRubyChaton(ctx, j.x, j.y, j.r, pal, options.spark ?? 0);
    }

    // 5. Compact Paraflex/Incabloc gold lyre shock spring atop free-sprung balance bridge boss
    if (options.shockSpring) {
      const bc = options.shockSpring;
      ctx.save();
      ctx.translate(bc.x, bc.y);
      ctx.strokeStyle = pal.brassHi;
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.arc(0, 0, 7.1, -2.1, 2.1);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-2.6, -6.2);
      ctx.quadraticCurveTo(0, -8.2, 2.6, -6.2);
      ctx.moveTo(-2.6, 6.2);
      ctx.quadraticCurveTo(0, 8.2, 2.6, 6.2);
      ctx.stroke();
      ctx.restore();
    }

    // 6. Thermally blued slotted mounting screws
    for (const sc of options.screws) {
      this.drawBluedScrew(ctx, sc.x, sc.y, sc.r, sc.angle, pal);
    }
  }

  /**
   * L5.5: Upper black-polish keyless works steel:
   * - Horizontal winding stem along exact STEM_AXIS_Y = 150.0
   * - Breguet pinion at CALIBER_PIVOTS.breguetPinion & sliding clutch at CALIBER_PIVOTS.slidingClutch
   * - 5-spoke skeletonized sunburst steel Ratchet Wheel (48T) exposing coiled blued mainspring beneath
   * - Sunburst brushed steel Crown Wheel (32T) tangent strictly at y = 150.0
   * - Flexing click (cliquet) + curved blued click spring engaging ratchet teeth cleanly
   * - Jewel chaton + hollow center retaining screw grounded on the ratchet wheel hub!
   */
  private drawKeylessWorks(ctx: CanvasRenderingContext2D, kin: CaliberKinematics, pal: Palette): void {
    const crown = CALIBER_PIVOTS.crown;
    const ratchet = CALIBER_PIVOTS.barrel;
    const clutch = CALIBER_PIVOTS.slidingClutch;
    const breguet = CALIBER_PIVOTS.breguetPinion;
    const clutchShift = kin.settingClutchPulse * -6.0;

    // 1. Horizontal winding stem along exact y = 150.0
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(breguet.x - 10, STEM_AXIS_Y - 3.2, CALIBER_W - breguet.x + 14, 9.6);

    const stemGrad = ctx.createLinearGradient(0, STEM_AXIS_Y - 3.8, 0, STEM_AXIS_Y + 3.8);
    stemGrad.addColorStop(0, pal.steelHi);
    stemGrad.addColorStop(0.5, pal.steelMid);
    stemGrad.addColorStop(1, pal.steelLo);
    ctx.fillStyle = stemGrad;
    ctx.fillRect(breguet.x - 8, STEM_AXIS_Y - 3.6, CALIBER_W - breguet.x + 12, 7.2);

    // Breguet pinion at crown wheel bottom tangent (y = 150.0)
    ctx.fillStyle = pal.steelHi;
    ctx.fillRect(breguet.x - 6, STEM_AXIS_Y - 8, 12, 16);
    ctx.strokeStyle = pal.steelDark;
    ctx.lineWidth = 0.9;
    for (let tx = -4; tx <= 4; tx += 2.6) {
      ctx.beginPath();
      ctx.moveTo(breguet.x + tx, STEM_AXIS_Y - 8);
      ctx.lineTo(breguet.x + tx, STEM_AXIS_Y + 8);
      ctx.stroke();
    }

    // Sliding clutch collar at x = 688
    ctx.fillStyle = stemGrad;
    ctx.fillRect(clutch.x - 9 + clutchShift, STEM_AXIS_Y - 10, 18, 20);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.52)';
    ctx.lineWidth = 0.95;
    ctx.strokeRect(clutch.x - 9 + clutchShift, STEM_AXIS_Y - 10, 18, 20);
    ctx.beginPath();
    ctx.moveTo(clutch.x - 4 + clutchShift, STEM_AXIS_Y - 10);
    ctx.lineTo(clutch.x - 4 + clutchShift, STEM_AXIS_Y + 10);
    ctx.moveTo(clutch.x + 4 + clutchShift, STEM_AXIS_Y - 10);
    ctx.lineTo(clutch.x + 4 + clutchShift, STEM_AXIS_Y + 10);
    ctx.stroke();
    ctx.restore();

    // 2. 5-spoke skeletonized sunburst steel Ratchet Wheel (48T, tooth 0 tip at local angle 0!)
    this.drawSpokedWheel(
      ctx,
      CALIBER_WHEELS.ratchet,
      kin.ratchetAngleRad + this.meshPhases.ratchet.wheelPhase,
      pal,
      { steel: true, sunburst: true, slenderSpokes: true }
    );

    // 3. Sunburst brushed steel Crown Wheel (32T, exact bottom tangent y = 150.0, tooth 0 tip at local angle 0!)
    this.drawSpokedWheel(
      ctx,
      CALIBER_WHEELS.crown,
      kin.crownAngleRad + this.meshPhases.crown.wheelPhase,
      pal,
      { steel: true, sunburst: true }
    );

    // 4. Grounded jewel chaton & center retaining screw on Ratchet hub (hosts barrelBridge.jewels[0] cleanly!)
    this.drawRubyChaton(ctx, ratchet.x, ratchet.y, 7.6, pal, 0);
    this.drawBluedScrew(ctx, ratchet.x, ratchet.y, 4.4, kin.ratchetAngleRad + 0.45, pal);

    // Crown wheel center retaining screw
    this.drawBluedScrew(ctx, crown.x, crown.y, 7.2, kin.crownAngleRad - 0.32, pal);

    // 5. Sleek Tangential Click (Cliquet) & curved blued spring engaging exact 12 o'clock ratchet tooth valley
    const rSpec = CALIBER_WHEELS.ratchet;
    const rPhase = this.meshPhases.ratchet.wheelPhase;
    const rStep = (Math.PI * 2) / rSpec.teeth;
    const clickPivotX = -16;
    const clickPivotY = -62;
    // Target exact tooth valley near 270° (12 o'clock)
    const targetAng = -Math.PI * 0.495;
    const valleyIdx = Math.round((targetAng - rPhase) / rStep - 0.5);
    const valleyAng = rPhase + (valleyIdx + 0.5) * rStep;
    const vLocalX = Math.cos(valleyAng) * (rSpec.rootR + 0.9) - clickPivotX;
    const vLocalY = Math.sin(valleyAng) * (rSpec.rootR + 0.9) - clickPivotY;
    const clickAng = Math.atan2(vLocalY, vLocalX);
    const clickLen = Math.hypot(vLocalX, vLocalY);

    ctx.save();
    ctx.translate(ratchet.x + clickPivotX, ratchet.y + clickPivotY);
    ctx.rotate(clickAng - kin.cliquetFlex * 0.11);

    // Curved blued wire click spring seated cleanly on barrelBridge crest hugging the click spine
    ctx.beginPath();
    ctx.moveTo(0, -3.5);
    ctx.quadraticCurveTo(10, -9.5, 22, -6.5);
    ctx.strokeStyle = pal.bluedHi;
    ctx.lineWidth = 1.45;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Soft cast shadow
    ctx.save();
    ctx.translate(0.9, 1.4);
    ctx.beginPath();
    ctx.moveTo(-5.5, -3.2);
    ctx.quadraticCurveTo(clickLen * 0.48, -5.8, clickLen + 0.4, 0);
    ctx.lineTo(clickLen - 3.6, 2.8);
    ctx.quadraticCurveTo(clickLen * 0.42, 0.2, -4.5, 3.6);
    ctx.closePath();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.fill();
    ctx.restore();

    // Sleek tapered steel click pawl hooking cleanly into tooth valley
    ctx.beginPath();
    ctx.moveTo(-5.5, -3.2);
    ctx.quadraticCurveTo(clickLen * 0.48, -5.8, clickLen + 0.4, 0);
    ctx.lineTo(clickLen - 3.6, 2.8);
    ctx.quadraticCurveTo(clickLen * 0.42, 0.2, -4.5, 3.6);
    ctx.closePath();
    const cg = ctx.createLinearGradient(0, -5, 0, 4);
    cg.addColorStop(0, '#ffffff');
    cg.addColorStop(0.5, pal.steelHi);
    cg.addColorStop(1, pal.steelLo);
    ctx.fillStyle = cg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.52)';
    ctx.lineWidth = 0.65;
    ctx.stroke();

    // Bright chamfered bevel edge along upper click spine & beak
    ctx.beginPath();
    ctx.moveTo(-4.0, -2.5);
    ctx.quadraticCurveTo(clickLen * 0.48, -4.8, clickLen - 0.5, -0.3);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 0.72;
    ctx.stroke();

    this.drawBluedScrew(ctx, 0, 0, 3.3, 1.05, pal);
    ctx.restore();
  }

  private renderFrame(): void {
    const ctx = this.ctx;
    if (!ctx) return;

    const isNight = this.dark > 0.5;
    const pal = getPalette(this.dark);
    const kin = evaluateCaliberState(this.reducedMotion ? 0 : this.simTimeMs, this.winding);
    this.lastKinematics = kin;

    const w = this.w;
    const h = this.h;
    ctx.clearRect(0, 0, w, h);

    // Backdrop matching mainplate beyond letterbox edge
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, pal.plateA);
    bg.addColorStop(1, pal.plateB);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Fit 720 × 300 uncropped inside sapphire exhibition window
    const scale = Math.min(w / CALIBER_W, h / CALIBER_H);
    const ox = (w - CALIBER_W * scale) * 0.5;
    const oy = (h - CALIBER_H * scale) * 0.5;

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    // L0: Cached Perlage Mainplate + fixed steel Banking Pins
    const plate = this.ensurePlateCache(pal, isNight);
    ctx.drawImage(plate, 0, 0, CALIBER_W, CALIBER_H);
    this.drawBankingPin(ctx, ESCAPEMENT_SPEC.bankingPinUpper, pal);
    this.drawBankingPin(ctx, ESCAPEMENT_SPEC.bankingPinLower, pal);

    // L1: Center golden wheel + Barrel brass drum (with mainspring coil) + 12-leaf steel center pinion
    this.drawSpokedWheel(
      ctx,
      CALIBER_WHEELS.center,
      kin.centerAngleRad + this.meshPhases.center.wheelPhase,
      pal,
      { slenderSpokes: true }
    );
    this.drawBarrelDrum(
      ctx,
      CALIBER_WHEELS.barrel,
      kin.barrelAngleRad + this.meshPhases.barrel.wheelPhase,
      this.winding.reserveRatio,
      pal
    );
    this.drawPinion(
      ctx,
      CALIBER_WHEELS.center,
      kin.centerAngleRad + this.meshPhases.center.pinionPhase,
      pal
    );

    // L2: Third golden wheel + 8-leaf steel third pinion
    this.drawSpokedWheel(
      ctx,
      CALIBER_WHEELS.third,
      kin.thirdAngleRad + this.meshPhases.third.wheelPhase,
      pal,
      { slenderSpokes: true }
    );
    this.drawPinion(
      ctx,
      CALIBER_WHEELS.third,
      kin.thirdAngleRad + this.meshPhases.third.pinionPhase,
      pal
    );

    // L3: Fourth golden wheel + 8-leaf steel fourth pinion + 15-club-tooth Escape wheel + 7-leaf steel escape pinion
    this.drawSpokedWheel(
      ctx,
      CALIBER_WHEELS.fourth,
      kin.fourthAngleRad + this.meshPhases.fourth.wheelPhase,
      pal,
      { slenderSpokes: true }
    );
    this.drawPinion(
      ctx,
      CALIBER_WHEELS.fourth,
      kin.fourthAngleRad + this.meshPhases.fourth.pinionPhase,
      pal
    );
    this.drawClubEscapeWheel(
      ctx,
      CALIBER_WHEELS.escape,
      kin.escapeAngleRad + this.meshPhases.escape.wheelPhase,
      pal
    );
    this.drawPinion(
      ctx,
      CALIBER_WHEELS.escape,
      kin.escapeAngleRad + this.meshPhases.escape.pinionPhase,
      pal
    );

    // L4: Sculpted Swiss Lever Pallet Fork (Maşa) + 1:1 Double Roller & Free-Sprung Balance Wheel
    this.drawSwissLeverPalletFork(ctx, kin, pal);
    this.drawBalanceAssembly(ctx, kin, pal);

    // L5: All 5 Rolex Cal. 4161-Inspired Openwork Chamfered Bridges
    this.drawBridge(ctx, BRIDGES.barrelBridge.polygon, pal, {
      jewels: BRIDGES.barrelBridge.jewels,
      screws: BRIDGES.barrelBridge.screws,
      aperture: BRIDGES.barrelBridge.mainspringAperture,
      skipJewelAt: CALIBER_PIVOTS.barrel, // Mounted cleanly inside the ratchet hub in L5.5
      cornerR: 12
    });
    this.drawBridge(ctx, BRIDGES.trainBridge.polygon, pal, {
      jewels: BRIDGES.trainBridge.jewels,
      screws: BRIDGES.trainBridge.screws,
      cornerR: 7
    });
    this.drawBridge(ctx, BRIDGES.escapeCock.polygon, pal, {
      jewels: BRIDGES.escapeCock.jewels,
      screws: BRIDGES.escapeCock.screws,
      cornerR: 6
    });
    this.drawBridge(ctx, BRIDGES.palletBridge.polygon, pal, {
      jewels: BRIDGES.palletBridge.jewels,
      screws: BRIDGES.palletBridge.screws,
      spark: kin.rubySpark,
      cornerR: 5
    });
    this.drawBridge(ctx, BRIDGES.balanceBridge.polygon, pal, {
      jewels: BRIDGES.balanceBridge.jewels,
      screws: BRIDGES.balanceBridge.screws,
      shockSpring: CALIBER_PIVOTS.balance,
      cornerR: 6
    });

    // L5.5: Upper Black-Polish Keyless Works Steel (Stem, Breguet Pinion, Clutch, Skeletonized Ratchet 48, Crown 32, Click)
    this.drawKeylessWorks(ctx, kin, pal);

    ctx.restore();

    // L6: Anti-Reflective Sapphire Crystal & Pointer-Driven Loupe Sheen
    const sx = w * (0.15 + this.ptrX * 0.7);
    const sy = h * (0.05 + this.ptrY * 0.45);
    const glass = ctx.createLinearGradient(sx - w * 0.45, sy - h * 0.4, sx + w * 0.45, sy + h * 0.9);
    glass.addColorStop(0, isNight ? 'rgba(220, 232, 255, 0.08)' : 'rgba(255, 252, 244, 0.12)');
    glass.addColorStop(0.28, 'rgba(255, 252, 244, 0.015)');
    glass.addColorStop(0.5, 'transparent');
    glass.addColorStop(0.62, isNight ? 'rgba(228, 190, 122, 0.045)' : 'rgba(186, 214, 248, 0.06)');
    glass.addColorStop(1, 'rgba(0, 0, 0, 0.22)');
    ctx.fillStyle = glass;
    ctx.fillRect(0, 0, w, h);

    // Crisp inner beveled sapphire frame
    ctx.strokeStyle = isNight ? 'rgba(228, 186, 118, 0.24)' : 'rgba(255, 252, 240, 0.34)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(0.75, 0.75, w - 1.5, h - 1.5);
  }

  public draw(nowMs: number): void {
    this.dark = this.targetDark;
    if (this.winding.settingClutchPulse > 0.01) {
      this.winding.settingClutchPulse *= 0.9;
    } else {
      this.winding.settingClutchPulse = 0;
    }

    if (!this.reducedMotion) {
      const dtMs = this.lastFrameMs === null ? 0 : Math.min(100, Math.max(0, nowMs - this.lastFrameMs));
      this.simTimeMs = advanceSimTime(this.simTimeMs, dtMs, this.cadence);
      this.lastFrameMs = nowMs;
    }

    this.renderFrame();
  }
}
