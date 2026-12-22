# Easy Flip Top — Pacdora 152210

- Local style: `flip-top-easy` (`resources/js/lib/dieline/styles/flip-top-easy.ts`)
- Pacdora reference: https://www.pacdora.com/dielines-detail/custom-dimensions-flip-top-boxes-easy-dieline-152210
- Units mm, size mode **Manufacture dimensions**, L × W × H = 100.6 × 150.6 × 101.1, default stock 350g white paperboard 0.5 mm
- Fixture (DXF downloaded from Pacdora at the default stock, 2026-12-20):
  `resources/js/fixtures/dielines/easy-flip-top-152210-100.6x150.6x101.1-white-350g-0.5mm-reference.dxf`
- Materials offered: White Paperboard, Kraft Paperboard, Art Paper, Corrugated Board (N/F/E/B-flute and "Custom corrugated board", 0.8–3 mm). Only the caliper was seen to matter (E-flute 1.5 mm and custom 1.5 mm give the same sheet).

## Problem

The generator used the board thickness, but as one continuous rule. Pacdora's rule is stepped: it matched Pacdora up to 1 mm and drifted above it (no double crease, wrong crease inset over 1.5 mm).

## Measured thickness behaviour

Read from Pacdora's on-screen SVG (mm, from the cut outline's top left). Calipers 1.1–2 mm were set on E-flute, 0.8/1/1.6/2.5/3 on custom corrugated board, 0.5 on 350g white.

| t | sheet W × H | upright creases, left half | hook crease x | side wall crease y | base end crease y |
|---|---|---|---|---|---|
| 0.5 | 527 × 349.8 | 12, 61.8, 112.1, 213.2 | 112.6 | 99.6 | 100.1 |
| 0.8 | 526.4 × 348 | 12, 61.5, 111.8, 212.9 | 112.6 | 98.7 | 99.5 |
| 1.0 | 526 × 346.8 | 12, 61.3, 111.6, 212.7 | 112.6 | 98.1 | 99.1 |
| 1.1 | 530.2 × 341.8 | 12, 61.2, 63.4, 113.7, 214.8 | 114.8 | 95.6 | 96.7 |
| 1.2 | 530.4 × 340.8 | 12, 61.1, 63.5, 113.8, 214.9 | 115 | 95.1 | 96.3 |
| 1.5 | 531 × 337.8 | 12, 60.8, 63.8, 114.1, 215.2 | 115.6 | 93.6 | 95.1 |
| 1.6 | 531.2 × 338 | 12, 60.7, 63.9, 114.2, 215.3 | 115.2 | 93.7 | 94.7 |
| 1.8 | 531.6 × 336.4 | 12, 60.5, 64.1, 114.4, 215.5 | 115.4 | 92.9 | 93.9 |
| 2.0 | 532 × 334.8 | 12, 60.3, 64.3, 114.6, 215.7 | 115.6 | 92.1 | 93.1 |
| 2.5 | 533 × 329.8 | 12, 59.8, 64.8, 115.1, 216.2 | 116.6 | 89.6 | 91.1 |
| 3.0 | 534 × 324.8 | 12, 59.3, 65.3, 115.6, 216.7 | 117.6 | 87.1 | 89.1 |

Fixed at every caliper: base L (100.6), side wall W (150.6) and height D (101.1), half top L/2 (50.3), tuck strip 12, inner top L/2 − t.

Moves with t:

