# Range check: 18 boxes at many sizes

Hassan, read 2026-12-24 to 2026-12-29 on Pacdora's own drawing (signed in, Manufacture dimensions).
A box that matches at its default size can still be wrong at others. Here length, width and height were swept, and the sheet size, cut length and crease length compared by script.

- Tolerance: sheet 0.045 mm, cut 0.15 mm, crease 0.05 mm.
- Readings: `resources/js/lib/dieline/reference/range/<id>.json`. None of them comes from our generator.
- Tests: `<name><id>.range.test.ts`, one test per size, helper `rangeCheck.ts`.
- Sizes that do not match are listed under `known` in the readings, with how far off they are. Such a test only says that it has not become worse. **A box with known sizes is not fully matched.**
- Lines that Pacdora draws twice are taken off once, from the default size (`drawnTwice`, `locks`).
- Each sweep is in one board only (`params` in the readings). Flap settings were left at their defaults.

| Pacdora | Style | Sizes | Match | What is left |
|---|---|---|---|---|
| 16101202 | sweet-lid-base | 56 | 56 | |
| 114090 | tear-open | 78 | 78 | |
| 10001001 | square-box | 87 | 87 | |
| 36018004 | rigid-jewelry-gift | 63 | 63 | 37 of them in 1 mm board |
| 360110 | rigid-flip-magnetic | 53 | 53 | 2 in 1 mm and 3 in 0.5 mm board |
| 360011 | rigid-lined-lid | 39 | 39 | 1 in 1 mm and 9 in 0.5 mm board |
| 120260 | ribbon-tray | 33 | 33 | 5 of them in 0.5 mm board |
| 105110 | front-open | 59 | 50 | the tuck of tall boxes with a steep top: sheet 0.05 to 0.2 mm, 0.5 mm at 120.6 × 120 × 280; cut tolerance 0.45 mm |
| 110081 | heart-lock | 44 | 44 | cut tolerance 0.35 mm; heart and slot places too |
| 163030 | platform-lid-base | 24 | 24 | sheet and crease exact; cut length within 0.8 mm (corner radii partly guessed) |
| 160170 | four-fold-lid-base | 44 | 44 | |
| 114070 | triangle-twist | 44 | 44 | |
| 116730 | gusset-auto-lock | 40 | 40 | |
| 362010 | rigid-jewelry-drawer | 34 | 34 | |
| 150022 | folding-display | 31 | 31 | |
| 161130 | auto-lock-lid | 26 | 26 | |
| 160161 | finger-lid-base | 20 | 20 | |
| 112046 | gift-box-with-window | 19 | 19 | |
| 151110 | one-piece-folder | 29 | 28 | cut 0.18 mm at 400 × 300 × 260 |
| 103010 | snap-back-open | 76 | 73 | cut 0.9 mm at 20 to 22 mm wide |
| 103090 | tuck-back-open | 64 | 41 | cut 0.2 to 0.3 mm on most long boxes with two lock tabs (1.2 mm at 650); 3 mm at 400 and 360 × 100; 2 mm at 200 × 139 × 200 |
| 128150 | gift-drawer-insert | 32 | 26 | drawers narrower than 64 mm: cut 2.6 to 21.5 mm |
| 128021 | book-sleeve | 37 | 13 | cut up to 13.5 mm (0.18 %) on low boxes, 1 to 4 mm at 160 to 190 mm long, where the crease is 1 mm off as well |
| 361010 | rigid-jewelry | 40 | 29 | from 73 mm high Pacdora covers the tray with two sheets of paper; here it stays one |

Sheet sizes match everywhere except on the tall 361010.

## Limits on Pacdora

- 103010: width ≤ length, height ≥ 40.6 mm.
- 103090: length ≥ 102, width ≥ 82, height ≥ 42 mm.
- 128150: length − 50 ≤ width ≤ length, height ≥ 20.6 mm.
- 150022: height ≤ length. 361010: height ≥ 25 mm.
- 160161 and 151110 change to a thinner board by themselves on very small boxes.
- 161130: on lids longer than about 100 mm the corner flaps overlap the end flaps, there as here.

These limits are readings. Not all of them are enforced in the editor.

## Bleed and flutes

