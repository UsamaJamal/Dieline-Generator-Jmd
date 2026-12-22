# Insert Support 310140

On 22 December 2026 the signed-in [Pacdora editor](https://www.pacdora.com/dielines-detail/custom-dimensions-inserts-dividers-supports-dieline-310140) showed Manufacture dimensions of 200.6 × 100.6 × 50.3 mm for `custom-dimensions-inserts-dividers-supports`. Model 1410 uses White 350 as the default. The local baseline is `448676c`. The grade labels and calipers below identify the actual editor selections. Numeric identifiers for replacement materials were unavailable. The material tree disabled A, BB, BC, AB and thicker grades at this size. Those grades are excluded from coverage. All 20 selectable settings below have individual editor readings. C and BE each showed a 4 mm corner radius. Custom Corrugated selected a 1.5 mm default.

The [original White 350 record](../../resources/js/lib/dieline/reference/inserts-310140-310190-editor.json) and [additional stock readings](../../resources/js/lib/dieline/reference/support-310140-stocks.json) retain the cut path, face outlines, scores, bleed and margin shift with factory flap settings.

The [archived DXF](../../resources/js/fixtures/dielines/insert-support-310140-200.6x100.6x50.3-e-flute-1.5mm-reference.dxf) carries an E-flute filename. Its four 3 mm relief arcs and 301.2 × 345.8 mm sheet agree with the B-flute recording. A direct comparison with the B export bounded the errors at 0.003175 mm for cuts, 0.000248 mm for creases and 0.004440 mm for bleed. The current E sheet is 3 mm taller and the maximum discrepancy with the archive exceeds 3.35 mm. The signed-in selections identify the two grades independently. The archive supplies a geometry cross-check only. Its original stock attribution remains uncertain.

| Stock | Caliper, mm | Sheet width, mm | Sheet height, mm | Return strip, mm | Distinct scores | Bleed, mm |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| art-200g | 0.2 | 301.2 | 351.4 | 0 | 13 | 3 |
| art-350g | 0.32 | 301.2 | 351.16 | 0 | 13 | 3 |
| art-custom | 0.2 | 301.2 | 351.4 | 0 | 13 | 3 |
| corrugated-b | 3 | 301.2 | 345.8 | 3 | 14 | 5 |
| corrugated-be | 4 | 301.2 | 343.8 | 3 | 14 | 5 |
| corrugated-c | 4 | 301.2 | 343.8 | 3 | 14 | 5 |
| corrugated-custom | 1.5 | 301.2 | 348.8 | 3 | 14 | 5 |
| corrugated-e | 1.5 | 301.2 | 348.8 | 3 | 14 | 5 |
| corrugated-f | 1.2 | 301.2 | 349.4 | 2.4 | 14 | 5 |
| corrugated-n | 1 | 301.2 | 349.8 | 0 | 13 | 5 |
| kraft-190g | 0.26 | 301.2 | 351.28 | 0 | 13 | 3 |
| kraft-250g | 0.33 | 301.2 | 351.14 | 0 | 13 | 3 |
| kraft-350g | 0.46 | 301.2 | 350.88 | 0 | 13 | 3 |
| kraft-custom | 0.5 | 301.2 | 350.8 | 0 | 13 | 3 |
| white-210g | 0.27 | 301.2 | 351.26 | 0 | 13 | 3 |
| white-250g | 0.35 | 301.2 | 351.1 | 0 | 13 | 3 |
| white-300g | 0.42 | 301.2 | 350.96 | 0 | 13 | 3 |
| white-350g | 0.5 | 301.2 | 350.8 | 0 | 13 | 3 |
| white-400g | 0.55 | 301.2 | 350.7 | 0 | 13 | 3 |
| white-custom | 0.5 | 301.2 | 350.8 | 0 | 13 | 3 |

The support score pair on N-flute has zero separation. A single crease is exported there. Wider strips use a second crease on the return. The opening has four diagonal cuts from the pocket corners, one rectangular aperture and two circular thumb notches. The relief radius and the score positions govern the outer walls. The three free wall curves use the measured quadratic paths.

The [2D regression test](../../resources/js/lib/dieline/support310140Stocks.test.ts) switches the material on a fresh design, checks the selected caliper and score count, and compares exported DXF layers against an independent sampler of the corresponding editor SVG. The comparison subtracts the bleed margin on both axes, uses a common cut origin and positive Y up, and applies a 0.0005 mm reference chord error and a 0.02 mm bidirectional tolerance.

Maximum sampled errors were 0.008495 mm cut, 0.000248 mm crease and 0.004664 mm bleed. These measurements cover only the listed 2D settings. Changed dimensions, unlisted calipers, structural edits and unmarked saved drawings keep their existing geometry. Run `node_modules/.bin/vitest run --maxWorkers=1 support310140Stocks` to repeat the comparison.
