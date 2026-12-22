# Cake Box with Window 11229001

[Pacdora template 11229001](https://www.pacdora.com/dielines-detail/cake-box-with-window-dieline-11229001)
corresponds to `cake-box-with-window`, style `cake-gable`. Baseline commit
`448676c`. The [public editor reading](../../resources/js/lib/dieline/reference/cake-11229001-editor.json)
on 22 December 2026 showed White 350 paperboard, 0.5 mm, Manufacture dimensions
220 × 110 × 120 mm. Length, height and width appear in that order in the
drawing labels. The measured wall widths are 220, 110, 220 and 109.5 mm
and the wall height is 120 mm. The grip and closure controls were left
at their defaults. The grip openings measure 73 × 28 mm, both end slots
are 3 mm wide and the rounded front window measures 176 × 80 mm. The glue
flap is 25 mm wide. The bleed SVG carries a −3 mm translation on both axes.

The sheet label reads 684.5 × 315.51 mm. The crown reaches
y = −0.03678821817552391 and the lowest foot reaches y = 315.50852961085883.
The knife span is therefore **684.5 × 315.54531782903433 mm**. Translating
the masks, scores and bleed to the same cutting origin retains the complete
curve. The earlier Illustrator check in `cakeGablePacdora.test.ts` also
records 315.545 mm.

The previous fresh drawing differed from the independent editor samples
by up to 0.102027 mm on the cut and 0.318013 mm on bleed. The corrected
[generator](../../resources/js/lib/dieline/styles/cake-gable.ts) maps the
15 faces to the existing fold tree. Each handle now has an open notch
between two scores. The roof edge closes the cut. Saved designs without a measured preset, other dimensions, unmeasured
calipers and user-edited tooling keep the original generator.

[Regression tests](../../resources/js/lib/dieline/cake11229001Editor.test.ts)
check the six closed cuts separately, all 16 scores, the translated 3 mm
bleed and actual DXF after changing stock through the picker. With a
0.0005 mm independent chord sampler and a 0.02 mm matching tolerance, the
two-way maximum sampled errors rounded up are 0.002970 mm for cut,
0.000679 mm for crease and 0.001738 mm for bleed. Each face outline
differs by less than 0.003 mm from the editor samples.

The seven-stage local fold has a 1 mm gap between opposite grip planes.
A 501-position centre-plane sweep used 0.002 mm plane tolerance,
0.01 mm inside margin and the usual exemptions for end-lock contact. It
found no reported crossings or coincident closed layers after stacking.
A same-settings Pacdora animation and material views are still needed.

## Material checks

On 22 December 2026 the team selected the other 20 materials in the live editor at the same Manufacture size and default handle and closure settings. The local stock keys in the table correspond to the selected grades or flute labels. Numeric identifiers for the alternative materials were unavailable. The [replacement drawings](../../resources/js/lib/dieline/reference/cake-11229001-stocks.json) retain the visible cut, crease, bleed, panel masks and rounded editor labels. The original White 350 fixture remains separate.

| Stock | Caliper, mm | Knife width, mm | Knife height, mm | Crown y, mm | Bleed, mm |
| --- | ---: | ---: | ---: | ---: | ---: |
| art-200g | 0.2 | 684.5 | 315.50853 | 0 | 3 |
| art-350g | 0.32 | 684.5 | 315.50853 | 0 | 3 |
| art-custom | 0.2 | 684.5 | 315.50853 | 0 | 3 |
| corrugated-a | 5 | 683 | 315.692471 | -0.183941 | 5 |
| corrugated-b | 3 | 684 | 315.618894 | -0.110365 | 5 |
| corrugated-be | 4 | 684 | 315.655682 | -0.147153 | 5 |
| corrugated-c | 4 | 684 | 315.655682 | -0.147153 | 5 |
| corrugated-custom | 1.5 | 684 | 315.582106 | -0.073576 | 5 |
| corrugated-e | 1.5 | 684 | 315.582106 | -0.073576 | 5 |
| corrugated-f | 1.2 | 684 | 315.545318 | -0.036788 | 5 |
| corrugated-n | 1 | 684 | 315.545318 | -0.036788 | 5 |
| kraft-190g | 0.26 | 684.5 | 315.50853 | 0 | 3 |
| kraft-250g | 0.33 | 684.5 | 315.50853 | 0 | 3 |
| kraft-350g | 0.46 | 684.5 | 315.50853 | 0 | 3 |
| kraft-custom | 0.5 | 684.5 | 315.545318 | -0.036788 | 3 |
| white-210g | 0.27 | 684.5 | 315.50853 | 0 | 3 |
| white-250g | 0.35 | 684.5 | 315.50853 | 0 | 3 |
| white-300g | 0.42 | 684.5 | 315.50853 | 0 | 3 |
| white-350g | 0.5 | 684.5 | 315.545318 | -0.036788 | 3 |
| white-400g | 0.55 | 684.5 | 315.545318 | -0.036788 | 3 |
| white-custom | 0.5 | 684.5 | 315.545318 | -0.036788 | 3 |

The [material regression](../../resources/js/lib/dieline/cake11229001Stocks.test.ts) opens the fresh catalogue preset and changes material through the editor store. It checks caliper, layer counts and both directions of the DXF comparison for all 21 choices. The comparison uses an independent SVG sampler at 0.0005 mm chord error. It removes the bleed margin from both axes and aligns all layers once to the knife origin. The six cuts are checked individually to a 0.02 mm tolerance. A second export with bleed disabled retains the cuts and omits the bleed layer.

Maximum sampled errors were 0.003202 mm cut, 0.000679 mm crease and 0.002118 mm bleed. These results cover only the listed 2D configurations. Run `node_modules/.bin/vitest run --maxWorkers=1 cake11229001Stocks` to repeat the checks.
