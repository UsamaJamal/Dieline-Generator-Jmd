# Full-covered insert 310270 · stock comparisons

The [Pacdora editor](https://www.pacdora.com/dielines-detail/custom-dimensions-inserts-dividers-full-covered-dieline-310270) and local product `custom-dimensions-inserts-dividers-full-covered` use **302 × 202 × 62 mm Manufacture** with the original flap settings. The comparison uses the working tree based on `448676c2136601f48f154ec0a17b9d533dd667e1`.

For all 21 stocks on 22 December 2026 the selected material, thickness, size mode, input dimensions and flat size were read from the editor. The SVG supplies separate knife, score, face and 5 mm print outlines. The [original E-flute measurement](insert-covered-310270.md) remains a separate control. The [other stock measurements](../../resources/js/lib/dieline/reference/insert-covered-310270-stocks.json) retain up to eight decimal places.

## Comparison results

All dimensions are in millimetres. The last three columns give the maximum deviation sampled in either direction and rounded upward to six decimal places.

| Stock | Caliper | Flat width × height | Cut | Crease | Bleed |
| --- | ---: | ---: | ---: | ---: | ---: |
| art-200g | 0.2 | 549 × 528 | 0.000001 | 0.000001 | 0.000632 |
| art-350g | 0.32 | 548.4 × 528 | 0.000001 | 0.000001 | 0.001215 |
| art-custom | 0.2 | 549 × 528 | 0.000001 | 0.000001 | 0.000632 |
| corrugated-a | 5 | 525 × 528 | 0.000001 | 0.000001 | 0.001195 |
| corrugated-b | 3 | 535 × 528 | 0.000001 | 0.000001 | 0.000763 |
| corrugated-be | 4 | 530 × 528 | 0.000001 | 0.000001 | 0.000759 |
| corrugated-c | 4 | 530 × 528 | 0.000001 | 0.000001 | 0.000759 |
| corrugated-custom | 1.5 | 542.5 × 528 | 0.000001 | 0.000001 | 0.001078 |
| corrugated-e | 1.5 | 542.5 × 528 | 0.000001 | 0.000001 | 0.001078 |
| corrugated-f | 1.2 | 544 × 528 | 0.000001 | 0.000001 | 0.001237 |
| corrugated-n | 1 | 545 × 528 | 0.000001 | 0.000001 | 0.000750 |
| kraft-190g | 0.26 | 548.7 × 528 | 0.000001 | 0.000001 | 0.001214 |
| kraft-250g | 0.33 | 548.35 × 528 | 0.000001 | 0.000001 | 0.001213 |
| kraft-350g | 0.46 | 547.7 × 528 | 0.000001 | 0.000001 | 0.000137 |
| kraft-custom | 0.5 | 547.5 × 528 | 0.000001 | 0.000001 | 0.000137 |
| white-210g | 0.27 | 548.65 × 528 | 0.000001 | 0.000001 | 0.001215 |
| white-250g | 0.35 | 548.25 × 528 | 0.000001 | 0.000001 | 0.001213 |
| white-300g | 0.42 | 547.9 × 528 | 0.000001 | 0.000001 | 0.000137 |
| white-350g | 0.5 | 547.5 × 528 | 0.000001 | 0.000001 | 0.000137 |
| white-400g | 0.55 | 547.25 × 528 | 0.000001 | 0.000001 | 0.000137 |
| white-custom | 0.5 | 547.5 × 528 | 0.000001 | 0.000001 | 0.000137 |

## C-flute archive

The [named reference DXF](../../resources/js/fixtures/dielines/insert-full-covered-310270-302x202x62-c-flute-4mm-reference.dxf) entered the repository in `798b0f25e913cdc5b34c1fe3caf922b71052a9ab` on 21 December. Its filename explicitly identifies 310270, C-flute and 4 mm. It matches the Pacdora download `inserts_dividers_full-covered_302×202×62_mm.dxf` from 20 December 2026 at 01:35 PKT, SHA-256 `28ab1f9e3b5b7eae02ac63bee99b9a48a2b79d28a3deb0dca7b9304fc4ecb6e2`. The DXF contains no material selector text. The 22 December C-flute editor selection independently confirms the stock label, caliper, mode and geometry. A second download has identical entities and supplies no additional stock identity.

The DXF uses millimetres. The four central scores measure 302 × 202 mm, with 62 mm to the adjacent cover scores. These distances confirm Manufacture sizing against the original input dimensions. After translating to the top-left cut origin, the base spans x = 114 to 416 and y = 163 to 365. Each 12 mm band meets a 27 mm strip. The tab projects 8 mm from its shoulder with a 4 mm taper at each end. The four slots measure 12 × 40 mm. The 60 cut lines span 530 × 528 mm. The 44 bleed lines extend 5 mm further on each side. All 30 scores were checked in the DXF comparison. The archive supplies flat layers only.

## Stock-specific measurements

The [stock settings](../../resources/js/lib/dieline/styles/covered310270Profile.ts) record the following values separately for each observed selection.

- The caliper comes from the stock selector. The inner wing is 62 mm minus the band and 1.5 calipers. The end strip and the wing foot are each 31 mm minus one caliper.
- Band width comes from the end band and agrees with the width of each of the four slots. The slots run from 20 to 60 mm from each cover edge, splitting the crease into two lengths.
- Inset comes from the first edge of the end strip and the corresponding wing edge. It can differ from the caliper. White 210g uses 0.25 mm at 0.27 mm caliper.
- Reach and taper are the measured projections of each end tab past its shoulder and along the edge. The four tab corners on each end use those values directly.

The [generator](../../resources/js/lib/dieline/styles/insert-covered.ts) constructs the 27 face polygons and score lines from the stock settings and offsets the net for the print margin. Unmarked saved drawings, changed dimensions, manual flap overrides and other thicknesses keep their earlier calculations. The results apply to the recorded settings only.

## Repeat the checks

Run `npm test -- --maxWorkers=1 covered310270Stocks.test.ts`. The [test](../../resources/js/lib/dieline/covered310270Stocks.test.ts) selects each recorded stock in the editor, checks four lock openings, 30 scores and the 5 mm print margin, then restores E-flute. The 21 editor captures also provide all 27 face contours for comparison. The C-flute test verifies the file hash and compares directly to the archived DXF. An independent SVG parser and reference DXF writer reverse the vertical axis and remove the 5 mm print translation. The comparator aligns the knife origin and samples all three exported layers in both directions within 0.02 mm for offset and DXF rounding. This comparison covers the two-dimensional drawings.
