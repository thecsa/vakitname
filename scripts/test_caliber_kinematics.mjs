#!/usr/bin/env node
/**
 * VAKİTNAME Cal. 1440 v5.0.0 — Mathematical & Horological Kinematics Unit Test
 * Runs directly on src/caliber.ts under Node native TypeScript stripping.
 */

import {
  BRIDGES,
  CADENCE_MODES,
  CALIBER_PIVOTS,
  CALIBER_WHEELS,
  DEG2RAD,
  ESCAPEMENT_SPEC,
  RAD2DEG,
  advanceSimTime,
  applyCrownWind,
  computeMeshPhases,
  createInitialWindingState,
  distPts,
  evaluateCaliberState,
  isPointInPolygon,
  verifyCaliberGeometry
} from '../src/caliber.ts';

const GREEN = '\x1b[92m';
const RED = '\x1b[91m';
const RESET = '\x1b[0m';

let passed = 0;
let failed = 0;

function check(name, cond, detail = '') {
  if (cond) {
    passed++;
    console.log(`${GREEN}[GREEN]${RESET} ${name}${detail ? ' — ' + detail : ''}`);
  } else {
    failed++;
    console.log(`${RED}[RED]  ${RESET} ${name}${detail ? ' — ' + detail : ''}`);
  }
}

function wrapMod(angle, period) {
  let r = angle % period;
  if (r < 0) r += period;
  return Math.min(r, period - r);
}

const geo = verifyCaliberGeometry();

// K01. All 7 mesh/tangent distance errors <= 1e-10
const maxErr = Math.max(...Object.values(geo.meshErrors));
check(
  'K01_MESH_CENTER_DISTANCES_EXACT',
  maxErr <= 1e-10,
  `maxErr=${maxErr.toExponential(3)} (${JSON.stringify(Object.fromEntries(Object.entries(geo.meshErrors).map(([k, v]) => [k, Number(v.toExponential(2))])))})`
);

// K02. Crown wheel bottom tangent sits strictly on stem axis y = 150.0
check(
  'K02_CROWN_TANGENT_ON_STEM_AXIS',
  Math.abs(geo.crownBottomTangentY - 150.0) <= 1e-10,
  `crownBottomY=${geo.crownBottomTangentY.toFixed(12)}`
);

// K03. All 8 horological pivots strictly enclosed inside the 5 openwork bridges
const expectedBridgeKeys = ['barrelBridge', 'trainBridge', 'escapeCock', 'palletBridge', 'balanceBridge'];
const actualBridgeKeys = Object.keys(BRIDGES);
const has5Bridges =
  actualBridgeKeys.length === 5 &&
  expectedBridgeKeys.every((k) => actualBridgeKeys.includes(k)) &&
  !actualBridgeKeys.includes('balanceCock');
const missingPivots = Object.entries(geo.pivotContainment).filter(([, ok]) => !ok).map(([k]) => k);
const screwIssues = [];
for (const [bName, bridge] of Object.entries(BRIDGES)) {
  for (const sc of bridge.screws) {
    if (!isPointInPolygon(sc, bridge.polygon)) {
      screwIssues.push(`${bName}:screwOut(${sc.x.toFixed(1)},${sc.y.toFixed(1)})`);
    }
    for (const jw of bridge.jewels) {
      const gap = distPts(sc, jw) - sc.r - jw.r;
      if (gap < 2.4) {
        screwIssues.push(`${bName}:chatonOverlap(gap=${gap.toFixed(2)})`);
      }
    }
  }
}
check(
  'K03_ALL_8_PIVOTS_INSIDE_5_BRIDGES',
  has5Bridges && missingPivots.length === 0 && Object.keys(geo.pivotContainment).length === 8 && screwIssues.length === 0,
  has5Bridges && missingPivots.length === 0 && screwIssues.length === 0
    ? '8/8 pivots contained in 5 bridges, all screws clear of chatons'
    : `bridges=[${actualBridgeKeys.join(',')}] outside=[${missingPivots.join(',')}] screws=[${screwIssues.join(',')}]`
);

