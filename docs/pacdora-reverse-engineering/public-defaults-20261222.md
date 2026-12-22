# Pacdora editor defaults, 22 December 2026

These measurements use the working tree based on `448676c`. The [original catalogue](../pacdora-catalogue-2026-12-21.csv) and [additional catalogue](../pacdora-catalogue-added-2026-12-21.csv) identify the product, template number and editor URL. The [comparison register](../pacdora-dieline-checks-2026-12-21.json) records errors by template, slug, stock, thickness and bleed.

The public editor displayed Manufacture dimensions in millimetres. We read the default material label, thickness control, blue cuts including holes and slits, red score lines, green print boundary and its translation, and white face outlines. Stock changes required login. The table covers the opening selections only. Other paper weights, flute choices and custom calipers require separate measurements.

| Local product and Pacdora template | Entered L × W × H (mm) | Stock and caliper | Cut extents (mm) | Bleed |
| --- | --- | --- | --- | --- |
| [Body Lotion 10001029](https://www.pacdora.com/dielines-detail/body-lotion-box-dieline-10001029) | 60 × 45 × 120 | white-350g, 0.5 mm | 222.5 × 235 | 3 mm |
| [Bakery Window 156221](https://www.pacdora.com/dielines-detail/custom-dimensions-flip-top-boxes-with-window-dieline-156221) | 200 × 150 × 51 | white-350g, 0.5 mm | 409.6 × 748.1 | 3 mm |
| [Tuck Top Tray 156216](https://www.pacdora.com/dielines-detail/pizza-box-with-lock-dieline-156216-156216) | 265 × 267 × 47 | corrugated-e, 1.5 mm | 358 × 723 | 5 mm |
| [Double Snap Lock 153080](https://www.pacdora.com/dielines-detail/custom-dimensions-flip-top-boxes-double-snap-lock-auto-bottom-filp-top-dieline-153080) | 306 × 201 × 61 | corrugated-e, 1.5 mm | 624 × 563 | 5 mm |

## What changed

- Body Lotion uses the [recorded twelve scores and thirteen faces](../../resources/js/lib/dieline/reference/default-10001029-editor.json) only on the original factory tooling for this stock. The four slits and asymmetric dust shoulders were missing from the earlier comparison. The local folding model uses a 0.55 mm bend radius and 0.20 mm of insertion clearance within the measured 0.75 mm shoulder.
- Bakery Window retains the ten existing paper measurements. The new White 350 drawing adds four rounded wing roots, finer curve sampling and the measured DXF print boundary. A short bend lets the side liners close around the wings. The [reference](../../resources/js/lib/dieline/reference/default-156221-editor.json) keeps both window outlines.
- Tuck Top Tray keeps the calibrated E-flute knife and creases. The exported bleed now follows the [quadratic print contour](../../resources/js/lib/dieline/reference/default-156216-editor.json). A polygon offset differed by up to 0.041 mm.
- Double Snap Lock already agreed with the [editor drawing](../../resources/js/lib/dieline/reference/default-153080-editor.json). The size mode is now identified on the exact new E-flute preset. The older DXF by itself did not establish its stock label or size mode.

## Verification limits

The [regression suite](../../resources/js/lib/dieline/publicDefaults20261222.test.ts) switches stock, compares the generated DXF in both directions with independently sampled editor paths and checks all three layers at a 0.02 mm tolerance. The reader uses a maximum curve chord error of 0.0005 mm. The 501 local fold positions check panel crossings. The bend radii and motion are local modelling choices. A matched-camera review of open, intermediate and closed poses, stock appearance and seams is still required. No test in this group grants team approval.

The old 120 × 60 × 160 mm Gift Tuck End preset has no confirmed historical template ID. The [new 102610 selection](gift-tuck-102610-20261221.md) has a separate documented Manufacture input. The three [unmapped products](../pacdora-unmapped-products.csv) still require confirmed links.
