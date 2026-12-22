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

Changed flap sizes, dimensions outside the measured sets and unmarked designs use the original geometry. The stock
checks cover 2D drawings and DXF output. Assembly and appearance remain unverified.


## Public editor at 434 × 214 × 274 mm

On 22 December 2026, the live [201010 editor](https://www.pacdora.com/dielines-detail/custom-dimensions-no-lid-boxes-flat-top-cartons-dieline-201010)
opened at 434 × 214 × 274 mm in Manufacture mode, with factory flaps and B-flute at 3 mm.
The local `half-slotted` editor at commit `9dacf31` selected the older demo geometry at these
dimensions. The demo's 107 mm main flaps and 109 mm side flaps produced a 381 mm sheet.
In the live editor SVG, the main folds at 274 mm and side folds at 272 mm reach the same
382 mm cut edge. The main and side flaps therefore measure 108 and 110 mm.
The 45 mm glue joint and 213 mm returning wall give 1340 mm overall width.
The archived demo remains available to explicit demo callers. The catalogue size is unchanged.

The [editor samples](../../resources/js/lib/dieline/reference/carton-201010-434.json)
store caliper and dimensions from the controls and labels together with the SVG cut,
eight scores and bleed. The [regression tests](../../resources/js/lib/dieline/halfSlottedPublic201010.test.ts)
select the material after editing the dimensions, then compare DXF bounds and all three
layers against the editor paths in both directions. The 0.02 mm tolerance covers curve
sampling and the 0.001 mm coordinate grid. These samples verify only the recorded 2D
settings, with one caliper per custom option.

### Public editor samples

The picker enables eight corrugated options including C, BE, A and custom. BB and heavier grades are disabled. The 5 mm bleed bridges the bottom slots and excludes the glue joint. On paper the four lower creases meet end to end, so the export can merge them into a single straight score. The tests check all eight hinge axes through the sampled score layer.

| Stock | Caliper (mm) | Net (mm) | Cut (mm) | Crease (mm) | Bleed (mm) |
|---|---:|---:|---:|---:|---:|
| art-200g | 0.2 | 1340.5 × 381 | 0.000815 | 0.000001 | 0.000003 |
| art-350g | 0.32 | 1340.5 × 381 | 0.001022 | 0.000001 | 0.000002 |
| art-custom | 0.2 | 1340.5 × 381 | 0.000815 | 0.000001 | 0.000003 |
| corrugated-a | 5 | 1339 × 382 | 0.000958 | 0.000001 | 0.000001 |
| corrugated-b | 3 | 1340 × 382 | 0.001109 | 0.000001 | 0.000001 |
| corrugated-be | 4 | 1340 × 382 | 0.000931 | 0.000001 | 0.000001 |
| corrugated-c | 4 | 1340 × 382 | 0.000931 | 0.000001 | 0.000001 |
| corrugated-custom | 1.5 | 1340 × 381.5 | 0.001109 | 0.000214 | 0.000001 |
| corrugated-e | 1.5 | 1340 × 381.5 | 0.001109 | 0.000214 | 0.000001 |
| corrugated-f | 1.2 | 1340 × 381.5 | 0.001109 | 0.000214 | 0.000001 |
| corrugated-n | 1 | 1340 × 381.5 | 0.001109 | 0.000214 | 0.000001 |
| kraft-190g | 0.26 | 1340.5 × 381 | 0.000853 | 0.000001 | 0.000001 |
| kraft-250g | 0.33 | 1340.5 × 381 | 0.000900 | 0.000001 | 0.000001 |
| kraft-350g | 0.46 | 1340.5 × 381 | 0.000904 | 0.000001 | 0.000150 |
| kraft-custom | 0.5 | 1340.5 × 381 | 0.000958 | 0.000001 | 0.000001 |
| white-210g | 0.27 | 1340.5 × 381 | 0.000779 | 0.000001 | 0.001130 |
| white-250g | 0.35 | 1340.5 × 381 | 0.000983 | 0.000001 | 0.000001 |
| white-300g | 0.42 | 1340.5 × 381 | 0.000632 | 0.000001 | 0.000181 |
| white-350g | 0.5 | 1340.5 × 381 | 0.000958 | 0.000001 | 0.000001 |
| white-400g | 0.55 | 1340.5 × 381 | 0.001057 | 0.000001 | 0.000003 |
| white-custom | 0.5 | 1340.5 × 381 | 0.000958 | 0.000001 | 0.000001 |