// K04. All 5 bridge polygons fit cleanly inside virtual 720 x 300 caliber plate
let outOfPlate = [];
for (const [bName, bridge] of Object.entries(BRIDGES)) {
  for (const pt of bridge.polygon) {
    if (pt.x < 0 || pt.x > 720 || pt.y < 0 || pt.y > 300) {
      outOfPlate.push(`${bName}(${pt.x.toFixed(1)},${pt.y.toFixed(1)})`);
    }
  }
}
check(
  'K04_BRIDGES_INSIDE_720x300_PLATE',
  outOfPlate.length === 0,
  outOfPlate.length === 0 ? 'plate=720x300 clean (5 bridges)' : `out=${outOfPlate.join(', ')}`
);

// K05. Swiss lever Law-of-Sines closure
const s = ESCAPEMENT_SPEC;
const sineErr = Math.abs(
  s.rImp / Math.sin(s.alphaPDeg * DEG2RAD) - s.lSlotExit / Math.sin(s.betaLiftDeg * DEG2RAD)
);
const closureErr = Math.abs(s.rImp + s.lSlotCenter - s.balancePalletDist);
check(
  'K05_SWISS_LEVER_LAW_OF_SINES_CLOSURE',
  sineErr <= 1e-10 && closureErr <= 1e-10,
  `sineErr=${sineErr.toExponential(2)} closureErr=${closureErr.toExponential(2)} rImp=${s.rImp.toFixed(4)} lSlotExit=${s.lSlotExit.toFixed(4)}`
);

// K06. Stone sweep arc < half tooth pitch arc
check(
  'K06_STONE_SWEEP_LESS_THAN_HALF_PITCH',
  s.stoneSweepArc < s.halfToothPitchArc,
  `stoneArc=${s.stoneSweepArc.toFixed(3)}px < halfPitch=${s.halfToothPitchArc.toFixed(3)}px`
);

// K07. Guard dart clearance exact 0.80 px
check(
  'K07_GUARD_DART_CLEARANCE_EXACT',
  Math.abs(s.dartClearance - 0.8) <= 1e-10,
  `clearance=${s.dartClearance.toFixed(6)}px`
);

// K08. 0° zero-crossing sync & Phase D dead lock
const w0 = createInitialWindingState();
const kZero = evaluateCaliberState(0, w0);
const kPosHalf = evaluateCaliberState(100, w0);
const kNegHalf = evaluateCaliberState(300, w0);
const kLockA = evaluateCaliberState(50, w0);
const kLockB = evaluateCaliberState(180, w0);
const kLiftPos = evaluateCaliberState(4, w0);
const kLiftPreNext = evaluateCaliberState(196, w0);
const kLiftPostNext = evaluateCaliberState(204, w0);

const lockVel = Math.abs(kLockB.escapeAngleRad - kLockA.escapeAngleRad);
const beatStepDeg = (kNegHalf.escapeAngleRad - kPosHalf.escapeAngleRad) * RAD2DEG;
const oppositeLiftSign =
  kLiftPos.balanceAngleRad > 0 &&
  kLiftPos.palletAngleRad < 0 &&
  kLiftPreNext.balanceAngleRad > 0 &&
  kLiftPreNext.palletAngleRad < 0 &&
  kLiftPostNext.balanceAngleRad < 0 &&
  kLiftPostNext.palletAngleRad > 0;

// Boundary continuity across A_LIFT -> B_DROP and D_LOCK -> A_LIFT (±1e-6 ms)
const eps = 1e-6;
const liftBoundary = s.halfLiftMs;
const rolloverBoundary = s.beatMs - s.halfLiftMs;
const kLB1 = evaluateCaliberState(liftBoundary - eps, w0);
const kLB2 = evaluateCaliberState(liftBoundary + eps, w0);
const kRB1 = evaluateCaliberState(rolloverBoundary - eps, w0);
const kRB2 = evaluateCaliberState(rolloverBoundary + eps, w0);
const lbEscErrDeg = Math.abs(kLB2.escapeAngleRad - kLB1.escapeAngleRad) * RAD2DEG;
const lbPalErrDeg = Math.abs(kLB2.palletAngleRad - kLB1.palletAngleRad) * RAD2DEG;
const rbEscErrDeg = Math.abs(kRB2.escapeAngleRad - kRB1.escapeAngleRad) * RAD2DEG;
const rbPalErrDeg = Math.abs(kRB2.palletAngleRad - kRB1.palletAngleRad) * RAD2DEG;
const boundariesContinuous =
  kLB1.phaseName === 'A_LIFT' &&
  kLB2.phaseName === 'B_DROP' &&
  kRB1.phaseName === 'D_LOCK' &&
  kRB2.phaseName === 'A_LIFT' &&
  lbEscErrDeg <= 1e-4 &&
  lbPalErrDeg <= 1e-4 &&
  rbEscErrDeg <= 1e-4 &&
  rbPalErrDeg <= 1e-4;
