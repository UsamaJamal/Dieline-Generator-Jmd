# Gift Sleeve Box · 128022

The signed-out [Pacdora editor](https://www.pacdora.com/dielines-detail/custom-dimensions-packaging-drawer-box-dieline-128022) on 22 December 2026 showed Manufacture dimensions **200.6 × 110.6 × 51 mm** and 350 g white paperboard at 0.5 mm. The December catalogue identifies model 3912, stock 103. The local slug is `gift-sleeve-box`, style `gift-sleeve`, material `white-350g`, base commit `448676c`. All flaps were at factory settings. The normalized paths are stored in `resources/js/lib/dieline/reference/gift-sleeve-128022-editor.json`. The Illustrator calibration remains in `giftSleevePacdora.test.ts`.

## Measured drawing

* The editor’s labels give a 453.6 × 361.6 mm drawer and a 203.1 × 346.7 mm sleeve. The sleeve starts at (473.6, 72) mm in sheet coordinates. This yields a 20 mm gap and 676.7 × 418.7 mm combined sheet.
* The captured SVG has 34 faces, two closed outlines, four corner slits and four angled cuts beside the hook flaps. The crease group has 36 fold strokes plus a 0.000001 mm stroke beginning at (575.15, 180.8), the exact centre of the unbroken sleeve top. Including that one-nanometre stroke as a score would report an apparent 56.3 mm error. It is retained as `centerMarker` and explicitly checked as an annotation. All 36 fold strokes enter the independent DXF comparison. Merging collinear overlaps produces 32 distinct local segments.
* The existing DXF omitted BLEED and the cut deviated by up to 0.03452 mm. The existing preview bleed differed by up to 0.07475 mm. The fresh preset samples the hook and elliptical rim cuts more closely. It follows the measured print curves, with the SVG margin of 3 mm removed on both axes. The print outline stops short of the end of the 16 mm glue tab.
* Combined and individual DXFs passed a 0.02 mm bidirectional tolerance for sampled curves and rounded DXF vertices. Reference chord error is bounded by 0.0005 mm. Maximum combined deviations were 0.004737 mm on cuts, 0.000454 mm on scores and 0.001086 mm on bleed. The earlier drawings at 0.14, 0.5, 1.5 and 2 mm retained identical serialized hashes.

## Stock comparisons

The 22 December 2026 editor showed the stock labels, thicknesses and dimensions at the same Manufacture settings. The table uses the local identifiers for the selected materials. [The measurements](../../resources/js/lib/dieline/reference/gift-sleeve-128022-editor-grades.json) retain the visible SVGs, every face, all scores and the centre marker. The [production settings](../../resources/js/lib/dieline/reference/gift-sleeve-128022-stock.json) retain each hook profile and the curved print outline. The 210 gsm white board has a 0.27 mm caliper, yet the turned corner at the base flap has a 0.5 mm radius. Using the board thickness for both had displaced the inner wall and the hook by up to 0.233 mm. The two 0.2 mm art grades use square corners.

White, kraft and art paper have 34 faces, 36 measured scores and 3 mm bleed. The seven corrugated presets have 30 faces and 28 scores. Each corrugated corner folds from a single rounded flap, eliminating the diagonal slots and scores. The shoulder widens to 15 mm and bleed increases to 5 mm. The 3 mm B and 4 mm C and BE settings all use a 2 mm fold allowance, confirmed separately by the height of the return walls and the difference in sleeve sides.

| Stock | Caliper (mm) | Drawer (mm) | Sleeve (mm) | Combined (mm) | Bleed (mm) |
| --- | ---: | ---: | ---: | ---: | ---: |
| `art-200g` | 0.2 | 454.2 × 363.4 | 202.8 × 347 | 677.0 × 419.6 | 3 |
| `art-350g` | 0.32 | 453.96 × 362.68 | 202.92 × 346.88 | 676.88 × 419.24 | 3 |
| `art-custom` | 0.2 | 454.2 × 363.4 | 202.8 × 347 | 677.0 × 419.6 | 3 |
| `corrugated-b` | 3 | 470.6 × 372.6 | 205.1 × 347.2 | 695.7 × 425.45 | 5 |
| `corrugated-be` | 4 | 470.6 × 372.6 | 205.1 × 347.2 | 695.7 × 425.45 | 5 |
| `corrugated-c` | 4 | 470.6 × 372.6 | 205.1 × 347.2 | 695.7 × 425.45 | 5 |
| `corrugated-custom` | 1.5 | 471.6 × 375.6 | 204.6 × 347.7 | 696.2 × 426.95 | 5 |
| `corrugated-e` | 1.5 | 471.6 × 375.6 | 204.6 × 347.7 | 696.2 × 426.95 | 5 |
| `corrugated-f` | 1.2 | 472.2 × 377.4 | 204.3 × 348 | 696.5 × 427.85 | 5 |
| `corrugated-n` | 1 | 472.6 × 378.6 | 203.6 × 346.2 | 696.2 × 427.2 | 5 |
| `kraft-190g` | 0.26 | 454.08 × 363.04 | 202.86 × 346.94 | 676.94 × 419.42 | 3 |
| `kraft-250g` | 0.33 | 453.94 × 362.62 | 202.93 × 346.87 | 676.87 × 419.21 | 3 |
| `kraft-350g` | 0.46 | 453.68 × 361.84 | 203.06 × 346.74 | 676.74 × 418.82 | 3 |
| `kraft-custom` | 0.5 | 453.6 × 361.6 | 203.1 × 346.7 | 676.7 × 418.7 | 3 |
| `white-210g` | 0.27 | 454.06 × 362.98 | 202.87 × 346.93 | 676.93 × 419.39 | 3 |
| `white-250g` | 0.35 | 453.9 × 362.5 | 202.95 × 346.85 | 676.85 × 419.15 | 3 |
| `white-300g` | 0.42 | 453.76 × 362.08 | 203.02 × 346.78 | 676.78 × 418.94 | 3 |
| `white-350g` | 0.5 | 453.6 × 361.6 | 203.1 × 346.7 | 676.7 × 418.7 | 3 |
| `white-400g` | 0.55 | 453.5 × 361.3 | 203.15 × 346.65 | 676.65 × 418.55 | 3 |
| `white-custom` | 0.5 | 453.6 × 361.6 | 203.1 × 346.7 | 676.7 × 418.7 | 3 |

[The additional 2D tests](../../resources/js/lib/dieline/giftSleeve128022Grades.test.ts) exercise the stock picker, check all faces and compare the three DXFs against the editor in both directions. 20 of the 20 stock settings have passed. The largest measured deviations were 0.005263 mm for cuts, 0.000454 mm for scores and 0.002028 mm for bleed. The comparison uses the same 0.02 mm tolerance as the initial White 350 sample.

The measurements apply to the listed calipers at the fresh factory dimensions and flap values. Resized boxes, manual adjustments and unmarked saved drawings follow the original generator.

## Local preview

Rigidly turning the last 0.5 mm of the short gusset beyond the hinge end put each corner up to 0.4 mm through the floor. In the preview each 0.125 mm² triangular tip now turns with the long wall. The flat footprint, total area, all 34 production faces and cut geometry are preserved. The open assembly aligns the drawer floor and the sleeve top in the captured sheet layout before the parts fold and slide together.

`giftSleeve128022Editor.test.ts` checks material switching, the three DXFs, every face, 501 local zero-thickness fold positions per piece and 101 sleeve positions. The local preview comparison is specific to White 350. External 3D views, animation timing, board compression and alternate stock previews remain unverified.
