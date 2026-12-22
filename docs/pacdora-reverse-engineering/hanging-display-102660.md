# Hanging display box 102660

On 21 December 2026, the [signed-in Pacdora editor](https://www.pacdora.com/dielines-detail/custom-dimensions-tuck-end-boxes-back-open-dieline-102660) opened in Manufacture dimensions at 120 × 40 × 180 mm, with 350 gsm white paperboard at 0.5 mm. The [catalogue](../pacdora-catalogue-added-2026-12-21.csv) identifies model 9359 and stock 103 for local slug `hanging-display-box`. The base commit was `448676c`. The remaining stock readings use the grade and actual thickness from the editor controls. Alternate numeric stock IDs were unavailable. There were no optional flap overrides.

## Sheet and stock changes

The [normalized editor drawings](../../resources/js/lib/dieline/reference/hanging-display-102660-editor.json) retain the face paths, physical scores, overall cut, bleed and caliper for each observed selection. Circular arc rotations of 90° were normalized to 0° after checking both radii were equal. Each bleed path carries the margin added to its coordinates in the editor.

The old 0.5 mm default had a 288.5 × 375.5 mm sheet. Other grades could differ from a direct thickness calculation. The 400 gsm white stock at 0.55 mm gave 288.9 mm across the sheet, while the original generator gave 288.35 mm. The 210 gsm stock at 0.27 mm has a 0.25 mm cut beyond each end-tuck score. The hanging slot is 40 × 7 mm with a 6 mm radius bump, centred horizontally and 15.5 mm below the top cut. The tab crease moves with the stock. Its offset from that slot is 24 mm on the 0.5 mm grade.

The [stock profile](../../resources/js/lib/dieline/styles/hanging102660Profile.ts) applies to a newly selected Manufacture preset. The [generator](../../resources/js/lib/dieline/styles/hanging102660Editor.ts) uses the 14 measured face outlines and 13 hinges, generates the hole separately and extends the four end-lock cuts into the end walls. The editor displays fractional sheet sizes. Previously saved unmarked drawings, resized sheets and edited flaps keep the original calculation.

## Verification method

The [regression](../../resources/js/lib/dieline/hanging102660Editor.test.ts) operates the stock picker and store logic. It independently samples the editor SVG, checks the local DXF in both directions to 0.02 mm, compares the 14 face outlines and the slot separately, and checks every slit endpoint. The existing panel IDs, layer assignments, staged motion and inside and outside dimensions remain intact. The folded rear wall, tab and two tuck planes are checked against the corresponding score separations.

The three custom papers opened at 0.5 mm. The paper drawings were 375.5 mm high with a 3 mm margin. The corrugated drawings were 375 mm high with a 5 mm margin. N at 1 mm, F at 1.2 mm, E and custom corrugated at 1.5 mm and B at 3 mm had widths of 288, 287.6, 287 and 284 mm respectively.

A rigid rotation on the end-tuck crease left a 0.2 mm intersection during insertion on E and a 0.5 mm intersection at closing on B. The local preview now curves those returns over radii of 1 mm and 2.5 mm respectively. The two returns finish 0.5 mm below the back. The flat DXF and existing motion timing keep their original score locations and stages. The bend radii are local fit adjustments.

## Results

All 18 editor selections and the additional 1 mm custom corrugated reading passed. The largest sampled errors across the primary profiles were 0.002804 mm for cuts, 0.000411 mm for creases and 0.003966 mm for bleed. The three focused files passed 36 tests. No panel crossings were detected over 201 local positions at 0.025 mm plane tolerance and 0.1 mm edge margin. Identical panel arrays reuse a single sweep. There was no native DXF or matched-camera recording in the available references. Native CAD curves, external appearance, frame timing and physical fit remain unverified.
