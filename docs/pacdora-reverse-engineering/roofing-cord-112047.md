# Roofing cord buckle bottom 112047

[Pacdora editor](https://www.pacdora.com/dielines-detail/roofing-cord-buckle-bottom-box-dieline-112047),
local slug `roofing-cord-buckle-bottom-box`, style `cord-gable`, baseline
448676c. On 2026-12-21 the drawing showed Manufacture dimensions, 70 ×
50 × 60 mm, four cord holes, original lock and default flap settings.
The numeric stock ID for the default white 350 gsm grade is 103 in the
catalogue. Other numeric IDs were not visible in the stock menu.

The selector supplied the paper calipers and grade names. N, F and E used
the catalogue preset calipers of 1, 1.2 and 1.5 mm respectively. B also
showed 3 mm in the thickness control. Kraft 120, C flute and thicker options
were disabled. The live SVG was read again after changing grades. The
moving tongue edge and roof peak helped identify stale prior-sheet readings.

## Measured coordinates

All values are mm from the top left of the cut sheet. The roof height
in this table is the y coordinate at the diagonal seam joint, x = 108 and
228. The reference spans are the blue outline and red folds. The green
path translates by −3 mm on paper and −5 mm on flute.

| Grade | Caliper | Sheet | Peak y | Tongue right x | Glue fold top y |
| --- | ---: | --- | ---: | ---: | ---: |
| Art 200 | .20 | 252.5 × 152.5 | 23 | 179.9 | 53.5 |
| Kraft 190 | .26 | 252.5 × 152.5 | 23 | 179.87 | 54 |
| White 210 | .27 | 252.5 × 152.5 | 23 | 179.865 | 54 |
| Art 350 | .32 | 252.5 × 152.5 | 23 | 179.84 | 54 |
| Kraft 250 | .33 | 252.5 × 152.5 | 23 | 179.835 | 54 |
| White 250 | .35 | 252.5 × 152.5 | 23 | 179.825 | 54 |
| White 300 | .42 | 252.5 × 152.5 | 23.5 | 179.79 | 54 |
| Kraft 350 | .46 | 252.5 × 152.5 | 23.5 | 179.77 | 54 |
| White 350 | .50 | 252.5 × 152.5 | 23.5 | 179.75 | 54 |
| White 400 | .55 | 252.5 × 152.5 | 23.5 | 179.5 | 54 |
| N | 1 | 252 × 152.5 | 24.5 | 179.5 | 54.5 |
| F | 1.2 | 252 × 152.5 | 25 | 179.5 | 54.5 |
| E | 1.5 | 252 × 152.5 | 25.5 | 179.5 | 55 |
| B | 3 | 252 × 152.5 | 28.5 | 179 | 56.5 |

The wall creases stop at 113.3, 113.2 and 112.8 on paper/N/F, E and B
respectively. The left edge of the back score moves from 13.4 to
13.714143 and 14.519868. On B the lock outline at x = 226 continues
straight to the rounded end. This removes the separate tapered side
piece. The 4 mm diameter holes remain centred on y = 6.75, at x =
34, 62, 154 and 182.

## Editor SVG verification

The [profile](../../resources/js/lib/dieline/styles/roof112047Profile.ts) requires a fresh catalogue design, the original Manufacture dimensions, default flaps and an explicitly measured stock and caliper. A bleed-only edit keeps the cut and scores. The earlier [landmark checks](../../resources/js/lib/dieline/roof112047.test.ts) and [unmarked construction](../../resources/js/lib/dieline/cordGablePacdora.test.ts) remain separate.

The [editor fixture](../../resources/js/lib/dieline/reference/roofing-cord-112047-editor.json) stores the selected thickness, sheet dimensions, face outlines, separate knife path, scores and translated green margin. The [generator](../../resources/js/lib/dieline/styles/roof112047Editor.ts) builds the knife from the faces and four circular holes. The three vertical cuts between the slopes and the wings keep the gables free to turn. The four collinear eave scores retain their own endpoints. The bottom tongue and the tapered ends of the side flaps split only for stacking in the preview, without extra scores or cuts.

The [comparison](../../resources/js/lib/dieline/roof112047Editor.test.ts) samples the signed-in SVG with a second parser. It compares the resulting reference against the local DXF at a 0.02 mm tolerance and checks the physical faces in both directions, rejoining the preview pieces first. The editor's knife, scores and bleed share a single origin alignment.

All 18 selections passed, including custom white, kraft and art paper at 0.5 mm and custom corrugated at 1.5 mm. A separate 1 mm custom reading agreed with N-flute. The largest measured deviations were 0.00146 mm for cuts, 0.000439 mm for scores and 0.001279 mm for bleed. All 19 physical face outlines passed. The references here are editor SVG readings. An equivalent set of native DXF exports remains unverified.

At 3 mm the side flaps finish in straight edges. Their dimension labels use the actual flap shoulders. The front tongue flexes back 40° while entering the notch, then returns to its flap plane. A local sweep at 201 positions per stock detected no crossings. Paired cord holes align in the closed model and their centre planes are two calipers apart. These checks use the local fold model. Camera-matched external appearance, the external motion sequence and physical fit remain unverified.
