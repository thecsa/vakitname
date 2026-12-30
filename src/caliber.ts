/**
 * VAKİTNAME Cal. 1440 — Parametric Horological Geometry & Kinematics Engine
 * Virtual caliber plate: 720 × 300 (exact 2.40:1 exhibition ratio).
 * Every gear center is derived parametrically from module × teeth pitch radii
 * so meshing errors stay <= 1e-10 px and the Crown Wheel sits tangent at y = 150.0.
 */

export const CALIBER_W = 720;
export const CALIBER_H = 300;
export const STEM_AXIS_Y = 150.0;

export interface Pt {
  readonly x: number;
  readonly y: number;
}

export interface WheelSpec {
  readonly id: 'barrel' | 'ratchet' | 'crown' | 'center' | 'third' | 'fourth' | 'escape';
  readonly center: Pt;
  readonly teeth: number;
  readonly module: number;
  readonly pitchR: number;
  readonly outerR: number;
  readonly rootR: number;
  readonly pinionTeeth?: number;
  readonly pinionModule?: number;
  readonly pinionPitchR?: number;
  readonly pinionOuterR?: number;
  readonly pinionRootR?: number;
  readonly spokes: number;
  readonly direction: 1 | -1;
}

export interface BridgeSpec {
  readonly id: 'barrelBridge' | 'trainBridge' | 'palletBridge' | 'balanceCock';
  readonly label: string;
  readonly polygon: readonly Pt[];
  readonly pivots: readonly Pt[];
  readonly screws: readonly { readonly x: number; readonly y: number; readonly r: number; readonly angle: number }[];
  readonly jewels: readonly { readonly x: number; readonly y: number; readonly r: number }[];
}

export interface WindingState {
  crownAngleRad: number;
  ratchetAngleRad: number;
  cliquetFlex: number;
  settingClutchPulse: number;
  reserveRatio: number; // 0.0 -> 1.0 visual spring coil tension
  lastWindMs: number;
}

export interface CaliberKinematics {
  readonly tSec: number;
  readonly beatIndex: number;
  readonly beatProgressMs: number; // 0..200
  readonly phaseName: 'A_LIFT' | 'B_DROP' | 'C_SETTLE' | 'D_LOCK';
  readonly balanceAngleRad: number;
  readonly hairspringScale: number;
  readonly palletAngleRad: number;
  readonly escapeAngleRad: number;
  readonly fourthAngleRad: number;
  readonly thirdAngleRad: number;
  readonly centerAngleRad: number;
  readonly barrelAngleRad: number;
  readonly ratchetAngleRad: number;
  readonly crownAngleRad: number;
  readonly cliquetFlex: number;
  readonly rubySpark: number; // 0..1 on impulse/drop impact
  readonly slitGlint: number; // 0..1 front 6mm sapphire flank pulse
  readonly settingClutchPulse: number;
  readonly phaseRatios: {
    readonly escapePerBeatDeg: number;
    readonly fourthOverEscape: number;
    readonly thirdOverEscape: number;
    readonly centerOverEscape: number;
    readonly barrelOverEscape: number;
    readonly ratchetOverCrown: number;
  };
}

export const DEG2RAD = Math.PI / 180;
export const RAD2DEG = 180 / Math.PI;

export function placeAtAngle(origin: Pt, dist: number, angleDeg: number): Pt {
  const rad = angleDeg * DEG2RAD;
  return {
    x: origin.x + dist * Math.cos(rad),
    y: origin.y + dist * Math.sin(rad)
  };
}

export function distPts(a: Pt, b: Pt): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

// ============================================================================
// PARAMETRIC GEAR TRAIN CENTERS (zero rounding — err <= 1e-10 px)
// ============================================================================

