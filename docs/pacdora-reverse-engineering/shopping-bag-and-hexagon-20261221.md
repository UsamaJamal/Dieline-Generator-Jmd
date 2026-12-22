# Shopping bag and hexagonal tuck variation

Signed-in Pacdora editor measurements taken on 21 December 2026, baseline `448676c`. Both comparisons used Manufacture dimensions in millimetres and the default structural settings. Only fresh stock selections with standard tooling at the measured sizes use the new geometry. Legacy designs and edited structural profiles keep their prior construction.

## 220012 shopping-bag

The [bag editor](https://www.pacdora.com/dielines-detail/custom-dimensions-tote-bags-reverse-positive-mark-tote-dieline-220012) opened at 220 × 80 × 280 mm on Kraft 190 g, 0.26 mm. This is the fresh catalogue size. The ten named grades and custom white, kraft and art paper at 0.26 mm were chosen in the material selector. Each redraw showed a 380 mm high sheet with width 620 mm minus the caliper. [Reference paths](../../resources/js/lib/dieline/reference/bag-220012-editor.json) include the actual grades, thicknesses and the green outline translated by −3 mm on each axis.

The 20 mm glue strip tapers at 10° on both ends. The reference prints the margin beyond that strip. The red lines include a zero-length point at the gusset apex. Excluding that point leaves 34 scoring runs. Four 6 mm hem holes align with the four 5 mm wall holes. Each opening uses 96 segments in the fresh mesh. The open, 50% and closed preview on custom art showed a flat hem and wings, an assembled tube, then an open rim. Local tests check the folded envelope and the gusset corner motion.

## 112730 custom-dimensions-tuck-end-hexagon

The [hexagon editor](https://www.pacdora.com/dielines-detail/custom-dimensions-tuck-end-box-variations-hexagon-dieline-112730) opened at side 60.6 mm, height 161.6 mm. The side was set to 61 mm, then the height to 160 mm, matching the local 61 × 160 × 61 parameters. The second local dimension is height. The third is unused by the hexagon construction. [Reference paths](../../resources/js/lib/dieline/reference/hex-112730-editor.json) preserve all ten named papers, N-flute at its only 0.8 mm setting, custom corrugated at 0.8 mm and custom papers at 0.35 mm.

The measured sheet is 378.5 mm across on paper and 378 mm on corrugated. The visible 371.31 mm height label rounds the cut extent. The 13 mm glue flap and the six walls are built from the score endpoints. The new panel generator follows the measured outline through the stock-dependent corner reliefs. Four cuts release the shoulders. Thirty-eight open cuts form the two perforated rows on the upper lid. The 22 red scores remain separate. Selecting corrugated board raised the print margin to 5 mm. Custom paper subsequently retained 5 mm. The original 3 mm margin was also observed on White 250 g at 0.35 mm with the identical cut path. A separate fresh White 210 g measurement restored 3 mm after this switch.

The open, middle and closed preview on custom art showed six flat walls, the standing ring with the hexagonal lid raised, then a flat closed lid. The local tests exercise all 19 panel matrices. [The demo pose check](demo-fold-orientations-20261221.md) continues to cover the original White 350 g demo dimensions only. Neither preview comparison establishes matched camera or material appearance.

## Two-way DXF overlays

The editor's blue and red geometry shares a common origin. The green geometry is shifted back by the observed margin. The independent SVG reader uses a 0.0005 mm chord bound. The exported DXF and measured drawings were compared in both directions using a 0.02 mm tolerance for sampled curves and coordinate rounding. Sheet labels were checked separately. These are measured 2D results for the indicated settings.

| Reference | Stock settings | Maximum cut mm | Maximum score mm | Maximum bleed mm |
| --- | ---: | ---: | ---: | ---: |
| [220012](../../resources/js/lib/dieline/shoppingBagEditor.test.ts) | 13 | 0.001931 | 0.000001 | 0.000250 |
| [112730](../../resources/js/lib/dieline/hex112730Editor.test.ts) | 15 | 0.001467 | 0.000100 | 0.001223 |
