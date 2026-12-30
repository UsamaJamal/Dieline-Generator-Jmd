# Custom dimensions boxes with lid four folds (160170)

Hassan, 2026-12-24. Starting revision `135fb2d`.
New product `boxes-with-lid-four-folds`, new style `four-fold-lid-base`. There was no local geometry before.

- Source: [Pacdora 160170](https://www.pacdora.com/dielines-detail/custom-dimensions-boxes-with-lid-four-folds-dieline-160170), signed in, Info panel and canvas labels read on 2026-12-24.
- Geometry reference: `boxes_with_lid_four_folds_201.6×201.6×50.6_mm.dxf`, exported by Hassan, sha256 `a8da820e7c8c1052ecadd90b6b875a9895c5f9cf02c9b4ccd102fbbe5744bd62`. Units mm, X right, Y down.
- Defaults: Manufacture 201.6 × 201.6 × 50.6 mm, 350 g white 0.5 mm.

In 350 g white the local cuts lie within 0.02 mm, the creases within 0.01 mm and the bleed within 0.1 mm of the .dxf, both ways.
- Overall size: Pacdora draws it for each part, base 442 × 443 mm (height on the left) and lid 460 × 460 mm (height on the right), some seconds after the sheet itself.

## Measured at the default size

Pacdora's figures. The local sheet, inner and outer sizes are equal, the crease within 0.05 mm, the cut within 0.65 mm.

| Board | mm | Sheet W × H | Cut | Crease | Inner | Outer |
|---|---|---|---|---|---|---|
| Art 200 g | 0.2 | 923.8 × 460.6 | 4479.64 | 5938.53 | 201 × 201 × 50.4 | 206.8 × 206.8 × 53.8 |
| Kraft 190 g | 0.26 | 923.44 × 460.48 | 4478.11 | 5933.49 | 200.78 × 200.78 × 50.3 | 206.82 × 206.82 × 53.82 |
| White 210 g | 0.27 | 923.38 × 460.46 | 4477.75 | 5932.65 | 200.76 × 200.76 × 50.3 | 206.84 × 206.84 × 53.84 |
| Art 350 g | 0.32 | 923.08 × 460.36 | 4476.59 | 5928.45 | 200.56 × 200.56 × 50.2 | 206.84 × 206.84 × 53.84 |
| Kraft 250 g | 0.33 | 923.02 × 460.34 | 4476.3 | 5927.61 | 200.54 × 200.54 × 50.2 | 206.86 × 206.86 × 53.86 |
| White 250 g | 0.35 | 922.9 × 460.3 | 4475.8 | 5926.33 | 200.5 × 200.5 × 50.2 | 206.9 × 206.9 × 53.9 |
| White 300 g | 0.42 | 922.48 × 460.16 | 4474.11 | 5922.13 | 200.26 × 200.26 × 50.1 | 206.94 × 206.94 × 53.94 |
| Kraft 350 g | 0.46 | 922.24 × 460.08 | 4473.19 | 5919.73 | 200.08 × 200.08 × 50 | 206.92 × 206.92 × 53.92 |
| White 350 g | 0.5 | 922 × 460 | 4472.22 | 5917.33 | 200 × 200 × 50 | 207 × 207 × 54 |

Other sizes in 350 g white:

| Size | Sheet W × H | Cut | Crease |
|---|---|---|---|
| 300 × 201.6 × 50.6 | 1118.8 × 460 | 4865.82 | 7098.13 |
| 300 × 201.6 × 80 | 1354 × 577.6 | 5760.51 | 7709.91 |
| 300 × 120 × 80 | 1344 × 496 | 4971.41 | 6730.71 |

White 400 g, kraft 120 g and every flute, custom included, are greyed on Pacdora and here.

3D order on Pacdora: the base's four walls with the corners folding in, the end flaps, the back and front inner walls, the left and right inner walls; then the lid comes over it. The local 3D follows it.

## Known differences and rules that are not readings

- Cut length: 0.2 to 0.6 mm longer here (0.01 %), 0.38 mm of it on the .dxf's own size, where the lines are the same.
- Support tabs are 20 mm at 201.6 and 15 mm at 120: taken as an eighth of the shorter side, at most 20.
- The flap lengths are a third of the width (tray 67 and 40, lid 69 and 42) and the lid flap's round 0.15 of the lid height (8 and 12). Two sizes read for each.
- The 1 mm slant at the foot of the end flaps is the same in every paper: worked out from the cut lengths.
- Which wall the folded corner lies against (here the back and front) and how the lid folds were not seen on Pacdora: its lid is out of view until it is finished.
- The limits of the Details sizes are ours.

Check: `fourFoldLid160170.test.ts`, reference `reference/four-fold-lid-160170.json`.

## Range check, 2026-12-28

44 sizes, all match. See [range-check.md](range-check.md). Where an older line above calls a size rule a guess, the range check takes its place.