const kBadNaN = evaluateCaliberState(Number.NaN, w0);
const kBadInf = evaluateCaliberState(Number.POSITIVE_INFINITY, w0);
const badInputsSafe =
  Number.isFinite(kBadNaN.escapeAngleRad) &&
  Number.isFinite(kBadInf.escapeAngleRad) &&
  kBadNaN.escapeAngleRad === kZero.escapeAngleRad &&
  kBadInf.escapeAngleRad === kZero.escapeAngleRad;

check(
  'K08_ZERO_CROSSING_SYNC_AND_PHASE_D_LOCK',
  kZero.phaseName === 'A_LIFT' &&
    Math.abs(kZero.balanceAngleRad) < 1e-10 &&
    Math.abs(kZero.palletAngleRad) < 1e-10 &&
    kPosHalf.phaseName === 'D_LOCK' &&
    Math.abs(kPosHalf.balanceAngleRad * RAD2DEG - 250) < 1e-10 &&
    kNegHalf.phaseName === 'D_LOCK' &&
    Math.abs(kNegHalf.balanceAngleRad * RAD2DEG + 250) < 1e-10 &&
    lockVel === 0 &&
    Math.abs(beatStepDeg - 12.0) <= 1e-10 &&
    oppositeLiftSign &&
    boundariesContinuous &&
    badInputsSafe,
  `t0=${kZero.phaseName}(bal=${kZero.balanceAngleRad.toExponential(1)},pal=${kZero.palletAngleRad.toExponential(1)}) ` +
    `t100=${kPosHalf.phaseName}(${(kPosHalf.balanceAngleRad * RAD2DEG).toFixed(2)}°) ` +
    `t300=${kNegHalf.phaseName}(${(kNegHalf.balanceAngleRad * RAD2DEG).toFixed(2)}°) ` +
    `lockVel=${lockVel} stepDeg=${beatStepDeg.toFixed(6)} oppLift=${oppositeLiftSign} ` +
    `contErr=${Math.max(lbEscErrDeg, lbPalErrDeg, rbEscErrDeg, rbPalErrDeg).toExponential(2)}° badSafe=${badInputsSafe}`
);

// K09. Phase B Drop ruby spark at simMs = 10
const kDrop = evaluateCaliberState(10, w0);
check(
  'K09_PHASE_B_DROP_RUBY_SPARK',
  kDrop.phaseName === 'B_DROP' && kDrop.rubySpark > 0.65,
  `phase=${kDrop.phaseName} rubySpark=${kDrop.rubySpark.toFixed(3)}`
);

// K10. Exact 18,000 vph going train reduction ratios at simMs = 1300
const kRun = evaluateCaliberState(1300, w0);
const r4 = kRun.fourthAngleRad / kRun.escapeAngleRad;
const r3 = kRun.thirdAngleRad / kRun.escapeAngleRad;
const rC = kRun.centerAngleRad / kRun.escapeAngleRad;
const rB = kRun.barrelAngleRad / kRun.escapeAngleRad;
check(
  'K10_GOING_TRAIN_RATIOS_EXACT',
  Math.abs(r4 - -1 / 10) <= 1e-12 &&
    Math.abs(r3 - 1 / 75) <= 1e-12 &&
    Math.abs(rC - -1 / 600) <= 1e-12 &&
    Math.abs(rB - 1 / 3600) <= 1e-12,
  `4th=${r4.toFixed(4)} 3rd=${r3.toFixed(5)} ctr=${rC.toFixed(6)} brl=${rB.toFixed(6)}`
);

// K11. Keyless winding strictly isolated from barrel drum & going train; 5-spoke skeletonized ratchet
const windBefore = evaluateCaliberState(120, w0);
const wAfter = applyCrownWind(w0, Math.PI / 2, 120);
const windAfter = evaluateCaliberState(120, wAfter);
const ratchetRatio = (windAfter.ratchetAngleRad - windBefore.ratchetAngleRad) / (windAfter.crownAngleRad - windBefore.crownAngleRad);
const trainUntouched =
  windAfter.barrelAngleRad === windBefore.barrelAngleRad &&
  windAfter.centerAngleRad === windBefore.centerAngleRad &&
  windAfter.thirdAngleRad === windBefore.thirdAngleRad &&
  windAfter.fourthAngleRad === windBefore.fourthAngleRad &&
  windAfter.escapeAngleRad === windBefore.escapeAngleRad;
