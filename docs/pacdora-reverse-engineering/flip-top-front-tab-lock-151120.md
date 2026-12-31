# Flip Top Box with Front Tab Lock · Pacdora 151120

[Pacdora template 151120](https://www.pacdora.com/dielines-detail/flip-top-box-with-front-tab-lock-dieline-151120) corresponds to local `flip-top-box`, style `flip-top`, with the default flap settings and no optional features. The baseline commit was `448676c`. The 21 December 2026 comparison used Manufacture dimensions of 380 × 290 × 57 mm throughout.

## Evidence

The editor supplied the mode, selected material, thickness, dimension labels, cut and bleed paths, crease coordinates and 21 face outlines. The order of its labels is length, height, width, sheet height and sheet width. [Normalized measurements](../../resources/js/lib/dieline/reference/front-tab-151120-editor.json) retain the editor path coordinates to eight decimal places in millimetres. The bleed path includes a margin translation on both axes. The labels are checked separately from the paths.

| Editor stock | Local keys | Thickness in mm | Bleed in mm |
| --- | --- | --- | --- |
| White paperboard | white-210g, white-250g, white-300g, white-350g, white-400g | 0.27, 0.35, 0.42, 0.50, 0.55 | 3 |
| Kraft paperboard | kraft-190g, kraft-250g, kraft-350g | 0.26, 0.33, 0.46 | 3 |
| Art paper | art-200g, art-350g | 0.20, 0.32 | 3 |
| Custom paper | white-custom, kraft-custom, art-custom | 0.50 each | 3 |
| N-flute and F-flute | corrugated-n, corrugated-f | 1.00 each | 5 |
| Custom corrugated | corrugated-custom | 1.00, plus 0.90 and 0.80 | 5 |

Fresh designs start on white 350 g. N starts at 1 mm within its 0.8–1 mm range. F is fixed at 1 mm. Both have the same overall cut size and different corner radii. The custom 1 mm profile has its own relief and score endpoints. The [measured generator](../../resources/js/lib/dieline/styles/frontTab151120.ts) picks a profile by stock and caliper. The previous generator still handles designs without the catalogue marker and dimensions or calipers outside this evidence.

The live 31 December 2026 material menu showed the same 16 enabled stocks at 380 × 290 × 57 mm and at 750 × 100 × 25 mm in Manufacture mode. Kraft 120 g (0.14 mm) and the 15 flute grades from E through AAA were listed but disabled. At the resized setting, F-flute was fixed at 1 mm and the displayed sheet measured 802 × 276 mm. N and Custom Corrugated showed 0.8–1 mm ranges. Custom white and kraft showed 0.2–0.8 mm ranges, and Custom Art showed 0.2–0.5 mm with 0.2 mm selected when switched from another stock. These resized checks cover the picker and sheet labels.

## Results

The [editor regression test](../../resources/js/lib/dieline/frontTab151120Editor.test.ts) changes stock through the editor store and compares exported DXF geometry against the SVG using an independent parser. The two-way 0.02 mm sampling tolerance covers the curve tessellation and rounded export coordinates. Each of the 16 selector defaults and two additional custom corrugated thicknesses passed. Each sheet has one perimeter, two open receiver cuts, 26 crease runs and a closed bleed contour. Maximum deviations among the 16 default rows were 0.001832 mm for cut, 0.000459 mm for crease and 0.001088 mm for bleed.

The separate [0.8 mm custom corrugated reference DXF](../../resources/js/fixtures/dielines/flip-top-front-tab-lock-151120-380x290x57-custom-corrugated-0.8mm-reference.dxf) and local DXF both measure 495.60 × 751.80 mm. The sampled cut, crease and bleed errors were at most 0.001620, 0.000425 and 0.001220 mm respectively.

The 350 g white editor preview was observed flat at 0%, with the tray formed and lid upright at 50%, and closed at 100%. Local tests check the 21 face areas, a connected fold tree, finite transforms, the halfway lid position and the closed lid clearance of one board thickness at the front and sides. The six diagonal gussets travel with the side walls. Matched visual comparisons of the seams, materials, flute rendering and full folding motion for every stock remain unverified. No other box dimensions or intermediate calipers are certified by these results.

Run `node_modules/.bin/vitest run frontTab151120Editor flipTopFrontTabLock151120 snapLockPacdora` to repeat the layer, stock and closure checks.
