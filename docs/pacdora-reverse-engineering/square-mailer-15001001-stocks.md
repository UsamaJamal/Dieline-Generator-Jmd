# Open Square Mailer Box 15001001 · stock comparisons

The [Pacdora editor](https://www.pacdora.com/dielines-detail/custom-dimensions-square-shipping-box-square-tuck-front-box-dieline-15001001) showed **Manufacture dimensions 150 × 150 × 50 mm** with all flap controls at their defaults. The corresponding product is `open-square-mailer-box`, style `square-mailer`, in the working tree based on `448676c2136601f48f154ec0a17b9d533dd667e1`.

The [E-flute control](square-mailer-15001001.md) dates from 21 December 2026. The [additional stock measurements](../../resources/js/lib/dieline/reference/square-15001001-stocks.json) were read on 22 December 2026. The editor's visible material, caliper, dimension fields and overall labels identify each input. The visible SVG provides separate face paths, scores, knife outline, lock cuts and a translated 5 mm print margin. Coordinates retain eight decimal places of precision, and a 180° ellipse axis is represented by its equivalent 0° orientation.

## Comparison results

All dimensions are in millimetres. Each layer column gives the largest sampled DXF discrepancy in either direction, rounded upward to six decimals.

| Stock | Caliper | Flat width × height | Cut | Crease | Bleed |
| --- | ---: | ---: | ---: | ---: | ---: |
| art-200g | 0.2 | 353 × 450.2 | 0.012054 | 0.000001 | 0.003914 |
| art-350g | 0.32 | 353 × 449.82 | 0.012221 | 0.000001 | 0.004006 |
| art-custom | 0.2 | 353 × 450.2 | 0.012054 | 0.000001 | 0.003914 |
| corrugated-b | 3 | 372 × 450 | 0.012250 | 0.000001 | 0.003838 |
| corrugated-custom | 1.5 | 363 × 450 | 0.011983 | 0.000001 | 0.003762 |
| corrugated-e | 1.5 | 363 × 450 | 0.006185 | 0.000001 | 0.003762 |
| corrugated-f | 1.2 | 360 × 450.2 | 0.012655 | 0.000001 | 0.003886 |
| corrugated-n | 1 | 360 × 450 | 0.012628 | 0.000001 | 0.003841 |
| kraft-190g | 0.26 | 353 × 449.76 | 0.013255 | 0.000001 | 0.004110 |
| kraft-250g | 0.33 | 353 × 449.83 | 0.013233 | 0.000001 | 0.004051 |
| kraft-350g | 0.46 | 353 × 449.96 | 0.013253 | 0.000001 | 0.004126 |
| kraft-custom | 0.5 | 353 × 450 | 0.013188 | 0.000001 | 0.003924 |
| white-210g | 0.27 | 353 × 449.77 | 0.013255 | 0.000001 | 0.004100 |
| white-250g | 0.35 | 353 × 449.85 | 0.013233 | 0.000001 | 0.004051 |
| white-300g | 0.42 | 353 × 449.92 | 0.013158 | 0.000001 | 0.004180 |
| white-350g | 0.5 | 353 × 450 | 0.013188 | 0.000001 | 0.003924 |
| white-400g | 0.55 | 353 × 450.05 | 0.013188 | 0.000001 | 0.003930 |
| white-custom | 0.5 | 353 × 450 | 0.013188 | 0.000001 | 0.003924 |

## Side locks and lid

The paperboard drawings have 17 faces and 20 scores. The two inner walls fold directly at the side edges. Four open knife clefts extend into the base, each interrupting a side score. The corrugated drawings have 19 faces and 22 scores. They include two narrow returns and four rounded slots. The source SVG repeats the four slot outlines, so the generator takes each opening once. The E control retains the parametric construction based on the original Illustrator file.

The other presets use the [measured face layout](../../resources/js/lib/dieline/styles/square15001001Stock.ts) to rebuild the knife edges and hinges. Three measured score segments identify each side's two lock gaps. The panel and tab spans give the inner wall and body widths, and the first edge of the tabbed wall gives the setback. The lid dust flap, wing dimensions, slot radius and flap radii come from the corresponding face paths and openings. These choices apply at the recorded size, grade and caliper. Editing only the bleed leaves the locked edges and scores intact. An unmarked saved design, another caliper, changed tooling or a resized sheet continues through the existing generator.

## Repeat the check

Run `npm test -- --maxWorkers=1 square15001001Stocks.test.ts`. The [regression](../../resources/js/lib/dieline/square15001001Stocks.test.ts) selects every enabled material, checks each face against independently sampled editor coordinates, and compares exported knife, scores and bleed. The SVG parser samples chords to 0.0005 mm. The reference DXF writer inverts the SVG Y axis and subtracts 5 mm on both print axes. The comparator aligns the cut origin for both drawings and checks in both directions at 0.02 mm tolerance for curve sampling and DXF rounding. These comparisons apply only to the tested two-dimensional drawings and default stock calipers.
