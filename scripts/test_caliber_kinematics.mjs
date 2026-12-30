#!/usr/bin/env node
/**
 * VAKİTNAME Cal. 1440 — Mathematical & Horological Kinematics Unit Test
 * Runs directly on src/caliber.ts under Node 26 native TypeScript stripping.
 */

import {
  BRIDGES,
  CALIBER_PIVOTS,
  CALIBER_WHEELS,
  DEG2RAD,
  ESCAPEMENT_SPEC,
  RAD2DEG,
  applyCrownWind,
  createInitialWindingState,
  evaluateCaliberState,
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

const geo = verifyCaliberGeometry();

// 1. All 7 mesh/tangent distance errors <= 1e-10
const maxErr = Math.max(...Object.values(geo.meshErrors));
check(
  'K01_MESH_CENTER_DISTANCES_EXACT',
  maxErr <= 1e-10,
  `maxErr=${maxErr.toExponential(3)} (${JSON.stringify(Object.fromEntries(Object.entries(geo.meshErrors).map(([k, v]) => [k, Number(v.toExponential(2))])))})`
);

// 2. Crown wheel bottom tangent sits strictly on stem axis y = 150.0
check(
  'K02_CROWN_TANGENT_ON_STEM_AXIS',
  Math.abs(geo.crownBottomTangentY - 150.0) <= 1e-10,
  `crownBottomY=${geo.crownBottomTangentY.toFixed(12)}`
);

// 3. All 8 horological pivots supported inside the 4 real bridge polygons
const missingPivots = Object.entries(geo.pivotContainment).filter(([, ok]) => !ok).map(([k]) => k);
check(
  'K03_ALL_8_PIVOTS_INSIDE_4_BRIDGES',
  missingPivots.length === 0,
  missingPivots.length === 0 ? '8/8 pivots contained' : `outside=${missingPivots.join(',')}`
);

// 4. Bridges fit cleanly inside virtual 720 x 300 caliber plate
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
  outOfPlate.length === 0 ? `plate=720x300 clean` : `out=${outOfPlate.join(', ')}`
);

// 5. Swiss lever Law-of-Sines closure & anti-collision stone arc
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

check(
  'K06_STONE_SWEEP_LESS_THAN_HALF_PITCH',
  s.stoneSweepArc < s.halfToothPitchArc,
  `stoneArc=${s.stoneSweepArc.toFixed(3)}px < halfPitch=${s.halfToothPitchArc.toFixed(3)}px`
);

// 6. Guard dart clearance exact 0.80 px
check(
  'K07_GUARD_DART_CLEARANCE_EXACT',
  Math.abs(s.dartClearance - 0.8) <= 1e-10,
  `clearance=${s.dartClearance.toFixed(6)}px`
);

// 7. 4-phase beat kinematics: exact +12.000° per 200ms beat, Phase D dead lock zero velocity
const w0 = createInitialWindingState();
const kLockA = evaluateCaliberState(70, w0);
const kLockB = evaluateCaliberState(190, w0);
const kNextLock = evaluateCaliberState(270, w0);
const lockVel = Math.abs(kLockB.escapeAngleRad - kLockA.escapeAngleRad);
const beatStepDeg = (kNextLock.escapeAngleRad - kLockA.escapeAngleRad) * RAD2DEG;
check(
  'K08_PHASE_D_ZERO_VELOCITY_AND_12DEG_STEP',
  kLockA.phaseName === 'D_LOCK' && kLockB.phaseName === 'D_LOCK' && lockVel === 0 && Math.abs(beatStepDeg - 12.0) <= 1e-10,
  `lockVel=${lockVel} stepDeg=${beatStepDeg.toFixed(6)}`
);

const kDrop = evaluateCaliberState(48, w0);
check(
  'K09_PHASE_B_DROP_RUBY_SPARK',
  kDrop.phaseName === 'B_DROP' && kDrop.rubySpark > 0.65,
  `phase=${kDrop.phaseName} rubySpark=${kDrop.rubySpark.toFixed(3)}`
);

// 8. Exact 18,000 vph going train reduction ratios
const kRun = evaluateCaliberState(1270, w0);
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

// 9. Keyless winding strictly isolated from barrel drum & going train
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
  trainUntouched && Math.abs(ratchetRatio - -32 / 48) <= 1e-12 && CALIBER_WHEELS.crown.teeth === 32 && CALIBER_WHEELS.ratchet.teeth === 48 && Math.abs(CALIBER_PIVOTS.crown.y + CALIBER_WHEELS.crown.pitchR - 150) <= 1e-10,
  `ratchetOverCrown=${ratchetRatio.toFixed(6)} trainUntouched=${trainUntouched}`
);

console.log(`\nCaliber Summary: ${passed}/${passed + failed} GREEN, ${failed} RED`);
process.exit(failed === 0 ? 0 : 1);
