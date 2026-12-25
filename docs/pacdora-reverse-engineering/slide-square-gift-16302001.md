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

Compared with Pacdora's own 3D view on 25 December 2026 (its preview enlarged, slider at closed, about 95, 87, 75, 50, 25, 10, 7 and 0 per cent; sizes 69 × 69 × 138 and 100 × 100 × 138, by eye).

| Stage | Pacdora | Ours | Result |
| --- | --- | --- | --- |
| Closed | the cross-shaped piece is a **lid**, turned over and down over the scalloped box; the box shows under the lid's rim (about 33 of 138 under a lid of 105; lid a little wider than the box) | the same: the lid's top on the tips of the box's upright petals, the box showing by the height less the lid's wall (10 mm at the default size) | same by eye |
| About 87 % | the lid about a quarter of its height up, straight above the box | the same | same by eye |
| 75 % to 7 % | the scalloped box standing on the ground, two round petals upright on each wall; no lid in the picture | the same box; **local-only difference:** our lid stays in the picture, hovering 10 mm above the petals | box the same; lid differs |
| Open | the scalloped piece flat | the scalloped piece flat, the folded lid above it | flower the same; lid differs |

Before this the 3D had the cross-shaped piece as a tray under the scalloped piece (built from a description, never compared): that was wrong and is replaced (`resources/js/lib/three/slideSquareGiftAssembly.ts`). The panels keep their ids `tray-…` and the part keys `tray` / `insert`; their names now read "Lid …". The editor's sheet box still labels the two sizes "Tray flat size" and "Insert flat size" from those keys.

Not compared: where Pacdora's lid goes after about 75 % (hidden or out of the picture), the timing between the stages, whether the corner fans' petals are turned in under the lid (ours: turned in), paper texture and thickness in 3D.

## Known differences

- Pacdora's fold layer has one mark 0.000001 mm long at the tip of the tray's left tongue, level with the middle of the scalloped piece. Ours has none; the test checks its place and length and leaves it out.
- Pacdora's Info cut length is 137.5 to 137.75 mm less than the lines and half circles of its own drawing add up to, on all 12 stocks. Ours is the drawn length. How Pacdora counts the round edges was not found.
- The double and triple wall boards, greyed on Pacdora's menu, are not listed in ours.
- The later readings write a radius to four decimals; a half circle written a hair wide (21.9477 for 21.94766) lands 0.04 mm off its chord when drawn from those numbers. The test reads such a round as the half circle on its chord.

## Not verified, and what to read on Pacdora to settle it

1. Tongue depth between the readings. `min(15, 6 + L/10)` and `min(15, round((L + 5) / 6))` both give 13, 14, 15 at 70, 80, 100. At 60 × 60 × 60 the first gives 12, the second 11; at 75 cubed 13.5 or 13; at 85 cubed 14.5 or 15.
2. Tray wall cap: seen once (75 at 70 × 70 × 140). At 100 × 100 × 160 the rule gives 105; a wall of H − 10 would be 150.
3. Bleed at any size other than the four DXFs and the 12 stocks (the later readings have none). In particular a petal of more than about 75 mm with its bleed (length over about 290): ours then draws eight curves to the half circle where the four-curve one is more than 0.25 mm off; Pacdora was only seen with four.
4. Sizes under 70 or over 150 long.
5. Canvas labels at any size but the default (ours keep the quarter places).
6. Thickness range of the custom papers; Info cut length.

## Settled by the lead on Pacdora (24 December 2026)

Read on Pacdora's own drawing: the sheet's cut extent and the summed lengths of its cut and crease lines, at 100³ (the
default, as a check of the method), 60³, 60 × 60 × 100, 75 × 75 × 110, 85³, 85 × 85 × 100 and 100 × 100 × 160. They
are in `slide-square-gift-box-16302001-pacdora-sizes.json` under `sums` and held by
`slideSquareGift16302001Sizes.test.ts`.

- Item 1 of the list above (tongue): `min(15, round((L + 5) / 6))`. `round(L / 6 + 1)` is ruled out by 75 (13, not 14).
- Item 2 (tray wall cap): 100 × 100 × 160 draws 994 × 554, the wall at L + 5.
- Item 3 (bleed beyond the four DXF sizes) was not read.
- The page's fields can run one step ahead of its drawing; each row was matched to its size by the crease length.
- Canvas: the length's number is written under its arrow (the arrow is where Pacdora has it), because our numbers are
  larger than Pacdora's and it would otherwise lie on the width's number.

## Range sweep (24 December 2026)

The box was read on Pacdora's own drawing at 37 sizes on the 0.5 mm board (L 40 to 300, H from L to 2 L, 40 to 450; the width is the length): the cut's extent and the summed lengths of its cut and crease lines. The readings are in `resources/js/fixtures/dielines/sweeps/slide-square-gift-box-16302001.json`, checked by `resources/js/lib/dieline/pacdoraSweeps.test.ts`. 37 of 37 match; at three sizes the cut's summed length differs by 0.21 to 0.23 mm with every cut coordinate equal (read at two of them), which is the browser's measuring of the petals' arcs.

What the sweep changed:

| Rule | Was | Pacdora |
| --- | --- | --- |
| Lock tongue | a sixth of the tray's floor, 15 at most | the same, and never under 10 mm (10 at lengths of 40, 45, 50, 55) |
| Dust flap | 0.4 of the tray's floor | the same, to the whole millimetre (49 at a length of 117, 31 at 73) |

Not checked: other boards than 0.5 mm away from the sizes already referenced; L under 40 or over 300 (a typed 400 was not drawn).

## Largest sizes (25 December 2026)

Pacdora's form keeps the length (and so the width) at 2000 mm and the height at 2000.6 (5000 typed). Ours now does the same (`PACDORA_DIMENSION_MAX` in `lib/dieline/index.ts`; it was 1200). Two readings, in the fixture: 2000 × 2000 × 2000 (16014 × 9994, cut 80021.77, creases 77958) and 2000 × 2000 × 2000.6 (16017.6 × 9996.4, 80038.62, 77974.8). Size and creases match; the cut is 1.77 and 0.39 off by the measure only: Pacdora's own path has eight arcs of radius 500 and sixteen of 292.64 (292.75 at 2000.6), which the browser measures as 27279.06 and 27286.28 where they are 27280.83 and 27286.71. Not checked: other boards at these sizes.

## Second board and other thicknesses (25 December 2026)

- **200 g art paper (0.2 mm)**, four rows in the fixture: 300 × 300 × 450, 300 × 300 × 600, 2000 × 2000 × 2000 and 2000 × 2000 × 2000.2. Size and creases equal on all four. The cut reads 0.3 to 1.1 mm apart, which is the browser's measure of the petals' arcs: Pacdora's own path at 300 × 300 × 450 computes to 13674.85, ours is 13674.83, the browser says 13675.2.
- **Size limit:** the height's limit moves with the board, 2000.6 on 0.5 mm and 2000.2 on 0.2 mm (an inside of 2000 and the room the board takes); length and width 2000. Ours: `dimensionLimits`, the same in the AI designer.
- Not checked: a custom thickness (the page left its custom white board for 200 g art paper during the reading; thickness edits were then refused).
