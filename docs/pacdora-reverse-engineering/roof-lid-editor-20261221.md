# Roof and lid carton editor overlays

Measurements on 21 December 2026 use local baseline `448676c`, standard
tooling and the signed-in editor's Manufacture setting in millimetres.

| Template and slug | Entered L × W × H | Visible cut contours | Straight scores | Faces |
| --- | --- | --- | ---: | ---: |
| [110890](https://www.pacdora.com/dielines-detail/custom-dimensions-tuck-end-box-variations-roof-type-dieline-110890) · tuck-roof-type | 120.6 × 60.6 × 160.6 | Outer contour, two lock slits and four gusset slits | 26 | 24 |
| [110900](https://www.pacdora.com/dielines-detail/custom-dimensions-tuck-end-box-variations-lid-dieline-110900) · tuck-lid | 120.6 × 80.6 × 161.1 | Outer contour and two ear slits | 15 | 16 |

The URL, active stock control, Manufacture setting, entered dimensions and
distinctive cut topology were used for identification. The browser tab
title sometimes showed the generic 100010 double-tray title on these URLs.
The retained editor measurements contain raw blue and green SVG commands,
the red score endpoints, bleed translation magnitude, displayed bounds
and caliper for each stock. The source files are
[110890](../../resources/js/lib/dieline/reference/tuck-110890-editor.json)
and [110900](../../resources/js/lib/dieline/reference/tuck-110900-editor.json).
Only whitespace in the command strings was normalized. Labels are a
separate check on the raw cut extents.

| Material and stock IDs | Calipers in the same order | Roof bleed | Lid bleed |
| --- | --- | ---: | ---: |
| white-210g, white-250g, white-300g, white-350g, white-400g | 0.27, 0.35, 0.42, 0.50, 0.55 | 3 | 3 |
| kraft-190g, kraft-250g, kraft-350g | 0.26, 0.33, 0.46 | 3 | 5 |
| art-200g, art-350g | 0.20, 0.32 | 3 | 5 |
| corrugated-n, corrugated-f, corrugated-e, corrugated-b | 1, 1.2, 1.5, 3 | 5 | 5 |
| white-custom, kraft-custom, art-custom | 0.50 each | 3 | 3 |
| corrugated-custom | 1.50 | 5 | 5 |

Each custom selection was applied separately in Chrome. White and Kraft
showed 0.50 mm, Art changed from 0.20 to its 0.50 mm upper limit, and
custom corrugated showed 1.50 mm. After redraw, the complete visible
cut, score and bleed layers, including transforms, were compared for
equality to a fresh White 350 or E-flute selection on the same template.
All eight were equal. The tests therefore reuse those stock coordinates
at these exact calipers. No equivalence is assumed at other calipers.

For the five named Kraft and Art samples on 110900 the live green
translation was 5 mm. The tests explicitly supply that bleed. The fresh
paper default remains 3 mm. A different bleed uses a local offset of the
measured outline and has no independent comparison here.

## Reproduction and limits

Run `node_modules/.bin/vitest run --maxWorkers=1 resources/js/lib/dieline/roofLidSvgOverlay.test.ts`.
Setting `DIELINE_LID_REPORT` to a writable file path saves the measured
bidirectional maxima. The production SVG reader flattens the captured
curves and the app exports DXF LINE entities. The test independently
parses the source through `svg-pathdata` using a 0.0005 mm chord bound
and writes reference polylines and score lines. The DXF comparator aligns
one cut origin in mm across the three layers. Its 0.02 mm sampled limit
allows for curve approximation, 0.001 mm path coordinates and DXF
rounding. Open slit counts and endpoints stay independent of the bleed.
These comparisons check the app's DXF against the visible editor SVG.
They do not constitute a comparison against a Pacdora native DXF.

The generator partitions the measured boundary at the score ends to
form the 3D faces. It retains the [existing demo fold tree](gift-tuck-20261221.md)
and keeps the extra slit length in the cut path. Tests check the sum of
flat face areas against the cut outline within 1 mm² for path rounding
and finite transforms at 0%, 50% and 100%. Matched 3D motion, visual
material detail, tab contact and physical clearance remain unverified.
Saved designs without the standard marker, manual flap edits, resized
drawings and calipers outside the measured combinations retain their
previous geometry.

## Results

All 36 stock overlays and the two preservation tests passed. The largest
sampled errors in either direction, rounded up to six decimals, were as follows.

| ID | Stock overlays | Cut mm | Crease mm | Bleed mm |
| --- | ---: | ---: | ---: | ---: |
| 110890 | 18 | 0.003740 | 0.000919 | 0.001909 |
| 110900 | 18 | 0.003482 | 0.000410 | 0.001560 |
