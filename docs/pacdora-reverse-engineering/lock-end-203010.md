# Pacdora 203010: custom dimensions cartons lock-end

Local style `lock-end`, slug `cartons-lock-end-203010`. Page: https://www.pacdora.com/dielines-detail/custom-dimensions-cartons-lock-end-dieline-203010 (found by its model number). Read on 30 and 31 December 2026.

Default: 322 x 204 x 102 mm, Manufacture dimensions, B-flute, 3 mm. A base and the lid that goes over it, 20 mm apart.

**Status: every reading taken is equal, but for the page's own print line on the largest box ("Sizes to 5000"). See "Not checked".**

## What was read and compared

- Some 176 size and board readings, sheet, cut, crease, print edge and the numbers on the drawing: 40.6 to 5000 long, 40.6 to 5000 wide, 20.3 to 5000 high, 0.2 to 15 mm, on paper and flute. Fixtures `sweeps/` and `print-edges/cartons-lock-end-203010.json`.
- The default's whole cut and creases, line on line both ways, within 0.02 mm, and its whole print edge within 0.03: `fixtures/dielines/whole-defaults-rows-163-172.json`, `wholeDefaults.test.ts`. Ten low boxes are compared the same way, every cut and crease within 0.03 mm ("Low boxes"). At every other size only sizes, lengths and the print edge's box, length and area are compared.
- Each stock of the menu as picked at the default size: every flute it offers there, custom board, the white, kraft and art papers, custom white 0.2 to 0.8 mm.
- 45 values typed in the Details panel at the default size, each with its drawing: `cartons-lock-end-203010-pacdora-details.json`. Test: `lockEnd203010.test.ts`.
- The limits of the Details fields on 0.8, 1, 1.5, 2, 3 and (in part) 5 mm board at the default size, at 400 x 360 x 90 and 250 x 150 x 120 on 3 mm and at 333 x 211 x 77 on 1.5 mm, there with one, two and three tabs.
- The material menu at six sizes, the ranges it shows and the stock after a size edit; Info's inner and outer sizes on six stocks: `cartons-lock-end-203010-menu.json`, `lib/three/lockEnd203010Menu.test.ts`.
- The default and two sizes typed in inches on B-flute: `cartons-lock-end-203010-inches.json`, `lockEnd203010Inches.test.ts`. An exact half of a hundredth goes down, sizes and Details numbers alike (11.875 in is 301.62 mm, a corner flap of 3.125 in 79.37): `inchRounding.test.ts`, with 350 g white and 0.1 in (40 x 40.6 x 40 on 350 g white) and 9999 in (5000) in each field.
- The places of the Details numbers and the size numbers, and the 3D at ten steps of its slider, seen side by side.

## Rules

Every rule is in `styles/lockEnd203010Drawing.ts`: `lockEndBoard` (what the thickness gives), `lockEndRules` (what the size gives) and `lockEndLimits` (what the Details panel allows).

- One slot a side to 120 mm of width, two from 120, three from 350. When a number of slots is typed, the other values keep what they had as far as the new limits allow; one slot starts at 0.4 of the width.
- A tab is as wide as its slot once a slot spacing of the user's own is set.
- The base's ear is two fifths of the width, and no more than twice the height, there down to the whole millimetre: at 322 x 204 on 350 g white 80 at 40.3 high, 60 at 30.4 and 72 at 36.1, on E-flute 66 at 33.4 and 76 at 38.35 (five readings, 31 December 2026; ours had 80.6 until then).
- Under 30 mm of height the strip between the double creases is narrower (`lowRoll`).
- Board to 0.5 mm has a gap of 2 mm, 3 above it; no slant at the fold-in flap to 0.3 mm.
- A flute the size allows only thinner than its own (F at 1 mm, AA at 9, BCB at 10) is cut at the allowed thickness and, as picked, keeps the room of its own: `steppedBoard`, shared with 204030 ("The board as Inner").
- Pieces set so close that their print edges meet have one print edge round both, and the gap closed in between is filled.
- A height above the shorter side is drawn as the shorter side.
- Info: `lockEnd203010Sizes`.
- Menu by size: `sixGrid204030Top` in `boardRange.ts`; both cartons step alike. It goes by the numbers shown, not by the Manufacture size ("Inner"), and at 40 long, which only Inner reaches, no flute is left (E-flute goes to 350 g white at 40, 60 and 100 wide, 40 high; at 40 x 100 x 40 every flute of the menu is off).

