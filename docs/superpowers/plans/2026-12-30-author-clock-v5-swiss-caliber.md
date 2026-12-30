# Author Clock v5.0.0 Swiss Caliber Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade Author Clock (`VAKİTNAME Cal. 1440`) to v5.0.0 with mathematically exact Swiss lever escapement & contact-angle gear meshing, Rolex Cal. 4161-inspired openwork bridges, zero front-face hover text jitter, razor-sharp WCAG-AA machined backplate controls, an Instrument Rail loupe cadence toggle (`¼× / 1× / 10×`), and a Vandercook idle guard.

**Architecture:** High-DPI 2.5D layered Canvas2D horology engine (`src/caliber.ts` + `src/movement.ts`) driven by real-time 18,000 vph kinematics inside the Reverso backplate, paired with a flat-settled anti-jitter DOM front/back architecture (`src/reverso.ts`, `src/scene.ts`, `src/styles.css`, `src/main.ts`).

**Tech Stack:** Vite 6, TypeScript 5.8, Three.js 0.188 (atmosphere/chassis flip only), Canvas2D 2× DPR, Web Audio API, headless Chromium CDP E2E tests, Node native TS stripping tests.

**Spec:** `docs/superpowers/specs/2026-12-30-author-clock-v5-swiss-caliber-design.md` (commit `4ae3edf`)

## Global Constraints
- Target repo: `/home/thecsa/Projeler/author-clock`. Never write code inside `/home/thecsa/Belgeler/Avenox`.
- Exact 1:1 real-time Swiss gear train (`Barrel 72 -> Center pinion 12 [6:1]`, `Center 64 -> Third pinion 8 [8:1]`, `Third 60 -> Fourth pinion 8 [7.5:1]`, `Fourth 70 -> Escape pinion 7 [10:1]`, `Escape 15 club teeth`; `2.5 Hz / 18,000 vph`, `200 ms/beat`, Escape `+12.000°/beat`).
- Zero-crossing synchronized escapement (`balAmpDeg = 250°`, `halfLiftMs = (200/π)*asin(26/250) ≈ 6.6345 ms`, `A_LIFT` centered on `0°` crossing with `-0.5°` recoil in first 20%, opposite-sign `palletAngleRad`, `±250°` reversals strictly `D_LOCK` with `0` escape velocity, `1:1` balance-to-roller angle, ruby pallet stones strictly on `r = ESCAPE_OUTER_R = 38.0` spanning `60°`, banking pins at `±5.5°`, `0.80 px` dart clearance).
- 5 Rolex Cal. 4161-inspired openwork bridges (`barrelBridge` with mainspring viewing aperture, `trainBridge`, `escapeCock`, `palletBridge`, vertical two-footed `balanceBridge` with `~14 px` slender waist, `r = 6.2` jewel boss, Paraflex/Incabloc shock spring, NO micrometer regulator arms), `5`-spoke skeletonized sunburst steel ratchet wheel, `8/8` pivots strictly inside bridge polygons, all vertices in `[0..720] × [0..300]`.
- Zero front-face hover text jitter: NO `--ptr-x`/`--ptr-y` mutations on `#app`; static `.paper-sheen` & `.chassis-rim`; `.monolith-card` uses `transform-style: flat; transform: none;` and `.face` uses `backface-visibility: visible;` whenever settled (`.in-motion` only during flip/scrub/intro); dirty-checked CSS var writes; idle WebGL pause on settled front; redundant hidden WebGL gears removed.
- Razor-sharp machined backplate controls: ZERO permanent `preserve-3d` or `perspective` on settled `.face-back` descendants; explicit `>= 1px` machined borders; inline SVG enameled Sun/Moon emblem; WCAG AA `>= 4.5:1` contrast on ALL labels, active states, inactive states, and loupe cadence buttons in BOTH Daylight and Night editions; zero `backdrop-filter: blur()`.
- Front face purity preserved (time, quote, colophon, capillary seconds track ONLY); monumental area `>50%` & `<70%` centered across `1920×1080`, `1440×900`, `1024×768`, `390×844`, `320×720`; Vandercook roller NEVER fires on pinned `?time=` or identical minute; PWA cache `author-clock-v5`, `package.json` version `5.0.0`.

## Review Focus
1. **Cadence switch continuity:** Switching `¼× ↔ 1× ↔ 10×` mid-beat must never jump gear/balance angles backward or forward (verified by `K14` and `T22`).
2. **Rapid pointer hover on front reading face:** 30 rapid pointer moves over `#quote-text` in Light and Dark themes must produce exact `0` pixel diff on `#quote-text`, zero `--ptr-*` inline style on `#app`, and `transformStyle === 'flat'` (verified by `T19`).
3. **`.in-motion` flip/settle lifecycle:** Reverso flip must still show real 3D `rotateY` mid-flight while settling strictly back to `flat`/`transform: none` after open, close, and intro (verified by `T04`, `T07`, `T19`, `T20`).
4. **Compact `320px` Instrument Rail:** Left caliber mark, center loupe cadence (`¼× | 1× | 10×`), and right enamel time must fit cleanly inside `320px` card width with zero clipping or horizontal overflow (verified by `T11`, `T16`, `T20`).
5. **Keyless winding isolation under `10×` cadence:** Manual crown wind moves `crown` and `ratchet` (`-32/48` ratio) without jumping barrel drum or going train angles even when cadence is `10×` (verified by `K11`, `K12`, `T18`).

