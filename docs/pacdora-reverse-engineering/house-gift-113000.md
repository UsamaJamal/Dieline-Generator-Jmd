# House Gift Box 113000

The local `house-gift-box` catalogue entry maps to [Pacdora 113000](https://www.pacdora.com/dielines-detail/house-shaped-gable-roof-gift-box-with-window-and-ribbon-closure-dieline-113000). The 21 and 22 December 2026 signed-in editor readings use Manufacture dimensions. The wall creases identify length 140 mm, width 125 mm and height 105 mm despite the SVG text labels occurring in length, height, width order. Baseline commit `448676c`.

The [recorded measurements](../../resources/js/lib/dieline/reference/house-113000-editor.json) contain the board selection, actual caliper, two-decimal sheet labels, unrounded knife spans, face masks, combined cut, 25 scores and bleed with its margin. Stock checks after a thickness change use a settled drawing. Paperboard uses 3 mm bleed and corrugated uses 5 mm. Selections left at the previous grade's bleed or shape were discarded. In particular, the first Kraft 190 selection retained the previous B-flute drawing. The three named Kraft measurements below use clean readings after reopening the editor at 3 mm bleed.

## Layer coverage

All 18 catalogue selections passed the 2D comparison. Two additional custom thicknesses also passed. The original ten readings were taken on 21 December. The new selections on 22 December used the same Manufacture inputs and intact defaults. The displayed grade and actual thickness were checked with the measurements. Dimensions, face masks, knife coordinates and scores came from the visible drawing. The fixture normalizes numbers to eight decimal places and retains the rounded sheet labels separately.

After Art 350 the custom Art selection opened at 0.2 mm. Custom Kraft opened at 0.5 mm and custom corrugated at 1.5 mm. The additional checks used the manual thickness control at 0.5 mm for Art and 2 mm for corrugated. Both the 1.5 and 2 mm corrugated drawings have a 26 × 3 mm punched opening. Their tab tips differ by 1 mm. Each comparison runs through the picker before applying any thickness override.

## Measurements in millimetres

| Grade | Caliper | Actual knife | Lock opening | Depth | Tip width | Bleed |
| --- | ---: | --- | --- | ---: | ---: | ---: |
| art-200g | 0.2 | 548.5 × 324.1 | 24 slit | 0.4 | 23.6 | 3 |
| art-350g | 0.32 | 548.5 × 324.16 | 24 slit | 0.64 | 23.36 | 3 |
| art-custom | 0.2 | 548.5 × 324.1 | 24 slit | 0.4 | 23.6 | 3 |
| art-custom (additional) | 0.5 | 548.5 × 324.25 | 24 slit | 1 | 23 | 3 |
| corrugated-b | 3 | 548 × 325.5 | 26 punched | 4.5 | 18 | 5 |
| corrugated-custom | 1.5 | 548 × 324.75 | 26 punched | 3 | 21 | 5 |
| corrugated-custom (additional) | 2 | 548 × 325 | 26 punched | 3 | 20 | 5 |
| corrugated-e | 1.5 | 548 × 324.75 | 26 punched | 3 | 21 | 5 |
| corrugated-f | 1.2 | 548 × 324.6 | 26 punched | 2.4 | 21.6 | 5 |
| corrugated-n | 1 | 548 × 324.5 | 26 punched | 2 | 22 | 5 |
| kraft-190g | 0.26 | 548.5 × 324.13 | 24 slit | 0.52 | 23.48 | 3 |
| kraft-250g | 0.33 | 548.5 × 324.165 | 24 slit | 0.66 | 23.34 | 3 |
| kraft-350g | 0.46 | 548.5 × 324.23 | 24 slit | 0.92 | 23.08 | 3 |
| kraft-custom | 0.5 | 548.5 × 324.25 | 24 slit | 1 | 23 | 3 |
| white-210g | 0.27 | 548.5 × 324.135 | 24 slit | 0.54 | 23.46 | 3 |
| white-250g | 0.35 | 548.5 × 324.175 | 24 slit | 0.7 | 23.3 | 3 |
| white-300g | 0.42 | 548.5 × 324.21 | 24 slit | 0.84 | 23.16 | 3 |
| white-350g | 0.5 | 548.5 × 324.25 | 24 slit | 1 | 23 | 3 |
| white-400g | 0.55 | 548.5 × 324.275 | 24 slit | 1.1 | 22.9 | 3 |
| white-custom | 0.5 | 548.5 × 324.25 | 24 slit | 1 | 23 | 3 |

## Geometry and regression

Fresh catalogue selections with a matching measurement use the 94 mm roof, 19 mm adhesive flaps, paired ribbon openings, windows and hearts. The [generator](../../resources/js/lib/dieline/styles/house113000Editor.ts) builds the outside cut from the 22 faces minus all scores. The back score stops at the receiving opening. Short cuts extend past the score on the open slit. Where the slot is punched, the two masks already contain its outline. The original unmarked drawing, custom geometry and unrecorded sizes retain the earlier generator.

The [regression](../../resources/js/lib/dieline/house113000Editor.test.ts) compares exported DXF geometry with independently parsed SVG paths in both directions at 0.02 mm sampling tolerance. The 36 apertures are checked individually in addition to the main outline and receiving cut.

Across the 18 primary settings the two-way maximum sampled differences were 0.004096 mm for cuts, 0.000676 mm for scores and 0.000532 mm for bleed, rounded up.

The local preview folds the reinforced bottom in sequence, with the long tab last. The diagonal wings give way by 25 degrees and seat flush with their own flap. The gable rotations preserve the roof edges and leave the difference between the full and trimmed wall widths at the ridge. The adhesive tab follows the last wing. The layer offset compensates for the measured end-wall trim, so the wing sits one board thickness inside the adhesive tab at closure. The local sweep checks panel centre surfaces for crossings at 501 positions using a 0.002 mm plane tolerance and 0.01 mm inside margin. Shared roof corners are checked at 101 positions with a 0.01 mm tolerance. Local motion and layering are approximations. Physical interlock, real board thickness effects, artwork appearance and matched Pacdora views and motion remain unverified.
