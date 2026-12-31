# Pacdora 10201801: easy lock-top tuck end ampoule box

Local style `ampoule-lock-top`, slug `easy-lock-top-tuck-end-ampoule-box`. Page: https://www.pacdora.com/dielines-detail/ampoule-box-dieline-10201801 (found by its model number, one result). Read on 30 December 2026.

Default: 50 x 50 x 70 mm, Manufacture dimensions, 350g white paperboard, 0.5 mm.

**Status: every row read is equal** in sheet, cut, crease and print edge, with and without typed Details numbers, in the three size modes and in inches. What was not read stands under "Not checked".

## What was read

533 rows of sizes and stocks, 603 with a number typed in Details and 593 more at its limits and at the least and largest sizes (see Details), 28 typed in inches (see Inches), 16 Info panels, a walk of 16 steps through the size modes, one of 137 through modes, stocks and sizes at the steps (`walkThrough` in the limits fixture) and one of 125 with 250g white and kraft and the least sizes as Inner and Outer (`leastWalk`, 120 drawings read).

- First stretch, 286 rows at 170 sizes: sheet, cut and crease lengths, bleed (box, length, area), every number of the Details panel, inner and outer size. At 15 of them the whole cut and crease paths, there without pairing the two ends of a crease; at the default they are paired (`fixtures/dielines/whole-defaults-rows-163-172.json`, `wholeDefaults.test.ts`). The whole cut paths at 160 x 100 x 120 and 200 x 80 x 150 on C and at 210 x 120 x 150 on A were read later and lie within 0.01 mm of ours.
- Later stretches, 237 rows (237 marked `edge` in the sweep): sheet, cut and crease lengths, the bleed line's length, the stock's name and range, and at most sizes the menu. **The thickness was not read here**, nor the Details and Info numbers: the drawing is equal at the thickness the stock is picked with, or the one typed, and that is what the rows say.
- The limits of every Details field at the default size (see "Details").

| Stock | Rows |
|---|---|
| 350g white, 0.5 mm | 239, from 40.6 x 20.6 x 20.6 to 2000 x 2000 x 300; 47 of them with 5 mm of bleed, one with 7 (see Stock and size) |
| 210g 4, 250g 1, 300g 2, 400g white 12; 190g 4, 250g 1, 350g kraft 5; 200g 13, 350g art 5 | default size and up to 300 x 300 x 32 |
| Custom white 12, kraft 8, art 9 | as picked and typed from 0.2 to 0.8 mm at the default size, 300 x 200 x 250 and 150 to 170 x 150 x 150 |
| Custom corrugated 98 | 0.8 to 1 mm at the default size; 0.8 to 5 mm at 300 x 200 x 250, every tenth and hundredths beside the steps; as picked at 150 x 150 x 150 |
| N 16, F 8, E 12, B 41, C 14, BE 4, A 18 | sizes from 41 x 21 x 21 (N) to 1000 x 1000 x 100 (B) |

Fixtures: `sweeps/` and `print-edges/easy-lock-top-tuck-end-ampoule-box-10201801.json`. Test: `ampouleLockTop10201801.test.ts`.

## Rules by size

