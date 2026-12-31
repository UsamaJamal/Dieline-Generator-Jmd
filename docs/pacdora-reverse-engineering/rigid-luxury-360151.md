# Custom dimensions luxury box rigid box dieline 360151

[Pacdora template 360151](https://www.pacdora.com/dielines-detail/custom-dimensions-luxury-box-rigid-box-dieline-360151)
maps to product `luxury-rigid-box-360151`, style `rigid-luxury-360151`, a new generator
([rigid-luxury-360151.ts](../../resources/js/lib/dieline/styles/rigid-luxury-360151.ts)).
It is a rigid box of nine loose pieces: a cover of one board strip that shuts round an
interior box of loose wall boards, with an interior support board inside; each of the
three has its hard board, the paper inside it and the paper outside it.

Default: Manufacture dimensions 111.6 × 107.6 × 107.6 mm, 2 mm board. L × W × H is the
cover outside (Pacdora's outer size is 0.3 mm more each way). Pacdora takes boards from
0.5 to 3 mm at that size and up to 5 mm on longer boxes (see the last section).

## Reference

All readings are of 23 December 2026 and are kept untouched in
`resources/js/fixtures/dielines/`:

| File | What it is |
| --- | --- |
| `luxury-rigid-box-360151-<L>x<W>x<H>-rigid-2mm-reference.dxf` | Pacdora's DXF export at 111.6×107.6×107.6, 140.6×107.6×107.6, 140.6×130.6×107.6, 140.6×130.6×80.6 and 90.6×100.6×120.6, all in 2 mm board. 259 entities each (96 cut lines, 4 cut arcs, 109 folds, 50 bleeds), the nine pieces stacked up the sheet: support inside paper (13), support outside paper (30), interior box inside paper (29), interior box outside paper (70), cover inside paper (23), cover outside paper (56), support board (6), interior box boards (19), cover board (13). |
| `luxury-rigid-box-360151-pacdora-info.json` | The editor at the default size in 0.5, 1, 1.5, 2 and 3 mm board: the Info panel's inner and outer size, each piece's cut size, and each piece's own drawing (cut, creases, bleed, size arrows). |

After the first formulas were written from those two, the lead read five more drawings on
Pacdora (`luxury-rigid-box-360151-pacdora-sizes.json`: 160 × 120 × 60 in 1.3, 2 and 2.6 mm,
260 × 190 × 150 in 3 mm, 75 × 65 × 45 in 0.8 mm); five rules were corrected from them (see
the lead's readings below). Pacdora's 3D view was looked at on 25 December 2026 (see the 3D section at the end). The
pieces lie apart on Pacdora's sheet, and in another order than on its canvas, so each piece
is compared on its own, from its own cut corner; the whole sheet is not compared at once.

**The fourth piece's name is "Interior support board".** It was first inferred as "Hard board
paper of interior support board"; on 25 December 2026 it was read over the piece on Pacdora's
page, and the info file, the generator and the sheet now carry Pacdora's own name.

## Construction rules

t is the board's thickness. e = t + 0.5 is the strip of outside paper over a board's edge,
e′ = t − 0.3 the narrower strip on the interior box's back wall and front halves. Inside
papers are 3 mm short of their board at each edge. Every bleed is the cut outline grown
3 mm with sharp corners; boards have none. Lengths in mm.

| # | Piece (Pacdora's name) | Part key | Rule |
| --- | --- | --- | --- |
| 1 | Hard board paper of interior box | `base-board` | Five loose boards side by side, cut apart: back wall (L − 6 − 2t) × h, two side walls (W − 1 − 4t) × h, and the front wall's two halves, each (L/2 − 3 − t) × h/2, one over the other; h = H − 1 − 2t. A round hole of radius 6 in each half: on boxes up to 140.6 long its centre is 16 below the half's top and 16 from the end that meets the other half; on the longer boxes read (160, 260) 20 below the top and max(20, a quarter of the half's length) from that end. The step is put at L ≥ 150 (not read between 140.6 and 160). No crease. |
| 2 | Inside - Wrapping paper of interior box | `liner` | Front half, side wall, back wall, side wall, front half along one strip, h − 6 high; a corner g = √((2t + 1)² − t²) − t − 0.65 between each two, creased at its two edges and its middle (12 creases). Over the front halves the paper is only h/2 − 6 high (measured from the foot); the step is 3 mm inside each side wall. |
| 3 | Outside - Wrapping paper of interior box | `base` | The same five walls along one strip, 2t + 1 between each two (creased at t + 0.5 from the front half's side above the front halves). Above and below: edge strip e and turn-in 20; over the back wall strip e′ and turn-in 20.8. The front halves stand in the lower half; over their tops and round their ends strip e′ and turn-in min(15.8, h/4 + 0.5 − e′). Every slanted cut is at 45° through a wall's corner; two slits at 45° from the side walls' corners at the front halves' top. Overall (2L + 2W + 21 − 2t) × (H + 40) while the end turn-in is 15.8. 36 creases. |
| 4 | Interior support board | `support-board` | (L − 6 − 3t) wide; a flap f = min(H, L) / 2 above one crease, a floor W − 2 − 6t below it. |
| 5 | Inside - Wrapping paper of interior support board | `support-liner` | The board less 3 mm at each edge; three marks 0.0001 long at the left edge, at the fold and 0.25 + √2·t either side of it. |
| 6 | Outside - Wrapping paper of interior support board | `support` | The board with edge strip e and turn-in T = min(20, f / 2) all round (f the flap), each corner cut off at 45° across both (2T + e each way). 13 creases. |
| 7 | Hard board paper of cover box | `lid-board` | L wide; down the strip: front flap 0.75H − t, top W, back H, bottom W, front lip H/4, four creases across. Two cuts 0.25 + √2·t long, as far either side of the middle of the flap as the holes are from the halves' meeting ends (16, or max(20, a quarter of a front half)), starting 5.75 − t/2 less than the holes' depth from its edge (10.25 + t/2, or 14.25 + t/2 on the longer boxes). Pacdora's outline has a point at L/4 and 3L/4 along the flap's edge. |
| 8 | Inside - Wrapping paper of cover box | `lid-liner` | The board less 3 mm at each edge; at each of the four folds three marks 0.0001 long at the left edge: at the fold and t + 0.8 either side. Two points along its flap edge at (L/4)·(1 − 9 / (0.75H − 3t)) from each corner (the edge is straight; only the points' place is a fit). |
| 9 | Outside - Wrapping paper of cover box | `lid` | The board with edge strip e all round; turn-in S = min(20, W/4) at the sides, min(15, H/4 − t) over the flap's edge (min(20, H/4 − t) on the longer boxes: 20 read at 260 long), min(20, H/4 − t) over the lip's edge. End turn-ins cut at 45° from the board's corners; the side turn-ins' four ends slant in at 10° (S·tan 10°). 28 creases. |

Info panel: inner (L − 6 − 2t) × (W − 3t) × (H − 3t); outer (L + 0.3) × (W + 0.3) × (H + 0.3).
The inner formula is read at the default size only (five boards).

Each rule is a named constant in the generator with the readings that fix it.

### Size labels

Pacdora writes three sizes on its canvas, all on the cover's board (the seventh piece), and
so does the editor (`pickBasicDimensions`): L across the top panel a quarter of the way
down it; H down the back panel at two thirds of the length; W down the bottom panel at
three quarters of the length. The numbers are written in one size that fits inside the
board's width.

### Ours, not Pacdora's

- How the nine pieces are set out on our sheet (four rows: board and inside paper of the
  interior box; its outside paper; the support board's three; the cover's three). The names
  are over the pieces in Pacdora's order.
- The two round holes are drawn as 128 straight pieces each (0.002 mm off the arc).
- 3D: see the 3D section at the end. How the loose walls sit at the corners is read from the
  pieces' sizes, not seen.

## Results

| Check | Reference | Result | Label |
| --- | --- | --- | --- |
| Cut, crease and bleed of each of the 9 pieces, 5 sizes at 2 mm (`compareDielineDxf`, 0.02 mm, piece by piece, both ways) | 5 DXF exports | Every layer "sampled match"; largest gap under 0.003 mm on the interior box boards' cut (our round holes), under 0.0002 mm on every other layer and piece | verified match |
| Cut, crease and bleed of each of the 9 pieces at 0.5, 1, 1.5, 2 and 3 mm, default size, Pacdora's lines on ours and ours on Pacdora's | editor drawings | The same bounds: under 0.003 mm (holes), under 0.0002 mm elsewhere | verified match |
| Each piece's cut size at the five thicknesses | Info panel | Equal to the hundredth | verified match |
| Inner and outer size at the five thicknesses | Info panel | Equal | verified match at the default size |
| Walls, corners, edge strips, turn-ins, flap, floor, faces, slits, holes, slants, marks | measured on the DXFs (5 sizes) and on the drawings (5 thicknesses) | Equal to the rules written out in the test and to ours | verified match at those sizes and boards |
| Piece count and order | editor | 9, in Pacdora's order | verified match |
| Piece names | editor (info file) | Eight as read; the fourth read later | verified match |
| Three size labels: text, arrow ends, arrow place, at the five thicknesses | editor drawings | Equal: `111.6 mm`, `107.6 mm`, `107.6 mm` | verified match |
| Thickness limits | editor's "Custom thickness" range at 72 sizes | The same top at every one (`luxury360151BoardTop`) | verified match |
| Five more drawings (160 × 120 × 60 in 1.3, 2, 2.6 mm; 260 × 190 × 150 in 3 mm; 75 × 65 × 45 in 0.8 mm): size, cuts and creases of each piece, both ways, 0.02 mm | lead's readings of Pacdora's drawing | 44 of 45 pieces equal; the interior box's boards at 75 × 65 × 45 differ in the size number only (43.2 against the page's 42.4: the hole Pacdora draws past the board) | verified match for 44; **known difference** for one |
| Any other size or board | sweep fixture, 132 readings | Drawn by the same rules | verified match for the readings; between them the rules |
| 3D: cover round the interior box, shut size L + 0.3 × W + 0.3 × H + 0.3; stages as in the 3D section at the end | Info panel's outer size; Pacdora's 3D view at 0, 12, 25, 37, 45, 78 and 100 % of its slider, by eye | Shut size equals the outer size (tested at the five boards and five sizes); the stages are the same by eye | shut size **verified match**; stages **same by eye**, angles not measured |

Controls: against the default DXF, a box 0.1 mm longer, wider or higher, or in 2.1 mm
board, fails on all nine pieces; the default box fails all nine pieces of the 140.6 × 130.6 × 80.6 export.

Tests: [rigidLuxury360151.test.ts](../../resources/js/lib/dieline/rigidLuxury360151.test.ts).

## The lead's readings (24 December 2026)

The first formulas matched the five DXFs and five boards and failed 22 of 45 pieces on the
lead's five other drawings. Corrected by rule from all fifteen readings together:

1. **Interior box outside paper**: the front halves' end turn-in is min(15.8, h/4 + 0.5 − e′) (it was a fixed 15.8).
2. **Support outside paper**: turn-in min(20, f/2) (was 20).
3. **Cover outside paper**: side turn-in min(20, W/4); flap-edge turn-in also held to H/4 − t, and 20 on the long box (was 20 / 15 fixed).
4. **Holes and the cover's two cuts**: 20 down and max(20, a quarter of a front half) across on the 160 and 260 long boxes (were 16 / 16 everywhere).
5. Confirmed as written: the lip turn-in min(20, H/4 − t), the top and foot turn-ins of 20 / 20.8 on low walls, the rules by board at 0.8, 1.3, 2.6 mm, the inside papers, the support board, the holes running past a low front half (Pacdora draws them so).

[rigidLuxury360151Sizes.test.ts](../../resources/js/lib/dieline/rigidLuxury360151Sizes.test.ts): 44 of 45 pieces pass.
**One does not**: the interior box's boards at 75 × 65 × 45 in 0.8 mm. Pacdora's page gives the piece as 222.7 × 42.4,
and its own drawing has the second hole's arc down to y = 43.2 (centre 37.2, radius 6), 0.8 mm past the board. Ours
draws the same arc, so our cut is 43.2 high and the test's size check (42.4) fails; cutting the hole off at the board
would fail the same test's cut check by 0.8 mm. **Known difference in the size number only; the lines are Pacdora's.**

## Hold-out list: rules the readings still cannot pin

| # | Rule | What fixes it today | Read on Pacdora | Candidates and what they predict |
| --- | --- | --- | --- | --- |
| 1 | Where the holes (and the cover's cuts) step from 16 to 20 | 16 at L 75, 90.6, 111.6, 140.6; 20 at 160 and 260 | default W and H with L = 145, 150, 155: the hole's centre on the 1st piece | (a) step at L ≥ 150 → 16, 20, 20 down; (b) at 160 → 16, 16, 16; a step on W, H or the board is excluded by the readings |
| 2 | Holes across on long boxes | 20 at 160 (three boards), 31 at 260 in 3 mm | 260 × 190 × 150 in 2 mm | (a) max(20, front half / 4) → 31.25; (b) max(20, (L − 12) / 8) → 31 |
| 3 | Cover paper's flap-edge turn-in: where 15 becomes 20 | 15 up to L 140.6, 20 at 260; hidden by H/4 − t at 160 × 120 × 60 | 180 × 150 × 120 in 2 mm: height of the 9th piece | (a) with the holes' step (L ≥ 150) → 20, piece 583 high; (b) at L ≥ 200, as on 366012 → 15, 578 |
| 4 | Support paper's turn-in | 20, 15 (flap 30), 11.25 (flap 22.5): every reading has H ≤ L or a flap over 40 | a box higher than long and under 80 long, e.g. 70 × 65 × 100 in 1 mm: the 6th piece | (a) min(20, f/2), f = min(H, L)/2 → 17.5, piece 99 wide; (b) min(20, H/4) → 20, 104 wide |
| 5 | Support board's flap | as before: min(H, L)/2 fits all 15 readings; only one (90.6 × 100.6 × 120.6, 2 mm) has H > L | 90.6 × 100.6 × 120.6 in 1 mm: height of the 4th piece | (a) min(H, L)/2 → 137.9; (b) min(H/2, (L − 6 − 2t)/2 + 5) → 138.9; (c) min(H/2, (L − 6 − 3t)/2 + 6) → 139.4 |
| 6 | Interior box paper's top and foot turn-ins (20, 20.8) | fixed at walls from 42.4 to 143 high | a box under 40 high | (a) fixed → piece H + 40 high |
| 7 | Inner size by size | Info panel at the default size only | Info at 160 × 120 × 60 in 1 mm | 152 × 117 × 57; outer 160.3 × 120.3 × 60.3 |
| 8 | Cover inside paper's two edge points | a fit; passes all 15 readings | any | harmless: the edge is a straight line |

## Unverified

- Everything in the hold-out list.
- **Lowest and highest sizes** Pacdora accepts: read since (last sections).
- **The fourth piece's name**: read on Pacdora's page since ("Interior support board").
- **3D**: compared with Pacdora's view by eye since (sections at the end); written before that: fairly sure: the cover's five faces and their
  hinge lines (they are the cover board's four creases; the seam near the foot of the front
  is where the flap meets the lip, a board apart). Unsure: that the lip is what drops
  forward when open (the description's "front wall"); where the support board's flap
  stands (drawn behind the front halves; it could stand at the back wall); how the loose
  walls meet at the corners (the 2t + 1 of paper between two walls suggests the interior
  box folds flat; it is drawn standing only); the side walls leaning out half way are not
  drawn; the inside papers are not shown.
- **Saved designs**: none exist for this new product; nothing was migrated. The migration
  `2026_12_23_100900_add_luxury_rigid_box_360151.php` was written and not run by its author.

## Settled by the lead on Pacdora (24 December 2026, second reading)

Eight more boxes read on Pacdora's drawing (every piece's cut extent and the two holes), in
`luxury-rigid-box-360151-pacdora-sizes.json` under `probes` and held by `rigidLuxury360151Sizes.test.ts`.

- Hold-out 1: the holes step from 16 to 20 at a length of 150 (16 at 145; 20 at 150 and 155).
- Hold-out 2: on those boxes the holes are `max(20, (L − 12) / 8)` from the halves' meeting ends: 31 at 260 long in
  2 mm and in 3 mm (a quarter of the front half would be 31.25 in 2 mm).
- Hold-out 3: the cover paper's flap-edge turn-in is 20 at 180 × 150 × 120 (ninth piece 225 × 583).
- Hold-outs 4 and 5: the support paper's turn-in and the support flap are as drawn (70 × 65 × 120 and
  90.6 × 100.6 × 120.6 match).
- New: the cover paper's side turn-in and its turn-in at the lip are never over a quarter of the length:
  `min(20, W / 4, L / 4)` and `min(20, lip − t, L / 4)`: 17.5 at the lip at 70 long, 13 at both at 52 long. The
  flap-edge turn-in stays 15 there. Pacdora does not draw a length under 52 on 1 mm board (50 typed, 52 drawn); our form now stops there too.

## Range sweep (24 December 2026)

The box was read on Pacdora's own drawing at 39 sizes (L 52 to 300, W 53 to 269, H 28 to 280) on boards of 1 mm (26 sizes), 2 mm (9) and 0.5 mm (4): for each of the nine pieces the cut's extent and the summed lengths of its cut and crease lines. The readings are in `resources/js/fixtures/dielines/sweeps/luxury-rigid-box-360151.json`, checked by `resources/js/lib/dieline/pacdoraSweeps.test.ts`. 39 of 39 match; no rule was changed.

Pacdora lowers the board by itself on small sizes (to 1 mm at a length of 56, to 0.5 mm at a height of 28 with a width of 250): each reading's board is the page's own field.

Pacdora takes no smaller length, width or height than these on 1 mm board (last section).

## 3D compared with Pacdora (25 December 2026)

Pacdora's own 3D view (its preview enlarged; slider at 0, 12, 25, 37, 45, 78 and 100 %; turned to the front, the side and
from above) and the local 3D in the editor were looked at side by side, by eye. The first local model, built from a
description, differed in two things and was rebuilt (`luxury360151Assembly` in `resources/js/lib/three/assembly.ts`):
the support board's flap stood behind the front halves (Pacdora: at the back), and fully open only the top was thrown
back (Pacdora: the whole cover lies flat and the interior box stands in front of it).

| Pacdora's slider | Pacdora | Local, after the change | Result |
| --- | --- | --- | --- |
| 100 % | a block with one line across the front near the foot (the cover's lip under its front flap) | the same | same by eye |
| about 78 % | the top lifting about the top edge of the back, its front flap hanging from it; inside, the back wall, the two side walls to the front, the front wall half high above the lip; the support board's floor on the bottom, its flap standing half high at the back, a few millimetres in front of the back wall | the same; the flap 3 mm from the back wall (the floor midway between the back wall and the front halves) | same by eye |
| about 45 % | the top and its flap straight up from the back; the box made up | the same at 42 % and above | same by eye |
| 37, 25, 12 % | the back and the lip lying down, the top and flap in line with the back; the interior box coming out over the lip, tipped | the same; the box lifted over the lip and tipped up to 25°, front up | **differed**; changed on 28 December, see below |
| 0 % | the cover one flat strip (lip, bottom, back, top, flap); the support board on the bottom, its flap leaning forward over its floor at about 45°; the interior box, made up, standing in front of the cover, its back wall at about the front edge of the bottom | the same; the flap at 45°, the box its own depth (W) forward, upright | **differed**: Pacdora's box lies on its front; changed on 28 December, see below |

Not compared: exact angles at each step, the speed, the paper's texture and the board's thickness in 3D; Pacdora draws
the inside papers (their outlines show on the floor), the local model does not; Pacdora's line between the two front
halves is not visible at this size, the local one is. While opening, the local camera moves back to keep the flat cover
in the picture (`follow` in `Preview3D.tsx`).

### The interior box tips over (28 December 2026)

Everything below is by eye, from Pacdora's 3D view (preview enlarged) and ours at the same size and slider place, looked at one after the other: 111.6 × 107.6 × 107.6 and 260 × 190 × 150, 2 mm. Ours used to lift the box, tip it back by up to 25° and stand it upright in front of the cover.

| Slider | Pacdora | Local, after the change | Result |
| --- | --- | --- | --- |
| Closed | shut box | the same | same by eye, both sizes |
| 75 % (default size) | top about half way down, flap half straightened | 45° and 45° | same by eye |
| Half | top and flap straight up from the back; box made up | the same (it used to lean 12° forward already) | same by eye |
| 25 % | the box tipped forward with the lip, about 35° | 36° | same by eye, both sizes |
| 12 % (default size) | tipped about 55 to 60° | 64° | same by eye |
| Open | cover flat, the box lying on its front, back wall on top; support flap about 45° | the same | same by eye, both sizes |

As the back wall tips over the support flap, ours leans the flap a few degrees faster than evenly so that the two do not cross (tested); on Pacdora that was not looked at closely. Pacdora's angles are judged from the picture.

## Largest sizes (25 December 2026)

Pacdora's form keeps the length at 2004 mm and the width and height at 2006 (20000 typed; read off the labels). Ours now does the same (`PACDORA_DIMENSION_MAX` in `lib/dieline/index.ts`; it was 1200 each). Eight readings in 2 mm board (9 pieces each), in the fixture, all matching: 2004 × 108 × 108, 2004 × 1999, 2000 and 2006 × 108, 2004 × 2000 × 2000 and × 2006, 300 × 2000 × 2006 and 300 × 300 × 2006. Not checked: other boards at these sizes.

## Second board and other thicknesses (25 December 2026)

- The limit moves with the board: 2004 / 2006 / 2006 on 2 mm board and 2006 / 2009 / 2009 on 3 mm (an inside of 2000 and two boards on the length, three on the width and the height). Ours: `dimensionLimits`, the same in the AI designer.
- On 3 mm board, each of the 9 pieces matching (in the fixture): 300 × 300 × 2006, 2006 × 300 × 2006, 2006 × 2009 × 2006 and 2006 × 2009 × 2009.
- Other boards: see the last section.

## Boards over 3 mm, and the board range (28 December 2026)

- **The range follows the size** (`luxury360151BoardTop` in `lib/dieline/boardRange.ts`; 72 readings in `luxury-rigid-box-360151-board-range.json`): 1 mm up to 65 long, 3 up to 165, 4 up to 215, 5 above; 3 mm at most up to 78 wide; 5 mm only from a width of about two fifths of the length; a box lower than a third of its width loses a step unless it is over 215 long. It does not change with the board (0.5 and 2 mm). The earlier note of 3 mm at 260 × 190 × 150 was wrong: read again, it is 5.
- **Drawing over 3 mm:** 16 readings (300 × 200 × 100 and 400 × 300 × 250 in 2, 3, 3.5, 4, 4.5 and 5 mm; 220 × 100 × 80 in 4 and 5; 180 × 150 × 60 in 3.5 and 4), all nine pieces matching in size, cut and crease with the rules as they were; at 400 × 300 × 250 in 5 mm the coordinates of every piece's cut were compared as well.
- **Found and fixed, the holes on longer boxes:** the holes of the front halves, and the cover board's two cuts over them, stand a whole number of millimetres from the middle, (L − 12) / 8 rounded, a half going down. Ours kept the fraction: up to 0.5 mm off at lengths such as 190, 230 or 400. Lengths, sizes and sums do not show it, only the coordinates. 26 lengths from 170 to 2000 read.
- Not checked: the print edge and the crease coordinates over 3 mm (their summed lengths match).

## Thicknesses in hundredths, uneven sizes and inches (29 December 2026)

Read: every tenth of a millimetre to 3 mm and 18 boards between them at 111.6 × 107.6 × 107.6, seven from 3.1 to 4.9 mm at 300 × 200 × 100, boards at 130 × 110 × 40, 400 × 300 × 60 and 1000 × 500 × 300, sizes that are not whole numbers, and 7.875 × 6.31 × 3.375 in in 0.07 in board (200.02 × 160.27 × 85.72, 1.78 mm). All rows are in the sweep fixture and match (size 0.02, creases 0.1, cut 0.15 mm).

- **Found and fixed:** round the support board and the cover, the strip over a board's edge is the board and 0.5, to the tenth below, **and a tenth less at 0.6, 1.4, 1.9, 2.4, 2.9 and 3.4 mm** (1.0 at 0.6, but 1.2 at 0.7), where Pacdora's own sum falls just short in floating point. The code is `edgeStrip` in `styles/rigid-luxury-360090.ts`, for 360090 and 360151.
- Pacdora turns every typed inch into millimetres and rounds it to 0.01 mm (`toFixed(2)`) before drawing; its fields and labels then show the rounded size (7.8748 in for a typed 7.875). Ours does the same (`sizeToMm` in `geometry.ts`, `inchRounding.test.ts`).
- Pacdora's page for this box has no material menu: it offers the size, the board's thickness and the size mode only. So there is no other material to compare.
- No page can be read at every size: sizes and thicknesses between the readings come from the rules.

## Smallest sizes and other materials (29 December 2026)

Read, all matching, all nine pieces: 51 and 52 × 108.6 × 108.6 and 111.6 × 108.6 × 26.5 in 0.5 mm board; 111.6 × 53 × 108.6, 111.6 × 108.6 × 28 and 111.6 × 108.6 × 108.6 in 1 mm. All these rows are in the sweep fixture. So the interior box paper's top and foot turn-ins stay as they are on a box under 40 high (hold-out row 6).

- **Smallest size Pacdora's form takes:** length 50 + 2 boards, width 50 + 3, height 25 + 3. Our form now keeps the same smallest sizes (`formDimensionMin` in `lib/dieline/index.ts`, test `dimensionLimits.test.ts`). A saved design under them stays valid and is not changed.
- Info panel at 160 × 120 × 107.6 in 2 mm board: inner 150 × 114 × 101.6, outer 160.3 × 120.3 × 107.9. Ours are the same. Not checked: the panel in 1 mm board.

## Print edge away from the default (30 December 2026)

Read at 12 sizes and boards (61 × 58 × 33 to 400 × 300 × 60, 1 to 3 mm). **Found and fixed:** at 160 × 120 × 60 the base wrap's line stepped back 0.26 mm in a notch narrower than two bleeds, where Pacdora's runs straight. Such a notch is now closed by the shared `lib/dieline/printEdge.ts` (`grown` in `rigid-flip-top-luxury.ts`); every other corner keeps its exact point. The readings are in `resources/js/fixtures/dielines/print-edges/`, checked by `pacdoraPrintEdges.test.ts`.

## Lines in 3D (30 December 2026)

The comparisons above were made with the thin outlines on the boards' outside faces only. A later change drew them on the inside faces of every rigid box too; this box is back on the outside faces (`outsideLinesOnly` in `three/assembly.ts`). With both faces lined, the shut box showed a second line a board below its top edge and one above its bottom edge. Near the foot ours has two lines close together, the flap's edge and the lip's, with the lines drawn either way. Not compared with Pacdora again since.

## Size modes (31 December 2026)

Read on Pacdora's page in mm, 31 December 2026 (`rigid-boxes-size-modes.json`, test `sizeMode.test.ts`). The numbers typed stay as they are when the mode or the board changes, and the Manufacture size follows by the Info panel's rule:
Inner L − 6 − 2t, W − 3t, H − 3t; Outer 0.3 more each way.
Read: Inner 120 × 110 × 100 in 2 and 1 mm (130 × 116 × 106 and 128 × 113 × 103), Outer 160 × 130 × 110 in 2 and 1 mm (159.7 × 129.7 × 109.7).
Every piece's size and summed cut and crease and the bleed line's length are the same in ours. Our editor now has the Size mode for this box
(`lib/dieline/sizeMode.ts`); the box still stores its Manufacture size, so a saved design is drawn as before.

**Limits** (31 December 2026; 1 and 9999 typed in each field, on thin and thick board): the numbers typed go from 50 x 50 x 25 to 2000 each as Inner and as Outer, whatever Manufacture size that comes to. The board's top goes by the same numbers; in tenths it steps at 165/165.1, 215/215.1 and 78.5/78.6, as the rule had it.
**Low boxes**: the paper outside the interior box turns in at the top and the foot by no more than its wall less the board (14.7 on 17.7 in 3 mm, 11.7 on 15.7 in 4 mm). Read in Manufacture too on 31 December 2026: a height typed there is 25 mm and three boards at least (26.5 in 0.5 mm, 31 in 2, 34 in 3, 37 in 4, 40 in 5; as ours), but a height stays when a thicker board is picked afterwards, and so 26.5, 28, 30, 32 and 33 high were read in 0.5, 2, 3 and 4 mm at 220 x 100 and 2000 x 2000, and 26.5, 28, 30, 31, 33 and 36 in 5 mm at 220 x 100. All nine pieces are equal at every one (`limits` in `rigid-boxes-size-modes.json`). Not read in Manufacture: 2000 x 2000 that low in 5 mm.
4 and 5 mm board were read in both modes.
**In inches** the modes work the same, and an exact half of a hundredth of a millimetre goes down in all three (read 31 December 2026: 5.625 x 5.375 x 5.625 in 0.0787 board, drawn 142.87 x 136.52 x 142.87). The labels were read off the picture.
**Under six boards and 1 mm high** (Manufacture: under 25 in 4 mm, under 31 in 5 mm) that paper's end turn-in is 10.8 whatever the height, and the page's own outline crosses itself there. This was the 20 mm difference at Outer 2000 x 2000 x 25 in 4 mm. Read as Outer at 25, 25.3, 25.4, 25.5, 26, 26.5, 27 and 28 in 4 mm, 25, 25.4, 28, 31.2, 31.3 and 31.4 in 5 mm, and 25 and 28 in 3 mm: at the step itself (25.3 and 31.3 as Outer) the page still draws the usual one. Every corner of the page's outline is held in `lowOutline`. Not checked: the print edge there.

**9999 typed** in each side in Manufacture on 5 mm (31 December 2026): 2010 x 2015 x 2015, and those numbers stay when 2 mm is picked; every piece equal.

## Largest size, then a thinner board (31 December 2026)

9998 typed with 5 mm board asked was drawn 2008 × 2006 × 2012 in 4 mm board (the width had been typed on 2 mm and did not move). With 1.5 mm picked after it all three stayed.
So a size is brought down to the board's own most only when it is typed. Ours does the same (`kept` in `PACDORA_DIMENSION_MAX`); before, it drew nothing there. All 9 pieces are
the same in both boards.
