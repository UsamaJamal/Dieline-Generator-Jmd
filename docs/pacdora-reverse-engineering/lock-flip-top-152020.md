# Lock Flip Top — Pacdora 152020

Source: https://www.pacdora.com/dielines-detail/custom-dimensions-flip-top-boxes-lock-flip-top-dieline-152020
Local generator: `resources/js/lib/dieline/styles/lock-flip-top.ts` (`flip-top` + `options.lockFlipTop`)
Test: `resources/js/lib/dieline/lockFlipTop.test.ts`
DXF evidence (default stock, 0.5 mm): `resources/js/fixtures/dielines/lock-flip-top-152020-151.6x100.6x60.6-white-350g-0.5mm-reference.dxf`

## Problem

`generateLockFlipTop` built every panel from L/W/D only, so changing the material (board thickness)
did not change the dieline.

## How it was measured

Pacdora editor, size 151.6 × 100.6 × 60.6 mm, size mode "Manufacture dimensions", material
"Custom corrugated board" with the custom thickness field. The historical table includes a 0.5 mm baseline. Values are read
from the on-screen dieline SVG: crease lines (`#fa0000`) and the cut path bounding box (`#2028b0`),
both in mm. The SVG redraws a few seconds after the thickness changes and a typed value does not
always apply, so each row's true caliper was confirmed from the lid length (W − t). Named stocks
(350 g paperboard 0.5 mm, N-flute 1 mm, B-flute 3 mm) gave the same geometry as the custom field at
the same caliper.

An earlier version of this note claimed a linear rule (side wall = D − (t − 0.5), front wall the
same). That came from readings taken before the SVG had redrawn and was wrong; the table below
replaces it.

## Measured table

| t (mm) | overall W | overall H | glue flap | side wall | lid (crease to crease) | rear wall | front wall |
|---|---|---|---|---|---|---|---|
| 0.5 | 304.8 | 346.9 | 16 | 60.6 | 100.1 | 60.6 | 60.6 |
| 0.8 | 304.8 | 346.6 | 16 | 60.6 | 99.8 | 60.6 | 60.6 |
| 1.0 | 304.8 | 346.4 | 16 | 60.6 | 99.6 | 60.6 | 60.6 |
| 1.2 | 304.8 | 346.2 | 16 | 60.6 | 99.4 | 60.6 | 60.6 |
| 1.3 | 304.8 | 346.1 | 16 | 60.6 | 99.3 | 60.6 | 60.6 |
| 1.4 | 304.8 | 346.0 | 16 | 60.6 | 99.2 | 60.6 | 60.6 |
| 1.5 | 302.8 | 345.9 | 16 | 59.6 | 99.1 | 60.6 | 60.6 |
| 1.8 | 302.8 | 345.6 | 16 | 59.6 | 98.8 | 60.6 | 60.6 |
| 2.0 | 302.8 | 345.4 | 16 | 59.6 | 98.6 | 60.6 | 60.6 |
| 2.2 | 303.8 | 345.2 | 16.5 | 59.6 | 98.4 | 60.6 | 60.6 |
| 2.5 | 303.8 | 344.9 | 17 | 59.1 | 98.1 | 60.6 | 60.6 |
| 3.0 | 304.8 | 344.4 | 18 | 58.6 | 97.6 | 60.6 | 60.6 |

Base L × W = 151.6 × 100.6 in every row. Tuck flap 25 mm above its crease in every row.

## Rule implemented

- base L × W, rear wall, front wall: fixed (D for the walls)
- lid, rear crease to tuck crease: `W − t`
- side walls: `D` for t < 1.5, otherwise `D − max(1, floor½(t − 1))`
- glue flaps: `16 + max(0, round½(2·(t − 2)))`

`floor½`/`round½` round to 0.5 mm. The local generator reproduces the table for these dimensions
and for the overall width and height (test `matches the Pacdora 152020 panel sizes`; the 1.3 mm row
is not in the test).

The lid length at 0.5 mm changed with this work: the local lid was 99.35 mm crease to crease
(overall height 346.15), Pacdora's is 100.1 (346.9). The folded lid now stands 0.25 mm proud of the
base width at 0.5 mm board, and the fold test expects that.

## Named stock recheck, 2026-12-21

The signed-in Manufacture editor was checked at the same size after each stock selection and SVG redraw. The glue score ends exactly one caliper before the base ends. The lid allowance rounds separately. The 12 score lines, shoulder cuts and green bleed path were read directly on the drawing. All measurements below are in millimetres. Sheet width was 304.8 except E-flute at 302.8.

