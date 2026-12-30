# Custom dimensions boxes with lid finger buckles (160161)

Hassan, 2026-12-23. Starting revision `9227934c5095a937000e27007c904ddf762795f4`.
New product `box-with-lid-finger-buckles`, new style `finger-lid-base` (shares its trays with `roll-lid-base`). There was no local geometry before.

- Source: [Pacdora 160161](https://www.pacdora.com/dielines-detail/custom-dimensions-boxes-with-lid-finger-buckles-dieline-160161), signed in, Info and Details panels read on 2026-12-23.
- Geometry reference: `boxes_with_lid_finger_buckles_361×261×52_mm.ai`, exported by Hassan, sha256 `297c04964ec6de7db6fd3bc797a9357d85dc2a4c07f7e6cce23dec915a4ff0ec`. Units mm, X right, Y down.
- Defaults: Manufacture 361 × 261 × 52 mm, E-flute 1.5 mm.

## Measured at the default size

The local sheet and crease length equal Pacdora's at every board below; the local cut is 0.23 to 0.27 mm longer.

| Flute | Board mm | Sheet W × H | Base | Lid | Pacdora cut | Crease |
|---|---|---|---|---|---|---|
| N | 1 | 1242.5 × 519.5 | 603 × 503 | 619.5 × 519.5 | 6149.78 | 10756 |
| F | 1.2 | 1249.7 × 525.1 | 604.6 × 504.6 | 625.1 × 525.1 | 6192.15 | 10762.4 |
| E | 1.4 | 1250.9 × 526.7 | | | 6200.04 | 10768.8 |
| E | 1.5 | 1258 × 532 | 606 × 506 | 632 × 532 | 6252.13 | 10772 |
| E | 1.6 | 1258.6 × 532.8 | | | 6256 | 10775.2 |
| E | 1.8 | 1259.8 × 534.4 | | | 6263.78 | 10781.6 |
| E | 2 | 1267 × 540 | | | 6306.03 | 10788 |
| B | 2.6 | 1283.1 × 553.3 | | | 6414.42 | 10807.2 |
| B | 2.7 | 1283.7 × 554.1 | | | 6418.31 | 10810.4 |
| B | 3 | 1292 × 561 | 611 × 511 | 661 × 561 | 6477.55 | 10820 |
| C | 3.7 | 1308.2 × 574.6 | | | 6573.52 | 10842.4 |
| C, BE | 4 | 1316.5 × 581.5 | 615 × 515 | 681.5 × 581.5 | 6632.67 | 10852 |
| A | 5 | 1341 × 602 | 619 × 519 | 702 × 602 | 6787.83 | 10884 |

Base and lid columns are the local editor's; the two overall sizes were seen on Pacdora's own drawing for the 1.5 mm E-flute only. Paper and the double walls BB and BC are greyed on Pacdora and here.

Rules read from these (t = board): shoulder round(3t); fold offset max(1, t < 3 ? round(t) : floor(t) + 1) / 2; slot 3, its radius min(offset, 1.5), depth 3; corner flap H + offset; end flap H − t + offset; lid height H + 2t; the lid is 2 × shoulder + 2t + offset longer and wider. Tucks 15, finger hole radius 7.5, gap 20, bleed 5.

## Known differences

- The thickness field starts at 0.8 mm for N and custom flute (Pacdora: 0.9).
- The limits of each Details field are our own.
- 3D folding was not compared with Pacdora.

Check: `fingerLid160161.test.ts`, reference `reference/finger-lid-160161.json`.

## Range check, 2026-12-28

20 sizes, all match. See [range-check.md](range-check.md). Where an older line above calls a size rule a guess, the range check takes its place.
