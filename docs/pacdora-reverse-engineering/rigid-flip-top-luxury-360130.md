# Flip top luxury rigid box dieline 360130

[Pacdora template 360130](https://www.pacdora.com/dielines-detail/custom-dimensions-luxury-box-rigid-box-dieline-360130)
maps to product `flip-top-luxury-rigid-box`, style `rigid-flip-top-luxury`, a new generator
([rigid-flip-top-luxury.ts](../../resources/js/lib/dieline/styles/rigid-flip-top-luxury.ts)).
It is a folding rigid box of eleven loose pieces: a one-piece cover (front wall, bottom,
back, top and a front flap held by magnets) and, at each end, a side wall whose wrap
carries two square boards cut on their diagonal.

Default: Manufacture dimensions 254 × 200 × 100 mm, 2 mm board. L is across the two side
walls; a side wall's board is H × W. Pacdora takes boards from 0.5 mm to a
top that follows the size (5 mm at the default size; last section), has no Details
tab for this box and draws no overall-size arrows.

## Reference

All readings are of 23 December 2026 and are kept untouched in
`resources/js/fixtures/dielines/`:

| File | What it is |
| --- | --- |
| `flip-top-luxury-rigid-box-360130-<L>x<W>x<H>-rigid-2mm-reference.dxf` | Pacdora's DXF export at 254×200×100, 220×170×80, 300×200×100, 300×240×100 and 300×240×130, all in 2 mm board. 239 entities each (89 cut lines, 8 cut arcs, 86 folds, 56 bleeds), the eleven pieces stacked up the sheet. |
| `flip-top-luxury-rigid-box-360130-pacdora-svg.json` | Each piece's own drawing in Pacdora's editor at the default size in 2, 1, 3, 0.5 and 5 mm board: cut, creases, bleed and the size arrows. |
| `flip-top-luxury-rigid-box-360130-pacdora-info.json` | The Info panel at the default size in 0.5, 1, 1.5, 2, 3 and 5 mm: inner and outer size, each piece's cut size and every crease coordinate. |

The DXF at the default size and the editor drawing at 2 mm are the same lines.
The pieces lie apart on Pacdora's sheet, so each piece is compared on its own, from its
own cut corner. In the DXF the two side walls' pieces are the same drawings: which is
left and which is right is by place only.

## Construction rules

t is the board's thickness. Lengths in mm.

| Piece (Pacdora's name) | Part key | Rule |
| --- | --- | --- |
| Hard board paper side panel, square, pieces 1 and 2 (left and right: four) | `left-a-board`, `left-b-board`, `right-a-board`, `right-b-board` | Square, cut through on the diagonal; its side is in "Boards cut to the half millimetre" below. |
| Hard board paper side panel, rectangle (two) | `left-board`, `right-board` | H × W, whatever the board. |
| Wrapping paper side panel (two, the same drawing) | `left`, `right` | (2H + 2t + 2g) × (W + 2H + 6t + 2g), turn-in g = H / 5 to the whole millimetre, never under 10, at most 25. See below. |
| Hard board paper of cover box | `lid-board` | Width L + 1.5 + 2t. Faces down the sheet: flap H + 1.5 + 2t, top W + 2 + 3t, back H + 1.5 + 2t, bottom W + 1.5 + 2t, front wall H + 1 + t at the reference boards; every one is cut to the half millimetre, by the rules in "Boards cut to the half millimetre" below, which hold at every board; a crease at each join. Four magnet holes of radius 7.5: two in the flap 30 from its edge, two in the front wall 30 from its crease, each d either side of the middle, d = round((L + 15) / 3) / 2. |
| Outside - Wrapping paper of cover box | `lid` | The cover board with a 20 mm turn-in all round; each corner cut off 40 − 2t along both edges. Creases round every face, and t outside the board's four edges. Bleed 3 mm, corners sharp. |
| Inside - Wrapping paper of cover box | `lid-liner` | (L + 1.5) × (cover board height − 2t). Three creases at each of the board's four creases: on it and t·√2 either side. Bleed 3 mm. |

Sizes: inner (L − 2t) × W × H, outer (L + 2t) × (W + 2t) × (H + 2t), manufacture L × W × H.

### Side wall wrap

Across, from the left: lining turn-in g, wall lining H, edge t, wall H, edge t, turn-in g.
Down: turn-in g, edge t, square H + t, wall W + 2t, then the same mirrored.

- The square's lining rises H / 5 (to the whole millimetre) above the wall's line, then runs at 45° for H + t − H / 5
  to a line t / 2 under the top edge crease, and on to t short of the lining's own edge.
- The top turn-in's end rises from there to the sheet's top edge at 35° to that edge.
- The outer corners are cut off 2g − √½ along both edges.
- A notch t / 2 outside the wall's foot corner; from it one cut runs to the sheet's side
  edge at 35° to that edge, towards the corner, and one at 10° off the square, towards the
  middle. The lining's turn-in tapers at 10° too.
- Bleed 3 mm round the whole outline, corners sharp.

### Size labels

Pacdora writes three sizes on its canvas, and so does the editor (`pickBasicDimensions`):
W down the left wall's board a quarter across it, H across the right wall's board three
quarters down it, and L across the bottom face of the cover's board, three quarters down
that face and centred (the board is 1.5 + 2t wider than L).

## Results

| Check | Reference | Result | Label |
| --- | --- | --- | --- |
| Cut, crease and bleed of each of the 11 pieces, 5 sizes at 2 mm | 5 DXF exports | Largest gap 0.0000 mm on every piece and layer, except the cover board's cut at 0.0040 mm (our magnet holes are 96-sided, Pacdora's are arcs) | verified match |
| Cut, crease and bleed of each of the 11 pieces at 2, 1, 3, 0.5 and 5 mm, default size | editor drawings | Within 0.02 mm | verified match |
| Each piece's cut size and crease coordinates at 0.5, 1, 1.5, 2, 3 and 5 mm | Info panel | Equal to the last digit | verified match |
| Inner and outer size at the same six thicknesses | Info panel | Equal | verified match |
| Side wrap turn-ins, corner cuts, lining rise and slant, 35° and 10° cuts; cover wrap turn-ins, edge creases and corner cuts | measured on the DXFs (5 sizes) and on the drawings (5 thicknesses) | Equal | verified match |
| Magnets: radius, place, count | 5 DXF exports | Equal | verified match |
| Piece count, order and names | editor | 11, as Pacdora names them | verified match |
| Three size labels: text, arrow ends, arrow place, at 2, 1, 3, 0.5 and 5 mm | editor drawings | Equal: `200 mm`, `100 mm`, `254 mm` | verified match |
| Thickness limits | editor | 0.5 to 5 mm at the default size; the top follows the size (last section) | verified match at every size read |
| 1.5 mm | Info panel only | The rules were found from the other thicknesses; 1.5 mm then agreed | verified match (sizes and crease coordinates; the drawing was read later, last sections) |

Controls: against the same DXFs, a box 0.1 mm higher fails on all eleven pieces, and a
box 0.1 mm longer fails on the three cover pieces (the side walls do not depend on L).

Tests: [rigidFlipTopLuxury360130.test.ts](../../resources/js/lib/dieline/rigidFlipTopLuxury360130.test.ts).

## Boards cut to the half millimetre (read 2026-12-24)

The first references were all at boards of 0.5, 1, 1.5, 2, 3 and 5 mm, where this does not show. Read again at
340 × 260 × 150 with 47 boards to the tenth and 34 to the hundredth, at 8 sizes that are not whole numbers, and as 6
whole drawings (`flip-top-luxury-rigid-box-360130-pacdora-boards.json`). `half(x)` is x to the nearest 0.5 mm.

| Board piece | Rule |
| --- | --- |
| Square boards | `half(H − √2 · U)`, U = the board + 0.15 taken up to the next 0.25 (a board of exactly 0.6, 0.85, 1.1 … stays on the lower step) |
| Cover board, width | `half(L + 1.5 + 2t)` |
| Cover board, flap and back | `half(H + 1.5 + 2t)` |
| Cover board, bottom | `half(W + 1.5 + 2t)` |
| Cover board, top | bottom + 0.5 + `half(t)` |
| Cover board, front wall | flap − 0.5 − `half(2t)` taken up to the whole, halved |
| Wall boards, side wraps | not rounded: H × W, and the wrap from the board's own thickness |

The cover's wrap and inside paper follow the cover board (20 mm turn-in; the board less its thickness all round).
Every quarter step of U from 0.75 to 5.25 was read, so inside the 0.5 to 5 mm range the square's rule is not a fit
between samples. The √2 and the 0.15 come from the eight sizes that are not whole numbers; another pair of numbers
within 0.004 mm of them would fit as well.

Check: `resources/js/lib/dieline/rigidFlipTopLuxury360130Boards.test.ts` (155 tests).

## Unverified

- **Magnet spacing** d = round((L + 15) / 3) / 2 fits the three lengths read (39, 45 and
  52.5 at 220, 254 and 300 mm), and every length swept since. Up to a length of 100 there is
  one magnet in the middle (29 December 2026, last section).
- **Side wrap turn-in** is H / 5 at H = 80 and 100 and 25 at H = 130. The cap at 25 rested
  on that one size; the range sweep has since matched at heights from 20 to 1000.
- **Thickness at other sizes**: the half-millimetre rules below were read at 340 × 260 × 150 and at
  254.3 × 200.7 × 100.2 to 100.4. Boards at small, middle and large sizes were read since and match (last sections).
- **The 35° and 10° cuts**: angles read at H = 80, 100, 130; under a height of 24 the cuts stand steeper (range sweep and last section).
- **Left and right** side pieces are the same drawings in the DXF; they are told apart by
  place only.
- **Label lettering**: the size of the label's letters and where the text sits beside
  its arrow were not compared.
- **Whole sheet**: how the eleven pieces are set out on our sheet is ours; Pacdora's
  canvas layout was not compared.
- **Inches**: checked, see the last section. **Other materials**: Pacdora offers none for this box, only the thickness of its board.
- **3D**: the cover folds round, the two walls stand on its bottom with their squares
  folded in, and the top opens with its flap; no panel passes through another in our
  fold test. Compared with Pacdora's 3D by eye (sections below). The linings and the papers' turn-ins are not shown in 3D.

## Lead's checks in the local editor (23 December 2026)

- Cutting list at 2, 3, 0.5 and 5 mm board equals Pacdora's piece sizes (cover board 259.5 × 727.5, 261.5 × 737.5,
  256.5 × 712.5, 265.5 × 757.5); 300 × 240 × 130 at 2 mm redraws every piece.