const BARREL_CENTER: Pt = { x: 562, y: 158 };
const BARREL_PITCH_R = (72 * 2.15) / 2; // 77.4
const RATCHET_PITCH_R = (48 * 2.1) / 2; // 50.4
const CROWN_PITCH_R = (32 * 2.1) / 2; // 33.6
const CROWN_RATCHET_DIST = RATCHET_PITCH_R + CROWN_PITCH_R; // 84.0
const CROWN_Y = STEM_AXIS_Y - CROWN_PITCH_R; // 116.4 (bottom tangent exact y=150.0)
const CROWN_DX = Math.sqrt(CROWN_RATCHET_DIST * CROWN_RATCHET_DIST - (CROWN_Y - BARREL_CENTER.y) ** 2);
const CROWN_CENTER: Pt = { x: BARREL_CENTER.x + CROWN_DX, y: CROWN_Y };

const BREGUET_PINION: Pt = { x: CROWN_CENTER.x, y: STEM_AXIS_Y };
const SLIDING_CLUTCH: Pt = { x: 688.0, y: STEM_AXIS_Y };

const CENTER_PINION_R = (12 * 2.15) / 2; // 12.9
const CENTER_WHEEL_R = (64 * 2.0) / 2; // 64.0
const CENTER_CENTER: Pt = placeAtAngle(BARREL_CENTER, BARREL_PITCH_R + CENTER_PINION_R, 173.5); // d = 90.3

const THIRD_PINION_R = (8 * 2.0) / 2; // 8.0
const THIRD_WHEEL_R = (60 * 1.95) / 2; // 58.5
const THIRD_CENTER: Pt = placeAtAngle(CENTER_CENTER, CENTER_WHEEL_R + THIRD_PINION_R, -150.0); // d = 72.0

const FOURTH_PINION_R = (8 * 1.95) / 2; // 7.8
const FOURTH_WHEEL_R = (70 * 1.85) / 2; // 64.75
const FOURTH_CENTER: Pt = placeAtAngle(THIRD_CENTER, THIRD_WHEEL_R + FOURTH_PINION_R, 148.0); // d = 66.3

const ESCAPE_PINION_R = (7 * 1.85) / 2; // 6.475
const ESCAPE_OUTER_R = 38.0;
const ESCAPE_CENTER: Pt = placeAtAngle(FOURTH_CENTER, FOURTH_WHEEL_R + ESCAPE_PINION_R, -156.0); // d = 71.225

// Swiss lever escapement tangent geometry: d(escape, pallet) = r_e / cos(30°)
const PALLET_DIST = ESCAPE_OUTER_R / Math.cos(30 * DEG2RAD);
const PALLET_CENTER: Pt = placeAtAngle(ESCAPE_CENTER, PALLET_DIST, 168.0);

// Balance sits strictly horizontal left of pallet at exact 89.5 px distance
const BALANCE_PALLET_DIST = 89.5;
const BALANCE_CENTER: Pt = { x: PALLET_CENTER.x - BALANCE_PALLET_DIST, y: PALLET_CENTER.y };

export const CALIBER_PIVOTS = {
  barrel: BARREL_CENTER,
  crown: CROWN_CENTER,
  breguetPinion: BREGUET_PINION,
  slidingClutch: SLIDING_CLUTCH,
  center: CENTER_CENTER,
  third: THIRD_CENTER,
  fourth: FOURTH_CENTER,
  escape: ESCAPE_CENTER,
  pallet: PALLET_CENTER,
  balance: BALANCE_CENTER
} as const;

