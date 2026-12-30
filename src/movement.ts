/**
 * VAKİTNAME Cal. 1440 — High-DPI 6.5-Layer Haute Horlogerie Exhibition Renderer
 * Driven strictly by parametric geometry & 4-phase 18,000 vph kinematics in src/caliber.ts.
 * Fitted uncropped (scale = Math.min(w/720, h/300)) on desktop, tablet, and mobile.
 *
 * Layer stack:
 *   L0   Perlage mainplate (offscreen cached) & recessed gear wells
 *   L1   Mainspring barrel drum (with visible spring coil) + Center wheel
 *   L2   Third wheel + pinion
 *   L3   Fourth wheel + 15-club-tooth Escape wheel
 *   L4   12° elbow Swiss lever pallet fork (ruby stones + drop spark + dart) & Balance + Breguet hairspring
 *   L5   4 real chamfered bridges (Barrel/Keyless, S-curved Train, Pallet pont d'ancre, Fleurisanne Balance Cock + swan-neck)
 *   L5.5 Black-polish upper winding steel (sunburst Ratchet, Crown wheel, flexing Cliquet, stem, Breguet pinion, sliding clutch)
 *   L6   AR sapphire crystal & pointer-driven loupe specular sweep
 */

import {
  BRIDGES,
  CALIBER_H,
  CALIBER_PIVOTS,
  CALIBER_W,
  DEG2RAD,
  ESCAPEMENT_SPEC,
  STEM_AXIS_Y,
  applyCrownWind,
  computeMeshPhases,
  createInitialWindingState,
  evaluateCaliberState,
  type CaliberKinematics,
  type Pt,
  type WheelSpec,
  type WindingState,
  CALIBER_WHEELS
} from './caliber';

interface Palette {
  plateA: string;
  plateB: string;
  perlageStroke: string;
  bridgeHi: string;
  bridgeMid: string;
  bridgeLo: string;
  bridgeDeep: string;
  anglageHi: string;
  anglageLo: string;
  brassHi: string;
  brassMid: string;
  brassLo: string;
  steelHi: string;
  steelMid: string;
  steelLo: string;
  rubyCore: string;
  rubyRim: string;
  rubyHi: string;
  bluedHi: string;
  bluedMid: string;
  bluedLo: string;
  hairline: string;
  engraving: string;
  goldChaton: string;
}

