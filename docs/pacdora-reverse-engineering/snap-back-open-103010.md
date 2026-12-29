# Custom dimensions auto bottome snap lock boxes back open (103010)

Hassan, 2026-12-24. Starting revision `135fb2d`.
New product `auto-bottome-snap-lock-boxes-back-open`, new style `snap-back-open`. There was no local geometry before.

- Source: [Pacdora 103010](https://www.pacdora.com/dielines-detail/custom-dimensions-auto-bottome-snap-lock-boxes-back-open-dieline-103010), signed in, Info panel and canvas labels read on 2026-12-24.
- Geometry reference: `auto_bottome_snap_lock_boxes_back_open_120.6×60.6×161.6_mm.dxf`, exported by Hassan, sha256 `948adb958c5dc5f871bf2f7632ce07e81a2d3a6f0fdcec5b4e5c0caa8436a944`. Units mm, X right, Y down.
- Defaults: Manufacture 120.6 × 60.6 × 161.6 mm, 350 g white 0.5 mm.

In 350 g white the local cuts and creases lie within 0.06 mm of the .dxf and the bleed within 0.5 mm, both ways. The bleed runs round the glue flap too, unlike 103090.
- Overall size: Pacdora draws it below and right of the sheet (377.9 × 282.75 mm), some seconds after the sheet itself.

## Measured at the default size

Pacdora's figures. The local sheet, inner and outer sizes are equal, the crease within 0.5 mm.

| Board | mm | Sheet W × H | Cut | Crease | Inner | Outer |
|---|---|---|---|---|---|---|
| Art 200 g | 0.2 | 377.9 × 283.2 | 1687.02 | 1350.5 | 120.4 × 60.4 × 161.4 | 120.8 × 60.8 × 162.2 |
| White 210 g | 0.27 | 377.9 × 283.1 | 1686.84 | 1350.45 | 120.3 × 60.3 × 161.3 | 120.84 × 60.84 × 162.38 |
| White 250 g | 0.35 | 377.9 × 283 | 1686.62 | 1348.16 | 120.2 × 60.2 × 160.85 | 120.9 × 60.9 × 162.25 |
| White 300 g | 0.42 | 377.9 × 282.85 | 1686.58 | 1347.61 | 120.1 × 60.1 × 160.68 | 120.94 × 60.94 × 162.36 |
| White 350 g | 0.5 | 377.9 × 282.75 | 1686.51 | 1347.05 | 120 × 60 × 160.5 | 121 × 61 × 162.5 |
| White 400 g | 0.55 | 377.9 × 282.95 | 1686.06 | 1346.77 | 119.9 × 59.9 × 160.35 | 121 × 61 × 162.55 |
| N flute | 1 | 377.4 × 282.5 | 1684.73 | 1342.46 | 119.6 × 59.6 × 159.6 | 121.6 × 61.6 × 163.6 |
| F flute | 1.2 | 377.4 × 282.3 | 1684.67 | 1340.94 | 119.6 × 59.6 × 159.4 | 122 × 62 × 164.2 |
| E flute | 1.5 | 377.4 × 282 | 1683.12 | 1336.17 | 118.6 × 58.6 × 158.1 | 121.6 × 61.6 × 164.1 |
| B flute | 3 | 377.4 × 280.5 | 1674.72 | 1321.52 | 116.6 × 56.6 × 155.6 | 122.6 × 62.6 × 167.6 |

Other sizes, height 161.6 mm:

| Size | Board | Sheet W × H | Cut | Crease |
|---|---|---|---|---|
| 160 × 60.6 | 0.5 | 456.7 × 287.75 | 1926.89 | 1498.65 |
| 200 × 60.6 | 0.5 | 539.7 × 292.75 | 2106.06 | 1658.65 |
| 200 × 100 | 0.5 | 618.5 × 357.85 | 2523.56 | 1816.25 |
| 200 × 100 | 1.5 | 618 × 357.1 | 2520.17 | 1805.37 |

## Known differences and rules that are not readings

- Cut length: 0.3 to 0.6 mm longer here (0.03 %), 0.3 mm of it on the .dxf's own size, where the lines are the same.
- Long boxes get two tongues in the bottom. 160 and 200 × 60.6 have them, 120.6 × 60.6 and 200 × 100 do not; the limit in between (length more than 2.5 times the width) is a guess.
- The steps at which the glue flap (13, 16, 19, 25 mm) and the foot of the dust flap (6, 9 mm) grow are guesses between the sizes read.
- Where the crease of the dust flap beside the back starts was worked out from the crease lengths.
- Kraft 190, 250 and 350 g and art 350 g were not read; they follow the rule of the papers above. Kraft 120 g, C flute, BE flute and thicker are greyed at the default size on Pacdora and here. At 200 × 100 mm Pacdora offers C flute as well; here it stays greyed.
- S1 in the Details panel is 0 on every board looked at and is shown as a fixed value.
- 3D folding was not compared with Pacdora step by step.

Check: `snapBackOpen103010.test.ts`, reference `reference/snap-back-open-103010.json`.

## Range check, 2026-12-28

72 of 76 sizes match; the cut is 0.9 to 2.7 mm off on very narrow boxes. See [range-check.md](range-check.md). Where an older line above calls a size rule a guess, the range check takes its place.
