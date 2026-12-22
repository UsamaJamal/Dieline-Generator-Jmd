# Straight Tuck 102600

On 21 December 2026 the signed-in [Manufacture editor](https://www.pacdora.com/dielines-detail/same-panel-tuck-end-box-dieline-102600) showed 120 × 60 × 160 mm for local slug `straight-tuck`. Baseline `448676c`, model 11247, default stock ID 103, White 350 at 0.50 mm. The browser title also mentioned 100010. The catalogue ID, URL and both closures attached to the same face identify 102600. Only the default structural flaps were sampled. The initial paper drawing showed 3 mm bleed. Stock changes produced a 5 mm contour. White 350 and 210 were also measured at 5 mm for a consistent comparison.

The [fixture](../../resources/js/fixtures/dielines/straight-tuck-102600.json) records rendered SVG coordinates in mm at the cut origin, positive Y down. Each row contains the selected material slug, actual thickness, height, width, first back crease Y, gap from X 136, dust crease setback from X 196, slit inset from X 266, relief tangent X relative to 316, tangent Y, outer and central slit Y, lower bleed corner X and Y, lower and upper bleed flat start X. The last four fields are in the separate bleed SVG frame, translated by (−5, −5). The non-default numeric material IDs were unavailable in the picker.

The [regression](../../resources/js/lib/dieline/straightTuck102600.test.ts) checks 13 undirected crease segments per stock, glue edge, reliefs, slit endpoints, sheet bounds and selected 5 mm bleed points. Allow 0.00056 mm per crease axis and 0.0011 mm distance for sampled vertices because the SVG coordinates are rounded to four decimals and local paths to three. The 14 grades are White 210/250/300/350/400, Kraft 190/250/350, Art 200/350 and N/F/E/B corrugated. The observed 0.35 mm and 0.55 mm transitions are explicit in the profile.

## Paired DXF exports

The [normalized editor drawings](../../resources/js/lib/dieline/reference/straight-tuck-102600-editor.json) contain 18 stock selections. Each preserves the visible stock label, caliper, cut dimensions, four cut paths, 13 scores and the separately translated bleed. The [export regression](../../resources/js/lib/dieline/straightTuck102600Editor.test.ts) samples the captured arcs and quadratic curves with an independent parser and compares the exported millimetre DXF in both directions. Its 0.02 mm threshold allows for curve sampling and exported coordinate precision. Across the 18 drawings the worst cut deviation was 0.002421 mm, fold deviation 0.000401 mm and bleed deviation 0.002621 mm.

| Selected stock | Measured thickness in mm | Measured bleed in mm |
|---|---|---:|
| White 210, 250 | 0.27, 0.35 | 5 |
| White 300, 350, 400, custom | 0.42, 0.50, 0.55, 0.50 | 3 |
| Kraft 190, 250, 350, custom | 0.26, 0.33, 0.46, 0.50 | 3 |
| Art 200, 350, custom | 0.20, 0.32, 0.50 | 3 |
| Corrugated N, F, E, B, custom | 1, 1.2, 1.5, 3, 1.5 | 5 |

The lower lock slits extend past the score by the measured dust inset. For example, White 210 has a 0.27 mm round nick and a 0.25 mm extension. The two 3 mm and 5 mm bleed profiles have distinct tangent joins at the tab tips, dust and glue flaps. The source's first Custom Art selection continued to display the Art 200 paths at 309.7 mm high. Its recapture after updating to 0.5 mm shows 309.25 mm, which is the drawing used here.

The seven 5 mm captures also include 13 face outlines. Their bounds agree to 0.005 mm and the differences in sampled face area are below 0.1 mm². The local fold tree has 13 finite transforms at open, halfway and shut on all 18 stocks. Reference 3D fit and appearance, other sizes, other bleed settings and additional custom calipers remain unverified. Unmarked designs and manual structural changes retain the earlier generator.

Run `npm test -- resources/js/lib/dieline/straightTuck102600Editor.test.ts resources/js/lib/dieline/straightTuck102600.test.ts`. Set `STRAIGHT_REPORT` to a file path for the per-stock errors.
