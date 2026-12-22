# Tuck Top Display Box 15130001

The 21 December 2026 working tree is based on `448676c`. The [catalogue](../pacdora-catalogue-added-2026-12-21.csv) links `tuck-top-display-box` to [Pacdora 15130001](https://www.pacdora.com/dielines-detail/tuck-top-display-box-dieline-15130001), model 11461. The fresh preset uses White 350 at 0.5 mm. The [editor measurements](../../resources/js/lib/dieline/reference/display-15130001-editor.json) are for 103 × 107 × 73 mm in Manufacture mode with standard flaps.

The [export comparison](../../resources/js/lib/dieline/display15130001Editor.test.ts) parses the captured SVG separately and compares it to the generated DXF in both directions. It confirms all 15 settings with a 0.02 mm tolerance for curve sampling and rounding. Maximum sampled differences were 0.001173 mm for cuts, 0.000011 mm for scores and 0.001162 mm for bleed. The sheet dimensions are measured cut extents. A custom setting covers one sample only.

| Local stock | Caliper (mm) | Cut extents (mm) | Bleed (mm) |
| --- | ---: | --- | ---: |
| `art-200g` | 0.2 | 399 × 411.6 | 3 |
| `art-350g` | 0.32 | 400 × 411.7 | 3 |
| `art-custom` | 0.5 | 401 × 411.8 | 3 |
| `corrugated-custom` | 0.8 | 404 × 412 | 5 |
| `corrugated-n` | 0.8 | 404 × 412 | 5 |
| `kraft-190g` | 0.26 | 399 × 411.65 | 3 |
| `kraft-250g` | 0.33 | 400 × 411.7 | 3 |
| `kraft-350g` | 0.46 | 400 × 411.8 | 3 |
| `kraft-custom` | 0.5 | 401 × 411.8 | 3 |
| `white-210g` | 0.27 | 399 × 411.65 | 3 |
| `white-250g` | 0.35 | 400 × 411.7 | 3 |
| `white-300g` | 0.42 | 400 × 411.75 | 3 |
| `white-350g` | 0.5 | 401 × 411.8 | 3 |
| `white-400g` | 0.55 | 401 × 411.85 | 3 |
| `white-custom` | 0.5 | 401 × 411.8 | 3 |

The drawing has 18 score runs across 19 panels. The inner returns bend without a score. The two lock slots break the side scores. The DXF retains the open cuts while avoiding duplicate lock and perimeter segments.

On the 0.8 mm stock the densely sampled thumb cut stalled the safe inset calculation. The [generator](../../resources/js/lib/dieline/styles/display15130001.ts) now uses shorter point lists only for calculated offsets around the thumb and oval flaps. The maximum point-to-chord distance before rounding is 0.003 mm. The measured cut, score, print contour and full folding polygons stay intact. [Inset tests](../../resources/js/lib/dieline/display15130001Inset.test.ts) check the 3 mm safe zone under the notch and that changing bleed leaves the structure unchanged.

These tests cover the export at the sampled settings and local fold transforms at open, halfway and closed positions. Matched rendered Pacdora views, alternative custom calipers and nonstandard flap dimensions remain unverified. Run `npm test -- --maxWorkers=1 display15130001 tuckTopDisplayPacdora` to repeat.
