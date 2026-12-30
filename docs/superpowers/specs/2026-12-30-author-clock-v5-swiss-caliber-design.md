# Author Clock (VAKİTNAME Cal. 1440) v5.0.0 Design Specification

**Date:** 2026-12-30  
**Status:** Draft (awaiting builder check & user approval)  
**Target Repository:** `/home/thecsa/Projeler/author-clock` (baseline v4.0.0, commit `7b22b6c`)  
**Visual & Mechanical References:** Rolex Yacht-Master II Cal. 4161 exploded movement parts reference (uploaded by user) & `Mechanical Watch Animation` (`https://www.youtube.com/watch?v=JAuRonHZiR8`, 5-element mechanical watch chain: energy, wheels, escapement, controller, time indicator)

---

## 1. Intent and the Why

Author Clock already delivers 1,440/1,440 verified English and Turkish literary quotes inside a monumental Reverso brass-and-cotton monolith. However, inspecting the v4.0.0 codebase and rendered screenshots against real Swiss watchmaking mechanics revealed four gaps that break horological credibility and visual crispness:

1. **Unconvincing gear train visuals and arbitrary meshing:** Although `src/caliber.ts` enforces exact center distances, `computeMeshPhases()` uses hardcoded magic offsets (`0.14`, `+0.08`, `-0.06`, `* 0.45`) instead of analytical contact-angle tooth-into-valley alignment, and the solid `trainBridge` polygon blankets the steel pinions so viewers cannot see gears actually driving pinions.
2. **Mechanically inaccurate escapement and crude pallet fork (`maşa`):**
   - `balanceAngleRad` in `src/caliber.ts` is phase-inverted by 90° (`Math.sin(safeNow * omega - Math.PI / 2)` puts the balance at its dead-stop reversal `-225°` during `A_LIFT`, instead of crossing `0°` at peak angular velocity).
   - The double roller and ruby impulse pin in `src/movement.ts` rotate at `0.14×` instead of `1:1` with `balanceAngleRad`.
   - The pallet fork (`maşa`) reads as a thick straight bar without sculpted curved arms, clamping slots, banking pins, or a safety roller passing hollow, and its ruby stones are offset into rotated elbow coordinates rather than seated on the escape wheel's outer locking/impulse circle (`ESCAPE_OUTER_R = 38.0`).
3. **Front-face quote jitter on mouse hover:** Moving the pointer across the clock mutates `--ptr-x`/`--ptr-y` on `#app` on every `pointermove`, repainting `.paper-sheen` and `.chassis-rim` gradients behind `#quote-text`. Meanwhile `ReversoController.update()` writes `--crown-pull`, `--shadow-scale`, and `--edge-flash` every rAF frame even when idle; `.monolith-card` stays `transform-style: preserve-3d` and `.face` stays `backface-visibility: hidden` when settled; and Three.js renders continuously beneath the opaque reading face with duplicate hidden gears.
4. **Pale, soft backplate settings controls:** Nested `perspective: 360px` and `transform-style: preserve-3d` on `.drum-window` / `.drum-cylinder` force blurry 3D compositor rasterization even at rest. Low-opacity switch tracks (`8–11%`), faint borders, CSS-gradient sun/moon discs, and `opacity: 0.42` inactive astro text make the console look washed out rather than like machined horological instrumentation.