## Inner

One sitting of some 70 steps on 31 December 2026 (one project, mm; order of typing and stock before each in `lockEndStockSteps`, `sizeMode.test.ts`).

- **The flute left after a size edit and the menu ask the numbers shown.** On B-flute at 90 x 60 the length was typed 130, 125, 121, 120.5 (B stays), 120 and, with B picked again at 121 each time, 115, 105 and 97 (E-flute); those from 98.5 to 120 are over 120 in Manufacture. At 180 x 120 the height 45, 42, 41, 40 (B stays), 39.5, 39, 37 and 30 (E). On C-flute at 130 x 80 the length 205, 200.5 (C stays) and 200 (B). The menu ends at B at 121 x 90 x 60 and 180 x 120 x 45, at E at 120 x 90 x 60 and 180 x 120 x 39.5. Until that day ours went by the Manufacture size and kept B, or offered BCB, at such sizes.
- At 40 x 40 x 40 E-flute goes to 350 g white.
- **A height under 30 as shown and not in Manufacture takes length away.** The page finds the Manufacture length with the narrow double creases a height under 30 has, by the number typed; the box is then 30 or more in Manufacture, has the wide ones, and shows that much less: 322 x 204 on B-flute, height 29, is 310 long, height 28 after it 298, 27.5 (29.5 in Manufacture) leaves 298, 28 again 286. AC-flute at 300: height 24 gives 244. Picking another flute or Manufacture and Inner again does it too (B to E at 29 high: 310 to 308, then 306). Ours follows (`manufactureSize`); until then it kept the length.
- **The board as Inner.** A second sitting of 62 steps the same day (`lockEndOwnSteps`, `sizeMode.test.ts`), all equal in the numbers, cut, crease and print line; 204030 does the same. The menu, its range, the flute left after a size edit and the thickness in the field go by the numbers shown. The board drawn goes by the Manufacture size: no thicker than its step takes, and as thick as the flute is itself. So it is too when a size edit moves the flute: BCB at an Inner 322 x 204 x 102, then 165 wide, is AA of 10 mm drawn 9 mm thick and shows 328 long; 150 wide gives AC, 200 long B (`lockEndMovedSteps`, 6 steps; the first whole, line on line within 0.03 mm, in `stepped-cartons-moved-flute.json`). Our 3D folds the board as drawn, not as in the field (`foldedThickness`).
  - The numbers typed are turned into the Manufacture size with the field's thickness. Where the board drawn is another, the box then shows other numbers. BCB-flute picked at 322 x 165 x 102 (field 10 mm) stands on AA's step in Manufacture, is drawn 9 mm thick and shows 328 long; at 560 x 300 x 200 it is drawn 11 mm thick and shows 554. B-flute at 150 long with the width 76 typed is drawn 2 mm thick and shows 158 x 76, where the menu has no B; the page goes on naming it.
  - F, AA and BCB, held by the step to 1, 9 and 10 mm, keep the room of their own 1.2, 10 and 11 mm as picked. Once a size, the thickness or the size mode is changed the room goes by the field's thickness (`typedThickness`, set by `boardAsShown`): AA picked at 322 x 165 x 102 and then 204 wide is the plain 9 mm board, BCB picked at 610 x 300 x 200 and 10 typed the plain 10 mm.
  - Until that day ours held them by the Manufacture size and drew the field's thickness.
- The least is asked of every side at any size edit: 40 x 40 x 29.8 on white shows 39 long, and 40 again once a height of 29 is typed.

