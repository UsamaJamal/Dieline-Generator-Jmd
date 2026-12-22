# Full Overlap Carton · FEFCO 0203 · 200030

The [Pacdora editor](https://www.pacdora.com/dielines-detail/custom-dimensions-cartons-0203-dieline-200030) was set to the local `full-overlap` preset of 300 × 200 × 150 mm in Manufacture mode. The separate 434 × 214 × 282 mm catalogue example retains its original parameters.

The [visible SVG measurements](../../resources/js/lib/dieline/reference/carton-200030-editor.json) include the knife, score segments, bleed outline and face masks. The [production profiles](../../resources/js/lib/dieline/reference/carton-200030-stock.json) map the four walls, glue tab and eight flaps to local panels. Each profile applies at the selected stock and listed caliper with default flap settings. Resized cartons, explicit flap edits and unmarked saved designs retain the existing generator.

| Stock | Caliper | Main | Side top | Side bottom | Slot | Fold offset | Cut bounds | Bleed |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `art-200g` | 0.2 | 200.0 | 200.0 | 200.0 | 2.0 | 0 | 1044.9 × 550.0 | 5 |
| `art-350g` | 0.32 | 200.0 | 200.0 | 200.0 | 2.0 | 0 | 1044.8 × 550.0 | 5 |
| `art-custom` | 0.2 | 200.0 | 200.0 | 200.0 | 2.0 | 0 | 1044.9 × 550.0 | 5 |
| `corrugated-a` | 5 | 197.0 | 200.0 | 200.0 | 6.0 | 3 | 1042.0 × 538.0 | 5 |
| `corrugated-aa` | 10 | 193.0 | 200.0 | 200.0 | 6.0 | 7 | 1038.5 × 522.0 | 5 |
| `corrugated-ab` | 8 | 195.0 | 200.0 | 200.0 | 6.0 | 5 | 1040.0 × 530.0 | 5 |
| `corrugated-ac` | 9 | 194.0 | 200.0 | 200.0 | 6.0 | 6 | 1039.0 × 526.0 | 5 |
| `corrugated-b` | 3 | 198.0 | 200.0 | 200.0 | 6.0 | 2 | 1043.0 × 542.0 | 5 |
| `corrugated-bb` | 6 | 196.0 | 200.0 | 200.0 | 6.0 | 4 | 1041.0 × 534.0 | 5 |
| `corrugated-bc` | 7 | 195.0 | 200.0 | 200.0 | 6.0 | 5 | 1040.5 × 530.0 | 5 |
| `corrugated-bcb` | 10 | 193.0 | 200.0 | 200.0 | 6.0 | 7 | 1038.5 × 522.0 | 5 |
| `corrugated-be` | 4 | 197.0 | 200.0 | 200.0 | 6.0 | 3 | 1042.5 × 538.0 | 5 |
| `corrugated-c` | 4 | 197.0 | 200.0 | 200.0 | 6.0 | 3 | 1042.5 × 538.0 | 5 |
| `corrugated-custom` | 1.5 | 199.0 | 200.0 | 200.0 | 3.0 | 1 | 1044.0 × 546.0 | 5 |
| `corrugated-e` | 1.5 | 199.0 | 200.0 | 200.0 | 3.0 | 1 | 1044.0 × 546.0 | 5 |
| `corrugated-f` | 1.2 | 199.0 | 200.0 | 200.0 | 3.0 | 1 | 1044.5 × 546.0 | 5 |
| `corrugated-n` | 1 | 199.0 | 200.0 | 200.0 | 3.0 | 1 | 1044.5 × 546.0 | 5 |
| `kraft-190g` | 0.26 | 200.0 | 200.0 | 200.0 | 2.0 | 0 | 1044.85 × 550.0 | 5 |
| `kraft-250g` | 0.33 | 200.0 | 200.0 | 200.0 | 2.0 | 0 | 1044.8 × 550.0 | 5 |
| `kraft-350g` | 0.46 | 200.0 | 200.0 | 200.0 | 2.0 | 0 | 1044.7 × 550.0 | 5 |
| `kraft-custom` | 0.5 | 200.0 | 200.0 | 200.0 | 2.0 | 0 | 1044.7 × 550.0 | 5 |
| `white-210g` | 0.27 | 200.0 | 200.0 | 200.0 | 2.0 | 0 | 1044.85 × 550.0 | 5 |
| `white-250g` | 0.35 | 200.0 | 200.0 | 200.0 | 2.0 | 0 | 1044.8 × 550.0 | 5 |
| `white-300g` | 0.42 | 200.0 | 200.0 | 200.0 | 2.0 | 0 | 1044.75 × 550.0 | 5 |
| `white-350g` | 0.5 | 200.0 | 200.0 | 200.0 | 2.0 | 0 | 1044.7 × 550.0 | 5 |
| `white-400g` | 0.55 | 200.0 | 200.0 | 200.0 | 3.0 | 0 | 1044.65 × 550.0 | 5 |
| `white-custom` | 0.5 | 200.0 | 200.0 | 200.0 | 2.0 | 0 | 1044.7 × 550.0 | 5 |

Cut bounds are measured directly from the visible knife path. The 400 g white stock has a 3 mm slot while the thinner white paperboard grades have a 2 mm slot. All measurements are in millimetres. The [material tests](../../resources/js/lib/dieline/fullOverlap200030Stocks.test.ts) select each grade and compare the exported DXF to the corresponding visible drawing in both directions at 0.02 mm tolerance. All 27 enabled settings passed. The largest sampled distances were 0.000300 mm for cuts, 0.000001 mm for creases and 0.000474 mm for bleed. The checks cover 2D geometry only.

## Full Overlap height annotation, 22 December 2026

On local `full-overlap` at `cf99163`, the height arrow spanned the back wall from 212 to 490 mm. The two 2 mm offsets reduced the annotated height to 278 mm. The front folds already spanned the full 282 mm.

The [Pacdora 200030 editor](https://www.pacdora.com/dielines-detail/custom-dimensions-cartons-0203-dieline-200030) showed Manufacture 434 × 214 × 282 mm, B-flute (`corrugated-b`) at 3 mm and standard flaps. Its live SVG showed 1339 × 702 mm overall. From the cut origin the horizontal arrows ran from x 45 to 479 and 479 to 693 at y 334. The front height ran from y 210 to 492 at x 720. The editor now measures those wall spans and mirrors them for the inside view. On resize the arrow offsets scale with the front panel.

The reference verifies the displayed dimensions in this case only. The other sizes in `fullOverlap200030Dimensions.test.ts` are local regression checks. The change leaves cuts, creases, bleed, saved parameters and 3D untouched.
