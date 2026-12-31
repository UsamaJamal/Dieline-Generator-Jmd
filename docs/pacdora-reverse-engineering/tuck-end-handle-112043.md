# Tuck end box with handle (112043)

Box 134, 2026-12-23. Base: `origin/main` at `135fb2d`.
New product `tuck-end-box-with-handle`, new style `tuck-end-handle`. There was no local geometry before.

- Source: [Pacdora 112043](https://www.pacdora.com/dielines-detail/custom-dimensions-tuck-end-box-coffee-dieline-112043), Info and Details panels and material menu read on 2026-12-23 (`resources/js/fixtures/dielines/tuck-end-box-with-handle-112043-pacdora-info.json`, `...-pacdora-details.json`).
- Geometry reference: 26 of Pacdora's own DXF exports, `resources/js/fixtures/dielines/tuck-end-box-with-handle-112043-*-reference.dxf`. Units mm, X right, Y up, layers `cuts`, `folds`, `bleeds`. 11 sizes on 350 g white (0.5 mm) and all 16 enabled stocks at the default size.
- Defaults: Manufacture 120.6 × 60.6 × 200.6 mm, 350 g white paperboard 0.5 mm.
- Measured flap sizes and positions of every file: `resources/js/lib/dieline/reference/tuck-end-handle-112043.json` (made by `scripts/measure-tuck-end-handle-112043.py` from the DXFs alone).

All 26 files: cut, crease and bleed are a `sampled match` in `compareDielineDxf` at 0.02 mm, both ways. The largest gap on any file is 0.0011 mm (cut), 0.0005 mm (crease), 0.0007 mm (bleed).

## The drawing

```
[roof tab] [roof 1 ] [gusset 2] [roof 3 + tuck] [gusset 4]     gable top with a tuck flap over the ridge
[glue    ] [wall 1 ] [wall 2  ] [wall 3       ] [wall 4  ]
           [lock 1 ] [dust 2  ] [lock 3       ] [dust 4  ]     1-2-3 lock bottom
```

One formula in L, W, H (Manufacture, crease to crease) and the board: `styles/tuckEndHandleDrawing.ts` (`tuckEndHandleRules`, `tuckEndHandleDrawing`), board values in `styles/tuckEndHandle112043Profile.ts`. `round½` is rounding to 0.5 mm. The rules below are those of the range sweep of 24 December 2026 (see "Range sweep"); each is also exact on the 26 DXF files.

| Part | Rule | Sampled |
|---|---|---|
| Walls | L, W, L, W − last | all files |
| Glue flap | width by the four walls together (2 (L + W) − last): 13 up to 250, 16, 19 above 500, 25 above 600, 35 above 700, 45 above 800, never more than W − 1.5; from the relief to `glueStop` below the roof crease; ends at 15°, flatter on a low box so that the outer edge is never shorter than the roof + 0.1 | all files, sweep |
| Roof height, tuck height | max(round(H / 3), round(0.75 W)), never more than round(0.9 H) | 50, 53, 60, 62, 67, 75, 80; sweep (cap at H 20, 30, 47) |
| Ridge (roof edge to tuck crease) | 2 t | 11 thicknesses |
| Gusset notch height | roof / 2 + ridge; its creases aim at the roof's middle | all files |
| Roof glue tab width | floor(W/2 · notch / roof) | 15, 16, 18, 20, 25 |
| Handle slot height, radius | round(roof / 4), round½(height / 3), never more than half the slot's width | 7 roofs, sweep |
| Handle slot width | round½(reach), reach = 2 L / 3 − 7 · roof / 60 | 7 lengths; sweep (17 roofs, 14 lengths) |
| Slot foot | notch above the roof crease, on roof 1 and roof 3; the tuck's slot is their mirror in the tuck crease | all files |
| Tuck flap | sides lean 5°, corner radius min(round(roof / 5), round(0.3 · reach)) | 7 roofs, sweep |
| Thumb tab | half circle, radius max(3, round½(0.3 · reach)) / 2; its straight side is `drop` below the top edge: max(5, round(roof / 5)), less where the cut would pass the middle of the tuck (roof / 2 − radius); max(5, round(roof / 10)) when the cut is wider than the roof is high | 7 lengths, sweep |
| Thumb slit on roof 1 | round½(drop + thumb radius / 4) above the roof crease, 0.5 longer than the tab each side, nicks of `nick` | 7 lengths, sweep |
| Lock depth past the middle | W under 32: round½(W / 4); from 32: floor(W / 5) + 4, held at 22 until round(W / 5) is more | W 60.6, 70.6, 71, 80.6, 100.6; sweep (W 20 to 199.9) |
| Bottom corner radius | round(lock / 4); the corners at the two ends of the bottom (end ears, a lone tongue, dust flaps) are square on an ear under 11 mm and never so round that under 1 mm of the dust flap's slope is left | same, sweep |
| Lock flap 1 ear | round½(min(W / 2, L / 3)) − 0.5 + inset; notches: 1, 2 from L ≥ 2.2 W, 3 from 3.75 W, 4 from 6 W; notch width round((L − 2 · ear) / (2 n − 1)), the ears between share the rest | L/W from 1 to 2.98; sweep (L/W 1 to 20) |
| Dust flap depth | side + round(0.4 · space), side = round½(min(W / 2, L / 3)), space = L − 2 · side; no deeper than the lock flaps (W / 2 + lock), except by under 1 mm on a lock of 10 or less: side + min(round(lock), round(space / 6)) when that is more. The bottom crease stands at the deeper of the two | 3 short boxes, 8 long; sweep |
| Lock flap 3 tongue | the notch of flap 1 less t / 2 each side | 11 thicknesses |
| Relief at each wall foot | circle of radius r, cutting h into the wall | all files |

What the board sets:

| Board | last | inset | glueStop, nick | relief r, h | bleed |
|---|---|---|---|---|---|
| Paperboard, t mm | 0.5 | 0.5 | t to the nearest 0.5 (0 at 0.2 mm: the slit is one plain line) | 0.5, 0.2 | 3 |
| N and F flute, 1 mm | 1 | 0.5 | 1 | 0.5, 0.2 | 5 |
| Custom corrugated, 1 mm | 1 | 1 | 1 | 1, 0.3 | 5 |

The print edge (bleed) is the cut outline moved out by the bleed, without the glue flap: lines meet where they cross, a corner sharper than a mitre limit of 4 is cut square, a line the crossing leaves no room for drops out, each rounded corner becomes two quadratic curves.

## Info panel at the default size (Pacdora's figures; ours are equal)

The sheet label is equal to the last digit on all 16, the crease length within 0.01 mm, inside and outside exactly.

| Stock | t | Sheet W × H | Inside | Outside | Crease | Cut |
|---|---|---|---|---|---|---|
| White 210 g | 0.27 | 377.9 × 381.44 | 120.3 × 60.3 × 200.3 | 120.84 × 60.84 × 201.38 | 2118.54 | 2391.94 |
| White 250 g | 0.35 | 377.9 × 381.6 | 120.2 × 60.2 × 200.2 | 120.9 × 60.9 × 201.6 | 2119.24 | 2391.52 |
| White 300 g | 0.42 | 377.9 × 381.74 | 120.1 × 60.1 × 200.1 | 120.94 × 60.94 × 201.78 | 2119.86 | 2391.15 |
| White 350 g | 0.5 | 377.9 × 381.9 | 120 × 60 × 200 | 121 × 61 × 202 | 2120.56 | 2390.74 |
| White 400 g | 0.55 | 377.9 × 382 | 119.9 × 59.9 × 199.9 | 121 × 61 × 202.1 | 2121 | 2390.48 |
| White custom | 0.5 | 377.9 × 381.9 | 120 × 60 × 200 | 121 × 61 × 202 | 2120.56 | 2390.74 |
| Kraft 190 g | 0.26 | 377.9 × 381.42 | 120.3 × 60.3 × 200.3 | 120.82 × 60.82 × 201.34 | 2118.45 | 2391.99 |
| Kraft 250 g | 0.33 | 377.9 × 381.56 | 120.2 × 60.2 × 200.2 | 120.86 × 60.86 × 201.52 | 2119.07 | 2391.62 |
| Kraft 350 g | 0.46 | 377.9 × 381.82 | 120 × 60 × 200 | 120.92 × 60.92 × 201.84 | 2120.21 | 2390.94 |
| Kraft custom | 0.5 | 377.9 × 381.9 | 120 × 60 × 200 | 121 × 61 × 202 | 2120.56 | 2390.74 |
| Art 200 g | 0.2 | 377.9 × 381.3 | 120.4 × 60.4 × 200.4 | 120.8 × 60.8 × 201.2 | 2118.42 | 2390.89 |
| Art 350 g | 0.32 | 377.9 × 381.54 | 120.2 × 60.2 × 200.2 | 120.84 × 60.84 × 201.48 | 2118.98 | 2391.68 |
| Art custom | 0.2 | 377.9 × 381.3 | 120.4 × 60.4 × 200.4 | 120.8 × 60.8 × 201.2 | 2118.42 | 2390.89 |
| N flute | 1 | 377.4 × 382.9 | 119.6 × 59.6 × 199.6 | 121.6 × 61.6 × 203.6 | 2125.88 | 2389.76 |
| F flute | 1 | 377.4 × 382.9 | 119.6 × 59.6 × 199.6 | 122 × 62 × 204 | 2125.88 | 2389.76 |
| Custom corrugated | 1 | 377.4 × 382.9 | 118.6 × 58.6 × 198.6 | 121.6 × 61.6 × 203.6 | 2123.28 | 2388.65 |

- Sheet: 2 · 120.6 + 60.6 + (60.6 − last) + 16 wide; (W / 2 + 16) + H + 67 + 2 t + 67 high.
- Inside = Manufacture − room; outside = inside + 2 · wall, and 2 t more in height (the bottom's two layers). Paperboard: room 1.2 t to 0.1 mm, wall t. N flute: room 1, wall 1. F flute: room 1, wall 1.2. Custom corrugated: room 2, wall 1.5.
- Greyed on Pacdora and here: 120 g kraft, E, B, C, BE and A flute. BB to AAA flute are greyed on Pacdora; our menu does not list them for this box.
- Custom white paperboard: 0.2 to 0.8 mm.

## Details panel at the default size

Every number comes out of the drawing's rules (`tuckEndHandle112043Details`), none is stored.

| Group | Value | Fields |
|---|---|---|
| Glue flap | 16 | GT 15 (end angle) |
| Snap-lock bottom | 16 (lock depth) | S1 0 (notches past the first), K3 15.8 (dust depth 46.3 − ear 30.5), MT 15 (dust flap side angle), MR 4 (corner radius), MR1 0, BR 0.5 (relief radius), RY 0.3 (relief centre below the crease) |
| Gable top | 67 (roof) | T 5 (tuck side angle), R 13 (tuck corner radius), SD 1 (ridge, 2 t) |
| Locking tabs and slots | 22 (thumb tab width) | Y 11 (its height), SP 13 (from the top edge) |
| Carrying handle | 72.5 (slot width) | SW 17 (slot height), R1 5.5 (slot radius), SP1 33.5 (from the tuck crease to the far edge of the tuck's slot) |
| Bleed | 3 | |

## Size limit

Pacdora draws a width above the length as the length: 70.6 × 80.6 × 150.6 typed, 70.6 × 70.6 × 150.6 drawn (that reference file matches at W = 70.6). The drawing does the same; the editor refuses the size first with "For this box the width can be at most the length." (`validateParams`).

## 3D

Fold order: tube, dust flaps, eared lock flap, tongued lock flap, gable top, tuck flap. The gable top is one linked movement (`gableFold` in `styles/tuck-end-handle.ts`): the roofs lean in by asin((W / 2) / roof) until they meet over the middle, each gusset leans in between them and its wings turn back on the diagonal creases to lie under the roofs; the roof's glue tab follows gusset 4's outer wing. The tuck flap then turns over the ridge onto roof 1.

Checked by test: no panel passes through another at any of the 11 reference sizes or in N flute; every wing stays on its roof's edge through the fold (within 0.05 mm); the roofs' edges meet; the tuck lies on roof 1 and its handle slot on roof 1's slot, with roof 3's slot level across the ridge; the glue tab stays on gusset 4 (within 1 mm).

## Known differences and what is not verified

- Bleed width: paperboard files at the default size have 3 mm, flute 5 mm. Six paperboard size files (133 × 71 × 187, 120.6 × 60.6 × 150.6, 135.6 × 60.6 × 200.6, 180.6 × 60.6 × 200.6, 120.6 × 100.6 × 200.6, 70.6 × 70.6 × 150.6) carry 5 mm while 150.6 × 60.6 × 200.6 carries 3: taken as the export's Bleed setting, not a rule of the size. Each file is compared at the bleed its own bleed layer has. Reading the Bleed field in Pacdora's Details panel at one of those six sizes would settle it.
- Pacdora's Info cut length is 0.87 to 0.89 mm less than the lines of its own DXF add up to, on all 16 stocks. Ours equals the DXF.
- The rules that the 26 files left open (slot width, thumb radius and slit height, the second notch, three notches, the dust clamp, the lock's limits) were settled on the editor's drawing: see "Range sweep" below, which also lists what is still not checked.
- As DXF files, stocks were exported at the default size only and other sizes in 350 g white only. Other stocks, thicknesses and sizes were read on the editor's drawing since (last sections). `glueStop` and the slit nick of 1 mm for paperboard from 0.75 mm up is not sampled (custom white runs to 0.8).
- Details panel: see "Details: limits and what stays" for what was read on 31 December 2026 and what was not.
- Where each Details number sits on the canvas follows the written description of a screenshot; it was not compared pixel by pixel.
- 3D was compared with Pacdora's 3D view by eye later (25 December 2026); when this was written it was not: fold order, the look of the handle and the material texture are local. Board thickness in 3D is the engine's own, from the box's thickness.
- Safe area is the local rule (panel faces moved in), not a Pacdora reading.

Check: `resources/js/lib/dieline/tuckEndHandle112043.test.ts` (93 tests), `resources/js/lib/dieline/pacdoraSweeps.test.ts -t "tuck-end-box-coffee-112043"` (324 sizes), `resources/js/lib/three/foldCollisions.test.ts -t "plain tuck-end-handle"`.

## Flap Details: where each number is drawn

Read from Pacdora's Details tab on 23 December 2026, one screenshot with every group closed and one of each group opened
on its own (Pacdora shows only the opened group's numbers). Places are recorded in
`resources/js/fixtures/dielines/tuck-end-box-with-handle-112043-pacdora-details.json` and drawn by the `tuck-end-handle`
case of `resources/js/components/editor/boxFlapPlaces.ts`.

- Every arrow is on the flap Pacdora measures: R1 and SP1 on the tuck panel's slot, SW and the slot width on the front
  roof's slot, the thumb cut's width on an arrow about 4 mm above the cut.
- Pacdora writes small plain numbers; our numbers are labels, so on this box they are drawn at 0.6 of the usual size
  (`font` and `thin` on a `FlapPlace`) and no label lies over another, with all groups closed or one opened (tested).
- Label side differs from Pacdora in four places, to keep a label off the cut it measures or off another label: the thumb
  cut's width (Pacdora: inside the cut; ours: right of its arrow), SP (Pacdora: right of its arrow; ours: left), SP1
  (Pacdora: right of its arrow; ours: under the slot, left of the arrow), GT (Pacdora: on the flap's corner; ours: left of
  the sheet). Status: local-only observation, compared by eye against the screenshots, not measured.

## Range sweep (24 December 2026)

The 26 DXF files cover 11 sizes; every rule above had been fitted to them and several were wrong away from them. The
sweep read Pacdora's own drawing in its editor, one size at a time, and the rules were refitted until every size
matched. Readings: `resources/js/fixtures/dielines/sweeps/tuck-end-box-coffee-112043.json` (checked by
`pacdoraSweeps.test.ts`: sheet size within 0.02 mm, creases 0.1, cut 0.15).

**Sizes read: 324, all matching.** 308 on 350 g white 0.5 mm and 16 on N-flute 1 mm (picked in the page's material
list). One direction at a time around the default, then narrow and long boxes and mixed sizes (30 × 30 × 200.6 to
300 × 199.9 × 150). The paperboard rows hold 129 different lengths from 20 to 600, 110 widths from 20 to 199.9 and 34
heights from 20 to 1000, many of them odd tenths. Each row is the size the drawing's labels showed, not the size typed.

The three sums cannot see where the thumb cut and its slit sit, so two more checks were made on the page: on some 220
of the 308 paperboard sizes every feature of the outline (glue flap, tab, roof, tuck radius, thumb cut and slit, slot,
lock, ears, notches, dust flap, corner radii) was measured from the page's path and compared with the rules (no
difference at any of them; the other paperboard sizes and 13 of the N-flute sizes have the sums only), and 14
whole outlines were compared point by point at 0.02 mm (11 on 0.5 mm white from 30 × 30 × 200.6 to 350 × 60.6 × 200.6
and 300 × 199.9 × 150; 3 on N-flute: 120.6 × 60.6 × 47, 74.9 × 30 × 200.6, 33 × 25.9 × 200.6). All the same.

Rules changed (old → new):

| Part | Old (fitted to the files) | New (read in the sweep) |
|---|---|---|
| Roof | max(round(H / 3), round(0.75 W)) | the same, capped at round(0.9 H) (H 20, 30, 47: 18, 27, 42) |
| Handle slot width | round½(2 L / 3 + 0.6 − slot height / 2) | round½(2 L / 3 − 7 · roof / 60) |
| Slot radius | round½(slot height / 3) | the same, never more than half the slot's width |
| Thumb cut | round½(0.3 · slot width) wide | round½(0.3 · reach), 3 mm at least (L 20 and 25) |
| Tuck corner radius | round(roof / 5) | never more than round(0.3 · reach) |
| Thumb cut below the edge | the tuck radius | max(5, round(roof / 5)); roof / 2 − radius when that is less; max(5, round(roof / 10)) when the cut is wider than the roof is high |
| Slit height | tuck radius + round½(thumb radius / 4) | round½(drop + thumb radius / 4) |
| Lock depth | clamp(round(W / 4), 16, 22) | under 32: round½(W / 4); then floor(W / 5) + 4 up to 22, then round(W / 5) |
| Corner radius at the ends of the bottom | round(lock / 4) everywhere | square on an ear under 11 mm; never leaves under 1 mm of the dust flap's slope (33 × 33: 2) |
| Notches of lock flap 1 | 2 when L > 2 W, width round½((L − 2 · ear) / 3) | 1, 2, 3, 4 from L / W 2.2, 3.75, 6; width round(space / (2 n − 1)) |
| Dust flap depth | min(W / 2 + lock, round½(1.4 (L − 0.6) / 3)) | side + round(0.4 · space), capped at the lock flaps, passing them by under 1 mm on a lock of 10 or less |
| Bottom crease | W / 2 + lock | the deeper of the lock flaps and the dust flaps |
| Glue flap width | 16 | 13, 16, 19, 25, 35, 45 by the four walls (steps at 250, 500, 600, 700, 800), never more than W − 1.5 |
| Glue flap ends, roof tab foot | 15° | flatter on a low box (H 20 to 60 read) |

Where each step lies between two read sizes is written beside the rule in `tuckEndHandleRules`.

Limits found on Pacdora: each of length, width and height is drawn at 20 mm or more (5 typed, 20 drawn) and at
2000.6 mm at most (5000 typed: the height field went to 2000.6, the sheet of 5000 × 60.6 is 4166.9 wide and of
5000 × 5000 is 8046.9 by its label, both a length of 2000.6). A width above the length is drawn as the length. Our
editor takes 20 to 2000.6 mm on this box since 25 December 2026 (`PACDORA_DIMENSION_MAX` and `dimensionLimits` in
`lib/dieline/index.ts`; other boxes keep their own limit).

Not checked:

- Above 600 in length only eight sizes were read, all 60.5 wide: 650, 700, 800, 1200, 1500 and 2000 long at 200.5
  high, 2000 × 60.5 × 200.6 and 120.6 × 60.5 × 2000.6. All eight are in the fixture and match (25 December 2026). On
  the two 2000 long the cut is 0.25 off by the browser's measure only: the thumb cut is a half circle of radius 198.75
  (Pacdora's path `M2906.85,7 A198.75,198.75 0 0,0 3304.35,7`, the same as ours), which the browser measures as 624.09
  where it is 624.39. Between 1000 and 2000 in height nothing was read.
- Boards: at the time N-flute 1 mm at 16 sizes only. Read since (last sections): N-flute at 32 sizes, custom white, kraft
  and art paper and custom corrugated at three or four sizes each, F-flute at two.
- The thumb cut exactly as wide as the roof is high (roof / 2 = radius): the nearest readings are either side of it.
- More than four notches: four was the most at every read size (up to 400 × 20, 600 × 40 and 600 × 60.6).
- 3D at the new shapes (square end ears, three and four notches, dust flaps deeper than the lock flaps): the drawing
  folds, but it was not checked against Pacdora's 3D view nor for panels passing through one another at those sizes.

## 3D compared with Pacdora (25 December 2026)

Pacdora's own 3D view (its preview enlarged, slider at closed, about three quarters, about half and open) and the local 3D in the editor were looked at side by side, by eye.

| Stage | Pacdora | Local | Result |
| --- | --- | --- | --- |
| Closed | the two handle panels lean in to a ridge over the box (a gable from the side), the slot through them | the same | same by eye |
| About three quarters | body square, the two handle panels standing and leaning in, the back one taller (its tuck flap above) | the same | same by eye |
| About half | body square, both handle panels upright | the same | same by eye |
| Open | flat sheet | flat sheet | same by eye |

Not compared: fold angles at each step, timing, paper texture and the board's thickness in 3D.

## Second board and other thicknesses (25 December 2026)

Read on Pacdora's editor drawing and compared by size, cut length and crease length (`pacdoraSweeps.test.ts`, fixture `tuck-end-box-coffee-112043.json`).

- **Wide boxes on 350 g white (0.5 mm):** 2000 long, 200.5 high, at widths 200, 300, 400, 600, 800, 1000, 1500 and 2000. Size and creases equal on all eight. The cut reads 0.2 to 0.7 mm apart: Pacdora's own path at 2000 × 2000 × 200.5 computes to 27164.57 where ours is 27164.17 (our rounds are short straight pieces) and the browser's measure of a large arc runs over. The rows carry that tolerance and its reason.
- **N-flute (1 mm):** 2000 × 2000 × 200.5, 2000 × 600 × 200.5, 800 × 600 × 200.5, 800 × 300 × 200.5, 2001 × 300 × 200.5, 2001 × 1990 × 200.5 and 2001 × 1990 × 1990. Size and creases equal on all seven; the cut within the same measuring gap.
- **Size limit:** Pacdora keeps the inside at 2000 and the size typed is that plus the room its Info panel takes off: 2000.6 on 0.5 mm board, 2001 on 1 mm N-flute (length drawn at 2001; width and height shown as 2001 in their fields, not seen drawn). Ours: `dimensionLimits` (2000 + 1.2 boards, to 0.1 mm in paperboard and to the millimetre in flute), the same in the AI designer.
- **N-flute at its other thicknesses** (its range is 0.8 to 1 mm; 300 × 150 × 250 at 0.8, 0.9 and 1 mm, cut coordinates compared): 0.8 and 1 mm matched as they were. **Found and fixed at 0.9 mm:** Pacdora takes half a board to the tenth of a millimetre in one place and not in the next, so at an odd tenth the flap inset is 0.55 (0.5 at 0.8 and 1 mm) and the relief is 0.55 round cutting 0.15 (0.5 and 0.2). Ours now does the same on flute (`tuckEndHandleBoard`).
- One reading not understood: right after the material menu was used at 2001 × 1990 × 1990 on 1 mm the page showed cut 45186.57 and crease 36731.76, where the same size read earlier on N-flute gave 45190.23 and 36734.36 (which is ours). The next three sizes read on that board matched ours. It was not read a third time.
- 2001 × 150 × 250 on N-flute 1 mm: the page's cut total is 19848.27 and ours 19848.11. Pacdora's own path computes to 19848.12 (its radii 23, 8, 9.5, 0.5 and the thumb's half circle of 198 are ours); the 0.16 is the browser's measure of that half circle. The row carries its own allowance and this reason.
- Not checked: F-flute at other thicknesses; the limit on a third board.

## Other thicknesses (28 December 2026)

Custom white at 0.2 to 0.8 mm (120.6 × 60.6 × 200.6 and 300 × 150 × 250), custom corrugated at 0.8 to 1 mm, N-flute on small boxes (all in the sweep fixture).

- **Found and fixed:** wall 4 is 1 mm narrower from 0.6 mm and 0.5 up to 0.59; custom corrugated has its wider reliefs and insets at 1 mm only (and, since 29 December, at the size the page opens at only: last section).
- The material menu has no steps by size: N, F and custom corrugated are the only flutes on at 40 × 40 × 100, at the default size and at 400 × 300 (length and width).
- Known difference: from a length of 2.2 widths, on a board that is not a whole number of half millimetres, Pacdora's cut line leaves lock flap 3 out, because its own outline misses closing by 0.08 mm. The page still paints the flap; ours keeps it (24 readings under `knownDifferences`).
- A size edit changes the stock as on Pacdora: every custom paper to 200 g art paper, custom corrugated and F-flute (held at 1 mm here) to N-flute; every other stock stays. The rule is `fitStockToSize` in `resources/js/lib/three/materials.ts`, the readings are in `resources/js/fixtures/dielines/stock-after-resize.json` (28 December 2026), checked by `lib/three/materialMenuBySize.test.ts`.
- Custom kraft at 0.3, 0.5 and 0.7 mm and custom art paper at 0.2, 0.4 and 0.5 mm, default size: all match (in the sweep fixture, 28 December 2026).
- Not checked: F-flute under 1 mm. Custom kraft and custom art away from the default size: read since, see "Smallest sizes and other materials" at the end.

## Thicknesses in hundredths, uneven sizes and inches (29 December 2026)

Read at 120.6 × 60.6 × 200.6: custom white paperboard at 19 thicknesses from 0.23 to 0.78 mm and custom corrugated at 8 from 0.82 to 1; N-flute at 100 × 25 × 25 and 300 × 150 × 250; and 7.875 × 5.125 × 6.31 in (200.02 × 130.17 × 160.27). All rows are in the sweep fixture and match (size 0.02, creases 0.1, cut 0.15 mm).

- **Custom corrugated board of 1 mm: two drawings on Pacdora.** As picked, at any size, it has wider allowances (also read at 600 × 300 × 400, 30 December 2026). Once its thickness was typed it is N-flute's drawing, also when that is 1 mm again; a typed size turns the material field to N-flute. Ours remembers a typed thickness (`typedThickness`) and draws both; the four sizes once kept as known differences match.
- 100 × 25 × 25 in custom white of 0.23 and 0.27 mm: Pacdora's cut line leaves lock flap 3 out, the known difference above (now 26 readings, besides the four after a pick).
- Pacdora turns every typed inch into millimetres and rounds it to 0.01 mm (`toFixed(2)`) before drawing; its fields and labels then show the rounded size (7.8748 in for a typed 7.875). Ours does the same (`sizeToMm` in `geometry.ts`, `inchRounding.test.ts`).
- No page can be read at every size: sizes and thicknesses between the readings come from the rules.

## Smallest sizes and other materials (29 December 2026)

- Custom kraft at 0.2 to 0.8 mm (eight thicknesses) and custom art paper at 0.2 to 0.5 mm at 300 × 150 × 250 and 187.3 × 93.5 × 141, custom art at 60 × 40 × 52 too; 350 g art, 250 g kraft, 210 g and 400 g white at 60 × 40 × 52; F-flute (1 mm) at 60 × 40 × 52 and 300 × 150 × 250; 400 g white at 300 × 150 × 250, 120.6 × 60.6 × 1500, 20 × 20 × 1500 and 20 × 20 × 20: all match. All these rows are in the sweep fixture.
- **Found and fixed, very high narrow boxes:** the handle's width comes from `reach = 2L / 3 − 7 · roof / 60`. Where nothing is left of it (20 × 20 from H 400, 40 × 30 at 800 and 1500) Pacdora draws no handle slot and the tuck's corners are square; the thumb tab stays 3 mm wide. Read at 20 × 20 × 100, 200, 400, 800 and 1500 and 40 × 30 × 500, 800 and 1500.
- **Smallest size Pacdora's form takes:** 20 mm on each side, whatever the board. Our form now keeps the same smallest sizes (`formDimensionMin` in `lib/dieline/index.ts`, test `dimensionLimits.test.ts`). A saved design under them stays valid and is not changed.

## Print edge and sheet label away from the default (30 December 2026)

Read at 14 sizes on 350 g white (25 × 25 × 25 to 600 × 300 × 400) and at others on N-, F- and custom flute; the readings are in `resources/js/fixtures/dielines/print-edges/`, checked by `pacdoraPrintEdges.test.ts`. The print edge matches at all of them and is now drawn by the shared `lib/dieline/printEdge.ts`. **Found and fixed:** the sheet's width label starts at the glue flap's edge and leaves a wider roof tab out (415.5 beside a cut of 424.5 at 100 × 100 × 150); ours wrote the cut's extent.

## Details: limits and what stays (31 December 2026)

Read on the page at the default size on 350 g white, 43 rows with one number typed too low or too high at a time, each with the drawing (sheet, cut, crease, mostly
the print edge), and in two sittings of 23 steps over other sizes and boards (one of them without its sums). All of it is in `heldDetails.test.ts`; the limits are `tuckEndHandle112043Flaps`, what a number moves is
`tuckEndHandle112043Typed` (`styles/tuckEndHandle112043Profile.ts`).

| Field | Least | Most |
|---|---|---|
| Glue flap, GT | not read (a typed 0 was ignored; ours 8), 0 | W - 1.5, 45 |
| Lock, K3, MT, MR | round(W / 5), 10, 0, 0 | 29, 29 (12 with three notches), 20, lock / 2 |
| S1 | 0 | 2 |
| BR, MR1 | take nothing (MR1 at S1 0) | |
| RY | 0 | BR |
| Gable top, T, R, SD | round(0.75 W) but no more than the most, 0, 0, t | round(0.9 H), 15, round(roof / 2), 3 t |
| Thumb cut, Y, SP | 3, 3 (or half the width when that is less), round(roof / 10) | the tuck's outer edge, half the width, roof - SP1 - Y |
| Handle slot, SW, R1, SP1 | 1, 1, 0, SW | the tuck's outer edge, SP1, SW / 2, roof / 2 |
| Bleed | 3 on paper, 5 on flute | not read (ours 10) |

- **SP1** runs from the tuck crease to the far edge of the tuck's slot. The slots of the two roofs move with it (they are its mirror), the gussets are cut down to their foot, at
  roof + ridge - SP1 above the roof crease, and the roof's glue tab gets as wide as that makes it: 28 gives a sheet of 379.9, 17 one of 384.9. Read at 33.5, 28, 22.5 and 17, held at larger sizes too.
- **S1** is the number of notches past the first. The corners between the notches have the radius MR1, which is 0 with one notch and stays: S1 typed on the default box leaves them square. **GT** leans the foot of the roof's glue tab too. **Y** under half the width makes the thumb cut half an ellipse.
- **What stays:** untouched, all follow the size and the board. Once one number is typed all the others stay as they were shown, S1 too: at 420 x 60 x 300 there is still one notch, where
  an untouched box has four. They are held to the limits (roof and lock rise to their least at 250 x 200 x 150) and the next typed number holds them as shown then: a SP1 pushed
  down by a low roof stays down. Custom flute picked then is drawn as N-flute.
- **Bleed:** the bleed drawn is kept when another stock is picked and only raised to its least: white, N-flute, white again is drawn at 5.
- **Largest size:** 2001 long and wide, typed on N-flute, stays on 350 g white picked after it.

Boxes saved before this day with a typed SP1, SD, roof or BR, a slot lower than its corners' two radii, a thumb cut too wide for its roof, or a number outside these limits (a bleed under the stock's least, say) can be drawn otherwise than they were:
ours took SP1 from the roof crease, left the notch where it was and moved nothing with it. With any other single number typed, and with nothing typed, the drawing is the same to the last digit
(17 numbers at four sizes and boards, old code against new).

Open: at 2001 x 2001 x 200.6 the page measures the bleed line as 26088.84 on N-flute and 26080.42 on 350 g white; ours is 1.86 and 1.88 mm longer. The cut there is 0.46 mm longer than
the page's measure of it, sheet and creases are equal. The corners have radii of 100 mm there, ten times the largest compared before; whether it is the page's measure of long rounds (known for the thumb cut) or our
print edge was not settled.

Not checked:

- The limits at other sizes: 29 for the lock and K3, 10 and 12 for K3, 2 for S1 and the thumb cut's most were read at the default size only. Ours take W / 2 - 1 for the 29, and a notch's width where that is less.
- Where the slit under the thumb cut goes once SP or Y is typed (the sums do not show it). Ours goes with the cut, as on the untouched box.
- What a number typed on custom flute, as picked, does; the height of 2001 (the tool hid its label).
- In inches the Details tab was not read.

- Not checked (31 December 2026): which way an exact half of a hundredth of a millimetre goes when a size is typed in inches (8.125 in is 206.375 mm). The page took it down on every box where it was read; here it was not read, and ours still rounds as before (`HALF_INCHES_DOWN` in `lib/dieline/geometry.ts`).
