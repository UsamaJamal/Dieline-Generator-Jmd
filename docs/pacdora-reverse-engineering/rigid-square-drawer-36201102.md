# Square drawer gift box (Pacdora 36201102)

Status: cut and crease **equal at 339 of 339** sizes and boards read, and at eight typed inch sizes. Print edge equal at
332 of 339; the seven that differ, and the few things not read, are listed below. Read on 30 December 2026.

- Page: https://www.pacdora.com/dielines-detail/custom-dimensions-square-gift-box-sliding-square-box-dieline-36201102
  (a search for the number gives this one result, "Square drawer gift box dieline")
- Default: 100 x 100 x 25 mm, Manufacture dimensions, 2 mm board. Length and width are set freely, one by one.
- No material menu and no Details tab: only Custom size, Custom thickness and Size mode. Its left tabs are Dielines, Basic, Info and More.
- Size mode has one choice, Manufacture dimensions. The Info tab gives only "Manufacturing", the typed size (read at 100 x 100 x 25
  in 2 mm, 40.5 x 30 x 20 in 0.5, 400 x 300 x 200 in 7 and 2000 x 300 x 60 in 6): no inner or outer size, so ours has none either.
- Code: `styles/rigidSquareDrawer36201102.ts`, style `rigid-square-drawer`; test `rigidSquareDrawer36201102.test.ts`
- Readings: `fixtures/dielines/sweeps/` and `fixtures/dielines/print-edges/square-drawer-gift-box-36201102.json`,
  `fixtures/dielines/square-drawer-gift-box-36201102-inches-and-labels.json` and `-board-range.json`

## Pieces, in the page's order

| Pacdora's name | Our part | Size at L x W x H in board t |
| --- | --- | --- |
| Hard board paper of interior box | `drawer-board` | L + 2H by W + 2H, corners cut off at H/2 |
| Outside - Wrapping paper of interior box | `drawer` | face about L + 0.7 by W + 0.7, wall about H + 0.3 (see Roundings), edge strip, turn-in H - t + 5 |
| Inside - Wrapping paper of interior box | `liner` | L - 1 - 2t by W - 1 - 2t |
| Hard board paper of exterior box | `sleeve-board` | strip L + 1 + t long; faces W + 2 + 2t, H + 2 + 2t, W + 2 + 2t, H + 2 + t; the end piece 20 mm left of it |
| Wrapping paper of exterior box | `sleeve` | faces 0.3 wider than the board's (the last 0.9), 0.6 longer |

## Roundings of the tray's paper

Pacdora cuts off or counts up the digits of a floating sum, so the last tenth is not always the rounded one:

- Face: the side + 0.65, up to the next tenth. 100.7 at 100, 130.9 at 130.17. A side ending in a half tenth mostly gives
  the lower tenth (109.7 at 109.05, 413 at 412.35) and sometimes the upper one (142.8 at 142.05, 110.9 at 110.15). The rule
  was found on 24 such sides; twelve more sides read afterwards (50.15 to 777.75) came out as it had foretold.
- Wall: H + 0.3, the digits after the tenth cut off. 60.4 at 60.1 but 62.5 at 62.3, 63.6 at 63.4, 150 at 149.7.
- Edge strip: t + 0.5 to the tenth below; a tenth less at 0.6, 1.4, 1.9, 2.4, 2.9 and 3.4 mm. Every tenth from 0.5 to 7 mm was read.

## What steps, and where it was read

- Mouth turn-ins: 15 up to L 150, 20 from 151 to 250, 30 from 251; half of either face at most (18.15 on a wall 20 high in
  7 mm, 27.65 at W 47 in 3 mm).
- End turn-ins: 15, and 20 once L or W is over 200 (200 and 201 read on both); a third of H + 2.3 + 2t and a quarter of L
  and of W at most, to the whole millimetre (10 to 15 at L 41 to 59, 8 at W 30).
- Closing flap: 20, a quarter of H + 2.3 + 2t where that is more, 25 at most, half of it on a low box.
- Tray corner ears: 15 under H 150, 20 from 150 to 200, 30 from 201 (149.8 and 150, 200 and 201 read); half of H and half
  of W at most, whole millimetres (17 at W 35, H 250).
