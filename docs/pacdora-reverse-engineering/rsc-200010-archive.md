# FEFCO 0201 E-flute sheet and local fold check

On 22 December 2026, the local `shipping-box` preset at base commit `448676c` with the current working changes was compared with [Pacdora 200010](https://www.pacdora.com/dielines-detail/custom-dimensions-cartons-0201-dieline-200010). The [existing measurement record](../../resources/js/lib/dieline/rsc200010.test.ts) identifies this signed-in export as 300 × 200 × 150 mm Manufacture at 1.5 mm, E-flute. The [catalogue preset](../../resources/js/fixtures/dielines/catalogue-earlier-20261221.json) starts on 3 mm B-flute. The test changes to `corrugated-e` with no custom options or flap overrides. The separate B-flute capture at 434 × 214 × 278 mm does not verify the B-flute catalogue drawing.

The archive file `FEFCO_0201_regular_slotted_box_(RSC)_300×200×150_mm.dxf` dated 18 December has SHA-256 `5ec83c5160930fca52453956424bdf85652a92e3734efbf09954e922133a58d4`. The [geometry fixture](../../resources/js/fixtures/dielines/rsc-200010-300x200x150-e-1.5mm.dxf) retains its millimetre units and every entity, omitting ownership handles, extra metadata and unrelated sections. It contains 52 cut lines or arcs, 12 crease lines and 12 bleed lines. The cut sheet is 1,044 × 351 mm. Bleed is 5 mm.

The [editor regression](../../resources/js/lib/dieline/rscArchive200010.test.ts) compares sampled geometry in both directions with 0.02 mm tolerance for DXF precision and straight-segment approximations to the slots. Maximum sampled differences rounded up to 0.000001 mm were 0.007289 mm for cuts, 0.000214 mm for scores and 0.000081 mm for bleed.

The original local motion took the side wall through the glue tab at about 35% folded. At this preset the joint now seats before the second side finishes turning. The bottom flaps wait for the wall. Only the motion intervals changed. The 101, 501 and 2,001 position checks passed with a 0.002 mm plane tolerance and 0.01 mm interior margin. Pacdora camera views, timing, physical contact and finish still need review.

## Editor material checks

The 22 December 2026 editor comparison uses the same 300 × 200 × 150 mm Manufacture input as the archive, with the default flap settings at each grade. The [editor measurements](../../resources/js/lib/dieline/reference/carton-200010-editor.json) preserve the visible cut and print outlines, the scores and 13 faces for each additional grade. The selected stock and its thickness come from the material controls. At this size the BCB selector fixes the board at 10 mm. Where only the three carton dimensions appeared in the reading, sheet bounds come from the outside edges of the reference cut path. The local settings map the faces onto the four walls, glue joint and eight flaps. The editor comparison checks the exposed edges of these faces against the separately measured cutting path. The print contour bridges the slots. On the 300 × 200 × 150 mm B-flute drawing the SVG margin is 5 mm, with a 362 mm print outline around a 352 mm cut height. The catalogue’s separately sized example lists a 3 mm margin.

| Stock | Caliper (mm) | Main flap (mm) | Side flap (mm) | Step (mm) | Cut bounds (mm) | Bleed (mm) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `art-200g` | 0.2 | 100.0 | 100.0 | 0 | 1044.5 × 350 | 5 |
| `art-350g` | 0.32 | 100.0 | 100.0 | 0 | 1044.5 × 350 | 5 |
| `art-custom` | 0.2 | 100.0 | 100.0 | 0 | 1044.5 × 350 | 5 |
| `corrugated-a` | 5 | 101.0 | 104.0 | 3 | 1043.0 × 352.0 | 5 |
| `corrugated-aa` | 10 | 102.5 | 109.5 | 7.0 | 1042.0 × 355.0 | 5 |
| `corrugated-ab` | 8 | 102.0 | 107.0 | 5 | 1043.0 × 354.0 | 5 |
| `corrugated-ac` | 9 | 102.3 | 108.3 | 6.0 | 1042.0 × 354.6 | 5 |
| `corrugated-b` | 3 | 101.0 | 103.0 | 2 | 1044 × 352 | 5 |
| `corrugated-bb` | 6 | 101.0 | 105.0 | 4 | 1043.0 × 352.0 | 5 |
| `corrugated-bc` | 7 | 101.0 | 106.0 | 5 | 1043.0 × 352.0 | 5 |
| `corrugated-bcb` | 10 | 102.5 | 109.5 | 7.0 | 1042.0 × 355.0 | 5 |
| `corrugated-be` | 4 | 101.0 | 104.0 | 3 | 1044.0 × 352.0 | 5 |
| `corrugated-c` | 4 | 101.0 | 104.0 | 3 | 1044.0 × 352.0 | 5 |
| `corrugated-custom` | 1.5 | 100.5 | 101.5 | 1.0 | 1044.0 × 351.0 | 5 |
| `corrugated-e` | 1.5 | 100.5 | 101.5 | 1 | 1044 × 351 | 5 |
| `corrugated-f` | 1.2 | 100.5 | 101.5 | 1.0 | 1044.0 × 351.0 | 5 |
| `corrugated-n` | 1 | 100.5 | 101.5 | 1.0 | 1044.0 × 351.0 | 5 |
| `kraft-190g` | 0.26 | 100.0 | 100.0 | 0 | 1044.5 × 350 | 5 |
| `kraft-250g` | 0.33 | 100.0 | 100.0 | 0 | 1044.5 × 350 | 5 |
| `kraft-350g` | 0.46 | 100.0 | 100.0 | 0 | 1044.5 × 350 | 5 |
| `kraft-custom` | 0.5 | 100.0 | 100.0 | 0 | 1044.5 × 350 | 5 |
| `white-210g` | 0.27 | 100.0 | 100.0 | 0 | 1044.5 × 350 | 5 |
| `white-250g` | 0.35 | 100.0 | 100.0 | 0 | 1044.5 × 350 | 5 |
| `white-300g` | 0.42 | 100.0 | 100.0 | 0 | 1044.5 × 350 | 5 |
| `white-350g` | 0.5 | 100.0 | 100.0 | 0 | 1044.5 × 350 | 5 |
| `white-400g` | 0.55 | 100.0 | 100.0 | 0 | 1044.5 × 350 | 5 |
| `white-custom` | 0.5 | 100.0 | 100.0 | 0 | 1044.5 × 350 | 5 |

The [material tests](../../resources/js/lib/dieline/rsc200010Grades.test.ts) use the picker and stock switch before comparing DXF geometry. 27 of 27 stock settings passed. Maximum sampled errors including the E-flute archive were 0.007289 mm on cuts, 0.000428 mm on creases and 0.000081 mm on bleed, with a 0.02 mm tolerance in both directions. The measurements apply to the listed calipers at the fresh catalogue settings. Resized cartons, manual overrides and unmarked saved designs use the original generator.
