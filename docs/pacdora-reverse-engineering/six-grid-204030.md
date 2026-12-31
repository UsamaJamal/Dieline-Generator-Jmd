# Pacdora 204030: custom dimensions folding box 6 grid

Local style `six-grid`, slug `folding-box-6-grid`. Page: https://www.pacdora.com/dielines-detail/custom-dimensions-handle-box-bottom-lock-dieline-204030 (found by its model number). Read on 30 December 2026.

Default: 304 x 204 x 130 mm, Manufacture dimensions, E-flute, 1.5 mm. One sheet; the page has no Details tab.

**Status: every reading taken is equal, but for the one row under "Cut length", the five steps under "In inches" and one print edge under "Low boxes". See "Not checked" for what was not read.**

## What was read and compared

- Some 210 size and board readings: 60 to 2000 long, 51 to 2000 wide, 21 to 2000 high, 0.2 to 15 mm, on paper and flute. Sheet, cut, crease, print edge and the numbers on the drawing. Fixtures `sweeps/` and `print-edges/folding-box-6-grid-204030.json`.
- The default's whole cut and its creases, line on line both ways and crease end by crease end, within 0.02 mm, and its whole print edge within 0.03: `whole-defaults-rows-163-172.json`, `wholeDefaults.test.ts`.
- Half the cut at 61 sizes and boards, line on line both ways, within 0.03 mm (the page's points are rounded to 0.01 mm): `folding-box-6-grid-204030-halves.json`, `sixGrid204030.test.ts`. At the other sizes the lines are compared by the sheet, the summed length and the print edge.
- **Equal lengths hid a wrong round.** The four rounds at the handles' feet were drawn turned the other way: the same ends, the same length, the same sheet, another line, up to 31 December 2026. Only the points showed it.
- The material menu at 45 sizes, each stock's range and the stock after a size edit: `folding-box-6-grid-204030-menu.json`, `lib/three/sixGrid204030Menu.test.ts`.
- An exact half of a hundredth goes down, in Manufacture and Outer: 10.625 x 8.125 x 4.375 in is drawn 269.87 x 206.37 x 111.12 and shown 10.6248 x 8.1248 x 4.3748 (31 December 2026). Inner and Outer 10 x 7 x 4.5 in, 0.1 and 9999 in each field read too: `inchRounding.test.ts`; .1 gives 52 x 51 x 21 on N-flute, 9999 gives 2000 (as Outer too).
- Four sizes typed in inches on E-flute: `folding-box-6-grid-204030-inches.json`, `sixGrid204030Inches.test.ts`. A typed size is turned to millimetres and rounded to 0.01 mm before it is drawn.
- Info's inner and outer sizes on 0.2 to 10 mm.
- The places of the size numbers at 304 x 204 x 130, 304 x 204 x 300 (E-flute) and 210 x 150 x 300 (AA-flute). The width stands a quarter down the second wall, over the window's foot; so it does on the page.
- The 3D closed and part folded at the default size, seen side by side.

## Rules

`styles/sixGrid204030Drawing.ts`, `styles/sixGrid204030Profile.ts`.

- The small measures (window, hook, notch, hook slot) go by the third of the length in whole millimetres. The handle is half the height, 50 mm at least, and never more than the height or half the length.
- Board: the room is the board less half its `lidFit`; the step is two thirds of the board in whole millimetres, none under 0.75 mm; the last wall is short by 0.5 mm on paper under 0.6 mm, by 1 to 4 mm board, 2 to 8 mm and 3 above. The rounds of the cross slots stop at 10 mm. A divider's hole is never narrower than its slot nor lower than the board and its step, but for low boxes (below).
- A flute the size allows only thinner than its own (F at 1 mm, AA at 9, BCB at 10) is cut at the allowed thickness and, as picked, keeps the room of its own: `HELD`, `steppedBoard`.
- Info: inside = L and W less `lidFit`, H less `lidFit` and two boards; outside = the size less `lidFit` plus two boards each way.
- Print edge: grown from the cut with a square step where each relief and each handle's foot is. At the foot the readings do not tell the step from the round, now that it is turned the right way: over 210 of the 213 rows the two differ on 15, all on 10 mm board and thicker, by 0.02 mm in length, and both agree. The step was kept; three low boxes were not tried this way.
- Menu by size: `sixGrid204030Top` in `boardRange.ts`.

## Low boxes on thick flute (31 December 2026)

Ours was wrong here until this day, and equal sheets hid it. Read in one sitting in mm, some 65 steps in all three modes on E, B, C, A, BC, AB, AC and AA (`sizeMode.test.ts`, "low boxes of thick flute"), with the page's whole cut and creases at eight of them, line on line within 0.03 mm (`folding-box-6-grid-204030-low.json`, `sixGrid204030.test.ts`).

- The slot across the length dividers and up the end dividers is never deeper than half the divider, (H - board) / 2 in whole millimetres: 9 mm on E and B, 8 on C and 6 on AC at 20 high.
- The dividers' hole is never higher than half of what that slot leaves, (H - slot - board) / 2 in whole millimetres: 5 mm on E, 4 on B and C, 3 on AC. The board and its step, under which it otherwise never goes, do not hold against that.
- The end divider's hole is one board lower. At 20 high nothing is left of it on C-flute, and on AC-flute the page draws it upwards from the crease, 6 mm. Ours draws the same lines; in 3D it then has no tab.
- On these boxes only the Manufacture size counted, not the mode: AC-flute 36 high in Manufacture is Outer 42. Where the numbers shown stand on another step, see "The board as Inner and as Outer".
- The flute a size opens goes by the numbers shown, not by the Manufacture size: A-flute at an Outer 136 x 76 x 27 goes to B, not to E (`sixGridTop`, `fitStockToSize`). 10201801, 150440 and 184130 do the same.
- **A difference left as it is:** AC-flute at its least Outer height, 466.7 x 282.6 x 26: the page's print line falls to a speck 1.1 mm round. A millimetre higher it is whole again and equal. Ours stays whole at 26 too.
- Brought from AA-flute to AC by the least height as Outer, the box keeps 27; AC by itself goes to 26. Ours does the same.

## The board as Inner and as Outer (31 December 2026)

One sitting in mm, 43 steps as Inner and 51 as Outer, in the numbers, cut, crease and print line (`sixGridInnerOwnSteps`, `sixGridOuterOwnSteps`, `sizeMode.test.ts`). 203010 as Inner does the same, and its document has the rule at length. All equal.

- The menu, its range, the flute left after a size edit and the thickness in the field go by the numbers shown; the board drawn by the Manufacture size, no thicker than its step takes and as thick as the flute is itself.
- As Inner the Manufacture size is the larger one. BCB-flute picked at 590 x 300 x 200 has 10 mm in the field, is drawn 11 mm thick and shows 198 high. AA at 304 x 150 x 130 shows 128, at 304 x 204 x 67 65, F at 60 x 60 x 40 39.6; at 304 x 204 x 130 (BCB), 304 x 140 x 130 (AA) and 110 x 54 x 49.6 (F) both sizes ask the same board and the height stays.
- As Outer it is the smaller one, and the board is thinner: BCB 9 mm at 304 x 152 x 130 and 304 x 204 x 68, 3 mm at 205 x 130 x 100; AA 3 mm at 206 x 100 x 100; B 2 mm at 122 x 90 x 60; AC 3 mm at 205 x 100 x 60. The numbers stay: Outer asks only the room.
- F, AA and BCB keep the room of their own thickness as picked. Once a size, the thickness or the size mode is changed it goes by the thickness in the field: BCB picked at an Outer 304 x 204 x 130 and turned to Inner, to Manufacture and to Inner again is the plain 10 mm board each time. Ours remembers it with `typedThickness` (`boardAsShown`).
- **A size edit that moves the flute itself** goes by the same rule: the new flute comes at the thickness the numbers shown allow and is drawn at that of the Manufacture size. A second sitting of 31 steps (`sixGridMovedSteps`): BCB to AA, AAA to AA, AA to AC, AC to B, BC to B, B to E, as Outer and as Inner. BCB at an Outer 304 x 204 x 130, then 152 wide, is AA of 10 mm drawn 9 mm thick (sheet 917.25 x 464.5, slots 19 wide). Ours had put 9 mm in the field there, because it asked the Manufacture size for the new thickness (`fitStockToSize`). The page's whole cut and creases after five such edits: `stepped-cartons-moved-flute.json`, within 0.03 mm.
- **Our 3D** folds the board the sheet is drawn with, not the one in the field (`foldedThickness`): BCB at an Outer 205 x 130 x 100 has 10 mm in the field and is drawn and folded at 3. Closed, no piece goes through another. On the way the long dividers cross each other and the end floors' slots, as they do on plain B-flute there. The page's own 3D stays the default box.
- The page can name the flute it left for a moment longer: after 40 high at 205 x 130 it still said BCB at first and AC when read again, with the same drawing.

## In inches, as Inner and Outer (31 December 2026)

109 steps typed one after another on E, B, C, AA, AC and N-flute and 350 g white, with the least and the most of each field: `inch-steps.json`, `inchSteps.test.tsx`. 104 are equal in stock, numbers, sheet, cut, crease and print edge. The other five are two places where the page went on naming a flute that it had stopped drawing:

- AA-flute, Inner 18.375 x 11.125 x .1: the page still said AA, "0.3546~0.3546in", and drew AC-flute's 9 mm; the next width went to AC. Two steps, the drawings equal.
- C-flute, Outer 18.375 x .1 x 7.375, then .1 long: the page still said C and drew N-flute. The next two sizes it drew in C again, ours in N.

Typed the same way in mm later that day, the page changed to AC and to N at once and stayed there, as ours does. Each was seen once in inches and not tried there again.

## 3D order

Walls; end dividers with the end floors; long dividers with the long floors; end tops; lids with their handles; hooks. The heads of the hooks turn back while they pass the handles' slots and straighten at the end. 

Pieces that pass through each other, from the pictures of the page's slider (30 December 2026, 304 x 204 x 130, E-flute) and `foldClashes` on ours:

| Pieces | Page | Ours |
| --- | --- | --- |
| Long divider and long divider | Yes, plain at 40 %: both stand square on their hanging floors and cross in an X | Yes, from 38 (120 x 80 x 40: 40) to 48 %, while both come up through the end floors' one slot from two sides; no timing takes it away without cutting the end floors. The earlier crossing, while they turn, is gone: divider 1 turns 3 % ahead of divider 3 |
| Long divider and end floor | Not seen: no picture between 40 and 50 % | Was ours at 42 to 46 %; gone at both sizes |
| Long divider and end divider, or its tab | Not seen, as above | Was ours at 43 to 48 %. Gone at 120 x 80 x 40. At 304 x 204 x 130 it still cuts the end dividers at 43 to 46 %, by up to 21 mm (32 before): the long divider (128.5) is higher than its floor is deep (101.5), so it cannot be in both slots at once |
| Head of a hook and handle | Not seen: at 88 and 90 % the head is beside the handles | Was ours at 92 %; gone, the head now straightens only from 95 %, when the hook is down |
| Hook and the handles' feet | Not seen in the pictures, but follows from them: the handles already stand at 85 % while the hooks are upright, and the hook lies under their feet at the end | Stays, 88 to 93 %: the hook's whole part before its slot must pass the feet, whatever the timing |

`sixGrid204030.test.ts` allows only the first, the third and the last at the default size. `foldCollisions.test.ts` allows only the last, at 120 x 80 x 40; it does not see the first there, because two equal boards crossing edge on edge escape its check, so `sixGrid204030.test.ts` follows the two dividers as lines.

## A trap on the page

After a pick from a thin paper the thickness field shows the range's least number (E-flute "1.1"), while the drawing and Info are those of 1.5 mm. Ours shows 1.5.

## Cut length at 2000 x 2000 x 2000

The browser measures a round as cubic curves. This drawing has 5028 mm of rounds, 0.52 of the 0.57 mm between our cut and the page's. That row alone carries `cutWithin` 0.6.

## Size modes and 3D on the page

- The Inner and Outer dimensions modes were chosen at 304 x 204 x 130 on AB-flute (8 mm): the sheets (1099 x 593, 1035 x 497) are ours of the Manufacture size Info's rule gives back. Our editor has the three modes since 31 December (`lib/dieline/sizeMode.ts`). Read on 31 December 2026 and equal, steps in `sizeMode.test.ts`: Inner goes to 2000 less what the inside is smaller (1998 x 1998 x 1995 on E, 1980 x 1980 x 1950 on AAA-flute), Outer to 2000 each way (E, N, AAA), the least is 50 x 50 x 20 as Inner on N and 51 x 51 x 21 as Outer, and E picked on an AB box in Inner keeps the numbers shown.
- The page's 3D stays the default box whatever size or board is chosen (900 x 600 x 400, 200 x 130 x 300, 210 x 150 x 300 and AB-flute looked at), so there is nothing to compare at other sizes. Ours follows the size; `sixGrid204030.test.ts` checks it at 7 sizes and boards.

## Size arrows

Our own rule, not Pacdora's place (31 December 2026): where a number would come out under about 1.2 % of the sheet, the arrow stays and its number goes to the nearest free place in the same panel or the one beside it, off every line, arrow and other number (`withReadableNumbers` in `dielineAnnotations.ts`, `readableNumbers.test.ts`). Here on low walls (22 mm at 304 x 204) and on large boxes (1000 x 600). The width's number stood on the tongue's cut line, at the default too: it steps off it, just under its arrow and in the same size.

Read off the arrows themselves on 31 December 2026, E-flute, at 304 x 204 x 130, 900 x 204 x 130 and 200 x 100 x 130 (0.43 to 1.54 pixels a millimetre): the ends of L, W and H lie on the creases in Manufacture, 5 pixels short of them as Inner, 5 past them as Outer; ours is within 0.1 pixel (`arrowsInMode.test.ts`).

## Not checked

- The print edge point by point at sizes other than the default and five more (60 x 51 x 21 on N, 900 x 600 x 400 and 900 x 600 x 60 on AA, 600 x 400 x 32 and 304 x 204 x 32 on AC; `print-edge-points-203010-204030.json`, within 0.03 mm): elsewhere its box, length and area are equal.
- The two places under "In inches" a second time in inches.
- 3D on the low boxes of thick flute beside the page's.
- The material menu in Inner and Outer at a size where the numbers shown and the Manufacture size open another flute: the range of the flute picked was seen at some twenty such sizes and goes by the numbers shown, the list itself was opened at 304 x 204 x 68, 205 x 130 x 100, 205 x 130 x 40, 206 x 100 x 100, 61 x 60 x 40, 60 x 60 x 40, 125 x 90 x 60 and 205 x 100 x 60 as Outer; as Inner only the flute picked was seen.
- "The board as Inner and as Outer" on custom corrugated board.

- Large sizes in our editor write the size numbers and the panel letters small: the limits (32 and 11 mm) are shared by every box and were left alone.

## Bleed field

No Bleed field on the page (no Details tab; seen 31 December 2026): the page draws 5 mm on E-flute. Our field, 0 to 10 mm, is an addition of ours.
