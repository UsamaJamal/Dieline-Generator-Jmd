# Telescopic lid and base 161015

On 21 December 2026 the [Pacdora 161015 editor](https://www.pacdora.com/dielines-detail/telescopic-box-dieline-161015) was measured in Manufacture mode at 100 × 100 × 30 mm with the default flaps and White 350 gsm paperboard, 0.50 mm. The [catalogue record](../pacdora-catalogue-2026-12-21.csv) identifies model 10745, stock 103. Local slug `lid-base-box`, style `lid-base`, material `white-350g`, folding construction, base commit `448676c`.

The [reference fixture](../../resources/js/fixtures/dielines/telescopic-161015-white-350g.json) records the rendered SVG's distinct planar paths and the 24 fold segments in mm. The origin is the top-left of the cut bounds with y increasing down. The opposing faces mirror these paths in the horizontal and vertical tray centre lines. A 0.001 mm marker at (159.5, 59.5) lies within the existing vertical crease and adds no fold.

| Measurement in mm | Left H, base | Right F, lid |
| --- | ---: | ---: |
| Sheet centre | 109.5, 109.5 | 337, 109.5 |
| Nominal square floor | 100 | 105 |
| Outer wall | 30 | 23 |
| Return | 29.5 | 22.5 |
| Flat square extent | 219 | 196 |

The sheet is 435 × 219 mm with a 20 mm gap. The shallower, wider piece covers the deeper one. Side creases extend 0.2 mm beyond the end creases. The horizontal walls have 0.5 mm corner relief. The base ears have two 4 mm radii. Each lid ear has a 9.5 × 4.5 mm chamfer and one 3 mm radius. Both sets fold over the side walls.

Run `npm test -- --maxWorkers=1 telescopic161015 lidBase.test`. All 24 crease endpoints and sheet dimensions match. The 26 face boundaries and the cut derived from the faces and scores match in both directions at vertices and edge midpoints within 0.02 mm. The reference parser uses eight chords per quarter circle, giving a maximum sagitta of 0.01927 mm at radius 4 mm. The generated ears use sixteen chords and three-decimal mm coordinates. The test also checks the local closed lid's height above the base foot.

## Additional stock checks

In the signed-in editor on 21 December 2026 the same 100 × 100 × 30 mm Manufacture inputs and standard flaps were held constant while changing stock. The following mm measurements come from the rendered SVG. The stock labels and calipers identify the corresponding local material IDs. Apart from White 350, numeric Pacdora stock IDs were not captured.

| Material | Caliper | Base square | Lid square | Side crease extension |
| --- | ---: | ---: | ---: | ---: |
| white-210g | 0.27 | 219.46 | 196.46 | 0.12 |
| white-250g | 0.35 | 219.30 | 196.30 | 0.15 |
| white-300g | 0.42 | 219.16 | 196.16 | 0.17 |
| white-350g | 0.50 | 219.00 | 196.00 | 0.20 |
| kraft-190g | 0.26 | 219.48 | 196.48 | 0.11 |
| kraft-250g | 0.33 | 219.34 | 196.34 | 0.13 |
| kraft-350g | 0.46 | 219.08 | 196.08 | 0.16 |
| art-200g | 0.20 | 219.60 | 196.60 | 0.10 |
| art-350g | 0.32 | 219.36 | 196.36 | 0.12 |

For these nine Manufacture cases, the local square extents, nominal 100 and 105 mm floors, 30 and 23 mm walls, returns one caliper shorter than each wall, 20 mm gap, lid y-offset of 11.5 mm and corner extensions agree with the measurements. The angled corner of the lid's top-left ear has x equal to base sheet width + 33 mm and y equal to 52.5 mm minus the extension.

The [tests](../../resources/js/lib/dieline/telescopic161015.test.ts) include the normalized Kraft 250 Manufacture paths H, HT, HT1, HR1, HTR, FTR and FT1. These seven sampled paths pass the same two-way 0.02 mm comparison as White 350. The ten sampled Manufacture folds also agree. Complete Manufacture comparisons follow below.

## Kraft 250 gsm size modes

With the stock fixed at 0.33 mm Kraft 250, the editor retained the entered 100 × 100 × 30 mm in each selected mode. The nominal floor measurements exclude the 0.13 mm relief on either side. The lid adds 5 mm to each floor dimension. The following measurements resolve the [earlier part-size discrepancy](two-piece-paperboard.md) for this preset.

| Mode | Base extent | Lid extent | Base floor | Base and lid wall depths | Ear reach | Lid origin |
| --- | --- | --- | --- | --- | ---: | --- |
| Manufacture | 219.34 × 219.34 | 196.34 × 196.34 | 100 × 100 | 30 and 23 | 33 | 239.34, 11.5 |
| Inside | 222.66 × 222 | 198.06 × 197.4 | 101.72 × 101.06 | 30.4 and 23 | 34 | 242.66, 12.3 |
| Outer | 212.24 × 217.24 | 187.08 × 192.08 | 94.74 × 99.74 | 29.54 and 22 | 33 | 232.24, 12.58 |

Both additional modes match the observed part bounds, wall and floor positions, upper-left ear reach and lid chamfer point. Full Inside and Outer cut and crease comparisons remain open.

Selection requires the fresh catalogue marker, a matching stock ID and thickness, and the exact measured settings. The previous transient White 350 flag is accepted when no other stock is supplied. Unmarked designs, manual flaps, other dimensions and window or perfume variants retain their prior paths.

## Complete Manufacture comparisons, 21 December 2026

All nine named stocks above and the three custom materials at 0.50 mm were selected individually in the signed-in editor at 100 × 100 × 30 mm. Each custom selection produced identical cuts, scores, 3 mm bleed and face boundaries to White 350, so the [normalized fixture](../../resources/js/lib/dieline/reference/two-piece-161015-editor.json) stores this profile once. The 0.50 mm sheet measures 435 × 219 mm with a 20 mm gap between parts. Other custom thicknesses retain the parametric drawing.

[Export tests](../../resources/js/lib/dieline/twoPieceSvgOverlay.test.ts) compare the SVG and local DXF separately for the combined drawing, base and lid. Across all 36 exports, the maximum bidirectional sampled errors were under 0.0014 mm for cuts, 0.00001 mm for scores and 0.001 mm for bleed. Eight open slits are retained. A 0.001 mm score marker coincides with a longer score, leaving 24 distinct creases. Each of the 26 local panel boundaries used by the folding model also passed the independent 0.02 mm comparison with the corresponding editor face. The local assembly has finite bounds at 0%, 50% and 100% closure. Only the closed Art 350 preview was inspected visually. Native Pacdora DXF, 3D transforms and physical fit remain unverified.
