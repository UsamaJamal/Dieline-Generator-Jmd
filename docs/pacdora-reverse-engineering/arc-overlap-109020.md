# Tuck End with Arc Overlap Lid 109020 — board thickness

- Local style: `reverse-tuck` with `options.arcOverlap` (`styles/tuck.ts` arc branch, `styles/arcOverlapReference.ts`)
- Pacdora: https://www.pacdora.com/dielines-detail/custom-dimensions-tuck-end-boxes-arc-overlap-lids-dieline-109020 (ID 109020)
- Units mm, "Manufacture dimensions", 163.5 × 62 × 208, default E-flute 1.5 mm
- Reference export: `resources/js/fixtures/dielines/arc-overlap-109020-163.5x62x208-e-flute-1.5mm-reference.dxf` (and the earlier `arc-overlap-163.5x62x208.json`)
- Stocks offered: White Paperboard, Kraft Paperboard, Art Paper, Corrugated N / F / E / B / custom (field label 1.1~2 mm, but 0.8–3 applied); C-flute and thicker disabled.

## Measured catalogue settings

The local slug is `arc-overlap-lids-box`. The editor supplied each material name, thickness, input dimensions, size mode and sheet dimensions. The crease endpoints and face paths give the actual flap sizes. In particular, the 5° glue taper and 1° end taper are angles. The glue width is 56 mm at B-flute and 59 mm on the other measured stocks.

The 21 December 2026 [editor profiles](../../resources/js/lib/dieline/reference/arc-109020-editor.json) apply only when picking this catalogue box at its Manufacture size, with the standard flap settings and a recorded stock and caliper. Baseline commit `448676c`. The profile stores each stock's combined knife contour, 12 separate score segments, 13 face outlines and bleed. Stock names in the table are the picker IDs. Additional custom calipers remain separate from the 18 material selections.

| Material | Caliper (mm) | Sheet (mm) | Lid arc radius (mm) | Dust inset (mm) | Relief radius (mm) | Bleed (mm) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| art-200g | 0.2 | 509.6 × 330 | 60 | 3.2 | 0 | 5 |
| art-350g | 0.32 | 509.36 × 330 | 60 | 3.3 | 0 | 5 |
| art-custom | 0.5 | 509 × 329 | 60 | 3.5 | 0.65 | 5 |
| corrugated-b | 3 | 501 × 322 | 57 | 6 | 3 | 5 |
| corrugated-custom | 1.5 | 507 × 327 | 59.5 | 4.5 | 1.8 | 5 |
| corrugated-custom (additional reading) | 1 | 508 × 328 | 60 | 4 | 1.2 | 5 |
| corrugated-e | 1.5 | 507 × 327 | 59.5 | 4.5 | 1.8 | 5 |
| corrugated-f | 1.2 | 507.6 × 328 | 60 | 4.2 | 1.45 | 5 |
| corrugated-n | 1 | 508 × 328 | 60 | 4 | 1.2 | 5 |
| kraft-190g | 0.26 | 509.48 × 330 | 60 | 3.25 | 0 | 5 |
| kraft-250g | 0.33 | 509.34 × 330 | 60 | 3.35 | 0 | 5 |
| kraft-350g | 0.46 | 509.08 × 329.08 | 60 | 3.45 | 0.6 | 5 |
| kraft-custom | 0.5 | 509 × 329 | 60 | 3.5 | 0.65 | 5 |
| white-210g | 0.27 | 509.46 × 330 | 60 | 3.25 | 0 | 5 |
| white-250g | 0.35 | 509.3 × 329.3 | 60 | 3.35 | 0.45 | 5 |
| white-300g | 0.42 | 509.16 × 329.16 | 60 | 3.4 | 0.55 | 5 |
| white-350g | 0.5 | 509 × 329 | 60 | 3.5 | 0.65 | 5 |
| white-400g | 0.55 | 508.9 × 328.9 | 60 | 3.55 | 0.65 | 5 |
| white-custom | 0.5 | 509 × 329 | 60 | 3.5 | 0.65 | 5 |

The editor's end flap radius comes from the curved edge, independent of the sheet height. On the thin paper grades the straight flap reaches 61 mm and the rounded flap reaches 60 mm. The measured dust inset is the distance from the side crease to the straight edge of its flap. The relief matches the circular cut at the inner end of that edge. The thinnest grades have a straight shoulder without a relief arc.

The [regression test](../../resources/js/lib/dieline/arc109020Editor.test.ts) constructs the knife from individual faces and compares the exported DXF to the combined editor path through a separate SVG sampler. It also checks the scores and bleed after removing the editor's margin. Both directions are sampled at a 0.02 mm tolerance.

