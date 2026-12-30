/**
 * High-DPI procedural Cal. 1440 horology exhibition movement rendered directly inside
 * the 180° Reverso backplate sapphire window.
 * Features: Côtes de Genève brushed stripes, interlocking involute-tooth spoked gears,
 * blued-steel screws, ruby jewel bearings, and a 2.5 Hz oscillating balance wheel with spiral hairspring.
 * Zero external assets, razor-sharp on every DPR (1440px -> 320px), reacts live to Day/Night theme!
 */
export class ExhibitionMovementCanvas {
  private ctx: CanvasRenderingContext2D | null;
  private rafId: number | null = null;
  private running = false;
  private dark = 0;
  private targetDark = 0;
  private startMs = performance.now();
  private reducedMotion = false;
  private w = 400;
  private h = 180;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d');
    this.reducedMotion =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    this.resize();
  }

  public setTheme(isDark: boolean): void {
    this.targetDark = isDark ? 1 : 0;
    if (this.reducedMotion) this.dark = this.targetDark;
    if (!this.running) this.draw(performance.now());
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
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = Math.max(200, Math.round(rect.width || 480));
    this.h = Math.max(110, Math.round(rect.height || 180));
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    if (this.ctx) {
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    this.draw(performance.now());
  }

  private lerp(a: number, b: number, t: number): number {
    return a + (b - a) * t;
  }

  private drawGear(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    outerR: number,
    teeth: number,
    angle: number,
    spokes: number,
    colorHi: string,
    colorLo: string,
    rubyColor: string,
    rimColor: string
  ): void {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    const rootR = outerR * 0.86;
    const innerR = outerR * 0.72;
    const hubR = outerR * 0.24;
    const step = (Math.PI * 2) / teeth;

    // Gear drop shadow
    ctx.save();
    ctx.translate(1.5, 2.5);
    ctx.beginPath();
    ctx.arc(0, 0, outerR * 0.96, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
    ctx.fill();
    ctx.restore();

    // Involute-ish gear tooth profile
    ctx.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a0 = i * step;
      const a1 = a0 + step * 0.18;
      const a2 = a0 + step * 0.32;
      const a3 = a0 + step * 0.56;
      const a4 = a0 + step * 0.7;
      if (i === 0) ctx.moveTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
      else ctx.lineTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
      ctx.lineTo(Math.cos(a1) * (rootR + (outerR - rootR) * 0.55), Math.sin(a1) * (rootR + (outerR - rootR) * 0.55));
      ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
      ctx.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
      ctx.lineTo(Math.cos(a4) * (rootR + (outerR - rootR) * 0.55), Math.sin(a4) * (rootR + (outerR - rootR) * 0.55));
      ctx.lineTo(Math.cos(a0 + step * 0.88) * rootR, Math.sin(a0 + step * 0.88) * rootR);
    }
    ctx.closePath();

    // Cutout spoke holes using evenodd fill
    if (spokes > 0) {
      const gap = (Math.PI * 2) / spokes;
      const pad = 0.22;
      for (let s = 0; s < spokes; s++) {
        const s0 = s * gap + pad;
        const s1 = (s + 1) * gap - pad;
        ctx.moveTo(Math.cos(s0) * innerR, Math.sin(s0) * innerR);
        ctx.arc(0, 0, innerR, s0, s1, false);
        ctx.arc(0, 0, hubR * 1.15, s1, s0, true);
        ctx.closePath();
      }
    }

    const grad = ctx.createLinearGradient(-outerR, -outerR, outerR, outerR);
    grad.addColorStop(0, colorHi);
    grad.addColorStop(0.5, colorLo);
    grad.addColorStop(1, rimColor);
    ctx.fillStyle = grad;
    ctx.fill('evenodd');

    ctx.strokeStyle = 'rgba(255, 250, 232, 0.22)';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // Center chaton & ruby jewel bearing
    ctx.beginPath();
    ctx.arc(0, 0, hubR * 0.65, 0, Math.PI * 2);
    ctx.fillStyle = colorHi;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, hubR * 0.42, 0, Math.PI * 2);
    const rg = ctx.createRadialGradient(-hubR * 0.12, -hubR * 0.12, 1, 0, 0, hubR * 0.45);
    rg.addColorStop(0, '#f25772');
    rg.addColorStop(0.45, rubyColor);
    rg.addColorStop(1, '#3b0610');
    ctx.fillStyle = rg;
    ctx.fill();

    ctx.restore();
  }

  private drawBluedScrew(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, slotAngle = 0.6): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 0.5, 0, 0, r);
    g.addColorStop(0, '#6a97d4');
    g.addColorStop(0.5, '#1d3c68');
    g.addColorStop(1, '#0c192b');
    ctx.fillStyle = g;
    ctx.fill();

    ctx.rotate(slotAngle);
    ctx.strokeStyle = 'rgba(5, 10, 18, 0.85)';
    ctx.lineWidth = Math.max(1.1, r * 0.24);
    ctx.beginPath();
    ctx.moveTo(-r * 0.78, 0);
    ctx.lineTo(r * 0.78, 0);
    ctx.stroke();
    ctx.restore();
  }

  public draw(nowMs: number): void {
    const ctx = this.ctx;
    if (!ctx) return;

    this.dark += (this.targetDark - this.dark) * (this.reducedMotion ? 1 : 0.12);
    const d = this.dark;
    const t = this.reducedMotion ? 0 : (nowMs - this.startMs) * 0.001;
    const w = this.w;
    const h = this.h;
    const scale = Math.min(w / 520, h / 195);

    ctx.clearRect(0, 0, w, h);

    // 1. Recessed mainplate (deep slate-anthracite with subtle brushed concentric perlage)
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, d > 0.5 ? '#121316' : '#25262a');
    bgGrad.addColorStop(1, d > 0.5 ? '#0b0c0e' : '#18191c');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle perlage circles on mainplate
    ctx.strokeStyle = d > 0.5 ? 'rgba(228, 182, 105, 0.035)' : 'rgba(255, 248, 224, 0.045)';
    ctx.lineWidth = 0.8;
    for (let px = 12; px < w + 24; px += 22) {
      for (let py = 12; py < h + 24; py += 22) {
        ctx.beginPath();
        ctx.arc(px, py, 10, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Color palette interpolating cleanly between Champagne Brass (Day) & Aged Bronze/Gunmetal (Night)
    const bHi = d > 0.5 ? '#dfc076' : '#f4dfa0';
    const bMid = d > 0.5 ? '#9e7d47' : '#c7a45c';
    const bLo = d > 0.5 ? '#5b4624' : '#8d6d32';
    const ruby = d > 0.5 ? '#d63350' : '#9b1b30';
    const steelHi = d > 0.5 ? '#aeb8c6' : '#cad2dc';
    const steelLo = d > 0.5 ? '#484f59' : '#68717e';

    const cx = w / 2;
    const cy = h * 0.52;

    // 2. Interlocking Gear Train (behind bridges & balance wheel)
    this.drawGear(ctx, cx - 154 * scale, cy + 4 * scale, 56 * scale, 32, t * 0.18, 6, bHi, bMid, ruby, bLo);
    this.drawGear(ctx, cx - 78 * scale, cy - 22 * scale, 34 * scale, 20, -t * 0.29 + 0.18, 5, steelHi, steelLo, ruby, '#2b3038');
    this.drawGear(ctx, cx + 150 * scale, cy + 2 * scale, 52 * scale, 30, t * 0.21, 5, bHi, bMid, ruby, bLo);
    this.drawGear(ctx, cx + 80 * scale, cy - 18 * scale, 36 * scale, 21, -t * 0.3 + 0.1, 5, bHi, bMid, ruby, bLo);

    // 3. Sculpted Left & Right Côtes de Genève Bridges
    const drawBridge = (bx: number, bw: number, mirror: boolean) => {
      ctx.save();
      ctx.beginPath();
      if (!mirror) {
        ctx.roundRect(bx, h * 0.08, bw, h * 0.84, [8, 28 * scale, 48 * scale, 8]);
      } else {
        ctx.roundRect(bx, h * 0.08, bw, h * 0.84, [28 * scale, 8, 8, 48 * scale]);
      }
      ctx.save();
      ctx.clip();

      // Geneva stripe vertical bands
      const stripeW = Math.max(12, 18 * scale);
      for (let sx = bx - stripeW; sx < bx + bw + stripeW; sx += stripeW) {
        const sg = ctx.createLinearGradient(sx, 0, sx + stripeW, 0);
        if (d > 0.5) {
          sg.addColorStop(0, '#2a2824');
          sg.addColorStop(0.45, '#464139');
          sg.addColorStop(0.7, '#34302a');
          sg.addColorStop(1, '#201e1b');
        } else {
          sg.addColorStop(0, '#b5a992');
          sg.addColorStop(0.45, '#ded4be');
          sg.addColorStop(0.7, '#c7baa2');
          sg.addColorStop(1, '#9d9078');
        }
        ctx.fillStyle = sg;
        ctx.fillRect(sx, 0, stripeW, h);
      }
      ctx.restore();

      // Chamfered anglage rim highlight
      ctx.strokeStyle = d > 0.5 ? 'rgba(228, 182, 105, 0.42)' : 'rgba(255, 250, 232, 0.6)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    };

    const bridgeW = w < 420 ? Math.max(44, w * 0.175) : Math.max(66, w * 0.25);
    drawBridge(-8, bridgeW, false);
    drawBridge(w - bridgeW + 8, bridgeW, true);

    // Bridge blued-steel screws
    const sr = Math.max(3.2, 5.2 * scale);
    this.drawBluedScrew(ctx, w < 420 ? 15 : 22, h * 0.24, sr, 0.4);
    this.drawBluedScrew(ctx, w < 420 ? 15 : 22, h * 0.76, sr, 1.3);
    if (w >= 420) {
      this.drawBluedScrew(ctx, bridgeW - 24, h * 0.34, sr, -0.5);
    }
    this.drawBluedScrew(ctx, w - (w < 420 ? 15 : 22), h * 0.24, sr, 0.9);
    this.drawBluedScrew(ctx, w - (w < 420 ? 15 : 22), h * 0.76, sr, 2.1);
    if (w >= 420) {
      this.drawBluedScrew(ctx, w - bridgeW + 24, h * 0.34, sr, 0.2);
    }

    // 4. Center 2.5 Hz (18,000 vph) Free-Sprung Balance Wheel + Blued-Steel Spiral Hairspring
    const bR = Math.max(34, 46 * scale);
    const osc = Math.sin(t * Math.PI * 5) * 1.18;

    ctx.save();
    ctx.translate(cx, cy - 8 * scale);

    // Recessed balance well shadow
    ctx.beginPath();
    ctx.arc(0, 0, bR + 7 * scale, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.fill();

    // Breathing blued-steel spiral hairspring
    const breath = 1 + Math.sin(t * Math.PI * 5) * 0.045;
    ctx.save();
    ctx.scale(breath, breath);
    ctx.beginPath();
    const turns = 4.2;
    const steps = 110;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const a = u * turns * Math.PI * 2;
      const r = 6 * scale + u * (bR * 0.62 - 6 * scale);
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = d > 0.5 ? '#5f90d1' : '#2a5896';
    ctx.lineWidth = Math.max(1.0, 1.3 * scale);
    ctx.stroke();
    ctx.restore();

    // Oscillating balance rim + micro timing weights
    ctx.save();
    ctx.rotate(osc);
    ctx.beginPath();
    ctx.arc(0, 0, bR, 0, Math.PI * 2);
    ctx.strokeStyle = bHi;
    ctx.lineWidth = Math.max(3.5, 5.2 * scale);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, bR, 0, Math.PI * 2);
    ctx.strokeStyle = bLo;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Balance crossbar
    ctx.fillStyle = bMid;
    ctx.fillRect(-bR, -2 * scale, bR * 2, 4 * scale);

    // 8 timing screws around balance rim
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI * 2) / 8;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * (bR + 2.5 * scale), Math.sin(a) * (bR + 2.5 * scale), 1.8 * scale, 0, Math.PI * 2);
      ctx.fillStyle = bHi;
      ctx.fill();
    }
    ctx.restore();

    // Diagonal brushed balance cock bridge + glowing ruby shock jewel
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-bR * 1.15, bR * 0.14);
    ctx.quadraticCurveTo(0, -4 * scale, bR * 1.1, -bR * 0.08);
    ctx.strokeStyle = d > 0.5 ? 'rgba(20, 20, 22, 0.7)' : 'rgba(18, 16, 12, 0.42)';
    ctx.lineWidth = 9 * scale;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-bR * 1.15, bR * 0.14 - 1.5);
    ctx.quadraticCurveTo(0, -4 * scale - 1.5, bR * 1.1, -bR * 0.08 - 1.5);
    ctx.strokeStyle = bMid;
    ctx.lineWidth = 6.5 * scale;
    ctx.stroke();

    // Central incabloc ruby jewel
    const jr = Math.max(5, 7 * scale);
    ctx.beginPath();
    ctx.arc(0, 0, jr + 2.2, 0, Math.PI * 2);
    ctx.fillStyle = bHi;
    ctx.fill();

    const jg = ctx.createRadialGradient(-jr * 0.3, -jr * 0.3, 1, 0, 0, jr);
    jg.addColorStop(0, '#ff6d87');
    jg.addColorStop(0.45, ruby);
    jg.addColorStop(1, '#36040d');
    ctx.beginPath();
    ctx.arc(0, 0, jr, 0, Math.PI * 2);
    ctx.fillStyle = jg;
    ctx.fill();
    ctx.restore();

    ctx.restore();

    // 5. Subtle diagonal sapphire crystal glass reflection
    const glassGrad = ctx.createLinearGradient(0, 0, w * 0.7, h);
    glassGrad.addColorStop(0, 'rgba(255, 252, 244, 0.09)');
    glassGrad.addColorStop(0.32, 'rgba(255, 252, 244, 0.02)');
    glassGrad.addColorStop(0.48, 'transparent');
    glassGrad.addColorStop(0.56, `rgba(255, 248, 224, ${this.lerp(0.05, 0.03, d)})`);
    glassGrad.addColorStop(1, 'rgba(0, 0, 0, 0.18)');
    ctx.fillStyle = glassGrad;
    ctx.fillRect(0, 0, w, h);
  }
}
