# Flip Covers — Pacdora 151070

- Local style: `flip-cover-151070` (`resources/js/lib/dieline/styles/flip-cover.ts`, warps `reference/flip-cover-151070.json`)
- Pacdora reference: https://www.pacdora.com/dielines-detail/custom-dimensions-flip-top-boxes-flip-covers-dieline-151070
- Units mm, size mode **Manufacture dimensions**, L × W × H = 302 × 205.5 × 52, default stock E-flute 1.5 mm
- Fixture (DXF downloaded from Pacdora at the default stock, 2026-12-20):
  `resources/js/fixtures/dielines/flip-covers-151070-302x205.5x52-e-flute-1.5mm-reference.dxf`
- Materials offered: White Paperboard, Kraft Paperboard, Art Paper, Corrugated Board. Corrugated: N, F, E, B, C, BE, A-flute and "Custom corrugated board" (0.8–5 mm) are selectable; BB and the heavier double/triple walls are greyed out. The original custom-board readings below were followed by a separate named-stock check on 21 December.

## Problem

Widths already followed the board (side walls D − t). Heights did not: the front rim (5 mm), the lid (W − 6.5) and the inner front wall were fixed at their 1.5 mm values.

## Measured thickness behaviour

Custom corrugated board, read from the on-screen SVG (mm from the cut outline's top left). Upright creases are `20, a, 72, b, c, d`; level creases `26, h1 … h6`.

| t | sheet W × H | a | b | c | d | h1 | h2 | h3 | h4 | h5 | h6 | rim (h6 − h5) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 0.8 | 444.4 × 593.7 | 71.2 | 372.4 | 373.2 | 424.4 | 228.7 | 280.7 | 485.4 | 486.2 | 538.2 | 540.2 | 2 |
| 1.0 | 444 × 593.5 | 71 | 372 | 373 | 424 | 227.5 | 279.5 | 484 | 485 | 537 | 540 | 3 |
| 1.2 | 443.6 × 593.3 | 70.8 | 371.6 | 372.8 | 423.6 | 226.8 | 278.8 | 483.1 | 484.3 | 536.3 | 539.8 | 3.5 |
| 1.4 | 443.2 × 593.1 | 70.6 | 371.2 | 372.6 | 423.2 | 226.1 | 278.1 | 482.2 | 483.6 | 535.6 | 539.6 | 4 |
| 1.5 | 443 × 593 | 70.5 | 371 | 372.5 | 423 | 225 | 277 | 481 | 482.5 | 534.5 | 539.5 | 5 |
| 1.8 | 442.4 × 593.2 | 70.2 | 370.4 | 372.2 | 422.4 | 224.7 | 276.7 | 480.4 | 482.2 | 534.2 | 539.2 | 5 |
| 2.0 | 442 × 593 | 70 | 370 | 372 | 422 | 224.5 | 276.5 | 480 | 482 | 534 | 539 | 5 |
| 2.2 | 441.6 × 592.8 | 69.8 | 369.6 | 371.8 | 421.6 | 222.8 | 274.8 | 478.1 | 480.3 | 532.3 | 538.8 | 6.5 |
| 2.5 | 441 × 592.5 | 69.5 | 369 | 371.5 | 421 | 220 | 272 | 475 | 477.5 | 529.5 | 538.5 | 9 |
| 3.0 | 440 × 592 | 69 | 368 | 371 | 420 | 219.5 | 271.5 | 474 | 477 | 529 | 538 | 9 |
| 4.0 | 438 × 591 | 68 | 366 | 370 | 418 | 215.5 | 267.5 | 469 | 473 | 525 | 537 | 12 |
| 5.0 | 436 × 590 | 67 | 364 | 369 | 416 | 211.5 | 263.5 | 464 | 469 | 521 | 536 | 15 |

(A second read at 4 mm returned the 5 mm sheet because the redraw had not finished; that row was dropped, the 4 mm row above is from the first sweep.)

Fixed: base 302 × 205.5, back and front walls 52, tuck 26, dust flaps 20, lid crease x = 72.

Moves with t:

- side walls `D − t`, lid `L − 2t` wide (already so locally);
- front rim: the stepped column above (2, 3, 3.5, 4, 5, 5, 5, 6.5, 9, 9, 12, 15); no closed formula was found, so the table is kept and interpolated. The lock slots are as deep as the rim (2 mm at 0.8, 9 mm at 3);
- lid length `W − rim − t`;
- inner front wall with its tabs `D + 1.5` up to 1.5 mm, `D + 2` from 1.8 mm;
- the side walls' front corner flaps reach the foot of the sheet (`2D + rim + inner extra + t`) and the walls' chamfer starts `rim + t` behind the front crease.

## Fix

`flipCoverRim(t)` (the measured table) drives the rim, slot depth, lid length, corner flap length and wall chamfer in `generateFlipCover` unless the user set those sizes by hand; the inner wall gains 0.5 mm over 1.5 mm board. The 1.5 mm sheet is unchanged.

## Named stocks and regression status on 21 December 2026

The fresh `custom-dimensions-flip-top-flip-covers` catalogue entry at base commit `448676c` uses 302 × 205.5 × 52 mm in Manufacture mode with default flaps. The [named stock table](../../resources/js/lib/dieline/materialReferences.test.ts) records the rendered Pacdora SVG readings. The [sheet register](../pacdora-sheets-2026-12-21.csv) uses the material slugs and calipers in millimetres. The custom-board observations above and the named grades are separate comparisons.

- **Measured sheet and selected geometry**. The 17 named stocks cover Art 200 and 350, Kraft 190, 250 and 350, White 210, 250, 300, 350 and 400, and N, F, E, B, C, BE and A flutes. The tests compare sheet width and height, first lid crease, rim, slot depth and selected tab shoulder and taper points. The earlier 12 custom calipers have separate checks for six upright and seven horizontal crease levels, with slot rectangles at 0.8 and 3 mm. Crease levels alone cannot establish endpoint clearance.
- **Local fold checks**. The original 57 cases in [flipCoverReference.test.ts](../../resources/js/lib/dieline/flipCoverReference.test.ts) passed, including one for each named stock. The new cases check finite transforms at 0%, 50% and 100%, the heights of the inner front wall and four side returns, two 60 mm slots with a 60 mm gap, and alignment of the closed inner wall with the rear slot edge. The 0.001 mm height allowance accounts for the local coordinate grid. On fresh measured selections the dust flaps close horizontally below the lid. The front wings close between the front walls. The E demo confirms all 14 moving panel directions. Other grades share this motion without independent demo comparisons. The fold model represents surfaces with zero thickness, so these checks cannot establish physical clearance or tab insertion.
- **Fresh catalogue drawings**. The [score measurements](../../resources/js/lib/dieline/flipCoverScores.test.ts) compare all 16 segments per grade as undirected lines at four decimal places. They include the three runs between the slots. Two rounded cut joins per grade are checked within 0.001 mm for the sampled vertex grid. The dust hinge ends one rim depth behind the front wing. The paper setback uses 0.05 mm steps and the rim inset uses 0.1 mm steps. B, C/BE and A have 2, 2.5 and 3 mm reliefs and rim insets. On C/BE and A, the long wings stop 1 and 5 mm short of the tongues. The complete cut sets the sheet height. The original E DXF has duplicate slot edges, so the new drawing emits each once.
- **Scope**. The measured profile requires the catalogue marker, the measured size, a listed caliper and default structural flaps. Bleed can be changed independently. E retains the DXF geometry. At intermediate calipers such as 2.2 and 2.5 mm, the earlier 1 and 1.5 mm inset observations are still outside this named-grade comparison.
- **Unverified**. Interpolated calipers, other input sizes and full matched-view 3D fit still need same-setting references.

## Signed-in material exports on 21 December 2026

The baseline was `448676c` plus the current working tree. In the linked editor we selected all 17 enabled named grades separately, then set Custom White and Kraft to 0.8 mm, Art to 0.5 mm and corrugated to 1.5 mm. All 21 cases used the Manufacture inputs above, default flaps and 5 mm bleed. [Recorded profiles](../../resources/js/lib/dieline/reference/flip-covers-151070-editor.json) are keyed by local stock. The displayed stock and recalculated sheet dimensions were checked after each change. The editor paints the two slot outlines twice. Identical path strings were collapsed to avoid duplicate knife operations.

The Art, N and F outlines and scores initially agreed, but circular offset corners on the print margin differed by up to 0.04735 mm. The measured corners comprise two quadratic segments. The calibrated margin applies only to the recorded stock, dimensions, thickness and 5 mm bleed. The original E-flute native DXF remains the source for E. Custom 0.8 mm White and Kraft use a 2 mm rim with 3 mm relief.

[Export tests](../../resources/js/lib/dieline/flipCoversSvgOverlay.test.ts) sample the editor curves independently and compare the emitted DXF in both directions. All 21 cuts including both 60 mm slots, 336 crease segments and 21 bleed contours passed at 0.02 mm. Maximum sampled differences were 0.005366 mm on cuts, at most 0.000001 mm on creases and 0.001576 mm on bleed. The local open, halfway and closed tests check the positions of wings, dust flaps and front wall for all 21 cases. The public E-flute demo supplies only the closed pose. All 14 moving panel normals agree within 0.8°. The remaining views, clearances, printed surfaces and exposed flute edges need visual verification.

## Fold sequence observed in Chrome

The same E-flute Manufacture preset was viewed on 21 December in the front and rotated views. The initial local preview closed its lid by 75% and showed the front returns outside the tray at 50%. A new catalogue selection now uses the observed sequence. The phase boundaries below are estimates from slider checkpoints, with smooth interpolation between them.

| Pacdora slider | Observation |
| --- | --- |
| 0% and 15% | Flat sheet, then the four corner returns rise before the side walls. |
| 25% and 33% | Side walls turn in, then the front and back begin rising. |
| 43%, 47% and 50% | Front wall is upright, the narrow rim turns and the inner wall comes level. |
| 55% and 58% | Inner wall nests behind the front wall. |
| 61%, 66% and 71% | Side dust flaps turn inward while the lid remains upright. |
| 74%, 79% and 85% | Tuck flap turns before the lid. |
| 89%, 94% and 100% | Lid closes over the tray. |

The local sequence tests check parent-relative panel normals on all 21 grades. The E-flute timing is reused for the other fresh material selections of this profile. Their timing is unverified externally. Saved settings without the new sequence marker keep their previous motion. Camera framing follows the folding bounds and retains the user's zoom ratio. Flat sheet measurements and the closed pose are unchanged.

The rebuilt Chrome preview at 0%, 25%, 50%, 75%, 95% and 100% showed the full open outline, front tabs inside the wall at halfway, the upright lid at 75%, and the final closed lid. The live Pacdora and local previews differ in texture, lighting, visible edge lines and camera framing. This is an observed fold-order correction, not a complete visual sign-off.

## Local tuck insertion check

The [motion regression](../../resources/js/lib/dieline/flipCoverMotion.test.ts) uses the 21 signed-in Manufacture drawings above. It samples 501 positions from flat to closed, including motion between frames, with 0.025 mm plane tolerance and 0.1 mm edge margin. Before the correction, the tuck crossed the rim or front panels near 98–99% on 17 of 21 stocks. The usual 1% step and 0.5 mm plane tolerance missed those contacts.

The lid hinge travels on an arc. As it approaches the front, the tuck turns a little past square to enter behind the inner wall. Half of the lid’s remaining angle points the tuck at its seated crease position. A greater turn would catch the side dust flaps. The simulation reserves one fifth of the board gap for clearance. On thin papers the front wall yields temporarily and its rim counter-rotates to stay level. The largest local wall movement was 0.253 mm or less on Art 200. The seven phases, captured 2D geometry and transforms at 0%, 25%, 50%, 75%, 95% and 100% are unchanged. The guide only runs on the measured catalogue sequence.

All 21 stock samples passed the local sweep after the correction. These are panel mid-surfaces. The test does not certify board compression, lock tongue insertion, interpolated calipers, other sizes or identical Pacdora rendering. The clearance and flex model are local choices.

The generic 120 × 80 × 40 mm, 0.4 mm test drawing is a separate local case. Its short return leaves no inner wall below the rim. Where this happens the front and rim wait for the side wings to turn through 90° before rising. Their flat, halfway and shut positions are unchanged. This timing fix leaves the original drawing intact and supplies no Pacdora measurement for that size.
