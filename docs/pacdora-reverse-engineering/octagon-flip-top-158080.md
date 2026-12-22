# Octagon Flip Top Box · 158080

The local product `octagon-flip-top` uses [Pacdora model 158080](https://www.pacdora.com/mockup-detail/flip-top-boxes-octagon-mockup-158080). The source is the supplied PDF `flip_top_boxes_octagon_9.8425×9.8425×1.9685_in.pdf`, dated 4 December 2026. Its header identifies the model, Manufacture dimensions and stock. The other octagon, model 113010, has a different closure.

| Setting | Value |
| --- | --- |
| Repository baseline | `448676c` |
| PDF SHA-256 | `7807fc608a3575c3fe559ae7194b8d172750d4aaebcc605e35049cd02479d2e6` |
| Manufacture L × W × H | 250 × 250 × 50 mm, displayed as 9.8425 × 9.8425 × 1.9685 in |
| Stock | E-flute corrugated, `corrugated-e`, 1.5 mm |
| Cut bounds | 645.414214 × 347 mm |
| Print bleed | 5 mm, removable for export |
| Flaps | Source dimensions only, no custom flap sizes |

## Reference and comparison

[Pacdora’s pizza box catalogue](https://www.pacdora.com/tools/pizza-box-design) links model 158080 to the mockup page above. The companion Illustrator file `flip_top_boxes_octagon_9.8425×9.8425×1.9685_in.ai` has identical cut, fold and bleed layer streams to the PDF. Both files therefore support just one E-flute setting. Neither contains a link to a separate dieline editor.

The [source paths](../../resources/js/lib/dieline/reference/octagon-flip-top-158080.json) preserve millimetre coordinates from the PDF's three drawing layers. The cut and fold layers have a 5 mm translation on each axis. Subtracting 5 mm from the unshifted bleed coordinates puts all layers at the cut origin. Coordinate pairs are line endpoints. Groups of six numbers are cubic control points and endpoints. The editor samples each cubic in 24 segments.

The [DXF fixture](../../resources/js/fixtures/dielines/octagon-flip-top-158080-e-1.5mm-reference.dxf) was extracted separately from the **same PDF** through PyMuPDF's transformed page drawings. The export uses 25.4 / 72 mm per page point with positive Y up and 64 subdivisions per cubic. This checks transcription, panel generation and the local DXF exporter against the archived drawing. It does not establish parity with a second export or current live-editor settings.

The [test](../../resources/js/lib/dieline/octagonFlipTop158080.test.ts) checks all three layers in both directions at 0.02 mm tolerance. It also checks the perimeter, eight open wing cuts, 15 mm thumb slit, four rounded slots and 34 score runs.

| Layer | Largest sampled difference in either direction |
| --- | --- |
| Cut | 0.001947 mm |
| Crease | 0.000122 mm |
| Bleed | 0.002439 mm |

These differences are rounded up. The local 3 mm safe guide is excluded from the comparison.

## Signed-in editor

On 22 December 2026 the editor identified model 158080 at 250 × 250 × 50 mm Manufacture. The selected material and caliper came from the stock controls. The comparison used the factory flap settings. Each custom choice represents one measured thickness. The [normalized drawings](../../resources/js/lib/dieline/reference/octagon-158080-editor.json) preserve the SVG coordinates to eight decimal places in mm.

The outer cut bounds determine the sheet dimensions. The bleed group moves by −5 mm on each axis. Its outer extent confirms the 5 mm print margin. Each cut layer contains one perimeter, eight open wing cuts, a semicircular thumb slit and four corner cuts. Two additional zero-length subpaths at the drawing centre were discarded. The editor defines 30 face masks, including a separate semicircle inside the front tuck. The archived E drawing instead represents this thumb with an internal slit.

The four corner cuts are open slits on the paper grades and closed slots on the flutes. On paper, four of the 34 red score runs measure only 0.0002 mm each. The test preserves these marks and checks the sum of all local score lengths against the Info panel readings. White 210, 250 and 300 g showed 1877.11, 1876.47 and 1879.91 mm respectively. Custom Kraft showed 1879.27 mm. E and B showed 2327.90 and 2364.72 mm.

The [editor tests](../../resources/js/lib/dieline/octagon158080Stocks.test.ts) switch stocks and compare each local DXF to the corresponding captured drawing in both directions. An independent SVG parser samples the reference curves to a chord error of 0.0005 mm. The 0.02 mm threshold accommodates the production arc and Bézier sampling and four-decimal DXF coordinates. The E stock also passes the earlier PDF comparison above. The remaining 17 results below report maximum sampled differences rounded upwards in mm.

| Stock | Caliper | Sheet width × height | Bleed | Cut error | Crease error | Bleed error |
|---|---:|---:|---:|---:|---:|---:|
| art-200g | 0.2 | 649.907107 × 349.600000 | 5 | 0.003637 | 0.000068 | 0.001347 |
| art-350g | 0.32 | 649.427107 × 349.360000 | 5 | 0.003637 | 0.000070 | 0.001354 |
| art-custom | 0.2 | 649.907107 × 349.600000 | 5 | 0.003637 | 0.000068 | 0.001347 |
| corrugated-b | 3 | 643.828427 × 346.000000 | 5 | 0.003343 | 0.000068 | 0.001252 |
| corrugated-custom | 1.5 | 645.414214 × 347.000000 | 5 | 0.003643 | 0.000062 | 0.001356 |
| corrugated-f | 1.2 | 645.907107 × 347.600000 | 5 | 0.003637 | 0.000068 | 0.001356 |
| corrugated-n | 1 | 646.707107 × 348.000000 | 5 | 0.003637 | 0.000068 | 0.001344 |
| kraft-190g | 0.26 | 649.667107 × 349.480000 | 5 | 0.003637 | 0.000070 | 0.001347 |
| kraft-250g | 0.33 | 649.387107 × 349.340000 | 5 | 0.003637 | 0.000070 | 0.001360 |
| kraft-350g | 0.46 | 648.867107 × 349.080000 | 5 | 0.003637 | 0.000068 | 0.001358 |
| kraft-custom | 0.5 | 648.707107 × 349.000000 | 5 | 0.003637 | 0.000068 | 0.001356 |
| white-210g | 0.27 | 649.627107 × 349.460000 | 5 | 0.003637 | 0.000070 | 0.001341 |
| white-250g | 0.35 | 649.307107 × 349.300000 | 5 | 0.003637 | 0.000070 | 0.001358 |
| white-300g | 0.42 | 649.027107 × 349.160000 | 5 | 0.003637 | 0.000068 | 0.001350 |
| white-350g | 0.5 | 648.707107 × 349.000000 | 5 | 0.003637 | 0.000068 | 0.001356 |
| white-400g | 0.55 | 648.294975 × 348.900000 | 5 | 0.003635 | 0.000051 | 0.001352 |
| white-custom | 0.5 | 648.707107 × 349.000000 | 5 | 0.003637 | 0.000068 | 0.001356 |

The catalogue enables stock selection at the fixed size. A saved design without the new stock marker retains its archived E-only behaviour. All additional drawings affect the 2D canvas and export layers. The original folding preview remains unchanged.

## Local folding and remaining checks

The preview uses 29 connected panels. Straight walls rise first with 48.5 mm wing scores and a 50.5 mm spine. The four diagonal walls each have a split hinge at a slot, a 4 mm rim and a return tongue. The lid closes last with three 47 mm tucks. The temporary rim lift, slight outward wall angle and tuck motion model local assembly. They were inferred from the drawing.

A separate local check sampled 501 positions from flat to closed with 0.025 mm plane tolerance and 0.1 mm edge margin. It detected no mid-plane crossings. The regression test samples 101 positions. Neither check measures full board thickness, physical fit or visual agreement with Pacdora. Other dimensions, other calipers and matched Pacdora views remain unverified.