- Bleed is 3 mm round paper and 5 mm round every flute, N included, on 114070 and 128150. 151110 and 160161 are at 5 mm, and so is 103090: it opens in E flute, so its papers (0.2 to 0.8 mm, read 2026-12-29) always follow a flute, see the next line.
- After a flute was chosen, Pacdora keeps 5 mm when a paper is chosen next. That is left out here: the board decides.
- **The flutes on offer grow with the box.** Only 114070 was read for this: up to 40 mm none (and no 400 g white), 60 mm N and F, 160 mm up to B, 210 mm up to BE, above that up to A. Its height has no effect. `twistStock` in `boxStock.ts` follows it. The other boxes still have one fixed list for every size.
- Pacdora's flute menu is drawn anew only when the pointer moves onto "Corrugated Board". Read after a size change without that, it is the old list.

## Custom size

Read on 2026-12-29 to 31 on the 21 boxes whose sheet was measured at the catalogue size only, after 105014 at 1000 mm long came out at another overall size than Pacdora's. `customSize.test.ts` holds every reading (`reference/custom-size.json`): other sizes, custom boards, and both at once. Only the overall and bleed size and the total line lengths shown on the page were read, not the drawings.

- What the board adds or takes is the same number of millimetres at every size; what follows the size goes in steps (`pacdoraSteps.ts`), so a rule fitted at round sizes needs one odd size too (112047: the roof slope is 0.8 of the width in whole millimetres, seen only at widths of 57 and 64).
- Trust the size on the drawing, not the input box: a size the page refuses stays in the box (112047 does not get wider than long at 70 mm).
- 160024 on very low boxes (302 × 302 × 60, 600 × 302 × 60, 600 × 302 × 40, 600 × 500 × 60) stays 5 to 54.5 mm wider than Pacdora's, which lets the base's flaps run into the lid beside it. Ours keeps the two apart.
- Not compared: the lines inside a sheet of another size. The total cut length differs on several boxes, most on 151070, 160024, 11229001 and 16001002.
- A saved design without `measuredPaperPreset` keeps its old drawing.

## Custom thickness

Read on 2026-12-29 at the default size, after Hassan saw 114090 at 481 mm in 0.8 mm white where Pacdora has 480.6. Outside size of the cut, mm; `customThickness.test.ts` checks every reading, with the bleeds.

| Box | white 0.5 | 0.6 | 0.7 | 0.8 | corrugated 0.8 | 0.9 |
|---|---|---|---|---|---|---|
| 114090 | 480 × 166.8 | 480.2 × 166.8 | 480.4 × 166.8 | 480.6 × 166.8 | 480.6 × 166.8 | 480.8 × 166.8 |
| 105110 | – | 434.25 × 314.86 | 434.04 × 314.84 | 433.83 × 314.82 | 433.83 × 314.82 | 433.63 × 314.8 |
| 114070 | – | 559.32 × 335.35 | 559.43 × 335.14 | 559.53 × 334.93 | – | 559.64 × 334.38 |
| 116730 | – | 417.4 × 243.9 | 417.4 × 244.65 | 417.4 × 245.4 | 417.4 × 245.4 | 417.4 × 246.15 |
| 161130 | – | 413.7 × 526.38 | 413.6 × 526.18 | 413.5 × 525.98 | 413.5 × 525.98 | 413.4 × 525.78 |
| 128150 | – | 642.85 × 318.2 | 638.25 × 316.65 | 633.65 × 315.1 | 633.65 × 315.1 | 629.05 × 313.55 |
| 103090 | 710.5 × 391 | 710 × 391.15 | 710 × 391.05 | 710 × 391 | 710 × 391 | 710 × 390.95 |
| 103010 | – | 377.4 × 282.9 | 377.4 × 282.8 | 377.4 × 282.7 | 377.4 × 282.7 | 377.4 × 282.6 |
| 160170 | 922 × 460 | – | – | – | – | – |
| 150022 | – | 598.9 × 543 | 598.8 × 543 | 598.2 × 543 | 598.2 × 543 | 598.1 × 549 |
| 10001001 | – | 252 × 205.4 | 252 × 205.3 | 252 × 205.2 | 252 × 205.2 | 252 × 205.1 |
| 163030 | – | – | 759.2 × 499.2 | 759.2 × 498.8 | 759.2 × 498.8 | 765.2 × 498.4 |
| 120260 | – | 333.6 × 534.05 | 333.2 × 533.85 | 333 × 533.7 | 333 × 533.7 | 332.8 × 533.55 |
| 110081 | – | 487 × 469.5 | 487 × 469.5 | 487 × 469.5 | – | – |
| 151110 | – | 450 × 259 | 450 × 259 | 450 × 259 | 450 × 259 | 414 × 259 |