| Part | Rule |
|---|---|
| Glue flap | by the four walls together, the last one short: 13 to 250 mm, 16 to 500, 19 to 600, 25 to 700, 35 to 800, then 45; the last wall less 1 mm at most. Ends 15°; on a low box less, so that each end rises H/2 less t at most (read on 200g art, 400g white, N, E, B and A) |
| Tongue height | by the length: 11, under 40 5 (39.98 and 39.68 x 19.68 on 350g kraft, reached only as Outer, both 20 high), from 60 13, from 100 15, from 130 20, from 180 25; half the height at most, to the millimetre. Corners half of it |
| Nick at the tongue's crease (E) | 6, from 65 8, from 150 11; 5 to W 30 under L 44 |
| Slot in the tongue | half the tongue deep; a fifth of the length wide, to the millimetre, 30 at most |
| Dust flap | half of width and tongue together, up to the next millimetre, half the length at most; corner a quarter of that half, 1 to W 30; side 13°, upright only at exactly W 20 (reached only as Outer; 20.01, 20.1, 20.3 and 20.5 lean, 31 December 2026); step `E - 2` by the length; notch 3 x 3, 2 x 2 to W 30 |
| Bottom | as 112043: lock, ears, extra notches (S1 = 1, 2, 3 from L = 2.2, 3.75, 6 W), side flaps, corners |
| Limits | 2000 on each side at 0.5 mm (2500, 3000 and 5000 became 2000); 2000 x 2000 x 2000 on B-flute too; smallest 40 x 20 x 20 plus the room of the board **the box had before the edit**. A length of 1 typed at 300 x 200 x 250 became 46 on A-flute, 45 on C, 42 on E, 41 on N and F, 45 on BE, 44 on B; a width of 1 became 26, 25, 22, 21, 21 on F, 25 on BE, and 24 on B at 2000 long. The stock then changes (N-flute after the length, 350g white after the width) and the size stays. At 300 x 200 x 250 on N, F, E, C, BE and A 9999 became 2000 long, 300 wide (the length) and 2000 high, equal in every line; at 2000 long BE and A turn to C-flute 40.6 x 20.6 x 20.6 at 0.5 mm; the height also read on 0.2, 0.26, 0.27, 0.32, 0.55, 1, 1.5, 3, 4 and 5 mm (20.2 to 26), 250g white and kraft 20.4, 300g 20.5, 350g kraft 20.6. As the custom boards are left by that edit, white and kraft are 20.6 high on 200g art, art 20.2 and corrugated of 1.5 mm 22 on A-flute; a width above the length is drawn as the length |

## Rules by board (t)

`room` is `lidFit(t)`, the room a board takes on 156260.

| Part | Rule |
|---|---|
| Last wall short by | 0.5 under 0.6 mm, 1 to 4.19, 2 from 4.2 |
| Tongue: side gap CX, crease Y1, notch Y2, radius CR1 | t; 1.5 t to 0.5 mm, then t, to 0.05; t to 0.05; the smaller of t and Y1 |
| Dust flap crease below the lid's (OF) | none under 0.35 mm; t to 1.5; half the room above |
| Corner relief (R) | none under 0.35 mm; 1.3 t to 0.5, then 1.2 t, to 0.05; 1 at most under 1 mm; half the flap's inset at most |
| Dust flap: gap AX1, inset AX and AS, end AXX | half the room to 0.5 mm, then t; 3 mm + t (2 to W 30), to 0.05; AX + 1, from over 1.5 mm AX + 2 |
| Slot corner SR1, tab ends R2, tab height Y | t to the millimetre, a quarter of the slot's depth at most; t; the slot's depth less t/2, or half the slot less t |
| Bottom relief BR, RY | 0.5 on paper, half the room on flute; BR less a third of it |
| Bleed | 3 mm on paper, 5 on flute, round the whole cut |
| Inner size | L and W less the room, H less the room and OF; the room is that of the box's own board, also where the drawing is a step behind |
| Outer size | inner + 2 walls of the box's own board (1.2 mm on F-flute at both 1 and 1.2 mm), H two boards more, those of the board **drawn** |

Custom corrugated board of 1 mm **as picked** at the default size is a wider drawing (room 2 t, BR 1, RY 0.7). After a thickness is typed it is N-flute's.

## Stock and size

- The menu follows the size; read at 94 sizes (`material-menu-by-size.json`) and at 30 steps in the three size modes (`walkThrough`). 120g kraft is always greyed, 400g white where no flute is on; no double wall was on. Rule in the code: `ampoule10201801BoardTop` in `lib/dieline/boardRange.ts`, which gives all of them:
  - **It is what the drawing takes (`ampoule10201801CutTop`) for the numbers in the size fields, with 0.6 mm added to length and width and 1.1 to the height**, the room of 0.5 mm paper, whatever the size mode and the stock; the same as on 184130. So the menu opens B from 59.45 long (59.4 F), C and BE from 159.45 (159.4 B), any flute from 29.45 wide (29.4 none), and at 180 x 150 it has C to 49.1 high (49.05 B).
  - From a width of two fifths of the length on, the length's own top: none to 40 mm, then F, B, BE and A over 60, 160 and 210. On a narrower box no more than its width takes: no flute to 30 mm, B to 80, BE above. A box under 60 long narrower than two fifths takes no flute. This is not the rule of 102051 and 156000.
  - A low box (height under a third of the width) loses one step; a length that opens A loses nothing (210 x 120 x 39).