check(
  'K11_KEYLESS_WINDING_ISOLATION',
  trainUntouched &&
    Math.abs(ratchetRatio - -32 / 48) <= 1e-12 &&
    CALIBER_WHEELS.crown.teeth === 32 &&
    CALIBER_WHEELS.ratchet.teeth === 48 &&
    CALIBER_WHEELS.ratchet.spokes === 5 &&
    Math.abs(CALIBER_PIVOTS.crown.y + CALIBER_WHEELS.crown.pitchR - 150) <= 1e-10,
  `ratchetOverCrown=${ratchetRatio.toFixed(6)} ratchetSpokes=${CALIBER_WHEELS.ratchet.spokes} trainUntouched=${trainUntouched}`
);

// K12. Analytical contact-angle tooth-into-valley alignment for all 5 mating pairs
const phases = computeMeshPhases();
const pairs = [
  { name: 'barrel->centerPinion', driver: 'barrel', driven: 'center', zDriven: CALIBER_WHEELS.center.pinionTeeth, usePinion: true },
  { name: 'center->thirdPinion', driver: 'center', driven: 'third', zDriven: CALIBER_WHEELS.third.pinionTeeth, usePinion: true },
  { name: 'third->fourthPinion', driver: 'third', driven: 'fourth', zDriven: CALIBER_WHEELS.fourth.pinionTeeth, usePinion: true },
  { name: 'fourth->escapePinion', driver: 'fourth', driven: 'escape', zDriven: CALIBER_WHEELS.escape.pinionTeeth, usePinion: true },
  { name: 'crown->ratchet', driver: 'crown', driven: 'ratchet', zDriven: CALIBER_WHEELS.ratchet.teeth, usePinion: false }
];

const angleField = (kin, id) => kin[`${id}AngleRad`];
const wWind = applyCrownWind(w0, 0.73, 2480);
const testCases = [
  { label: 't=0', ms: 0, w: w0 },
  { label: 't=137', ms: 137, w: w0 },
  { label: 't=2480+wind', ms: 2480, w: wWind }
];

let maxPhaseErr = 0;
let k12Details = [];
for (const tc of testCases) {
  const kin = evaluateCaliberState(tc.ms, tc.w);
  for (const p of pairs) {
    const wDrv = CALIBER_WHEELS[p.driver];
    const wDvn = CALIBER_WHEELS[p.driven];
    const theta = Math.atan2(wDvn.center.y - wDrv.center.y, wDvn.center.x - wDrv.center.x);
    const drvPhase = phases[p.driver].wheelPhase;
    const dvnPhase = p.usePinion ? phases[p.driven].pinionPhase : phases[p.driven].wheelPhase;

    // Exact static alignment at phase=0 (driver tooth tip -> θ; driven valley 0 center -> θ+π)
    const staticDrvErr = wrapMod(drvPhase - theta, (2 * Math.PI) / wDrv.teeth);
    const staticDvnErr = wrapMod(dvnPhase - (theta + Math.PI) + Math.PI / p.zDriven, (2 * Math.PI) / p.zDriven);

    // Exact dynamic tooth-into-valley interlocking at ANY timestamp t (and any crown wind!)
    // Tooth phase distance of driver tip from θ + tooth phase distance of driven valley 0 from θ+π ≡ 0 (mod 2π)
    const drvRel = (angleField(kin, p.driver) + drvPhase - theta) * wDrv.teeth;
    const dvnRel = (angleField(kin, p.driven) + dvnPhase - (theta + Math.PI) + Math.PI / p.zDriven) * p.zDriven;
    const meshErr = wrapMod(drvRel + dvnRel, 2 * Math.PI);

    const err = Math.max(staticDrvErr, staticDvnErr, meshErr);
    if (err > maxPhaseErr) maxPhaseErr = err;
    if (err > 1e-10) {
      k12Details.push(`${tc.label}:${p.name}=${err.toExponential(2)}`);
    }
  }
}

