# Rotating magnetic gift box (184130)

Local style `rotating-gift`, slug `rotating-magnetic-gift-box`. Page: https://www.pacdora.com/dielines-detail/custom-dimensions-packaging-rotate-dieline-184130 (found by its model number). Read on the editor's own drawing on 30 and 31 December 2026. No DXF was exported.

Default: 100.6 x 60.6 x 21.1 mm, Manufacture dimensions, 350 g white, 0.5 mm. An outer box and a tray, 10 mm apart on one sheet. The page has no Details tab.

**Status: every sheet, cut, crease and print edge read is equal, in millimetres and in inches, and the board follows the size as on the page. See "Not checked" for what was not read.**

## What was read and compared

| read | rows | equal |
| --- | --- | --- |
| sheet, cut length, crease length: 188 sizes, 10 stocks, 0.2 to 5 mm | 294 | 294 |
| print edge: box and length, area as the page sums it | 300 | 300 |
| the default's whole cut and its creases, point by point, and cut, creases and print edge line on line both ways (`fixtures/dielines/whole-defaults-rows-163-172.json`, `wholeDefaults.test.ts`) | 1 | 1 (points within 0.002 mm, lines 0.02, print edge 0.03) |
| the cut at 400.6 x 300.6 x 40.1 on C- and A-flute, point by point | 2 | 2 (within 0.002 mm) |
| the print edge (both pieces) and the two windows, point by point: 412.35 x 130.17 x 45 on C-flute, 400.6 x 300.6 x 40.1 on A (not offered at the first size), 31 December 2026 (`rotating-magnetic-gift-box-184130-thick-board-print.json`) | 2 | 2 (174 corners each, the farthest 0.003 mm off; windows within 0.002) |
| Info, inner and outer size: eight in Manufacture, eight typed as Inner or Outer | 16 | 16 |
| a sitting through the size modes, step by step: numbers, stock, menu, drawing | 22 steps | 22 |
| board after a size edit (the last: custom kraft at 160 x 60.6 x 21.1 goes to 200 g art when 159 is typed) | 59 | 59 |
| menu and custom range by size | 93 | 93 |
| the unit switch on inches: seven sizes and boards in Manufacture, two typed as Inner; sheet, cut, crease, print edge, the three sides as printed, Info | 9 | 9 |
| in inches: the most and least typed one after another, and back to mm | 5 | 5 |

- By stock: 350 g white 150, custom white 29, E-flute 29, B 26, custom corrugated 26, N 16, C 7, A 6, 200 g art 3, F 1, custom art 1.
- Two huge rows carry their own cut allowance (`cutWithin`): 100 x 60 x 2000.6 (0.25 mm) and 2000.6 x 2000.6 x 200 on B (0.17). Chrome's getTotalLength was tried on our own outlines of these sizes and gives 0.29 and 0.14 mm more than they are long.
- The print edge's area on 100.6 x 1000 x 30 and 2000.6 x 2000.6 x 200 on B is compared from whichever start of the line comes nearest: 4000 points lie 6 and 15 mm apart there, and the start alone moves the sum by 21 and 73 mm2. Their box and length are equal without that.
- Past the page's own measure (it runs a round one and a half to two and a half parts in ten thousand long) no row of any thickness is left over; up to 31 December 2026 the 5 mm rows were 0.2 mm off, see the notch round under "Rules".
- **Equal lengths hid a wrong slot.** The slots of the right locking flaps were drawn mirrored, open to the flap's inner side: the same sheet, cut length and print edge, another line. Only the points showed it (31 December 2026). Now the whole default is compared, not one quarter.
- Fixtures: `sweeps/`, `print-edges/` (`rotating-magnetic-gift-box-184130.json`, and `-bleed-5.json` for white picked after a flute), `rotating-magnetic-gift-box-184130-large-print-edges.json`, `rotating-magnetic-gift-box-184130-default.json`, `rotating-magnetic-gift-box-184130-thick-board-cut.json`. `rotating-magnetic-gift-box-184130-inches.json`. Tests: `rotatingGift184130.test.ts`, `rotatingGift184130Inches.test.ts`.
- Info's cut length at the default is 3939.53 mm, the lines on the page add up to 3940.66. The 1.13 mm are not explained; ours follows the lines.

