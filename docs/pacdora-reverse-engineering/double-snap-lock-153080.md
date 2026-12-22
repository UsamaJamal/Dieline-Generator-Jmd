# Double Snap Lock 153080 geometry comparison

Local slug `double-snap-lock-auto-bottom-flip-top-box` at base commit `448676c`. The [linked Pacdora template](https://www.pacdora.com/dielines-detail/custom-dimensions-flip-top-boxes-double-snap-lock-auto-bottom-filp-top-dieline-153080) has model ID 488 and defaults to 306 × 201 × 61 mm, E-flute stock ID 5. The [public catalogue capture](../pacdora-catalogue-added-2026-12-21.csv) reports a 624 × 561 mm public demo. The local default has 1.5 mm caliper, default flap settings and a 5 mm bleed.

On 21 December 2026 the supplied `flip_top_boxes_double_snap_lock_auto_bottom_filp_top_306×201×61_mm.dxf` gave **624 × 563 mm**. Its SHA-256 is `12ce34299c576166cc7f35e58c0940e983ca60b976851fed16c5ac2aa7176b1b`. Its stock, size mode and flap settings are not labelled. The 2 mm difference between the supplied file and the public demo remains unresolved. This is a geometry comparison with that file only. The named E-flute case remains pending in the stock register.

The [normalized DXF](../../resources/js/fixtures/dielines/double-snap-lock-153080-306x201x61-geometry.dxf) retains the original explicit mm unit and every LINE, ARC and SPLINE on the cuts, folds and bleeds layers. It excludes handles, ownership metadata, paper space, dimensions and styling. The raw and normalized files produced identical sampled comparison reports. Both matched the local export after translation of the cutting origin within the project's 0.02 mm sampling threshold. Maximum two-way errors were 0.014896 mm on cut contours including four slots, under 0.000001 mm on the 18 creases and 0.014060 mm on bleed. The threshold covers the cutter's 0.015 mm chord approximation and 0.001 mm local coordinate grid.

Run `npm test -- --maxWorkers=1 giftDxfOverlay.test doubleSnapLock153080.test`. The local tests also check the four slots and the staged fold transforms. The reference does not establish 3D fit, material finish, other stock settings or production tolerances.

## Live editor stock comparison

[Pacdora drawing 153080](https://www.pacdora.com/dielines-detail/custom-dimensions-flip-top-boxes-double-snap-lock-auto-bottom-filp-top-dieline-153080) corresponds to `double-snap-lock-auto-bottom-flip-top-box` at baseline `448676c`. The live editor comparison on 22 December 2026 used Manufacture dimensions of 306 × 201 × 61 mm, with default dust flaps, locking tabs, covers and print bleed. The base is 201 mm across and 306 mm down on the sheet.

The editor disabled Kraft 120 g in its material tree at the tested size. The local picker greys out that stock. It is excluded from the 21 eligible materials and carries no geometry match claim. Local picker keys identify the selected grades or flute labels. Numeric stock identifiers were unavailable. The [original E-flute record](../../resources/js/lib/dieline/reference/default-153080-editor.json) pairs the 1.5 mm preset with the existing native DXF construction. The [replacement stock measurements](../../resources/js/lib/dieline/reference/snap-153080-stocks.json) keep the visible knife path, crease endpoints, bleed, panel masks and flap dimensions in millimetres.

| Stock | Caliper, mm | Sheet width, mm | Sheet height, mm | Lock cut depth, mm | Scores | Bleed, mm |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| art-200g | 0.2 | 624 | 553 | 0.7 | 20 | 5 |
| art-350g | 0.32 | 624 | 553 | 1.32 | 20 | 5 |
| art-custom | 0.2 | 624 | 553 | 0.7 | 20 | 5 |
| corrugated-a | 5 | 624 | 584 | 15 | 18 | 5 |
| corrugated-b | 3 | 624 | 572 | 9 | 18 | 5 |
| corrugated-be | 4 | 624 | 578 | 12 | 18 | 5 |
| corrugated-c | 4 | 624 | 578 | 12 | 18 | 5 |
| corrugated-custom | 1.5 | 624 | 563 | 5 | 18 | 5 |
| corrugated-e | 1.5 | 624 | 563 | 5 | 18 | 5 |
| corrugated-f | 1.2 | 624 | 560 | 3.5 | 18 | 5 |
| corrugated-n | 1 | 624 | 559 | 3 | 18 | 5 |
| kraft-190g | 0.26 | 624 | 553 | 0.76 | 20 | 5 |
| kraft-250g | 0.33 | 624 | 553 | 1.33 | 20 | 5 |
| kraft-350g | 0.46 | 624 | 553 | 1.46 | 20 | 5 |
| kraft-custom | 0.5 | 624 | 553 | 2 | 20 | 5 |
| white-210g | 0.27 | 624 | 553 | 0.77 | 20 | 5 |
| white-250g | 0.35 | 624 | 553 | 1.35 | 20 | 5 |
| white-300g | 0.42 | 624 | 553 | 1.42 | 20 | 5 |
| white-350g | 0.5 | 624 | 553 | 2 | 20 | 5 |
| white-400g | 0.55 | 624 | 553 | 2.2 | 20 | 5 |
| white-custom | 0.5 | 624 | 553 | 2 | 20 | 5 |

On paper the four open U cuts cross the base creases. Each split crease consists of three segments. A single score connects each return to its end wall, giving 17 visible panel outlines. Corrugated sheets use four closed slots and two narrow end strips, giving 19 panel outlines. The outer knife sometimes returns to the start without a separate SVG close command. The four open cuts retain their free ends.

The [2D regression test](../../resources/js/lib/dieline/snap153080Stocks.test.ts) changes the material in a fresh editor design, checks caliper and layer counts, and compares the exported DXF against an independent sampler of the reference SVG. The green path is translated 5 mm back on both axes. The comparison uses a common cut origin, positive Y up, a 0.0005 mm reference chord error and a 0.02 mm bidirectional tolerance. A second export with bleed turned off checks that the knife stays in place.

Maximum sampled errors were 0.014896 mm cut, 0.0005 mm crease and 0.014024 mm bleed. Coverage applies to the listed 2D settings. Other dimensions, unlisted thicknesses, changed tooling and saved designs without the measured preset flag retain the existing generator. Run `node_modules/.bin/vitest run --maxWorkers=1 snap153080Stocks` to repeat the comparison.
