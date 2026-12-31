# Flip top body lotion box (Pacdora 36101108)

Status: **not clear, see "Open" and "Not checked".** In inches 13 typed sizes and boards are equal (see "Inches"). In millimetres 191 sizes and boards and 50 steps in Inner and Outer dimensions are equal in
cut and crease. Their print edge is equal but for one corner at 4 of them and the area at three boxes of 2000 mm (see "Open").
Read on 30 and 31 December 2026.

- Page: https://www.pacdora.com/dielines-detail/flip-top-body-lotion-box-dieline-36101108
- Default: 184 x 104 x 42.15 mm, Manufacture dimensions, 2 mm board. Length, width and height are set freely, one by one.
- No material menu and no Details tab: only Custom size, Custom thickness and Size mode (Manufacture, Inner, Outer).
- Info tab, read in 17 boards from 0.6 to 2.8 mm, at three sizes: Inner L - 2t, W - 2t, H - t - 0.15; Outer L + 6.3, W + 1.3 + 2t, H + 1.45 + 2t.
  Above 3 mm board the outer length is L + 0.3 + 2t (typed as Outer 300 long on 3, 3.1, 3.5, 4 and 5 mm the tray is drawn 293.7, 293.5, 292.7, 291.7 and 289.7).
- Code: `styles/rigidLotionFlipTop36101108.ts`, style `rigid-lotion-flip-top`; test `rigidLotionFlipTop36101108.test.ts`
- Readings: `flip-top-body-lotion-box-36101108.json` in `fixtures/dielines/sweeps/` and `fixtures/dielines/print-edges/`; in
  `fixtures/dielines/` the same name with `-board-range` (106 sizes), `-lines` (the lines themselves of 117 pieces at 65 sizes) and `-modes`

A tray stands on the bottom of a one-piece cover, which goes round its back and over its top and shuts on its front with a flap, held by
one, two or three magnets. It is 361030 without the inner cover and the handle, with its own allowances.

## Pieces, in the page's order

| Pacdora's name | Our part | Size at L x W x H in board t |
| --- | --- | --- |
| Hard board paper of interior box | `base-board` | L + 2H by W + 2H, corners cut off at H/2; a seat of 15 mm for each magnet |
| Outside - Wrapping paper of interior box | `base` | face about L + 0.7 by W + 0.7, wall about H + 0.3, strip over the edge, turn-in H - t - 0.15 and a tip of 5 on the floor; in two sheets on a high box |
| Inside - Wrapping paper of interior box | `liner` | L - 1 - 2t by W - 1 - 2t, on the floor |
| Hard board paper of cover box | `lid-board` | L + 6 long; flap H + 0.5 + t, top and bottom W + 1.5 + 2t, spine H + 1.5 + 2t; a mark over each magnet |
| Outside - Wrapping paper of cover box | `lid` | 0.3 past the board all round; strip and turn-in together 30 + t, at the two ends H + 0.8 at most |
| Inside - Wrapping paper of cover box | `lid-liner` | L - 9.4 long: the flap less 7.7, the top, and 30 of the spine (the spine less t at most) |

- **Magnets: one in the middle up to L 100, two from over 100, three from 160** (100 and 101, 159 and 160 read). The outer ones sit 27.5 from the
  tray's ends, all 22.5 up its front wall (half of H at most). On the cover's board Pacdora moves the second of two marks by the 3 mm the board
  is longer there, and not a single one; ours is the same.
- **The strip over a board's edge** is the board and 0.4 to the nearest tenth. All 45 boards that end in a half tenth, 0.55 to 4.95, were read: the
  half goes up, but down at 0.85, 1.15, 1.65, 2.15, 2.65 and 3.15. Pacdora adds in floating numbers; one such sum gives all 45 (`overEdge`).
- The tray's wrap is **one sheet** up to H 100 and **two sheets** over it, as long as L + 2W is under 640 (100 and 100.5, 184 x 227.5 and 184 x 228 read).
- Corner ears 20, and 25 from H 150; half of H at most, whole millimetres. Turn-in under the high box's floor 20, a quarter of L and of W at most.
- The high box's papers are cut in a corner of two bends between their turn-ins. For the print edge Pacdora takes each bend in 4, 5 or 6 pieces by its
  angle (up to 36 degrees, up to 54, beyond): read at 26 sizes and boards, 0.5 to 4 mm.