---

### Task 1: Parametric Caliber Kinematics, Contact-Angle Meshing & 5 Openwork Bridges
**Files:** `src/caliber.ts`, `src/movement.ts` (minimal `.wheelPhase` compatibility), `scripts/test_caliber_kinematics.mjs`
- [ ] Update `scripts/test_caliber_kinematics.mjs` with `K01`–`K14` and confirm RED.
- [ ] Implement split `{ wheelPhase, pinionPhase }` contact-angle `computeMeshPhases()`, 0°-crossing `evaluateCaliberState()`, escape-circle `PALLET_STONES` + `bankingPins`, `5` openwork bridges (with `balanceBridge` vertical two-footed & `ratchet.spokes = 5`), and `advanceSimTime(simMs, dtMs, cadence)` in `src/caliber.ts`.
- [ ] Update `this.meshPhases.<id>` references in `src/movement.ts` to `.wheelPhase`.
- [ ] Verify `14/14 GREEN` and `npx tsc --noEmit`. Commit and review.

### Task 2: Rolex Cal. 4161-Inspired High-DPI Exhibition Movement Renderer
**Files:** `src/movement.ts`
- [ ] Implement continuous cadence simulation clock (`setCadence`, `getCadence`), L0 high-contrast rhodium/anthracite perlage + banking pins, L1–L3 sunburst barrel + visible mainspring coil + true meshing wheel/pinion planes (`drawPinion` using `pinionPhase`), L4 sculpted Swiss lever pallet fork (`maşa`) with ruby stones at `r = 38.0` + 1:1 double roller with crescent passing hollow + 4-spoke Microstella balance + blued Parachrom hairspring, L5 5 openwork chamfered bridges (mainspring viewing aperture in `barrelBridge`, slender `14 px` vertical `balanceBridge` without regulator arms), L5.5 5-spoke skeletonized steel ratchet + crown + flexing click, and L6 AR sapphire glint.
- [ ] Verify `npm run build` and `node scripts/test_caliber_kinematics.mjs` (`14/14 GREEN`). Commit and review.

### Task 3: Zero Front-Face Hover Jitter, Idle WebGL Optimization & Vandercook Guard
**Files:** `src/reverso.ts`, `src/scene.ts`, `src/main.ts`, `src/types.ts`, `src/styles.css`, `public/sw.js`, `package.json`, `scripts/test_ui_layout.mjs`
- [ ] Add `T19_FRONT_HOVER_ZERO_JITTER` and `T21_VANDERCOOK_IDLE_STABILITY` to `scripts/test_ui_layout.mjs` and confirm RED against current build.
- [ ] Remove `--ptr-x`/`--ptr-y` updates from `#app`, add `.in-motion` flat-when-settled lifecycle, dirty-check CSS var writes, delete redundant hidden WebGL gears and pause idle renders on settled front, add Vandercook idle guard (`forceRoller`), extend `window.__authorClock` (`setCadence`, `getCadence`, extended `getCaliberSnapshot`), bump `author-clock-v5` and `5.0.0`.
- [ ] Verify `npm run build` and `node scripts/test_ui_layout.mjs` (`T01`–`T19` + `T21` GREEN). Commit and review.

### Task 4: Razor-Sharp Machined Backplate Console, SVG Sun/Moon Emblem & Instrument Rail Loupe Cadence
**Files:** `index.html`, `src/styles.css`, `src/main.ts`, `scripts/test_ui_layout.mjs`
- [ ] Add `T20_BACKPLATE_SHARPNESS_AND_WCAG_CONTRAST` and `T22_MOVEMENT_LIVE_AND_LOUPE_CADENCE` to `scripts/test_ui_layout.mjs` and confirm RED.
- [ ] Add `.loupe-cadence` (`¼× | 1× | 10×`) in `.instrument-rail`, replace `.astro-disc` with crisp inline SVG `<svg class="astro-emblem">`, replace 3D `.drum-cylinder` with flat-settled crisp machined language toggle, enforce `>= 1px` machined borders and WCAG AA `>= 4.5:1` contrast in both Daylight and Night themes, and wire `.loupe-btn` clicks in `src/main.ts`.
- [ ] Verify `npm run build`, `npm test`, and `node scripts/test_ui_layout.mjs` (`22/22 GREEN`). Commit and review.

### Task 5: Close-Up Visual Inspection Loop, Whole-Branch Review & Merge
- [ ] Capture full viewports (`1920`, `1440`, `1024`, `390`, `320`) + high-DPI zoomed crops (`escapement`, `train/barrel`, `controls`) in Daylight & Night under `.taste-skill/shots_v5/`.
- [ ] Inspect every crop with `read_file`, log honest defects into `docs/superpowers/logs/2026-12-30-v5-decision-log.md`, iterate fixes until zero defects remain, and re-run all tests after each pass.
- [ ] Run whole-branch `v5-reviewer` on `git diff 7b22b6c..HEAD`, resolve any Critical/Important findings, commit log, merge `feat/v5-swiss-caliber` into `main`, ensure no stray preview servers remain.
