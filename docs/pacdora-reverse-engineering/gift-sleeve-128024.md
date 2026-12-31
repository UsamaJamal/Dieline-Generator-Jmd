# Gift sleeve box (128024)

2026-12-30. New product `gift-sleeve-box-128024`, new style `gift-sleeve-128024`. The older gift sleeve box, 128022 (`gift-sleeve`), is a different drawing and is not touched.

- Source: [Pacdora 128024](https://www.pacdora.com/dielines-detail/custom-dimensions-packaging-drawer-box-dieline-128024), "Gift sleeve box dieline" (one result for the number in the site's own search), read on the editor's own drawing on 2026-12-30. No DXF was exported.
- Defaults: Manufacture 200.6 × 110.6 × 50.6 mm, 350 g white paperboard 0.5 mm.
- Code: `resources/js/lib/dieline/styles/giftSleeve128024Drawing.ts` (every line, by rule), `gift-sleeve-128024.ts` (panels, fold), `giftSleeve128024Profile.ts` (default, limits, Details, Info sizes), `giftSleeve128024Flaps.ts` (Details panel).
- Readings: `resources/js/fixtures/dielines/sweeps/gift-sleeve-box-128024.json` (172 rows), `resources/js/fixtures/dielines/print-edges/gift-sleeve-box-128024.json` (162 rows), `resources/js/fixtures/dielines/gift-sleeve-box-128024-details.json` (129 rows with Details typed, 60 later sizes and boards, 2 sizes in inches). Test: `resources/js/lib/dieline/giftSleeve128024.test.ts`.

## Result

| read | rows | equal |
| --- | --- | --- |
| sheet size, cut length, crease length: 78 sizes, 17 stocks, 0.2 to 2 mm | 172 | 172 (sheet ≤ 0.02, crease ≤ 0.1, cut ≤ 0.15 mm; 3 rows at 2000 × 2000 × 2000 have their own allowance, see below) |
| the default's whole drawing, cut, creases and print edge, line on line both ways (`fixtures/dielines/whole-defaults-rows-163-172.json`, `wholeDefaults.test.ts`) | 1 | 1 (cut and crease within 0.002 mm, print edge 0.012) |
| corners and creases of one of each mirrored set of pieces, theirs on ours, 9 of those rows (none the default) | 9 | 9 (within 0.006 mm) |
| Details values | 172 | 172 |
| print edge: box, length, area | 162 | 162 |
| every length written on the drawing | 162 | 162 |
| Info tab, inner and outer size | 6 | 6 |
| Details typed: sheet, cut, crease, print edge (six sizes, 0.5 and 1.5 mm) | 129 | 129 |
| later sizes and boards, the drawings of the Inner and Outer size mode among them: the same, and every length written where it could be read | 60 | 60 |
| three sittings step by step: one Details number typed, then a new size and board | 16 steps | 16 |
| typed in inches: N-flute (2 rows), and 350 g white, N- and E-flute in all three size modes (10 rows and 2 Details numbers, `inchRounding.test.ts`) | 14 | 14 |
| Details limits on 0.2, 0.8, 1 and 2 mm board, 0 and 999 typed in each field (`gift-sleeve-box-128024-limits.json`, `heldDetails.test.ts`) | 222 steps | 222 |
| Boxes 44 to 70 mm wide on E-flute of 1.5 to 2 mm (31 December 2026) | 9 | 9 |
| most and least of each size mode, and one sitting from F-flute through four white papers, art and 250 g kraft with a change to Outer on the way (`sizeMode.test.ts`) | 106 steps | 106 |
| the ears' slot at and beside the exact halves of its rule, 200 × 150 wide on F-flute and five papers (31 December 2026) | 31 | 31 |
| SD1 typed as Outer and as Inner (`heldDetails.test.ts`) | 37 steps | 37 |
| a large and a small size in each mode with typed Details held (`heldDetails.test.ts`) | 8 steps | 8 |

Stocks read: white 210, 250, 300, 350, 400 g and custom; kraft 190, 250, 350 g and custom; art 200, 350 g and custom; N, F and E-flute and custom corrugated board. Most sizes were read on 350 g white (61) and E-flute (41 rows, 32 sizes).

The page's cut is a little longer than ours on every row, 0.02 to 0.06 mm, and 0.20 to 0.26 at 2000 × 2000 × 2000. The browser measures a round as cubic curves, 1.41e-4 of its length too long for a quarter turn (measured in the page at radii of 2 to 400 mm), and our rounds are short straight pieces. With both taken into account (`pageLength` in the test) 59 of the 60 later rows are within 0.016 mm; 2000 × 2000 × 2000 on 0.2 mm art paper is 0.048 off, on 81 m of cut, which is not explained.

The later rows' print edge areas were summed on the page from 4000 points per ring, an equal way apart, which cuts the corners off (up to 10 mm² at 600 × 400 × 200, more on larger sheets); the test measures ours the same way. The page adds the two rings by the way each runs, so a row has their sum or their difference.

The ten rows without a print edge are paper read after a flute: the page keeps the flute's 5 mm bleed until it is loaded again or another bleed is typed (white 3, N 5, white 5, then 2 typed: 3). On a freshly loaded page paper has 3 mm. It stays over size edits, further papers and a change to Outer (23 steps of one sitting, 31 December 2026). Ours does the same (`HOLDS_BLEED` in `useEditorStore.ts`), print edges compared.

## The drawing

Two loose pieces on one sheet: the tray at the left, the sleeve 20 mm right of it with its top level with the tray's floor. L, W, H the size, t the board, `fit` = `lidFit(t)` (0.2 at 0.2, 0.6 at 0.5, 1 to 1.4, 2 from 1.5 mm). `round` is to the whole millimetre, a half going up; `half` to the half millimetre.

What the board changes:

| | up to 0.8 mm | over 0.8 mm |
| --- | --- | --- |
| corners | folded gussets | one flap each on the long walls |
| rim (the hollow walls' thickness) | 10, W/4 at most | 15, W/4 at most |
| tab on the floor | 15 | 20 |
| slot depth in the long inner walls | 1.5 | 3 |
| slanted side of the ears' slot | square to the line from the round's middle to the mouth | tangent to a round of min(t, 1.5) |

- The sleeve's room is 2 mm to 1 mm board, 2.5 from 1.01. Bleed 3 on paper, 5 on corrugated board, also on corrugated board of 0.8 mm.
- Tray, long walls: wall H − t, rim, inner wall H − 2t, tab. The wall starts a board in from the floor's corner, the inner wall at rim − t; round at the tab's root half(t), none under 0.25 mm.
- Tray, short walls: wall H, rim, inner wall H − t with a lock tab at each end: 25 long from a height of 80, else round(H/2), 18 at most; 3 deep, corners 2. Rim corner a quarter ellipse, rim by rim + t. The slot is 2 mm longer than its tab.
- Ears (reach = W/2 − rim + fit/2): slot mouth at round(¾ reach). Where that leaves less than the larger of 3 mm and two boards to the slot's far side it stands at that (4 mm on 2 mm board) and the slot's end is one round of half of it instead of t. Hook max(8, round(reach/3)) wide; slot round(0.75 × (H/2 − t) − t) deep from the ear's middle. **At an exact half the order of this sum decides**, because the page rounds what its own binary numbers give: 13 at 37.96 on 0.42 mm (13.5), 23 at 65.6 on F-flute (22.5). Read at 25 such heights on nine boards, 7 of them as Outer too: the way there does not matter, only the height. Of 15 orders tried, the other nine miss 7 or more of the readings; six ways to write this one give the same depth at every hundredth up to 2000 mm on 15 boards. Until that day ours rounded every half up, which was 1 mm too deep (8 mm of cut) at 1402 of the 3713 heights that give a half, and right at the rest and at every other height. Hook corners the smaller of max(2, round(hook/5)) and round(depth/4) (1 at 600 × 600 × 22 on 2 mm). Outer corner the smaller of round(hook/4) and round((H + 2t)/4), 2 at least. The front ears are the back ones moved, not mirrored: their slots open towards the rim.
- Paper corners: a square of H − t with a 3 mm round, its diagonal cut for the first half and creased beyond. The floor's crease and the gusset's overlap by a board at each corner, on Pacdora too: both are drawn.
- Corrugated corners: a flap round(0.4 W) wide, 2.5 mm off the short wall to 1.18 mm board and 3 from 1.2, with a round of min(t, half that gap) at its root.
- Sleeve L + room + t long; back H + room − t, top and floor W + room, front H + room, then the glue flap, its ends leaning 15°. Glue flap by the sleeve's width and height together: 13 under 125, 16 under 250, 19 under 300, 25 under 350, 35 under 400, 45 from there, never more than a millimetre under the back wall (21.1 at 2000 × 2000 × 20.6; also read on 1, 1.1, 1.5 and 2 mm).
- The print edge goes round the tray and round the sleeve without its glue flap. Its rounds are moved out in the page's own single precision (`exact` in `printEdge.ts`, as on 150440 and 10201801): with BR or BR2 at 0.1 two of the four ears' rounds are split and two are not, and ours was 0.32 mm longer with one of them so, and 0.63 with both, until 31 December 2026.

## Details panel

0.1 and 9999 typed in each field and the drawing read, at 200.6 × 110.6 × 50.6, 60.6 × 40.6 × 20.6 and 600 × 400 × 200 on 350 g white, and at 200.6 × 110.6 × 50.6, 62 × 42 × 22 and 600 × 400 × 200 on E-flute. The limits are rules in `giftSleeve128024Flaps.ts`:

| field | least | most |
| --- | --- | --- |
| inner side panel width (the rim) | 8 | 20, W/4 at most |
| fold offset | 0 | t |
| ear | round(reach/4) | reach − the larger of 3 and 2t (2 mm board: 4) |
| BR3 | t | 2; half of the ear's 3 or 2t, the slot's full round, once the ear is at its longest, and it stays so when the ear is made shorter again |
| B3 (hook) | 8 | reach − t |
| BW (slot depth) | (H/2 − t)/2, 5 at least | H/2 − t |
| BR | 0 | the smaller of round(B3/4) and round((H + 2t)/4), 2 at least |
| BR2 | 0 | the smaller of B3/2 and BW |
| SD1 | 1 | 2.5 |
| glue flap / GT | 5 / 0° | TD − t − 1 / the smaller of 45° and atan((TL/2 − t) / glue flap), TL the sleeve's length |
| locking tab / SL / SR / SL1 | 5 / 2 / 0 / 1.5 | round(H/2) / 4 / 3, SL and half the tab at most / 3 |
| body folded flap | 10 | 20 |
| tray flap / NX / R (board over 0.8 mm) | 15 / 2 / 0 | W/2 / 3 / the smallest of t, NX/2 and the fold offset |
| bleed | the stock's own | 10 |

- **Read again on 31 December 2026** (`limits` in the details fixture, 24 drawings, all equal in sheet, cut, crease and print edge). 0 typed in BR, BR2, SR, R and the fold offset is drawn as 0; until then ours stopped at 0.1. GT 99 beside the longest glue flap: 27.02° at 101 × 100 × 100 (flap 100.5), 32.26 and 32.09 at 150 × 150 × 150 on 0.5 and 1.5 mm (flap 120), 26.72 there with a flap of 149.5, 45 at 200.6 × 100 × 100; ours gave about 26.2 at the first. The Details tab shows GT to the hundredth, rounded, as the page prints it. NX goes from 2 to 3 on custom corrugated board of 1 and 1.2 mm too; at 0.8 mm there is no tray flap and no NX.
- R 0 and 0.1 were read on N-flute with sizes held that were not printed: the round is gone at 0 and there at 0.1, but those two drawings are not in the fixture.
- **What stays, over the board:** on custom corrugated 1 mm NX typed, then 0.8 mm and a number typed there, then 1.2 mm: the fold offset stays at the 0.8 it was shown with, and R with it. Nine drawings, repeated in `heldDetails.test.ts`. The number typed on 0.8 mm was noted by its place in the list, not its name; taken as BR3 every drawing after it is equal.
- The sleeve's three sizes take nothing typed: they are the tray's plus SD1, and typing SD1 moves the whole sleeve and nothing else.
- The fold offset moves the tray's corners and the ears' lower edge; the ears' slots stay at the middle of the inner wall.
- Pacdora keeps what a change pushed down when the change is taken back. Here a size that was not typed always is the box's own as far as the others leave it room: a saved design does not depend on the order in which it was typed.
- NX and R have no number of their own on Pacdora's drawing; ours stand at the corner flap when its group is open.

## Size limits

1 and 9999 typed in each field. Least: 60, 40 and 20 and the board's `fit`, so 60.2 × 40.2 × 20.2 on 0.2 mm, 60.6 × 40.6 × 20.6 on 0.5, 61 × 41 × 21 on 1 and 62 × 42 × 22 on 1.5. A thickness changed afterwards keeps the size. Most: 2000 each way, read on 0.2, 0.5, 0.9, 1.5 and 2 mm. The width is never drawn above the length, nor the height above the width: a larger one typed is drawn as the length, or as the width. When a size was cut down so (200.6 × 40.6 with a height left from before, drawn 40.6 high), Pacdora shows a red warning that the dimensions may cause a printing error; we show none.

Pacdora's Inner and Outer size modes draw the Manufacture size worked out from the one typed; ours has the three modes too (`sizeMode.ts`, `sizeMode.test.ts`). On 0.5 mm: Inner 200 × 110 × 50 is Manufacture 220.6 × 130.6 × 50.6 (length and width + 2 rims + 0.6, height + 0.6), Outer 200 × 110 × 50 is 197.1 × 107.6 × 47.6. Those drawings are in the fixture by their Manufacture size. Least Inner 60 × 40 × 20; least Outer 62.9 × 42.4 × 22.4 (Manufacture 60 × 40 × 20, below what the Manufacture mode takes). The outer width goes to the outer length − 0.5. Changing the mode keeps the typed numbers. The most is 2000 as Outer; as Inner what a Manufacture size of 2000 shows (1979.4 on 0.5 mm, 1968 on E-flute).

**Outer at its least on flute** (N at 1 mm, E at 1.5, F at 1.2; 31 December 2026):

- A box of 60 mm Manufacture length is cut in 1 mm board whatever is picked, with the room of its own board; only Outer goes there. 60.1 long is cut in its own board again. So 65 typed as Outer length on E-flute is shown as 64, 50 × 23.5 beside it as 49.5 × 23.
- A side typed at or under its least shows the least (64 long, 43.5 wide on E), but the sides that must not be larger go by the number typed, 61 and 41 at least: W 42 on N-flute is 43 wide and 42 high, W 1 43 wide and 41 high, L 1 is 64 × 61 × 61.
- As soon as a side is typed none stays under 60, 40 or 20 of Manufacture.
- Paper is the same rule: what goes along goes by the number typed, 60 or 40 mm and two boards less the board's room at least (60.4 and 40.4 on 350 g white at 0.5 mm, 60.2 and 40.2 on 200 g art at 0.2 mm; that sum is the 1 mm of N- and E-flute, 1.4 of F), to the tenth of a millimetre: 40.2 on 210 g white (0.27), 40.3 on 250 g kraft (0.33, rounded and not cut off) and on 300 g (0.42), 40.4 on 400 g (0.55), and a side typed under its least shows 62.9 × 42.4 × 22.4 on 0.5 mm and 62.4 × 42.2 on 0.2 mm. 18 steps, and 22 more on F-flute and those three white papers, then 7 on 250 g kraft, repeated in `sizeMode.test.ts`; all equal.
- The outside goes by SD1 as it stands in Details: with 1, 1.5, 2 and 2.5 typed as Outer the sleeve stays as it is and the tray moves; as Inner the tray stays and the sleeve moves. Read at 200 × 110 × 50 and 400 × 250 × 90 on 350 g white and on E-flute, 37 steps in one sitting, all equal (`heldDetails.test.ts`). Until 31 December 2026 ours kept the untouched room as Outer.
- The inside goes by the rim that stands in Details, not by the box's own: held at 15 mm on 350 g white, the default, 1000 × 600 × 100 and 100 × 70 × 30 as Inner are drawn 10 mm longer and wider in Manufacture than with the untouched 10. Ours went by the untouched one until 31 December 2026. Those three sizes in the other modes too, 8 steps with held Details in all, are repeated in `heldDetails.test.ts`.

In inches a typed size is turned to millimetres and cut to 0.01 mm (7.875 × 5.125 × 3.375 is drawn 200.02 × 130.17 × 85.72); an exact half of a hundredth goes down, 8.125 is 206.37. So does a Details number: 0.625 of glue flap is 15.87 mm, 1.375 of ear 34.92, and they are that when the unit goes back to mm. The least and most in inches are those in mm (0.1 and 9999 typed, Manufacture and Outer, on 350 g white).

## Materials

The same menu at 120.6 × 80.6 × 50.6, 200.6 × 110.6 × 50.6, 400 × 300 × 50.6, 2000 × 2000 × 22 and 62 × 42 × 22: on are white 210, 250, 300, 350, 400 g and custom, kraft 190, 250, 350 g and custom, art 200, 350 g and custom, N, F and E-flute and custom corrugated board. Greyed: 120 g kraft, B, C, BE and A-flute, every double and triple wall.

| stock | opens at | range |
| --- | --- | --- |
| N / F / E-flute | 1 / 1.2 / 1.5 | 0.8–1 / 1–1.2 / 1.1–2 |
| custom corrugated | 1.5 | 0.8–2 |
| custom white, custom kraft | 0.5 | 0.2–0.8 |
| custom art | 0.2 | 0.2–0.5 |

**What stays once a number is typed (31 December 2026).** Untouched, all of them follow the size and the board, also after the bleed alone was typed. As soon as any other one is typed, all the others stay as they were shown (0.5, 10, 15, 34 and 18 from the default box are still there at 400 × 250 × 90, on 350 g white and then on E-flute). They are held to the limits above, and come back when the size does: the ear is 83, 28 at 150 × 90 × 40 on E-flute, then 83 again. The sleeve goes by the tray in every case. Opening the Details tab without typing holds nothing. The tray flap, which only thick board has, is not held by a number typed on paper: picked on E-flute afterwards it is the box's own, and it goes on with the next sizes (100, 64, 128). Read in three sittings of 16 steps in all (sheet, cut, crease and bleed line at each, the printed numbers at 15: not noted where the glue flap was typed 26), repeated in `heldDetails.test.ts`; in our editor `HOLDS_DETAILS` in `useEditorStore.ts`. Until that day ours let the others follow, which was wrong. A design saved before it opens and is drawn as it was saved.

A size edit changes custom corrugated board to E-flute at 1.5 mm (read at 0.9, 1.5 and 1.8 mm) and custom white, kraft and art paper to 200 g art paper at 0.2 mm (read at 0.5 mm, kraft at 0.7 too; `resources/js/fixtures/dielines/stock-after-resize.json`). N, F, E, white 210 and 400 g and art 200 g stay.

## 3D

Read on E-flute at 200.6 × 110.6 × 50.6 and 200 × 200 × 200 and on N-flute at 61 × 41 × 21. Both long walls come up as one and roll over on the way (done at 21 % of the slider); then the ears and the corner flaps turn in (25 to 35 %), the short walls come up (to 51 %) and their inner walls fall in over the ears (to 75 %); then the sleeve folds on the right and slides on to the left. On board over 0.8 mm ours has that order and those moments, but for the front ears, which go 2 % of the slider ahead of the back ones with the corner flaps close behind them: Pacdora turns all of them at once, its hooks through each other.

Paper was read at the default size on 350 g white (ten places of the slider), 200 g art (twelve) and 350 g kraft (nine) on 31 December 2026, by eye, and is the same on all three; at 600 × 400 × 40 and 100 × 70 × 65 on 350 g white it was read at ten of those places the same day and is the same again. The place is the slider's own value, (pointer − 1352) / 70; its knob runs shorter than the track.

| slider | what is seen |
| --- | --- |
| 5.7 % | all four walls at 45° or a little more, the ears still in line |
| 12.9 % | walls upright, all four ears about 35° in, together |
| 20 % | ears about 70°, the short inner walls flat outward |
| 27 % | ears square, the long inner walls begin to lean |
| 38.6 % | long inner walls down, the short ones still flat outward |
| 44 / 50 / 58.6 % | short inner walls about 30° up / upright / flat over the box |
| 65.7 / 71.4 % | about 30° further / 15 to 20° short of down |
| 78.6 % | the tray is done |
| 91.4 % | the sleeve is still beside the tray, about 93 % its edge at the tray's rim |

Ours folds paper so since that day (`PAPER_STAGES`, and `GIFT_SLEEVE_128024_STEPS` in `assembly.ts` for the tray and the sleeve); the test holds each angle to 12° of the reading. The tray is done at 75 % in ours. How far the sleeve is folded between 75 and 88 % was read on flute only.

One difference for both boards, so that no face goes through another: on a box about as short as it is high the two short inner walls go one after the other. At height = length they still go through the opposite side while they turn, on Pacdora too (its two inner walls cross above the box). Flat and shut are clear.

## Labels

Pacdora writes the height across the short wall, on low wide boxes over its edges (600 × 600 × 22: 41.5 mm high on a wall of 22). It has no other place on a low wall: read at 600 × 400 × 22 (88 mm of text on 22 mm of wall) and 200.6 × 110.6 × 22 (28 mm on 22) on 2 mm E-flute, the number stands centred under its arrow, a quarter of the width down the left short wall, over both creases. Ours writes it inside the wall, and where no readable number fits there beside the arrow, on the floor. This is our own rule, not Pacdora's place: numbers stay inside their piece. On a large box whose wall would leave the height too small to read (1000 × 600 × 120) it stands beside its arrow too (`withReadableNumbers`). One that can be read but stands on a cut or a crease steps off it in the same size: at 200.6 x 40.6 x 35 and 700 x 40.6 x 20.6 the height.

The arrows of L, W and H end on the creases in Manufacture dimensions, 5.00 pixels past them as Outer and 5.00 short of them as Inner, at both ends (Inner and Manufacture at 1000 × 600 × 100, 200.6 × 110.6 × 50.6 and 100 × 70 × 30, Outer at the first and the last; 0.35 to 2.35 pixels a millimetre, 31 December 2026). `arrowsInMode` in `dielineAnnotations.ts` does the same.

## Not checked

- The papers not named above are drawn by the rule.
- Details limits on other boards than 0.2, 0.5, 0.8, 1, 1.5 and 2 mm, but for NX on 1.2 mm. Thicker board than 2 mm is not offered.
- Numbers the browser tool hid and which were therefore not read: some sleeve widths at 2000 mm long and three of the inch labels of the default size.
- What the form's fields show after a change; only the drawing's own numbers were read.
- The page's own cut length in its Info tab is 3425.91 at the default size; its drawing measures 3426.65, ours 3426.62. The Info number was not matched.
