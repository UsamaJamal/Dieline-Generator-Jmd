# Custom dimensions tuck end box variations auto lock bottom (116730)

Hassan, 2026-12-23. Starting revision `9227934c5095a937000e27007c904ddf762795f4`.
New product `auto-lock-box-with-rope-holes`, new style `gusset-auto-lock`. There was no local geometry before, so there is no "before" column.

- Source: [Pacdora 116730](https://www.pacdora.com/dielines-detail/custom-dimensions-tuck-end-box-variations-auto-lock-bottom-dieline-116730), signed in, Info and Details panels read on 2026-12-23.
- Geometry reference: `tuck_end_box_variations_auto_lock_bottom_120.6×80.6×101.1_mm.ai`, exported by Hassan, sha256 `a9bc28df3ba7952e63cfe971838c093c650a5618c97be66696edc05e03bb2a8a`. Units mm, X right, Y down.
- Pacdora calls it "tuck end box variations auto lock bottom". The local name is our own, because `tuck-auto-lock-bottom` is already model 111080.
- Defaults: Manufacture 120.6 × 80.6 × 101.1 mm, 350 g white paperboard, 0.5 mm.

## Measured

| Stock | Board mm | Manufacture size mm | Pacdora sheet W × H | Local sheet W × H | Pacdora cut | Local cut | Pacdora crease | Local crease |
|---|---|---|---|---|---|---|---|---|
| art 200 g | 0.2 | 120.6 × 80.6 × 101.1 | 417.9 × 240.9 | 417.90 × 240.90 | 1787.68 | 1788.03 | 1671.29 | 1671.29 |
| white 210 g | 0.27 | 120.6 × 80.6 × 101.1 | 417.9 × 241.43 | 417.90 × 241.43 | 1788.94 | 1789.29 | 1671.15 | 1671.15 |
| white 250 g | 0.35 | 120.6 × 80.6 × 101.1 | 417.9 × 242.02 | 417.90 × 242.02 | 1790.38 | 1790.73 | 1670.99 | 1670.99 |
| kraft 350 g | 0.46 | 120.6 × 80.6 × 101.1 | 417.9 × 242.85 | 417.90 × 242.85 | 1792.35 | 1792.71 | 1670.77 | 1670.77 |
| white 350 g | 0.5 | 120.6 × 80.6 × 101.1 | 417.9 × 243.15 | 417.90 × 243.15 | 1793.07 | 1793.43 | 1670.69 | 1670.69 |
| white 400 g | 0.55 | 120.6 × 80.6 × 101.1 | 417.9 × 243.52 | 417.90 × 243.52 | 1793.97 | 1794.33 | 1670.59 | 1670.59 |
| N flute | 1 | 120.6 × 80.6 × 101.1 | 417.4 × 246.9 | 417.40 × 246.90 | 1801.08 | 1801.43 | 1666.64 | 1666.63 |
| F flute | 1.2 | 120.6 × 80.6 × 101.1 | 417.4 × 248.4 | 417.40 × 248.40 | 1805.94 | 1806.40 | 1666.24 | 1666.23 |
| E flute | 1.5 | 120.6 × 80.6 × 101.1 | 417.4 × 250.65 | 417.40 × 250.65 | 1813.47 | 1814.68 | 1662.74 | 1662.67 |
| B flute | 3 | 120.6 × 80.6 × 101.1 | 417.4 × 261.9 | 417.40 × 261.90 | 1852.92 | 1853.66 | 1651.33 | 1652.52 |
| white 350 g | 0.5 | 200 × 80.6 × 101.1 | 579.7 × 243.15 | 579.70 × 243.15 | 2114.36 | 2114.75 | 2067.69 | 2067.69 |
| white 350 g | 0.5 | 200 × 120 × 101.1 | 664.5 × 294.55 | 664.50 × 294.55 | 2542.96 | 2543.38 | 2208.5 | 2208.50 |
| white 350 g | 0.5 | 200 × 120 × 150 | 664.5 × 359.75 | 664.50 × 359.75 | 2669.8 | 2670.26 | 2593.35 | 2593.35 |

Pacdora has no Details tab for this model, so there is none here.

Also read on the canvas, equal here to the last digit: white 300 g 417.9 × 242.55, kraft 190 g × 241.35, kraft 250 g × 241.88, art 350 g × 241.8.

In 0.25, 0.27, 0.33, 0.35, 0.45 and 0.55 mm the height falls exactly between two hundredths (242.025). Adding wall, step, lid, half the width, tuck and hook in that order gives the digit Pacdora writes in all six; `withHeightOf` does so. Only the label follows from it. At other sizes such a tie may still show 0.01 mm off.

## Rules and guesses

- The auto lock bottom is shared with 161130 (`styles/auto-lock-flaps.ts`). The 45° crease starts 8 mm from the corner and the glue tab 2 mm in at a width of 80.6 mm; 10 and 3 mm at 100 and 120 mm. Where that changes in between is a guess (100 mm).
- The glue flap is 16, 19 or 25 mm by length + width; the change points are a guess.

## Known differences

- Cut length is 0.35 to 0.5 mm longer (1.2 mm in E flute, 0.7 mm in B flute); crease 1.2 mm longer in B flute.
- Bleed: Pacdora includes the glue flap, this project leaves glue flaps out on every box.
- 3D folding was not compared with Pacdora.

Check: `gussetAutoLock116730.test.ts`, reference `reference/gusset-auto-lock-116730.json`.

## Range check, 2026-12-28

40 sizes, all match. See [range-check.md](range-check.md). Where an older line above calls a size rule a guess, the range check takes its place.