- **The drawing's step is one size later than the menu's.** At exactly L 60, 160 and 210 and at W 30 and 80 the menu already gives the next flute, but the box is drawn with the walls, glue flap and creases of the step below; only the bottom reliefs, the dust flap's drop and, on thin board, its gap keep the picked flute's room (`ampoule10201801CutTop`, `ampouleLockTopBoard(…, own)`). A low box does the same: its drawing loses the step under a third of the width itself (C at 180 x 150 x 49.2 drawn on 3 mm, at 50 on 4; B at 100 x 90 x 29.5 on 2). Rows that show it: 60 x 60 x 100 B, 160 x 100 x 120 B, C and BE, 210 x 120 x 150 A, C and BE, 200 x 80 x 150 C, 300 x 30 x 100 B. One size on (61 x 60 x 100, 300 x 31 x 100, 300 x 120 x 250) the flute is drawn as usual. This is also what the 60 x 30 x 60 and 300 x 30 x 100 B rows of the first stretch were, once left out as faulty.
- A size edit changes a stock that no longer fits, as on 156000: a flute to the last one that fits whole, custom papers to 200g art. Read here at 35 sizes (`stock-after-resize.json`), those where the stock stayed among them. Two things of its own:
  - It goes by the menu, by the numbers shown: C stays at 180 x 150 x 49.1 and is B at 49.05, B stays at 100 x 90 x 29.1 and is E at 29.05. (Read on 30 December as B at 49.2 and E at 29.5: there the height had been typed before the width, at 180 x 180 and 100 x 100.)
  - 400g white became custom art paper of 0.2 mm where 400g is greyed (300 x 60 to 300 x 25 x 100), and 200g art with the size edit after that.
- A custom board comes in one thickness whatever was chosen before: white and kraft 0.5 mm, art 0.2, corrugated 1.5 (1 at the default size, where it takes no more). The drawing is equal at these; the number was not read.
- The range text beside the field is not the same at every size: BE says 4~4 mm at L 160 and 4~5 at 210, F 1~1 mm at L 41.6.
- White reached that way keeps the flute's 5 mm of bleed on the page (17 rows, 200g art and 400g white picked by hand after a flute among them). Copied since 30 December 2026: a stock picked, or changed by a size edit, keeps the bleed drawn before it and raises it to its own least one (`withHeldBleed` in `store/useEditorStore.ts`, steps in `store/flapSizes.test.ts`). Read at 100 x 31 x 60: white 3, N-flute 5, white 5, 7 typed 7, B-flute 7, width 29 (back to 350g white) 7. The bleed goes from 3 to 10 mm on paper (0 and 2 typed came out 3, 9999 came out 10), and ours does so too. On a flute it goes from 5 to 10 (0 and 2 typed drew 5, 300 x 200 x 250 on B).

## Details

Every field is open. Read on 30 and 31 December 2026: 0, 9999 and values in between typed at 50 x 50 x 70 and 300 x 200 x 250 on 350g white and at 300 x 200 x 250 on 3 mm B-flute, many again after a neighbour was typed; then a walk through 300 x 60 x 101, 120 to 300 x 100 x 101, 50 to 240 x 50 to 100 x 70 to 150 and 145 to 260 x 100 x 150 on white; then with everything held 300 x 60 x 101 on B-flute and white again, 300 x 200 x 250 on 5 mm A-flute and on 200g art (0 and 9999 in the fields there), and the largest and smallest sizes on B-flute and white. Later on 31 December the least and the most of the fields were typed on N, F, E (1.2 to 2 mm), B, C, BE and A-flute, custom corrugated as picked, 210g, 300g and 400g white too, 511 readings in ten walks at 50 x 50 x 70, 60 x 60 x 100, 160 x 100 x 120, 210 x 120 x 150 and 300 x 200 x 250: `easy-lock-top-tuck-end-ampoule-box-10201801-limits.json`, test `ampouleLockTop10201801Limits.test.ts`, which types them in our editor in the page's order. Every earlier reading is a row of `easy-lock-top-tuck-end-ampoule-box-10201801-details.json` (sheet, cut, crease, bleed line and the numbers printed), test `ampouleLockTop10201801Details.test.ts`; the rules are in `styles/ampouleLockTop10201801Flaps.ts`.

t is the board, `last` what the last wall is short by, `open` the front's bottom flap between its ears, own the box's own number. Halves round up.

