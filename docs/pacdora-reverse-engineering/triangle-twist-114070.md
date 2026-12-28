# Custom dimensions tuck end box variations triangle (114070)

Hassan, 2026-12-24. Starting revision `135fb2d`.
New product `tuck-end-box-variations-triangle`, new style `triangle-twist`. There was no local geometry before.

- Source: [Pacdora 114070](https://www.pacdora.com/dielines-detail/custom-dimensions-tuck-end-box-variations-triangle-dieline-114070), signed in, Info panel and canvas read on 2026-12-24.
- Geometry reference: `tuck_end_box_variations_triangle_120.6×120.6×120.6_mm.ai`, exported by Hassan, sha256 `c2ca871eb86c8f2c3bf11882e829cb759739f11d05eb75c78a39f5f88eeef1ba`. Units mm, X right, Y down.
- Defaults: Manufacture 120.6 × 120.6 × 120.6 mm, 350 g white 0.5 mm.
- The floor is square on Pacdora: the width follows the length, the height stays between half the length and the length. `withSquareFloor` does the same here.
- No Details tab on Pacdora, so none here. Pacdora draws length and height on the walls, and the overall size below and right of the sheet (558.7 × 335.9 mm).

In 350 g white the local cuts and creases lie within 0.06 mm of the .ai and the bleed within 0.5 mm, both ways.

## Measured at the default size

Pacdora's figures; the sheet is 558.7 mm wide on every board. The local sheet, inner and outer sizes are equal (height within 0.01 mm), the crease within 0.1 mm, the cut within 1.1 mm.

| Board | mm | Sheet H | Cut | Crease | Inner side × height | Outer side × height |
|---|---|---|---|---|---|---|
| Art 200 g | 0.2 | 336.53 | 2736.6 | 2565.12 | 120.4 × 120.2 | 120.8 × 121.2 |
| White 210 g | 0.27 | 336.38 | 2735.6 | 2564.45 | 120.3 × 120.03 | 120.84 × 121.38 |
| White 250 g | 0.35 | 336.22 | 2734.52 | 2563.7 | 120.2 × 119.85 | 120.9 × 121.6 |
| White 300 g | 0.42 | 336.07 | 2733.63 | 2563.05 | 120.1 × 119.68 | 120.94 × 121.78 |
| White 350 g | 0.5 | 335.9 | 2732.51 | 2562.3 | 120 × 119.5 | 121 × 122 |
| White 400 g | 0.55 | 335.45 | 2728.42 | 2565.05 | 119.9 × 119.35 | 121 × 122.1 |
| N flute | 1 | 334.18 | 2719.03 | 2564.13 | 119.6 × 118.6 | 121.6 × 123.6 |
| F flute | 1.2 | 333.76 | 2716.46 | 2562.32 | 119.6 × 118.4 | 122 × 124.4 |
| E flute | 1.5 | 332.81 | 2709.36 | 2560.66 | 118.6 × 117.1 | 121.6 × 124.6 |
| B flute | 3 | 328.43 | 2682.38 | 2546.27 | 116.6 × 113.6 | 122.6 × 128.6 |

Other sizes. The crease is within 0.1 mm here, the cut within 2 mm (0.05 % on the large ones, 0.1 % at 80 mm):

| Side × height | Board | Sheet W × H | Cut | Crease |
|---|---|---|---|---|
| 160 × 120.6 | 0.5 | 745 × 406.41 | 3558.66 | 3132.68 |
| 160 × 160 | 0.5 | not read | 3630.59 | 3405.99 |
| 80 × 80 | 0.5 | not read | 1820.63 | 1697.6 |
| 200 × 100 | 0.5 | not read | 4378.67 | 3600.71 |
| 80 × 80 | 3 | 376 × 217.83 | 1788.83 | 1682.5 |
| 200 × 100 | 3 | 945 × 445 | 4299.34 | 3565.48 |

Thick flutes, read 2026-12-28. Local: cut within 0.05 mm, crease and bleed within 0.02 mm:

| Side × height | Flute | Cut W × H | Cut | Crease | Bleed W × H | Bleed |
|---|---|---|---|---|---|---|
| 219 × 109.5 | C, 4 | 1037.71 × 482.02 | 4663.65 | 3902.78 | 1048.54 × 492.15 | 3984.04 |
| 215 × 107.5 | BE, 4 | 1019.53 × 473.14 | 4581.24 | 3827.08 | 1030.36 × 483.26 | 3911.99 |
| 219 × 109.5 | A, 5 | 1039.28 × 476.76 | 4632.67 | 3884.57 | 1050.31 × 486.91 | 3961.87 |

## Bleed and flutes (read again 2026-12-28)

The bleed was 3 mm on every board here at first; that was wrong. Pacdora has 3 mm round paper and 5 mm round every flute.

The flutes on offer follow the side, whatever the height:

| Side, mm | On |
|---|---|
| up to 40 | no flute; 400 g white is greyed too |
| 41 to 60 | N, F, Custom |
| 61 to 160 | N, F, E, B, Custom |
| 161 to 210 | also C and BE |
| from 212 | also A |

Double and triple wall boards are greyed at every side.

## Known differences and rules that are not readings

- The last web leans past the walls by one degree per mm of board (0.5 mm of sheet in 350 g, 3 mm in B flute). Pacdora leaves that out of the sheet's width and its overall arrow, so the editor shows both: "Editor size" as Pacdora, "Cut size" as it is. Exports use the real outline.
- The glue flap, the start of the bottom's diagonal crease and the hook's foot go in steps with the side (`pacdoraSteps.ts`), taken from the 44 sizes of the [range check](range-check.md).
- The room between two bottom flaps (0.4 mm up to 1.2 mm of board, 0.714 at 1.5, 1.52 at 3, 1.832 at 4, 2.236 at 5) was worked out from the crease lengths; in between it is a straight line.
- The hand hole's corner radius (half its depth, rounded) is read at 120.6 mm only.
- The corner radius and side step of the bottom tab below 100 mm (3 and 2 mm) were chosen from the cut lengths and a look at the canvas at 80 mm.
- Kraft 190, 250 and 350 g and art 350 g were not read; they follow the rule of the papers above. Kraft 120 g is greyed on Pacdora and here.
- 3D: the order follows Pacdora's slider (walls, bottom, top last). The timing is my own: Pacdora closes the top in the last twentieth, here it takes the last quarter. The webs and handle strips move as one sheet with the flaps (`handleCorner`).

Check: `triangleTwist114070.test.ts`, reference `reference/triangle-twist-114070.json`.

## Range check, 2026-12-28

44 sizes, all match. See [range-check.md](range-check.md). Where an older line above calls a size rule a guess, the range check takes its place.
