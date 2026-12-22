# Half Slotted Carton 201010

The local `half-slotted` preset at commit `448676c` was checked against
[Pacdora 201010](https://www.pacdora.com/dielines-detail/custom-dimensions-no-lid-boxes-flat-top-cartons-dieline-201010)
on 22 December 2026. The signed-in editor used 300 × 200 × 150 mm Manufacture dimensions with
factory flaps. The material controls gave the stock and caliper. The drawing labels confirmed the entered dimensions. The cut outline gave the sheet
size, cross-checked against the bleed contour and any visible sheet labels. The [normalized drawings](../../resources/js/lib/dieline/reference/carton-201010-editor.json)
record cuts, scores, face outlines and print contours. The SVG margin offsets give the bleed in mm.

The [factory profiles](../../resources/js/lib/dieline/reference/carton-201010-stock.json) map nine
faces by their positions on the net. The four lower flap heights run from each score to its tip.
The distance between adjacent tips gives the slot width. The horizontal and vertical spans of
the glue taper give its angle. The 434 × 214 × 274 mm demo remains separate.

## Flap settings

Each row groups the measured stocks with the same flap settings. Lengths are in mm.

| Stocks | Glue width | Glue taper (°) | Main flap | Side flap | Slot width | Bleed |
|---|---:|---:|---:|---:|---:|---:|
| art-200g, art-custom | 45 | 15 | 100 | 100 | 0.8 | 5 |
| art-350g | 45 | 15 | 100 | 100 | 1.28 | 5 |
| corrugated-b | 45 | 15 | 101 | 103 | 3 | 5 |
| corrugated-custom, corrugated-e, corrugated-f, corrugated-n | 45 | 15 | 100.5 | 101.5 | 3 | 5 |
| kraft-190g | 45 | 15 | 100 | 100 | 1.04 | 5 |
| kraft-250g | 45 | 15 | 100 | 100 | 1.32 | 5 |
| kraft-350g | 45 | 15 | 100 | 100 | 1.84 | 5 |
| kraft-custom, white-350g, white-custom | 45 | 15 | 100 | 100 | 2 | 5 |
| white-210g | 45 | 15 | 100 | 100 | 1.08 | 5 |
| white-250g | 45 | 15 | 100 | 100 | 1.4 | 5 |
| white-300g | 45 | 15 | 100 | 100 | 1.68 | 5 |
| white-400g | 45 | 15 | 100 | 100 | 2.2 | 5 |

## Verified selections

The [tests](../../resources/js/lib/dieline/halfSlotted201010Stocks.test.ts) select material through the editor
store and compare the resulting DXF against the editor drawing. Both directions must pass
within 0.02 mm, accounting for the 0.001 mm geometry grid and curve sampling.
18 of 18 samples passed. Each custom stock covers one caliper. The last columns give
maximum sampled differences in millimetres, rounded upwards.

| Stock | Caliper (mm) | Net (mm) | Cut | Crease | Bleed |
|---|---:|---:|---:|---:|---:|
| art-200g | 0.2 | 1044.5 × 250 | 0.000586 | 0.000001 | 0.000003 |
| art-350g | 0.32 | 1044.5 × 250 | 0.000868 | 0.000001 | 0.000001 |
| art-custom | 0.2 | 1044.5 × 250 | 0.000586 | 0.000001 | 0.000003 |
| corrugated-b | 3 | 1044 × 251 | 0.002087 | 0.000001 | 0.000001 |
| corrugated-custom | 1.5 | 1044 × 250.5 | 0.002087 | 0.000214 | 0.000080 |
| corrugated-e | 1.5 | 1044 × 250.5 | 0.002087 | 0.000214 | 0.000080 |
| corrugated-f | 1.2 | 1044 × 250.5 | 0.002087 | 0.000214 | 0.000080 |
| corrugated-n | 1 | 1044 × 250.5 | 0.002087 | 0.000214 | 0.000080 |
| kraft-190g | 0.26 | 1044.5 × 250 | 0.000984 | 0.000001 | 0.000001 |
| kraft-250g | 0.33 | 1044.5 × 250 | 0.000900 | 0.000001 | 0.000120 |
| kraft-350g | 0.46 | 1044.5 × 250 | 0.001388 | 0.000001 | 0.000003 |
| kraft-custom | 0.5 | 1044.5 × 250 | 0.001326 | 0.000001 | 0.000001 |
| white-210g | 0.27 | 1044.5 × 250 | 0.000868 | 0.000001 | 0.000001 |
| white-250g | 0.35 | 1044.5 × 250 | 0.000983 | 0.000001 | 0.000001 |
| white-300g | 0.42 | 1044.5 × 250 | 0.001173 | 0.000001 | 0.000001 |
| white-350g | 0.5 | 1044.5 × 250 | 0.001326 | 0.000001 | 0.000001 |
| white-400g | 0.55 | 1044.5 × 250 | 0.001334 | 0.000001 | 0.000003 |
| white-custom | 0.5 | 1044.5 × 250 | 0.001326 | 0.000001 | 0.000001 |

Changed flap sizes, other dimensions and unmarked designs use the original geometry. The stock
checks cover 2D drawings and DXF output. Assembly and appearance remain unverified.