## Low boxes

322 x 204 on B-flute at 20, 22, 24.5 and 29.5 high, C-flute at 22.5, 24.5 and 29.5, AC-flute at 26, 27.5 and 29.5, whole cut and creases of both pieces: `cartons-lock-end-203010-low.json`, `lockEnd203010.test.ts`. Equal as ours stood. 22, 22.5 and 26 are the least the page takes there. Only 1 typed as the very first size of the project gave 20 on B-flute; 1 typed later gave 22 each time, and ours gives 22.

## 3D order

The base folds up first (done at 0.4 of the slider): long walls with the corner flaps, side walls, inner sides over. Then the lid, on its right, stands up while it folds (0.44 to 0.8), turns over the base and goes down on it. `LOCK_END_STEPS` in `three/assembly.ts`. The page's 3D stays the default box whatever size or board is chosen; ours follows the size.

## What stays once a number is typed

Untouched, and after the bleed alone was typed, every Details number follows the size and the board. As soon as another one is typed all the others stay as they were shown, held to their limits, and come back when the size does; the next typed number holds them as shown at that moment. One sitting of 16 steps on 31 December 2026 over B, E, C and 350 g white (sheet, cut, crease and bleed line at each): `heldDetails.test.ts`, `HOLDS_DETAILS` and `HOLDS_AS_SHOWN` in `useEditorStore.ts`. A second sitting at 500 x 204 x 140 gave the limits on 350 g white, N, E and B:

- NX 2 to 3 to 0.5 mm board, 3 above it, and to 6 from 3 mm board on (3 only on 2.5 and 2.9). NY from the board's thickness to 1.5 NX, rounded: 5 at most where NX is 3, 9 where it is 6. R to half NX and never more than the board. Read again at the default size on 0.8, 1, 1.2, 2.5, 2.9, 3, 4, 5, 6.5 and 7 mm the same day (`limits` in the details fixture); until then ours let NX go to 6 on 2.5 mm and NY down to 3 on thick board.
- NY's own value, read off the untouched drawing's ear foot on 31 December 2026: 3 on 1 and 1.5 mm board, 4 on 3 and 3.5, 5 on 4, 6 on 5 and 6, 6.5, 7 and 8 on those boards, 9 on 10 mm; it is never under the board nor over 1.5 NX. A Part spacing of 25 typed on 7 mm leaves it at 7. Its point lies on a straight line, so on 6.5 mm and more only the number shown was wrong in ours (6 until then), not the drawing.
- On board to 0.8 mm SW1 is 1 mm less than the slot, 2 mm less to as long as it. The tab's foot stays as wide as the slot; what SW1 is shorter by leans the tab's ends in and the slot's as well. Until that day ours took no notice of SW1 there, so a saved box on such board with a typed SW1, NX, NY or R can draw a little differently now; untouched ones do not.

**The bleed.** On 350 g white 5, 3 when typed; E-flute then takes 5, and white again keeps 5 (31 December 2026, `HOLDS_BLEED`, `flapSizes.test.ts`). A typed one is held to 3 to 10 on paper and 5 to 10 on flute (on E-flute 2 and 3 give 5, 6 stays, 40 gives 10; on white 1 gives 3), and stays over a size edit that changes the stock: 8 typed on B at 322 x 204 x 102 is still 8 at 121 long, 101 wide and 33 high (E-flute there), 3 on white stays over sizes and becomes 5 when BC-flute is picked (`HOLDS_BLEED_OVER_SIZE`). Until 31 December ours took 0 to 10. Not read: the bleed when a size edit then brings the paper back.

## Reading traps

- Typing a number in the Details tab fixes all of them for the project: later sizes keep them (opening the tab does not, and a typed bleed does not; 31 December 2026). Read sizes, stocks and inches on a fresh project and Details last.
- After a size edit the height field can wait for the redraw; go by the numbers on the drawing.
- The page's print area is the sum of the two outlines with their direction; on some boards they run opposite ways and the reading is the difference (`twoOutlines` in the fixture).