v5.0.0 fixes all four root causes simultaneously, upgrades the exhibition plate to a luminous Rolex-Cal.-4161-inspired openwork Swiss architecture, keeps 100% real-time horological gear ratios (with an optional unobtrusive loupe cadence toggle on the Instrument Rail for inspection), fixes the Vandercook proof roller idle guard, bumps the PWA cache to `author-clock-v5`, and records every step and decision in a running engineering log verified by RED→GREEN automated suites.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- **G1 — Real Swiss Going Train & Analytical Contact-Angle Meshing:**
  - Preserve exact integer tooth counts and 1:1 real-time gear ratios inside the `720 × 300` virtual caliber plate:
    - Barrel `72` teeth (`m = 2.15`, `pitchR = 77.4`) → Center pinion `12` (`6:1`)
    - Center `64` teeth (`m = 2.0`, `pitchR = 64.0`) → Third pinion `8` (`8:1`)
    - Third `60` teeth (`m = 1.95`, `pitchR = 58.5`) → Fourth pinion `8` (`7.5:1`)
    - Fourth `70` teeth (`m = 1.85`, `pitchR = 64.75`) → Escape pinion `7` (`10:1`)
    - Escape `15` club teeth (`outerR = 38.0`, `rootR = 25.5`)
    - Keyless works (strictly isolated from barrel drum and going train): Ratchet `48` teeth (`m = 2.1`, `pitchR = 50.4`) ↔ Crown `32` teeth (`m = 2.1`, `pitchR = 33.6`, bottom tangent exact `y = 150.0`).
  - Maintain `2.5 Hz / 18,000 vph` (`5` beats/s, `200 ms` per beat): Escape exact `12.000°/beat` (`10 RPM`), Fourth exact `1.000 RPM`, Third `1 rev / 7.5 min`, Center exact `1 rev / hour`, Barrel exact `1 rev / 6 hours`.
  - Replace hardcoded `computeMeshPhases()` offsets with analytical center-to-center contact-angle math (`θ_ij = atan2(c_j.y - c_i.y, c_j.x - c_i.x)`) so driving tooth tips drop squarely into driven pinion/wheel tooth valleys at every timestamp `t`.
  - Provide a compact, zero-blur **Horology Loupe Cadence Selector** (`1×` default real-time, `¼×` slow-motion escapement inspection, `10×` train ratio inspection) integrated quietly into the center of the Instrument Rail (`Kartuş Kuşağı`). It affects ONLY the exhibition movement simulation clock, never the displayed wall clock time, quote selection, or front reading face.

- **G2 — Mechanically Truthful Swiss Lever Escapement & Sculpted Pallet Fork (`Maşa`):**
  - **0° Zero-Crossing Synchronization:** Balance oscillation uses `balanceAngleRad = Math.sin(simMs * omega) * balAmpRad` (peak amplitude `±250°`, `omega = Math.PI / 200 ms`, `2.5 Hz` full cycle = `400 ms`), so unlocking and impulse occur strictly as the impulse pin passes through the fork horns (`|balanceAngleRad| <= β_lift = 26°`, physically exact `±6.6345 ms` = `13.269 ms` lift window centered on every zero crossing). `B_DROP` (`8 ms`), `C_SETTLE` (`10 ms`), and `D_LOCK` execute while the balance swings freely past `±26°` to `±250°` reversal and returns.
  - **True 1:1 Double Roller:** Both the impulse roller (carrying the crescent synthetic ruby impulse pin) and the safety roller (carrying a machined crescent passing hollow facing the guard pin at `0°`) rotate strictly `1:1` with `balanceAngleRad` on the balance staff.
  - **Exact Escape-Circle Pallet Jewel Seating:** Compute pallet entry and exit ruby stone positions analytically from the `ESCAPE_OUTER_R = 38.0` tangent locking circle spanning `2.5` escape tooth pitches (`60°` angular span on the escape wheel, centered about the escape-to-pallet axis). Each stone displays distinct locking and impulse bevel planes plus subtle translucent ruby depth and impact glint strictly during `A_LIFT`/`B_DROP`.
  - **Sculpted Swiss Lever Pallet Fork (`Maşa`):** Tapered mirror-beveled steel body, curved twin anchor arms with ruby jewel clamping slots, two polished steel **banking pins** bounding the `±5.5°` angular travel, slender tapered lever shaft, fine **guard pin (dart)** maintaining exact `0.80 px` clearance to the safety roller (entering the crescent passing hollow at `0°`), and precision curved **fork horns** visibly cradling the ruby impulse pin during lift.

