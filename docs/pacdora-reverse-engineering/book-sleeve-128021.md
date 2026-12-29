# Book sleeve box (128021)

Hassan, 2026-12-23. Starting revision `9227934c5095a937000e27007c904ddf762795f4`.
New product `book-sleeve-box`, new style `book-sleeve`. There was no local geometry before, so there is no "before" column.

- Source: [Pacdora 128021](https://www.pacdora.com/dielines-detail/custom-dimensions-tray-box-with-sleeve-drawer-box-with-handle-dieline-128021), signed in, Info and Details panels read on 2026-12-23.
- Geometry reference: `book_sleeve_box_241.6×341.6×61_mm.ai`, exported by Hassan, sha256 `adb8dbff1d2f5c2bc890780423a09183759f7cbf1ac893fff443cba5f90a3b77`. Units mm, X right, Y down.
- Defaults: Manufacture 241.6 × 341.6 × 61 mm, 350 g white paperboard, 0.5 mm.

## Measured

| Stock | Board mm | Manufacture size mm | Pacdora sheet W × H | Local sheet W × H | Pacdora cut | Local cut | Pacdora crease | Local crease |
|---|---|---|---|---|---|---|---|---|
| white 350 g | 0.5 | 241.6 × 341.6 × 61 | 1089.2 × 992.7 | 1089.20 × 992.70 | 8608.89 | 8610.53 | 7999.75 | 7998.75 |
| white 300 g | 0.42 | 241.6 × 341.6 × 61 | 1089.04 × 992.02 | 1089.04 × 992.02 | 8610.53 | 8609.10 | 7998.92 | 7997.95 |
| white 250 g | 0.35 | 241.6 × 341.6 × 61 | 1088.9 × 991.43 | 1088.90 × 991.42 | 8608 | 8607.57 | 7998.21 | 7997.25 |
| white 210 g | 0.27 | 241.6 × 341.6 × 61 | 1088.74 × 990.75 | 1088.74 × 990.75 | 8604.97 | 8605.82 | 7997.39 | 7996.45 |
| kraft 350 g | 0.46 | 241.6 × 341.6 × 61 | 1089.12 × 992.36 | 1089.12 × 992.36 | 8612.11 | 8609.97 | 7999.27 | 7998.35 |
| kraft 250 g | 0.33 | 241.6 × 341.6 × 61 | 1088.86 × 991.25 | 1088.86 × 991.25 | 8607.23 | 8607.13 | not noted | 7997.05 |
| kraft 190 g | 0.26 | 241.6 × 341.6 × 61 | 1088.72 × 990.66 | 1088.72 × 990.66 | 8604.76 | 8605.61 | 7997.27 | 7996.35 |
| art 350 g | 0.32 | 241.6 × 341.6 × 61 | 1088.84 × 991.17 | 1088.84 × 991.17 | 8606.9 | 8606.91 | 7997.85 | 7996.95 |
| art 200 g | 0.2 | 241.6 × 341.6 × 61 | 1088.6 × 990.15 | 1088.60 × 990.15 | 8602.6 | 8604.30 | 7996.68 | 7995.75 |

The two pieces on their own, as written on Pacdora's canvas and equal here within 0.01 mm (Hassan found the sleeve 0.66 mm short in 210 g on 2026-12-23: its bottom flap had been rounded to whole mm):

| Stock | Tray W × H | Sleeve W × H |
|---|---|---|
| white 350 g | 556.6 × 654.6 | 512.6 × 868.7 |
| white 300 g | 556.44 × 654.76 | 512.6 × 867.7 |
| white 250 g | 556.3 × 654.9 | 512.6 × 866.83 |
| white 210 g | 556.14 × 655.06 | 512.6 × 865.83 |
| kraft 190 g | 556.12 × 655.08 | 512.6 × 865.7 |
| art 350 g | 556.24 × 654.96 | 512.6 × 866.45 |

Pacdora has no Details tab for this model, so there is none here. White 400 g, kraft 120 g and every flute are greyed on Pacdora and here; custom paperboard runs from 0.2 to 0.5 mm.

## Known differences

- Under 0.5 mm our cut length is up to 4.1 mm (0.05 %) short and crease length 0.9 to 1 mm (0.01 %) short.
- Low boxes: at a height of 40 and 25 mm our cut is 2.98 and 8.84 mm longer.
- 3D folding was not compared with Pacdora.

Check: `bookSleeve128021.test.ts`, reference `reference/book-sleeve-128021.json`.

## Range check, 2026-12-28

13 of 37 sizes match. The sheet is right at all of them; the cut is up to 13.5 mm (0.18 %) off on low boxes and the crease 1 mm at 135 and 170 to 190 mm long. See [range-check.md](range-check.md). Where an older line above calls a size rule a guess, the range check takes its place.