// Verify winding isolation under 10x cadence too
const t10x = advanceSimTime(100, 120, 10);
const k10Before = evaluateCaliberState(t10x, w0);
const k10After = evaluateCaliberState(t10x, applyCrownWind(w0, 0.73, t10x));
const wind10xIsolated =
  k10After.barrelAngleRad === k10Before.barrelAngleRad &&
  k10After.centerAngleRad === k10Before.centerAngleRad &&
  k10After.thirdAngleRad === k10Before.thirdAngleRad &&
  k10After.fourthAngleRad === k10Before.fourthAngleRad &&
  k10After.escapeAngleRad === k10Before.escapeAngleRad;

check(
  'K12_ANALYTICAL_CONTACT_ANGLE_MESHING',
  Number.isFinite(maxPhaseErr) && maxPhaseErr <= 1e-10 && wind10xIsolated,
  `maxPhaseErr=${maxPhaseErr.toExponential(3)} wind10xIsolated=${wind10xIsolated}${k12Details.length ? ' fails=[' + k12Details.join(',') + ']' : ''}`
);

// K13. Escape-circle pallet stones, 1:1 double roller, symmetric banking pins
const entryR = Math.hypot(
  s.entryStoneWorldRest.x - CALIBER_PIVOTS.escape.x,
  s.entryStoneWorldRest.y - CALIBER_PIVOTS.escape.y
);
const exitR = Math.hypot(
  s.exitStoneWorldRest.x - CALIBER_PIVOTS.escape.x,
  s.exitStoneWorldRest.y - CALIBER_PIVOTS.escape.y
);
const angEntry = Math.atan2(
  s.entryStoneWorldRest.y - CALIBER_PIVOTS.escape.y,
  s.entryStoneWorldRest.x - CALIBER_PIVOTS.escape.x
);
const angExit = Math.atan2(
  s.exitStoneWorldRest.y - CALIBER_PIVOTS.escape.y,
  s.exitStoneWorldRest.x - CALIBER_PIVOTS.escape.x
);
let spanDeg = Math.abs(angExit - angEntry) * RAD2DEG;
if (spanDeg > 180) spanDeg = 360 - spanDeg;

const entryBackX = CALIBER_PIVOTS.pallet.x + s.entryStoneLocal.x;
const entryBackY = CALIBER_PIVOTS.pallet.y + s.entryStoneLocal.y;
const exitBackX = CALIBER_PIVOTS.pallet.x + s.exitStoneLocal.x;
const exitBackY = CALIBER_PIVOTS.pallet.y + s.exitStoneLocal.y;
const localBackErr = Math.max(
  Math.hypot(entryBackX - s.entryStoneWorldRest.x, entryBackY - s.entryStoneWorldRest.y),
  Math.hypot(exitBackX - s.exitStoneWorldRest.x, exitBackY - s.exitStoneWorldRest.y)
);