## Print edge

On 9 mm board under 30 mm of height (322 x 100 x 26 and 22) the page's print line has a square step at the base's corner, where the strip between the double creases is narrower than nothing (`basePrint`). Equal point by point since 31 December 2026: `print-edge-points-203010-204030.json`, `wholeDefaults.test.ts`.

## Sizes to 5000

The page takes 5000 mm a side here, in every stock tried; ours took 2000 until 31 December 2026. 21 rows over 2000 (B, E, AC, AAA-flute, white and kraft) are equal in the numbers on the drawing, sheet, cut, crease, print line and the slots' places: `cartons-lock-end-203010-over-2000.json`. Slots stay three a side and 293 mm long. The menu at 4000 x 2050 x 1200 offers every flute up to AAA and all paper but 120 g kraft.

**One corner of the page's own is not followed.** At 5000 x 5000 x 5000 on E- and AC-flute, and at 4978 x 4996 x 4978 as Inner on B-flute, the page puts no bleed round the base: its print line there is the base's cut, notches and all (its lid has its 5 mm). At 5000 each way on B, AAA and white it has the bleed. Ours always has it.

Ours draws the largest box in 0.15 s, 0.4 to 1.5 s the first time.

## Size arrows

Our own rule, not Pacdora's place (31 December 2026): where a number would come out under about 1.2 % of the sheet, the arrow stays and its number goes to the nearest free place in the same panel or the one beside it, off every line, arrow and other number (`withReadableNumbers` in `dielineAnnotations.ts`, `readableNumbers.test.ts`). Here on low walls (22 mm at 322 x 204) and at 1000 x 600 up to 120 high. One that can be read but stands on a cut or a crease steps off it in the same size: at 44 x 44 x 35 the width, at 322 x 44 x 102 the height.

Read off the arrows themselves on 31 December 2026, B-flute. In Manufacture (322 x 204 x 102, 1200 x 204 x 102, 150 x 100 x 100; 0.30 to 0.96 pixels a millimetre) the ends of L, W and H lie on the lines, the length's on the slots' outer edges. As Inner (1200 x 204 x 102, 150 x 204 x 102, 150 x 100 x 100) they are 5 pixels short; ours is within 0.1 pixel (`arrowsInMode.test.ts`). As Outer the page jumped from 150 x 100 x 100 to 45 x 47 x 21.5, as said below, but its arrows ended 5 pixels past the creases there; no size of that mode is compared.

## Not checked

- R typed 0.2 or less on 350 g white: the page leaves lines of the drawing out (its cut drops by 1200 mm), so there is nothing to compare.
- Triple walls: AAA (15 mm) at 601 x 300 x 100, BAC (12), BAA (13) and ACA (14) at 601 x 204 x 100 and 601 x 299 x 100, equal in sheet, cut, crease and print edge; no other sizes or thicknesses of theirs.
- The Outer dimensions mode: Pacdora's own page is unsound in it (picked with nothing typed it goes from 300 x 200 x 90 to 122 x 48 x 21.5, a typed 350 becomes 310 or 43), so nothing there can be compared; ours goes by the Info panel's rule. Seen again on 31 December 2026: 322 x 204 x 102 on 350 g white becomes 119 x 43.8 x 20.7 when Outer is picked, and 300 typed becomes 259.6. The Inner mode was read at five sizes on B and E, at its least, 40 x 40 x 20, and at its most, 4978 x 4996 x 4978 on B and 4988 x 4998 on E: equal (`sizeMode.test.ts`, 31 December 2026).
- Which sizes near 5000 the page gives no bleed round the base, beyond the three found.
- "The board as Inner" on custom corrugated board, and on the Outer mode (unsound on the page; ours follows 204030's rule there).
- A size typed in inches as Inner with an exact half was read with two Details numbers typed as well, and is not in a test.