- **G3 — Rolex Cal. 4161-Inspired Open Architectural Bridges & Finishing (Daylight & Night):**
  - Bright silver-rhodium overlapping **perlage** mainplate with stepped milled circular recesses and crisp rim highlights in Daylight; deep anthracite-rhodium with warm 2700K maillechort bridges in Night.
  - **5 sculpted openwork bridges** with bright 45° hand-beveled mirror anglage, brushed Geneva/radial finishing, countersunk jewel sinks, 18k gold chatons, translucent magenta-ruby bearings, and slotted thermally-blued/polished screws — shaped so **all 8/8 horological pivots** remain mathematically enclosed inside bridge polygons while keeping gear-to-pinion meshes, barrel/mainspring, 15 club teeth, pallet fork + stones + banking pins, and fork-horn ↔ impulse-pin engagement maximally exposed:
    1. **Barrel & Keyless Bridge:** Scalloped contour with a circular mainspring viewing aperture exposing the sunburst brass barrel drum and coiled blued mainspring beneath a **5-spoke skeletonized sunburst steel ratchet wheel** *(designer call — reveals both coiled mainspring and sunburst steel ratchet simultaneously)*, alongside the crown wheel (`y = 150.0` tangent), flexing click (`cliquet`) + spring, stem, Breguet pinion, and sliding clutch.
    2. **Open-Arc Gear Train Bridge:** Slender sweeping finger arms linking `center`, `third`, and `fourth` pivot bosses without blanketing meshing steel pinions.
    3. **Escape Wheel Cock / Slim Finger:** Independent tapered finger carrying the `escape` ruby chaton, leaving all 15 club teeth and pallet stone engagements unobstructed.
    4. **Minimal Hourglass Pallet Bridge (`pont d'ancre`):** Narrow waist centered strictly on `pallet`, leaving anchor arms, ruby stones, banking pins, and fork horns 100% open.
    5. **Traversed Two-Footed Balance Bridge (Rolex Cal. 4161 free-sprung style):** Spans **vertically** across the balance pivot with opposing anchored feet above and below, a slender central waist (`~14 px` horizontal width), and a compact jewel boss (`r = 6.2 px`, gold chaton `7.4 px`) topped with a Paraflex/Incabloc shock spring *(designer call — omits regulator index/micrometer arms because the balance is genuinely free-sprung with inner Microstella weights)*. This leaves `x > BALANCE_CENTER.x + 7.4 px` completely unobstructed so the crescent passing hollow (`r = 10.67`), guard pin tip (`+11.47`), `1:1` ruby impulse pin (`r = 16.42`), and curved fork horns are 100% visible, along with the 4-spoke gold balance rim and breathing blued Parachrom-style overcoil hairspring.
  - Multi-layer wheel rendering: thin tapered 4/5-spoke golden train wheels with recessed inner bevel rims, involute tooth flanks, cast shadows onto lower planes, and bright steel pinions rendered cleanly at their exact meshing plane so driving teeth visibly interlock with driven pinion leaves.

- **G4 — Zero Front-Face Text Jitter on Mouse Hover:**
  - Never mutate `--ptr-x`/`--ptr-y` on `#app` during `pointermove`; forward normalized pointer coordinates only to `ExhibitionMovementCanvas` when `phase === 'back'`.
  - Keep `.paper-sheen` and `.chassis-rim` strictly static architectural lighting gradients (zero hover-triggered DOM repaints on `.face-front`).
  - Introduce an `.in-motion` state class on `#monolith-card` applied ONLY during `opening`, `closing`, and `scrubbing`:
    - While `.in-motion`: `transform-style: preserve-3d; will-change: transform;` and `.face` gets `backface-visibility: hidden`.
    - When settled (`front` or `back`): `transform-style: flat; transform: none; will-change: auto;` and `.face` gets `backface-visibility: visible` (inactive face stays `visibility: hidden; opacity: 0`).
  - Dirty-check all CSS variable writes (`--crown-pull`, `--shadow-scale`, `--edge-flash`) so idle rAF frames perform zero DOM writes.
  - Pause Three.js continuous `renderer.render()` when settled on `front` with converged `themeCurrent === themeTarget`, zero `hourChimePulse`, and static camera; remove the hidden redundant WebGL gear train from `src/scene.ts` so WebGL focuses solely on studio atmosphere, metallic chassis thickness during flips, and lighting.

- **G5 — Razor-Sharp, High-Contrast Machined Backplate Settings Controls:**
  - Eliminate permanent `perspective: 360px` and `transform-style: preserve-3d` on settled controls (all 3 switches settle strictly flat with `transform: none` and crisp subpixel text). Any flip feedback uses a brief 2D crisp scale/slide or transient 3D transform removed immediately on `transitionend`.
  - Restyle `.controls-bay` as a **Swiss Horological Instrument Console** in both Daylight and Night editions:
    - Opaque/deeply recessed metallic or obsidian switch wells with crisp `1px` machined borders, fine inner chamfer highlights, and subtle corner screw/pin accents.
    - Solid brushed-metal active toggle plates with razor-sharp typography.
    - Replace the blurry CSS-gradient `.astro-disc` with a crisp inline SVG enameled Sun/Moon astronomical emblem (high-DPI sharp crescent moon, crisp sun rays, beveled brass ring).
    - Enforce **WCAG AA ≥ 4.5:1 relative-luminance contrast** on EVERY label, active option, inactive option, and rail loupe button in BOTH Daylight and Night themes (no faint `opacity: 0.42` washes!).