| Field | From - to |
|---|---|
| Glue flap / GT | 5 - W less `last` less 1 / 0 - the smaller of 45° and atan((H/2 - t) / glue flap) |
| Tuck flap | 5, or 2 Y1 where that is more - half of H |
| E / CX | 0 - the smaller of 20 and a quarter of L's whole millimetres (12.5 at 50, 10 at 40.6); its own 5 where W is under 30 and L under 44 / 0 - the smaller of t and E/2 |
| Y1, Y2 / CR1 | 0 - 1.5 t / 0 - the smaller of Y1 and E less CX. E at 0 makes all of them 0 |
| CR / CT | 0 - the smaller of L/4 and the tuck flap less Y1 as it stands, whole numbers / 0 - 30° |
| Tabs | 0 - the greater of 0.8 of the tuck flap and the tuck flap less 5 |
| R2 / SW1 | 0 - 1.5 t / 0 - the smaller of 3 tuck flaps and L less 2 (CR + t) |
| SR1 | 0 - the smaller of R2 and a quarter of the tabs, each to the millimetre, whatever the board (2 on 1 mm with R2 1.5); 0 at SW1 0 |
| Y | 0 - the smaller of SW1/2 less R2 and tuck flap less tabs less R2/2 (summed as tuck flap less tabs plus R2/2 less R2: 0.725 prints 0.72, 12.225 prints 12.23); where that is under 0, that number only |
| Dust flap | S + NY + AR, or half the tuck flap where that is more (26 at 51, 18 at 35) - L less 1 |
| S / NX, NY | own - own + 1.25 / 0 - W/5 |
| AR | 0 - the smaller of (W + tuck flap)/4 and W/3; its own 1 to W 30 |
| ATT | 0 - the smaller of 45° and 0.75 atan((W - NX - AXX - AR) / (dust flap - S - NY)) |
| AX1 | half the board's room, at most the own - t (the room is that of the box's own board, also where the drawing is a step behind). Not printed on the page: worked out from the creases |
| AX / AXX | 0 - 5 + t to the nearest half (5 on 0.2, 5.5 on 0.27 to 0.55, 6 on 1 and 1.2, 6.5 on 1.5 and 1.7, 7, 8, 9 and 10 on 2, 3, 4 and 5) / AX - AX + 2. AX at 0 makes AXX, OF, AS and R 0. Under 0.35 mm of board OF and R are 0 whatever is typed |
| OF / AS / R | 0 - the smaller of t and AX/2 / OF - AX / the smaller of 1.2 t and AX/2 - its own number up to the next whole one, AX/2 at most (1 on 0.42 to 0.55, 2 on 1 to 1.5, 3 on 1.7 and 2, 4 on 3, 4.5 on 4, 5 on 5) |
| Snap-lock bottom | W/5 - W/2 less 1, whole numbers (19 at W 40.6, 9 at 20.6) |
| S1 | 0 - by `open` over the snap-lock number as it stands: 0 to 2, 1 to 3, 2 to 5, 3 above (2, 3 and 5 themselves read, and 2.045, 3.043 and 5.17) |
| K3 | the smallest of 10, the snap-lock number and `open`/6 - half of `open` less 1; no more than a notch's width where S1 is 1 or more |
| MT / MR | 0 - 20° / 0 - half of K3 |
| MR1 | only there where S1 is 1 or more (on B-flute too, at S1 2 and 3 of 300 x 100 x 150: 0 and 19, 0 and 13): 0 - the smaller of the snap-lock number and half a notch less its room. Own: the smaller of a quarter of the snap-lock number and a fifth of the tongue between two notches |
| BR / RY | 0.5 - t, 0.5 at least / 0 - BR |
| Bleed | 3 on paper, 5 on flute - 10 |

- **What a typed number holds.** The numbers shown when one is typed are the ones that stay, over a new size too; each size and each stock only clamps them, every time from the held number (K3 7 is 8 at 100 x 50 and 7 again at 100 x 60; R 0.65 is 1.75 on B-flute and 0.65 again on white). Bleed typed alone holds none of the others, nor does it in ours. S1's own MR1 is worked out when S1 is typed and held from the next typed number on (`HOLDS_DETAILS`, `setFlapSize` in `store/useEditorStore.ts`).
- "Locking tabs and slots" [tabs] is the depth of the slot in the tongue; the slots beside the back's tab go as deep as the tongue's height less that.
- A dust flap typed longer than the lid and its tongue is the sheet's top.
- The first dust flap's crease starts where the edge of the board crosses it: on the relief round, or, where the round has already left for the flap's side above that crease (OF 0, AS 0.5, AX 5.5), on that side.
- The back's tab stands half of R2 above the slots' straight ends, whatever R2 is. Y at 0 is a straight cut; a height under 0 still bulges up; SW1 at 0 turns the round over.
- E at 0 leaves no nick: the lid's crease runs from side to side and the lid is cut on it. MT widens the foot of each side's bottom flap towards its end, from the end of the slant.
- The browser measures a quarter round 1.4e-4 of its length too long: the test adds that for the large rounds instead of a wider tolerance.

