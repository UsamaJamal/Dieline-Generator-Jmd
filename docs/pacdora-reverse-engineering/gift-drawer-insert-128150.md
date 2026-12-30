# Gift drawer style boxes with insert (128150)

Hassan, 2026-12-23. Starting revision `9227934c5095a937000e27007c904ddf762795f4`.
New product `gift-drawer-box-with-insert`, new style `gift-drawer-insert`. There was no local geometry before.

- Source: [Pacdora 128150](https://www.pacdora.com/dielines-detail/custom-dimensions-packaging-tray-box-dieline-128150), signed in, Info panel read on 2026-12-23. This model has no Details panel, so there is no Flap Details tab here either.
- Geometry reference: `gift_drawer_style_boxes_with_insert_100.6×80.6×41.1_mm.ai`, exported by Hassan, sha256 `bccb55e2bd70951a1fd3a152ce36bdd32a641d6539f960ffc8bd436fc5a4a0ca`. Units mm, X right, Y down.
- Defaults: Manufacture 100.6 × 80.6 × 41.1 mm, 350 g white 0.5 mm. One sheet with three pieces: sleeve, drawer, insert.

At 350 g the local cuts and creases lie within 0.06 mm of the .ai and the bleed within 0.2 mm, both ways.

## Measured at the default size

Pacdora's figures. The local sheet is equal within 0.03 mm and the crease within 0.2 mm.

| Board | mm | Sheet W × H | Cut | Crease | Inner L, H | Outer L, H |
|---|---|---|---|---|---|---|
| Kraft 190 g | 0.26 | 658.49 × 323.47 | 3550.29 | 3065.6 | 100.3, 40.54 | 100.82, 41.58 |
| Art 350 g | 0.32 | 655.73 × 322.54 | 3538.17 | 3051.21 | 100.2, 40.38 | 100.84, 41.66 |
| Kraft 250 g | 0.33 | 655.27 × 322.38 | 3536.15 | 3048.82 | 100.2, 40.37 | 100.86, 41.69 |
| White 210 g | 0.27 | 658.03 × 323.31 | 3548.27 | 3063.2 | 100.3, 40.53 | 100.84, 41.61 |
| White 250 g | 0.35 | 654.35 × 322.07 | 3532.12 | 3044.02 | 100.2, 40.35 | 100.9, 41.75 |
| White 300 g | 0.42 | 651.13 × 320.99 | 3517.99 | 3027.23 | 100.1, 40.18 | 100.94, 41.86 |
| White 350 g | 0.5 | 647.45 × 319.75 | 3501.84 | 3008.05 | 100, 40 | 101, 42 |
| White 400 g | 0.55 | 645.15 × 318.98 | 3491.75 | 2996.06 | 99.9, 39.85 | 101, 42.05 |
| N flute | 1 | 627.45 × 313 | 3410.96 | 2902.73 | 99.6, 39.1 | 101.6, 43.1 |
| F flute | 1.2 | 627.75 × 310.4 | 3375.95 | 2862.57 | 99.6, 38.9 | 102, 43.7 |
| E flute | 1.5 | 614.7 × 306 | 3313.39 | 2794.52 | 98.6, 37.6 | 101.6, 43.6 |
| B flute | 3 | 555.45 × 286 | 3031.09 | 2495.27 | 96.6, 34.1 | 102.6, 46.1 |

Rules read from these (t = board; g = t in paper, 0.6 in N and F, 0.8 in E, 1 in B): the drawer is 4t + g shorter and narrower than the sleeve, its walls are H − 5t − g and H − 4t − g high; the insert's platform is the drawer's floor less the two 15 mm hollow walls and 2.5t; bleed is 3 mm up to 1 mm board and 5 mm above.

Pacdora draws no overall arrows round this sheet, only L, W and H, so the editor does not either (`hasOverallSize`). The size stays in the SHEET card, as in Pacdora's Info.

## Known differences

- Kraft 250 g: the height is 322.385 mm, exactly between two hundredths. Pacdora writes 322.38, the editor 322.39. The drawing is the same. In 210, 250 and 400 g white the last digit agrees.
- Cut length is up to 3 mm (0.1 %) off on boards other than 350 g. In B flute it is about 8 mm (0.3 %) short; Pacdora's figure may count some short cuts twice, which was not proven.
- The lean and corner radius of the insert's side flaps in flute were measured from pictures, not from a file.
- Kraft and art boards follow the rule of the white papers; their figures were not read. C, BE and A flute are taken as greyed.
- Other box sizes: see the range check below. On small boxes the fixed 15 mm and 13 mm sizes are held down here so the pieces stay whole.
- 3D folding was not compared with Pacdora.

Check: `giftDrawerInsert128150.test.ts`, reference `reference/gift-drawer-insert-128150.json`.

## Range check, 2026-12-28

26 of 32 sizes match; drawers narrower than 64 mm have a cut that is 2.6 to 21.5 mm off. The bleed is 5 mm in every flute, N included, while the pieces keep the distance they have in paper in N. See [range-check.md](range-check.md). Where an older line above calls a size rule a guess, the range check takes its place.