export const CALIBER_WHEELS: Record<WheelSpec['id'], WheelSpec> = {
  barrel: {
    id: 'barrel',
    center: BARREL_CENTER,
    teeth: 72,
    module: 2.15,
    pitchR: BARREL_PITCH_R,
    outerR: BARREL_PITCH_R + 2.15 * 0.9,
    rootR: BARREL_PITCH_R - 2.15 * 1.15,
    spokes: 0,
    direction: 1
  },
  ratchet: {
    id: 'ratchet',
    center: BARREL_CENTER,
    teeth: 48,
    module: 2.1,
    pitchR: RATCHET_PITCH_R,
    outerR: RATCHET_PITCH_R + 2.1 * 0.92,
    rootR: RATCHET_PITCH_R - 2.1 * 1.08,
    spokes: 0,
    direction: -1
  },
  crown: {
    id: 'crown',
    center: CROWN_CENTER,
    teeth: 32,
    module: 2.1,
    pitchR: CROWN_PITCH_R,
    outerR: CROWN_PITCH_R + 2.1 * 0.9,
    rootR: CROWN_PITCH_R - 2.1 * 1.1,
    spokes: 0,
    direction: 1
  },
  center: {
    id: 'center',
    center: CENTER_CENTER,
    teeth: 64,
    module: 2.0,
    pitchR: CENTER_WHEEL_R,
    outerR: CENTER_WHEEL_R + 2.0 * 0.85,
    rootR: CENTER_WHEEL_R - 2.0 * 1.15,
    pinionTeeth: 12,
    pinionModule: 2.15,
    pinionPitchR: CENTER_PINION_R,
    pinionOuterR: CENTER_PINION_R + 2.15 * 0.85,
    pinionRootR: CENTER_PINION_R - 2.15 * 1.15,
    spokes: 5,
    direction: -1
  },
  third: {
    id: 'third',
    center: THIRD_CENTER,
    teeth: 60,
    module: 1.95,
    pitchR: THIRD_WHEEL_R,
    outerR: THIRD_WHEEL_R + 1.95 * 0.85,
    rootR: THIRD_WHEEL_R - 1.95 * 1.15,
    pinionTeeth: 8,
    pinionModule: 2.0,
    pinionPitchR: THIRD_PINION_R,
    pinionOuterR: THIRD_PINION_R + 2.0 * 0.85,
    pinionRootR: THIRD_PINION_R - 2.0 * 1.15,
    spokes: 5,
    direction: 1
  },
  fourth: {
    id: 'fourth',
    center: FOURTH_CENTER,
    teeth: 70,
    module: 1.85,
    pitchR: FOURTH_WHEEL_R,
    outerR: FOURTH_WHEEL_R + 1.85 * 0.85,
    rootR: FOURTH_WHEEL_R - 1.85 * 1.15,
    pinionTeeth: 8,
    pinionModule: 1.95,
    pinionPitchR: FOURTH_PINION_R,
    pinionOuterR: FOURTH_PINION_R + 1.95 * 0.85,
    pinionRootR: FOURTH_PINION_R - 1.95 * 1.15,
    spokes: 5,
    direction: -1
  },
  escape: {
    id: 'escape',
    center: ESCAPE_CENTER,
    teeth: 15,
    module: 1.85,
    pitchR: ESCAPE_OUTER_R,
    outerR: ESCAPE_OUTER_R,
    rootR: 25.5,
    pinionTeeth: 7,
    pinionModule: 1.85,
    pinionPitchR: ESCAPE_PINION_R,
    pinionOuterR: ESCAPE_PINION_R + 1.85 * 0.85,
    pinionRootR: ESCAPE_PINION_R - 1.85 * 1.15,
    spokes: 3,
    direction: 1
  }
};

// ============================================================================
// SWISS LEVER ESCAPEMENT SPEC (Exact Law-of-Sines Closure)
// ============================================================================

const ALPHA_P_DEG = 5.5; // Pallet semi-angle (±5.5° = 11.0° total sweep)
const BETA_LIFT_DEG = 26.0; // Balance roller lift semi-angle
const GAMMA_DEG = ALPHA_P_DEG + BETA_LIFT_DEG; // 31.5°
const R_ARM = ESCAPE_OUTER_R * Math.tan(30 * DEG2RAD); // 21.9393...
const HALF_TOOTH_PITCH_ARC = (Math.PI * ESCAPE_OUTER_R) / 15; // 7.9587...
const STONE_SWEEP_ARC = R_ARM * (2 * ALPHA_P_DEG * DEG2RAD); // 4.212 px < 7.959 px

const R_IMP = (BALANCE_PALLET_DIST * Math.sin(ALPHA_P_DEG * DEG2RAD)) / Math.sin(GAMMA_DEG * DEG2RAD);
const L_SLOT_EXIT = (BALANCE_PALLET_DIST * Math.sin(BETA_LIFT_DEG * DEG2RAD)) / Math.sin(GAMMA_DEG * DEG2RAD);
const L_SLOT_CENTER = BALANCE_PALLET_DIST - R_IMP;
const L_FORK_TIP = 78.59;
const R_SAFETY = 10.67;
const L_DART = 78.03;
const DART_CLEARANCE = BALANCE_PALLET_DIST - (L_DART + R_SAFETY); // Exact 0.80 px!