The 18 standard selections passed with maximum differences of 0.004895 mm for cuts, 0.000411 mm for scores and 0.005354 mm for bleed, rounded up. The additional 1 mm custom sample also passed, with the same profile as N-flute. The supplied E-flute DXF passed separately at 0.004392 mm, 0.000013 mm and 0.005337 mm respectively.

A local 101-position fold check tests the short dust flaps first, followed by the straight inner ends and then both curved outer lids. Explicit stacking keeps these layers in order on flush paper grades. The closed E-flute panel directions continue to pass the [public demo check](../../resources/js/lib/dieline/demoFoldOrientations.test.ts). Matched views, motion and board appearance remain unverified.

## Original parametric and saved designs

The earlier measurements and limitations below describe the retained fallback for unmarked saved designs, edited dimensions and settings outside the recorded profiles.

### Problem

The captured outline applied only at the exact size and 1.5 mm; the parametric net behind it used the caliper only for the glue flap, had every wall the same height and the same widths.

### Measured (custom corrugated board, value typed, read after the redraw)

`step` = front crease inside the back's; the sides sit `2 × step` inside. Back wall 163.5 × 208 and first side 62 never move; side flaps are 55 long at every caliper.

| t | step | front wall | last side | glue flap | back arc R | front flap | side flap inset | relief R | sheet W × H |
|---|---|---|---|---|---|---|---|---|---|
| 0.8 | 0.8 | 162.7 | 61.2 | 59 | 60 | 60.7 | 3.8 | 0.95 | 508.4 × 328 |
| 1.0 | 1.0 | 162.5 | 61.0 | 59 | 60 | 60.5 | 4.0 | 1.2 | 508 × 328 |
| 1.2 | 1.2 | 162.3 | 60.8 | 59 | 60 | 60.3 | 4.2 | 1.45 | 507.6 × 328 |
| 1.4 | 1.4 | 162.1 | 60.6 | 59 | 60 | 60.1 | 4.4 | 1.7 | 507.2 × 328 |
| 1.5 | 1.5 | 162.0 | 60.5 | 59 | 59.5 | 59.5 | 4.5 | 1.8 | 507 × 327 |
| 1.8 | 1.0 | 161.7 | 60.2 | 58 | 59.2 | 59.2 | 4.8 | 2.15 | 505.4 × 326.4 |
| 2.0 | 1.0 | 161.5 | 60.0 | 58 | 59 | 59 | 5.0 | 2.4 | 505 × 326 |
| 2.5 | 1.5 | 161.0 | 59.5 | 57 | 58 | 58 | 5.5 | 2.75 | 503 × 324 |
| 3.0 | 2.0 | 160.5 | 59.0 | 56 | 57 | 57 | 6.0 | 3.0 | 501 × 322 |

### Formula

- step: `t` up to 1.5, `max(1, t − 1)` above
- front wall `L − t`; last side `W − t`; front wall height `D − 2 step`; side walls `D − 4 step`
- glue flap: `W − 3` up to 1.5; `W − 2 − 2 step` above
- front flap: `W − 0.5 − t` below 1.5; `min(W − 1 − t, W + 1 − 2t)` from 1.5
- back arc radius: `min(W − 2, front flap)`
- side flap inset and last wall chamfer: `3 + t`
- sheet: width = glue + L + W + front + last side; height = `D + 2 R`

### Fix

The arc branch in `tuck.ts` now builds walls, glue flap and end flaps from these formulas. At 163.5 × 62 × 208 in 1.5 mm the captured outline is still used (unchanged); every other caliper or size gets the formula net.

### Status

- Verified at 163.5 × 62 × 208 for 0.8, 1, 1.2, 1.4, 1.8, 2, 2.5 and 3 mm (`arcOverlapDxf.test.ts`): sheet width and height, wall widths, glue flap width, crease steps — equal to Pacdora. 1.5 mm is the captured outline.
- Changed on purpose: at other sizes the 1.5 mm parametric net now has Pacdora's crease steps, `L − t` front and `W − t` last side (it had none before). Measurements at the reference size show the old net was wrong; other sizes themselves are not verified (the W-relative constants are assumed).
- Not matched: the corner relief arcs are drawn as half circles between the flap insets, not Pacdora's radius (`min(1.2 t, 1.5 + 0.5 t)`); the glue flap's 5° end taper and R 6 corners are as before; calipers below 0.8 or above 3 mm are extrapolated.
