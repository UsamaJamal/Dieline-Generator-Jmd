# Window and hanging window reference drawings

## Current hanging window editor

For `hanging-window-box`, [Pacdora 100025](https://www.pacdora.com/dielines-detail/custom-dimensions-hook-boxes-window-display-dieline-100025)
showed **315.5 × 281.25 mm** in the rendered editor on 2026-12-21 with
Manufacture inputs 80 × 70 × 110 mm, White Paperboard 350 gsm at 0.50 mm
and the standard hanger and window. The local stock is `white-350g`.
The generator receives caliper and construction only, so a different stock
at the same caliper has no separate grade verification.

`resources/js/fixtures/dielines/hanging-window-100025-80x70x110-white-350g.json`
records the 16 nondegenerate SVG faces and three holes at the same origin,
precision and sampling tolerance as the demos below. The 40 × 55 mm window
runs from (36, 117.5) to (76, 172.5). The two 30 × 9 mm hanger holes
mirror at y = 50. The glue flap is 16 mm wide. Tests cover the sheet bounds,
all 15 distinct crease spans and these features. The two coincident FT2
folds produce one line. On the y = 90 dust folds, the rendered crease
ends at x = 165.5 and resumes at x = 246.5 while the corresponding FRT and
FLT face edges are x = 165 and x = 247. Both 0.50 mm overruns are retained.
The standalone CUT and BLEED layers and stock-switch behaviour in a live
editor still need independent comparison.

## Earlier demos

Captured 2026-12-21 against local baseline `448676c`. These are normalized
measurements of flat faces in public demo projects. Neither file is a
manufacturing DXF or includes an editor size mode, grade ID or bleed layer.
The 0.50 mm caliper comes from the panel extrusion depth. The project model
details indicate white board. A local white-350g selection at 0.50 mm does
not establish a grade match.

| Slug | Template and source | Measured crease spans L × W × H, mm | Cut bounds, mm | Options |
| --- | --- | --- | --- | --- |
| window-box | [100242](https://www.pacdora.com/dielines-detail/custom-dimensions-tuck-end-boxes-with-window-dieline-100242) · [demo](https://cloud.pacdora.com/demoProject/100242.json) | 120.6 × 120.6 × 301.1 | 497.9 × 537.5 | window, doubleTray |
| hanging-window-box | [100025](https://www.pacdora.com/dielines-detail/custom-dimensions-hook-boxes-window-display-dieline-100025) · [demo](https://cloud.pacdora.com/demoProject/100025.json) | 120.6 × 60.6 × 161.1 | 377.9 × 324.95 | window, hangTab |

The local generator takes these crease spans as manufacture coordinates.
100242 agrees with the current model dimensions. For 100025, the current
model lists 80 × 70 × 110. That size uses its own live measurement above.
Other dimensions, manual flap settings and other calipers bypass the
fixtures. The standard marker alone keeps the 100242 crash-lock bottom
on board changes. Do not infer alternate sheet geometry from the older
[100242 sweep](tuck-window-100242.md) until the input dimensions are confirmed.

The files `resources/js/fixtures/dielines/{window-100242,hanging-window-100025}-demo.json`
store nondegenerate face contours by source name, outer first and then holes,
in mm from the top left of the sheet. Curves are chord-sampled to 0.01 mm max
deviation with coordinates retained to six decimals. Export path coordinates
round to 0.001 mm. Hinge spans in `styles/windowReference.ts` follow common
edges of adjoining panels. The zero-area FT2 line on 100025 joins both plies.
The two 100242 front rails leave the opening clear through both side walls,
and the lid slot interrupts the top crease from x 277.95 to 357.05 mm.

`windowReference.test.ts` checks the measured bounds, selected crease endpoints,
openings, glue width and local fallback behaviour. Exact stock equivalence,
alternate calipers, full DXF/bleed comparison,
physical fit, animation and material appearance remain unverified.

A subsequent check of the live 100025 combined outline confirmed continuous
cuts on y = 90 from 165 to 166 and 246 to 247 mm. The two 0.5 mm score
extensions are generated separately to preserve these cuts. The regression
checks both short cuts in addition to all 15 distinct crease spans.

## Current window editor, paper grades

On 2026-12-21 the [100242 editor](https://www.pacdora.com/dielines-detail/custom-dimensions-tuck-end-boxes-with-window-dieline-100242)
showed 120.6 × 120.6 × 301.1 mm in Manufacture mode, with the standard
window and double-tray closure. The browser title incorrectly said 100010.
The detail URL, Edit window button, three blue cut paths, window profile,
and 20 crease strokes identify the 100242 drawing. The stock selector showed
these names and nominal thicknesses. Only the default grade has a numeric
catalogue stock ID, 103. Numeric IDs for the other grades were not visible.
Measurements use the displayed SVG in mm, with the green bleed translated
by (−3, −3) into cut coordinates. Local baseline was 448676c.

| Local stock | mm | Sheet mm | Lid score y | Side score y | First dust x | Window y |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| art-200g | .20 | 497.9 × 537.8 | 140.4 | 140.4 | 136.6 | 190.45 |
| kraft-190g | .26 | 497.9 × 537.74 | 140.34 | 140.34 | 136.6 | 190.39 |
| white-210g | .27 | 497.9 × 537.73 | 140.33 | 140.33 | 136.6 | 190.38 |
| art-350g | .32 | 497.9 × 537.68 | 140.28 | 140.28 | 136.6 | 190.33 |
| kraft-250g | .33 | 497.9 × 537.67 | 140.27 | 140.27 | 136.6 | 190.32 |
| white-250g | .35 | 497.9 × 537.65 | 140.25 | 140.6 | 137.332843 | 190.3 |
| white-300g | .42 | 497.9 × 537.58 | 140.18 | 140.6 | 137.505106 | 190.23 |
| kraft-350g | .46 | 497.9 × 537.54 | 140.14 | 140.6 | 137.585227 | 190.19 |
| white-350g | .50 | 497.9 × 537.5 | 140.1 | 140.6 | 137.665331 | 190.15 |
| white-400g | .55 | 497.9 × 537.45 | 140.05 | 140.6 | 137.59641 | 190.1 |

For these ten observed grades all 20 source scores follow the same
coordinate changes from the 0.50 mm drawing. The y shift below the side
scores is 0.50 − t. The pin folds end at y = 20 − t. The tuck score
starts and ends at x = 36 − t and 116.6 + t. The interrupted side score
leaves the 277.95–357.05 slot. The window spans x = 196.9–438.1, height
201 mm. The live blue outline has a 21 mm radius at the glue seam.
The three millimetre bleed omits the glue. Its top edge is at −3 mm
and right edge at 500.9 mm. Measured relief and bleed vertices are in
`styles/windowReference.ts`. These changes require the standard flap marker.
Older unmarked drawings and custom flap options retain their existing route.

`windowReference.test.ts` checks these ten sizes and selected cut, bleed and
score landmarks. Output rounding is to 0.001 mm, so the allowed endpoint
rounding error is 0.0005 mm. The demo's sampled curves are reused and
adjusted at the measured landmarks. Full-curve export comparison, stock
changes in a rendered local editor, alternate stock 3D and 120 gsm kraft
remain unverified. The latter did not apply when selected.

## 100025 hanging window material changes

Live [100025 Manufacture editor](https://www.pacdora.com/dielines-detail/custom-dimensions-hook-boxes-window-display-dieline-100025),
2026-12-21, 80 × 70 × 110 mm, default window and hanger, baseline 448676c.
The URL, dimensions, dual hanging slots and drawing identify this template
even though the browser title said 100010. Measurements are from the rendered
blue cut, red scores and green path in millimetres. The selector showed
paper grades and calipers. The N and E custom thickness controls showed
1 and 1.5 mm. F gave a 1.2 mm return relative to y = 200, consistent with
the local standard caliper. Numeric stock IDs other than catalogue default
103 were unavailable. Kraft 120 and B flute and thicker were disabled.

The fixture in `windowReference.test.ts` records cut width, unrounded height,
score coordinates and hanger cut positions. Paper calipers .20/.32 are art,
.26/.33/.46 are kraft, .27/.35/.42/.50/.55 are white. N/F/E are 1/1.2/1.5.
The two clearance cuts are twice the caliper and each score extends one
caliper into the cut. The display hole and both hanger apertures stay fixed.
The width is 315.5 for paper and 315 for these flutes. The 13 observed heights
are 283 − 3.5t. This rule applies solely to these settings and measured grades.
Custom flaps and older unmarked presets retain the existing generator.

The initial white 350 drawing used 3 mm bleed. The N/F/E drawings used 5 mm,
including the thumb relief and a change in the hanger shoulder on N.
`styles/hanging100025.ts` records these normalised shoulders and quadratic
control points. Curves are sampled at up to 0.009 mm chord error before
0.001 mm output rounding. The editor retained 5 mm after a return from
flutes to paper. No separate fresh-paper default is inferred from that state.
Full independent path overlays, other calipers, additional flap options and
same-size 3D comparisons remain unverified.

## 156221 bakery window, Manufacture 200 × 150 × 51 mm

[Live editor](https://www.pacdora.com/dielines-detail/custom-dimensions-flip-top-boxes-with-window-dieline-156221),
local slug `bakery-window-box`, 2026-12-21, baseline 448676c.
The editor showed Manufacture mode, default platform, side locks, tab and
window. The dimensions are the labels in the live SVG. The material picker
showed the grade and caliper. Numeric IDs for alternatives were unavailable.
The default catalogue grade is 103. Its older public demo is 411 × 752.4 mm,
so its folded pose is unpaired with this drawing.

| Stock | mm | Sheet width | Sheet height | Lid liner y | Platform y |
| --- | ---: | ---: | ---: | ---: | ---: |
| art-200g | .20 | 409.8 | 751.2 | 149.5 | 577 |
| kraft-190g | .26 | 409.3 | 750.6 | 149.35 | 576.68 |
| white-210g | .27 | 409.3 | 750.525 | 149.325 | 576.635 |
| art-350g | .32 | 409.4 | 750 | 149.2 | 576.36 |
| kraft-250g | .33 | 409.4 | 749.925 | 149.175 | 576.315 |
| white-250g | .35 | 409.4 | 749.3 | 148.65 | 575.75 |
| white-300g | .42 | 409.5 | 748.73 | 148.58 | 575.49 |
| kraft-350g | .46 | 409.6 | 748.34 | 148.54 | 575.32 |
| white-350g | .50 | 409.6 | 748.1 | 148.5 | 575.2 |
| white-400g | .55 | 409.7 | 747.65 | 148.45 | 576 |

`styles/bakery156221.ts` stores the raw red crease landmarks, blue wing
tangent points and white 350 green path control points relative to the cut
origin. In particular the white 210 and kraft 250 lower cuts retain their
third decimal, which the editor labels round. With 3 mm bleed, the white
350 green path is mirrored around the sheet centre after correcting for the
−3 mm translation. Quadratic sections use 24 chords before output rounding
to 0.001 mm. Other stock bleeds use the existing offset algorithm.
The lock slot and cut corners are sampled, with the white 400 slot remaining
an approximation. `bakery156221.test.ts` checks bounds, score locations,
window size, white 350 bleed landmarks and finite matrices at 0, 50 and 100%.
Only the standard catalogue preset selects these allowances. Custom flap
settings, unmarked saved drawings and unmeasured grades keep their prior
generator. Full cut overlays, alternate 3 mm bleed contours, other calipers
and visual 3D parity remain unverified.

### Additional 100242 live readings, 2026-12-21

At the [100242 window URL](https://www.pacdora.com/dielines-detail/custom-dimensions-tuck-end-boxes-with-window-dieline-100242)
the page title named the generic 100010 double tray. The editor exposed
the window controls, the expected 241.2 × 201 mm wraparound cut and the
100242 demo geometry. All readings here use the visible Manufacture inputs
of 120.6 × 120.6 × 301.1 mm, stock changes only, against baseline
`448676c` for `window-box`. At 0.50 mm white-custom, kraft-custom and
art-custom produced the same visible cut, crease and bleed coordinates as
white-350g, including the 497.9 × 537.5 mm bounds and 3 mm offset.

For corrugated-n at 1 mm the actual sheet was 497.4 × 537 mm. The slot
end centres moved to x = 277.7 and 357.3, the dust start to x = 138.463325,
and the window to y = 189.65 through 390.65. The vertical side scores stop
and resume there. The green offset became 5 mm and the lower outline bridged
the hook reliefs. These coordinates came from the displayed SVG and the
grade and 1 mm thickness from the active material controls. Tests use the
local 0.001 mm path precision. The N-flute green quadratics use 20 segments
each. The sampled cut landmarks and scores are verified at this setting.
No N-flute native DXF or independent 3D comparison was made. The F, E, B and
custom corrugated choices still need same-mode measurements.