- Pacdora also has creases of 0.01 mm beside the folds of the cover's inside paper. They are no lines anyone could see, and ours leaves them out.

## Compared

- Cut and crease: sizes within 0.02, crease 0.1, cut 0.15 mm at 180 of 180 rows (101 sizes from 50 x 50 x 25 to 2000 on each side, 75 boards from
  0.5 to 5 mm). The lines of 117 pieces were laid on ours: every corner of the cut both ways, and
  the place of every crease (not where it begins and ends), within 0.03 mm. At the default all six pieces are compared whole, cut, creases with
  their ends and print edge, within 0.02 mm (`fixtures/dielines/whole-defaults-rows-163-172.json`, `wholeDefaults.test.ts`).
- Print edge: sides within 0.03, length 0.15 and its area at 177 of 181 Manufacture rows; the other four are under "Open", with one of the four Inner and Outer sizes.
  At 2000 x 2004 x 2000 in 2 and 4 mm the areas are compared as they were read: the reading tool took 3000 points a line, 13 mm apart on one of 40 m, which cuts the corners by up to
  150 mm2. Ours summed over the same points, from the corner where Pacdora's line starts, is within 3 mm2 (`summed` in the fixture).

## Limits and boards

- Smallest: 50 x 50 x 25 as drawn. Largest: length and height 2000, width 2000 and two boards (2100 typed on 2 mm is drawn 2004). The width stays
  when another board is picked afterwards: 2004 was drawn on 4 mm, and 2008, typed on 4 mm, on 1 mm. Ours does the same.
- The width is drawn at one and a half times the length at most (60 x 104 as 60 x 90). Pacdora leaves the typed number on the drawing there, and
  draws the width whole again when the length grows; ours does too.
- Custom thickness starts at 0.5 mm. Its top at 106 sizes is the rule of 366012, but its steps start at the sizes themselves: 60, 160 and 210 long
  and 80 wide (`lotionFlipTop36101108BoardTop`).
- Pacdora writes "The dimensions you define may cause printing errors" where the height is more than the width, the width over one and a half times
  the length, or a size over the largest. Ours has no such note on this box, nor on 361030; it changes nothing in the drawing.

## Size modes

Typed as Inner or Outer dimensions, the numbers stay as typed in the drawing, and Pacdora draws the Manufacture size they come to by the Info
tab's rule: Inner 200 x 150 x 60 in 2 mm is drawn as 204 x 154 x 62.15 and in 3 mm as 206 x 156 x 63.15, Outer 300 x 220 x 90 in 3 mm as 293.7 x 212.7 x
82.55 and in 2 mm as 293.7 x 214.7 x 84.55. The typed numbers stay when the board changes. Ours is the same at all four.

Read further on 31 December 2026, 46 steps on 1 to 5 mm board (`flip-top-body-lotion-box-36101108-mode-limits.json`, in the test with 11 more in Manufacture dimensions); six pieces,
print edges and the board range equal:

- **Most:** 9999 leaves 2000 in every field, as Inner and as Outer; the tray itself is drawn 2000 x (2000 + 2t) x 2000 at the most. So 2000 long as Inner is a box 2000 long, whose inside is
  1998 on 1 mm.
- **Least:** 1 leaves 40 x 30 x 20 in the fields; the tray is drawn 50 x 50 x 25.
- **The number shown there** is the one typed, not the box's own, and so is a width over one and a half times the length: typed 300 wide on 100 long it reads 300, and the tray widens
  again when the length grows. Ours keeps these numbers in the fields and on the drawing too, 32 steps typed one after another equal (`heldNumbers.ts`, `heldNumbers.test.tsx`).
