# Book box with handle (Pacdora 361030)

Status: every size and board read is **equal**: 305 in millimetres, 3 in inches, and 4 typed as Inner or Outer dimensions; cut, crease
and print edge; and 6 more in inches in the three size modes, cut and crease. What is open is at the end. Read on 30 and 31 December 2026.

- Page: https://www.pacdora.com/dielines-detail/custom-dimensions-book-box-with-handle-box-case-luxury-box-dieline-361030
  (a search for the number gives this one result, "Book box with handle dieline 361030")
- Default: 184 x 104 x 42 mm, Manufacture dimensions, 2 mm board. Length, width and height are set freely, one by one.
- No material menu and no Details tab: only Custom size, Custom thickness and Size mode (Manufacture, Inner, Outer).
- Info tab, read in 0.5, 1, 2, 3 and 4 mm: Inner L - 2t, W - 2t, H - t; Outer L + 13, W + 2.5 + 2t, H + 2.5 + 2t
  (180 x 100 x 40 and 197 x 110.5 x 48.5 at the default).
- Code: `styles/rigidBookHandle361030.ts`, style `rigid-book-handle`; test `rigidBookHandle361030.test.ts`
- Readings: `book-box-with-handle-361030.json` in `fixtures/dielines/sweeps/` and `fixtures/dielines/print-edges/`, and
  `fixtures/dielines/book-box-with-handle-361030-board-range.json`; the lines themselves of 116 pieces in
  `fixtures/dielines/book-box-with-handle-361030-lines.json`; the size modes and inches in
  `fixtures/dielines/book-box-with-handle-361030-modes-and-inches.json`

A tray stands on the bottom of a one-piece cover, which goes round its back and over its top and shuts on its front with a flap; two
magnets hold it, and a handle's slot is cut through the flap. An inner cover, creased once, stands behind the tray's back wall and
lies over the goods, on a support board.

## Pieces, in the page's order

| Pacdora's name | Our part | Size at L x W x H in board t |
| --- | --- | --- |
| Hard board paper of interior box | `base-board` | L + 2H by W + 2H, corners cut off at H/2; two seats of 15 mm for the magnets |
| Wrapping paper of interior box | `base` | face about L + 0.7 by W + 0.7, wall about H + 0.3, strip over the edge, turn-in; in two sheets on a high box |
| Hard board paper of cover box | `lid-board` | L + 6 long, half of each magnet's round marked in the flap; flap and spine H + 1.5 + 2t, top and bottom W + 1.5 + 2t |
| Outside - Wrapping paper of cover box | `lid` | 0.3 past the board all round; strip and turn-in together 18 + t |
| Inside - Wrapping paper of cover box | `lid-liner` | L - 9.4 long: the flap less 2.7, the top, and 30 of the spine (the spine less t at most) |
| Interior cover board | `interior-board` | L - 1.5 - 2t; lid W - 1.8 - 2t, back H - 1.2 - t |
| Outside - Wrapping paper of interior cover board | `interior-wrap` | the same with strip and turn-in, 18 + t; none at its foot |
| Inside - Wrapping paper of interior cover board | `interior-liner` | a board short of its edges, 1.5 at most |
| Interior support board | `support-board` | L - 1.5 - 2t by H - 2.4 - 2t less that margin |
| Wrapping paper of interior support board | `support-wrap` | the same with strip and turn-in, 18 + t; none at its foot |

The magnets sit 27.5 from the tray's two ends, 22.5 up its front wall (half of H at most), and 1 lower on the cover. **Up to L 90 the second
lies against the first**, 42.5 from the same end (90 and 90.1 read). On the cover's board, 3 longer at each end, Pacdora moves the second mark by
those 3 and not the first; ours is the same, so the two pairs do not lie on each other exactly, there or here.

The handle's slot is 80 long and 30 high (half the flap on a low box), and shorter on a short box, where it keeps 7.5 from the magnets.
Under about L 102 the slot is shorter than its two rounds are wide: Pacdora draws the rounds crossing, and so do we. Our 3D view cuts
the round hole that leaves.

## The tray's wrap

- **One sheet** up to H 100, and **two sheets** over it, as long as L + 2W is under 640. Read on both sides: H 100 and 100.5; 431 and
  432 x 104 (639 and 640), 432 x 103.9 (639.8), 184 x 228 (640), at H 160 428 and 432 x 104. A wider or longer box stays in one sheet at any height.
- Two sheets: a belt round the front and the two sides with an ear at each end, and a strip over the back. Walls 0.3 and the front 0.6
  longer than the boards, all 0.6 higher; the front's turn-in is H - 10, so it lines the wall almost to the floor. The strip is L - 0.4.
