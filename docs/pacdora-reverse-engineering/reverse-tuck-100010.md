# Reverse Tuck End 100010 — board thickness

- Local style: `reverse-tuck` (`resources/js/lib/dieline/styles/tuck.ts`, `tuckEndPanels`, rule in `pacdoraTuckBoard`)
- Pacdora: https://www.pacdora.com/dielines-detail/custom-dimensions-tuck-end-boxes-double-tray-dieline-100010 (ID 100010)
- Units mm, size mode "Manufacture dimensions", L × W × H = 120 × 60 × 160, default stock 350g white paperboard 0.5 mm
- Reference export: `resources/js/fixtures/dielines/reverse-tuck-100010-120x60x160-white-350g-0.5mm-reference.dxf`
- Stocks offered: White Paperboard (210g 0.27, 250g 0.35, 300g 0.42, 350g 0.5, 400g 0.55, custom), Kraft Paperboard (120g 0.14, 190g 0.26, 250g 0.33, 350g 0.46, custom), Art Paper (200g 0.2, 350g 0.32, custom), Corrugated (N 1.0, F 1.2, E 1.5, B 3.0, custom 0.8–3; C-flute and thicker listed). Pacdora's flute calipers are not the app's.

## Problem

The generator ignored `thickness`. Pacdora redraws the net for every caliper, in steps, not linearly.

## Measured (dieline SVG, 1 unit = 1 mm; each row read after the redraw settled)

`step` = lid crease above the side walls' creases (side walls are `step` lower than the long walls, which stay 160).

| t | step | last wall | tuck side inset / slit radius | lock cut to crease | dust side gap | corner relief R | dust lid gap / foot | dust lid top | sheet W × H |
|---|---|---|---|---|---|---|---|---|---|
| 0.27 | 0 | 59.5 | 0.27 | 0.40 | 0.15 | none | 3.25 | 4.25 | 375.5 × 309.2 |
| 0.35 | 0.35 | 59.5 | 0.35 | 0.50 | 0.20 | 0.45 | 3.35 | 4.35 | 375.5 × 309.35 |
| 0.42 | 0.42 | 59.5 | 0.42 | 0.65 | 0.25 | 0.55 | 3.4 | 4.4 | 375.5 × 309.12 |
| 0.5 | 0.5 | 59.5 | 0.5 | 0.75 | 0.3 | 0.65 | 3.5 | 4.5 | 375.5 × 309 |
| 0.55 | 0.55 | 59.5 | 0.55 | 0.55 | 0.55 | 0.65 | 3.55 | 4.55 | 375.5 × 309.45 |
| 0.8 | 0.8 | 59 | 0.8 | 0.8 | 0.8 | 0.95 | 3.8 | 4.8 | 375 × 309.2 |
| 1.0 | 1.0 | 59 | 1.0 | 1.0 | 1.0 | 1.2 | 4.0 | 5.0 | 375 × 309 |
| 1.2 | 1.2 | 59 | 1.2 | 1.2 | 1.2 | 1.45 | 4.2 | 5.2 | 375 × 308.8 |
| 1.5 | 1.5 | 59 | 1.5 | 1.5 | 1.5 | 1.8 | 4.5 | 5.5 | 375 × 308.5 |
| 1.6 | 1.0 | 59 | 1.6 | 1.6 | 1.6 | 1.9 | – | – | 375 × 307.8 |
| 1.7 | 1.0 | 59 | 1.7 | 1.7 | 1.7 | 2.05 | 4.7 | 6.7 | 375 × 307.6 |
| 2.0 | 1.0 | 59 | 2.0 | 2.0 | 2.0 | 2.4 | 5.0 | 7.0 | 375 × 307 |
| 2.5 | 1.5 | 59 | 2.5 | 2.5 | 2.5 | 2.75 | 5.5 | 7.5 | 375 × 306.5 |
| 3.0 | 2.0 | 59 | 3.0 | 3.0 | 3.0 | 3.0 | 6.0 | 8.0 | 375 × 306 |

Fixed at every caliper: L 120, W 60 (first side), long walls 160, glue flap 16, tuck 15 from its crease, tuck radius 8, lock shoulder 8, dust flap 38, dust radius 9, dust foot 6, shoulder 3 × 3.

## Formula (`pacdoraTuckBoard(t)`)

- step: 0 below 0.3; `t` up to 1.5; `max(1, t − 1)` above 1.5
- last wall: `W − 0.5` below 0.8, `W − 1` from 0.8 (not measured between 0.55 and 0.8)
- tuck side inset = slit radius = `t`
- lock cut offset and notch: `t` above 0.5; 0.4 / 0.5 / 0.65 / 0.75 at 0.27 / 0.35 / 0.42 / 0.5 (interpolated)
- dust side gap: `t` above 0.5; `0.6 t` rounded to 0.05 up to 0.5
- corner relief: none below 0.3; `1.3 t` up to 0.5; `min(1.2 t, 1.5 + 0.5 t)` above, rounded to 0.05
- dust lid gap = lid foot = `3 + t`; lid top = gap + 1 up to 1.5, gap + 2 above
- sheet height = `2 (W + tuck − lock offset) + D + step`

