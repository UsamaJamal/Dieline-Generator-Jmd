# Flip top box with rectangular inserts, template 150170

The [public editor](https://www.pacdora.com/dielines-detail/custom-dimensions-flip-top-boxes-rectangular-inserts-dieline-150170)
showed 313 × 202 × 62 mm Manufacture dimensions on 22 December 2026.
The stock was E-flute (`corrugated-e`) at 1.5 mm, with default flaps.
The local slug `custom-dimensions-flip-top-boxes-rectangular-inserts` uses
`flip-top-insert`. The earlier reference is preserved at
`448676c2136601f48f154ec0a17b9d533dd667e1`.

## Cut and print margin

The [measurements](../../resources/js/lib/dieline/reference/flip-insert-150170-editor.json)
preserve the cut, 31 face outlines, 38 crease lines and print margin in
millimetres to eight decimal places. The lid is at the top of the 574 ×
850 mm sheet. Four slots measure 40 mm each with centres 80 mm apart.
The thumb holes use 10 mm radii. Nine open cuts separate the two insert
doors and the four end strips. The insert flaps have 15° taper and
12 mm corner radii.

The old cut approximation differed by up to 0.077674 mm on a curved
dust flap. The new preset uses the measured 2.5 mm front chamfer and
finer arcs on the mailer, insert and thumb holes. An ordinary 5 mm offset
of those arcs still missed the editor's quadratic print margin by up
to 0.184836 mm. The measured preset now translates the editor's margin
by −5 mm on each axis and includes it in DXF. A manually chosen print
margin uses the local offset. Zero bleed suppresses the layer.

The [editor test](../../resources/js/lib/dieline/flipInsert150170Editor.test.ts)
compares each DXF layer against an independent SVG sampler in both
directions at 0.02 mm tolerance. The maximum sampled errors were
0.006137 mm for cut, below 0.000001 mm for crease and 0.004322 mm for bleed.
Unmarked saved designs, unmeasured calipers, size changes and structural
overrides retain their earlier geometry.

## Stock checks on 22 December 2026

The signed-in editor supplied another 20 measured drawings at the same
313 × 202 × 62 mm Manufacture inputs with the original flap controls.
Each record uses the selected stock label, displayed thickness, SVG face
masks, knife and score paths and a 5 mm print margin. The original E-flute
sample and its calibrated generator remain intact.

Paper has 29 faces and 36 scores. Its four open U-shaped cuts interrupt
the side creases. Corrugated stock has 31 faces, 38 scores, two additional
side rims and four closed slots. Both layouts include two thumb holes
and nine open insert cuts. The editor details use the measured flap and
door dimensions, including the width between the two outer door scores
and the strip height between each pair of end scores.

| Stock | Caliper (mm) | Width (mm) | Height (mm) |
| --- | ---: | ---: | ---: |
| White 210 | 0.27 | 564 | 853 |
| White 250 / 300 / 350 / 400 | 0.35 / 0.42 / 0.50 / 0.55 | 564 | 852.5 |
| Kraft 190 / 250 | 0.26 / 0.33 | 564 | 853 |
| Kraft 350 | 0.46 | 564 | 852.5 |
| Custom White and custom Kraft | 0.50 | 564 | 852.5 |
| Art 200 and custom Art | 0.20 | 564 | 853.5 |
| Art 350 | 0.32 | 564 | 853 |
| N | 1.00 | 570 | 851.5 |
| F | 1.20 | 571 | 851 |
| E and custom corrugated | 1.50 | 574 | 850 |
| B | 3.00 | 582 | 846.5 |
| C and BE | 4.00 | 588 | 844 |
| A | 5.00 | 594 | 841.5 |

All 21 choices passed the 2D checks. The [additional tests](../../resources/js/lib/dieline/flipInsert150170Grades.test.ts)
use the editor's material switch, verify each face, count open and closed
contours and compare the DXF in both directions against independently
sampled SVG. The largest errors including the original E sample were
0.006137 mm cut, 0.000001 mm crease and 0.004895 mm bleed at 0.02 mm tolerance.

## Folding

All four tab tips occupy distinct slots in the closed local model.
Above the floor the lid sits at 62 mm, the insert at 60.5 mm and each
ledge at 2.5 mm. The fold planes passed 501 positions at 0.025 mm plane
tolerance and 0.1 mm inside margin. Physical fit, matched-camera appearance
and reference animation timing remain unverified. This local folding check
applies to the original E sample.

Run `npm test -- --maxWorkers=1 flipInsert150170Editor flipTopInsertPacdora`.