export const ESCAPEMENT_SPEC = {
  alphaPDeg: ALPHA_P_DEG,
  betaLiftDeg: BETA_LIFT_DEG,
  gammaDeg: GAMMA_DEG,
  escapeOuterR: ESCAPE_OUTER_R,
  palletDist: PALLET_DIST,
  balancePalletDist: BALANCE_PALLET_DIST,
  rArm: R_ARM,
  halfToothPitchArc: HALF_TOOTH_PITCH_ARC,
  stoneSweepArc: STONE_SWEEP_ARC,
  elbowDeg: 12.0,
  rImp: R_IMP,
  lSlotExit: L_SLOT_EXIT,
  lSlotCenter: L_SLOT_CENTER,
  lForkTip: L_FORK_TIP,
  rSafety: R_SAFETY,
  lDart: L_DART,
  dartClearance: DART_CLEARANCE,
  balanceR: 62.0,
  balanceWeightedR: 64.5,
  beatMs: 200, // 18,000 vph = 5 beats/s = 2.5 Hz full oscillation
  escapeStepDeg: 12.0 // 360 / (15 * 2) = 12.000° per beat
} as const;

// ============================================================================
// 4 AUTHENTIC SCULPTED BRIDGES — COVERING ALL 8 HOROLOGICAL PIVOTS
// Slender haute-horlogerie finger contours so wheels, 15-club-tooth escape wheel,
// ruby pallet stones, balance rim & Breguet hairspring remain vividly exposed!
// ============================================================================