## Rules

Every rule is in `styles/rotatingGift184130Drawing.ts`: `rotatingGiftBoard` (what the thickness gives) and `rotatingGiftRules` (what the size gives).

- The size is the tray's. The outer box has eight panels, each half the tray's diagonal (`hypot(W/2, H)`) and 15 mm wide, and is 36 mm longer than the tray.
- Glue flap 13, 16 from a panel of 62.5 and 19 from 125 mm. Dust flaps half a panel, down to the whole millimetre. Rounds a twelfth of the panel, 8 mm at most.
- The notch between the first two end flaps has a round of half the board about the crease. Where the line to the dust flap leaves it, the page has sine and cosine changed round: at 90 degrees less the angle at which that line would touch the round. Read point by point on 0.5, 3, 4 and 5 mm. The other rounds end where the line touches.
- The four locking flaps' slots all open to the right: on the left half from the flap's inner side, on the right half from its outer one.
- The two window flaps are cut on three sides, 6 mm longer than the tray.
- The tray's rim is two boards, 8 mm at least; its corner flaps stand a board off the end walls, 3 mm at least. Both show only on 4 and 5 mm.
- Bleed 3 mm on paper, 5 on corrugated board. White picked after a flute keeps the 5 mm, also over later size edits and where the size edit itself moves the box to white: `HOLDS_BLEED` and `HOLDS_BLEED_OVER_SIZE` in `store/useEditorStore.ts`.
- Least size typed: 30 x 30 x 15 and the board's room (`lidFit`): height 15.6 on 0.5 mm, 16, 17, 19, 20, 21 on N, E, B, C, A. Greatest: 2000 and the room (2000.6, E 2002, B 2004, A 2006). Another stock or size mode leaves the numbers as they are, even past its own limits: 20 high stays when A-flute is picked, 2004 long when white is, 30 x 30 x 15 as Inner stays so as Outer.
- Greatest as Inner: 2000 each on any board; as Outer 2000 and what the two boards add: 2000.4 on 0.5 mm, 2004 on 5 mm. 2004 left from Outer stays when Inner is picked. 15 steps on 31 December 2026, all equal, in `sizeMode.test.ts` (the cut there within 0.25 mm of 170 m, the browser's own measure of the rounds). Until that day our form had no most in those modes and refused a larger size.
- Our editor shows no Flap Details for this box: the page has no Details tab.
- Our size numbers stand on the tray, each inside its own piece and off the lines and the other numbers, in millimetres and inches, outside and inside (held at eight sizes by `dimensionInsidePiece.test.ts`), and show the size mode's numbers. On an end wall too low to read a number on, the height's number stands right under it on the floor. Pacdora's places (31 December 2026, seven sizes, 60 x 45 x 22 and 412.35 x 130.17 x 45 among them): the length's line at two thirds of the floor's width, the width's at two thirds of its length, the height's at five sixths of the end wall, off to the right of it where the number does not fit. Its numbers cross each other's lines there; ours keep to the same side but stay off the lines, on purpose.
- Info: `rotatingGift184130Sizes`. Inside: the size less the room, the height also less the board's step (the board up to 1.5 mm, half of it above); outside: the size less the room, and two boards. Read on 0.5, 1, 1.5, 3, 4 and 5 mm. The size modes are on (`sizeMode.ts`).

## Materials

Read at 93 sizes. On: white 210 to 400 g and custom; kraft 190, 250, 350 g and custom; art 200, 350 g and custom; custom corrugated; custom boards and flutes by the size, see below. Greyed: 120 g kraft and every double and triple wall. **The thickest flute** (`rotatingGift184130BoardTop`) goes by the numbers in the size fields, in every size mode and whatever the stock, with 0.6 mm added to the length and width and 1.1 to the height. Then: none up to 40 of length, N and F to 60, B to 160, C and BE to 210, A above; B at most up to 80 of width; A from a width of two fifths of the length; one step less where the height is under a third of the width, unless the length allows A. Read on both sides of each step (59.4 and 59.5, 159.4 and 159.45, 209 and 209.5 long; 79.4 and 79.45, 119.6 and 119.7 wide; 32.4 and 32.45 high), three of them as Inner and Outer too. Drawn: N 1, F 1.2, E 1.5, B 3, C 4, A 5 mm; custom white arrives at 0.5 and custom corrugated at 1.5, even at 40.6 x 30.6 x 15.6, where its range ends at 1. A size edit that is too much for the board takes the thickest flute the size has (`STOCK_FOLLOWS_SIZE`): B becomes E at 100.6 x 60.6 x 18, A becomes C at 2006 x 300.6 x 40.1; B stays at 160 x 100 x 20 and becomes E at 159. Where the size takes no flute it goes to 350 g white (N at 40.6 x 60.6 x 16). Custom white and art go to 200 g art at any size edit, custom corrugated to the thickest flute; custom kraft was seen doing the same, but its name on the page was not certain, so it is no row.

## 3D order

Read on the slider's whole percents at 100.6 x 60.6 x 21.1 on 0.5 mm, 31 December 2026; angles by eye. At 400.6 x 300.6 x 100.1 on A-flute, seen from the side and from below at a half, three quarters and shut, it is the same order. The outer box and the tray, beside it on the right, fold **at the same time**, in steps of about 1/10.5 of the slider:

| Slider | Outer box | Tray |
|---|---|---|
| 0 to 0.095 | end flaps | corner flaps up, locking flaps down |
| to 0.19 | middle wall | long walls |
| to 0.286 | sides | long rims and inner walls, shut at 0.29 |
| to 0.38 | glue flaps down at once, tops (nearly shut at 0.38) | the ends' floor tabs, down past the table |
| to 0.476 | tops shut | end walls |
| to 0.67 | still | end rims, then end inner walls |
| 0.70 to 0.81 | windows down along the middle wall | still |
| 0.81 to 0.905 | still | straight up, evenly, to the height it ends at |
| 0.905 to 1 | still | straight across onto the middle wall, evenly, no turn, no drop |

`ROTATING_GIFT_SLIDER` in `styles/rotating-gift.ts`, `ROTATING_GIFT_STEPS` in `three/assembly.ts`; `three/assembly.test.ts` holds the readings. Our own choices: the tops end at 0.40 (not read between 0.38 and 0.62), the long walls' floor tabs turn with those walls (not seen, between 0.10 and 0.24), and in a narrow or short tray one wall rolls over after the other, so that no piece passes through another.

## Reading traps

- The area of the print edge was summed over 4000 points a line, whatever its length, so on large sheets it comes out short. The test measures our line the same way.
- From 2.2 mm of board the page draws the two print lines in opposite directions; the area read is then the difference (`twoOutlines` in the fixture).

## Size arrows

Read off the arrows themselves on 31 December 2026, 350 g white. The ends of L, W and H lie on the creases in Manufacture (100.6 x 60.6 x 21.1, 400 x 60.6 x 100, 60 x 90 x 16; 0.67 to 1.56 pixels a millimetre), 5 pixels short of them as Inner (400 x 60.6 x 100, 400 x 90 x 16, 60 x 60.6 x 20) and 5 past them as Outer (400 x 90 x 16, 60 x 90 x 16); ours is within 0.1 pixel (`arrowsInMode.test.ts`). Once the menu said Outer while the page went on drawing Inner, arrows too, through several sizes, until Manufacture was picked: the slip known from 150440. Those rows are not counted.

## Not equal

Nothing read in millimetres. An older note here said that from E 40.6, 30.6 and 15.6 typed one after another end on 350 g white and ours on N-flute: the page had not taken the 30.6. With it both end on N, and at 40.6 x 60.6 x 16, where the page stood, both on white.

## Not checked

- In inches: what the Thickness field shows. The printed sides of the inch rows are mostly read off a screenshot of the drawing (named row by row in the fixture), because the reading tool hid them in the text.
- Double and triple wall: Pacdora offers none at the sizes read.
- 3D: the slider values at any other size or board (the same order was seen at 400.6 x 300.6 x 100.1 and on 3 mm), the height of the lift in mm, and the box from behind or below.
- Why Info's cut length is 0.9 to 2.9 mm under the lines on the page.

## Bleed field

No Bleed field on the page (no Details tab; seen 31 December 2026): the page draws 3 mm on paper and 5 on corrugated board. Our field, 0 to 10 mm, is an addition of ours.