- **0.8 mm is still drawn as paper**, in custom corrugated as well: cut and creases are the same in both. What belongs to corrugated (the plain walls of 163030, 151110 without its lock tabs, the rim of 150022) starts above it, and was read at 0.9 mm.
- Only the bleed tells the two 0.8 mm boards apart: 3 mm in paper and 5 mm in corrugated. The editor's drawing gets the stock for that (`paperBoard`, `boardKind.ts`); a design without it counts as corrugated.
- The last wall at the glue joint is 1 mm narrower from 0.6 mm on. At 0.55 mm (400 g white) it is still 0.5 mm; where it changes in between was not read.
- Pacdora takes no less than 0.2 mm on 160170: 0.1 typed in is drawn as 0.2.
- 110081 has custom corrugated greyed at its default size.
- Boxes that are not in the table were not read between 0.55 and 1 mm.

### Between 0.2 and 0.5 mm

Read on 2026-12-29 after Hassan's question about 10001001 in custom kraft of 0.3 mm. Kraft and white of the same thickness are drawn alike there (0.3 mm).

| Box | 0.2 | 0.25 | 0.3 | 0.4 | 0.45 |
|---|---|---|---|---|---|
| 10001001 | 252.5 × 205.4 | 252.5 × 205.2 | 252.5 × 205.1 | 252.5 × 205.2 | 252.5 × 205.05 |
| 103010 | 377.9 × 283.2 | 377.9 × 283.1 | 377.9 × 283.05 | 377.9 × 282.9 | 377.9 × 282.8 |
| 103090 | 710.5 × 391 | 710.5 × 391 | 710.5 × 391 | 710.5 × 391 | 710.5 × 391 |
| 105110 | 435.59 × 314.96 | 435.48 × 314.95 | – | 435.17 × 314.91 | 435.07 × 314.9 |
| 110081 | 488 × 469.4 | 488 × 469.35 | 488 × 469.35 | 488 × 469.3 | 488 × 469.25 |
| 114070 | 558.91 × 336.66 | 558.96 × 336.45 | 559.01 × 336.32 | 559.12 × 336.11 | 559.17 × 336.01 |
| 114090 | 479.4 × 166.8 | 479.5 × 166.8 | 479.6 × 166.8 | 479.8 × 166.8 | 479.9 × 166.8 |
| 116730 | 417.9 × 240.9 | 417.9 × 241.27 | 417.9 × 241.65 | 417.9 × 242.4 | 417.9 × 242.77 |
| 120260 | 334.6 × 534.7 | 334.4 × 534.6 | 334.4 × 534.55 | 334 × 534.35 | 334 × 534.3 |
| 128021 | 1088.6 × 990.15 | 1088.7 × 990.58 | 1088.8 × 991 | 1089 × 991.85 | 1089.1 × 992.28 |
| 128150 | 661.25 × 324.4 | 658.95 × 323.63 | 656.65 × 322.85 | 652.05 × 321.3 | 649.75 × 320.52 |
| 150022 | 600.3 × 543 | 599.75 × 543 | 599.7 × 543 | 599.6 × 543 | 599.55 × 543 |
| 151110 | 450 × 259 | – | 450 × 259 | 450 × 259 | – |
| 16101202 | 1036.2 × 419.6 | 1036 × 419.5 | 1035.8 × 419.4 | 1035.4 × 419.2 | 1035.2 × 419.1 |
| 161130 | 414.6 × 527.18 | 414.55 × 527.08 | 414.5 × 526.98 | 414.4 × 526.78 | 414.35 × 526.68 |
| 163030 | 759.7 × 501.1 | 759.7 × 501 | 759.7 × 500.8 | 759.7 × 500.4 | 759.7 × 500.2 |

- 10001001, 103010, 105110 and 110081 share the drop of the tuck's crease: 1.5 × the board to the nearest 0.05 mm (a half goes up), over 0.5 mm the board itself to 0.05 mm. The tops of the back and the sides sink by the board from a third of a millimetre on: 0.33 mm is drawn without it, 0.34 mm with it, so 10001001 jumps from 205 to 205.34.
- 120260: the front wall is lower by 0.66 × the board, rounded down to 0.05 mm, up to 0.9 mm.
- Pacdora redraws one to four seconds after a thickness is typed, sometimes later; until then the old size stays on the canvas (205 of the 0.5 mm board on 10001001).
- The bleed of 105110 is up to 0.12 mm lower here than on Pacdora (0.2 mm board).

## Not checked

Sizes in inches, sizes in other boards than the swept one, Details values away from their defaults, and 3D folding at the swept sizes.