- **G6 — Project-Wide Audit Fixes & Relentless Red→Green Test Suite:**
  - Fix the Vandercook proof roller idle bug (`src/main.ts`): `renderNow(true)` must skip roller animation if `minuteKey === this.lastMinuteKey` or if `manualTimeOverride` is active (unless invoked explicitly via `window.__authorClock.triggerMinuteTransition()`).
  - Update `public/sw.js` cache name to `author-clock-v5` and `package.json` version to `5.0.0`.
  - Expand automated tests **RED-first** before editing product code, verify all RED failures accurately catch the bugs, implement fixes iteratively until **100% GREEN**, inspect zoomed close-up crops visually, and record every step/decision/result in `docs/superpowers/logs/2026-12-30-v5-decision-log.md`.

### Non-Goals
- Adding Yacht-Master II chronograph, regatta countdown, or automatic winding rotor complications.
- Modifying, translating, or expanding the verified EN (`3,091`) / TR (`1,450`) quote datasets.
- Adding any new text, buttons, or indicators to the front reading face.
- Building Tauri desktop or Android/iOS native widgets in this release.

### Anti-Goals
- Decorative unmeshed gear speeds divorced from tooth counts.
- Wide slab bridges hiding pinions, escape teeth, pallet jewels, or balance hairspring.
- Permanent 3D transforms, `perspective`, or `will-change: transform` on settled reading/button surfaces.
- Any `backdrop-filter: blur()` anywhere on the backplate or instrument rail.

---

## 3. Approaches Considered

| Approach | Summary | Trade-off | Decision |
| --- | --- | --- | --- |
| **Y1 — High-DPI 2.5D Layered Horology Engine + Flat-Settled Machined DOM** | Rebuild `src/caliber.ts` and `src/movement.ts` as an analytically meshed 2× DPR Canvas2D Swiss caliber with Rolex-inspired openwork bridges; decouple pointer lighting from `.face-front`; settle DOM flat with crisp SVG/WCAG-AA controls. | Cannot orbit the movement from arbitrary oblique 3D camera angles (Reverso exhibition window is viewed head-on anyway). Delivers razor-sharp teeth/0.8px clearances, solid 60 FPS, and exact pixel/math testability. | **Selected** (explicitly picked by user) |
| **Y2 — Full 3D Three.js Movement** | Model every toothed wheel, pinion, pallet fork, jewel, and bridge as 3D WebGL meshes. | WebGL AA softens micro-teeth and 0.80 px dart clearances; heavy SwiftShader/low-GPU overhead; harder to achieve museum-grade crispness on 2D head-on exhibition windows. | Rejected |
| **Y3 — Live SVG Vector Movement** | Render all wheels, perlage, shadows, and escapement parts as animated DOM `<svg>` nodes. | Heavy DOM recalculation/paint overhead with hundreds of perlage rings, multi-layer shadows, and 5 Hz escapement snaps; flatter metallic finish than Canvas2D gradients/offscreen caches. | Rejected |

---

## 4. Technical Architecture & Exact Specifications

### 4.1 `src/caliber.ts` — Parametric Geometry & Exact Kinematics
- Keep plate dimensions `CALIBER_W = 720`, `CALIBER_H = 300`, `STEM_AXIS_Y = 150.0`.
- Add `export type CadenceMode = 0.25 | 1 | 10;` and `export const CADENCE_MODES`.
- **Simulation clock mapping:** When cadence changes, maintain continuous `simTimeMs` integration (`simTimeMs += dtMs * cadence`) so switching `1× ↔ ¼× ↔ 10×` produces **zero visual jump** or sudden angle discontinuity.
- **Analytical `computeMeshPhases()` (Split Wheel & Pinion Arbor Phases — *designer call*):**
  - Return `{ wheelPhase: number; pinionPhase: number }` for every arbor in `CALIBER_WHEELS` (modeling independent pinion clocking on each compound arbor, just as in watchmaking).
  - Anchor `barrel.wheelPhase = atan2(center.y - barrel.y, center.x - barrel.x)` so barrel tooth `0` tip points directly along the barrel→center pitch contact angle `θ_bc`.
  - For each mating pair `(driver, driven)` with exact pitch center angle `θ = atan2(driven.y - driver.y, driven.x - driver.x)` and reverse angle `θ_rev = θ + π`:
    - Drive tooth `0` tip aligns strictly at `driverPhase = θ`.
    - Driven pinion (or mating wheel `ratchet` for `crown`) valley center (half-pitch offset `π / Z_driven_mesh`) aligns strictly at `drivenPinionPhase = θ_rev - π / Z_driven_mesh` (normalized to `[-π, π)`).
    - Because angular velocities obey exact ratio `ω_driven / ω_driver = -Z_driver / Z_driven_mesh`, tooth tips remain strictly centered in driven valleys for **all** `t >= 0` with zero error (`<= 1e-10 rad`).
    - Apply the exact same formula to the keyless pair `(crown, ratchet)` at `θ_cr = atan2(ratchet.y - crown.y, ratchet.x - crown.x)`.