| Stock | Caliper | Height | Lid loss | Tuck corner x, y | Bleed |
|---|---:|---:|---:|---|---:|
| White 210 | .27 | 347.15 | .25 | 77.35, 24.6 | 3 |
| White 250 | .35 | 347.05 | .35 | 77.35, 24.5 | 3 |
| White 300 | .42 | 347 | .4 | 77.35, 24.35 | 3 |
| White 350 | .5 | 346.9 | .5 | 77.35, 24.25 | 3 |
| White 400 | .55 | 346.85 | .55 | 77.15, 24.15 | 3 |
| Kraft 190 | .26 | 347.15 | .25 | 77.35, 24.6 | 3 |
| Kraft 250 | .33 | 347.05 | .35 | 77.35, 24.5 | 3 |
| Kraft 350 | .46 | 346.95 | .45 | 77.35, 24.3 | 3 |
| Art 200 | .2 | 347.2 | .2 | 77.35, 24.7 | 3 |
| Art 350 | .32 | 347.1 | .3 | 77.35, 24.5 | 3 |
| N | 1 | 346.4 | 1 | 77.6, 24.5 | 5 |
| F | 1.2 | 346.2 | 1.2 | 77.8, 24.5 | 5 |
| E | 1.5 | 345.9 | 1.5 | 77.1, 24 | 5 |
| B | 3 | 344.4 | 3 | 79.6, 23 | 5 |

Fresh catalogue selections use the measured profile at these calipers. The dust pivots move inward 0.5 mm through White 350, 1 mm for White 400 and N/F/E, and 2 mm for B. The wall scores extend 0.5 mm beyond both base edges. The glue flap tapers at 15 and 13 degrees and has a 3 mm diagonal step. Regression tests cover the sheet size, shoulder coordinates, dust and glue score endpoints, bleed allowance and folded bounds. Legacy designs keep the previous generator.

## Export comparisons, 21 December 2026

The local product `lock-flip-top-152020` was checked on commit `448676c` plus these working tree changes.
The signed-in editor at the source URL above showed **Manufacture dimensions** of
151.6 × 100.6 × 60.6 mm and standard flaps. The stock label, caliper, sheet dimensions and visible
SVG geometry were collected together after each redraw. The current custom corrugated field offers
0.8–3 mm. Each custom paper was checked separately at 0.5 mm.

| Additional stock ID | Caliper (mm) | Sheet (mm) | Bleed (mm) |
|---|---:|---|---:|
| `white-custom` | 0.5 | 304.8 × 346.9 | 3 |
| `kraft-custom` | 0.5 | 304.8 × 346.9 | 3 |
| `art-custom` | 0.5 | 304.8 × 346.9 | 3 |
| `corrugated-custom` | 1.5 | 302.8 × 345.9 | 5 |
| `corrugated-custom` at a second thickness | 1 | 304.8 × 346.4 | 5 |

The [editor measurements](../../resources/js/lib/dieline/reference/lock-152020-editor.json)
store each stock ID, dimensions, caliper, cut contour, both shoulder slits, twelve scores, thirteen
panel outlines and the bleed curve. SVG coordinates retain up to eight decimal places in mm.
The local generator derives panel shapes and cut lines from the caliper allowances and restores
the 0.5 mm return over the left front score once. It uses the captured quadratic bleed contour at
the measured margin, removing the editor's margin translation on both axes. Only fresh catalogue
drawings at a recorded size, option set, material and caliper use these corrections. Changing the
bleed keeps the tooling. Saved designs without this preset retain their original geometry.

The [regression test](../../resources/js/lib/dieline/lock152020Editor.test.ts) reads the reference SVG
independently with 0.0005 mm chord error, flips its vertical axis and compares it with the exported
DXF in both directions. The comparison aligns all layers at the cut origin. The 0.02 mm threshold
allows for export coordinate rounding and polygonal approximation of the rounded dust corners.
Every panel outline is checked separately, including glue returns. All 18 material selections and
the additional custom corrugated caliper passed. The separate archived DXF uses 5 mm of bleed on
White 350 g. The live editor uses 3 mm on that stock.

| Source | Max cut (mm) | Max score (mm) | Max bleed (mm) |
|---|---:|---:|---:|
| Editor SVG, 19 settings | 0.005512 | 0.000001 | 0.001633 |
| White 350 g archived DXF at 5 mm bleed | 0.005220 | 0.000001 | 0.001760 |

## Local folding and remaining checks

The editor store switches White 350 g → E → B → White 350 g within a single design. The test
checks the updated cut, bleed and closed tongue position and the return to the original drawing.
The dust tabs turn first, the tray walls rise, the glue returns turn in and the tongue guides the lid
closed. On White 400 g the 1 mm dust inset exceeds the 0.55 mm tongue clearance. The front dust
flaps bend around one board caliper in the preview. The flat scores stay in place. A control with
a 0.25 mm radius detects both shoulder crossings.

All 19 configurations passed a local 501-position sweep with 0.025 mm plane tolerance and 0.1 mm
inside margin. The regression test checks 101 positions and finite transforms at open, halfway and
closed. These checks use panel surfaces. Physical fit through the full board thickness, material
appearance, edge finish and matched-view 3D motion remain unverified. The earlier custom
caliper table covers sheet dimensions only. Other dimensions, arbitrary custom calipers,
nonstandard flap edits and Inside or Outside modes still need paired references.