- Turn-in 20, and 15 under L 100 (99.5 and 100 read); half of H at most, whole millimetres.
- Corner ears 20, and 25 from H 150 (149.8 and 150 read); half of H at most, whole millimetres.
- The strip over the edge is the board in tenths and 0.1: 0.7 at 0.55 to 0.63 mm, 0.9 at 0.75. Pacdora divides in floating numbers, so it is
  1.0 at 0.95 and 1.5 at 1.45, but 1.2 at 1.05.
- Wall: H + 0.3 with the digits after the tenth cut off, as on 36201102; in floating numbers, so 32.3 gives 32.5. **One size is off that
  rule: at exactly H 32 Pacdora's wall is 32.2**, not 32.3. It is so at every size and board read there: 184 x 104 in 1 and 2 mm (the
  second read twice), 200 x 150 in 3 mm, 90 x 60 and 420 x 320 in 2 mm. The heights round it follow the rule (31.5, 31.9, 32.1, 32.2,
  32.3, 32.4, 32.7, 33.6), and so do 64, 128 and 256. It is written down as that one height (`trayWall`). The turn-in is not the cause: it
  is 15 at 90 x 60 and 16 at the others. **Why 32 is not known**: over 200,000 floating sums (30 December 2026: H with the 0.3 in parts and
  in several orders, the board or a place on the sheet added and taken off, trips through inches, points and pixels, cutting, `floor` and
  rounding) gave none that has 32.2 at 32 and leaves the other walls right. The other nine pieces go on evenly through 32. Read on 36201102 too (31 December 2026): 32.2 as well.
- Its nick: half the board to the tenth below, 0.5 at most; 1 from 3 mm and 1.5 at 5 mm.

## Compared

- 305 of 305 rows equal: sizes within 0.02, crease 0.1, cut 0.15 mm; print edge sides within 0.03, length 0.15 and its area. They are
  204 sizes from 50 x 50 x 25 to 2000 on each side; 52 boards from 0.5 to 4 mm at the default, 19 from 0.5 to 5 mm at 420 x 320 x 150 and
  22 from 0.5 to 4 mm at 184 x 104 x 120 (two sheets).
- The rules were written first and then tried on 8 sizes read afterwards, with decimals in all four numbers (133.3 x 97.7 x 51.4 in 2.35 mm
  and the like): all 8 were equal at once in these sums.
- **Those sums cannot see a mark in the wrong place.** So the lines of 170 drawn pieces at more than 40 sizes were laid on ours, corner by corner (116 of them are kept in
  the fixture and in the test). That
  found the second magnet 3 mm off on the cover, and in quite another place on a box up to 90 long, and the print edge 0.09 mm off at one corner of the
  tray's wrap from 3.3 mm board on; all are put right. Now every corner of the cut and the place of every crease (not where it begins and ends) is within 0.03 mm. At the
  default all ten pieces are compared whole, cut, creases with their ends and print edge, within 0.02 mm (`fixtures/dielines/whole-defaults-rows-163-172.json`, `wholeDefaults.test.ts`). One corner of a print
  edge is not: 0.09 mm at 310.4 x 205.6 x 123.4 in 3.3 mm, where Pacdora's own tidying meets a tie (a step of exactly 0.1).
- For the two largest boxes the print edge's area is taken from the page's printed corners, as the page's own path is too coarse there.

## Limits and boards

- Smallest: 50 x 50 x 25, read in 0.5 and 1 mm board, the thickest it takes there (40 x 40 x 20 typed becomes it). Largest: 2000 on
  each side (2100 typed becomes 2000).
- Custom thickness starts at 0.5 mm. Its top at all 204 sizes read is the rule of 366012 (`boxWithLidBoardTop` in boardRange.ts).

## Size modes

Typed as Inner or Outer dimensions, the numbers stay as typed in the drawing, and Pacdora draws the Manufacture size they come to by the
Info tab's rule: Inner 184 x 104 x 33.6 in 2 mm is drawn as 188 x 108 x 35.6, Inner 200 x 150 x 60 in 3 mm as 206 x 156 x 63, Outer 200 x
150 x 60 in 3 mm as 187 x 141.5 x 51.5 and Outer 300 x 220 x 90 in 2 mm as 287 x 213.5 x 83.5. All ten pieces are equal to ours at those sizes.
Another board leaves the typed numbers too (200 x 150 x 60 as Inner from 2 to 3 mm, 300 x 220 x 90 as Outer from 3 to 2 mm). Ours does the same:
`sizeMode` on the box, its rule in `lib/dieline/sizeMode.ts`; the stored size is always Manufacture.

