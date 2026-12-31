# Hanging flip-top window box (102051)

Box 8 of the 24 December 2026 batch. New product `hanging-flip-top-window-box`, new style `hanging-flip-top-window`. There was no local geometry before.

- Source: [Pacdora 102051](https://www.pacdora.com/dielines-detail/custom-dimensions-tuck-end-boxes-dieline-102051), editor drawing, Info panel and material menu read on 2026-12-23 (`resources/js/fixtures/dielines/hanging-flip-top-window-box-102051-pacdora-info.json`, 18 stocks at the default size).
- Geometry reference: five of Pacdora's own DXF exports, `resources/js/fixtures/dielines/hanging-flip-top-window-box-102051-*-reference.dxf` (mm, X right, Y up, layers `cuts`, `folds`, `bleeds`), all on 350 g white (0.5 mm): 120 × 20 × 160, 150 × 20 × 160, 150 × 35 × 160, 150 × 35 × 200 and the file named 90x25x200.
- Hold-out readings: `...-102051-pacdora-sizes.json`, read by hand by the lead on 2026-12-24 after the first rules were written: 70 × 40 × 110 and 220 × 50 × 280 on 350 g white, 100 × 30 × 140 on B flute.
- Bottom flap readings: the same file, key `bottomFlaps`: the two depths read on Pacdora's drawing on 2026-12-24 at 23 widths (W 20 to 31, 32, 33, 35, 38, 40, 45, 47, 48, 50, 55, 60) at L 120, H 160 on 350 g white, and once more at 70 × 40 × 110. Key `sums`: Pacdora's sheet size and summed cut and crease lengths at W 20, 22, 30, 40, 50 and 60 (L 120, H 160, 0.5 mm).
- Range sweep: `resources/js/fixtures/dielines/sweeps/hanging-flip-top-window-box-102051.json`, read on Pacdora's editor drawing on 2026-12-24 and 25: sheet size and summed cut and crease lengths at 309 sizes on 350 g white (0.5 mm) and 6 on E flute (1.5 mm). Checked by `resources/js/lib/dieline/pacdoraSweeps.test.ts` (size 0.02, crease 0.1, cut 0.15).
- Defaults: Manufacture 120 × 20 × 160 mm, 350 g white paperboard 0.5 mm, one sheet. Pacdora has no Details tab for this box (looked at again on 31 December 2026: no bleed can be typed either), so there are no Flap Details.
- Code: `resources/js/lib/dieline/styles/hangingFlipTopWindowDrawing.ts` (every rule, as a named constant), `hangingFlipTopWindow102051Profile.ts` (boards, Info sizes), `hanging-flip-top-window.ts` (sheet and fold). Tests: `resources/js/lib/dieline/hangingFlipTopWindow102051.test.ts`, `hangingFlipTopWindow102051Sizes.test.ts`.

## Result

| Reference | Cut | Crease | Print edge | Result |
| --- | --- | --- | --- | --- |
| DXF 120 × 20 × 160 | 0.0022 | 0.0000 | 0.0038 | verified match |
| DXF 150 × 20 × 160 | 0.0022 | 0.0000 | 0.0038 | verified match |
| DXF 150 × 35 × 160 | 0.0022 | 0.0003 | 0.0038 | verified match |
| DXF 150 × 35 × 200 | 0.0026 | 0.0003 | 0.0038 | verified match |
| DXF named 90x25x200, drawn at 90 × 25 × 120 | 0.0019 | 0.0000 | 0.0038 | verified match at 120 high; known difference in the name (below) |
| Editor drawing, 18 stocks at 120 × 20 × 160 | ≤ 0.0011 | ≤ 0.0004 | ≤ 0.0110 | verified match |
| Hold-out 70 × 40 × 110, 220 × 50 × 280 (0.5 mm), 100 × 30 × 140 (B, 3 mm) | every line read ≤ 0.02 | ≤ 0.02 | not read | verified match for what was read; round corners (Q curves) were not read |
| Bottom flap depths, 23 widths at L 120, H 160 (0.5 mm), and 70 × 40 × 110 | both depths equal | not read | not read | verified match for the two depths only |
| Sheet size and summed lengths, 120 × W × 160 at W 20, 22, 30, 40, 50, 60 | sum within 0.15 | sum within 0.06 | not read | verified match for sheet size and the two sums (W 40, 50 and 60 since the sweep's rules) |
| Range sweep: 309 sizes on 0.5 mm white, 6 on E flute | sum within 0.15 | sum within 0.1 | not read | verified match for sheet size and the two sums at 315 of 315 |

Largest gap in mm, both ways (`compareDielineDxf`, `sampled match` on cut, crease and bleed for the DXFs). Crease count 20 on every reference.

## The drawing (rules)

Left to right: glue flap, front (window), side 1, back, side 2 (two boards wider), cover (a board narrower), lining (two boards narrower, a board lower at each end). Walls' top crease `yT = max(tongue + W, W/2 + hang tab height)`; the front's top crease is a board higher; bottom crease `yT + H − t`.

| Part | Rule | Fixed by |
| --- | --- | --- |
| Glue flap | 13; 16, 19, 25, 35, 45 from where L + W (to the mm, a half up) reaches 125, 250, 300, 350, 400; never wider than W; ends lean 15° | each step read from both sides (124.3 / 124.5, 249 / 249.5, 299 / 299.5, 349 / 349.5, 399 / 399.5); 45 up to L + W 1150 |
| Tongue | round(H / 10), 10 at least, 25 at most; end corner radius round(tongue / 5); base min(40, round(L / 2)), shoulders base + 4 two boards up, end round(0.8 × base); shoulder corners 1 mm, 0.5 mm on a tongue of 10 | H 21.6 to 2000 (41 heights); base at L 51 to 79 |
| Thumb cut | 5 mm half round at the tuck slot; none where the tongue's base is 30 or less (L 51 to 60) | L 51 to 61 |
| Window | round(2L/3) × round(2H/3), centred on the front; corner radius ceil(H / 30), 10 at most; a window under 20 high has a twentieth of its height (0.7, 0.85) | H 21.6 to 2000 |
| Top flap, hang flap | W − t and W / 2 deep | all |
| Hang tab | width: 1.5 × round(L / 2), 45 at most, up to L 150; 1.5 × round(L / 4) above. Height a third of the width, 24 at least; corners ceil(height / 10), 10 at most. Hole two thirds of the tab wide at half its height: 3 mm ends, 6 mm round between | 30 lengths, L 51 to 1000; the 10 cap at L 1000 only |
| Hang tab, W over 150 | no least height (a third of the width); hole ends height / 10 to the half mm (a half up), round between twice that | W 150 against 151 at L 180, 200, 400; heights 20 to 50 |
| Slit | tab width long; 2 boards wide; 3 where L > 100 or W ≥ L / 2; 5 where both | L 51 to 1000; E flute 2, 3 and 5 boards |
| Dust flaps | min(W, ceil(L / 3)) long; inset min(3, floor(W/10)) + t; taper max(1, relief radius); foot relief 1.3 t (0.65 at most), flute 1.2 t (half the inset at most) | L 51 to 200; 14 calipers |
| Dust notch | where the flap reaches the tab: as wide as the slit, round bottom at floor(tab's distance from the wall − half the slit's width); not cut when no deeper than wide | 0.5 mm: 2, 3 and 5 boards incl. quarter millimetres; E flute: 100 × 45 (2), 80 × 40 (3), 106 × 60 and 200 × 160 (5) |
| Lock tab, slot | crease and slot min(30, round(H / 3)); neck 1.1 × that taken up to the half mm, end 0.9 × that taken down to the mm; stands out min(round(2W/3), round(2/3 of the crease)); neck 1 / 1.5 / 2.5 / 5 by board | H 21.6 to 2000; W 20 to 30 |
| Tuck slot | tongue base wide, a board off the crease | all |
| Bottom flaps, front and back | below W 32: W/2 + W/4 to the nearest 0.5 (a half up). From W 32: W/2 + min(floor(W/5) + 4, max(22, round(W/5))) | every W 20 to 60, then 24 widths to 250 |
| Bottom flaps, sides | below W 32: h + floor(3 (W + 1) / 8); from W 32: h + floor((2 × front + 1) / 4); h = half the width to the nearest 0.5. L/2 − 1 at most, the board's part included | every W 20 to 60, then to 120; cap at L 60 to 251; E flute cap at 106 × 60 |
| Bottom ears and slant | half the width to the nearest 0.5, round(2L/3) / 2 at most; front ears 0.5 less | L 60, 70, 80, 90, 100, 120, 200, 251 |
| Bottom corners | round((front depth − W/2) / 4); square where W rounds to 21 or less | W 20 to 250 |
| Board | relief 0.5/0.2 up to F, 1/0.3 at E, 2/0.7 at B; shoulder t/2 (flute: relief radius); print edge 3 mm paperboard, 5 mm flute | 14 calipers at the default size |

The print edge is Pacdora's own construction: the cut outline without glue flap and reliefs, every line moved out, lines dropped in the order they close, round corners offset by their ends and tangents.

## Range sweep (24 and 25 December 2026)

Read on the editor's drawing one size at a time; each row's size is the one written on the drawing, not the one typed. 315 of 315 rows equal ours (`pacdoraSweeps.test.ts`).

- Length: 99 values from 51 to 1000 (86 of them at H 160), every step of the glue flap, hang tab and slit from both sides.
- Width: 81 values from 20 to 250: every whole width from 20 to 60 at L 120 or 200, fractional widths 20.6, 21.3, 21.5, 22.5, 22.7, 24.4, 25.3, 24.6, 33.3, and wide boxes up to W = L at L 60, 70, 90, 97, 120, 180, 199, 200, and 251 × 250.
- Height: 41 values from 21.6 to 500 (and 2000, below).
- Mixed odd sizes read after the rules were written: 87 × 33 × 143, 133 × 47 × 97, 175 × 61 × 215, 65 × 27 × 77, 251 × 83 × 181, 97 × 97 × 123, 310 × 97 × 260, 143 × 29 × 67, 410 × 120 × 300 matched as read; 58 × 23 × 67 and 143 × 97 × 67 did not, and gave the hang tab's width below L 60 and the lock tab's neck and end.
- E flute (1.5 mm): 120 × 30 × 160, 100 × 45 × 140, 80 × 40 × 100, 106 × 60 × 160, 200 × 60 × 160, 200 × 160 × 160.

Pacdora's limits, as the page clamps what is typed (corrected on 29 December 2026: lengths from 20.6 are drawn): 1000 taken here, 2000 later; width never over the length (150 at L 120 gives 120) and, once the width field is edited, 20.6 at least (the default 20 cannot be typed back); height 21.6 at least (5, 10 and 18 give 21.6, at W 21 and 30 on L 120) and 2000 at most (5000 gives 2000). At H 2000 the page warns that the size may cause printing errors but still draws.

120 × 21 × 2000 (sheet 537.5 × 2064, cut 8541.8, crease 12569.31) is in the fixture since 25 December 2026, when the size limit of this box became Pacdora's 2000 mm; it matches.

## Info panel at the default size

Sheet, inside, outside and crease length equal Pacdora's on all 18 stocks (inside = Manufacture less 1.2 boards, two boards more off the height; outside = inside + 2, 4 and 5 boards). Known difference of Pacdora's own: its cut length figure is 0.16 to 0.47 mm less (0.29 more at 0.2 mm) than the cut lines of its own drawing add up to; ours adds up as its drawing does (within 0.01 mm).

Material menu: every paper but 120 g kraft; N, F, E, B and custom flute; C, BE, A and the double and triple walls are off, as on Pacdora.

## Editor

Size arrows as on Pacdora's canvas: 120 across the front a quarter down, 160 down the front three quarters across, 20 across side 1 three quarters down; all inside their pieces at every reference size. No Flap Details tab. The arrows are where Pacdora has them; on a side wall narrower than its number we write the number upwards, over the arrow (30 December 2026, our own rule: `dimensionInsidePiece.test.ts`).

## 3D

Front stands still; tube (by 16 % of the slider), hooked bottom (by 38 %), dust flaps (just before 75 %), then the hang flap and the top flap together, tongue down the back slot, cover round side 2 and over the front, lock tab into the slot. Seen on Pacdora at the default size and 400 × 100 × 160: that order. Ours, not seen there: how each tab is led through its slot.

- Hang tab: square from the start, so closing the tube slides it into the slit. Where the standing tab would be in the dust flaps' way (70 × 30 × 110), or is more than 5 mm higher than the box is wide (500 × 40 × 300), it stays in line with its flap until the dust flaps are down (68 %), then is squared with its flap drawn back and put through the slit from behind; on a box about half as wide as the tab is high the top flap swings out for it too.
- Tongue: its end goes in along the slot's inner edge and down the back wall. One about as long as the box is wide is folded after the tube.
- Lock tab: leans towards its slot while the cover's edge comes in on its arc, so it goes in through one point. It ends square on paperboard, and up to 0.4 mm off the front's cut edge on flute.
- Glue flap: folds a little ahead of the tube. From 1.5 mm the front's bottom flap is held out while the second hook flap folds past it.

Checked with `foldClashes` at 0.002: 269 sizes from 51 × 21 × 22 to 2000 × 2000 × 2000, 180 of them random, each on every board its size is offered with (0.2, 0.5, 1, 1.2, 1.5, 2, 2.5, 3, 4 and 5 mm), 2219 drawings. Up to 1.5 mm it closes clean but for the last two known differences below; over 1.5 mm nothing touches but the three pairs in the first of them, and the same narrow boxes.

Shut size is within one board of Pacdora's outside size on each axis (not equal).

## Known differences and what is not verified

- Known difference: the file named 90x25x200 holds a box 120 high. It is matched at 120; why Pacdora drew 120 for a typed 200 is not known, and no height limit is modelled (70 × 40 × 110 and 100 × 30 × 140 came out whole).
- Known difference, over 1.5 mm board at every size: three parts of the drawing are wider than the place they go into, and pass it by up to the board's thickness (2 mm: 1.6 to 2.0; 3 mm: 2.6 to 3.0; 5 mm: 4.1 to 4.7), over the checker's 1.5 mm. They are the lock tab's neck (a tenth wider than its slot), the tongue's shoulders (4 mm wider than the tuck slot), and the second dust flap's foot (two boards out past the front). Real board gives way there. The test holds them to those three pairs and to one board.
- Known difference: a tongue longer than the box is wide (width up to 24 mm, height from about 230 mm) rubs the hang flap by up to 2.0 mm on 0.2 and 0.5 mm board and 1.6 mm on 1 and 1.5 mm. Stiff board cannot go in otherwise; a real tongue bends.
- Known difference: where the hang tab is more than twice as high as the box is wide (length over about 17 widths, such as 885 × 23 × 403) a stiff tab cannot be put through the slit at all, and it passes the top flap and the tongue at 66 % of the slider.
- Resolved by the sweep: at 120 × 40, 50 and 60 × 160 our cut lines used to add up 4.73 short and 71.97 and 68.28 long. The dust flap is a third of the length at most, and the slit and notch are 3 or 5 boards there; the three tests in `hangingFlipTopWindow102051Sizes.test.ts` pass.
- Range: length, width and height go to 2000 mm as on Pacdora (see "Largest sizes" below). Smaller sizes: last section.
- Not checked: Pacdora's 3D on other boards than 0.5 mm; the round corners at the three hold-out sizes.
- Not checked: the sweep compares the sheet's size and two summed lengths, not each line. Where a rule was found, the lines were read too (bottom flaps, dust flaps and notch, hang tab and hole, tongue, lock tab and slot, window corner, slit); elsewhere two errors that cancel in the sums would pass.
- Other stocks away from the default size: read since, see the last section and the fixture.
- Not checked: widths under 20.6 other than the default 20 (the page does not take them); the hang tab's 10 mm corner cap anywhere but L 1000.

## Hold-out list (rules the readings do not pin)

1. Glue flap beyond 45: none found up to L + W = 1150.
2. Hang tab's corner cap of 10: one reading (L 1000, where a tenth of the height is 12.5).
3. The switch at W 150 (hang tab without its least height, hole that grows): read at W 150 against 151 on L 180, 200 and 400 only; it could be tied to something else that changes there.
4. Bottom flaps: widths under 20 (taken in proportion to W 20, not read); between 31 and 32 (the upper rule is taken from 32 itself); the front's rest at 22 is read at W 95, 100, 105, 110 and its end at 113.
5. Window corner under H 30: two readings (H 21.6 and 25).
6. Lock tab's neck and end on a crease under 20: H 21.6, 25, 30, 40, 50 only.
7. (Settled 28 December 2026: board steps, see the last section.)
8. The print edge's curve split limit (between 0.18 and 0.30 mm).

## 3D compared with Pacdora (25 December 2026)

Pacdora's own 3D view (its preview enlarged, slider at closed, about three quarters, about half and open) and the local 3D in the editor were looked at side by side, by eye.

| Stage | Pacdora | Local | Result |
| --- | --- | --- | --- |
| Closed | flat box, the hang tab standing above the middle of its top | the same | same by eye |
| About half | the body formed, one panel swung open at the left like a door, the window in the panel facing | the same | same by eye |
| Open | flat sheet | flat sheet | same by eye |

Not compared: fold angles at each step, timing, paper texture and the board's thickness in 3D.

### Order of the fold (28 December 2026)

Everything below is by eye, from Pacdora's 3D view (preview enlarged) and ours at the same size and slider place, looked at one after the other: 120 × 20 × 160 and 400 × 100 × 160, 0.5 mm. Ours used to be closing the bottom at half and the top at 75 %; only the stages' places on the slider changed.

| Slider | Pacdora | Local, after the change | Result |
| --- | --- | --- | --- |
| Closed | shut, hang tab up | the same | same by eye, both sizes |
| 87 % (default size) | top flap on its way down, cover still swung open | top flap further down, cover open | same order, ours a little ahead |
| 75 % | top still upright, dust flaps in (at the large size one still folding), cover open | top upright, dust flaps in, cover open | same by eye, both sizes |
| Half | bottom shut; top, dust flaps and hang tab standing; cover open at the left | the same | same by eye, both sizes |
| 12 % (default size) | tube made, bottom flaps still hanging | tube three quarters made, bottom flaps hanging | same order, ours a little behind |
| Open | flat sheet | flat sheet | same by eye, both sizes |

## Largest sizes (25 December 2026)

Pacdora's form keeps each of length, width and height at 2000 mm (5000 and 20000 typed; sizes read off the drawing's labels), and never a width above the length. Ours now does the same (`PACDORA_DIMENSION_MAX` in `lib/dieline/index.ts`; it was 1200).

Reading the wide sizes showed a rule the earlier readings (hang tab up to 50 high) could not: the hang hole's end rounds are never over 10 mm. At 2000 × 250 × 160 Pacdora's hole is 500 × 30 where ours was 500 × 75 (cut 45 too long); the end rounds read 9 at L 720 and 10 at L 800, 880, 960, 1200, 1600 and 2000 (W 200). Fixed in `hangingFlipTopWindowRules` (`HANG.holeEndMax`). This also changes sizes that the old limit allowed: any box wider than 150 whose hang tab is over 100 high (longer than 800).

25 readings added to the fixture, all matching: 2000 × 20, 30, 60, 100, 150, 200, 250, 300, 400, 500, 600, 800, 1000, 1200, 1500, 1999 and 2000 × 160; 720, 800, 880, 960, 1200 and 1600 × 200 × 160; 2000 × 1999 × 2000; 120 × 21 × 2000. On 2000 × 1999 and 2000 wide the cut is 0.15 off: Pacdora's path at 2000 × 2000 × 160 is 46398.44 of straight lines, 18 quadratic rounds of 1064.28 and arcs of 153.6, 47616.32 in all (the browser measures 47616.36); the test measures each of our rounds as 32 straight pieces and comes 0.11 short.

Not checked: other boards at these sizes (0.5 mm only); 3D at these sizes beyond one look in the editor at 2000 × 2000 × 160 (it folds; not compared with Pacdora).

## Second board and other thicknesses (25 December 2026)

Read on Pacdora's editor drawing on E-flute; 46 rows in the fixture's `corrugated-e` set, all matching.

- **Largest sizes on E-flute 1.5 mm** (20 rows): 2000 × 2000 × 160, 2000 × 22 / 50 / 150 / 250 × 160, 1600 × 22 / 200 / 201 / 250 × 160, 1601 × 22 × 160, 400 × 22 × 160, 120 / 121 × 22 × 2000, 1600 × 22 × 2000, 1990 × 150 × 160, 2000 × 1990 × 160, 2000 × 1990 × 1990, 2000 × 2000 × 1990 and 2000 × 2000 × 2000. On E-flute a width of 20 or 21 comes back as 22.
- **Found and fixed, the glue flap on thicker board:** "never wider than the box" is the side it lies on (two boards wider than the width) less 1 mm. In 0.5 mm board that is the width, as before; on E-flute at L 2000 it reads 24 at W 22, 27 at 25, 32 at 30, 37 at 35, 42 at 40, 44 at 42 (1.5 mm), 23.2 at W 22 and 31.2 at W 30 (1.1 mm), and the step's 45 from W 46. Ours was 2 mm narrow there.
- **Found and fixed, E-flute at its own other thicknesses** (400 × 100 × 160 at 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.9 and 2 mm; cut coordinates compared, then size, cut and crease): the small relief up to 1.4 mm and E's from 1.5; the lock tab's neck 2.5 from 1.1 to 1.5 and 5 from 1.6; a dust flap's end leans 1 up to 1.5 and 2 from 1.6. Ours had those steps at 1.25, 1.2 / 3 and 2 mm, never read between the stocks' own calipers.
- **Size limit on E-flute:** the length is drawn at 2000. The width and height fields take 2002 and 2005 (the inside at 2000), but the drawing was never seen to follow them: the largest drawn is 2000 × 2000 × 2000, which is our limit.
- Four rows (2000 wide) carry the measuring gap of the same sizes on 350 g white.
- Other thicknesses: next section.

## Every stock at its other thicknesses (28 December 2026)

53 readings on custom corrugated board from 0.8 to 5 mm, at the default size and at lengths of 60 to 1000 and widths of 20 to 400. All are in the fixture's `corrugated-custom` set and match (sheet size, cut and crease).

- **Found and fixed:** the relief is half the fit (`lidFit`); its height and the tongue's shoulder follow from it; the lock tab's neck is 1.5, 2.5, 5 and 8.5 mm; over 3 mm board the lock tab is up to 6 mm longer.

**The material menu follows the size.** One rule fits every size read (`foldingBoardTop` in `lib/dieline/boardRange.ts`; readings in `resources/js/fixtures/dielines/material-menu-by-size.json`, checked by `lib/three/materialMenuBySize.test.ts`): the length allows 1 mm (N, F) up to 60, 3 mm (B) up to 160, 4 mm (C, BE) up to 210 and 5 mm (A) over that; a width of 30 or less stops at 3 mm; 5 mm needs a width of two fifths of the length. A box lower than a third of its width loses one step, unless its length allows 5 mm; a length of 40 or less allows no flute at all (29 December 2026). Read at 44 sizes. A size edit changes the stock as on Pacdora: any custom board, and a flute whose own range the size cuts short, to the last flute whose whole range fits (A at 5 mm, C at 4, BE too, B at 3, N at 1, F too), custom papers to 200 g art paper; what still fits stays with its thickness. The rule is `fitStockToSize` in `resources/js/lib/three/materials.ts`, the readings are in `resources/js/fixtures/dielines/stock-after-resize.json` (28 December 2026), checked by the same test.

Menu, large sizes (28 December 2026): A-flute is the last at 400 × 302 × 600, 1000 × 800 × 1200 and 2000 × 1500 × 1000 too; no double wall was seen.

## Thicknesses in hundredths, uneven sizes and inches (29 December 2026)

Read: custom corrugated board at 91 thicknesses (0.8 to 5 mm) and custom white at 28 (0.2 to 0.8) at 400 × 300 × 400, custom white at ten and custom corrugated at six at 60 × 40 × 60, six uneven sizes, and 7.875 × 5.125 × 6.31 in (200.02 × 130.17 × 160.27). The fixture now holds 579 readings. All rows are in the sweep fixture and match (size 0.02, creases 0.1, cut 0.15 mm).

- **Found and fixed:** the lock tab's neck goes from 2.5 to 5 mm at **1.6 mm** board, not at 1.51 (2.5 read at 1.51, 1.55, 1.56, 1.57 and 1.59; 5 at 1.6 and 1.61). The dust flap's lean does change at 1.51.
- **One drawing not followed:** right after custom corrugated board is picked and set to 1 mm at 60 × 40 × 60 the page draws creases of 767.35, with the allowances of the 1.5 mm it opened at. Typing 1 again gives 769.95, which ours draws.
- Pacdora turns every typed inch into millimetres and rounds it to 0.01 mm (`toFixed(2)`) before drawing; its fields and labels then show the rounded size (7.8748 in for a typed 7.875). Ours does the same (`sizeToMm` in `geometry.ts`, `inchRounding.test.ts`).
- No page can be read at every size: sizes and thicknesses between the readings come from the rules.

## Smallest sizes and other materials (29 December 2026)

Read, all matching: 37 sizes in 350 g white from 20.6 × 20.6 × 160 to 260 × 60 × 50, among them lengths of 20.6 to 51, heights of 21.6 to 50 and 155 × 152 × 160; custom art, F-, E- and B-flute, 350 g kraft and custom corrugated at 155 × 152 × 160, 155 × 152 × 30, 155 × 22 × 30, 120 × 60 × 40 and 100, and 100 × 22 × 30; N-flute at 45 × 21 × 300. All these rows are in the sweep fixture.

- **Found and fixed, on boxes under about 50 long or low ones:**
  - the hang tab is lower: its hole's end round is `min(3, round(round(L / 2) / 4) / 2)` and its height 24 times that over 3, a third of its width at least;
  - the tuck tongue is never deeper than its base is wide;
  - the slit is 1, 2, 3 or 5 boards: a step up over lengths of 30, 50 and 100 and one more where the width is half the length or more;
  - the lock tab stands out three necks at least;
  - the window's corner is no more than half the rounded window width, to the whole millimetre below;
  - the bottom flaps' corners are square up to a length of 32 as well as up to a width that rounds to 21.
- **Smallest size Pacdora's form takes:** length and width 20 + the board's room (20.6 in 0.5 mm), height 20 + 2 boards + the room (21.6; 30 in 3 mm). Our form now keeps the same smallest sizes (`formDimensionMin` in `lib/dieline/index.ts`, test `dimensionLimits.test.ts`). A saved design under them stays valid and is not changed. The default width of 20 is under it: it stays until a width is typed.
- **A width above the length is drawn as the length** (60 × 80 × 100 came out 60 × 60). Our form does the same (`pacdoraFormSize`).
- The menu on low boxes: E the last at 120 × 100 × 30, B at 180 × 150 × 40 and 100 × 22 × 30.

## Print edge away from the default (30 December 2026)

Read at 13 sizes on 350 g white (45 × 30 × 140 to 300 × 60 × 250) and 5 on E-flute. All match, the sheet labels too; the line is now drawn by the shared `lib/dieline/printEdge.ts`. The readings are in `resources/js/fixtures/dielines/print-edges/`, checked by `pacdoraPrintEdges.test.ts`.

- Not checked (31 December 2026): which way an exact half of a hundredth of a millimetre goes when a size is typed in inches (8.125 in is 206.375 mm). The page took it down on every box where it was read; here it was not read, and ours still rounds as before (`HALF_INCHES_DOWN` in `lib/dieline/geometry.ts`).
