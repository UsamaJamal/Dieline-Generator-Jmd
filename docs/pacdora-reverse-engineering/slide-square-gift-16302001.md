# Slide square gift box (16302001)

2026-12-24. New product `slide-square-gift-box`, new style `slide-square-gift`. There was no local geometry before.

- Source: [Pacdora 16302001](https://www.pacdora.com/dielines-detail/custom-dimensions-slide-box-gift-box-dieline-16302001), editor page, Info panel and material menu read on 2026-12-23 (`resources/js/fixtures/dielines/slide-square-gift-box-16302001-pacdora-info.json`: the page's own drawing on each of its 12 paper stocks at the default size).
- Geometry reference: 4 of Pacdora's own DXF exports, `resources/js/fixtures/dielines/slide-square-gift-box-16302001-*-reference.dxf` (80, 100 and 130 cubed and 130 × 130 × 140 on 350 g white, 0.5 mm). Units mm, X right, Y up, layers `cuts`, `folds`, `bleeds`.
- Later readings, taken after the rules were written: `slide-square-gift-box-16302001-pacdora-sizes.json` (150 cubed and 150 × 150 × 165 on 350 g white, 70 × 70 × 140 on 190 g kraft; cut and crease, no bleed).
- Defaults: Manufacture 100 × 100 × 100 mm, 350 g white paperboard 0.5 mm.
- Code: `resources/js/lib/dieline/styles/slideSquareGiftDrawing.ts` (every line, by rule), `slide-square-gift.ts` (panels, fold), `slideSquareGift16302001Profile.ts` (size limits, custom papers), `resources/js/lib/three/slideSquareGiftAssembly.ts` (3D). Test: `resources/js/lib/dieline/slideSquareGift16302001.test.ts`.

| reference | cut | crease | bleed | result |
| --- | --- | --- | --- | --- |
| DXF 80 × 80 × 80 | 0.0016 | 0.0010 | 0.0024 | verified match (`sampled match`) |
| DXF 100 × 100 × 100 | 0.0015 | 0.0008 | 0.0031 | verified match |
| DXF 130 × 130 × 130 | 0.0010 | 0.0004 | 0.0033 | verified match |
| DXF 130 × 130 × 140 | 0.0007 | 0.0005 | 0.0033 | verified match |
| page drawing, 12 stocks (0.2 to 0.5 mm) | 0.0010 | 0.0003 | ≤ 0.0025 | verified match, both ways |
| reading 150 × 150 × 150 | 0.0033 | 0.0007 | not read | verified match |
| reading 150 × 150 × 165 | 0.0033 | 0.0004 | not read | verified match |
| reading 70 × 70 × 140, 0.26 mm | 0.0024 | 0.0006 | not read | verified match |

Largest gap in mm, either way, tolerance 0.02 mm. The gaps left are the short straight pieces our paths draw rounds with.

## The drawing

One sheet, two loose pieces 20 mm apart: the scalloped piece at the left with its outline at x = 0, the tray at the right. The lower edges of the two floors are level. L is the length (the width is the same), H the height, t the board.

Scalloped piece (nothing in it depends on the board):

- Floor L × L. Four walls, each `H − L/4` high and ending in two half-round petals of radius `L/4`: wall and petal together are the height.
- At each corner a quarter-circle fan of the wall's height, creased at 22.5°, 45° and 67.5° into four pieces, each with a half-round petal on its chord (radius `wall × sin 11.25°`).
- 24 creases, 24 half circles, no straight cut. On a box taller than about 1.84 L the corner petals reach further than the wall petals and the sheet starts at them (held by the 70 × 70 × 140 reading).

Tray (a = (L + 5) / 2, T its wall, D its tongue):

- Floor `L + 5` square. Wall `T = min(H − 10, L + 5)`: 10 mm under the height, never higher than its own floor is wide (70, 90, 120, 140 on the cubes, 130 at 130 × 130 × 140, 155 at 150 × 150 × 165, 75 at 70 × 70 × 140).
- End walls: top crease the floor's width; inner wall `T − t` long, a board in at each side; a side flap `0.4 × (L + 5)` deep on each side of it; tongue crease 3 t in at each side; tongue `D` deep, leaning 15° a side.
- Side walls: a dust flap at each end, `0.4 × (L + 5)` deep, starting 3 mm along the wall with its corner 3 mm past its own crease, which lies a board inside the floor line; a round relief of radius t at each floor corner; inner wall narrowing by a board over 3 mm; tongue crease 4 t in at each side; tongue `D` deep, cut back at 45°.
- Tongue `D = min(15, round((L + 5) / 6))`, a half going up: 11 at 60, 13 at 70 and 75, 14 at 80, 15 at 85, 100, 130 and 150 (60, 75 and 85 read by the lead on 2026-12-24; `6 + L/10` gave 12, 13.5 and 14.5 there and was dropped).
- 20 creases. Half extent `a + 2T − t + D`.

Bleed 3 mm. The tray's is its outline moved out with square corners (the 3 mm slot beside a dust flap fills). The scalloped piece's is drawn as Pacdora draws it: each half circle is first turned into curves in single-precision arithmetic, which moves its centre a few hundredths of a millimetre off the chord, then moved out by the bleed as quadratic curves of an eighth of a turn, each cut off where it meets its neighbour's. Drawing the true circles instead is up to 0.029 mm off Pacdora (130 cubed); the emulation gives the centre shift of all 288 petals of the 12 stock drawings.

## Info panel at the default size

| stock | board | design area | crease length | cut length (Pacdora / drawn) |
| --- | --- | --- | --- | --- |
| 350 g white | 0.5 | 814 × 494 | 3858.0 | 3813.79 / 3951.49 |
| 200 g art | 0.2 | 814.6 × 494.6 | equal | 137.54 under its drawing |

Design area and crease length are equal to Pacdora's on all 12 stocks (crease within 0.01 mm). There is no inside or outside size on Pacdora.

Material menu: the 12 papers are on; 400 g white, 120 g kraft and every corrugated board are greyed. Custom papers open at 0.5 (white, kraft) and 0.2 mm (art).

## Details panel

Pacdora has no Details tab for this box. Ours offers only the bleed; no flap label is drawn.

## Size limit

Pacdora keeps the width equal to the length and the height from the length to twice the length; other values typed show "The dimensions you define may cause printing errors" and the drawing stays at the nearest size it allows. Ours, like the tuck end box with handle: the generator draws the nearest allowed size, and `validateParams` says "This box is square: the width must equal the length." or "For this box the height must be between the length and twice the length."

## Canvas

The three sizes are on the scalloped piece, where Pacdora's default drawing has them: length across the floor a quarter of the floor below its middle, width down the floor a quarter right of its middle, height across the right wall and its petal through the upper petal's centre.

## 3D

Compared with Pacdora's own 3D view on 25 December 2026 (its preview enlarged, slider at closed, about 95, 87, 75, 50, 25, 10, 7 and 0 per cent; sizes 69 × 69 × 138 and 100 × 100 × 138, by eye), and again on 28 December 2026 with its view zoomed right out, at 100 cubed: the lid had been outside the picture before, not absent. The rows from about 87 % down are what the second look showed. Ours was looked at in the editor on 28 December at 100 cubed, 70 × 70 × 140 and 300 × 300 × 600, each side of the board in its own colour.

| Stage | Pacdora | Ours | Result |
| --- | --- | --- | --- |
| Closed | the cross-shaped piece is a **lid**, turned over and down over the scalloped box; the box shows under the lid's rim (about 33 of 138 under a lid of 105; lid a little wider than the box) | the same: the lid's top on the tips of the box's upright petals, the box showing by the height less the lid's wall (10 mm at the default size) | same by eye |
| 93 to 84 % | the lid comes straight down: above the box at 84, a little over half way at 88, seated at 93 | the same: at 84 its rim is level with the petals' tips, about two thirds down at 88, seated at 92 | same by eye |
| 84 to 75 % | the lid turned over, in the air beside the box at 75, half way across at 79 | the same | same by eye |
| 64 to 7 % | the box standing; the lid folds beside it on the ground, on the left, mouth up: side walls square at 10, dust flaps in at 17, end walls up at 30, the ends' inner walls down and the sides' still up at 50, folded but for one side at 64 | the same, at the same places | same by eye |
| 7 to 0 % | the scalloped piece stands up into the box; the lid's side walls start to rise (seen at 4) | the same | same by eye |
| Open | both pieces flat on the ground side by side, the cross-shaped lid on the left | the same, 20 mm apart as on the sheet | same by eye |

The inside of the board is up while the lid folds and the outside is out once it is turned over. Pacdora was looked at only at 100 cubed for the rows under 87 %; at 70 × 70 × 140 and 300 × 300 × 600 ours goes through the same stages, but Pacdora's lid was not looked at there. Not compared: how high Pacdora lifts the lid, which way it turns it over, its places between the ones named, and the distance between the open pieces.

Before this the 3D had the cross-shaped piece as a tray under the scalloped piece (built from a description, never compared): that was wrong and is replaced (`resources/js/lib/three/slideSquareGiftAssembly.ts`). The panels keep their ids `tray-…` and the part keys `tray` / `insert`; their names now read "Lid …". The editor's sheet box calls the two sizes "Box flat size" and "Lid flat size".

### Corner fans (28 December 2026)

Everything below is by eye, from Pacdora's 3D view (preview enlarged) and ours at the same size and slider place, looked at one after the other: 100 cubed, 200 cubed and 70 × 70 × 140.

| Stage | Pacdora | Local, after the change | Result |
| --- | --- | --- | --- |
| Closed | the lid down over the box, about 10 mm of box showing | the same | same by eye at 100 and 200 cubed; 70 × 70 × 140 closed was not looked at on Pacdora |
| Half | each corner fan a pleat standing on the corner's diagonal, its petals upright in its own plane | the same (it used to lie on a wall with its petals turned in level) | same by eye at all three sizes |
| Open | both pieces flat, the cross-shaped lid on the left of the scalloped piece | the same | same by eye at 100 cubed; Pacdora's lid was not looked at open at the other two sizes |

On a box taller than about 1.84 times its length the fan's petals are longer than the box is high (1.7 mm at 70 × 70 × 140, 7.4 mm at 300 × 300 × 600). With the lid off ours stand whole, as on Pacdora. With the lid on, ours turns what stands over level under the lid, so that the box keeps its height; that is ours, Pacdora's petals under its lid cannot be seen. 300 × 300 × 600 was looked at in ours only, not on Pacdora.

Not compared: paper texture and thickness in 3D. The places of the stages on the slider are in the table above.

Our viewer (28 December 2026): the camera now moves back and in with the two pieces as the slider moves (`follow` in `Preview3D.tsx`), and its near plane grows with the box, so the layers of the lid's walls no longer show through at 300 × 300 × 600. Looked at in the editor at 100 cubed (0, 50, 72, 80, 88, 100 %) and at 300 × 300 × 600 (80, 100 %).

## Known differences

- Pacdora's fold layer has one mark 0.000001 mm long at the tip of the tray's left tongue, level with the middle of the scalloped piece. Ours has none; the test checks its place and length and leaves it out.
- Pacdora's Info cut length is 137.5 to 137.75 mm less than the lines and half circles of its own drawing add up to, on all 12 stocks. Ours is the drawn length. How Pacdora counts the round edges was not found.
- The double and triple wall boards, greyed on Pacdora's menu, are not listed in ours.
- The later readings write a radius to four decimals; a half circle written a hair wide (21.9477 for 21.94766) lands 0.04 mm off its chord when drawn from those numbers. The test reads such a round as the half circle on its chord.

## Not verified, and what to read on Pacdora to settle it

1. Settled by the later sweep (lengths from 20 to 2000): the second. Tongue depth between the readings. `min(15, 6 + L/10)` and `min(15, round((L + 5) / 6))` both give 13, 14, 15 at 70, 80, 100. At 60 × 60 × 60 the first gives 12, the second 11; at 75 cubed 13.5 or 13; at 85 cubed 14.5 or 15.
2. Settled by the later sweep: the first. Tray wall cap: seen once (75 at 70 × 70 × 140). At 100 × 100 × 160 the rule gives 105; a wall of H − 10 would be 150.
3. Bleed at any size other than the four DXFs and the 12 stocks (the later readings have none). In particular a petal of more than about 75 mm with its bleed (length over about 290): ours then draws eight curves to the half circle where the four-curve one is more than 0.25 mm off; Pacdora was only seen with four.
4. Sizes under 70 or over 150 long: read since.
5. Canvas labels at any size but the default (ours keep the quarter places).
6. Info cut length. The custom papers' range was read since (0.2 to 0.5 mm).

## Settled by the lead on Pacdora (24 December 2026)

Read on Pacdora's own drawing: the sheet's cut extent and the summed lengths of its cut and crease lines, at 100³ (the
default, as a check of the method), 60³, 60 × 60 × 100, 75 × 75 × 110, 85³, 85 × 85 × 100 and 100 × 100 × 160. They
are in `slide-square-gift-box-16302001-pacdora-sizes.json` under `sums` and held by
`slideSquareGift16302001Sizes.test.ts`.

- Item 1 of the list above (tongue): `min(15, round((L + 5) / 6))`. `round(L / 6 + 1)` is ruled out by 75 (13, not 14).
- Item 2 (tray wall cap): 100 × 100 × 160 draws 994 × 554, the wall at L + 5.
- Item 3 (bleed beyond the four DXF sizes) was read on 30 December 2026: it matches, up to 300 cubed (last section).
- The page's fields can run one step ahead of its drawing; each row was matched to its size by the crease length.
- Canvas: the length's number is written under its arrow (the arrow is where Pacdora has it), because our numbers are
  larger than Pacdora's and it would otherwise lie on the width's number.
  Since 30 December 2026 the three numbers are held to a size that keeps them clear of each other, and the width's number
  is moved wholly onto the floor (our own rule; the arrows did not move).

## Range sweep (24 December 2026)

The box was read on Pacdora's own drawing at 37 sizes on the 0.5 mm board (L 40 to 300, H from L to 2 L, 40 to 450; the width is the length): the cut's extent and the summed lengths of its cut and crease lines. The readings are in `resources/js/fixtures/dielines/sweeps/slide-square-gift-box-16302001.json`, checked by `resources/js/lib/dieline/pacdoraSweeps.test.ts`. 37 of 37 match; at three sizes the cut's summed length differs by 0.21 to 0.23 mm with every cut coordinate equal (read at two of them), which is the browser's measuring of the petals' arcs.

What the sweep changed:

| Rule | Was | Pacdora |
| --- | --- | --- |
| Lock tongue | a sixth of the tray's floor, 15 at most | the same, and never under 10 mm (10 at lengths of 40, 45, 50, 55) |
| Dust flap | 0.4 of the tray's floor | the same, to the whole millimetre (49 at a length of 117, 31 at 73) |

Read since: L from 20 to 2000.

## Largest sizes (25 December 2026)

Pacdora's form keeps the length (and so the width) at 2000 mm and the height at 2000.6 (5000 typed). Ours now does the same (`PACDORA_DIMENSION_MAX` in `lib/dieline/index.ts`; it was 1200). Two readings, in the fixture: 2000 × 2000 × 2000 (16014 × 9994, cut 80021.77, creases 77958) and 2000 × 2000 × 2000.6 (16017.6 × 9996.4, 80038.62, 77974.8). Size and creases match; the cut is 1.77 and 0.39 off by the measure only: Pacdora's own path has eight arcs of radius 500 and sixteen of 292.64 (292.75 at 2000.6), which the browser measures as 27279.06 and 27286.28 where they are 27280.83 and 27286.71. Not checked: other boards at these sizes.

## Second board and other thicknesses (25 December 2026)

- **200 g art paper (0.2 mm)**, four rows in the fixture: 300 × 300 × 450, 300 × 300 × 600, 2000 × 2000 × 2000 and 2000 × 2000 × 2000.2. Size and creases equal on all four. The cut reads 0.3 to 1.1 mm apart, which is the browser's measure of the petals' arcs: Pacdora's own path at 300 × 300 × 450 computes to 13674.85, ours is 13674.83, the browser says 13675.2.
- **Size limit:** the height's limit moves with the board, 2000.6 on 0.5 mm and 2000.2 on 0.2 mm (an inside of 2000 and the room the board takes); length and width 2000. Ours: `dimensionLimits`, the same in the AI designer.

## Other thicknesses (28 December 2026)

Custom white at 0.2, 0.25, 0.3, 0.4, 0.45 and 0.5 mm (all its menu allows) and 200 g art paper, at 100 × 100 × 100 and 300 × 300 × 400: all match (in the sweep fixture).

- The material menu has no steps by size.
- A size edit changes the stock as on Pacdora: custom white and custom kraft to custom art paper (0.2 mm), custom art to 200 g art paper; every other paper stays. The rule is `fitStockToSize` in `resources/js/lib/three/materials.ts`, the readings are in `resources/js/fixtures/dielines/stock-after-resize.json` (28 December 2026), checked by `lib/three/materialMenuBySize.test.ts`.
- **Found and fixed:** custom papers stop at 0.5 mm on Pacdora (0.2 to 0.5, white, kraft and art); our editor let white and kraft go to 0.8.
- Custom kraft at 0.3, 0.4 and 0.5 mm and custom art paper at 0.2, 0.4 and 0.5 mm, 100 × 100 × 100: the page's numbers equal its custom white ones of the same thickness, which are in the fixture and match (28 December 2026).
- Custom kraft and custom art at other sizes: read since, see "Smallest sizes and other materials" at the end.

## Thicknesses in hundredths, uneven sizes and inches (29 December 2026)

Read: custom white paperboard at ten thicknesses from 0.21 to 0.5 mm at 250 × 250 × 300, six uneven sizes, and 7.875 × 7.875 × 9.99 in (200.02 × 200.02 × 253.75). Sizes and creases are equal on every row.

- **Cut length:** the browser measures the arcs of the larger pieces up to 0.44 mm differently. Pacdora's own path, added up exactly, is 10687.51 at 250 × 250 × 300 and 8722.86 at 200.02 × 200.02 × 253.75, in 0.5 mm board; ours is 10687.50 and 8722.85. Those rows carry `cutWithin` and the reason. The other thicknesses at 250 × 250 × 300 were not added up one by one.
- Pacdora turns every typed inch into millimetres and rounds it to 0.01 mm (`toFixed(2)`) before drawing; its fields and labels then show the rounded size (7.8748 in for a typed 7.875). Ours does the same (`sizeToMm` in `geometry.ts`, `inchRounding.test.ts`).
- No page can be read at every size: sizes and thicknesses between the readings come from the rules.

## Smallest sizes and other materials (29 December 2026)

- Custom kraft at 0.2, 0.33, 0.46 and 0.5 mm at 100 × 100 × 100 and 300 × 300 × 500, 0.5 at 100 × 100 × 187.3; custom art paper at 0.2, 0.32, 0.45 and 0.5 mm at 100 × 100 × 100 and 187.3, 0.2 at 20 × 20 × 40; 200 g art at 100 × 100 × 187.3: all match. All these rows are in the sweep fixture.
- **Smallest size Pacdora's form takes:** a length (and so a width) of 20; the height goes from the length to twice it. Ours is the same.

## Print edge away from the default (30 December 2026)

Read at 10 sizes on 350 g white, 40 cubed to 300 cubed, with petals of more than 75 mm. All match. Pacdora writes no overall size beside this box's two pieces; our editor writes each piece's. The readings are in `resources/js/fixtures/dielines/print-edges/`, checked by `pacdoraPrintEdges.test.ts`.

- Not checked (31 December 2026): which way an exact half of a hundredth of a millimetre goes when a size is typed in inches (8.125 in is 206.375 mm). The page took it down on every box where it was read; here it was not read, and ours still rounds as before (`HALF_INCHES_DOWN` in `lib/dieline/geometry.ts`).