**The limits are those of the numbers typed, in every mode** (31 December 2026, 1 and 9999 typed in each field; `sizeMode.test.ts`): 50 x 50 x 25
to 2000 x 2000 x 2000 as Inner and as Outer, whatever Manufacture size that comes to (Outer 50 x 50 x 25 in 1 mm is cut as 37 x 45.5 x 20.5,
Inner 2000 long in 2 mm as 2004). The board's top goes by the same numbers: 160 x 104 x 100 stops at 3 mm and 161 x 104 x 100 at 4, as
Inner and as Outer. Read on the tray's board at 19 steps; the ten pieces were compared at 2000 x 2000 x 2000 and 50 x 50 x 25 as Outer, in inches.

## Inches

The default switched to inches (7.2441 x 4.0945 x 1.6535, drawn as in mm), and 7.875 x 5.125 x 3.375 and 4.375 x 3.25 x 1.625 typed in 0.07
board: cut, crease, print edge and the three numbers equal, and the lines of the tray's and the cover's wrap at the last. Typed inches are
drawn to the hundredth of a millimetre and written back from it (7.875 as 7.8748). **An exact half goes down**: 4.375 is 111.125 mm and is
drawn 111.12 (`sizeToMm`); 8.125 x 5.625 x 1.875 in Manufacture, Inner and Outer and 9.375 x 6.875 x 3.125 as Outer do the same (31 December 2026, all ten pieces; the labels read off the picture). As Outer in inches 9999 becomes 78.7402 (2000 mm) in
each field and 0.1 becomes 1.9685 x 1.9685 x 0.984 (50 x 50 x 25), and both are drawn as ours (`inchModes` in the fixture). The pieces' names are the same in inches. The range beside Custom
thickness counts 0.0394 in to a millimetre (0.1576 for 4 mm); ours says 0.1575. Back in mm the box is 82.55 wide and 41.27 high, and
the default typed again is as it was.

## Size labels

Blue on the tray's board: the length three quarters down the floor, the height up the wall behind it and the width down the floor, both three
quarters across. Read from the arrows at 39 sizes, 0.750 at each but 184 x 104 x 2000, where the floor is 9 pixels high and 0.63 was measured.
Ours are at the same places; Pacdora moves a number beside its arrow where the piece is small, ours stays on it while it can be read. Our own rule, not Pacdora's place (31 December 2026): where a number would come out under about 1.2 % of the sheet, the arrow stays and its number goes to the nearest free place in the same panel or the one beside it, off every line, arrow and other number (`withReadableNumbers` in `dielineAnnotations.ts`, `readableNumbers.test.ts`). Here on low boxes (184 x 104 x 25) and at 1000 x 600 x 120. One that can be read but stands on a cut or a crease steps off it in the same size (the height at 184 x 104 x 33.5, 184 x 104 x 42 in the inside view, 1000 x 600 x 25 and x 60).
On a short box (90 x 60 x 30) the width's number is written a little smaller, so that it keeps off the fold beside it; a longer one, as
1.6248 in, also moves along the floor.

The ends (31 December 2026, 2 mm; 184 x 104 x 42, 500 x 400 x 42 and as Outer 120 x 80 x 42; 0.26 to 0.61 pixels a millimetre): on the creases in Manufacture, the height's from the wall's edge to its crease; 5 pixels short of them as Inner, 5 past them as Outer; ours is within 0.1 pixel (`arrowsInMode.test.ts`). A short arrow gives the whole 5 too: the height's at 500 x 400 x 42 as Inner keeps 1.5 pixels of 11.5, its heads one over the other. Ours does the same; under 10 pixels, where the page's ends pass each other, ours stop at the middle.

## Looked at in the editor (30 December 2026)

184 x 104 x 42, 90 x 60 x 30 and 600 x 400 x 150 in 2 mm: the flat sheet outside at all three and inside at the first, and the box open, half shut and shut. At 90 x 60 the two magnets
touch and the handle's slot is a pointed oval, as on Pacdora's own drawing there; in 3D that slot is drawn round. The catalogue picture
has the cover up and the inner lid half way (an eighth of the slider), so that the handle and the tray both show.

## 3D

Pacdora's slider, seen at every eighth from the front and from behind at the default: the tray stands still on the cover's bottom. First
the inner cover lies down on the tray (to 0.25), then the cover's top comes over with the flap straight out (to about 0.7), then the flap
shuts on the front. Ours does the same. Pacdora does not show the support board, nor do we.

## Not checked

- 3D at other sizes: Pacdora's view still showed the default's shape with 184 x 104 x 120 typed, so there is nothing to compare ours with. Ours
  was looked at there, open, half and shut. That the belt covers the front, not the back, is
  taken from the front's long turn-in; the page does not say it.
- Pacdora's 3D from below.