## Size modes

Read on 31 December 2026 (`sizeMode.ts`, steps in `ampouleLockTop10201801Details.test.ts`): Inner 60 x 50 x 80 on white, Outer 200 x 150 x 200 on F-flute, then B, then white, then Manufacture. The size typed stays, the box is redrawn from its Manufacture size. 13 Info panels and 16 more steps were read with the page in inches, on and beside the sizes where the drawing is a step behind (`modes` in the limits fixture):

- The Info sizes keep the room and walls of the box's own board there, only the height's two more boards are the drawn ones: C at 160 x 100 x 120 is 163 x 103 x 126.5 outside, at 161 long 164 x 103 x 128.5.
- **A number typed is counted with the box's own board, drawn as a box of the size typed would be.** Outer 163 x 103 x 126.5 on C is drawn as 160 x 100 x 118 and then shows a height of 124.5; 180 x 150 x 50 shows 48, but 49.95 shows 49.95; Inner 60 x 50 x 94 on B shows 93, 59.6 long then 92; Inner 300 x 30 x 100 on 400g white shows 99.95; 214 x 124 x 161 on A shows 159, and the next numbers count from the one shown (170 high shows 168, then 130 wide leaves 166). So does ours (`ampouleLockTop10201801Typed`).
- The menu and the stock kept after a size edit go by the **numbers shown**: B-flute at Inner 62 x 56 x 94 became N at 56 x 56, which is 60 x 60 as Manufacture, where B stays. The stock that follows takes the numbers as typed (94 high, not the 95 B would show).
- In Inner no box can be typed at which the drawing is a step behind its flute by length or width: the stock changes before (B at 59.4, C at 159.4).
- **Arrows** (31 December 2026, `arrows` in the limits fixture, read off the arrows' own boxes): the ends lie on the creases in Manufacture, 5.00 pixels outside them as Outer and 5.00 inside as Inner, the same at 0.30, 1.39 and 3.8 pixels a millimetre (`arrowsInMode`). On an arrow of 12 pixels and less (1000 x 600 x 40 and 20) the page still takes the whole 5 and the heads run into each other; ours does the same down to 10 pixels, and under that, where the page's ends pass each other, stops at the middle. The height's arrow starts at the back's top edge, the dust flaps' drop under the lid's crease (69.5 mm of arrow for 70); ours started at the lid's crease until then.

- **Least and most** (31 December 2026, `sizeMode.test.ts`). On 0.5 mm white Inner goes from 40 x 20 x 20 to 1999.4 x 1999.4 x 1998.9, Outer from 40.4 x 20.4 x 21.4 to 2000 each way; on 5 mm A-flute Inner goes to 1994 x 1994 x 1991. The least height of Outer is 20, the dust flaps' drop on the board (OF: 0.5, 1 and 2) and what Outer adds: 21.4 on white, 23 on N-flute, on B-flute 28 typed and 26 shown.
- **1 typed in each field on the other boards** (31 December 2026, `leastWalk`, the numbers (S)). Inner is 40 x 20 x 20 on B, C, A, E and N-flute, 200g art and 350g kraft. Outer:

  | Board | Length | Width | Height |
  |---|---|---|---|
  | 350g kraft, 0.46 mm | 40.3 | 20.3 | 21.2 |
  | 200g art | 40.2 | 20.2 | 20.6 |
  | E-flute | 41 | 21 | 24 |
  | C-flute | 43 | 23 | 31 |
  | A-flute | 44 | 24 | 34 |

  The least typed is brought to a tenth: on kraft the sums are 40.32, 20.32 and 21.24, so the box is 39.98 x 19.98 in Manufacture. Between 40 x 20 x 20 as Inner on kraft and Outer the page keeps length and width and raises only the height, to 20 in Manufacture (20.78); ours raised all three until then (`raisedToLeast`).

## Inches

Read on 31 December 2026: 27 rows equal and one in `open` (Outer sizes on B-flute with an Info panel, and the limits of tuck flap, CR and glue flap among them), `easy-lock-top-tuck-end-ampoule-box-10201801-inches.json`, test in `ampouleLockTop10201801Details.test.ts`. (S) The sides and Details numbers as printed were read off screenshots, because the browser tool blanks them in its text output; the lengths of the lines are text.

- A side, thickness or Details number typed in inches is taken to the hundredth of a millimetre, an exact half **down**: 4.375 in is 111.12 mm, a tuck flap of 0.625 in 15.87, CR 0.3333 in 8.47 (`HALF_INCHES_DOWN` in `geometry.ts`). It is printed back with 4 decimals (4.3748).
- Limits are those in mm: 9999 long became 78.7402 in on B-flute, and .1 for each side 1.5984 x 0.811 x 0.811 on white.
- A size typed as Inner or Outer is taken to the hundredth before the board is added (Inner 5.125 in is 130.17 mm, drawn at 134.17 on B-flute); the drawing prints the size of the mode picked. What a typed number holds is held to the hundredth too (K3 20.745 as 20.75).
- 314.32 x 24 x 258.76 on white, first read in inches from B-flute, seemed 0.032 mm off in its cut. It is not: the browser's `getTotalLength()` gives 2347.188 where the coordinates of the page's own path sum to 2347.214, ours to 0.01 mm. On lines of 4 m it was seen up to 0.04 mm short in the same way (4423.596 for 4423.615).
- Switched to mm, every number is the one the box was drawn with (158.75 x 90.49 x 123.82) and no line moves (`inOtherUnit` in `UnitSwitch.tsx`).

## Print edge

- Several tongues of the back's flap (one or more extra locks) leave **together 0.5 mm of gap to their notches up to 0.8 mm of board and 1 mm above it** (0.81 read), not a board on each side. The right gap is half the board, 0.5 at most; the rest is on the left, and the start of the run moves with it. Read on 11 boards at 300 x 60 x 100 (`bottoms` in the limits fixture). The page's whole green line there on 0.2 mm (`printLine` in the details fixture) and on 400g lies within 0.02 and 0.004 mm of ours.
- A bay beside the back's tab that the print bands close has no line of its own on the page (`withoutClosedBays`). On B-flute with the tuck flap typed at its least (130.17 x 90.49 x 123.82) ours drew one of them, 6.963 mm of line, until the two rounds were taken as closed up to 0.2 mm apart instead of 0.1.
- On BE-flute with AX 9 and AXX 11 typed (300 x 200 x 250, bleed 5) the print lines of lid and dust flap meet at a hair's angle and the page's point lies 0.0245 mm further in than ours, its line 0.049 mm longer. Both lines are the same to 0.001 mm (`hairTip` in the limits fixture); only the crossing falls elsewhere, so ours stays.
- The rounds are moved out in the page's own single precision (`strokedArc.ts`, as on 150440), a half round as one, which then falls in two. Without it the same slots came out 0.12 to 0.13 mm longer than the page's at 300 x 200 x 250 on A-flute as soon as the glue flap was 197 wide: the place on the sheet decides how a round is split.
- The print edge is worked out to a hundred-thousandth of a millimetre (`finer` in `printEdge.ts`; the polygon library alone rounds to a thousandth). On 5 mm A-flute with the default 5 mm of bleed the gap between lid and dust flap is two bleeds wide at its top, so their print lines meet at a hair's angle, and the thousandth moved that point far: 300 x 300 x 26 to 32 was 0.10 mm short, 300 x 200 x 26 to 31 0.05, 300 x 200 x 60 and x 250 0.03, 1000 x 600 x 500 0.23. All of these are now within 0.015 mm. With typed numbers that make two print bands only just touch (slot ends of 7.5 mm in a width of 10, no tuck flap) the finer edge opens or shuts a bay the page does not, so there the plain one stays (`SAME_EDGE` in `ampouleLockTopDrawing.ts`; 20 typed rows).
- 300 x 60 x 100 on 400g white, once 0.065 mm longer than the page's 2358.15, is equal with the rule for several tongues above.
- Where the bands round the tab's two slots only just touch (slot ends of 7.5 mm in a width of 10), the page has no line between them; ours leaves the slit of no width out too.

## A length that needs a word

- **Cut at Inner 300 x 30.5 and 31 x 100 on 200g art**, 0.033 mm longer than the page says. The page's own coordinates add up to 2095.6061 where the browser gives 2095.5811, and 2079.4060 for 2079.3804; at 30 wide the browser is as much too long. Both rows carry `cutWithin` 0.04.
- **Cut at Inner 300 x 200 x 250 on 250g kraft and at Outer 300 x 20.3 x 250 on 350g kraft**, 0.037 and 0.033 mm longer than the page says. Our own two lines, written with rounds as the page writes them and measured by the browser as it measures the page's, give 4425.271 and 2213.594 (the page 4425.272 and 2213.601) where they add up to 4425.289 and 2213.625; the size before the first gives the page's 4419.955 in the same way. Both rows carry `cutWithin` 0.04.
- **Cut at 2000 x 2000 x 300 and x 60.** The browser measures a round as cubic curves, 1.4e-4 of its length too long for a quarter turn; on eight whole paths this gives the page's length to 0.005 mm. It makes 0.183 of the 0.204 mm at the first size. Both rows carry `cutWithin` 0.21.

## 3D

Pacdora's 3D was looked at on 31 December 2026 with its slider at 0, 6, 28, 50, 72, 85 and 100 %: the walls stand ajar at 6 %; the tube is shut by 28 % and the bottom begins with its side flaps; at 50 % only the last bottom flap still hangs; at 72 % the bottom is shut and the whole top stands; at 85 % both dust flaps are down and the tongue is bent square on the upright lid, which shuts last. Ours folds in that order and at those points (stages in `ampoule-lock-top.ts`).

The tongue then gives along the back wall as it goes in (`foldFollow: 'tuck-insert'`), where Pacdora's stays square and passes the wall. On board up to 1 mm a tongue longer than a quarter of the box's width cannot turn in past square dust flaps. It presses them down while it passes, by 38° to 80° the longer it is for the width, and they come back up under the lid (`foldBiasCurve`). A tongue typed longer than the box's own does so on any board, by 88° until the lid is all but shut; one longer than the box is wide turns with the lid from the start. Both are ours, found with the clash checker. Shut and flat, and every line of the sheet, are as before.

The clash checker finds no part passing through another at the 16 sizes kept in the test, 0.2 to 5 mm and up to 1000 x 600 x 500, nor with the 7 sets of typed numbers there. Another 150 or so of its own sizes from 41 x 20.6 x 20.6 to 1000 x 100 x 60 on 0.2 to 3 mm, and 11 sets of typed numbers at each of four sizes, were run once with these stages: clear but for two typed ones. A tongue two and a half times as long as the box is wide (150 at 60 x 60 x 300) meets back wall and dust flaps, and a tongue of 40 meets dust flaps of 299 typed with it, which are longer than the box is high (300 x 100 x 150 and 300 x 200 x 250).

## Labels

Our own rule, not Pacdora's place (31 December 2026): where a number would come out under about 1.2 % of the sheet, the arrow stays and its number goes to the nearest free place in the same panel or the one beside it, off every line, arrow and other number (`withReadableNumbers` in `dielineAnnotations.ts`, `readableNumbers.test.ts`). Here at 1000 x 600; at 50 x 50 the numbers can be read down to the least height. One that can be read but stands on a cut or a crease steps off it in the same size: at 50 x 20.6 x 20.6 the width.

Every flap number is moved to the nearest clear place, off cut, crease and bleed lines and other numbers, and drawn smaller only where there is no room (`clearFlapPlaces.ts`; test at eight sizes in mm and inches). Looked at in our editor at 50 x 50 x 70, 46 x 21 x 60, 40.6 x 20.6 x 20.6 and 300 x 31 x 100. Each number stands at the flap where Pacdora's opened groups show it (screenshots of every group at 50 x 50 x 70 and 300 x 200 x 250); the small ones of the nick stand in a column beside the lid, higher up on a low box, and a lead leaves its number at the near end.

## Not checked

- A mode picked at a size under its least on boards other than 350g kraft, and a box under 40 mm long higher than 20; both go by the same rule.
- The numbers in the Thickness and Bleed fields, in mm and in inches: the browser tool hides them.

For a person to look at, because our tool hides what stands in a field: the thickness shown (1) for each stock picked at 300 x 200 x 250, custom corrugated and custom papers first; (2) for F after growing from 41.6 x 30 x 60 to 300 x 200 x 250, where the drawing is equal at 1 mm; (3) for A, C, B, E and N, 200g art and custom art as they arrive after the size edits above.
