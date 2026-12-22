# Board Game Box with Lid 160160 · stock comparisons

On 22 December 2026 the [Pacdora editor](https://www.pacdora.com/dielines-detail/custom-dimensions-boxes-with-lid-four-folds-dieline-160160) showed **361 × 261 × 52 mm Manufacture** with the original flap settings. The local product `board-game-box-with-lid` uses `roll-lid-base` in the working tree based on `448676c2136601f48f154ec0a17b9d533dd667e1`.

For each material, the selected stock and thickness came from the visible controls. Four separate sheet labels identify base and lid width and height. The rendered SVG supplies all face outlines, cuts, score lines and 5 mm margins. The [E-flute control](game-160160.md) and [additional measurements](../../resources/js/lib/dieline/reference/game-160160-stocks.json) are stored separately. Coordinates are normalized to eight decimal places and 180° ellipse axes to equivalent 0° axes.

## Comparison results

All dimensions are in millimetres. The last three columns give the largest sampled differences across both individual blanks and the combined layout, in either direction, rounded upward to six decimal places.

| Stock | Caliper | Base width × height | Lid width × height | Cut | Crease | Bleed |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| art-200g | 0.2 | 598.6 × 498.6 | 604.7 × 504.7 | 0.001007 | 0.000001 | 0.000708 |
| art-350g | 0.32 | 598.36 × 498.36 | 605.76 × 505.76 | 0.001007 | 0.000001 | 0.000711 |
| art-custom | 0.2 | 598.6 × 498.6 | 604.7 × 504.7 | 0.001007 | 0.000001 | 0.000708 |
| corrugated-a | 5 | 619 × 519 | 702 × 602 | 0.001109 | 0.000001 | 0.001131 |
| corrugated-b | 3 | 611 × 511 | 661 × 561 | 0.001109 | 0.000001 | 0.001001 |
| corrugated-be | 4 | 615 × 515 | 681.5 × 581.5 | 0.001109 | 0.000001 | 0.001370 |
| corrugated-c | 4 | 615 × 515 | 681.5 × 581.5 | 0.001109 | 0.000001 | 0.001370 |
| corrugated-custom | 1.5 | 606 × 506 | 632 × 532 | 0.001011 | 0.000001 | 0.000708 |
| corrugated-e | 1.5 | 606 × 506 | 632 × 532 | 0.019098 | 0.000001 | 0.000708 |
| corrugated-f | 1.2 | 603.6 × 503.6 | 623.1 × 523.1 | 0.000995 | 0.000001 | 0.000722 |
| corrugated-n | 1 | 603 × 503 | 619.5 × 519.5 | 0.000995 | 0.000001 | 0.000708 |
| kraft-190g | 0.26 | 598.48 × 498.48 | 605.23 × 505.23 | 0.001007 | 0.000001 | 0.000704 |
| kraft-250g | 0.33 | 598.34 × 498.34 | 605.84 × 505.84 | 0.001007 | 0.000001 | 0.000708 |
| kraft-350g | 0.46 | 598.08 × 498.08 | 606.98 × 506.98 | 0.001007 | 0.000001 | 0.000694 |
| kraft-custom | 0.5 | 598 × 498 | 607.3 × 507.3 | 0.001007 | 0.000001 | 0.000686 |
| white-210g | 0.27 | 598.46 × 498.46 | 605.31 × 505.31 | 0.001007 | 0.000001 | 0.000708 |
| white-250g | 0.35 | 598.3 × 498.3 | 606 × 506 | 0.001007 | 0.000001 | 0.000708 |
| white-300g | 0.42 | 598.16 × 498.16 | 606.61 × 506.61 | 0.001007 | 0.000001 | 0.000699 |
| white-350g | 0.5 | 598 × 498 | 607.3 × 507.3 | 0.001007 | 0.000001 | 0.000686 |
| white-400g | 0.55 | 597.9 × 497.9 | 607.75 × 507.75 | 0.000895 | 0.000001 | 0.000694 |
| white-custom | 0.5 | 598 × 498 | 607.3 × 507.3 | 0.001007 | 0.000001 | 0.000686 |

## Construction

The editor places the base at the left and the lid at the right with 20 mm between them. The paperboard layouts have 21 faces and 20 score lines per tray. The corrugated layouts have 25 faces and 24 score lines per tray, with a narrow strip between each outer and inner wall. The [tray mapping](../../resources/js/lib/dieline/styles/game160160Editor.ts) retains the existing face IDs and assembles the knife from adjacent panel edges. The lid growth is the difference between the lid and base floor widths, cross-checked against the corresponding depths on the flat sheet. Tab, corner, end, shoulder and lid wall dimensions come from the corresponding face spans. The score setback and corner slot width are measured from the floor's corner.

Every editor SVG includes a 0.000001 mm vertical mark. For A-flute it starts at (649.75, 170.5) inside a lid tab. On the remaining stocks it lies outside both outlines. The raw records retain all marks. The test verifies each mark's length and location, then writes all reference scores to the same four decimal places as the [DXF exporter](../../resources/js/lib/export/dxf.ts). Each final mark becomes a zero-length entity at this precision. All actual score endpoints are unchanged. The comparison includes these zero-length entities in the combined references and on the separate A-flute lid. They contribute no line segments to the DXF comparison. The SVG print layer includes a 5 mm translation on each axis which the reference reader removes. Changing only the local bleed retains the knife and crease geometry. The measured tray layouts apply at the listed grade, caliper and dimensions. Earlier unmarked designs, manual structural changes and alternate sizes keep the prior calculations.

## Local preview check

On the working tree based on `980feb3`, switching from E-flute to 200g art paper at the preset above blanked the editor. The preview tried to measure two lid shoulders that are absent on single-score paper trays. These trays now retain the measured base dimensions throughout the preview. Trays with both shoulders keep the existing fit calculation. The local test builds the lid and base at 0%, 50% and 100% for all 21 stocks and checks that both have finite, nonempty bounds. This check covers preview stability only. Visual 3D parity remains unverified.

## Repeat the checks

Run `npm test -- --maxWorkers=1 game160160Stocks.test.ts`. The [test](../../resources/js/lib/dieline/game160160Stocks.test.ts) exercises each available material in the editor store, verifies the per-piece labels and every face, compares both single-part exports and compares the combined DXF. The reference SVG reader uses 0.0005 mm chord error. The reference DXF writer reverses the vertical axis and the comparator aligns the knife origin in millimetres. The 0.02 mm tolerance allows for curve sampling and DXF rounding. The results cover the two-dimensional drawings and exports at these settings.
