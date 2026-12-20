# Flip Covers — Pacdora 151070

- Local style: `flip-cover-151070` (`resources/js/lib/dieline/styles/flip-cover.ts`, warps `reference/flip-cover-151070.json`)
- Pacdora reference: https://www.pacdora.com/dielines-detail/custom-dimensions-flip-top-boxes-flip-covers-dieline-151070
- Units mm, size mode **Manufacture dimensions**, L × W × H = 302 × 205.5 × 52, default stock E-flute 1.5 mm
- Fixture (DXF downloaded from Pacdora at the default stock, 2026-12-20):
  `resources/js/fixtures/dielines/flip-covers-151070-302x205.5x52-e-flute-1.5mm-reference.dxf`
- Materials offered: White Paperboard, Kraft Paperboard, Art Paper, Corrugated Board. Corrugated: N, F, E, B, C, BE, A-flute and "Custom corrugated board" (0.8–5 mm) are selectable; BB and the heavier double/triple walls are greyed out. Paperboard stocks were not opened for this box.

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

## Status (per docs/pacdora-parity.md)

- **Verified match**: sheet size and every crease position (6 upright, 7 level) at the 12 calipers above; slot rectangles at 0.8 and 3 mm. Tests: `flipCoverReference.test.ts` ("follows the board thickness as Pacdora 151070 does").
- **Verified mismatch (not fixed)**, from the crease ends and the cut path at 0.8, 1.5 and 3 mm:
  - crease-end reliefs: Pacdora's small rounds and crease gaps are `e = t` up to 1.5 mm, 1.5 mm to 2.5 mm, 2 mm at 3 mm, 3 mm at 5 mm; over 1.5 mm the back/base crease and the side wall creases stop `t − e` short. Locally these stay tied to `foldOffset`/`dustRadius`.
  - the rim's inner crease inset (0.8…2 mm = t, 1.0 at 2.2, 1.5 at 2.5, 2 at 3, 3 at 5);
  - the inner wall's lock tabs (depth 3 / 3.75 / 6.5 mm and taper 0.75 / 1.5 / 3 mm at 0.8 / 1.5 / 3 mm; locally scaled from the 1.5 mm sheet).
- **Unverified**: rim between the measured calipers (interpolated), below 0.8 mm (2.5t assumed) and above 5 mm (3t assumed); other box sizes; paperboard stocks.
- 4 tests in `flipCoverReference.test.ts` failed before this change and still fail (same four, same messages).