function getPalette(dark: number): Palette {
  const isNight = dark > 0.5;
  if (isNight) {
    // 2700K Night Bench Edition: black-rhodium mainplate, warm maillechort bridges, bronze-copper train
    return {
      plateA: '#151517',
      plateB: '#0c0c0e',
      perlageStroke: 'rgba(228, 186, 118, 0.045)',
      bridgeHi: '#4a4338',
      bridgeMid: '#342f27',
      bridgeLo: '#24201b',
      bridgeDeep: '#181512',
      anglageHi: 'rgba(240, 206, 138, 0.65)',
      anglageLo: 'rgba(12, 10, 8, 0.72)',
      brassHi: '#e6c178',
      brassMid: '#b5884a',
      brassLo: '#6a4b22',
      steelHi: '#c8cfd9',
      steelMid: '#7d8590',
      steelLo: '#363b42',
      rubyCore: '#e03558',
      rubyRim: '#480814',
      rubyHi: '#ff96ab',
      bluedHi: '#6b9ce0',
      bluedMid: '#1f4478',
      bluedLo: '#0c1c32',
      hairline: '#6a9ee6',
      engraving: 'rgba(228, 194, 128, 0.42)',
      goldChaton: '#d8b062'
    };
  }
  // Daylight North-Light Edition: rhodium silver mainplate, warm champagne-silver Côtes de Genève, cobalt screws, ruby jewels
  return {
    plateA: '#2f3237',
    plateB: '#1d1f23',
    perlageStroke: 'rgba(255, 248, 228, 0.055)',
    bridgeHi: '#e6decb',
    bridgeMid: '#cfc4ac',
    bridgeLo: '#a89b82',
    bridgeDeep: '#7d725d',
    anglageHi: 'rgba(255, 252, 242, 0.88)',
    anglageLo: 'rgba(42, 34, 24, 0.42)',
    brassHi: '#f7e5ad',
    brassMid: '#cca656',
    brassLo: '#876627',
    steelHi: '#eef2f6',
    steelMid: '#aeb6c1',
    steelLo: '#5a626d',
    rubyCore: '#b01c39',
    rubyRim: '#3a040f',
    rubyHi: '#ff8da1',
    bluedHi: '#74a8e8',
    bluedMid: '#1c427a',
    bluedLo: '#0b1930',
    hairline: '#1f4f94',
    engraving: 'rgba(62, 52, 38, 0.48)',
    goldChaton: '#e6c675'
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
  private timeOffsetMs = 0;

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

  public setTheme(isDark: boolean): void {
    this.targetDark = isDark ? 1 : 0;
    // Instant crisp metallurgical alloy swap between Daylight rhodium & Night maillechort (no stuck mid-transition under low FPS!)
    this.dark = this.targetDark;
    this.plateCacheKey = '';
    this.draw(performance.now());
  }

  public setPointer(nx: number, ny: number): void {
    this.ptrX = Math.max(0, Math.min(1, nx));
    this.ptrY = Math.max(0, Math.min(1, ny));
  }

  public windCrown(deltaRad: number): void {
    const now = performance.now();
    this.winding = applyCrownWind(this.winding, deltaRad, now);
    this.lastKinematics = evaluateCaliberState(this.reducedMotion ? 0 : now + this.timeOffsetMs, this.winding);
    if (!this.running) this.draw(now);
  }

  public triggerSettingClutch(): void {
    this.winding = {
      ...this.winding,
      settingClutchPulse: 1.0
    };
  }

  public getBeatPhase(nowMs = performance.now()): CaliberKinematics {
    return evaluateCaliberState(this.reducedMotion ? 0 : nowMs + this.timeOffsetMs, this.winding);
  }

  public getKinematicsSnapshot(): CaliberKinematics {
    return this.lastKinematics;
  }

  public start(): void {
    if (this.running) return;
    this.running = true;
    const loop = (now: number) => {
      if (!this.running) return;
      this.draw(now);
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public stop(): void {
    this.running = false;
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
    this.draw(performance.now());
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
      const bg = g.createLinearGradient(0, 0, 0, CALIBER_H);
      bg.addColorStop(0, pal.plateA);
      bg.addColorStop(1, pal.plateB);
      g.fillStyle = bg;
      g.fillRect(0, 0, CALIBER_W, CALIBER_H);

      // Authentic overlapping perlage (circular graining)
      g.strokeStyle = pal.perlageStroke;
      g.lineWidth = 0.85;
      for (let py = 6; py < CALIBER_H + 18; py += 14) {
        const offset = ((py / 14) % 2) * 8;
        for (let px = -8 + offset; px < CALIBER_W + 20; px += 16) {
          g.beginPath();
          g.arc(px, py, 9.5, 0, Math.PI * 2);
          g.stroke();
          g.beginPath();
          g.arc(px, py, 5.2, 0, Math.PI * 2);
          g.stroke();
        }
      }

      // Recessed milled cavities for Balance, Escape, and Barrel
      const recesses = [
        { x: CALIBER_PIVOTS.balance.x, y: CALIBER_PIVOTS.balance.y, r: ESCAPEMENT_SPEC.balanceWeightedR + 10 },
        { x: CALIBER_PIVOTS.escape.x, y: CALIBER_PIVOTS.escape.y, r: 44 },
        { x: CALIBER_PIVOTS.barrel.x, y: CALIBER_PIVOTS.barrel.y, r: 83 },
        { x: CALIBER_PIVOTS.center.x, y: CALIBER_PIVOTS.center.y, r: 70 }
      ];
      for (const rec of recesses) {
        const rg = g.createRadialGradient(rec.x, rec.y, rec.r * 0.4, rec.x, rec.y, rec.r);
        rg.addColorStop(0, 'rgba(0, 0, 0, 0.34)');
        rg.addColorStop(0.88, 'rgba(0, 0, 0, 0.46)');
        rg.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
        g.fillStyle = rg;
        g.beginPath();
        g.arc(rec.x, rec.y, rec.r, 0, Math.PI * 2);
        g.fill();

        g.strokeStyle = isNight ? 'rgba(228, 186, 118, 0.14)' : 'rgba(255, 250, 232, 0.16)';
        g.lineWidth = 0.9;
        g.beginPath();
        g.arc(rec.x, rec.y, rec.r - 1.5, 0, Math.PI * 2);
        g.stroke();
      }
    }

    this.plateCache = c;
    this.plateCacheKey = key;
    return c;
  }

  private drawBluedScrew(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, slotAngle: number, pal: Palette): void {
    ctx.save();
    ctx.translate(x, y);

    // Chamfered countersink ring
    ctx.beginPath();
    ctx.arc(0, 0, r + 1.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    const g = ctx.createRadialGradient(-r * 0.34, -r * 0.34, 0.4, 0, 0, r);
    g.addColorStop(0, pal.bluedHi);
    g.addColorStop(0.52, pal.bluedMid);
    g.addColorStop(1, pal.bluedLo);
    ctx.fillStyle = g;
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 0.55;
    ctx.stroke();

    // Machined screw slot
    ctx.rotate(slotAngle);
    ctx.strokeStyle = 'rgba(4, 10, 20, 0.88)';
    ctx.lineWidth = Math.max(1.25, r * 0.26);
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(-r * 0.88, 0);
    ctx.lineTo(r * 0.88, 0);
    ctx.stroke();

    // Crisp bevel glint on slot edge
    ctx.strokeStyle = 'rgba(180, 212, 255, 0.38)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(-r * 0.78, -r * 0.14);
    ctx.lineTo(r * 0.78, -r * 0.14);
    ctx.stroke();

    ctx.restore();
  }

  private drawRubyChaton(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, pal: Palette, spark = 0): void {
    ctx.save();
    ctx.translate(x, y);

    // Gold chaton bevel ring
    ctx.beginPath();
    ctx.arc(0, 0, r + 2.4, 0, Math.PI * 2);
    const cg = ctx.createLinearGradient(-r, -r, r, r);
    cg.addColorStop(0, pal.brassHi);
    cg.addColorStop(0.5, pal.goldChaton);
    cg.addColorStop(1, pal.brassLo);
    ctx.fillStyle = cg;
    ctx.fill();

    // Recessed countersink shadow
    ctx.beginPath();
    ctx.arc(0, 0, r + 0.6, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(18, 4, 6, 0.65)';
    ctx.fill();

    // Translucent synthetic ruby bearing
    const rg = ctx.createRadialGradient(-r * 0.28, -r * 0.28, r * 0.08, 0, 0, r);
    rg.addColorStop(0, pal.rubyHi);
    rg.addColorStop(0.45, pal.rubyCore);
    rg.addColorStop(1, pal.rubyRim);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = rg;
    ctx.fill();

    if (spark > 0.02) {
      const sg = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 2.2);
      sg.addColorStop(0, `rgba(255, 118, 146, ${(spark * 0.58).toFixed(3)})`);
      sg.addColorStop(1, 'rgba(255, 60, 96, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(0, 0, r * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Polished steel pivot tip centered inside ruby hole
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(1.4, r * 0.3), 0, Math.PI * 2);
    ctx.fillStyle = pal.steelHi;
    ctx.fill();

    ctx.restore();
  }

  private drawSpokedWheel(
    ctx: CanvasRenderingContext2D,
    spec: WheelSpec,
    angleRad: number,
    pal: Palette,
    options?: { steel?: boolean; sunburst?: boolean }
  ): void {
    ctx.save();
    ctx.translate(spec.center.x, spec.center.y);
    ctx.rotate(angleRad);

    const { teeth, outerR, rootR, spokes } = spec;
    const step = (Math.PI * 2) / teeth;

    // Soft wheel drop shadow onto mainplate/lower wheel
    ctx.save();
    ctx.translate(1.8, 2.8);
    ctx.beginPath();
    ctx.arc(0, 0, outerR * 0.96, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.fill();
    ctx.restore();

    // Involute-inspired gear tooth contour
    ctx.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a0 = i * step;
      const a1 = a0 + step * 0.16;
      const a2 = a0 + step * 0.31;
      const a3 = a0 + step * 0.55;
      const a4 = a0 + step * 0.7;
      const midR = rootR + (outerR - rootR) * 0.56;
      if (i === 0) ctx.moveTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
      else ctx.lineTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
      ctx.lineTo(Math.cos(a1) * midR, Math.sin(a1) * midR);
      ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
      ctx.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
      ctx.lineTo(Math.cos(a4) * midR, Math.sin(a4) * midR);
      ctx.lineTo(Math.cos(a0 + step * 0.86) * rootR, Math.sin(a0 + step * 0.86) * rootR);
    }
    ctx.closePath();

    // Weight-reduction spoked cutouts (even-odd)
    if (spokes > 0) {
      const innerRim = rootR * 0.84;
      const hubR = Math.max(12, rootR * 0.24);
      const gap = (Math.PI * 2) / spokes;
      const spokePad = Math.max(0.14, 0.22 - spokes * 0.01);
      for (let s = 0; s < spokes; s++) {
        const s0 = s * gap + spokePad;
        const s1 = (s + 1) * gap - spokePad;
        ctx.moveTo(Math.cos(s0) * innerRim, Math.sin(s0) * innerRim);
        ctx.arc(0, 0, innerRim, s0, s1, false);
        ctx.arc(0, 0, hubR, s1, s0, true);
        ctx.closePath();
      }
    }

    const grad = ctx.createLinearGradient(-outerR, -outerR, outerR, outerR);
    if (options?.steel) {
      grad.addColorStop(0, pal.steelHi);
      grad.addColorStop(0.5, pal.steelMid);
      grad.addColorStop(1, pal.steelLo);
    } else {
      grad.addColorStop(0, pal.brassHi);
      grad.addColorStop(0.52, pal.brassMid);
      grad.addColorStop(1, pal.brassLo);
    }
    ctx.fillStyle = grad;
    ctx.fill('evenodd');

    ctx.strokeStyle = options?.steel ? 'rgba(255,255,255,0.38)' : 'rgba(255, 248, 212, 0.28)';
    ctx.lineWidth = 0.65;
    ctx.stroke();

    // Circular brushing / Lange sunburst effect on Ratchet & Crown wheels
    if (options?.sunburst) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, rootR * 0.94, 0, Math.PI * 2);
      ctx.clip();
      const rays = 36;
      for (let k = 0; k < rays; k++) {
        const a = (k * Math.PI * 2) / rays;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * rootR, Math.sin(a) * rootR);
        ctx.strokeStyle = k % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.12)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.restore();

      // Concentric snailing ring
      ctx.beginPath();
      ctx.arc(0, 0, rootR * 0.68, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }

    // Center steel pinion leaf indication (when applicable)
    if (spec.pinionTeeth && spec.pinionOuterR && spec.pinionRootR) {
      const pTeeth = spec.pinionTeeth;
      const pStep = (Math.PI * 2) / pTeeth;
      ctx.beginPath();
      for (let i = 0; i < pTeeth; i++) {
        const a0 = i * pStep;
        ctx.lineTo(Math.cos(a0) * spec.pinionRootR, Math.sin(a0) * spec.pinionRootR);
        ctx.lineTo(Math.cos(a0 + pStep * 0.35) * spec.pinionOuterR, Math.sin(a0 + pStep * 0.35) * spec.pinionOuterR);
        ctx.lineTo(Math.cos(a0 + pStep * 0.62) * spec.pinionOuterR, Math.sin(a0 + pStep * 0.62) * spec.pinionOuterR);
      }
      ctx.closePath();
      ctx.fillStyle = pal.steelMid;
      ctx.fill();
    }

    ctx.restore();
  }

  /**
   * Draws a 15-club-tooth Swiss Lever Escape Wheel with authentic raked impulse planes.
   */
  private drawClubEscapeWheel(ctx: CanvasRenderingContext2D, spec: WheelSpec, angleRad: number, pal: Palette): void {
    ctx.save();
    ctx.translate(spec.center.x, spec.center.y);
    ctx.rotate(angleRad);

    const teeth = spec.teeth; // 15
    const rOuter = spec.outerR; // 38.0
    const rRoot = spec.rootR; // 25.5
    const step = (Math.PI * 2) / teeth;

    // Shadow
    ctx.save();
    ctx.translate(1.4, 2.2);
    ctx.beginPath();
    ctx.arc(0, 0, rOuter * 0.94, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a0 = i * step;
      // Authentic raked forward club tooth profile
      const pBaseA = a0;
      const pLeadTip = a0 + step * 0.42;
      const pClubBack = a0 + step * 0.56;
      const pBackRoot = a0 + step * 0.62;
      if (i === 0) ctx.moveTo(Math.cos(pBaseA) * rRoot, Math.sin(pBaseA) * rRoot);
      else ctx.lineTo(Math.cos(pBaseA) * rRoot, Math.sin(pBaseA) * rRoot);
      ctx.lineTo(Math.cos(pLeadTip) * rOuter, Math.sin(pLeadTip) * rOuter);
      ctx.lineTo(Math.cos(pClubBack) * (rOuter - 1.4), Math.sin(pClubBack) * (rOuter - 1.4));
      ctx.lineTo(Math.cos(pBackRoot) * rRoot, Math.sin(pBackRoot) * rRoot);
    }
    ctx.closePath();

    // 3 skeletonized escape arms
    for (let s = 0; s < 3; s++) {
      const gap = (Math.PI * 2) / 3;
      const s0 = s * gap + 0.16;
      const s1 = (s + 1) * gap - 0.16;
      ctx.moveTo(Math.cos(s0) * (rRoot - 3.6), Math.sin(s0) * (rRoot - 3.6));
      ctx.arc(0, 0, rRoot - 3.6, s0, s1, false);
      ctx.arc(0, 0, 8.5, s1, s0, true);
      ctx.closePath();
    }

    const eg = ctx.createLinearGradient(-rOuter, -rOuter, rOuter, rOuter);
    eg.addColorStop(0, pal.brassHi);
    eg.addColorStop(0.55, pal.brassMid);
    eg.addColorStop(1, pal.brassLo);
    ctx.fillStyle = eg;
    ctx.fill('evenodd');
    ctx.strokeStyle = 'rgba(255, 250, 224, 0.4)';
    ctx.lineWidth = 0.6;
    ctx.stroke();

    ctx.restore();
  }

  /**
   * Draws mainspring barrel drum with visible skeletonized blued mainspring coil tension.
   */
  private drawBarrelDrum(ctx: CanvasRenderingContext2D, spec: WheelSpec, angleRad: number, reserve: number, pal: Palette): void {
    this.drawSpokedWheel(ctx, spec, angleRad, pal);
    ctx.save();
    ctx.translate(spec.center.x, spec.center.y);
    ctx.rotate(angleRad);

    // Brushed drum face recess
    const drumR = spec.rootR * 0.9;
    ctx.beginPath();
    ctx.arc(0, 0, drumR, 0, Math.PI * 2);
    const dg = ctx.createRadialGradient(-12, -12, 8, 0, 0, drumR);
    dg.addColorStop(0, pal.brassLo);
    dg.addColorStop(0.75, '#2b241b');
    dg.addColorStop(1, '#1a1610');
    ctx.fillStyle = dg;
    ctx.fill();

    // Visible blued-steel mainspring coil winding tightness reflects reserveRatio
    ctx.beginPath();
    const turns = 4.5 + reserve * 2.5;
    const steps = 110;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const a = u * turns * Math.PI * 2;
      const r = 14 + u * (drumR - 18) * (0.86 + 0.14 * (1 - reserve));
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.strokeStyle = pal.bluedHi;
    ctx.lineWidth = 2.0;
    ctx.stroke();

    ctx.restore();
  }

  /**
   * Draws the authentic 12° elbow Swiss Lever Pallet Fork, translucent ruby entry/exit stones,
   * drop impulse spark, guard dart, and fork horns engaging the balance roller!
   */
  private drawSwissLeverPalletFork(ctx: CanvasRenderingContext2D, kin: CaliberKinematics, pal: Palette): void {
    const p = CALIBER_PIVOTS.pallet;
    const rArm = ESCAPEMENT_SPEC.rArm; // 21.94
    const lTip = ESCAPEMENT_SPEC.lForkTip; // 78.59
    const lDart = ESCAPEMENT_SPEC.lDart; // 78.03

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(kin.palletAngleRad);

    // Subtle drop shadow
    ctx.save();
    ctx.translate(1.2, 1.8);
    ctx.strokeStyle = 'rgba(0,0,0,0.38)';
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-lTip + 4, 0);
    ctx.stroke();
    ctx.restore();

    // 1. Pallet arm lever reaching leftward toward balance safety/impulse roller
    const armGrad = ctx.createLinearGradient(0, -6, 0, 6);
    armGrad.addColorStop(0, pal.steelHi);
    armGrad.addColorStop(0.5, pal.steelMid);
    armGrad.addColorStop(1, pal.steelLo);
    ctx.fillStyle = armGrad;
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 0.5;

    ctx.beginPath();
    ctx.moveTo(0, -4.2);
    ctx.lineTo(-lTip + 11, -3.4);
    // Upper fork horn
    ctx.lineTo(-lTip, -8.5);
    ctx.lineTo(-lTip + 1.5, -10.0);
    ctx.lineTo(-lTip + 12, -1.6);
    ctx.lineTo(-lTip + 12, 1.6);
    // Lower fork horn
    ctx.lineTo(-lTip + 1.5, 10.0);
    ctx.lineTo(-lTip, 8.5);
    ctx.lineTo(-lTip + 11, 3.4);
    ctx.lineTo(0, 4.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Guard dart pointing cleanly toward balance safety roller (0.80 px clearance!)
    ctx.beginPath();
    ctx.moveTo(-lTip + 12, 0);
    ctx.lineTo(-lDart, 0);
    ctx.strokeStyle = pal.brassHi;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // 2. 12° elbowed pallet stone arms reaching right toward the 15-club-tooth escape wheel
    const elbowRad = -ESCAPEMENT_SPEC.elbowDeg * DEG2RAD;
    ctx.save();
    ctx.rotate(elbowRad);

    // Entry & exit anchor arms
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(12, -rArm);
    ctx.lineTo(24, -rArm + 2);
    ctx.lineTo(22, -rArm + 6.5);
    ctx.lineTo(9, -rArm + 5.5);
    ctx.lineTo(5, 0);
    ctx.lineTo(9, rArm - 5.5);
    ctx.lineTo(22, rArm - 6.5);
    ctx.lineTo(24, rArm - 2);
    ctx.lineTo(12, rArm);
    ctx.closePath();
    ctx.fillStyle = armGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.42)';
    ctx.lineWidth = 0.55;
    ctx.stroke();

    // Translucent ruby entry stone & exit stone
    const drawStone = (sx: number, sy: number, tilt: number, glow: number) => {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(tilt);
      if (glow > 0.05) {
        const gg = ctx.createRadialGradient(0, 0, 0.5, 0, 0, 9);
        gg.addColorStop(0, `rgba(255, 118, 150, ${(glow * 0.78).toFixed(3)})`);
        gg.addColorStop(1, 'rgba(255, 64, 96, 0)');
        ctx.fillStyle = gg;
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = pal.rubyCore;
      ctx.strokeStyle = pal.rubyHi;
      ctx.lineWidth = 0.55;
      ctx.fillRect(-3.6, -2.0, 7.2, 4.0);
      ctx.strokeRect(-3.6, -2.0, 7.2, 4.0);
      ctx.restore();
    };

    drawStone(20.5, -rArm + 4.2, 0.42, kin.rubySpark);
    drawStone(20.5, rArm - 4.2, -0.42, kin.rubySpark * 0.7);
    ctx.restore();

    ctx.restore();
  }

  /**
   * Draws free-sprung Balance Wheel (R=62.0, weighted=64.5), 8 timing screws,
   * safety/impulse roller, and breathing Breguet blued overcoil hairspring.
   */
  private drawBalanceAssembly(ctx: CanvasRenderingContext2D, kin: CaliberKinematics, pal: Palette): void {
    const b = CALIBER_PIVOTS.balance;
    const rBal = ESCAPEMENT_SPEC.balanceR; // 62.0
    const rSafe = ESCAPEMENT_SPEC.rSafety; // 10.67
    const rImp = ESCAPEMENT_SPEC.rImp; // 16.42

    ctx.save();
    ctx.translate(b.x, b.y);

    // Balance safety roller + impulse ruby pin rotating directly with balance!
    ctx.save();
    ctx.rotate(kin.balanceAngleRad * 0.14);
    ctx.beginPath();
    ctx.arc(0, 0, rSafe, 0, Math.PI * 2);
    ctx.fillStyle = pal.steelMid;
    ctx.fill();
    ctx.strokeStyle = pal.steelHi;
    ctx.lineWidth = 0.7;
    ctx.stroke();

    // Crescent impulse pin (ruby)
    ctx.beginPath();
    ctx.arc(rImp, 0, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = pal.rubyHi;
    ctx.fill();
    ctx.restore();

    // Breathing Breguet blued-steel overcoil hairspring
    ctx.save();
    ctx.scale(kin.hairspringScale, kin.hairspringScale);
    ctx.beginPath();
    const turns = 4.6;
    const steps = 140;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const a = u * turns * Math.PI * 2;
      const r = 9.0 + u * (rBal * 0.64 - 9.0);
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.strokeStyle = pal.hairline;
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.restore();

    // Oscillating free-sprung balance rim + 8 micro-poising timing screws
    ctx.save();
    ctx.rotate(kin.balanceAngleRad);

    // Rim drop shadow
    ctx.beginPath();
    ctx.arc(1.5, 2.4, rBal, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(0,0,0,0.34)';
    ctx.lineWidth = 5.4;
    ctx.stroke();

    // Balance crossbar
    ctx.fillStyle = pal.brassMid;
    ctx.fillRect(-rBal, -2.5, rBal * 2, 5.0);

    // Rim
    ctx.beginPath();
    ctx.arc(0, 0, rBal, 0, Math.PI * 2);
    ctx.strokeStyle = pal.brassHi;
    ctx.lineWidth = 4.8;
    ctx.stroke();
    ctx.strokeStyle = pal.brassLo;
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // 8 rim timing weights reaching R=64.5
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI * 2) / 8;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * ESCAPEMENT_SPEC.balanceWeightedR, Math.sin(a) * ESCAPEMENT_SPEC.balanceWeightedR, 2.0, 0, Math.PI * 2);
      ctx.fillStyle = pal.brassHi;
      ctx.fill();
      ctx.strokeStyle = pal.brassLo;
      ctx.lineWidth = 0.5;
      ctx.stroke();
    }

    ctx.restore();
    ctx.restore();
  }

  /**
   * Renders a chamfered haute-horlogerie bridge polygon with clipped Côtes de Genève stripes,
   * drop shadow, pointer-responsive 45° hand-beveled anglage rim, gold chaton jewels, and blued screws.
   */
  private drawBridge(
    ctx: CanvasRenderingContext2D,
    poly: readonly Pt[],
    pal: Palette,
    options: {
      jewels: readonly { readonly x: number; readonly y: number; readonly r: number }[];
      screws: readonly { readonly x: number; readonly y: number; readonly r: number; readonly angle: number }[];
      spark?: number;
      fleurisanne?: boolean;
      swanNeck?: Pt;
      slender?: boolean;
    }
  ): void {
    const tracePath = (c: CanvasRenderingContext2D, ox = 0, oy = 0) => {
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
        const rad = Math.min(options.slender ? 10 : 14, l1 * 0.28, l2 * 0.28);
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

    // 1. Grounded cast shadow + 3D milled vertical bridge thickness wall
    ctx.save();
    tracePath(ctx, 3.2, 5.2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.fill();
    tracePath(ctx, 0, 2.2);
    ctx.fillStyle = pal.bridgeDeep;
    ctx.fill();
    ctx.restore();

    // 2. Clipped Côtes de Genève brushed stripes
    ctx.save();
    tracePath(ctx);
    ctx.clip();

    const stripeW = 20;
    const shift = (this.ptrX - 0.5) * 14;
    for (let sx = -stripeW * 2; sx < CALIBER_W + stripeW * 2; sx += stripeW) {
      const sg = ctx.createLinearGradient(sx + shift, 0, sx + stripeW + shift, 0);
      sg.addColorStop(0, pal.bridgeLo);
      sg.addColorStop(0.32, pal.bridgeHi);
      sg.addColorStop(0.65, pal.bridgeMid);
      sg.addColorStop(1, pal.bridgeDeep);
      ctx.fillStyle = sg;
      ctx.fillRect(sx, 0, stripeW + 1, CALIBER_H);
    }

    // Subtle light sweep following pointer across bridge top
    const sweep = ctx.createRadialGradient(
      this.ptrX * CALIBER_W,
      this.ptrY * CALIBER_H,
      20,
      this.ptrX * CALIBER_W,
      this.ptrY * CALIBER_H,
      260
    );
    sweep.addColorStop(0, 'rgba(255, 252, 240, 0.22)');
    sweep.addColorStop(1, 'rgba(255, 252, 240, 0)');
    ctx.fillStyle = sweep;
    ctx.fillRect(0, 0, CALIBER_W, CALIBER_H);

    // Optional Fleurisanne scrollwork engraving on Balance Cock
    if (options.fleurisanne && options.swanNeck) {
      const bc = options.swanNeck;
      ctx.strokeStyle = pal.engraving;
      ctx.lineWidth = 0.95;
      // Central spine leaf acanthus scrollwork
      ctx.beginPath();
      ctx.moveTo(26, bc.y - 22);
      ctx.bezierCurveTo(44, bc.y - 34, 54, bc.y - 8, 42, bc.y - 2);
      ctx.bezierCurveTo(30, bc.y + 4, 48, bc.y + 32, 26, bc.y + 22);
      ctx.stroke();

      // Delicate upper & lower volute curls
      ctx.beginPath();
      ctx.arc(54, bc.y - 16, 7.5, 0.4, Math.PI * 1.75);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(54, bc.y + 16, 7.5, Math.PI * 0.25, Math.PI * 1.6);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(62, bc.y - 6);
      ctx.quadraticCurveTo(84, bc.y - 10, 102, bc.y - 4);
      ctx.moveTo(62, bc.y + 6);
      ctx.quadraticCurveTo(84, bc.y + 10, 102, bc.y + 4);
      ctx.stroke();
    }

    ctx.restore();

    // 3. True 45° hand-beveled anglage rim
    ctx.save();
    tracePath(ctx);
    ctx.strokeStyle = pal.anglageLo;
    ctx.lineWidth = 3.0;
    ctx.stroke();

    tracePath(ctx);
    ctx.strokeStyle = pal.anglageHi;
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.restore();

    // 4. Glashütte Swan-Neck micrometer regulator + Incabloc lyre shock spring
    if (options.swanNeck) {
      const bc = options.swanNeck;
      ctx.save();
      // Swan-neck polished spring arc
      ctx.beginPath();
      ctx.moveTo(bc.x - 16, bc.y - 26);
      ctx.bezierCurveTo(bc.x + 12, bc.y - 30, bc.x + 28, bc.y - 4, bc.x + 12, bc.y + 14);
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.strokeStyle = pal.steelHi;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Adjusting micrometer screw at swan-neck tail
      this.drawBluedScrew(ctx, bc.x + 19, bc.y + 12, 3.6, 0.3, pal);
      ctx.restore();
    }

    // 5. 18k Gold chatons & synthetic ruby jewel bearings
    for (const j of options.jewels) {
      this.drawRubyChaton(ctx, j.x, j.y, j.r, pal, options.spark ?? 0);
    }

    // Incabloc golden lyre spring atop balance center ruby
    if (options.swanNeck) {
      const bc = options.swanNeck;
      ctx.save();
      ctx.translate(bc.x, bc.y);
      ctx.strokeStyle = pal.brassHi;
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.arc(0, 0, 12.2, -2.2, 2.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-4, -10.5);
      ctx.quadraticCurveTo(0, -14.2, 4, -10.5);
      ctx.moveTo(-4, 10.5);
      ctx.quadraticCurveTo(0, 14.2, 4, 10.5);
      ctx.stroke();
      ctx.restore();
    }

    // 6. Thermally blued steel bridge screws
    for (const sc of options.screws) {
      this.drawBluedScrew(ctx, sc.x, sc.y, sc.r, sc.angle, pal);
    }
  }

  /**
   * L5.5: Upper black-polish keyless works steel (stem, Breguet pinion, sliding clutch,
   * flexing cliquet/click, sunburst Ratchet wheel, and Crown wheel tangent at y=150.0).
   */
  private drawKeylessWorks(ctx: CanvasRenderingContext2D, kin: CaliberKinematics, pal: Palette): void {
    const crown = CALIBER_PIVOTS.crown;
    const ratchet = CALIBER_PIVOTS.barrel;
    const clutch = CALIBER_PIVOTS.slidingClutch;
    const breguet = CALIBER_PIVOTS.breguetPinion;

    // 1. Horizontal winding stem along exact y = 150.0 exiting right flank toward crown!
    const clutchShift = kin.settingClutchPulse * -6.0;
    ctx.save();
    ctx.fillStyle = pal.steelLo;
    ctx.fillRect(breguet.x - 10, STEM_AXIS_Y - 5, CALIBER_W - breguet.x + 14, 10);
    const stemGrad = ctx.createLinearGradient(0, STEM_AXIS_Y - 4, 0, STEM_AXIS_Y + 4);
    stemGrad.addColorStop(0, pal.steelHi);
    stemGrad.addColorStop(0.5, pal.steelMid);
    stemGrad.addColorStop(1, pal.steelLo);
    ctx.fillStyle = stemGrad;
    ctx.fillRect(breguet.x - 8, STEM_AXIS_Y - 3.6, CALIBER_W - breguet.x + 12, 7.2);

    // Breguet pinion at crown wheel bottom tangent (y = 150.0)
    ctx.fillStyle = pal.steelHi;
    ctx.fillRect(breguet.x - 6, STEM_AXIS_Y - 8, 12, 16);
    ctx.strokeStyle = pal.steelLo;
    ctx.lineWidth = 1.0;
    for (let tx = -4; tx <= 4; tx += 3) {
      ctx.beginPath();
      ctx.moveTo(breguet.x + tx, STEM_AXIS_Y - 8);
      ctx.lineTo(breguet.x + tx, STEM_AXIS_Y + 8);
      ctx.stroke();
    }

    // Sliding clutch collar at x = 688
    ctx.fillStyle = stemGrad;
    ctx.fillRect(clutch.x - 9 + clutchShift, STEM_AXIS_Y - 10, 18, 20);
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(clutch.x - 9 + clutchShift, STEM_AXIS_Y - 10, 18, 20);
    ctx.restore();

    // 2. Coaxial Sunburst Ratchet Wheel (rotates ONLY on manual crown wind!)
    this.drawSpokedWheel(
      ctx,
      CALIBER_WHEELS.ratchet,
      kin.ratchetAngleRad + this.meshPhases.ratchet.wheelPhase,
      pal,
      { steel: true, sunburst: true }
    );

    // 3. Crown Wheel (meshes with Ratchet, exact bottom tangent y=150.0!)
    this.drawSpokedWheel(
      ctx,
      CALIBER_WHEELS.crown,
      kin.crownAngleRad + this.meshPhases.crown.wheelPhase,
      pal,
      { steel: true, sunburst: true }
    );

    // 4. Center retaining screws on Ratchet & Crown wheels
    this.drawBluedScrew(ctx, ratchet.x, ratchet.y, 9.2, kin.ratchetAngleRad + 0.45, pal);
    this.drawBluedScrew(ctx, crown.x, crown.y, 7.6, kin.crownAngleRad - 0.3, pal);

    // 5. Flexing Click (Cliquet) & curved click spring engaging ratchet teeth
    ctx.save();
    const clickPivotX = ratchet.x - 42;
    const clickPivotY = ratchet.y - 38;
    ctx.translate(clickPivotX, clickPivotY);
    ctx.rotate(-0.18 + kin.cliquetFlex * 0.14);

    // Click body
    ctx.beginPath();
    ctx.moveTo(-6, -4);
    ctx.quadraticCurveTo(10, -8, 22, 5);
    ctx.lineTo(15, 9);
    ctx.quadraticCurveTo(4, 2, -6, 5);
    ctx.closePath();
    ctx.fillStyle = pal.steelHi;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // Blued click screw + curved blued click spring hugging click tail
    ctx.beginPath();
    ctx.moveTo(-2, -3);
    ctx.quadraticCurveTo(-18, 12, -10, 32);
    ctx.strokeStyle = pal.bluedHi;
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.stroke();
    this.drawBluedScrew(ctx, 0, 0, 3.8, 1.1, pal);
    ctx.restore();
  }

  public draw(nowMs: number): void {
    const ctx = this.ctx;
    if (!ctx) return;

    const dtDark = 1;
    this.dark += (this.targetDark - this.dark) * dtDark;
    if (this.winding.settingClutchPulse > 0.01) {
      this.winding.settingClutchPulse *= 0.9;
    } else {
      this.winding.settingClutchPulse = 0;
    }

    const isNight = this.dark > 0.5;
    const pal = getPalette(this.dark);
    const kin = evaluateCaliberState(this.reducedMotion ? 0 : nowMs + this.timeOffsetMs, this.winding);
    this.lastKinematics = kin;

    const w = this.w;
    const h = this.h;
    ctx.clearRect(0, 0, w, h);

    // Main backdrop fill matching mainplate beyond letterbox edge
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

    // L0: Cached Perlage Mainplate
    const plate = this.ensurePlateCache(pal, isNight);
    ctx.drawImage(plate, 0, 0, CALIBER_W, CALIBER_H);

    // L1: Barrel Drum (with winding coil) + Center Wheel
    this.drawBarrelDrum(
      ctx,
      CALIBER_WHEELS.barrel,
      kin.barrelAngleRad + this.meshPhases.barrel.wheelPhase,
      this.winding.reserveRatio,
      pal
    );
    this.drawSpokedWheel(ctx, CALIBER_WHEELS.center, kin.centerAngleRad + this.meshPhases.center.wheelPhase, pal);

    // L2: Third Wheel
    this.drawSpokedWheel(ctx, CALIBER_WHEELS.third, kin.thirdAngleRad + this.meshPhases.third.wheelPhase, pal);

    // L3: Fourth Wheel + 15-Club-Tooth Escape Wheel
    this.drawSpokedWheel(ctx, CALIBER_WHEELS.fourth, kin.fourthAngleRad + this.meshPhases.fourth.wheelPhase, pal);
    this.drawClubEscapeWheel(ctx, CALIBER_WHEELS.escape, kin.escapeAngleRad + this.meshPhases.escape.wheelPhase, pal);

    // L4: Swiss Lever Pallet Fork + Balance Wheel & Breguet Hairspring
    this.drawSwissLeverPalletFork(ctx, kin, pal);
    this.drawBalanceAssembly(ctx, kin, pal);

    // L5: 4 Real Chamfered Bridges (covering ALL 8 pivots!)
    this.drawBridge(ctx, BRIDGES.barrelBridge.polygon, pal, {
      jewels: BRIDGES.barrelBridge.jewels,
      screws: BRIDGES.barrelBridge.screws
    });
    this.drawBridge(ctx, BRIDGES.trainBridge.polygon, pal, {
      jewels: BRIDGES.trainBridge.jewels,
      screws: BRIDGES.trainBridge.screws,
      slender: true
    });
    this.drawBridge(ctx, BRIDGES.palletBridge.polygon, pal, {
      jewels: BRIDGES.palletBridge.jewels,
      screws: BRIDGES.palletBridge.screws,
      spark: kin.rubySpark,
      slender: true
    });
    this.drawBridge(ctx, BRIDGES.balanceBridge.polygon, pal, {
      jewels: BRIDGES.balanceBridge.jewels,
      screws: BRIDGES.balanceBridge.screws,
      fleurisanne: true,
      swanNeck: CALIBER_PIVOTS.balance,
      spark: isNight ? 0.14 : 0
    });

    // L5.5: Upper Black-Polish Winding Steel (Ratchet, Crown, Cliquet, Stem, Breguet Pinion, Clutch)
    this.drawKeylessWorks(ctx, kin, pal);

    ctx.restore();

    // L6: Anti-Reflective Sapphire Crystal & Pointer-Driven Loupe Specular Sweep
    const sx = w * (0.15 + this.ptrX * 0.7);
    const sy = h * (0.05 + this.ptrY * 0.45);
    const glass = ctx.createLinearGradient(sx - w * 0.45, sy - h * 0.4, sx + w * 0.45, sy + h * 0.9);
    glass.addColorStop(0, isNight ? 'rgba(220, 232, 255, 0.08)' : 'rgba(255, 252, 244, 0.13)');
    glass.addColorStop(0.28, 'rgba(255, 252, 244, 0.02)');
    glass.addColorStop(0.5, 'transparent');
    glass.addColorStop(0.62, isNight ? 'rgba(228, 190, 122, 0.045)' : 'rgba(195, 220, 250, 0.065)');
    glass.addColorStop(1, 'rgba(0, 0, 0, 0.22)');
    ctx.fillStyle = glass;
    ctx.fillRect(0, 0, w, h);

    // Inner recessed sapphire bevel vignette
    ctx.strokeStyle = isNight ? 'rgba(228, 186, 118, 0.22)' : 'rgba(255, 250, 232, 0.3)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(0.75, 0.75, w - 1.5, h - 1.5);
  }
}