- Teeth of the sleeve's board: the pitch is a fifth of L, to the whole millimetre (20 at 99, 42 at 211).
- The tray paper's nick: 0.3 at 0.5 to 0.6 mm, 0.4 at 0.63 to 0.72, 0.5 from 0.75, 1 from 3, 1.5 from 5, 2 at 7 (1.5 at 6.95).
- Its step: none under 1 mm, 0.5 from 1, 1 from 3. Read at 0.98 and 1, and at 2.95 and 3.
- The slanted reliefs' foot: 2.5 mm or the board, half the tray's lining (H - t) at most: 6.5 at H 20 in 7 mm. That one
  size is the only one read where the cap counts.

## Compared

- Cut and crease: 339 of 339 rows equal (size 0.02, crease 0.1, cut 0.15 mm). Every tenth from 0.5 to 5 mm and boards
  between the tenths at 130 x 170 x 60, every tenth from 4.5 to 7 mm at 400 x 300 x 200, sizes in tenths and hundredths,
  every side from its least to 2000.
- The default whole, all five pieces, cut, creases and print edge both ways, within 0.02 mm: `fixtures/dielines/whole-defaults-rows-163-172.json`, `wholeDefaults.test.ts`.
- Line by line (`fixtures/dielines/square-drawer-gift-box-36201102-lines.json`): on the eight sizes kept whole (0.5 to 3 mm, up to 211 long) every
  cut, loose mark, crease and print edge lies within 0.005 mm of Pacdora's, both ways, and on seven more single pieces (the sizes with a
  tie, below) every cut line does. Since 31 December 2026 also whole, all five pieces with creases: 400 x 300 x 200 in 7 mm, 777.75 x 310.4 x 150 in 4, 60 x 47 x 20 in 1.2, 100 x 100 x 32 and 130 x 170 x 32 in 2: all equal.
- Height exactly 32 (read 31 December 2026 at 100 x 100 and 130 x 170 in 2 mm): the tray paper's wall is 32.2, not the 32.3 of the rule, as on 361030. Ours drew 32.3 until that day; it is in `wallOf` now, for both boxes. No reason was found.
- Print edge: 332 of 339 rows equal. The line's extent is the same on the other seven too.

### Print edge: the seven rows that differ

- 130 x 170 x 60 and 130 x 45 x 60 in 5 mm: Pacdora's line round the tray paper runs 11.6 mm out over itself and back in two
  places. Ours does not, so it is 46.4 mm shorter. The printed area is the same.
- 400 x 300 x 200 in 5.5 mm: the same on the sleeve's paper in one place, 16.4 mm out and back. Not there in 5.4 or 5.6 mm.
- 130 x 170 x 60 in 0.72 mm: Pacdora takes the sleeve's rounds in 15 degree pieces there, and in 18 at 0.7 and 0.75. Ours is 0.33 mm longer.
- 130 x 170 x 60 in 3.45 and 3.46 mm: at one corner of the tray paper Pacdora keeps a point exactly 0.1 mm off the line, and
  drops it at the other three. Ours drops all four: 2.7 mm2 in 104548.
- 400 x 300 x 200 in 5.4 mm: the same kind, 18.8 mm2 in 710973.

Where they come from: the full cut and green paths of all seven were read. They are Pacdora's own rule (rounds in 18 degree
pieces, points within 0.1 mm left out, 3 mm out with sharp corners) meeting an exact tie, which its floating sums decide:

- 5 and 5.5 mm: two moved edges fall on the same line but for 0.00000000000001 mm (126.8 and 126.80000000000001), and its merge
  leaves the zero-width way out and back.
- 3.45, 3.46 and 5.4 mm: the straight beside a round is exactly 0.1 mm, the limit itself, and which end stays differs from corner to
  corner: 1, 1 and 2 of the tray paper's corners.
- 0.72 mm: a quarter round is exactly five pieces of 18 degrees, and there it was cut in six.

Eight ways of leaving points out (one pass, repeated passes, by distance first, Douglas-Peucker) were tried on Pacdora's own cut
numbers; none gave these corners. So no rule was added and nothing is kept per size: these seven stay different.

## Limits and boards

- Smallest: L 40, W 30, H 20. Largest: 2000 each. The same in 0.5, 2 and 4 mm board (1 and 99999 typed; L 2000 in 6 mm too).
  Pacdora warns "The dimensions you define may cause printing errors" at 300 x 41 x 60; ours has no such line.