export const BRIDGES: Record<BridgeSpec['id'], BridgeSpec> = {
  // 1. Barrel & Keyless Works Bridge (scalloped left contour exposes center wheel mesh!)
  barrelBridge: {
    id: 'barrelBridge',
    label: 'Barrel & Keyless Bridge',
    polygon: [
      { x: 514, y: 74 },
      { x: 598, y: 66 },
      { x: 678, y: 78 },
      { x: 690, y: 122 },
      { x: 682, y: 174 },
      { x: 644, y: 196 },
      { x: 596, y: 236 },
      { x: 534, y: 232 },
      { x: 510, y: 188 },
      { x: 512, y: 124 }
    ],
    pivots: [BARREL_CENTER, CROWN_CENTER],
    screws: [
      { x: 534, y: 92, r: 6.4, angle: 0.55 },
      { x: 548, y: 218, r: 6.4, angle: -0.78 },
      { x: 666, y: 98, r: 5.8, angle: 1.15 },
      { x: 616, y: 186, r: 5.0, angle: 0.25 }
    ],
    jewels: [
      { x: BARREL_CENTER.x, y: BARREL_CENTER.y, r: 8.2 },
      { x: CROWN_CENTER.x, y: CROWN_CENTER.y, r: 6.6 }
    ]
  },

  // 2. Slender S-Curved Finger Train Bridge (exposes golden rims of center, third, fourth & club-tooth escape wheel!)
  trainBridge: {
    id: 'trainBridge',
    label: 'Gear Train Bridge',
    polygon: [
      { x: ESCAPE_CENTER.x - 12, y: ESCAPE_CENTER.y - 16 },
      { x: ESCAPE_CENTER.x + 12, y: ESCAPE_CENTER.y - 18 },
      { x: THIRD_CENTER.x - 12, y: THIRD_CENTER.y - 14 },
      { x: THIRD_CENTER.x + 14, y: THIRD_CENTER.y - 12 },
      { x: CENTER_CENTER.x - 4, y: CENTER_CENTER.y - 16 },
      { x: CENTER_CENTER.x + 18, y: CENTER_CENTER.y - 8 },
      { x: CENTER_CENTER.x + 18, y: CENTER_CENTER.y + 18 },
      { x: CENTER_CENTER.x - 6, y: CENTER_CENTER.y + 20 },
      { x: FOURTH_CENTER.x + 16, y: FOURTH_CENTER.y + 18 },
      { x: FOURTH_CENTER.x - 14, y: FOURTH_CENTER.y + 16 },
      { x: ESCAPE_CENTER.x + 10, y: ESCAPE_CENTER.y + 16 },
      { x: ESCAPE_CENTER.x - 13, y: ESCAPE_CENTER.y + 12 }
    ],
    pivots: [CENTER_CENTER, THIRD_CENTER, FOURTH_CENTER, ESCAPE_CENTER],
    screws: [
      { x: CENTER_CENTER.x + 10, y: CENTER_CENTER.y + 12, r: 5.0, angle: 0.92 },
      { x: FOURTH_CENTER.x + 8, y: FOURTH_CENTER.y + 11, r: 4.5, angle: -0.45 },
      { x: THIRD_CENTER.x + 6, y: THIRD_CENTER.y - 8, r: 4.5, angle: 1.55 }
    ],
    jewels: [
      { x: CENTER_CENTER.x, y: CENTER_CENTER.y, r: 6.8 },
      { x: THIRD_CENTER.x, y: THIRD_CENTER.y, r: 5.8 },
      { x: FOURTH_CENTER.x, y: FOURTH_CENTER.y, r: 5.6 },
      { x: ESCAPE_CENTER.x, y: ESCAPE_CENTER.y, r: 5.2 }
    ]
  },

  // 3. Minimal Hourglass Swiss Pallet Bridge (pont d'ancre) — keeps ruby entry/exit stones 100% open!
  palletBridge: {
    id: 'palletBridge',
    label: 'Pallet Bridge',
    polygon: [
      { x: PALLET_CENTER.x - 11, y: PALLET_CENTER.y - 26 },
      { x: PALLET_CENTER.x + 11, y: PALLET_CENTER.y - 26 },
      { x: PALLET_CENTER.x + 10, y: PALLET_CENTER.y + 26 },
      { x: PALLET_CENTER.x - 10, y: PALLET_CENTER.y + 26 }
    ],
    pivots: [PALLET_CENTER],
    screws: [
      { x: PALLET_CENTER.x + 1, y: PALLET_CENTER.y - 18, r: 3.8, angle: -0.6 },
      { x: PALLET_CENTER.x - 1, y: PALLET_CENTER.y + 18, r: 3.8, angle: 0.85 }
    ],
    jewels: [
      { x: PALLET_CENTER.x, y: PALLET_CENTER.y, r: 4.8 }
    ]
  },

  // 4. Sculpted Tapered Fleurisanne Balance Cock (base x=20..76 -> slender 24px neck reveals balance rim & hairspring!)
  balanceCock: {
    id: 'balanceCock',
    label: 'Balance Cock',
    polygon: [
      { x: 20, y: Math.max(58, BALANCE_CENTER.y - 54) },
      { x: 64, y: Math.max(66, BALANCE_CENTER.y - 46) },
      { x: BALANCE_CENTER.x - 14, y: BALANCE_CENTER.y - 15 },
      { x: BALANCE_CENTER.x + 14, y: BALANCE_CENTER.y - 13 },
      { x: BALANCE_CENTER.x + 20, y: BALANCE_CENTER.y },
      { x: BALANCE_CENTER.x + 14, y: BALANCE_CENTER.y + 13 },
      { x: BALANCE_CENTER.x - 14, y: BALANCE_CENTER.y + 15 },
      { x: 64, y: Math.min(252, BALANCE_CENTER.y + 46) },
      { x: 20, y: Math.min(260, BALANCE_CENTER.y + 54) }
    ],
    pivots: [BALANCE_CENTER],
    screws: [
      { x: 38, y: Math.max(76, BALANCE_CENTER.y - 34), r: 6.4, angle: 0.38 },
      { x: 38, y: Math.min(242, BALANCE_CENTER.y + 34), r: 6.4, angle: -1.12 },
      { x: 76, y: BALANCE_CENTER.y, r: 4.2, angle: 0.65 }
    ],
    jewels: [
      { x: BALANCE_CENTER.x, y: BALANCE_CENTER.y, r: 8.2 }
    ]
  }
};

