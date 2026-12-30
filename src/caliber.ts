/**
 * VAKİTNAME Cal. 1440 v5.0.0 — Parametric Horological Geometry & Kinematics Engine
 * Virtual caliber plate: 720 × 300 (exact 2.40:1 exhibition ratio).
 * Every gear center is derived parametrically from module × teeth pitch radii
 * so meshing errors stay <= 1e-10 px and the Crown Wheel sits tangent at y = 150.0.
 */

export const CALIBER_W = 720;
export const CALIBER_H = 300;
export const STEM_AXIS_Y = 150.0;

export type CadenceMode = 0.25 | 1 | 10;
export const CADENCE_MODES: readonly CadenceMode[] = [0.25, 1, 10];

export function advanceSimTime(simMs: number, dtMs: number, cadence: CadenceMode): number {
  const safeSim = Number.isFinite(simMs) ? Math.max(0, simMs) : 0;
  if (!Number.isFinite(dtMs) || dtMs <= 0) return safeSim;
  if (!Number.isFinite(cadence) || cadence <= 0) return safeSim;
  return safeSim + dtMs * cadence;
}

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

export interface MeshPhaseSpec {
  readonly wheelPhase: number;
  readonly pinionPhase: number;
}

export interface BridgeSpec {
  readonly id: 'barrelBridge' | 'trainBridge' | 'escapeCock' | 'palletBridge' | 'balanceBridge';
  readonly label: string;
  readonly polygon: readonly Pt[];
  readonly pivots: readonly Pt[];
  readonly screws: readonly { readonly x: number; readonly y: number; readonly r: number; readonly angle: number }[];
  readonly jewels: readonly { readonly x: number; readonly y: number; readonly r: number }[];
  readonly mainspringAperture?: { readonly x: number; readonly y: number; readonly r: number };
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
  readonly beatProgressMs: number; // 0..200 shifted beat window
  readonly phaseName: 'A_LIFT' | 'B_DROP' | 'C_SETTLE' | 'D_LOCK';
  readonly balanceAngleRad: number;
  readonly rollerAngleRad: number; // strictly 1:1 with balanceAngleRad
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

function normalizeAngle(rad: number): number {
  let a = (rad + Math.PI) % (2 * Math.PI);
  if (a < 0) a += 2 * Math.PI;
  return a - Math.PI;
}

function wrapMod(angle: number, period: number): number {
  let r = angle % period;
  if (r < 0) r += period;
  return Math.min(r, period - r);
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
    spokes: 5, // 5-spoke skeletonized sunburst steel ratchet exposing blued mainspring coil beneath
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
// SWISS LEVER ESCAPEMENT SPEC (Exact Law-of-Sines Closure & Escape-Circle Stones)
// ============================================================================

const ALPHA_P_DEG = 5.5; // Pallet semi-angle (±5.5° = 11.0° total sweep)
const BETA_LIFT_DEG = 26.0; // Balance roller lift semi-angle
const BAL_AMP_DEG = 250.0; // Full free-sprung oscillation amplitude ±250°
const BEAT_MS = 200; // 18,000 vph = 5 beats/s = 2.5 Hz full oscillation
const HALF_LIFT_MS = (BEAT_MS / Math.PI) * Math.asin(BETA_LIFT_DEG / BAL_AMP_DEG); // ≈ 6.6328 ms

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

// Escape-to-pallet axis angle and exact 60° (2.5 tooth pitches) ruby stone locking corners on r = ESCAPE_OUTER_R
const PHI_EP_DEG = Math.atan2(PALLET_CENTER.y - ESCAPE_CENTER.y, PALLET_CENTER.x - ESCAPE_CENTER.x) * RAD2DEG;
const ENTRY_STONE_WORLD_REST: Pt = placeAtAngle(ESCAPE_CENTER, ESCAPE_OUTER_R, PHI_EP_DEG - 30.0);
const EXIT_STONE_WORLD_REST: Pt = placeAtAngle(ESCAPE_CENTER, ESCAPE_OUTER_R, PHI_EP_DEG + 30.0);
const ENTRY_STONE_LOCAL: Pt = {
  x: ENTRY_STONE_WORLD_REST.x - PALLET_CENTER.x,
  y: ENTRY_STONE_WORLD_REST.y - PALLET_CENTER.y
};
const EXIT_STONE_LOCAL: Pt = {
  x: EXIT_STONE_WORLD_REST.x - PALLET_CENTER.x,
  y: EXIT_STONE_WORLD_REST.y - PALLET_CENTER.y
};

// Symmetric banking pins bounding the ±5.5° pallet fork shaft travel in the open bay
// between the balance rim (x = 220.81) and palletBridge (x ≈ 235.5).
// At rBank = 22.0, the cylindrical steel pin (r = 1.8) kisses the fork shaft flank (halfW = 3.2)
// at exact +5.5° (upper pin) and -5.5° (lower pin).
const BANKING_PIN_RADIUS_DIST = 22.0;
const BANKING_PIN_RADIUS = 1.8;
const FORK_SHAFT_HALF_W = 3.2;
const BANKING_PIN_CLEARANCE_DEG = Math.asin((FORK_SHAFT_HALF_W + BANKING_PIN_RADIUS) / BANKING_PIN_RADIUS_DIST) * RAD2DEG;
const BANKING_PIN_OFFSET_DEG = ALPHA_P_DEG + BANKING_PIN_CLEARANCE_DEG;
const BANKING_PIN_UPPER: Pt = {
  x: PALLET_CENTER.x - BANKING_PIN_RADIUS_DIST * Math.cos(BANKING_PIN_OFFSET_DEG * DEG2RAD),
  y: PALLET_CENTER.y - BANKING_PIN_RADIUS_DIST * Math.sin(BANKING_PIN_OFFSET_DEG * DEG2RAD)
};
const BANKING_PIN_LOWER: Pt = {
  x: PALLET_CENTER.x - BANKING_PIN_RADIUS_DIST * Math.cos(BANKING_PIN_OFFSET_DEG * DEG2RAD),
  y: PALLET_CENTER.y + BANKING_PIN_RADIUS_DIST * Math.sin(BANKING_PIN_OFFSET_DEG * DEG2RAD)
};

export const ESCAPEMENT_SPEC = {
  alphaPDeg: ALPHA_P_DEG,
  betaLiftDeg: BETA_LIFT_DEG,
  balAmpDeg: BAL_AMP_DEG,
  halfLiftMs: HALF_LIFT_MS,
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
  beatMs: BEAT_MS,
  escapeStepDeg: 12.0, // 360 / (15 * 2) = 12.000° per beat
  entryStoneWorldRest: ENTRY_STONE_WORLD_REST,
  exitStoneWorldRest: EXIT_STONE_WORLD_REST,
  entryStoneLocal: ENTRY_STONE_LOCAL,
  exitStoneLocal: EXIT_STONE_LOCAL,
  bankingPinUpper: BANKING_PIN_UPPER,
  bankingPinLower: BANKING_PIN_LOWER,
  bankingPinDist: BANKING_PIN_RADIUS_DIST,
  bankingPinRadius: BANKING_PIN_RADIUS,
  bankingPinOffsetDeg: BANKING_PIN_OFFSET_DEG,
  forkShaftHalfW: FORK_SHAFT_HALF_W,
  safetyPassingHollowAngleRad: 0 // At balance = 0°, hollow faces +X directly toward the guard pin dart at BALANCE_CENTER.x + 11.47
} as const;

// ============================================================================
// 5 OPENWORK SWISS BRIDGES (Rolex Cal. 4161-inspired) — ALL 8/8 PIVOTS ENCLOSED
// Leaves meshes, mainspring, 15 club teeth, pallet stones, banking pins, and
// 1:1 double-roller / fork-horn engagement maximally unobstructed!
// ============================================================================

export const BRIDGES: Record<BridgeSpec['id'], BridgeSpec> = {
  // 1. Barrel & Keyless Works Bridge with circular mainspring viewing aperture
  barrelBridge: {
    id: 'barrelBridge',
    label: 'Barrel & Keyless Bridge',
    polygon: [
      { x: 526, y: 92 },
      { x: 562, y: 80 },
      { x: 604, y: 74 },
      { x: 668, y: 80 },
      { x: 688, y: 116 },
      { x: 680, y: 162 },
      { x: 644, y: 192 },
      { x: 598, y: 230 },
      { x: 540, y: 228 },
      { x: 516, y: 196 },
      { x: 508, y: 164 },
      { x: 512, y: 124 }
    ],
    pivots: [BARREL_CENTER, CROWN_CENTER],
    screws: [
      { x: 530, y: 102, r: 6.0, angle: 0.55 },
      { x: 544, y: 214, r: 6.0, angle: -0.78 },
      { x: 668, y: 100, r: 5.5, angle: 1.15 },
      { x: 622, y: 184, r: 5.0, angle: 0.25 }
    ],
    jewels: [
      { x: BARREL_CENTER.x, y: BARREL_CENTER.y, r: 8.2 },
      { x: CROWN_CENTER.x, y: CROWN_CENTER.y, r: 6.6 }
    ],
    mainspringAperture: { x: BARREL_CENTER.x, y: BARREL_CENTER.y, r: 44 }
  },

  // 2. Slender Open-Arc Train Bridge linking ONLY center, third, and fourth
  // Right flank near center stays trimmed to +8.6 px (rounded boss) so the 12-leaf steel centerPinion stays wide open next to barrel teeth.
  trainBridge: {
    id: 'trainBridge',
    label: 'Gear Train Bridge',
    polygon: [
      { x: FOURTH_CENTER.x - 10, y: FOURTH_CENTER.y - 4 },
      { x: FOURTH_CENTER.x - 4, y: FOURTH_CENTER.y - 13 },
      { x: THIRD_CENTER.x - 12, y: THIRD_CENTER.y - 14 },
      { x: THIRD_CENTER.x + 10, y: THIRD_CENTER.y - 13 },
      { x: CENTER_CENTER.x - 4, y: CENTER_CENTER.y - 11.5 },
      { x: CENTER_CENTER.x + 8.6, y: CENTER_CENTER.y - 4.8 },
      { x: CENTER_CENTER.x + 8.6, y: CENTER_CENTER.y + 4.8 },
      { x: CENTER_CENTER.x - 4, y: CENTER_CENTER.y + 11.5 },
      { x: CENTER_CENTER.x - 16, y: CENTER_CENTER.y + 2 },
      { x: THIRD_CENTER.x + 1, y: THIRD_CENTER.y + 11 },
      { x: FOURTH_CENTER.x + 12, y: FOURTH_CENTER.y + 11 },
      { x: FOURTH_CENTER.x - 6, y: FOURTH_CENTER.y + 12 }
    ],
    pivots: [CENTER_CENTER, THIRD_CENTER, FOURTH_CENTER],
    screws: [
      {
        x: CENTER_CENTER.x + (THIRD_CENTER.x - CENTER_CENTER.x) * 0.36,
        y: CENTER_CENTER.y + (THIRD_CENTER.y - CENTER_CENTER.y) * 0.36,
        r: 4.0,
        angle: 0.92
      },
      {
        x: CENTER_CENTER.x + (THIRD_CENTER.x - CENTER_CENTER.x) * 0.72,
        y: CENTER_CENTER.y + (THIRD_CENTER.y - CENTER_CENTER.y) * 0.72,
        r: 4.0,
        angle: -0.45
      },
      {
        x: THIRD_CENTER.x + (FOURTH_CENTER.x - THIRD_CENTER.x) * 0.5,
        y: THIRD_CENTER.y + (FOURTH_CENTER.y - THIRD_CENTER.y) * 0.5,
        r: 4.0,
        angle: 1.55
      }
    ],
    jewels: [
      { x: CENTER_CENTER.x, y: CENTER_CENTER.y, r: 5.4 },
      { x: THIRD_CENTER.x, y: THIRD_CENTER.y, r: 5.8 },
      { x: FOURTH_CENTER.x, y: FOURTH_CENTER.y, r: 5.6 }
    ]
  },

  // 3. Slim Tapered Top-Anchored Escape Wheel Cock — club teeth & pallet stones wide open
  escapeCock: {
    id: 'escapeCock',
    label: 'Escape Wheel Cock',
    polygon: [
      { x: ESCAPE_CENTER.x - 18, y: 36 },
      { x: ESCAPE_CENTER.x + 18, y: 36 },
      { x: ESCAPE_CENTER.x + 16, y: 66 },
      { x: ESCAPE_CENTER.x + 9, y: ESCAPE_CENTER.y - 8 },
      { x: ESCAPE_CENTER.x + 10, y: ESCAPE_CENTER.y + 6 },
      { x: ESCAPE_CENTER.x, y: ESCAPE_CENTER.y + 10 },
      { x: ESCAPE_CENTER.x - 10, y: ESCAPE_CENTER.y + 6 },
      { x: ESCAPE_CENTER.x - 9, y: ESCAPE_CENTER.y - 8 },
      { x: ESCAPE_CENTER.x - 16, y: 66 }
    ],
    pivots: [ESCAPE_CENTER],
    screws: [
      { x: ESCAPE_CENTER.x - 9, y: 50, r: 4.2, angle: 0.42 },
      { x: ESCAPE_CENTER.x + 9, y: 50, r: 4.2, angle: -0.88 }
    ],
    jewels: [
      { x: ESCAPE_CENTER.x, y: ESCAPE_CENTER.y, r: 5.2 }
    ]
  },

  // 4. Minimal Westward-Canted Swiss Pallet Bridge (pont d'ancre)
  // Upper & lower feet cant left (x <= pallet.x + 1.5 for |dy| >= 12) so entry & exit ruby stones stay 100% open across ±5.5°!
  palletBridge: {
    id: 'palletBridge',
    label: 'Pallet Bridge',
    polygon: [
      { x: PALLET_CENTER.x - 14.5, y: PALLET_CENTER.y - 26 },
      { x: PALLET_CENTER.x + 0.5, y: PALLET_CENTER.y - 26 },
      { x: PALLET_CENTER.x + 1.5, y: PALLET_CENTER.y - 12 },
      { x: PALLET_CENTER.x + 7.5, y: PALLET_CENTER.y - 4.5 },
      { x: PALLET_CENTER.x + 7.5, y: PALLET_CENTER.y + 4.5 },
      { x: PALLET_CENTER.x + 1.5, y: PALLET_CENTER.y + 12 },
      { x: PALLET_CENTER.x + 0.5, y: PALLET_CENTER.y + 26 },
      { x: PALLET_CENTER.x - 14.5, y: PALLET_CENTER.y + 26 },
      { x: PALLET_CENTER.x - 11.5, y: PALLET_CENTER.y + 11 },
      { x: PALLET_CENTER.x - 7.8, y: PALLET_CENTER.y },
      { x: PALLET_CENTER.x - 11.5, y: PALLET_CENTER.y - 11 }
    ],
    pivots: [PALLET_CENTER],
    screws: [
      { x: PALLET_CENTER.x - 6.0, y: PALLET_CENTER.y - 19.0, r: 3.6, angle: -0.6 },
      { x: PALLET_CENTER.x - 6.0, y: PALLET_CENTER.y + 19.0, r: 3.6, angle: 0.85 }
    ],
    jewels: [
      { x: PALLET_CENTER.x, y: PALLET_CENTER.y, r: 4.8 }
    ]
  },

  // 5. Vertical Two-Footed Traversed Balance Bridge (Rolex Cal. 4161 free-sprung style)
  // Slender 14 px waist leaves x > BALANCE_CENTER.x + 7.4 completely unobstructed!
  balanceBridge: {
    id: 'balanceBridge',
    label: 'Balance Bridge',
    polygon: [
      { x: BALANCE_CENTER.x - 22, y: 28 },
      { x: BALANCE_CENTER.x + 22, y: 28 },
      { x: BALANCE_CENTER.x + 18, y: 58 },
      { x: BALANCE_CENTER.x + 7.0, y: BALANCE_CENTER.y - 34 },
      { x: BALANCE_CENTER.x + 7.0, y: BALANCE_CENTER.y + 34 },
      { x: BALANCE_CENTER.x + 18, y: 238 },
      { x: BALANCE_CENTER.x + 22, y: 268 },
      { x: BALANCE_CENTER.x - 22, y: 268 },
      { x: BALANCE_CENTER.x - 18, y: 238 },
      { x: BALANCE_CENTER.x - 7.0, y: BALANCE_CENTER.y + 34 },
      { x: BALANCE_CENTER.x - 7.0, y: BALANCE_CENTER.y - 34 },
      { x: BALANCE_CENTER.x - 18, y: 58 }
    ],
    pivots: [BALANCE_CENTER],
    screws: [
      { x: BALANCE_CENTER.x - 11, y: 42, r: 5.2, angle: 0.38 },
      { x: BALANCE_CENTER.x + 11, y: 42, r: 5.2, angle: -0.92 },
      { x: BALANCE_CENTER.x - 11, y: 254, r: 5.2, angle: -1.12 },
      { x: BALANCE_CENTER.x + 11, y: 254, r: 5.2, angle: 0.65 }
    ],
    jewels: [
      { x: BALANCE_CENTER.x, y: BALANCE_CENTER.y, r: 6.2 }
    ]
  }
};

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
 * Analytical contact-angle tooth-into-valley mesh phases (split wheel & pinion phases).
 * For every mating pair (driver -> driven) with contact angle θ = atan2(c_j.y - c_i.y, c_j.x - c_i.x):
 *   driver.wheelPhase = θ                               (tooth 0 tip points straight at contact point)
 *   driven.targetPhase = normalize(θ + π - π / Z_mesh)  (tooth valley center faces straight back at θ + π)
 */
export function computeMeshPhases(): Record<WheelSpec['id'], MeshPhaseSpec> {
  const w = CALIBER_WHEELS;
  const contactAngle = (a: WheelSpec, b: WheelSpec): number =>
    Math.atan2(b.center.y - a.center.y, b.center.x - a.center.x);
  const valleyPhase = (theta: number, teeth: number): number =>
    normalizeAngle(theta + Math.PI - Math.PI / teeth);

  const thetaBC = contactAngle(w.barrel, w.center);
  const thetaCT = contactAngle(w.center, w.third);
  const thetaTF = contactAngle(w.third, w.fourth);
  const thetaFE = contactAngle(w.fourth, w.escape);
  const thetaCR = contactAngle(w.crown, w.ratchet);

  return {
    barrel: {
      wheelPhase: thetaBC,
      pinionPhase: 0
    },
    center: {
      wheelPhase: thetaCT,
      pinionPhase: valleyPhase(thetaBC, w.center.pinionTeeth!)
    },
    third: {
      wheelPhase: thetaTF,
      pinionPhase: valleyPhase(thetaCT, w.third.pinionTeeth!)
    },
    fourth: {
      wheelPhase: thetaFE,
      pinionPhase: valleyPhase(thetaTF, w.fourth.pinionTeeth!)
    },
    escape: {
      // +6° puts tooth locking corners squarely against the active locked ruby stone (±30° from PHI_EP) during D_LOCK
      wheelPhase: normalizeAngle((PHI_EP_DEG + 6) * DEG2RAD),
      pinionPhase: valleyPhase(thetaFE, w.escape.pinionTeeth!)
    },
    crown: {
      wheelPhase: thetaCR,
      pinionPhase: 0
    },
    ratchet: {
      wheelPhase: valleyPhase(thetaCR, w.ratchet.teeth),
      pinionPhase: 0
    }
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
  if (!Number.isFinite(deltaCrownRad)) return state;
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
// 4-PHASE 18,000 VPH (200ms BEAT) KINEMATICS — 0° ZERO-CROSSING SYNC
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
 * Evaluates exact positions of every wheel, pallet fork, 1:1 double roller, ruby spark,
 * and balance oscillation at a given millisecond timestamp.
 *
 * Balance crosses 0° at peak angular velocity at t = 0, 200, 400, ... ms:
 *   balanceAngleRad = sin(t * π / 200) * 250°
 *
 * Shifted beat coordinate (bp = (t + halfLiftMs) mod 200):
 *   A_LIFT   (0 .. 2*halfLiftMs):      |balance| <= 26° — recoil -0.5° then smoothstep to +10.2°
 *   B_DROP   (2*halfLiftMs .. +8ms):   snap 10.2° -> 12.000°, rubySpark 1.0 -> 0.65
 *   C_SETTLE (+8ms .. +18ms):          0.25° elastic cushion onto dead-lock face
 *   D_LOCK   (+18ms .. 200ms):         exact 12.000°, ZERO escape velocity (covers ±250° reversals!)
 */
export function evaluateCaliberState(nowMs: number, windingState: WindingState): CaliberKinematics {
  const beatMs = ESCAPEMENT_SPEC.beatMs;
  const safeNow = Number.isFinite(nowMs) ? Math.max(0, nowMs) : 0;
  const halfLiftMs = ESCAPEMENT_SPEC.halfLiftMs;
  const liftEndMs = 2 * halfLiftMs;
  const dropEndMs = liftEndMs + 8;
  const settleEndMs = liftEndMs + 18;

  // Balance wheel sinusoidal oscillation at 2.5 Hz (18,000 vph), peak amplitude ±250°
  const balAmpRad = BAL_AMP_DEG * DEG2RAD;
  const omega = Math.PI / beatMs; // 2.5 Hz full cycle = 400 ms
  const balSin = Math.sin(safeNow * omega);
  const balanceAngleRad = balSin * balAmpRad;
  const hairspringScale = 1 + balSin * 0.052;

  // Shifted beat coordinate centered on every 0° zero crossing
  const shiftedMs = safeNow + halfLiftMs;
  const beatIndex = Math.floor(shiftedMs / beatMs);
  const bp = shiftedMs - beatIndex * beatMs; // [0, 200)
  const parity = beatIndex % 2 === 0 ? 1 : -1;

  let stepDeg = 12.0;
  let palletDeg = -parity * ALPHA_P_DEG;
  let phaseName: CaliberKinematics['phaseName'] = 'D_LOCK';
  let rubySpark = 0;

  if (bp < liftEndMs) {
    // Phase A: Lift / Unlocking centered on balance = 0° (opposite sign coupling between balance & pallet!)
    phaseName = 'A_LIFT';
    const u = bp / liftEndMs;
    if (u < 0.2) {
      stepDeg = -0.5 * Math.sin((u / 0.2) * (Math.PI / 2));
    } else {
      const v = (u - 0.2) / 0.8;
      stepDeg = -0.5 + 10.7 * smoothstep(v);
    }
    palletDeg = parity * ALPHA_P_DEG * (1 - 2 * u);
    rubySpark = Math.sin(u * Math.PI) * 0.45;
  } else if (bp < dropEndMs) {
    // Phase B: Drop (10.2° -> exact 12.000° + bright ruby impulse spark)
    phaseName = 'B_DROP';
    const u = (bp - liftEndMs) / 8;
    stepDeg = 10.2 + 1.8 * smoothstep(u);
    palletDeg = -parity * ALPHA_P_DEG;
    rubySpark = 1.0 - 0.35 * u;
  } else if (bp < settleEndMs) {
    // Phase C: Settle (0.25° elastic cushion onto dead-lock face)
    phaseName = 'C_SETTLE';
    const u = (bp - dropEndMs) / 10;
    stepDeg = 12.0 + 0.25 * Math.sin(u * Math.PI);
    palletDeg = -parity * ALPHA_P_DEG;
    rubySpark = 0.28 * (1 - u);
  } else {
    // Phase D: Dead lock — exact 12.000°, ZERO escape velocity!
    phaseName = 'D_LOCK';
    stepDeg = 12.0;
    palletDeg = -parity * ALPHA_P_DEG;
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
    rollerAngleRad: balanceAngleRad,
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
  meshPhaseErrors: Record<string, number>;
  crownBottomTangentY: number;
  pivotContainment: Record<string, boolean>;
  dartClearance: number;
  stoneArcLessThanHalfPitch: boolean;
  entryStoneR: number;
  exitStoneR: number;
  stoneSpanDeg: number;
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

  const phases = computeMeshPhases();
  const pairErr = (drv: WheelSpec, dvn: WheelSpec, zDvn: number, usePinion: boolean): number => {
    const theta = Math.atan2(dvn.center.y - drv.center.y, dvn.center.x - drv.center.x);
    const drvErr = wrapMod(phases[drv.id].wheelPhase - theta, (2 * Math.PI) / drv.teeth);
    const dvnPhase = usePinion ? phases[dvn.id].pinionPhase : phases[dvn.id].wheelPhase;
    const dvnErr = wrapMod(dvnPhase - (theta + Math.PI) + Math.PI / zDvn, (2 * Math.PI) / zDvn);
    return Math.max(drvErr, dvnErr);
  };
  const meshPhaseErrors: Record<string, number> = {
    'barrel->centerPinion': pairErr(w.barrel, w.center, w.center.pinionTeeth!, true),
    'center->thirdPinion': pairErr(w.center, w.third, w.third.pinionTeeth!, true),
    'third->fourthPinion': pairErr(w.third, w.fourth, w.fourth.pinionTeeth!, true),
    'fourth->escapePinion': pairErr(w.fourth, w.escape, w.escape.pinionTeeth!, true),
    'crown->ratchet': pairErr(w.crown, w.ratchet, w.ratchet.teeth, false)
  };

  const crownBottomTangentY = w.crown.center.y + w.crown.pitchR;
  const pivotContainment: Record<string, boolean> = {
    barrelInBarrelBridge: isPointInPolygon(BARREL_CENTER, BRIDGES.barrelBridge.polygon),
    crownInBarrelBridge: isPointInPolygon(CROWN_CENTER, BRIDGES.barrelBridge.polygon),
    centerInTrainBridge: isPointInPolygon(CENTER_CENTER, BRIDGES.trainBridge.polygon),
    thirdInTrainBridge: isPointInPolygon(THIRD_CENTER, BRIDGES.trainBridge.polygon),
    fourthInTrainBridge: isPointInPolygon(FOURTH_CENTER, BRIDGES.trainBridge.polygon),
    escapeInEscapeCock: isPointInPolygon(ESCAPE_CENTER, BRIDGES.escapeCock.polygon),
    palletInPalletBridge: isPointInPolygon(PALLET_CENTER, BRIDGES.palletBridge.polygon),
    balanceInBalanceBridge: isPointInPolygon(BALANCE_CENTER, BRIDGES.balanceBridge.polygon)
  };

  const entryStoneR = distPts(ESCAPE_CENTER, ESCAPEMENT_SPEC.entryStoneWorldRest);
  const exitStoneR = distPts(ESCAPE_CENTER, ESCAPEMENT_SPEC.exitStoneWorldRest);
  const aEntry = Math.atan2(ESCAPEMENT_SPEC.entryStoneWorldRest.y - ESCAPE_CENTER.y, ESCAPEMENT_SPEC.entryStoneWorldRest.x - ESCAPE_CENTER.x);
  const aExit = Math.atan2(ESCAPEMENT_SPEC.exitStoneWorldRest.y - ESCAPE_CENTER.y, ESCAPEMENT_SPEC.exitStoneWorldRest.x - ESCAPE_CENTER.x);
  let stoneSpanDeg = Math.abs(aExit - aEntry) * RAD2DEG;
  if (stoneSpanDeg > 180) stoneSpanDeg = 360 - stoneSpanDeg;

  const maxMeshErr = Math.max(...Object.values(meshErrors));
  const maxPhaseErr = Math.max(...Object.values(meshPhaseErrors));
  const allInside = Object.values(pivotContainment).every(Boolean);
  const tangentOk = Math.abs(crownBottomTangentY - 150.0) <= 1e-10;
  const dartOk = Math.abs(ESCAPEMENT_SPEC.dartClearance - 0.8) <= 1e-10;
  const stoneArcLessThanHalfPitch = ESCAPEMENT_SPEC.stoneSweepArc < ESCAPEMENT_SPEC.halfToothPitchArc;
  const stonesOk =
    Math.abs(entryStoneR - ESCAPEMENT_SPEC.escapeOuterR) <= 1e-10 &&
    Math.abs(exitStoneR - ESCAPEMENT_SPEC.escapeOuterR) <= 1e-10 &&
    Math.abs(stoneSpanDeg - 60.0) <= 1e-10;

  return {
    ok: maxMeshErr <= 1e-10 && maxPhaseErr <= 1e-10 && allInside && tangentOk && dartOk && stoneArcLessThanHalfPitch && stonesOk,
    meshErrors,
    meshPhaseErrors,
    crownBottomTangentY,
    pivotContainment,
    dartClearance: ESCAPEMENT_SPEC.dartClearance,
    stoneArcLessThanHalfPitch,
    entryStoneR,
    exitStoneR,
    stoneSpanDeg
  };
}