- `c` (inset of the base's end creases, the hook creases, the end flaps' sides, the inner top's inset): `t` up to 1.5 mm, then `max(1, t − 1)`.
- double crease between the top and the inner top: none up to 1.0 mm, `2t` wide from 1.1 mm.
- base end flap height: `D − 2t − c − doubleCrease`; its corner radius is ⅛ of (that + c).
- From the cut path at 0.5, 1.5, 2 and 3 mm: base corner round radius = `c`, its centre `round(c/3, 0.1)` inside the wall crease; gap beside the hooks `3 + t`; side flap foot 3 mm (4 mm over 1.5 mm); hook lead-in `max(2, 1.5t)`; slot width `max(2, 1.2t)`; tuck strip overhang 0.5 / 0.8 / 1.0 / 1.5.
- Relief round between flap and hook: 0.65 / 1.8 / 2.4 / 3.0 mm read from the path; the rule `min(max(round(1.2t, 0.05), t + 0.15), 1.5 + 0.5t)` is a fit that also reproduces the hook crease ends at the other seven calipers to 0.03 mm.

## Fix

`flipTopEasyBoard(t)` holds these rules; `flipTopEasyPanels` uses them for every size the user has not set by hand, and adds a `spine-left/right` panel for the double crease. Geometry at 0.5 mm is unchanged (all earlier tests pass).

## Scope of the initial caliper study

- **Verified match**: sheet size and all crease positions at the 11 calipers above; cut outline points at 0.5, 1.5, 2 and 3 mm (≤ 0.08 mm). Tests: `flipTopEasyPacdora.test.ts`.
- **Unverified**: cut outline at the other calipers (only creases and sheet size were read); the 1.5 → 2 mm thresholds for the 1 mm steps of the flap foot and slot depth (measured at 1.5 and 2 only, coded as "over 1.5 mm"); `c` between 2 and 2.5 mm; anything below 0.5 mm or above 3 mm; other box sizes; paperboard/kraft/art stocks other than 350g white (same caliper rule assumed).
- The earlier caliper study did not use the full DXF. See the subsequent 5 mm comparison below.

## Named grades, 2026-12-21

The signed-in Manufacture editor was read again for each named grade after the selected stock and SVG changed. Dimensions remained 100.6 × 150.6 × 101.1 mm. Sheet sizes are recorded in `docs/pacdora-sheets-2026-12-21.csv`. The regression table in `flipTopEasyPacdora.test.ts` also records the hook, wall, base, dust foot and tuck strip coordinates from each drawing.

New catalogue selections use these allowances. Saved designs retain the earlier generator. The five grades at 0.2, 0.26, 0.27, 0.32 and 0.33 mm have no hook or end crease inset. Their base corner radius remains 0.5 mm and the hook meets the side flap without the rounded relief. The 0.35, 0.42, 0.46 and 0.55 mm grades retain the inset and use relief radii of 0.45, 0.55, 0.60 and 0.65 mm respectively. The N-flute tuck strip overhang measures 1 mm. All ten named papers show a 3 mm bleed and N/F/E/B show 5 mm.

For the White 350 g reference DXF, `scripts/compare-dieline-dxf.mjs` sampled the full layers in both directions at a tolerance of 0.02 mm. Maximum residuals were 0.01063 mm for cuts and 0.00034 mm for scores. The fixture has a 537 × 359.8 mm bleed envelope, so its allowance is 5 mm. A generic 5 mm offset missed the reference by up to 0.10365 mm. The measured quadratic contour now differs by at most 0.00279 mm.

## Full editor layers and folding checks, 2026-12-21

The working tree based on `448676c` pairs `easy-flip-top-box` with the Pacdora 152210 URL above. The signed-in editor showed Manufacture dimensions of 100.6 × 150.6 × 101.1 mm with the standard flaps on each selection. The stock label and actual caliper came from the editor after the stock change. The SVG paths, individual faces, score endpoints, bleed translation and sheet sizes are stored in `resources/js/lib/dieline/reference/easy-flip-top-152210-editor.json`, keyed by the local picker IDs.

| Stock | Grade and caliper in mm | Bleed in mm |
| --- | --- | --- |
| White paperboard | 210 g 0.27, 250 g 0.35, 300 g 0.42, 350 g 0.5, 400 g 0.55, custom 0.5 | 3 |
| Kraft paperboard | 190 g 0.26, 250 g 0.33, 350 g 0.46, custom 0.5 | 3 |
| Art paper | 200 g 0.2, 350 g 0.32, custom 0.5 | 3 |
| Corrugated board | N 1, F 1.2, E 1.5, B 3, custom 1.5 | 5 |

The four hook radii measure 3.2 mm and the tuck strip corners measure 2 mm. The inner top lead measures 2 mm through N and 1.5 calipers on F, E and B. Paper slots follow the gap in 0.05 mm increments. On the five square joints the strip extends past the inner top on each end. The cut must include the four short vertical segments there, even where they coincide with a score. The inner faces omit the zero-area retraced edges of the editor SVG. Only the exact stock, size, standard flaps and margin select the captured bleed contour. A bleed-only edit keeps the measured cut and folds. Older saved designs retain the previous generator.

`easy152210Editor.test.ts` samples the reference arcs and quadratic curves independently at a 0.0005 mm chord bound. It aligns the cut origin and subtracts the SVG bleed translation for every grade. The 0.02 mm comparison limit covers the locally tessellated curves and the 0.001 mm DXF vertex precision. The test also checks the 5 mm White 350 g option against the separate archived native DXF.

The sampled cut, scores and bleed passed for all 18 entries. The largest distances in either direction were 0.011719, 0.000492 and 0.002676 mm respectively. These figures compare local DXF output with editor geometry. The archived White 350 g check above is the separate native DXF comparison.

The preview tests check 19 faces and 18 hinges on paper or N, and 21 faces and 20 hinges on the double-spine boards. The local sweep includes 101 positions and a separate shut check. Both allow intentional hook and strip contact using the existing `rubbing` tolerance in `foldCollisions.ts`. The tests also check that the top closes at 101.1 mm and that changing stock updates the preview. Matched-camera views, surface appearance, exposed flute rendering, other calipers and other sizes remain unverified by this comparison.

The [closed demo orientation test](demo-fold-orientations-20261221.md) also passed on the updated White 350 g preset. All 18 moving panel normals are within 0.8° of the static demo. That test covers direction only.