- The Chipboard field keeps Pacdora's range: at the default size 6 mm becomes 5, 0.3 mm becomes 0.5.
- The four square boards have their own names in the cutting list (they shared one, which React reported).
- 3D against Pacdora's 3D view, by eye at closed, half and open: same box, the top hinged at the back, the walls staying;
  Pacdora lays the front flap out flat with the top as it opens, and ours now does the same. Opening angle, linings and
  paper texture were not compared. Status: local-only, 3D not measured.

### Size numbers and piece names on the canvas (lead, 23 December 2026)

Deliberate differences from Pacdora's canvas, on the customer's instruction:

- Pacdora writes "200 mm" wider than the 100 mm side board it measures, so the number hangs out of the board. Ours writes the three sizes in one size that fits inside the side boards, and keeps each number wholly inside its board. The arrows themselves are where Pacdora draws them (tested against Pacdora's SVG).
- Pacdora cuts the long piece names short ("Left - Hard bo…"). Ours writes every name whole, on up to three lines.

## Range sweep (24 December 2026)

The box was read on Pacdora's own drawing at 38 sizes on the 2 mm board (L 100 to 500, W 100 to 400, H 20 to 300, heights that are not multiples of 5 included): for each of the eleven pieces the cut's extent and the summed lengths of its cut and crease lines. The readings are in `resources/js/fixtures/dielines/sweeps/flip-top-luxury-rigid-box-360130.json`, checked by `resources/js/lib/dieline/pacdoraSweeps.test.ts`. 38 of 38 match.

What the sweep changed:

| Rule | Was | Pacdora |
| --- | --- | --- |
| Side wrap's turn-in | H / 5, at most 25 | H / 5 to the whole millimetre, never under 10, at most 25 (10 at H 20 to 45, 13 at 63, 14 at 68, 19 at 97, 24 at 118, 25 at 137) |
| Side wrap's corner rise | H / 5 | H / 5 to the whole millimetre (4 at H 20 and 22, 5 at 23 and 24, 6 at 28, 13 at 63) |
| Magnets, from the cover's two ends | 30 mm | min(30, H / 2): 25 at H 50, 15 at 30, 10 at 20 |
| Side wrap's slanting cuts | 35° from the edge | the same, steeper under a height of 23.85: run / rise = (H − 11) / 9 |

Under a height of 24 mm the side wrap's two slanting cuts stand steeper: their run for each millimetre of rise is (H − 11) / 9, and 1 / tan 35° at most (45° at a height of 20). Their coordinates were read at heights of 20, 21.5, 22, 22.5, 23 and 23.5 mm in 2 mm board; the 11 and the 9 are 10 + t / 2 and 10 − t / 2 (read in 1 and 3 mm board on 29 December 2026).

Read since: widths from 40, lengths from 42, heights from 20 to 1000.

## 3D compared with Pacdora (25 December 2026)

Pacdora's own 3D view (its preview enlarged, slider at closed, about three quarters, about half and open) and the local 3D in the editor were looked at side by side, by eye.

| Stage | Pacdora | Local | Result |
| --- | --- | --- | --- |
| Closed | flat rigid box | the same | same by eye |
| About three quarters | the cover lifting about the back, its front lip hanging | the same | same by eye |
| About half | cover at about 60 degrees to upright | cover upright | **differed**; changed on 28 December, see below |
| Open | cover standing upright behind the tray; the box stays made up | cover upright, a little past it | same by eye |

Not compared: fold angles at each step, timing, paper texture and the board's thickness in 3D.

### Lid angle at each stage (28 December 2026)

Everything below is by eye, from Pacdora's 3D view (preview enlarged) and ours at the same size and slider place, looked at one after the other: 254 × 200 × 100 and 400 × 300 × 100, 2 mm. Ours used to be upright at half and to lean 15° back when open; it now turns evenly with the slider (`flipTopLuxuryAssembly`).

| Slider | Pacdora | Local, after the change | Result |
| --- | --- | --- | --- |
| Closed | shut box | the same | same by eye, both sizes |
| 75 % (default size) | top about a quarter open, flap hanging out from it | top 22.5° open, flap 22.5° straightened | same by eye |
| Half | top about 45° open, flap half straightened | 45° and 45° | same by eye, both sizes |
| 25 % (default size) | top about 65 to 70° open | 67.5° | Pacdora seen; ours by its angle, not looked at |
| Open | top upright, in line with the back; at the large size its end is out of Pacdora's picture | upright, flap in line with it | same by eye |

Pacdora's angles are judged from a picture, not measured.

## Largest sizes (25 December 2026)

Pacdora's form keeps the length at 2004 mm, the width at 2000 and the height at 1000 (5000 typed; the height stays 1000 at 400 wide and at 300 long too). Ours now does the same (`PACDORA_DIMENSION_MAX` in `lib/dieline/index.ts`; it was 1200 each). Three readings in 2 mm board (11 pieces each), in the fixture, all matching: 2004 × 200 × 26, 2004 × 2000 × 26 and 2004 × 2000 × 1000. Not checked: other boards at these sizes.

## Second board and other thicknesses (25 December 2026)

- The limit moves with the board: length 2004 on 2 mm board and 2006 on 3 mm (an inside of 2000 and two boards); width 2000 and height 1000 on both. Ours: `dimensionLimits` takes the box's own board, the same in the AI designer.
- On 3 mm board, each of the 11 pieces matching (fixture set with its own board): 300 × 400 × 1000, 2006 × 400 × 1000, 2006 × 2000 × 1000 and 2006 × 2000 × 26.
- Not checked: a third board.

## Board range by size (28 December 2026)

The top of Pacdora's "Custom thickness" range was read at 54 sizes (`flip-top-luxury-rigid-box-360130-board-range.json`, checked by `rigidBoardRange.test.ts`), seven of them again starting from 5 mm board; `flipTop360130BoardTop` in `lib/dieline/boardRange.ts` gives all of them. The length allows 1 mm under 60 (read down to 52), 3 from 60, 4 from 160 and 5 from 210; a width of 80 or less stops at 3 mm; 5 mm needs a width just over two fifths of the length (400 against 401 at L 1000, 800 against 801 at 2000). A box lower than a third of its width loses one step (199 × 300 at 99 against 100 high), unless its length allows 5 mm. On a size edit a board that is too thick comes down to the new top (`fitRigidBoard`).

**Fixed on 30 December 2026:** at the least height of 20 mm the rule offers 5 mm, and our own check refused it as too thick (at 20.01 it drew). The box's own range now decides (`validateParams`, test `offeredStockDraws.test.ts`). Pacdora's range and drawing in 5 mm board at 20 mm high read as Inner on 31 December 2026 (254 x 300 x 20): equal.

Not read: lengths under 52 and widths under 40, and lengths between the whole millimetres at the steps.

## Thicknesses in hundredths, uneven sizes and inches (29 December 2026)

Read: 76 boards from 0.5 to 5 mm at 254 × 200 × 100 (each of the steps at 0.6, 1.1, 1.6 … 4.6 mm among them), boards in hundredths at 90 × 70 × 40 and 420 × 320 × 150, boards at 130 × 110 × 40, 400 × 230 × 24 and 1000 × 500 × 300, and sizes in inches (`flip-top-luxury-rigid-box-360130-inches.json`). All rows are in the sweep fixture and match (size 0.02, creases 0.1, cut 0.15 mm).

- **Found and fixed:** the cover's front wall is `half(H + 1.5 + 2t) − 0.5 − ceil(2 (t − 0.1)) / 2`: its step stands a tenth above each half millimetre.
- Pacdora turns every typed inch into millimetres and rounds it to 0.01 mm (`toFixed(2)`) before drawing; its fields and labels then show the rounded size (7.8748 in for a typed 7.875). Ours does the same (`sizeToMm` in `geometry.ts`, `inchRounding.test.ts`).
- Pacdora's page for this box has no material menu: it offers the size, the board's thickness and the size mode only. So there is no other material to compare.
- No page can be read at every size: sizes and thicknesses between the readings come from the rules.

## Smallest sizes and other materials (29 December 2026)

Read, all matching, all 11 pieces: 90 × 70 × 40, 95, 100 and 105 × 80 × 50, 100.5 and 101 × 150 × 60, 120 × 100 × 50, 300 × 40 × 60, 420 × 320 × 150, 600 × 400 × 150 and 1000 × 500 × 300 in 2 mm board; 254 × 200 at heights of 20 to 25 in 1, 3 and 4 mm; 254 × 40 × 20 in 1 mm; 42 × 200 × 20 in 0.5 mm. All these rows are in the sweep fixture.

- **Found and fixed, the magnets:** up to a length of 100 Pacdora puts one magnet, in the middle; from 100.5 there are two.
- **Found and fixed, low boxes:** the side wrap's slanting cuts run (H − 10 − t / 2) / (10 − t / 2) for each millimetre of rise, 1 / tan 35° at most.
- **Smallest size Pacdora's form takes:** width 40 and height 20; the length stopped at 42, taken as 40 and two 1 mm boards. Our form now keeps the same smallest sizes (`formDimensionMin` in `lib/dieline/index.ts`, test `dimensionLimits.test.ts`). A saved design under them stays valid and is not changed.
- Not checked: the smallest length on 2 mm board (44 by the rule) and the largest on 1 mm.

## Print edge away from the default (30 December 2026)

Read at 13 sizes and boards (61 × 48 × 33 to 500 × 400 × 250, 0.5 to 3 mm): the print edge of each wrap matches. The readings are in `resources/js/fixtures/dielines/print-edges/`, checked by `pacdoraPrintEdges.test.ts`.

## Lines in 3D (30 December 2026)

The comparisons above were made with the thin outlines on the boards' outside faces only. A later change drew them on the inside faces of every rigid box too; this box is back on the outside faces (`outsideLinesOnly` in `three/assembly.ts`). With both faces lined, a third line showed in the joint under the shut lid. Not compared with Pacdora again since.

## Size modes (31 December 2026)

Read on Pacdora's page in mm, 31 December 2026 (`rigid-boxes-size-modes.json`, test `sizeMode.test.ts`). The numbers typed stay as they are when the mode or the board changes, and the Manufacture size follows by the Info panel's rule:
Inner L − 2t, W, H; Outer L + 2t, W + 2t, H + 2t.
Read: Inner 250 × 200 × 100 in 2 and 3 mm (254 and 256 long), Outer 300 × 220 × 90 in 2 and 1 mm (296 × 216 × 86 and 298 × 218 × 88).
Every piece's size and summed cut and crease and the bleed line's length are the same in ours. Our editor now has the Size mode for this box
(`lib/dieline/sizeMode.ts`); the box still stores its Manufacture size, so a saved design is drawn as before.

**Limits** (31 December 2026; 1 and 9999 typed in each field, on thin and thick board): the numbers typed go from 40 x 40 x 20 to 2000 x 2000 x 1000 as Inner, and as Outer two boards more on each side (2008 x 2008 x 1008 on 4 mm). A number stays when the mode or the board is changed after it: Inner 40 x 40 x 20 is still 40 x 40 x 20 as Outer, and 2008 x 2008 x 1008 stays on 1 mm, as Inner and in Manufacture.
**The board's top in tenths**: 159/159.1 and 209/209.1 long, 80/80.1 wide, so it is 366012's rule on L + 1 (`flipTop360130BoardTop`). In the modes it goes by the numbers shown.
**Under 20 high** (the box 38 x 38 x 18 that 40 x 40 x 20 comes to as Outer in 1 mm) the side wrap turns in 9, half the height.
**In inches** the modes work the same, and an exact half of a hundredth of a millimetre goes down in all three (read 31 December 2026: 10.125 x 8.125 x 4.375 in 0.0787 board, drawn 257.17 x 206.37 x 111.12). The labels were read off the picture.
Every piece at those limits matches, on 1, 2 and 4 mm. Inner (254 x 300 at 20, 30, 150 and 250 high, 254 x 120 x 250) and Outer (254 x 300 at 30, 150 and 250, 254 x 120 x 250) on 5 mm board, and 9999 typed in each side as Outer there (2010 x 2010 x 1010), were read on 31 December 2026 and are equal.

## Largest size, then a thinner board (31 December 2026)

9999 typed as the length with 5 mm board asked was drawn 2008 long in 4 mm board (at 200 × 1000). With 1.5 mm picked after it the length stayed 2008. So a size is brought down to
2000 and two boards only when it is typed. Ours does the same (`kept` in `PACDORA_DIMENSION_MAX`); before, it drew nothing there. All 11 pieces are the same in both boards.