## Fix

`tuckEndPanels` applies the rule as an offset from the 0.5 mm values for reverse tuck nets that carry flap sizes (not auto-lock, macaron, hang tab, cosmetics jar, straight tuck, or the measured 2D route). 0.5 mm output is unchanged. `generateMeasuredReverseTuck2D` (bounded 0.5 mm proof) is untouched.

## Status (docs/pacdora-parity.md)

- Verified against Pacdora at the 14 calipers above (regression test `reverseTuck100010.test.ts`): crease step, sheet width and height changes, fixed walls.
- Calibrated default/standard preset at 120 × 60 × 160: absolute widths and heights now pass all 14 saved rows (0.5 mm baseline 375.5 × 309, E-flute 375 × 308.5, B-flute 375 × 306). The long wall physically measures 160 and the last side wall uses the measured trim. Custom flaps, other sizes/variants and the separate measured 2D profile do not use this calibrated rule.
- Not verified: other L × W × H, calipers above 3 mm (formula extrapolates), kraft and art paper stocks (same caliper assumed to give the same net), 0.55–0.8 mm, bleed outline, lock notch below 0.5 mm (Pacdora 0.38 / 0.5 / 0.63, local uses the lock offset table).
- Changed sizes (2026-12-30, no new Pacdora readings): the parametric sheet now keeps the measured sheet's construction at any size — long walls the full depth, side walls `raise` lower, last wall trimmed 0.5 mm (1 mm just over 0.55 mm board, the shared glue-joint rule) — instead of only at 120 × 60 × 160, which had left changed sizes 0.5 mm too wide and tall. Flap sizes step with the box (glue by L + W, tuck by L, dust to the middle or W/2 + tuck/2, lock/radii/foot by the measured tuck-family steps in `pacdoraSteps.ts` / `solveTuckAndDust`), fitting the default sheet and the recorded square and 350 × 103 sheets; the exact step thresholds, the material menu by size (flutes past B at large sizes, none at small), size limits and side-to-side clamps, Flap Details values/limits at changed size and board, label places, inches and 3D at changed sizes were not read and stay not checked. Bleed is the stock's at every size (3 mm paper, 5 mm corrugated, custom corrugated 0.8 mm included, custom paper 0.8 mm excluded) and reaches the DXF; C/BE/A and double-wall grades are listed greyed, up to B-flute and custom corrugated 0.8–3 mm on.

## Signed-in editor check on 21 December 2026

Baseline `448676c`, local preset `reverse-tuck`, same URL and Manufacture input above, default flaps. The [normalized editor data](../../resources/js/lib/dieline/reference/reverse-tuck-100010-editor.json) stores the blue cut path, green 3 mm bleed, 13 face outlines and 12 score segments in mm for each of the five White, three Kraft (190, 250, 350) and two Art grades. The stock key and thickness are recorded on each profile. Coordinates were read after the displayed grade changed and the drawing settled. The live values supersede earlier paper estimates at this input. A stock switch can move the long and short walls independently. Manual flaps, unnamed stocks and other sizes retain their existing generation path.

[Regression checks](../../resources/js/lib/dieline/measuredReverseTuck.test.ts) cover four slit paths, hinge locations, outline and bleed bounds, finite transforms and assembled envelope. A separate [5 mm White 350 bleed](../../resources/js/lib/dieline/reference/bleed-100010-5mm.json) uses the native DXF above. Bidirectional sampling at a 0.02 mm tolerance gave maxima of 0.00276 mm for cut, 0.00034 mm for scores and 0.00137 mm for bleed. Other bleed widths and the remaining grades lack an independent full DXF overlay. Open, halfway and closed transforms are local checks. Matched rendered views and physical fit remain unverified.

## Same-input flute and custom follow-up

The 21 December follow-up captured the complete Manufacture drawing at the same input for N 1.0, F 1.2, E 1.5 and B 3.0 mm. Their sheet widths are 375 mm. The respective heights are 309, 308.8, 308.5 and 306 mm. The first dust hinge begins at X 137.863325, 138.263941, 138.794987 and 141.236068 mm. The 5 mm bleed has its own SVG translation. The selected Custom corrugated board at 1.5 mm matched the E shape. Custom White, Kraft and Art were each entered separately at 0.50 mm. They retained 5 mm bleed after the corrugated selection and produced cuts coincident with White 350. The paper default remains 3 mm. Select 5 mm for the custom paper comparison. Other calipers are unverified.

The [overlay test](../../resources/js/lib/dieline/reverseSvgOverlay.test.ts) samples the recorded circular arcs and quadratic curves with an independent parser at a chord error of 0.0005 mm. It compares both directions against the generated DXF for each of the 18 listed rows, and checks four pairs of open endpoints. The maximum distances were 0.002759 mm for the cuts, 0.000411 mm for the creases and 0.001420 mm for the bleed, within 0.02 mm. This checks export fidelity to the same editor curves used to build the measured profile. The separate native White 350 DXF remains a second control. No other native DXF or matched animated view is implied. Reproduce the numeric report with `DIELINE_SVG_REPORT=/tmp/reverse-100010.json npm test -- --maxWorkers=1 reverseSvgOverlay.test`.
