# Rigid Book Style · 360101

New `rigid-book` selections adopt the [Pacdora 360101 luxury rigid box](https://www.pacdora.com/dielines-detail/custom-dimensions-luxury-box-rigid-box-dieline-360101) at the measured settings below. The three-board cover has two long hinges. The tray has a separate floor liner, a U-shaped wrap and a rear strip. The earlier [six-piece book](../../resources/js/lib/dieline/rigidBook.test.ts) retains its original construction and panel IDs on saved designs. No historical Pacdora identity has been established for that older design.

## Inputs

The baseline commit is `448676c`. The [local catalogue snapshot](../../resources/js/fixtures/dielines/catalogue-added-20261221.json) stores the inside size 210 × 150 × 55 mm, 2 mm board and the original 18 mm turn-in setting with no explicit clearance. These identify the untouched preset. In this seven-piece profile each tab and wrap uses its own measured allowance.

On 21 December 2026 the Pacdora gallery listed template 360101 as record 1816, material 48, “Boutique custom”. The signed-in editor opened at 184.3 × 104.3 × 42.15 mm, 2 mm board, in Manufacture mode. To compare the local preset, the operator entered **214 × 154 × 57 mm** in that mode with the standard flaps. The [captured SVG measurements](../../resources/js/lib/dieline/reference/rigid-360101-editor.json) record the seven pieces for each of four individually selected core thicknesses. The inside length and width each subtract two board thicknesses from Manufacture size. The inside depth subtracts one. Manufacture size stays fixed on a core change.

| Local core | mm | Tray board | Tray wrap | Floor liner | Back strip | Cover board | Cover wrap | Cover liner |
|---|---:|---|---|---|---|---|---|---|
| greyboard-1-5 | 1.5 | 328 × 268 | 564.1 × 138.7 | 210 × 150 | 211.7 × 80.5 | 220 × 377 | 274 × 444 | 217 × 184.5 |
| greyboard-2 | 2 | 328 × 268 | 564.1 × 139.7 | 209 × 149 | 210.7 × 81.5 | 220 × 377 | 275 × 446 | 216 × 184 |
| greyboard-2-5 | 2.5 | 328 × 268 | 564.1 × 140.7 | 208 × 148 | 210.7 × 82.5 | 220 × 377 | 276 × 448 | 215 × 183.5 |
| greyboard-3 | 3 | 328 × 268 | 564.1 × 142.2 | 207 × 147 | 210.7 × 83.5 | 220 × 377 | 277 × 450 | 214 × 183 |

## Geometry

The [generator](../../resources/js/lib/dieline/styles/rigidBook360101.ts) calculates all seven cut, fold and print outlines from board thickness and local dimensions. It uses the measured profile only with the preset marker, dimensions, options and core settings above. Changed dimensions, tooling, older records and unsupported calipers retain the original parametric generator.

- The tray board has two 29.5 × 9.5 mm recesses 20 mm inward from the front wall ends. The straight edge across them is a separate cut. Bridges in the chamfered corner waste begin 3 mm from the edge on 1.5 mm board and 4 mm on the remaining cores.
- The U-shaped paper wraps both short sides and the front. Each outside face adds 0.7 mm. The rim adds 0.5 mm to the core thickness. The rounded V reliefs, inner returns and 20 mm rear overlaps share four vertical creases. The 3 mm print boundary follows the bottom wall seam, leaving the underside glue tabs beyond the boundary.
- The flat cover comprises two 220 × 157 mm faces and a 220 × 63 mm spine. Two slits begin 37.75 mm in from each end of the upper edge. They extend 3 mm into the 1.5 mm board and 4 mm into the others. The cover paper has 25 mm side turn-ins and 10° tapers. The mitred ends meet the sides at four short cuts. The print contour offsets both slopes by 3 mm.
- Each core has 60 score segments, comprising four on the tray board, 22 on the tray wrap, three on the back strip, two on the cover board, 28 on the cover wrap and one on the cover liner. The flat tray liner has no fold lines. Both boards have no print margin.

## Verification and limits

The [overlay tests](../../resources/js/lib/dieline/rigidBook360101.test.ts) use a separate SVG parser to sample the captured drawing, translate its green contours by −3 mm on each axis and compare each part with its exported DXF. Across all four cores, 28 cut layers, 24 applicable crease layers and 20 print layers passed in both directions at 0.02 mm. Maximum sampled deviations rounded upward to 0.000001 mm were 0.001981 mm for cuts, 0.000331 mm for scores and 0.000454 mm for print margins. The tolerance covers chord sampling and decimal precision. It gives no physical production tolerance.

The [local assembly and export tests](../../resources/js/lib/dieline/rigidBookMagneticLocal.test.ts) check the combined DXF against the seven separate sheets and exercise eight wrap finishes at each core. The front cover stands upright at opening, rotates 45° by midpoint and rests horizontally when closed. Its liner moves with it while the tray, back strip, floor liner and spine stay fixed. The 3D assembly uses 57.5 mm between the inner cover planes to accommodate the 57 mm tray and two 0.25 mm paper layers. The flat board keeps its 63 mm spine. At 2 mm board the rear inner face spans 210 × 55 mm in the preview.

The exported pieces have measured 2D evidence. The local combined sheet arrangement, individual wrap appearance, exact camera framing and physical fit have no independent manufacturing verification. No comparison at other production sizes or additional calipers is claimed.