- **Another mode or board leaves the numbers, and the box is held anew from them:** 2000 x 2000 x 20 as Inner is drawn 2000 x 2002 x 25 in 1 mm and 2000 x 2006 x 25 in 3 mm, 2000 x 2000 x 25 in
  Manufacture and 1993.7 x 1996.7 x 25 as Outer. Read in inches, 26 steps in one sitting typed into our form as well, all equal (`inch-steps.json`, `inchSteps.test.tsx`). The numbers are
  not stored: a saved design that is opened says its box's own size (1998), as before. **Switching the unit keeps them too:** 400 typed wide and 1 high on
  184 x 104 x 42.15 in Manufacture dimensions (2 mm) reads 184 x 400 x 22 on the drawing, 7.2441 x 15.748 x 0.8661 after the switch to inches and 184 x 400 x 22 back in mm, the tray drawn one and a half
  times as wide as long all the while (276, by its proportions in the picture); 12 in long then widens it to the 15.748 kept. Read on 31 December 2026 off the drawing and Info, the entry fields themselves not checked. Ours is the same (`heldNumbers.test.tsx`).
- **The board's top goes by the numbers shown,** not by the tray: Inner 159 x 150 x 60 takes 3 mm, though the tray is 161 long, and 160 takes 4; Outer 160 takes 4, though the tray is 153.7.
  Outer 200 x 150 is offered 4 mm at 50 high and 3 at 49. `TOP_AS_SHOWN` in `boardRange.ts`.
- **The width goes by the tray:** Outer 100 x 150 x 49 is a tray 93.7 long and 140.55 wide. The board goes by the width typed there: Inner 100 x 200 x 60 comes down to 2 mm, and ours too.
- From Outer 2000 x 2000 x 2000 in 4 mm to Inner the page wrote Inner but went on drawing the Outer box until Manufacture was picked once. A slip of the page, not copied.

## Size labels

On the tray's board, as on 361030: the length three quarters down the floor, the height up the wall behind it and the width down the floor, both three
quarters across. Seen at the default, 184 x 104 x 120, 200 x 150 x 60, 1000 x 500 x 300 and 50 x 50 x 25: the same rule everywhere, and ours.

As Outer the page's arrows end about 5 pixels of the screen past the creases, as Inner about 5 short of them, the same as on 150440; ours too (`arrowsInMode.test.ts`).

## 3D

Pacdora's slider, seen at 0, 25, 50, 62, 75, 87 and 100 % at the default: the tray stands still, and the cover's top and its flap turn **at the same time**,
evenly with the slider. Open, both stand upright in one line behind the tray; half way the top is at 45 degrees and the flap level; at the end the flap lies
on the front. Ours does the same. At 184 x 104 x 120 it draws the tall box in its own proportions, seen shut, half open and open: the same movement. The catalogue picture is taken a quarter shut.

## Looked at in the editor (31 December 2026)

184 x 104 x 42.15, 184 x 104 x 120, 50 x 50 x 25, 1000 x 500 x 300 and 300 x 300 x 25 in 2 mm, flat and in 3D; the default also open, half shut and shut. On the
largest the pieces' names are small, as on every box of that size.

Also 184 x 104 x 42.15 in 4 mm, the thickest board it takes at that height, from the front shut, half open and open and from the back open: whole in the window, nothing passing through.
Inner 200 x 150 x 60 and Outer 300 x 220 x 90 in 3 mm: the labels and the fields show the numbers typed, and in inches 11.811 x 8.6614 x 3.5433.

## Inches

Read on 31 December 2026 (`flip-top-body-lotion-box-36101108-inches.json`, in the test): twelve sizes and boards in Manufacture dimensions, one as Inner, and the Info
tab at two of them. All six pieces, the print edges' boxes and lengths and the Info sizes are equal.

- A typed size, and the typed board, is drawn to the hundredth of a millimetre, an exact half going down: 4.375 in is 111.12 mm, 0.125 in board 3.17, 0.0787 in the 2 mm
  drawing (`sizeToMm`). The default switched to inches keeps its drawing.
- At the limits the number Pacdora writes on the drawing is not the size it draws: 78.9882 in (2006.3 mm) long in 0.125 in board and 2004 mm in 2 mm for a box drawn 2000
  long; 34 x 44 x 21 mm in 2 mm and 36.3 x 46 x 21 in 3.17 for one drawn 50 x 50 x 25. All fit L 40 + 2t, W 30 + 2t, H 20 + t at the least and L 2000 + 2t at the most,
  and so did Inner, Outer and Manufacture on 1 mm (78.7795 in high, 1.6535 x 1.2598 x 0.8268). Ours writes the same numbers (`FIELD_LIMITS` in `heldNumbers.ts`, `heldNumbers.test.tsx`).
