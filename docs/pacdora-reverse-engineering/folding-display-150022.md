# Folding display box (150022)

Hassan, 2026-12-24. Starting revision `135fb2d`.
New product `folding-display-box`, new style `folding-display`. There was no local geometry before.

- Source: [Pacdora 150022](https://www.pacdora.com/dielines-detail/folding-display-box-dieline-150022), signed in, Info panel, Details panel and canvas read on 2026-12-24.
- Geometry reference: `folding_display_box_300×200×60_mm.ai`, exported by Hassan, sha256 `290ffbce7eb8118cd23caa30ba9ce4b940ad45e73ef48be1248411959ed79b6c`. Units mm, X right, Y down.
- Defaults: Manufacture 300 × 200 × 60 mm, 350 g white 0.5 mm. Sized crease to crease; the length runs down the sheet.
- Materials: every white, kraft (120 g greyed) and art paper, and N, F, E, B, C, BE and A flute. Pacdora greys BB, BC, AB and AC; here they are not listed, as on the other boxes.
- Arrows: width high on the base, length down its middle, height low on the back wall. The overall size (599.5 × 543 mm) below the sheet and, unlike most boxes, left of it (`heightOnLeft`).

In 350 g white the local cuts, creases and bleed lie within 0.06 mm of the .ai, both ways.

## Measured at the default size

Pacdora's figures. The local sheet, inner and outer sizes are equal on all 19 boards, the crease within 1 mm and the cut within 1.8 mm.

| mm | Sheet | Cut | Crease | Inner | Outer |
|---|---|---|---|---|---|
| 0.2 | 600.3 × 543 | 3331.55 | 2561 | 298.4 × 199.6 × 59.8 | 300.2 × 200.2 × 60.2 |
| 0.26 | 599.74 × 543 | 3333.84 | 2559.44 | 298.18 × 199.44 × 59.7 | 300.22 × 200.22 × 60.22 |
| 0.27 | 599.73 × 543 | 3333.97 | 2559.38 | 298.16 × 199.43 × 59.7 | 300.24 × 200.24 × 60.24 |
| 0.32 | 599.68 × 543 | 3336.29 | 2556.88 | 296.96 × 199.28 × 59.6 | 300.24 × 200.24 × 60.24 |
| 0.33 | 599.67 × 543 | 3336.4 | 2556.62 | 296.94 × 199.27 × 59.6 | 300.26 × 200.26 × 60.26 |
| 0.35 | 599.65 × 543 | 3336.3 | 2556.5 | 296.9 × 199.25 × 59.6 | 300.3 × 200.3 × 60.3 |
| 0.42 | 599.58 × 543 | 3335.39 | 2555.88 | 296.66 × 199.08 × 59.5 | 300.34 × 200.34 × 60.34 |
| 0.46 | 599.54 × 543 | 3335.62 | 2555.44 | 296.48 × 198.94 × 59.4 | 300.32 × 200.32 × 60.32 |
| 0.5 | 599.5 × 543 | 3338.95 | 2552 | 295.4 × 198.9 × 59.4 | 300.4 × 200.4 × 60.4 |
| 0.55 | 598.95 × 543 | 3336.01 | 2551.5 | 295.2 × 198.75 × 59.3 | 300.4 × 200.4 × 60.4 |
| 0.8 | 598.2 × 543 | 3341.6 | 2546 | 293.4 × 198.2 × 59 | 300.6 × 200.6 × 60.6 |
| 1 | 598 × 549 | 3508.63 | 2947 | 291 × 198 × 59 | 301 × 201 × 61 |
| 1.2 | 597.3 × 550 | 3510.03 | 2943.2 | 289.6 × 197.8 × 59 | 301.4 × 201.4 × 61.4 |
| 1.5 | 596.5 × 553 | 3524.86 | 2937 | 285 × 196.5 × 58 | 301 × 201 × 61 |
| 2 | 595 × 554 | 3523.6 | 2929 | 284 × 196 × 58 | 302 × 202 × 62 |
| 2.5 | 592.5 × 562 | 3557.54 | 2924 | 274 × 194.5 × 57 | 302 × 202 × 62 |
| 3 | 591 × 562 | 3549.52 | 2915 | 272 × 193 × 56 | 302 × 202 × 62 |
| 4 | 588 × 568 | 3569.59 | 2899 | 263 × 191 × 55 | 303 × 203 × 63 |
| 5 | 585 × 574 | 3589.87 | 2883 | 254 × 189 × 54 | 304 × 204 × 64 |

Other sizes, in 0.5 mm (length × width × height):

| Size | Sheet | Cut | Crease |
|---|---|---|---|
| 200 × 200 × 60 | 599.5 × 443 | 3109.95 | 2123 |
| 200 × 120 × 60 | 439.5 × 443 | 2472.15 | 1707 |
| 400 × 120 × 100 | 573.5 × 803 | 3522.01 | 2724 |

The Details sizes were read on 15 boards at the default size; `foldingDisplay150022.test.ts` holds them. Groups and codes are Pacdora's.

## Known differences and rules that are not readings

- The catch's sides are cut once. Pacdora draws the part beside the notch twice, on the catch and on the front wall, and counts it twice: 10 mm of its cut length at the default size.
- The base's right crease runs up to 0.25 mm past the base at each end on Pacdora in thin board. Here it stops where the board is joined.
- A rim between two creases was read from 1 mm board up, a single crease up to 0.8 mm. The step is between 0.8 and 0.9 mm (custom corrugated, read 2026-12-29): 0.8 mm is drawn as paperboard, with a 5 mm bleed.
- The catch is 1 mm smaller at 2.5 mm board and above (20, 14 and 9 instead of 21, 15 and 10). It was read at the default size only; at other heights the same 1 mm is a guess.
- The corner radii (15 mm) and the corner flaps, slots and tabs follow the length and width by share; read at 120, 200, 300 and 400 mm. Below that they are guesses.
- Limits of the Details sizes are our own: Pacdora's were not read.
- Bleed: 3 mm in paperboard, 5 mm in N and B flute, measured on the canvas; the other flutes follow.
- 3D: the order follows Pacdora's slider (front and back wall, side walls, inner walls, lid flaps, lid, catch last). The timing is my own.

Check: `foldingDisplay150022.test.ts`, reference `reference/folding-display-150022.json`.

## Range check, 2026-12-28

31 sizes, all match. See [range-check.md](range-check.md). Where an older line above calls a size rule a guess, the range check takes its place.
