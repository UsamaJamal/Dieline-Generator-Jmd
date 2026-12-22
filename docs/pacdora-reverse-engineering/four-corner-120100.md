# Four Corner Tray · 120100

The local `four-corner-tray` catalogue seed is **180 × 120 × 50 mm** at base commit `448676c`. The archived [Pacdora 120100](https://www.pacdora.com/dielines-detail/custom-dimensions-four-corner-tray-boxes-foldable-dieline-120100) FEFCO 0450 drawing matches that size. This comparison uses the existing `fourCornerManufactureProof` selection, which identifies Manufacture mode, E-flute (`corrugated-e`), 1.5 mm, without flap overrides. The separately catalogued 305 × 202 × 61 mm editor example remains outside this comparison.

## Archive provenance

The original `FEFCO_0450_foldable_4-corner_tray_box_180×120×50_mm.dxf` was in the user’s downloads dated 19 December 2026. Its SHA-256 is `22b0cb6344855cfcb43a985293112808676fe19513c9982e65e3d030e24d157e`. On 22 December 2026 the original ENTITIES section and its millimetre header (`$INSUNITS=4`) were retained in [the regression fixture](../../resources/js/fixtures/dielines/four-corner-120100-180x120x50-e-1.5mm-geometry.dxf). The project and author metadata were excluded. The fixture SHA-256 is `6184baea6d238ba9f9f6d27a51af5875077ce672837ebfffe90a60ff2daee52d`. Material and mode come from the project’s recorded selection, since the native DXF identifies neither directly.

## Catalogue and preview

* The previous editor drawing used a 1.2 mm fold offset and slot radius, 51.2 mm tabs and 3 mm preview bleed. Its exported DXF omitted BLEED. The original DXF and old editor differed by up to 0.305748 mm on cuts and 0.3 mm on scores.
* The fresh selection now uses the measured 1.5 mm offset, 1.5 mm slot radius, 51.5 mm tabs, 3° side angle, 5 mm corner rounds, 15 × 7.5 mm thumb notches, 45° diagonals and 5 mm bleed. The 280 × 220 mm sheet has eight hinges and four diagonal scores. The detached proof panel is unchanged.
* The native drawing and local DXF are compared in both directions with the project’s 0.02 mm sampled-curve tolerance. The measured maximum deviations are 0.001389 mm on cut, below 0.000001 mm on score and 0.000882 mm on bleed. The same comparison is repeated for cuts and scores rebuilt directly from nine unfolded preview panels. The previous thumb approximation on those panels alone differed by 0.06446 mm.
* The local preview checks 501 fold positions. The front and back lift, the tabs enter before the sides close, and the final tab planes are one board inside the corresponding side walls. The four tabs leave 17 mm between opposing ends. The diagonals are scored in the wall faces. The local animation erects the tray from the flat dieline and does not simulate collapsing the glued tray for storage.

Run `fourCornerArchive120100.test.ts` for the archive comparison, stock switch, pose checks and fallback tests. Existing unmarked generator outputs at 0.14, 0.5, 1.5 and 2 mm retained their original serialized hashes. This result covers 1 of 21 stock choices. Matched external views, board compression and timing remain unverified.

## Editor material checks

The 22 December 2026 editor comparison uses the same local dimensions, Manufacture mode and default flap settings. The [editor fixtures](../../resources/js/lib/dieline/reference/four-corner-120100-editor.json) preserve the displayed cut, scores and print paths. Stock and caliper come from the selected editor material and thickness controls. The table gives local material identifiers. E-flute uses the independent archive described above.

The material picker disables A-flute at this size. BE-flute is fixed at 4 mm. Custom corrugated permits 0.8 to 4 mm and was checked at its 1.5 mm default.

The editor annotates the width from the left edge of a tab to the right edge of the side wall. When the tab projects past both side walls this omits the projection on the right. The table and DXF checks use the full extent of the cut. For example, White 210 shows 280.23 mm in the editor and the actual cut spans 280.46 mm. Its 50.5 mm tabs project by 0.23 mm on each side. The fixture retains both numbers.

The two diagonal scores on each long wall divide it into three faces in the editor. The generator keeps one panel per wall and exports the four scores separately. The tests compare those merged faces and all 12 scores, including the eight hinges.

| Stock | Caliper (mm) | Fold offset (mm) | Slot radius (mm) | Tab (mm) | Cut width (mm) | Bleed (mm) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `art-200g` | 0.2 | 0.2 | 0.4 | 50.0 | 280.0 | 5 |
| `art-350g` | 0.32 | 0.32 | 0.64 | 50.5 | 280.36 | 5 |
| `art-custom` | 0.2 | 0.2 | 0.4 | 50.0 | 280.0 | 5 |
| `corrugated-b` | 3 | 2 | 1.5 | 52.0 | 280.0 | 5 |
| `corrugated-be` | 4 | 2 | 1.5 | 52.0 | 280.0 | 5 |
| `corrugated-c` | 4 | 2 | 1.5 | 52.0 | 280.0 | 5 |
| `corrugated-custom` | 1.5 | 1.5 | 1.5 | 51.5 | 280.0 | 5 |
| `corrugated-e` | 1.5 | 1.5 | 1.5 | 51.5 | 280 | 5 |
| `corrugated-f` | 1.2 | 1.2 | 1.5 | 51.0 | 280.0 | 5 |
| `corrugated-n` | 1 | 1 | 1.5 | 51.0 | 280.0 | 5 |
| `kraft-190g` | 0.26 | 0.26 | 0.52 | 50.5 | 280.48 | 5 |
| `kraft-250g` | 0.33 | 0.33 | 0.66 | 50.5 | 280.34 | 5 |
| `kraft-350g` | 0.46 | 0.46 | 0.92 | 50.5 | 280.08 | 5 |
| `kraft-custom` | 0.5 | 0.5 | 1.0 | 50.5 | 280.0 | 5 |
| `white-210g` | 0.27 | 0.27 | 0.54 | 50.5 | 280.46 | 5 |
| `white-250g` | 0.35 | 0.35 | 0.7 | 50.5 | 280.3 | 5 |
| `white-300g` | 0.42 | 0.42 | 0.84 | 50.5 | 280.16 | 5 |
| `white-350g` | 0.5 | 0.5 | 1.0 | 50.5 | 280.0 | 5 |
| `white-400g` | 0.55 | 0.55 | 1.1 | 50.5 | 280.0 | 5 |
| `white-custom` | 0.5 | 0.5 | 1.0 | 50.5 | 280.0 | 5 |

The [material tests](../../resources/js/lib/dieline/fourCorner120100Grades.test.ts) select each stock and compare the local DXF against its reference. 20 of 20 stock choices passed. Maximum sampled differences across these references were 0.001389 mm on cuts, 0.000462 mm on creases and 0.001140 mm on bleed. The tolerance is 0.02 mm in both directions. The comparison covers only the listed calipers at the fresh catalogue settings. User overrides, resized drawings and saved designs without the preset flag retain the existing generator.