const k73 = evaluateCaliberState(73, w0);
const bankUpperAng = Math.atan2(
  s.bankingPinUpper.y - CALIBER_PIVOTS.pallet.y,
  s.bankingPinUpper.x - CALIBER_PIVOTS.pallet.x
);
const bankLowerAng = Math.atan2(
  s.bankingPinLower.y - CALIBER_PIVOTS.pallet.y,
  s.bankingPinLower.x - CALIBER_PIVOTS.pallet.x
);
// Relative to -X rest shaft axis (π)
const upperOffsetDeg = Math.abs(((bankUpperAng - Math.PI + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) * RAD2DEG;
const lowerOffsetDeg = Math.abs(((bankLowerAng - Math.PI + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) * RAD2DEG;
const bankSymmetric =
  Math.abs(s.bankingPinUpper.x - s.bankingPinLower.x) <= 1e-10 &&
  Math.abs((s.bankingPinUpper.y + s.bankingPinLower.y) / 2 - CALIBER_PIVOTS.pallet.y) <= 1e-10 &&
  Math.abs(upperOffsetDeg - s.bankingPinOffsetDeg) <= 1e-10 &&
  Math.abs(lowerOffsetDeg - s.bankingPinOffsetDeg) <= 1e-10;

// Exact banking pin contact at ±5.5°: pin center lies at perpendicular distance (forkShaftHalfW + bankingPinRadius)
const rotLocal = (wx, wy, deg) => {
  const dx = wx - CALIBER_PIVOTS.pallet.x;
  const dy = wy - CALIBER_PIVOTS.pallet.y;
  const rad = deg * DEG2RAD;
  return {
    x: dx * Math.cos(rad) - dy * Math.sin(rad),
    y: dx * Math.sin(rad) + dy * Math.cos(rad)
  };
};
const upperInForkAtPlus = rotLocal(s.bankingPinUpper.x, s.bankingPinUpper.y, -s.alphaPDeg);
const lowerInForkAtMinus = rotLocal(s.bankingPinLower.x, s.bankingPinLower.y, s.alphaPDeg);
const kissErr = Math.max(
  Math.abs(Math.abs(upperInForkAtPlus.y) - (s.forkShaftHalfW + s.bankingPinRadius)),
  Math.abs(Math.abs(lowerInForkAtMinus.y) - (s.forkShaftHalfW + s.bankingPinRadius))
);
const pinsClearOfRimAndBridge =
  s.bankingPinUpper.x - s.bankingPinRadius > CALIBER_PIVOTS.balance.x + s.balanceR + 2.6 &&
  !isPointInPolygon(s.bankingPinUpper, BRIDGES.palletBridge.polygon) &&
  !isPointInPolygon(s.bankingPinLower, BRIDGES.palletBridge.polygon);

// Helper to rotate a pallet-local stone point by deg (matching Canvas rotate())
const rotStone = (local, deg) => {
  const rad = deg * DEG2RAD;
  return {
    x: CALIBER_PIVOTS.pallet.x + local.x * Math.cos(rad) - local.y * Math.sin(rad),
    y: CALIBER_PIVOTS.pallet.y + local.x * Math.sin(rad) + local.y * Math.cos(rad)
  };
};

// In D_LOCK, active locked ruby stone (entry on beat 0, exit on beat 1) rests within 0.25° of a club tooth tip
const lockToothErr = (() => {
  const escPhaseDeg = phases.escape.wheelPhase * RAD2DEG;
  const checkBeat = (ms, isEntry) => {
    const k = evaluateCaliberState(ms, w0);
    const st = rotStone(isEntry ? s.entryStoneLocal : s.exitStoneLocal, k.palletAngleRad * RAD2DEG);
    const stAng = Math.atan2(st.y - CALIBER_PIVOTS.escape.y, st.x - CALIBER_PIVOTS.escape.x) * RAD2DEG;
    const escDeg = k.escapeAngleRad * RAD2DEG;
    let best = 999;
    for (let i = 0; i < 15; i++) {
      const ta = i * 24 + escDeg + escPhaseDeg;
      const d = Math.abs((((ta - stAng + 540) % 360) - 180));
      if (d < best) best = d;
    }
    return best;
  };
  return Math.max(checkBeat(50, true), checkBeat(250, false));
})();

// Both entry & exit ruby stones stay strictly outside palletBridge polygon across -5.5°, 0°, +5.5°
const stonesClearOfPalletBridge = [-s.alphaPDeg, 0, s.alphaPDeg].every(
  (deg) =>
    !isPointInPolygon(rotStone(s.entryStoneLocal, deg), BRIDGES.palletBridge.polygon) &&
    !isPointInPolygon(rotStone(s.exitStoneLocal, deg), BRIDGES.palletBridge.polygon)
);

check(
  'K13_PALLET_STONES_ROLLER_AND_BANKING_PINS',
  Math.abs(entryR - 38.0) <= 1e-10 &&
    Math.abs(exitR - 38.0) <= 1e-10 &&
    Math.abs(spanDeg - 60.0) <= 1e-10 &&
    localBackErr <= 1e-10 &&
    k73.rollerAngleRad === k73.balanceAngleRad &&
    bankSymmetric &&
    kissErr <= 1e-10 &&
    pinsClearOfRimAndBridge &&
    lockToothErr <= 0.25 &&
    stonesClearOfPalletBridge,
  `entryR=${entryR.toFixed(6)} exitR=${exitR.toFixed(6)} span=${spanDeg.toFixed(6)}° localErr=${localBackErr.toExponential(2)} roller1to1=${k73.rollerAngleRad === k73.balanceAngleRad} bankSym=${bankSymmetric} kissErr=${kissErr.toExponential(2)} pinsClear=${pinsClearOfRimAndBridge} lockToothErr=${lockToothErr.toFixed(3)}° clearOfBridge=${stonesClearOfPalletBridge}`
);

// K14. Loupe cadence modes & continuous zero-discontinuity switching
const modesOk =
  Array.isArray(CADENCE_MODES) &&
  CADENCE_MODES.length === 3 &&
  CADENCE_MODES[0] === 0.25 &&
  CADENCE_MODES[1] === 1 &&
  CADENCE_MODES[2] === 10;
const s0 = 1000;
const sQuarter = advanceSimTime(s0, 100, 0.25);
const sNormal = advanceSimTime(s0, 100, 1);
const sFast = advanceSimTime(s0, 100, 10);
const sNeg = advanceSimTime(s0, -50, 10);
const sNaN = advanceSimTime(s0, Number.NaN, 1);
const sInf = advanceSimTime(s0, Number.POSITIVE_INFINITY, 1);

// Mid-beat switch from a common simMs causes zero angle discontinuity
const midMs = 137.4;
const beforeSwitch = evaluateCaliberState(midMs, w0);
const afterSwitch = evaluateCaliberState(advanceSimTime(midMs, 0, 10), w0);
const zeroJump =
  afterSwitch.balanceAngleRad === beforeSwitch.balanceAngleRad &&
  afterSwitch.palletAngleRad === beforeSwitch.palletAngleRad &&
  afterSwitch.escapeAngleRad === beforeSwitch.escapeAngleRad;

// Verify actual evaluateCaliberState() multi-beat Δescape angle scales cleanly from a clean beat lock
const kStart = evaluateCaliberState(100, w0);
const dEsc200_q = (evaluateCaliberState(advanceSimTime(100, 200, 0.25), w0).escapeAngleRad - kStart.escapeAngleRad) * RAD2DEG;
const dEsc200_1 = (evaluateCaliberState(advanceSimTime(100, 200, 1), w0).escapeAngleRad - kStart.escapeAngleRad) * RAD2DEG;
const dEsc200_10 = (evaluateCaliberState(advanceSimTime(100, 200, 10), w0).escapeAngleRad - kStart.escapeAngleRad) * RAD2DEG;
const dEsc800_q = (evaluateCaliberState(advanceSimTime(100, 800, 0.25), w0).escapeAngleRad - kStart.escapeAngleRad) * RAD2DEG;
const dEsc800_1 = (evaluateCaliberState(advanceSimTime(100, 800, 1), w0).escapeAngleRad - kStart.escapeAngleRad) * RAD2DEG;
const dEsc800_10 = (evaluateCaliberState(advanceSimTime(100, 800, 10), w0).escapeAngleRad - kStart.escapeAngleRad) * RAD2DEG;
const cadenceScalesEsc =
  dEsc200_10 > dEsc200_1 &&
  dEsc200_1 > dEsc200_q &&
  Math.abs(dEsc200_10 / dEsc200_1 - 10) <= 1e-10 &&
  dEsc800_10 > dEsc800_1 &&
  dEsc800_1 > dEsc800_q &&
  Math.abs(dEsc800_10 / dEsc800_1 - 10) <= 1e-10 &&
  Math.abs(dEsc800_1 / dEsc800_q - 4) <= 1e-10;

check(
  'K14_LOUPE_CADENCE_MODES_CONTINUOUS',
  modesOk &&
    sQuarter === 1025 &&
    sNormal === 1100 &&
    sFast === 2000 &&
    sNeg === 1000 &&
    sNaN === 1000 &&
    sInf === 1000 &&
    zeroJump &&
    cadenceScalesEsc,
  `modes=[${CADENCE_MODES.join(',')}] 0.25x=${sQuarter} 1x=${sNormal} 10x=${sFast} invalid=[${sNeg},${sNaN},${sInf}] zeroJump=${zeroJump} dEsc200=[${dEsc200_q.toFixed(0)}°,${dEsc200_1.toFixed(0)}°,${dEsc200_10.toFixed(0)}°] dEsc800=[${dEsc800_q.toFixed(0)}°,${dEsc800_1.toFixed(0)}°,${dEsc800_10.toFixed(0)}°]`
);

console.log(`\nCaliber Summary: ${passed}/${passed + failed} GREEN, ${failed} RED`);
process.exit(failed === 0 ? 0 : 1);
