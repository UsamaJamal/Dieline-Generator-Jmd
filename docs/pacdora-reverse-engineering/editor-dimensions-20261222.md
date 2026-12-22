# Editor dimensions checked on 22 December 2026

The starting revision was `9dacf31`. Chrome showed Manufacture dimensions and the named stock in Basic. The size and sheet annotations below come from the visible Pacdora SVG, with standard flaps. All sizes and thicknesses are in millimetres. The local comparison uses the catalogue inputs, material switch, drawing and annotation functions.

| Local slug and Pacdora template | Length × width × depth | Stock and thickness | Editor measurements |
| --- | --- | --- | --- |
| [bakery-window-box 156221](https://www.pacdora.com/dielines-detail/custom-dimensions-flip-top-boxes-with-window-dieline-156221) | 200 × 150 × 51 | white-210g 0.27 | 409.3 × 750.52. The knife height is 750.525. |
| [cake-box-with-window 11229001](https://www.pacdora.com/dielines-detail/cake-box-with-window-dieline-11229001) | 220 × 110 × 120 | white-350g 0.5 | 684.5 × 315.51. The crown starts at −0.036788 and the bottom is at 315.508530. Keep the full cut height of 315.545318. |
| [buttonhole-ampoule-box 10201104](https://www.pacdora.com/dielines-detail/buttonhole-ampoule-box-dieline-10201104) | 45 × 45 × 60 | white-350g 0.5 | 192.5 × 150.75. The 44 × 39 × 60 library sample stays at 178.5 × 139.75. |
| [hanging-window-box 100025](https://www.pacdora.com/dielines-detail/custom-dimensions-hook-boxes-window-display-dieline-100025) | 80 × 70 × 110 | white-250g 0.35 | 315.5 × 281.78. The knife height is 281.775. |
| [window-box 100242](https://www.pacdora.com/dielines-detail/custom-dimensions-tuck-end-boxes-with-window-dieline-100242) | 120.6 × 120.6 × 301.1 | white-350g 0.5 | 497.9 × 537.5. The height arrow at x 46.15 spans the back panel from y 140.1 to 441.2. |
| [custom-dimensions-boxes-with-lid 161080](https://www.pacdora.com/dielines-detail/custom-dimensions-boxes-with-lid-dieline-161080) | Side 61.6 × depth 45.6 | white-350g 0.5 | Lid 289.53 × 297.09 above base 293.65 × 312.09. The combined export retains both tabs and the 20 mm gap. |

The 161080 nominal widths use the combined cut frame. The lid inset is 4 / √3 per side and the base inset is half the board thickness. These relationships reproduce all 18 archived label sets at the recorded dimensions. They apply only to the measured 161080 profile.

## Additional live checks on 22 December 2026

Base commit `9dacf31`. In Chrome, the Pacdora Basic panel showed mm, Manufacture and standard flaps. Each capture used the selected material, visible thickness and redrawn SVG with its displayed dimensions. The normalized reference paths retain seven decimal places in mm. The tests use a separate SVG sampler and compare the local DXF in both directions at 0.02 mm for curve sampling. Reported sheet dimensions exclude bleed. No live 3D verification was performed.

### Buttonhole Ampoule 10201104

The additional `ampoule-10201104-45.json` drawing set covers 45 × 45 × 60 mm. New editor selections start at this size. The original 44 × 39 × 60 mm catalogue fixtures remain separate. The picker exposed 16 selectable entries. Every drawing has two open shoulder slits and twelve scores.

| Stock | Thickness in mm | Sheet width × height in mm |
| --- | --- | --- |
| White 210g, Kraft 190g | 0.27, 0.26 | 192.5 × 151.1 |
| White 250g, Kraft 250g, Art 350g | 0.35, 0.33, 0.32 | 192.5 × 151 |
| White 300g | 0.42 | 192.5 × 150.85 |
| White 350g, White custom, Kraft custom | 0.5 | 192.5 × 150.75 |
| White 400g | 0.55 | 192.5 × 150.95 |
| Kraft 350g | 0.46 | 192.5 × 150.8 |
| Art 200g, Art custom | 0.2 | 192.5 × 151.2 |
| N, F, Custom corrugated | 1 | 192 × 150.5 |

Paper margins measured 3 mm. Switching straight from corrugated to White custom retained 5 mm in Pacdora. The test checks this explicit margin as well as the 3 mm local default with the same White 350g cutting profile. Corrugated margins measured 5 mm. At 1 mm, custom corrugated has a 1 mm bottom relief radius and 21.5 mm side reach. N and F have a 0.5 mm radius and 21 mm reach.

### [Counter Display 171002](https://www.pacdora.com/dielines-detail/custom-dimensions-display-box-ramp-dieline-171002)

For `display-box` at 312 × 202 × 101 mm, `display-171002-312.json` records E-flute 1.5 mm (404 × 629 mm) and A-flute at both 5 and 4.5 mm (404 × 650 mm). The 16 scores, 5 mm margin and perimeter are from the artwork. The four separate rounded slots are normalized to two semicircles each, 40 mm wide on x 162 and 242. E has 5 mm slots and A has 15 mm slots. The catalogue size 250 × 150 × 120 mm retains its original stock table.

### [Seal End 116011](https://www.pacdora.com/dielines-detail/custom-dimensions-tuck-end-box-variations-adhesive-bottom-dieline-116011)

For `seal-end` at 120.6 × 60.6 × 160.6 mm, [the editor measurements](../../resources/js/lib/dieline/reference/seal-end-116011-120.6.json) cover all 16 selectable materials. The 27 faces form 35 scores. The 13 white, kraft and art settings give a 377.9 × 306.2 mm sheet and 3 mm bleed. Custom white and kraft use 0.5 mm and custom art uses 0.2 mm. N, F and custom corrugated at 1 mm give 377.4 × 307.2 mm with 5 mm bleed. The [stock switch tests](../../resources/js/lib/dieline/ampouleDisplayPublic.test.ts) use the captured profiles. The 120 × 80 × 150 mm catalogue drawing remains separate.

### [Bottom Buckles 111070](https://www.pacdora.com/dielines-detail/custom-dimensions-tuck-end-box-variations-bottom-buckles-dieline-111070)

For `tuck-bottom-buckles` at 200.6 × 120.6 × 250.3 mm, C and BE at 4 mm both measure 666.4 × 434.6 mm with 5 mm bleed. The [4 mm reference](../../resources/js/lib/dieline/reference/bottom-buckles-111070-4mm.json) records the editor paths. The [DXF comparison](../../resources/js/lib/dieline/bottomBucklesSvgOverlay.test.ts) covers 20 stock settings. Maximum sampled differences were 0.010072 mm on cuts, 0.000044 mm on scores and 0.018365 mm on bleed, within the 0.02 mm curve sampling tolerance.

### [House Gift Box 113000](https://www.pacdora.com/dielines-detail/house-shaped-gable-roof-gift-box-with-window-and-ribbon-closure-dieline-113000)

At 140 × 125 × 105 mm on `white-400g` (0.55 mm), the [editor reference](../../resources/js/lib/dieline/reference/house-113000-editor.json) for `house-gift-box` gives a 548.5 × 324.275 mm cut, 3 mm bleed and a 324.28 mm height label. The [regression](../../resources/js/lib/dieline/house113000Editor.test.ts) checks both views and preserves the original cut and the other stocks.

### [Perfume Box with Lid 16001002](https://www.pacdora.com/dielines-detail/perfume-box-with-lid-dieline-16001002)

For `perfume-box-with-lid`, the supplied E-flute 1.5 mm screenshot shows 240 × 200 × 60 mm on the tray. Test the annotation on both sides. The archived geometry and per-part overall dimensions remain unchanged. This is an annotation check against the screenshot.

Run `node_modules/.bin/vitest run --maxWorkers=1 --testTimeout=60000 editorDimensions20261222 hexLid161080Editor ampouleDisplayPublic`.

### [Snap Lock Bottom Box 102010](https://www.pacdora.com/dielines-detail/custom-dimensions-tuck-end-boxes-auto-bottome-snap-lock-dieline-102010)

For `snap-lock-bottom-box` in Manufacture mode at 120.6 × 60.6 × 161.1 mm, both upper dust flaps measure 38 mm from the crease. The visible face coordinates for C and D ran from 37.3 to 75.3 on Custom Art 0.2 mm, 37.35 to 75.35 on Custom White and Kraft 0.5 mm, and 37.6 to 75.6 on Custom Corrugated 1.5 mm. Custom Art at 0.2 mm shared the Art 200g perimeter within 0.000001 mm. The original 0.5 mm Art sample is still available through manual thickness. The local picker now starts with the selected custom stock's caliper. Manual thickness changes outside the captured samples have a local flap-height check only.

### [Shipping Box 200010](https://www.pacdora.com/dielines-detail/custom-dimensions-cartons-0201-dieline-200010)

A fresh `shipping-box` opens at **434 × 214 × 278 mm** in Manufacture mode on B-flute 3 mm. The cut sheet is **1340 × 494 mm**. At this size the public picker offered 26 selectable materials. Kraft 120g and BCB-flute were disabled. The 27 older catalogue samples at 300 × 200 × 150 mm keep their own stock list. At that size B-flute 3 mm measures 1044 × 352 mm and E-flute 1.5 mm measures 1044 × 351 mm.

These groups share the same measured cut, 12 score axes and 5 mm bleed within each row. Thicknesses follow the stock order. B-flute 2.5 mm and AC-flute 8 mm are additional manual settings.

| Stock IDs | Thickness in mm | Slot diameter in mm | Sheet width × height in mm |
| --- | --- | --- | --- |
| `white-210g`, `white-250g`, `kraft-190g`, `kraft-250g`, `art-200g`, `art-350g`, `art-custom` | 0.27, 0.35, 0.26, 0.33, 0.2, 0.32, 0.2 | 1 | 1340.5 × 492 |
| `white-300g`, `white-350g`, `white-400g`, `white-custom`, `kraft-350g`, `kraft-custom` | 0.42, 0.5, 0.55, 0.5, 0.46, 0.5 | 2 | 1340.5 × 492 |
| `corrugated-n`, `corrugated-f`, `corrugated-e`, `corrugated-custom` | 1, 1.2, 1.5, 1.5 | 3 | 1340 × 493 |
| `corrugated-b` | 3 | 6 | 1340 × 494 |
| `corrugated-b` | 2.5 | 5 | 1340 × 494 |
| `corrugated-c`, `corrugated-be` | 4, 4 | 6 | 1340 × 494 |
| `corrugated-a` | 5 | 6 | 1339 × 494 |
| `corrugated-bb` | 6 | 6 | 1339 × 494 |
| `corrugated-bc` | 7 | 6 | 1339 × 494 |
| `corrugated-ab`, `corrugated-ac` | 8, 8 | 6 | 1339 × 496 |
| `corrugated-ac`, `corrugated-aa` | 9, 9 | 6 | 1338 × 496.6 |

The [434 mm fixture](../../resources/js/lib/dieline/reference/carton-200010-434.json) translates the earlier editor outlines to the observed panel positions. Cut, crease and bleed coordinate signatures were checked separately against the live SVG at 0.001 mm precision. The [editor regression](../../resources/js/lib/dieline/rscPublic200010.test.ts) applies each stock through the store and compares the generated DXF to these reference curves in both directions. All 28 settings passed at 0.02 mm sampling tolerance. Other custom thicknesses and manual flap changes remain unverified.

### [Auto Lock Bottom 111080](https://www.pacdora.com/dielines-detail/custom-dimensions-tuck-end-box-variations-auto-lock-bottom-dieline-111080)

For `tuck-auto-lock-bottom` at 200.6 × 120.6 × 250.3 mm in Manufacture mode, the live outside height arrow on the left runs from the top edge to the straight edge of the first flap at 426.6 mm. The width arrow spans 666.9 mm below both locking tips. The full cut reaches 444.109081 mm on `white-210g` at 0.27 mm and 443.946447 mm on `white-350g` at 0.5 mm. The editor preserves those tips and the 3 mm bleed in the export.

The [overlay regression](../../resources/js/lib/dieline/autoLockSvgOverlay.test.ts) checks both viewing sides and the exported layers for all 12 [archived paper settings](../../resources/js/lib/dieline/reference/auto-lock-111080-editor.json). The live arrow check covered the two white stocks above. The inside view is a local mirroring check.

Run `node_modules/.bin/vitest run --maxWorkers=2 --testTimeout=45000 rscPublic200010 rsc200010Grades rscArchive200010 rsc200010.test snapTrayShipping autoLockSvgOverlay giftTuckMeasured editorDimensions20261222` to repeat the 154 passing checks.

### [Four Corner Tray 120100](https://www.pacdora.com/dielines-detail/custom-dimensions-four-corner-tray-boxes-foldable-dieline-120100)

New `four-corner-tray` designs open on White 210g at 0.27 mm and 305 × 202 × 61 mm per the supplied reference. Saved designs and the 180 × 120 × 50 mm catalogue comparison keep their original settings. Both Manufacture samples in `four-corner-120100-305.json` use 305 × 202 × 61 mm, two thumb notches, eight regular scores, four diagonal folds and 5 mm bleed. White 210g at 0.27 mm has projecting tabs to x 427.46 and a vertical wall edge at x 427.23. Pacdora centres the width label on x 213.615. Both the arrow and the cut height are 324 mm. E-flute at 1.5 mm measures 427 × 324 mm. The DXF check uses the full cut span.

Run `node_modules/.bin/vitest run --maxWorkers=1 snapTrayShipping` to repeat the switch, flap and dimension checks.
