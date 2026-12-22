# Box with Lid · 160024

The 22 December 2026 public [Pacdora editor](https://www.pacdora.com/dielines-detail/custom-dimensions-box-with-lid-dieline-160024) for model 4932, stock 5, showed Manufacture dimensions **302 × 302 × 251 mm** and E-flute at 1.5 mm. The local slug is `box-with-lid`, style `lock-lid-base`, stock `corrugated-e`, base commit `448676c`. The model and stock IDs come from the December catalogue. Flaps were left at factory settings. The normalized SVG readings are in `resources/js/lib/dieline/reference/lock-lid-160024-editor.json`. The earlier Illustrator calibration remains in `lockLidBasePacdora.test.ts`.

## Observations

* Size labels measure the base at 804 × 804 mm and the lid at 476 × 477.5 mm. The cut coordinates place them 15 mm apart on a combined 1295 × 804 mm sheet. The 17th score stroke retraces 0.001 mm of an existing crease. It remains in the comparison. The DXF scores that crease once.
* All 18 printable faces include their tabs. Eight L-shaped cuts receive the tabs. The model bends at their roots without a score. The back-left base tab has 16 mm and 6 mm rounds. The lid uses 17 mm and 6 mm. All eight receiving slits turn through a 9 mm radius. The fresh preset samples these turns with 32 chords per quarter.
* The original DXF omitted the bleed and had up to 0.0817 mm deviation at the tab cuts. The preview bleed missed by up to 0.1425 mm. The editor offsets its print paths by −5 mm along each axis. The new outlines use two tangent quadratic curves per quarter turn and preserve the 5 mm margin on the combined sheet and individual exports.
* The independent SVG sampler bounds chord deviations to 0.0005 mm. Rounded model points, the 32-chord turns and DXF formatting fit the 0.02 mm bidirectional test tolerance. The combined DXF measured maximum errors of 0.005231 mm on cuts, less than 0.000001 mm on creases and 0.007087 mm on bleed. Both individual trays also passed.

## Stock comparisons

The same editor on 22 December supplied the selected stock labels, calipers, Manufacture dimensions and visible SVGs for 20 further settings. The table uses the local picker IDs. The editor did not display numeric material IDs for the alternate grades. The [reference fixture](../../resources/js/lib/dieline/reference/lock-lid-160024-editor-grades.json) preserves the knives, masks, red scores, margins and panel dimensions. The [production table](../../resources/js/lib/dieline/reference/lock-lid-160024-stock.json) holds the tray measurements used to draw each stock. Lid allowances follow each axis separately. White 400 gsm uses a smaller lid than White 350 gsm. A-flute uses an 11 mm slit radius for the base and 12 mm for the lid.

Each base measures 804 × 804 mm. The lid sits midway up the sheet, 15 mm to the right of the base. Each tray has four open locking slits, eight creases, nine printable faces and 5 mm bleed. The newer stock profiles use 48 chords per quarter circle at the tab and slit curves.

| Stock | Caliper (mm) | Lid width × height (mm) | Sheet width (mm) | Slit radii, base / lid (mm) |
| --- | ---: | ---: | ---: | ---: |
| `art-200g` | 0.2 | 473 × 473 | 1292 | 8 / 8 |
| `art-350g` | 0.32 | 473.14 × 473.14 | 1292.14 | 8 / 8 |
| `art-custom` | 0.2 | 473 × 473 | 1292 | 8 / 8 |
| `corrugated-a` | 5 | 482 × 482 | 1301 | 11 / 12 |
| `corrugated-b` | 3 | 480 × 480 | 1299 | 10 / 10 |
| `corrugated-be` | 4 | 481 × 481 | 1300 | 11 / 11 |
| `corrugated-c` | 4 | 481 × 481 | 1300 | 11 / 11 |
| `corrugated-custom` | 1.5 | 476 × 477.5 | 1295 | 9 / 9 |
| `corrugated-e` | 1.5 | 476 × 477.5 | 1295 | 9 / 9 |
| `corrugated-f` | 1.2 | 473.9 × 475.1 | 1292.9 | 9 / 9 |
| `corrugated-n` | 1 | 473.5 × 474.5 | 1292.5 | 9 / 9 |
| `kraft-190g` | 0.26 | 473.02 × 473.02 | 1292.02 | 8 / 8 |
| `kraft-250g` | 0.33 | 473.16 × 473.16 | 1292.16 | 8 / 8 |
| `kraft-350g` | 0.46 | 473.42 × 473.42 | 1292.42 | 8 / 8 |
| `kraft-custom` | 0.5 | 473.5 × 473.5 | 1292.5 | 8 / 8 |
| `white-210g` | 0.27 | 473.04 × 473.04 | 1292.04 | 8 / 8 |
| `white-250g` | 0.35 | 473.2 × 473.2 | 1292.2 | 8 / 8 |
| `white-300g` | 0.42 | 473.34 × 473.34 | 1292.34 | 8 / 8 |
| `white-350g` | 0.5 | 473.5 × 473.5 | 1292.5 | 8 / 8 |
| `white-400g` | 0.55 | 472.15 × 472.7 | 1291.15 | 8 / 8 |
| `white-custom` | 0.5 | 473.5 × 473.5 | 1292.5 | 8 / 8 |

[Stock regression tests](../../resources/js/lib/dieline/lockLid160024Grades.test.ts) cover material changes through the editor store, flap values, 18 face outlines and separate DXF exports of the base, lid and combined sheet. All 21 options passed the two-way layer comparison at this size and stock setting. The largest observed errors were 0.005231 mm for cut, 0.000001 mm for scores and 0.007094 mm for bleed.

## Scope

The measurements apply only to the fresh 302 × 302 × 251 mm Manufacture selection with factory flaps and a listed stock and caliper. The guard accommodates a four-decimal inch display. Unmarked saved drawings and manual changes retain their previous rules. Four unmarked results at 0.14, 0.5, 1.5 and 2 mm retained identical serialized hashes during the E-flute calibration.

The earlier E-flute calibration in `lockLid160024Editor.test.ts` also includes 201 local fold positions per tray and 101 lid-transfer positions. The stock extension covers 2D only. Matched camera views, board compression and animation timing remain unverified.