// Re-verify train bridge polygon actually encloses all 4 pivots with margin (in case of future tweaks)
export function isPointInPolygon(pt: Pt, poly: readonly Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect = yi > pt.y !== yj > pt.y && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Computes static tooth mesh phase offsets so every mating gear tooth drops
 * cleanly into its partner's tooth space at angle = 0.
 */
export function computeMeshPhases(): Record<WheelSpec['id'], number> {
  const halfSpace = (teeth: number) => Math.PI / teeth;
  return {
    barrel: 0,
    ratchet: 0.14,
    crown: halfSpace(CALIBER_WHEELS.crown.teeth) - (CALIBER_WHEELS.ratchet.teeth / CALIBER_WHEELS.crown.teeth) * 0.14,
    center: halfSpace(CALIBER_WHEELS.center.teeth),
    third: halfSpace(CALIBER_WHEELS.third.teeth) + 0.08,
    fourth: halfSpace(CALIBER_WHEELS.fourth.teeth) - 0.06,
    escape: halfSpace(CALIBER_WHEELS.escape.teeth) * 0.45
  };
}

// ============================================================================
// WINDING STATE (Keyless Works strictly isolated from Barrel Drum & Going Train)
// ============================================================================

export function createInitialWindingState(): WindingState {
  return {
    crownAngleRad: 0,
    ratchetAngleRad: 0,
    cliquetFlex: 0,
    settingClutchPulse: 0,
    reserveRatio: 0.68,
    lastWindMs: 0
  };
}

const CLIQUET_TOOTH_STEP_RAD = (360 / 48) * DEG2RAD; // 7.5° per ratchet tooth

export function applyCrownWind(state: WindingState, deltaCrownRad: number, nowMs = 0): WindingState {
  const nextCrown = state.crownAngleRad + deltaCrownRad;
  // Exact tooth ratio: Z_crown / Z_ratchet = 32 / 48 = 2 / 3 (opposite rotation)
  const nextRatchet = state.ratchetAngleRad - deltaCrownRad * (32 / 48);
  const toothPhase = Math.abs(nextRatchet % CLIQUET_TOOTH_STEP_RAD) / CLIQUET_TOOTH_STEP_RAD;
  const cliquetFlex = Math.sin(toothPhase * Math.PI);
  const nextReserve = Math.max(0.2, Math.min(1.0, state.reserveRatio + Math.abs(deltaCrownRad) * 0.04));
  return {
    crownAngleRad: nextCrown,
    ratchetAngleRad: nextRatchet,
    cliquetFlex,
    settingClutchPulse: state.settingClutchPulse,
    reserveRatio: nextReserve,
    lastWindMs: nowMs
  };
}

// ============================================================================
// 4-PHASE 18,000 VPH (200ms BEAT) KINEMATICS EVALUATOR
// ============================================================================

const FOURTH_OVER_ESCAPE = -1 / 10;
const THIRD_OVER_ESCAPE = 1 / 75;
const CENTER_OVER_ESCAPE = -1 / 600;
const BARREL_OVER_ESCAPE = 1 / 3600;

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/**
 * Evaluates exact positions of every wheel, pallet fork, ruby spark, and balance oscillation
 * at a given millisecond timestamp.
 * Each 200 ms half-oscillation (beat) consists of:
 *   Phase A (0..46 ms):  Lift & recoil (-1.0° -> +10.2° net advance)
 *   Phase B (46..54 ms): Drop (+1.8° snap to exact +12.000° + rubySpark = 1.0)
 *   Phase C (54..64 ms): 0.25° micro-settle onto dead locking face
 *   Phase D (64..200 ms): Dead lock (ZERO gear velocity!)
 */
export function evaluateCaliberState(nowMs: number, windingState: WindingState): CaliberKinematics {
  const beatMs = ESCAPEMENT_SPEC.beatMs;
  const safeNow = Math.max(0, nowMs);
  const beatIndex = Math.floor(safeNow / beatMs);
  const bp = safeNow - beatIndex * beatMs; // 0..200 ms
  const parity = beatIndex % 2 === 0 ? 1 : -1;

  // Balance wheel sinusoidal oscillation at 2.5 Hz (18,000 vph)
  // Peak amplitude ±250° (±4.363 rad)
  const balAmpRad = 225 * DEG2RAD;
  const omega = (Math.PI * 2) / (beatMs * 2); // 2.5 Hz
  const balanceAngleRad = Math.sin(safeNow * omega - Math.PI / 2) * balAmpRad;
  const hairspringScale = 1 + Math.sin(safeNow * omega - Math.PI / 2) * 0.052;

  let stepDeg = 12.0;
  let palletDeg = parity * ALPHA_P_DEG;
  let phaseName: CaliberKinematics['phaseName'] = 'D_LOCK';
  let rubySpark = 0;

  if (bp < 46) {
    // Phase A: Lift / Recoil (-1.0° recoil at impulse entry, climbing to +10.2°)
    phaseName = 'A_LIFT';
    const u = bp / 46;
    if (u < 0.16) {
      stepDeg = -1.0 * Math.sin((u / 0.16) * (Math.PI / 2));
    } else {
      const v = (u - 0.16) / 0.84;
      stepDeg = -1.0 + 11.2 * smoothstep(v);
    }
    palletDeg = -parity * ALPHA_P_DEG + parity * (2 * ALPHA_P_DEG) * smoothstep(u);
    rubySpark = Math.sin(u * Math.PI) * 0.45;
  } else if (bp < 54) {
    // Phase B: Drop (+1.8° snap to exact +12.000° + bright ruby impulse spark)
    phaseName = 'B_DROP';
    const u = (bp - 46) / 8;
    stepDeg = 10.2 + 1.8 * smoothstep(u);
    palletDeg = parity * ALPHA_P_DEG;
    rubySpark = 1.0 - 0.35 * u;
  } else if (bp < 64) {
    // Phase C: Settle (0.25° elastic cushion onto dead-lock face)
    phaseName = 'C_SETTLE';
    const u = (bp - 54) / 10;
    stepDeg = 12.0 + 0.25 * Math.sin(u * Math.PI);
    palletDeg = parity * ALPHA_P_DEG;
    rubySpark = 0.28 * (1 - u);
  } else {
    // Phase D: Dead lock — exact +12.000°, zero velocity!
    phaseName = 'D_LOCK';
    stepDeg = 12.0;
    palletDeg = parity * ALPHA_P_DEG;
    rubySpark = 0;
  }

  const escapeDeg = beatIndex * ESCAPEMENT_SPEC.escapeStepDeg + stepDeg;
  const escapeAngleRad = escapeDeg * DEG2RAD;
  const fourthAngleRad = escapeAngleRad * FOURTH_OVER_ESCAPE;
  const thirdAngleRad = escapeAngleRad * THIRD_OVER_ESCAPE;
  const centerAngleRad = escapeAngleRad * CENTER_OVER_ESCAPE;
  const barrelAngleRad = escapeAngleRad * BARREL_OVER_ESCAPE;

  // Front 6mm slit pulses subtly on every beat + boosts briefly during manual winding
  const recentWind = safeNow - windingState.lastWindMs;
  const windGlint = recentWind >= 0 && recentWind < 500 ? (1 - recentWind / 500) * 0.65 : 0;
  const slitGlint = Math.max(0.18, Math.min(1.0, rubySpark * 0.85 + (phaseName === 'A_LIFT' ? 0.35 : 0.14) + windGlint));

  return {
    tSec: safeNow * 0.001,
    beatIndex,
    beatProgressMs: bp,
    phaseName,
    balanceAngleRad,
    hairspringScale,
    palletAngleRad: palletDeg * DEG2RAD,
    escapeAngleRad,
    fourthAngleRad,
    thirdAngleRad,
    centerAngleRad,
    barrelAngleRad,
    ratchetAngleRad: windingState.ratchetAngleRad,
    crownAngleRad: windingState.crownAngleRad,
    cliquetFlex: windingState.cliquetFlex,
    rubySpark,
    slitGlint,
    settingClutchPulse: windingState.settingClutchPulse,
    phaseRatios: {
      escapePerBeatDeg: ESCAPEMENT_SPEC.escapeStepDeg,
      fourthOverEscape: FOURTH_OVER_ESCAPE,
      thirdOverEscape: THIRD_OVER_ESCAPE,
      centerOverEscape: CENTER_OVER_ESCAPE,
      barrelOverEscape: BARREL_OVER_ESCAPE,
      ratchetOverCrown: -32 / 48
    }
  };
}

export function verifyCaliberGeometry(): {
  ok: boolean;
  meshErrors: Record<string, number>;
  crownBottomTangentY: number;
  pivotContainment: Record<string, boolean>;
  dartClearance: number;
  stoneArcLessThanHalfPitch: boolean;
} {
  const w = CALIBER_WHEELS;
  const meshErrors: Record<string, number> = {
    'crown-ratchet': Math.abs(distPts(w.crown.center, w.ratchet.center) - (w.crown.pitchR + w.ratchet.pitchR)),
    'barrel-centerPinion': Math.abs(distPts(w.barrel.center, w.center.center) - (w.barrel.pitchR + (w.center.pinionPitchR ?? 0))),
    'center-thirdPinion': Math.abs(distPts(w.center.center, w.third.center) - (w.center.pitchR + (w.third.pinionPitchR ?? 0))),
    'third-fourthPinion': Math.abs(distPts(w.third.center, w.fourth.center) - (w.third.pitchR + (w.fourth.pinionPitchR ?? 0))),
    'fourth-escapePinion': Math.abs(distPts(w.fourth.center, w.escape.center) - (w.fourth.pitchR + (w.escape.pinionPitchR ?? 0))),
    'escape-palletTangent': Math.abs(distPts(w.escape.center, PALLET_CENTER) - ESCAPEMENT_SPEC.escapeOuterR / Math.cos(30 * DEG2RAD)),
    'pallet-balance': Math.abs(distPts(PALLET_CENTER, BALANCE_CENTER) - 89.5)
  };

  const crownBottomTangentY = w.crown.center.y + w.crown.pitchR;
  const pivotContainment: Record<string, boolean> = {
    barrelInBarrelBridge: isPointInPolygon(BARREL_CENTER, BRIDGES.barrelBridge.polygon),
    crownInBarrelBridge: isPointInPolygon(CROWN_CENTER, BRIDGES.barrelBridge.polygon),
    centerInTrainBridge: isPointInPolygon(CENTER_CENTER, BRIDGES.trainBridge.polygon),
    thirdInTrainBridge: isPointInPolygon(THIRD_CENTER, BRIDGES.trainBridge.polygon),
    fourthInTrainBridge: isPointInPolygon(FOURTH_CENTER, BRIDGES.trainBridge.polygon),
    escapeInTrainBridge: isPointInPolygon(ESCAPE_CENTER, BRIDGES.trainBridge.polygon),
    palletInPalletBridge: isPointInPolygon(PALLET_CENTER, BRIDGES.palletBridge.polygon),
    balanceInBalanceCock: isPointInPolygon(BALANCE_CENTER, BRIDGES.balanceCock.polygon)
  };

  const maxMeshErr = Math.max(...Object.values(meshErrors));
  const allInside = Object.values(pivotContainment).every(Boolean);
  const tangentOk = Math.abs(crownBottomTangentY - 150.0) <= 1e-10;
  const dartOk = Math.abs(ESCAPEMENT_SPEC.dartClearance - 0.8) <= 1e-10;
  const stoneArcLessThanHalfPitch = ESCAPEMENT_SPEC.stoneSweepArc < ESCAPEMENT_SPEC.halfToothPitchArc;

  return {
    ok: maxMeshErr <= 1e-10 && allInside && tangentOk && dartOk && stoneArcLessThanHalfPitch,
    meshErrors,
    crownBottomTangentY,
    pivotContainment,
    dartClearance: ESCAPEMENT_SPEC.dartClearance,
    stoneArcLessThanHalfPitch
  };
}