- The way there is in `flip-top-body-lotion-box-36101108-inches-limits.json`, test `rigidLotionFlipTop36101108Inches.test.ts`, which types through the same steps as the size fields: 9999
  and .1 for each side one after another from 15.0625 x 10.125 x 5.125 in 0.125 in board and from 7.875 x 5.875 x 2.375 in 2 mm, the second then switched back to mm and taken to its least
  there. `page` holds the number Pacdora writes. A width of 9999 beside a length of 2000 in 0.125 in board did not take on the page and is not in the fixture.

## Open

- **One corner of the tray's print edge.** On 1, 3 and 5 mm board and near them the front's round is 0.1 mm smaller than the other, and Pacdora's own tidying
  meets a tie of exactly 0.1 there: it keeps or leaves out one point by how the numbers round. The rule put in gives 27 of the 34 sizes and boards read. At the others the
  print edge is 0.1 mm off at that corner: within the comparison's allowance at 56 x 56 x 30 and 184 x 104 x 31 in 1 mm, and outside it at **300 x 200 x 80,
  206 x 156 x 63.15 and 700 x 250 x 63.4 in 3 mm and 350 x 350 x 60 in 3.45 mm** (2.4 to 3.9 mm2 of area). **Open after a long search on 31 December 2026.**
  Two points lie 0.1 apart there, the end of the wall's edge and the start of the round, and Pacdora leaves one of them out.
  - It does not hang on whether that distance is over or under 0.1. The page's own digits (`flip-top-body-lotion-box-36101108-raw.json`, three sizes) show 0.0999999999999943 with the
    point kept (56 x 56 x 30), 0.10000000000002 with it left out (300 x 200 x 80) and the same with it kept (350 x 350 x 60 in 3.45). So every search for a sum of the size's numbers
    was bound to fail: orders and groupings, roundings, units, origins, walks from corner to corner, either corner allowed.
  - What does count, most likely: Pacdora's round does not start quite where its corner is. Its print line passes the start 7.24e-6 mm short at radius 2.4, 8.0e-6 past it at 2.5, 1.0e-6 past at 2.9,
    3.4e-5 past at 0.9, and exactly on it at 1 and 3 (worked out from the raw print lines). That is the size of the margin the point hangs on (a tenth less 1e-7 to 6e-7). Where these shifts come from
    is not known: they are no rounding of the round's length, step, chord, handle or angle to 3 to 7 digits, nor single precision. Whoever finds it has the point.
  - Length and area cannot tell the back right corner from the front left one. The lines read show the back right one kept at four sizes (184 x 104 x 42.15 in 3 mm, 56 x 56 x 30 in 1,
    300 x 200 x 80 in 5, 350 x 350 x 60 in 3.45); at the other eleven it may be either.
  The readings are
  in the fixtures, marked `unlike`, and are not compared.
- **2000 x 2008 x 2000 in 1 mm** is one more size with that corner: Pacdora leaves the point out, ours keeps it (0.1 mm of length). Without it the wrap is equal, 0.01 mm of
  length and 2.5 mm2 of 36.4 square metres.
- At 184 x 104 x 120 in 2.5 mm and 118.8 x 64.6 x 104.4 in 2.6 mm the print edge is 0.06 and 0.03 mm off beside one foot of the tray's wrap, within the allowance.

## The size numbers in our editor

Our own rule, not Pacdora's place (31 December 2026): the arrows stay, and a number that comes out under about 1.2 % of the sheet, or stands on a cut or a crease, goes to the nearest free place in its panel or the one beside it, off every line, arrow and other number (`withReadableNumbers` in `dielineAnnotations.ts`, `readableNumbers.test.ts`). Here the height, at 184 x 104 x 33.575 in the inside view and at 1000 x 600 x 25, x 60 and x 120. On a very narrow box (90 x 104, 90 x 600) some find no place and stay.

## Not checked

- Inches: what the entry fields hold, above all the Thickness number; the lines of the pieces one by one (sizes, summed lengths and the print edge's box and length were compared).
- The 3D at other sizes than the default and 184 x 104 x 120.