- **0° Zero-Crossing Escapement Timing (`200 ms` beat = `18,000 vph` — *physically exact designer call*):**
  - Balance wheel: `balAmpDeg = 250.0`, `omega = Math.PI / beatMs` (`2.5 Hz` full cycle = `400 ms`), `balanceAngleRad = Math.sin(simMs * omega) * (250 * DEG2RAD)`.
  - Physically exact lift half-window: `halfLiftMs = (beatMs / Math.PI) * Math.asin(BETA_LIFT_DEG / balAmpDeg)` (`≈ 6.6345 ms`; total `A_LIFT` duration `= 2 * halfLiftMs ≈ 13.269 ms`).
  - Shifted beat coordinate for unambiguous phase boundaries:
    - `shiftedMs = Math.max(0, simMs) + halfLiftMs`
    - `beatIndex = Math.floor(shiftedMs / beatMs)`
    - `bp = shiftedMs - beatIndex * beatMs` (`∈ [0, 200)`)
    - `parity = beatIndex % 2 === 0 ? 1 : -1` (matches direction of balance zero crossing: at `simMs = 0`, `beatIndex = 0`, `bp = halfLiftMs`, `balance = 0°` moving positive, `parity = +1`).
  - Exact 4-phase boundaries inside `bp ∈ [0, 200)`:
    - **`A_LIFT` (`0 <= bp < 2 * halfLiftMs`, i.e., `|balanceAngleRad| <= 26°`):** `u = bp / (2 * halfLiftMs)`. Unlocking produces a subtle authentic `-0.5°` recoil during `u ∈ [0, 0.2]` *(designer call)*, then climbs via smoothstep to `+10.2°`. Meanwhile pallet angle sweeps monotonically in the **opposite sign** to `balanceAngleRad` (physical pin-in-horn coupling: from `+parity * ALPHA_P_DEG` to `-parity * ALPHA_P_DEG` across `0°` at `u = 0.5`), keeping the ruby impulse pin strictly inside the fork horns (`|pinOffset| <= lSlotExit`) with zero clipping.
    - **`B_DROP` (`2 * halfLiftMs <= bp < 2 * halfLiftMs + 8`):** Escape snaps from `+10.2°` to exact `+12.000°`; pallet rests against opposite banking pin (`-parity * ALPHA_P_DEG`); `rubySpark` peaks at `1.0`.
    - **`C_SETTLE` (`2 * halfLiftMs + 8 <= bp < 2 * halfLiftMs + 18`):** `0.25°` elastic cushion onto dead-lock face; `rubySpark` decays smoothly to `0`.
    - **`D_LOCK` (`2 * halfLiftMs + 18 <= bp < 200`):** Exact `+12.000°`, **zero escape velocity** (`0`), pallet locked cleanly against banking pin at `-parity * ALPHA_P_DEG`. At `simMs = 100 ms` (`balance = +250°` dead-stop reversal) and `simMs = 300 ms` (`balance = -250°` reversal), phase is strictly **`D_LOCK`**.
- **Escape-Circle Pallet Stones & Banking Pins:**
  - Define explicit `PALLET_STONES` geometry in `ESCAPEMENT_SPEC` derived from `ESCAPE_CENTER`, `PALLET_CENTER`, and `ESCAPE_OUTER_R = 38.0`:
    - Escape-to-pallet angle `φ_ep = atan2(PALLET_CENTER.y - ESCAPE_CENTER.y, PALLET_CENTER.x - ESCAPE_CENTER.x)`.
    - Entry stone locking corner sits on `r = ESCAPE_OUTER_R` at `φ_ep - 30°` (spanning exact `2.5` escape tooth pitches = `60°` angular arc between entry and exit stones).
    - Exit stone locking corner sits on `r = ESCAPE_OUTER_R` at `φ_ep + 30°`.
    - Both stone positions are transformed into the pallet fork's local frame (relative to `PALLET_CENTER`) so they can be drawn directly inside the fork's rotated coordinate system with exact zero-drift alignment!
    - Two polished **banking pins** sit fixed to the mainplate bounding the fork shaft sweep at `palletAngleRad = ±5.5°` (exact `α_p = 5.5°` contact limit).
