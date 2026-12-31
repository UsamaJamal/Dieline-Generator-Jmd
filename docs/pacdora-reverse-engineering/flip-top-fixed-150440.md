# Custom dimensions flip top boxes fixed (150440)

2026-12-30. Status: **read to the end. Every box read is equal to ours in sheet, cut, crease and print edge, untouched, with sizes typed in Flap Details and in inches, but for one old bleed reading that two later rounds contradict. What still differs, and the few things the reading tool hid, are at the end.**

- Source: [Pacdora 150440](https://www.pacdora.com/dielines-detail/custom-dimensions-flip-top-boxes-fixed-dieline-150440), found by its number (one result), editor page read by hand on 2026-12-30. No DXF.
- Default: 333 x 101 x 41 mm, 1.5 mm E-flute, Manufacture dimensions, mm. Sheet 821 x 323.5 mm.
- Code: `styles/flipTopFixedDrawing.ts` (rules, lines), `strokedArc.ts` (how the print edge rounds an ear), `styles/flipTopFixed150440Profile.ts` (calipers, Details and its limits, inside and outside sizes), `styles/flip-top-fixed.ts` (panels, fold), `boardRange.ts` (menu and held cut by size).
- Test: `flipTopFixed150440.test.ts`; menu and stock by size in `materialMenuBySize.test.ts`. Readings: `fixtures/dielines/sweeps/` and `print-edges/flip-top-boxes-fixed-150440.json`.

## What was read, and from where

| Value | Where on the page |
|---|---|
| Sheet size, summed cut and crease, print edge (box, length, area) | measured on the lines of the page's own drawing |
| L, W, H of every row | **the entry fields**, read by a page script; a row whose printed numbers did not show the same L, W and H was marked and read again |
| Thickness of every row | **the entry field only**, by script: it is not printed on the drawing |
| The eleven Details values and their limits | **the entry fields of the Details tab**, by script (typed too low and too high, then the value the field was left with) |
| The Details numbers at 100 x 60 x 25, the numbers' places, the inch labels | printed on the drawing; at 100 x 60 x 25 the same as the fields |
| Stock, thickness ranges, the material menu, Info | texts of the material box and the Info panel |

**The first 89 rows** (those that carry Details values): first read with rewritten output, 20 of 89 read again plainly on 30 December, equal. The browser tool hides some plain numbers, and the page script of those rows rewrote the numbers to get them past that filter, which must not be done. The 20: E-flute at six sizes from 82 x 101 x 20.5 to 2000 x 2000 x 250, custom flute at 0.8, 0.9, 1.4, 2, 2.1, 2.7, 2.8, 3.4 and 4 mm, B-flute, and 350 g white at four sizes. Sheet, cut, crease and the print edge's box and length are the same to the last digit, its area to 0.0002 % (it is measured along points of the outline). Their Details values stood in fields. On 31 December every third of the other 69 rows (23: E-flute 7, white 7, F 1, custom flute 8) was read again off the drawing's own printed numbers with all groups open: ten values, the sheet, cut and crease of each, all equal. Bleed is not printed there. The four whole drawings were read again line by line in plain output: every number equal.

From now on no entry field is read by a script: sizes and typed Details values are proven by the numbers printed on the drawing and by the drawing itself.

275 untouched boxes (sizes from 80.6 x 40.6 x 20.6 to 2000 x 2000 x 500; every paper, N, F, E, B, C, BE, A and custom flute from 0.2 to 5 mm). On all of them the sheet and the creases are ours to 0.02 and 0.05 mm, on the 89 whose Details were read so are the eleven values. The print edge's box and length are ours to 0.02 and 0.05 mm. The summed cut is within 0.05 mm plus half a thousandth of the ear: the page's measure of a long round is that much off, 0.24 mm on 36 m at 2000 x 2000 x 500. Four whole drawings are compared line by line, both ways, to 0.02 mm; the default is one of them, and is in `fixtures/dielines/whole-defaults-rows-163-172.json`, `wholeDefaults.test.ts` too. Of a print edge the box, length and area were read, and one more whole: 600 x 300 x 100 on B-flute, within 0.0023 mm all along (`edgeLine` in the fixture). 146 more drawings were read with sizes typed in Details, and 22 on 30 December in plain output, their typed values taken from the printed numbers and the drawn lines.

## The drawing

L, W, H are the length, width and height, t the caliper, `end` = t to the nearest half millimetre.

- Base L x W. Back wall H high, front wall and liner drops `H - 2 end`, side walls `H - end`. Lid W + t deep, its front flap H.
- Each end: side wall, shelf, drop, rest. The two rests end on the middle of the base. A tongue cut in the shelf comes down at "Liner", the two edges beside it at L2.
- Liner 10 mm up to 0.8 mm board, 15 from 0.9, 20 from 2. SD1 10 up to 0.9, 15 from 1.
- L2 = half of `L/2 - liner`, to the whole millimetre but never past it. L3 = 2/3 of L2, whole, at least 10, at most `L2 - slant - t`.
- R1 t up to 0.75, then 0.75, 1 from 1.5, above 2 mm half the board's fit.
- Corner flaps 0.4 W, at most `H - 3 + t`, whole millimetres down. NX 2 (to 0.5 mm board), 3, above 2 mm the board's fit but at least 3. R = t, at most half of NX.
- Front flap side flaps 0.6 W, at most nine tenths of the front flap's own height at them, whole millimetres down. TRR a quarter of that, up.
- Bleed 5 mm on every stock: the outline's outer side moved out. When another stock is picked the page keeps the bleed it draws and only raises it to that stock's least one (3 on paper, 5 on corrugated). Read step by step at the default size: E-flute 5; white 5; 3 typed on white 3; E-flute 5; white again 5; 2 typed on white 3. The 5 on every paper here fits that (the box opens on E-flute), and so does a typed 8 kept from white to E-flute and back. The same where a size edit changes the stock: B-flute 333 x 50 x 41, width 49 typed, moves to 350 g white and the drawing keeps 5. (5 is also what white opens with here, so this step shows no more than that it does not drop to 3.) `HOLDS_BLEED` and `HOLDS_BLEED_OVER_SIZE` in `store/useEditorStore.ts`; a design that is opened keeps the bleed it was saved with.
- The gap under the back wall ends `1.5 R` above the base. Across, with `c = t - R` the middle of its round: the point where the line from the gap's corner touches the round; with R at half the board or less, the other touching point, mirrored about the round's middle (`2c - x`). Read as lines at R 1.5 on 3 mm (NX 3 and 6) and 4 mm board, and at R 0.5 on 3 mm.
- The print edge's rounds are quadratic curves, cut by a path stroker in single precision. A quarter round stands right on its "sharper than a right angle" test, so the rounding decides whether an ear gets one curve or three, and left and right can differ on one sheet. `strokedArc.ts` does the same sum in the same precision: all 19 control points read from the page come out digit for digit. Only this box uses it so far; the others keep `movedCurve`.
- Where the box is lower than a third of its width the cut is held at 3 mm board (length to 210) or 2 mm (length to 160), whatever is picked.
- Height at most L/4: a shorter length typed lowers the height, in Inner and Outer mode by the length typed there (Outer 1500 on B: 375). Length and width to 2000, height to 500. In the modes neither the number typed nor the Manufacture size goes over that, and 9999 typed becomes the most: Outer 2000 x 2000 x 500 on white and B-flute, Inner 1956 x 1966 x 489 on B-flute; on white the drawing is that of 1979.4 x 1979.4 x 494.85 (its printed numbers were hidden from the reading tool). Least 80 x 40 x 20 plus the board's fit.
- The least typed as Outer is that size and what a length takes of the board, on the width too: 1 typed as width gives 41 on E-, 42 on B- and 43 on C-flute, though the outside there is 2.5, 5 and 7 wider. The width then goes to 350 g white, whose own least, 40.9, it does not pass. 1 typed as length or height: 81 and 21, 82 and 22, 83 and 23, on white 80.4 and 20.4. As Inner 80 x 40 x 20 on every board. Read in millimetres on 31 December 2026, a sitting of 50 steps typed into our form one after another, all equal (`flip-top-boxes-fixed-150440-least.json`, `inchSteps.test.tsx`).

## Flap Details

Ours keeps the page's limits. Where a lower limit passes the upper one the upper one holds, and the box's own value always stands until something is typed.

| Field | From | To |
|---|---|---|
| Liner | 10, above 0.8 mm board 15 | 20 |
| SD1 | 8, above 0.8 mm board 10 | 15 |
| L2 | Liner + 5 | half of `L/2 - Liner` |
| L3 | 10 | `L2 - slant - t` |
| R1 | 0.75 | t; where the cut is held, the held board |
| Corner flaps | W/15, whole, 10 at most | `H - 3 + t` whole, or half of W |
| NX | 2, above 0.5 mm board 3 | 3, from 3 mm board 6 |
| R | 0 | t, or half of NX |
| Front flap side flaps | 5, above 0.6 mm board 10 | the front flap's height there, or W less the corner flap |
| TRR | a tenth of the side flap, up | eight tenths of it, up |
| Bleed | 2, but drawn at 3 at least on paper, at 5 on corrugated | 10 |

The steps were read at 0.84 to 0.89 mm (Liner, SD1) and 0.65 mm (side flaps), R1's limit at 200 x 140 x 45 on C-flute, cut at 3 mm. The least drawn bleed goes by the material, not the thickness: at 0.8 mm custom paper goes down to 3 and custom flute stays at 5, on the same sheet. Bleeds of 0 to 10 were read on both. On 0.2 mm paper R1 takes nothing: 0.1, 0.2 and 0.75 typed leave it at 0.2 and the drawing as it is. The same at 100 x 60 x 25: white draws 8, 7, 5, 4 and 3 as typed and 2 at 3. A typed 8 stays when the stock is changed, from E-flute to white and back.

The numbers stand at Pacdora's places, bare as there, each within 0.15 of its own height, read at 333 x 101 x 41 on E-flute, 600 x 300 x 100 and 100 x 60 x 25 on white with all groups open (`flipTopFixedPlaces.test.ts`). The arrow of NX keeps the middle of the corner flap as the box draws it, also when another corner flap is typed.

Untouched values follow a new size or board, also with the Details tab opened first (three steps, 31 December 2026, `heldDetails.test.ts`). Once a field was edited they stay and are only held to the new limits. That holds for all of them as soon as one is typed, the board's own ones (R, R1, SD1) included, over a size, a size mode and a stock: read in one sitting of 17 steps on 31 December 2026, which `sizeMode.test.ts` repeats (`HOLDS_DETAILS` in `useEditorStore.ts`).

In a size mode the numbers rise to the mode's least by themselves when it is picked: Inner 80 x 40 x 20 becomes Outer 80.4 x 40.9 x 20.4.

## Materials

- Every white, art, kraft but for 120 g, custom paper (0.2 to 0.8, art to 0.5), N to A and custom flute; every double and triple wall greyed. Fewer flutes by size: 33 menus in `material-menu-by-size.json`. A needs 230 of length and a wide enough box (252 at 600 long, 412 at 1000), C and BE 180 of length.
- Picked at N 1 (0.8 to 1), F 1.2 (1 to 1.2), E 1.5 (1.1 to 2), B 3 (2.5 to 3), C 4 (3.5 to 4), BE 4 (4 to 5), A 5 (4.5 to 5), custom flute 1.5 (0.8 to the menu's last flute).
- A size that greys the stock moves it on: 29 readings in `stock-after-resize.json`.

## Info and inches

- Inside: `L - 2 Liner - fit`, `W - 2 SD1 - fit`, `H - fit`. Outside: two boards less that fit on every side, and the cut board once more on the width. Read at seven sizes and boards, and at the default with Liner 20 and with SD1 10 typed (only the inside changes), all held by the test. All three size modes exist there, and in our editor since 31 December (`lib/dieline/sizeMode.ts`), by this rule.
- Inches: the drawing stays in millimetres. The default (12.7362 x 32.3228 in of sheet), 12 x 6 x 2.5 in and 7.3 x 5.1 x 1.85 in were read: drawing, print edge, the sheet's two labels and, at the default, Info (`flip-top-boxes-fixed-150440-inches.json`, held by the test). The numbers' places are the same as in millimetres.
- Inches again, 31 December 2026: 69 steps typed into our form one after another as on the page, all equal in numbers, sheet, cut, crease and print edge (`inch-steps.json`, `inchSteps.test.tsx`; the numbers read off screenshots). Manufacture; Inner on E-flute, 350 g white and B-flute; Outer on B-flute and, in 26 of them with the least and the most, on E-flute; 9999 and .1 in the fields; Liner 0.7 and L2 2.375 typed. Exact halves go down: 12.375 x 5.125 x 2.375 is written 12.3748 x 5.1248 x 2.3748.
- The stock kept after a size edit goes by the numbers shown: Inner 40 mm wide is brought from E- and B-flute to 350 g white, though the box is 72 and 74 wide in Manufacture. Ours went by the Manufacture size until then (`boardTopAsShown`). The material menu itself was not opened in Inner or Outer.

## Fold

The order of Pacdora's 3D (its slider at nine places): the side walls come up with their liners, which are down at 0.46, the corner flaps turning in meanwhile; the front and the back wall stand at 0.55; the ears turn; the lid goes over from 0.65 and is nearly down at 0.85; the front flap goes in last. Ours has the same steps at the same places.

- **What crosses, as on the page:** the liner is down before the front and the back wall rise, so their corner flaps pass through its shelf, just inside the side wall, between 0.46 and 0.55. On 4 mm board the front ones pass the liner's front flap too. No bend helps: a corner flap's far corner swings higher than the wall, and the shelf hangs from the top of the side wall right beside it, so it would have to stand up again. Nothing else crosses on 0.5 and 1.5 mm board, and nothing once the walls stand.
- **Our timing inside that step:** the two liners come down one just after the other. Both at once, their ends would swing 4 mm (default) to 117 mm (2000 x 1000 x 500) past each other over the middle.
- Shut, the shelf hangs `end` under the lid and the ear only R1, so an ear's top stands above the shelf by the difference: 0.5 mm on E-flute, 1.5 mm on 4 mm board. That comes from the creases as Pacdora draws them and is less than the board is thick.

## Size arrows and our own editor

- In Manufacture dimensions the arrows go from crease to crease. As Outer they end about 5 pixels of the screen past the creases, as Inner about 5 short of them, at any scale of the drawing (seen on E-flute, B-flute and white, and the same on 36101108). Ours does so on the boxes of rows 163 to 172 that have modes, at every zoom (`arrowsInMode` in `dielineAnnotations.ts`, `arrowsInMode.test.ts`); the page's arrows were measured on the others as well, each in its own document. A short arrow gives the whole 5 pixels too (read on 361030 and 10201801); under 10 pixels, where the page's ends pass each other, ours stop at the middle.
- Looked at in our editor on 31 December 2026: the default flat, zoomed in, folded at 50, 71 and 100 %, as Outer; 1000 x 41 x 41 and 1000 x 600 x 41, flat and folded. On the last one the three numbers were too small to read; since then each is as large as its own place takes (`flipTopFixedPlaces.test.ts`), and seen again they can be read. At the least height, 1000 x 600 x 22, the length's was still tiny and the height's could not be read: on a wall that low both now stand on the floor in one row, the length's under its arrow, the height's below its own (outside and inside view looked at). Our own rule, as on 128024; the arrows stay where the page has them. A low box whose floor is too narrow for that row keeps the small numbers.

## Differs

- Where two Details numbers run into each other on Pacdora's sheet, on low boxes, ours moves one: Corner flaps and the side flaps over their arrow, R under a long NX in inches.
- The arrow of the length stands three quarters of the height under the crease of the back, so on the front where the base is narrower than that (seven boxes read on 31 December 2026, 333 x 50 x 83 to 600 x 300 x 150, `lengthArrow` in the fixture; the three read before fit too). Ours stands there as well, but keeps off the front's crease where its number would sit on it.
- One old reading at 100 x 60 x 25 (350 g white, Bleed 2 on the tab) says 5. Read again on a fresh page, 2 typed after 3 is drawn at 3, and ours follows that. The rule for a change of stock does not explain it: the 2 was typed on white itself, after 5, and on 181230 the same step is drawn at 3. The old number is kept in the fixture, and the test names the row.
- Two drawings on E-flute with values typed before on paper (600 x 300 x 100 and the default) are equal with R at 0.2, the value the 0.2 mm paper had left; the Details tab itself was not printed there.

- In one sitting in inches the page said Outer in its size mode menu and went on drawing Inner, with Inner's numbers and limits, until Manufacture was picked. A slip of the page, not copied.

## Not checked

- Outer in inches on paper but for the least length. In millimetres both modes were read on 31 December 2026 in 26 steps (E, B and white, a size at a time, the least sizes, with and without a flap size typed) and in 18 more at the largest ones, all equal in sheet, cut and crease: `sizeMode.test.ts`.
- What the page does with an Outer box too large for Inner (2000 x 2000 x 375 on B-flute, then Inner): it drew the largest Inner box, as ours does, but wrote the Outer numbers on it (2002 x 2005 x 381) and drew the next sizes typed as Outer ones until a mode was picked again. Taken as a slip of the page, not copied.
- The default box's L, W and H as printed in inches: the reading tool hid them. Of the Details numbers in inches Liner, SD1, L2, L3 and R1 were read, at 12 x 6 x 2.5 on 350 g white, and are equal.
