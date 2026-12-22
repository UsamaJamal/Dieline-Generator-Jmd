# Hexagonal box with lid 161080

Checked on 21 December 2026 at base commit `448676c`. The local slug `custom-dimensions-boxes-with-lid` uses `hex-lid-base`. The [Pacdora 161080 model](https://www.pacdora.com/dielines-detail/custom-dimensions-boxes-with-lid-dieline-161080) details identify model 637 and link to the [demo scene](https://cloud.pacdora.com/demoProject/161080.json). Model dimensions are 61.6 × 0 × 45.6 mm. The second dimension is unused on this regular hexagon. The local test uses 61.6 × 61.6 × 45.6 mm, manufacture dimensions measured crease to crease, folding construction and default flaps.

The scene contains 50 flat face shapes with extrusion depth 0.5 mm and 49 connecting geometries. The base hexagon F has a 61.6 mm side and FT0 is 45.6 mm deep. These measured lengths confirm the model inputs. The demo does not establish the editor's selected mode or stock ID. The existing Illustrator measurements cover 0.5 mm white paperboard.

| Measured feature in mm | Lid H | Base F |
| --- | ---: | ---: |
| Hexagon side | 64.486751 | 61.6 |
| Outer wall | 40.6 | 45.6 |
| Inner wall | 40.1 | 45.1 |
| Corner flap width | 27 | 26 |
| Fold-in tab depth | 12 | 12 |
| Narrow wall inset per side | 0.5 | 0.5 |
| Inset transition length | 2 | 2 |

The pieces have a 20 mm gap. The FRB2 and FLB2 tabs reach x = −0.25 and 293.90341471 mm. The sheet spans **294.15341471 × 629.18865949 mm**. The demo's `totalX` of 293.65341471 mm excludes those two 0.25 mm overhangs. The local cut already includes both.

The [fixture](../../resources/js/fixtures/dielines/hex-lid-base-161080-demo.json) stores each extrusion's flat shape vertices in mm, translated by +0.25 mm in x to the top-left cutting origin, with y increasing down. Local walls 0–5 correspond to T, LT, LB, B, RB, RT. Suffixes 0, 1 and 2 denote the outer wall, inner wall and folding tab. Run `npm test -- --maxWorkers=1 hexLidBase` to check all 50 outlines. Vertices and edge midpoints in both directions match within 0.001 mm, allowing for the app's three-decimal coordinate rounding. Existing cut and crease comparisons to the Illustrator file retain their separate 0.02 mm tolerance.

The model details also list F-flute texture 6 on preset 30151 and dark kraft texture 7 on 11074 and 11075. Those previews supply texture and layout information without corresponding face shapes, confirmed inputs or thicknesses. Use the separate editor capture below for material-specific measurements.

## Editor measurements

The signed-in editor on 21 December 2026 showed Manufacture dimensions of 61.6 mm per side and a 45.6 mm height. A regular hexagon has no independent width field. The local drawing repeats 61.6 mm as width. The catalogue CSV uses 0 in that column. Each picker selection supplied a stock label and thickness. The [reference data](../../resources/js/fixtures/dielines/hex-lid-base-161080-editor.json) stores the visible editor paths, crease endpoints, two-part dimension labels and bleed translation separately from the production generator.

The combined sheet sizes below are the extrema of the two closed cuts, including both edges of the tabs. The editor's rounded labels cover individual pieces. A tab projects half a caliper farther on either side of the base. For example, white 350 g was labelled 293.65 mm wide and its cut spans 294.153415 mm. The 20 mm space between the two pieces is included in the combined height.

| Stock | Caliper (mm) | Combined knife span (mm) | Bleed (mm) |
| --- | ---: | ---: | ---: |
| art-200g | 0.2 | 294.673030 × 630.388659 | 3 |
| art-350g | 0.32 | 294.465184 × 629.908659 | 3 |
| art-custom | 0.5 | 294.153415 × 629.188659 | 3 |
| corrugated-custom | 1 | 293.287389 × 627.188659 | 5 |
| corrugated-custom (additional reading) | 0.9 | 293.460594 × 627.588659 | 5 |
| corrugated-f | 1 | 293.287389 × 627.188659 | 5 |
| corrugated-n | 1 | 293.287389 × 627.188659 | 5 |
| kraft-120g | 0.14 | 294.776953 × 630.628659 | 3 |
| kraft-190g | 0.26 | 294.569107 × 630.148659 | 3 |
| kraft-250g | 0.33 | 294.447863 × 629.868659 | 3 |
| kraft-350g | 0.46 | 294.222697 × 629.348659 | 3 |
| kraft-custom | 0.5 | 294.153415 × 629.188659 | 3 |
| white-210g | 0.27 | 294.551786 × 630.108659 | 3 |
| white-250g | 0.35 | 294.413222 × 629.788659 | 3 |
| white-300g | 0.42 | 294.291979 × 629.508659 | 3 |
| white-350g | 0.5 | 294.153415 × 629.188659 | 3 |
| white-400g | 0.55 | 294.066812 × 628.988659 | 3 |
| white-custom | 0.5 | 294.153415 × 629.188659 | 3 |

The reference controls showed 0.1–0.8 mm for white and kraft custom stock, 0.1–0.5 mm for custom art paper, 0.8–1 mm for N-flute and custom corrugated, and 1 mm for F-flute. Custom art paper initially showed 0.2 mm. The recorded custom art paths and the local stock comparison use the confirmed 0.5 mm setting. Geometry at other unrecorded calipers remains unverified.

### Allowances and checks

The observed lid and base side lengths stay fixed at the score lines. The separation of their apothems is 2.5 mm. The walls are 40.6 mm and 45.6 mm high. Their inner walls and the corner flap hinges lose one caliper. The narrow returns inset by one caliper on each side and their transition spans four calipers. Corner flaps measure 27 mm on the lid and 26 mm on the base. Each fold-in tab measures 12 mm. These allowances apply only at the measured preset with the original flaps. Unmarked designs retain the earlier behaviour.

The [editor checks](../../resources/js/lib/dieline/hexLid161080Editor.test.ts) compare two outlines, twelve open slits, all 48 distinct scores and both bleed contours with the local DXF in both directions within 0.02 mm. The combined sheet and the separate lid and base print paths each pass the same three layer checks. The editor repeats one base wall score. The local knife subtracts hinges before rounding the oblique wall endpoints to avoid cutting an already scored hinge. Standard paper readings use the fresh 3 mm bleed setting. Corrugated readings use 5 mm. The reference editor can retain a prior bleed setting across material switches. The local override remains adjustable.

Maximum sampled differences over the 17 primary selections were 0.000966 mm for cuts, 0.000971 mm for creases and 0.002067 mm for bleed, rounded up. Custom corrugated also passed at 0.9 mm.

The 50 flat faces are compared independently against their SVG outlines. A stock switch and return checks the revised 2D and 3D data. Each tray is checked at 201 fold positions, including the six inner returns. Folding opposing pairs in sequence avoids the crossings in the simultaneous local fold. The lid still folds before the base, turns overhead, and comes down last. The local assembly check samples 101 positions. Closed face directions for white 350 g pass the public demo test. Camera, animation timing, board appearance and clearance of solid stock still need visual review.