- **5 Openwork Bridge Specifications (`BRIDGES`):**
  - `barrelBridge`: Scalloped right-hand bridge enclosing `barrel` and `crown` pivots.
  - `trainBridge`: Slender curved open-arc bridge enclosing `center`, `third`, and `fourth` pivots.
  - `escapeCock`: Slim tapered cock enclosing `escape` pivot without covering club teeth.
  - `palletBridge`: Minimal narrow hourglass `pont d'ancre` enclosing `pallet` pivot only.
  - `balanceBridge`: Traversed two-footed Rolex-style bridge anchored at top and bottom of the balance cavity, enclosing `balance` pivot while leaving left and right sides completely open.
  - Invariant: `verifyCaliberGeometry()` verifies `8/8` pivots strictly inside their assigned bridge polygon, all bridge vertices strictly inside `[0..720] × [0..300]`, all mesh distances `<= 1e-10`, crown tangent exact `y = 150.0`, stone corners at `r = ESCAPE_OUTER_R` within `<= 1e-10` at rest, stone span exact `60°`, `dartClearance = 0.80 px`, `stoneArc < halfToothPitchArc`, and analytical mesh phase alignment error `<= 1e-10`.

### 4.2 `src/movement.ts` — Rolex-Inspired High-DPI 2.5D Exhibition Renderer
- Render pipeline (6.5+ clean layers, all crisp `2×` DPR offscreen cached where static):
  - **L0:** High-contrast bright rhodium (Daylight) or anthracite-rhodium (Night) overlapping **perlage** mainplate + stepped milled circular recesses + fixed polished steel **banking pins** bounding pallet fork sweep.
  - **L1:** Sunburst brushed brass barrel drum with visible coiled blued mainspring (tension responds to `winding.reserveRatio`) + Center wheel (`64` gold teeth) & recessed bevel spokes.
  - **L2:** Third wheel (`60` gold teeth) + bright steel Center pinion (`12` leaves) meshing directly with Barrel.
  - **L3:** Fourth wheel (`70` gold teeth) + steel Third pinion (`8` leaves) + steel Fourth pinion (`8` leaves) + 15-club-tooth Escape wheel (`38.0` outerR) + steel Escape pinion (`7` leaves). *(Builder note: draw each pinion strictly at its mating wheel's Z-plane so teeth visibly drive pinion leaves!)*
  - **L4:**
    - **Sculpted Swiss Lever Pallet Fork (`maşa`)**: tapered steel shaft, delicate curved twin anchor arms with ruby jewel clamping slots, locking & impulse face ruby stones seated exactly on `ESCAPE_OUTER_R = 38.0`, drop impact glint spark, fine brass/steel guard pin (dart), and curved precision fork horns.
    - **1:1 Double Roller & Free-Sprung Balance Assembly**: steel safety roller with machined **crescent passing hollow** aligned directly toward the fork dart at `balance = 0°`, concentric impulse roller carrying the bright ruby **impulse pin** rotating strictly `1:1` with `balanceAngleRad`, breathing **blued Parachrom-style overcoil hairspring**, 4-spoke gold balance rim (`R = 62.0`) with **8 inner Microstella-style regulating weights** (Rolex Cal. 4161 signature!), and dynamic rim drop shadow.
  - **L5:** **5 sculpted openwork chamfered bridges** (`barrelBridge` with circular mainspring viewing aperture, `trainBridge`, `escapeCock`, `palletBridge`, `balanceBridge` vertical two-footed Rolex-style free-sprung bridge with slender `14 px` waist & compact `r = 6.2 px` jewel boss) with bright 45° hand-beveled mirror anglage, fine Geneva/radial brushing, countersunk jewel sinks, 18k gold chatons, magenta-ruby bearings, Paraflex/Incabloc shock spring, and slotted thermally-blued/polished screws.
  - **L5.5:** Upper black-polish keyless works steel (stem along `y = 150.0`, Breguet pinion, sliding clutch, **5-spoke skeletonized sunburst steel Ratchet `48`** exposing the blued mainspring coil beneath, **Crown `32`** wheel, flexing click/cliquet + curved blued click spring).
  - **L6:** Subtle anti-reflective sapphire crystal rim & pointer-driven specular loupe sheen (active ONLY when backplate is visible).
- Expose `setCadence(mode: CadenceMode)` and `getCadence(): CadenceMode`, updating `simTimeMs` continuously with zero angle jumps.
- Remove the stale `movement.ts` pointer tilt fallback when `phase !== 'back'`.

### 4.3 `src/reverso.ts` & `src/scene.ts` — Flat-When-Settled Anti-Jitter Engine
- Remove ALL `this.stageEl.style.setProperty('--ptr-x', ...)` and `--ptr-y` updates from `ReversoController` (`pointermove` forwards normalized coordinates solely to `callbacks.onPointer(nx, ny)` which `main.ts` gates on `reverso.isOpen()`).
- Add `.in-motion` class management on `#monolith-card`:
  - Applied on `open()`, `close()`, and `scrubbing` start.
  - Removed inside `settleFront()` and `settleBack()`.
- Dirty-check `--crown-pull`, `--shadow-scale`, and `--edge-flash` writes so identical rounded values skip DOM writes completely.
- In `src/scene.ts`:
  - Remove the redundant hidden WebGL gear train (`this.gears`, `this.balanceWheel`, `bridgeLeft`, `bridgeRight`) that sat hidden behind the opaque HTML face.
  - Add `needsRender` dirty flag / settle check so when `phase === 'front'`, `themeCurrent` has converged within `0.002` of `themeTarget`, and `hourChimePulse === 0`, the idle rAF loop skips `renderer.render()` cleanly (zero wasted GPU/CPU repaint under the front reading face). Re-render immediately on theme change, resize, chime pulse, or Reverso flip.

### 4.4 `index.html`, `src/styles.css`, `src/main.ts`, `src/types.ts` — Machined Console, Loupe Cadence & Audit Fixes
- **Instrument Rail (`Kartuş Kuşağı`, height `40px` desktop, `36px` tablet/mobile, `32px` 320px):**
  - Left: engraved `VAKİTNAME · CAL. 1440` (zero blur).
  - Center: compact machined **Loupe Cadence Pill** (`¼×` | `1×` | `10×`, `role="radiogroup"`, crisp `1px` border, solid active plate, WCAG AA `≥ 4.5:1` contrast, `min-height: 26px` desktop / `24px` mobile, zero blur).
  - Right: two blued-screw Grand Feu enamel live time aperture (`--:--`).
- **Controls Bay (EXACTLY 3 tactile controls, flat-settled razor sharp):**
  - Remove permanent `perspective: 360px` and `transform-style: preserve-3d` on `.drum-window` / `.drum-cylinder`. Replace the 3D-blurred flip with a crisp flat 2D brass barrel switch transition (instant sharp subpixel text at rest, subtle `translateY` + fade swap only during active click transition).
  - Deepen switch wells with solid high-contrast recessed finishes + `1px solid` machined borders in both Daylight (warm machined stone/bronze-slate well `#d8d0c0` with `#5f523e` border, crisp `#1a150e` ink) and Night (deep anodized gunmetal `#0f1012` with `#705c38` border, crisp `#f4ebd9` ink).
  - Remove `opacity: 0.42` dimming on inactive astro option; use explicit high-contrast secondary ink meeting WCAG AA `≥ 4.5:1` against its recessed track background in both themes!
  - Replace the CSS-gradient `.astro-disc` with a crisp inline SVG enameled emblem (sun with geometric rays on porcelain sky half; sharp crescent moon + tiny stars on midnight navy enamel half; chamfered brass bezel ring).
- **Vandercook Roller Idle Guard (`src/main.ts`):**
  - In `renderNow(useRollerTransition)`: guard `shouldAnimate` with `minuteKey !== this.lastMinuteKey && !this.manualTimeOverride` (add explicit `forceRoller` parameter used strictly by `window.__authorClock.triggerMinuteTransition()`).
- **Test Hook Extensions (`window.__authorClock`):**
  - Add `setCadence(mode)`, `getCadence()`, and extend `getCaliberSnapshot()` with `balanceAngleRad`, `palletAngleRad`, `phaseName`, `escapeAngleRad`, `fourthAngleRad`, `thirdAngleRad`, `centerAngleRad`, `barrelAngleRad`, `ratchetAngleRad`, `crownAngleRad`, `simTimeMs`, `entryStoneR`, `exitStoneR`.
- **PWA Version Bump:**
  - `package.json`: `"version": "5.0.0"`.
  - `public/sw.js`: `CACHE_NAME = 'author-clock-v5'`.
- **Running Engineering Log:**
  - Maintain `docs/superpowers/logs/2026-12-30-v5-decision-log.md` throughout every iteration, recording root causes, design choices, RED test outputs, fixes, visual crop critiques, and GREEN results.

---

## 5. Verification Strategy (RED → GREEN Before Claiming Done)

1. **Unit & Kinematic Proof (`scripts/test_caliber_kinematics.mjs`):**
   - `K01`–`K04`: exact center distances `<= 1e-10`, crown tangent exact `y = 150.0`, `8/8` pivots inside **5** openwork bridges, all bridge vertices inside `720 × 300`.
   - `K05`–`K07`: Swiss lever Law-of-Sines closure, stone sweep arc `<` half tooth pitch, dart clearance exact `0.80 px`.
   - `K08`–`K09`: **0° zero-crossing synchronization** (at `balance = ±250°` reversal, phase is strictly `D_LOCK` with `0` escape velocity; at `balance = 0°` zero crossing, phase is strictly `A_LIFT`; each `200 ms` beat advances escape exact `+12.000°`; `B_DROP` fires ruby spark).
   - `K10`–`K11`: exact going train ratios (`-1/10`, `1/75`, `-1/600`, `1/3600`) and keyless winding isolation (`-32/48`, barrel/train untouched).
   - `K12` *(NEW)*: Analytical contact-angle tooth-into-valley meshing proof for all 5 mating pairs (`barrel-center`, `center-third`, `third-fourth`, `fourth-escape`, `crown-ratchet`) at `t = 0` AND multiple non-zero timestamps.
   - `K13` *(NEW)*: Entry & exit ruby pallet stones sit strictly on `r = ESCAPE_OUTER_R = 38.0` (`<= 1e-10`) at rest, spanning exact `60°` (`2.5` escape pitches), and double roller impulse pin rotates `1:1` with `balanceAngleRad`.
   - `K14` *(NEW)*: Loupe cadence modes (`0.25×`, `1×`, `10×`) scale angular velocity accurately with zero discontinuity on mode switch.
2. **Headless Chromium E2E, Anti-Jitter, Sharpness & Contrast (`scripts/test_ui_layout.mjs`):**
   - Retain all 18 v4.0.0 checks (updated for `5` bridges & `author-clock-v5` cadence rail).
   - `T19` *(NEW — Hover Zero-Jitter)*: Sweep 30 pointer positions directly over `#quote-text`; assert `#app` has NO `--ptr-x`/`--ptr-y` mutation, `#monolith-card` has `transformStyle === 'flat'`, `#quote-text` bbox delta is `0.0 px`, AND cropped PNG screenshot comparison produces **exact 0 changed pixels**.
   - `T20` *(NEW — Backplate Control Sharpness & WCAG AA Contrast)*: Assert zero `preserve-3d`/`perspective` on settled `.face-back` descendants, explicit `>= 1px` borders on all 3 controls & loupe buttons, SVG astronomical emblem present, and computed **WCAG relative-luminance contrast ≥ 4.5:1** for every label, active option, inactive option, and loupe button in **both Daylight and Night themes**.
   - `T21` *(NEW — Vandercook Idle Stability)*: On static pinned load (`?time=14:30`), assert `.proof-roller` does NOT have `.active` and quote opacity/clip-path are cleanly settled.
   - `T22` *(NEW — Movement Live Render & Loupe Cadence E2E)*: Sample `movement-canvas` pixel changes over time in `1×`, `¼×`, and `10×` modes; verify `10×` produces strictly faster gear motion than `1×` and `¼×`, while front wall clock time remains unchanged.
3. **Close-Up Visual Critique Loop (Unlimited Iterations Until Clean):**
   - Capture full viewports (`1920×1080`, `1440×900`, `1024×768`, `390×844`, `320×720`) PLUS high-DPI zoomed crops of:
     - Escapement + pallet fork (`maşa`) + ruby stones + banking pins + balance bridge (Daylight & Night)
     - Backplate controls bay & instrument rail loupe (Daylight & Night)
     - Front reading face hover state & minute roller mid-sweep
   - Visually inspect every crop with `read_file`, log honest defects into `docs/superpowers/logs/2026-12-30-v5-decision-log.md`, iterate fixes, re-run ALL suites until zero defects remain.
4. **Data Quality & Production Build:**
   - `python3 scripts/test_data_quality.py`, `python3 scripts/verify_quotes.py`, `npm run build` (0 TypeScript or Vite errors).

---

## 6. What's Left to the Builder

- Exact Bézier control points for the 5 bridge silhouettes, scrollwork/brushing line density, and chamfer highlight stop positions (provided all `8/8` pivot-containment, visibility, and `[0..720]×[0..300]` invariants pass).
- Exact hex color fine-tuning within the bright rhodium Daylight / warm 2700K maillechort Night palettes (provided WCAG AA `≥ 4.5:1` contrast passes on every UI label and button state).
- Minor mobile spacing adjustments on `390×844` and `320×720` so monumental area stays strictly within `50%–70%` with zero clipping or horizontal overflow.
