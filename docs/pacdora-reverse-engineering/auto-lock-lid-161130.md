# Custom dimensions boxes with lid auto lock bottom (161130)

Hassan, 2026-12-23. Starting revision `9227934c5095a937000e27007c904ddf762795f4`.
New product `box-with-lid-auto-lock-bottom`, new style `auto-lock-lid`. There was no local geometry before, so there is no "before" column.

- Source: [Pacdora 161130](https://www.pacdora.com/dielines-detail/custom-dimensions-boxes-with-lid-auto-lock-bottom-dieline-161130), signed in, Info and Details panels read on 2026-12-23.
- Geometry reference: `boxes_with_lid_auto_lock_bottom_80.6×80.6×160.8_mm.ai`, exported by Hassan, sha256 `a5a7df8a559182f3a0e5bdd7b4d41753b663803180873f167b409fae18fa89f8`. Units mm, X right, Y down.
- Defaults: Manufacture 80.6 × 80.6 × 160.8 mm, 350 g white paperboard, 0.5 mm.

## Measured

| Stock | Board mm | Manufacture size mm | Pacdora sheet W × H | Local sheet W × H | Pacdora cut | Local cut | Pacdora crease | Local crease |
|---|---|---|---|---|---|---|---|---|
| art 200 g | 0.2 | 80.6 × 80.6 × 160.8 | 414.6 × 527.18 | 414.60 × 527.18 | 3041.83 | 3043.19 | 2722.19 | 2722.19 |
| white 250 g | 0.35 | 80.6 × 80.6 × 160.8 | 414.45 × 526.88 | 414.45 × 526.88 | 3039.22 | 3039.95 | 2716.19 | 2716.19 |
| kraft 350 g | 0.46 | 80.6 × 80.6 × 160.8 | 414.34 × 526.66 | 414.34 × 526.66 | 3037.51 | 3037.73 | 2711.79 | 2711.79 |
| white 350 g | 0.5 | 80.6 × 80.6 × 160.8 | 414.3 × 526.58 | 414.30 × 526.58 | 3036.84 | 3036.95 | 2710.19 | 2710.19 |
| white 400 g | 0.55 | 80.6 × 80.6 × 160.8 | 414.25 × 526.48 | 414.25 × 526.48 | 3034.82 | 3035.99 | 2708.19 | 2708.19 |
| N flute | 1 | 80.6 × 80.6 × 160.8 | 413.3 × 525.58 | 413.30 × 525.58 | 3025.28 | 3027.04 | 2689.19 | 2689.19 |
| F flute | 1.2 | 80.6 × 80.6 × 160.8 | 413.3 × 525.58 | 413.30 × 525.58 | 3025.28 | 3027.04 | 2689.19 | 2689.19 |
| white 350 g | 0.5 | 120 × 80.6 × 160.8 | 493.1 × 526.58 | 493.10 × 526.58 | 3401.23 | 3330.95 | 3104.19 | 3104.19 |
| white 350 g | 0.5 | 120 × 100 × 160.8 | 531.9 × 561.68 | 531.90 × 561.68 | 3672.88 | 3602.60 | 3321.62 | 3321.62 |
| white 350 g | 0.5 | 120 × 100 × 120 | 511.5 × 476 | 511.50 × 476.00 | 3395.44 | 3243.56 | 3076.82 | 3076.82 |

The editor gives the lid and the box each their own overall size, as Pacdora draws them (seen on both sides, 2026-12-23): 350 g: lid 265.4 × 265.4, box 337.9 × 241.18; art 200 g: 266 × 266, 337.9 × 241.18; N flute: 264.4 × 264.4, 337.4 × 241.18.

Kraft 120 g, E, B and thicker flutes are greyed on Pacdora and here. F flute is drawn like N flute (1 mm).

Details, same groups, codes and values as Pacdora: side panel glue flaps 16 (GT 15°); auto-lock bottom 24 (BT 5°, BY1 4, BR1 4, BX1 2, BX2 8, BT2 20°, BR 0.5, RY 0.3, R 1.5); lid corner flaps 32 (NX 2.5, NY 2.5, R1 0.5); lid fold-in tuck flap 10 (CT 15°); body rim fold length 16.08; lid end flap length 34; lid height 40.2; fold offset 0.5; part spacing 20; bleed 3. The limits of each field are our own.

Also read on the canvas and equal here: the lid is 265.56 × 265.56 in white 300 g, 265.88 in kraft 190 g, 265.74 in kraft 250 g, 265.76 in art 350 g; the base is 337.9 × 241.18 in all of them.

## Known differences

- **Lid corner flaps.** Pacdora makes them 0.4 × the length, and since the range check of 2026-12-28 so do we. From a length of about 100 mm they overlap the lid's end flaps on the sheet, there as here: such a lid cannot be cut from one piece as drawn. Shorten the corner flaps in Details for those.
- Otherwise cut length is 0.1 to 1.8 mm longer (up to 0.06 %).
- Bleed: Pacdora includes the glue flap, this project leaves glue flaps out on every box; one corner beside the last rim fold is 0.37 mm off.
- 3D folding was not compared with Pacdora.

Check: `autoLockLid161130.test.ts`, reference `reference/auto-lock-lid-161130.json`.

## Range check, 2026-12-28

26 sizes, all match. See [range-check.md](range-check.md). Where an older line above calls a size rule a guess, the range check takes its place.
