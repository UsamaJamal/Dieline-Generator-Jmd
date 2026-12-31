# Buttonhole Face Cream Box 10201103 — board thickness

- Local style: `reverse-tuck` with `options.buttonholeFaceCream`, snap-lock bottom (`styles/tuck.ts`; bottom from shared `styles/options.ts`)
- Pacdora: https://www.pacdora.com/dielines-detail/buttonhole-face-cream-box-dieline-10201103 (ID 10201103)
- Units mm, "Manufacture dimensions", 75 × 75 × 60, default 350g white paperboard 0.5 mm
- Reference export: `resources/js/fixtures/dielines/buttonhole-face-cream-10201103-75x75x60-white-350g-0.5mm-reference.dxf`
- Stocks offered: White Paperboard, Kraft Paperboard, Art Paper, Corrugated N / F / E / B / custom; C-flute and thicker are disabled.

## Earlier measurements

| t | step | last wall | tuck inset | lock cut to crease | dust gap | relief R | lid gap | lid top | bottom relief R / flap inset | bottom tongue | bottom slot | sheet W × H |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 0.5 | 0.5 | 74.5 | 0.5 | 0.75 | 0.3 | 0.65 | 3.5 | 4.5 | 0.5 | 24.5 | 25 | 315.5 × 203.75 |
| 1.5 | 1.5 | 74 | 1.5 | 1.5 | 1.5 | 1.8 | 4.5 | 5.5 | 1 | 23 | 24 | 315 × 203 |
| 3.0 | 2.0 | 74 | 3.0 | 3.0 | 3.0 | 3.0 | 6.0 | 8.0 | 2 | 21 | 22 | 315 × 201.5 |

Fixed: thumb notch R 9, dust 37, dust radius 11, glue 16, bottom flap depth 56.5, side bottom flaps 35 / 35 / 35.5.
The original parametric route uses `pacdoraTuckBoard` (see reverse-tuck-100010.md).


## Signed-in Manufacture comparison

On 21 December 2026 at base commit `448676c`, the signed-in [Pacdora editor](https://www.pacdora.com/dielines-detail/buttonhole-face-cream-box-dieline-10201103) opened at 75 × 75 × 60 mm. The [catalogue](../pacdora-catalogue-2026-12-21.csv) identifies model 11149 and white paperboard stock 103, 350 gsm at 0.5 mm. The editor showed the grade, custom or fixed caliper, size mode and dimensions. Numeric IDs for the alternate stocks were unavailable from the captured controls.

The local `buttonhole-face-cream-box` seed was 80 × 75 × 60 mm at 0.4 mm, following a migration from 80 × 60 × 155 mm. The 350 gsm library entry already used 0.5 mm. The [fresh preset](../../resources/js/lib/dieline/styles/cream10201103.ts) matches the unchanged 80 × 75 × 60 seed and its complete flap settings. It opens at 75 × 75 × 60 mm with 350 gsm white. No stored dimensions changed. Older designs, edited flaps, resized boxes and unmeasured thicknesses retain the original drawing path.

The [normalized measurements](../../resources/js/lib/dieline/reference/buttonhole-cream-10201103-editor.json) store each editor sheet's cut, two shoulder slits, scores, stock, bleed and face outlines. The three custom papers opened at 0.5 mm. The white 350 gsm editor sheet has a 3 mm margin. The [archived native DXF](../../resources/js/fixtures/dielines/buttonhole-face-cream-10201103-75x75x60-white-350g-0.5mm-reference.dxf) has the same cut and crease sizes and a 5 mm margin. Its 65 bleed entities were joined in sheet order with the quadratic control points preserved in `archiveBleed5`. An explicit 5 mm bleed on this stock uses that contour. Other user-defined margins use the local offset calculation.

## Folding and comparison method

The [snap-lock builder](../../resources/js/lib/dieline/styles/snap102010Editor.ts) places the 13 measured faces on 12 physical scores. It splits the front tongue at the two shoulders for stacking without adding a cut or crease. The back flap turns in farther than the sides before the tongue seats. The two dust flaps depress briefly on flush-wall grades to admit the top tuck. The 9 mm radius thumb notch stays centred on the front wall.

The [regression](../../resources/js/lib/dieline/cream10201103Editor.test.ts) samples each source SVG independently from the shape parser and serializes the three layers for a two-way DXF comparison at 0.02 mm. It compares the 350 gsm alternate margin directly to the native DXF. It also compares panel outlines, stock changes, the final lid and base planes, and the dimensions shown beside the sheet.

## Results

All 18 selected stocks passed the layer checks. The largest sampled distances were 0.003593 mm for cuts, 0.000411 mm for creases and 0.001635 mm for bleed. The separate 5 mm DXF passed at 0.003593 mm, 0.000332 mm and 0.001787 mm respectively. Paper grades showed a 3 mm margin. N at 1 mm, F at 1.2 mm, E and custom corrugated at 1.5 mm and B at 3 mm showed a 5 mm margin. The bottom radius stayed 0.5 mm through F, increased to 1 mm at E and reached 2 mm at B. The entered manufacture dimensions remained unchanged across these stock changes.

The local 201-position sweep found no crossings with a 0.025 mm plane tolerance and 0.1 mm edge margin. Identical panel arrays share one motion check. The extra 1 mm custom corrugated capture matched the N profile and passed its own layer, face and folding regression. The focused runs passed 50 distinct tests, including the neighbouring 102010 white 350 gsm case. External matched-camera renderings were unavailable. Visual texture, alignment of the original animation frames and physical fit remain unverified.

## Parametric resize (2026-12-30)

9-row Pacdora sweep: overall exact with glue tiers (W<50: 13/16 by L>100; else L+W >100: 16, >200: 19, >=360: 35), tuck tiers by L (11/13/15/25 at L<60/60/100/150), dust round(W/2+8, +13 from L150) capped L/2-0.5 and 90, bottom deep 0.7W+4 (0.7W from W120), W<=L, bleed 3 paper / 5 flute, no safe line. Overall = glue+2L+2W-trim (trim 0.5 below t0.8, else 1) by D+W+tuck-drop+deep, drop stepped round05(1.5t) to t0.5 then t. Menu N-B at default, C/BE at large size (boundary fitted L>160, not probed), custom white/kraft 0.2-0.8, art 0.2-0.5, corrugated 0.8-3 default / 0.8-4 large; kraft 200/300/400g not listed. Fixture `reference/buttonhole-cream-10201103-range.json` holds only archived Pacdora rows; custom-thickness overall values there are predictions to confirm. Tier edges, cut/crease at changed sizes, inches, 3D and editor visual not checked.