- Custom thickness starts at 0.5 mm at every size. Its top, one rule for all 215 sizes read (`squareDrawer36201102BoardTop` in
  boardRange.ts): 1.5 at L 40 (5 already at 40.5); over L 300, 7 where W is two fifths of L or more and 6 where it is less (160 and
  159 at 400, 400 and 399 at 1000), whatever the height; up to L 300, 5 where H is a third of W or more and 4 where it is less
  (43 and 44 at W 130, W 180 and 181 at H 60). The last 11 sizes were read after the rule was written and came out as it said.
- `validateParams` refused every board over 6 mm, so 6.1 to 7 mm gave no drawing and no 3D in the editor though the range offered them; 7 mm is
  let through for this box since 30 December 2026.
- A size that makes the board too thick brings the board down to the new top (7 to 6 mm at 400 x 30 x 60), as ours does.

## Inches

Typed inches are drawn to the hundredth of a millimetre: 5.125 is 130.17 mm and then shown as 5.1248, a 0.125 board is 3.17 mm. The
default and three typed sizes were read (3 x 4 x 1.5, 5.125 x 3.3 x 2.2, 12.5 x 9.4 x 2.1 in 0.125): numbers, cut, crease and print
edge equal. On 31 December 2026 five more, typed one after another from the least size: .1 in each field gives 40 x 30 x 20 mm
(shown 1.5748 x 1.1811 x 0.7874, the board down to 1.5 mm), 9999 long 2000 mm, then 10.125, 7.875 and 2.375, whose halves go down
(shown 10.1248 x 7.8748 x 2.3748). Typed into our form the same way all five are equal in numbers, cut, crease and print edge
(`fixtures/dielines/inch-steps.json`, `components/editor/inchSteps.test.tsx`; the numbers were read off the drawing's screenshot).
Once, right after the page had loaded, it took 9999 literally (9999 in long); typed again it was 2000 mm. A slip of the page, not copied.
The range beside Custom thickness counts 0.0394 in to a millimetre (0.0197 to 0.1970 for 5 mm); ours is 0.1969.

## Size labels

On the tray's board: L three quarters down the floor, W three quarters across it, H a quarter across the back wall. Arrows equal at
six sizes, low, narrow, small and large. Pacdora's numbers may stand over the board's edge or outside their piece; ours are put
inside it, so where a wall is low the H number is on the other side of its arrow. Pacdora shows no overall sizes.

## 3D

Pacdora's drawer comes out to the right in a straight line, evenly along the slider, one and a half times the box's length when
fully open; the sleeve stands still. Seen at 100, 77, 60, 33, 13 and 0 % at the default, and shut at 40.5 x 30 x 20 in 0.5, 300 x 200
x 60 in 4 and 400 x 300 x 200 in 7. Ours now opens to the right too (it went left), with the same travel
(set for this box alone since the merge of 30 December, which had shortened every rigid drawer's to 0.72 of the length). Compared by eye.
Turned round on the page on 31 December 2026, at the default: shut, the drawer stands about one board inside the mouth (some 2 mm by the
pixels), as ours; the back is closed and plain with a thin line along its top edge, shut and open, and so is ours. From below the page
does not draw the drawer's floor, so one looks through it; ours has the floor, on purpose. The thin line
ours showed a board below the top along the front side, where Pacdora's is plain, is gone since 30 December 2026: it was the outline of
the top plate's lower edge, which reaches over the side's board (`plainSleeveCorners` in `lib/three/assembly.ts`, this box only; the
other drawer boxes keep it, theirs was not compared).

## The size numbers in our editor

Our own rule, not Pacdora's place (31 December 2026): the arrows stay, and a number that comes out under about 1.2 % of the sheet, or stands on a cut or a crease, goes to the nearest free place in its panel or the one beside it, off every line, arrow and other number (`withReadableNumbers` in `dielineAnnotations.ts`, `readableNumbers.test.ts`). Here the height, at 100 x 100 x 20 to 25 and at 1000 x 600 x 60 and x 120. On a very small box (50 x 50, 50 x 100), and at 100 x 100 x 60 in inches, it finds no place and stays on the line.

## Not checked

- How deep the shut drawer stands in the sleeve's mouth to the tenth of a millimetre, and the 3D from the back and from below at other sizes than the default.
- The panels' folding order: Pacdora's 3D shows only the finished box sliding open.
