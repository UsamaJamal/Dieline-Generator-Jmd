# Rigid drawer 362011

The local `rigid-drawer` product at baseline `448676c` has a 180 × 120 × 45 mm tray, with a 2 mm board, 16 mm turn-in, 1.5 mm clearance and the original ribbon option. The [product snapshot](../../resources/js/fixtures/dielines/catalogue-added-20261221.json) records these settings. The [Pacdora sleeve drawer](https://www.pacdora.com/dielines-detail/custom-dimensions-sleeve-drawer-box-dieline-362011) is template **362011**, gallery record 1666, material 48. The gallery label is “Boutique custom”. The live drawing uses a custom core thickness. The local wrap finishes have no individually identified Pacdora counterparts in this measurement.

## Identification

Commit `e57ba46` added the five-sheet rigid drawer and its [184.3 × 104.3 × 42.15 mm regression](../../resources/js/lib/dieline/rigid-extra.test.ts). On 21 December 2026 the 362011 editor opened at those exact Manufacture dimensions with a 2 mm core. In order, the reference pieces were a chamfered 268.6 × 188.6 mm drawer board with four scores, 365.1 × 285.1 mm tray paper, 179.3 × 99.3 mm floor liner, 255.45 × 316.9 mm sleeve board including a detached interlocking end, and 257.85 × 338.7 mm sleeve paper.

The old generator reproduced the four drawer-board folds, 185 × 105 mm paper floor, liner outline and liner bleed at that size. The board bridges and sleeve differed. The matching original dimensions, topology and measured landmarks identify the reference. The gallery default is only an identification check. The independent production comparisons below use the local product dimensions entered in the reference editor.

## Measurements

On 21 December 2026 the signed-in editor showed Manufacture dimensions of 180 × 120 × 45 mm with default flap settings. Each selected core produced five separate sheets. The [recorded SVG data](../../resources/js/lib/dieline/reference/rigid-362011-editor.json) preserves the absolute paths in sheet-local mm, the line endpoints for each score and the three print outlines. Identical consecutive close commands were collapsed and coordinates rounded to eight decimal places. The print paths have a 3 mm origin offset on each axis.

| Local board | Core, mm | Drawer board | Drawer wrap | Liner | Sleeve board | Sleeve wrap |
|---|---|---|---|---|---|---|
| greyboard-1-5 | 1.5 | 270 × 210 | 372.3 × 312.3 | 176 × 116 | 252.5 × 350 | 254.4 × 371.8 |
| greyboard-2 | 2 | 270 × 210 | 372.3 × 312.3 | 175 × 115 | 254 × 354 | 256.4 × 375.8 |
| greyboard-2-5 | 2.5 | 270 × 210 | 372.3 × 312.3 | 174 × 114 | 255.5 × 358 | 258.4 × 379.8 |
| greyboard-3 | 3 | 270 × 210 | 372.3 × 312.3 | 173 × 113 | 257 × 362 | 260.4 × 383.8 |

At 2 mm the old 180 × 120 × 45 mm drawing had a 371.3 × 311.3 mm tray wrap and a 252.9 × 349.8 mm sleeve board. Its largest sampled sleeve-board cut deviation was 4.8654 mm. The measured [drawer panels](../../resources/js/lib/dieline/styles/rigid-extra.ts) use 15 mm sleeve shoulders, 36 mm tooth pitch and 23 mm short-side slots. The [selection guard](../../resources/js/lib/dieline/styles/rigidDrawer362011.ts) restricts these measurements to the new factory preset at the four measured thicknesses. Unmarked saved designs and changes to dimensions or tooling retain their previous generator. The separate square drawer retains its 36201101 profile.

## Verification

The [regression tests](../../resources/js/lib/dieline/rigidDrawer362011.test.ts) independently parse the SVG paths and compare each piece against DXF using the same cut origin for all layers. All 20 cuts, 16 applicable crease layers and 12 applicable bleed layers passed in both directions within 0.02 mm. Maximum measured distances rounded upward to 0.000001 mm were 0.014347 mm, 0.000001 mm and 0.000058 mm respectively. The tolerance covers curve sampling and DXF decimal precision. Each core has 55 score segments across the five sheets. Neither board has a print margin and the liner has no scores.

The local combined DXF retains the total cut, score and print lengths from the separate exports. Switching among the eight locally available wrap finishes on each core preserves the board and all five drawings. The combined layout and finish colours remain local checks.

In the observed reference preview the sleeve stayed in place while the tray moved to the right, extending past the frame at half opening and leaving the frame at full opening. No pull was visible. The measured local assembly turns the entire box about its vertical axis to keep the end board opposite the opening. Open, half and closed checks cover rightward travel, a stationary sleeve, liner alignment and closed fit on all four cores. Exact camera framing, travel distance, material appearance, other sizes and physical fit remain unverified.

### Local tray motion

The raw fold tree used to send all four 5 mm paper tips through the tray walls. Each final crease now turns inward under the liner, matching the existing assembly. The change leaves the flat cutting data and saved settings intact. The [tray regression](../../resources/js/lib/three/rigidTrayReturns.test.ts) also covers the [square drawer 36201101](square-drawer-36201101.md) and the [magnetic tray 361011](core-361011-20261221.md), using their own catalogue dimensions and allowances.

On each of the four core thicknesses, the regression checks individual folded pieces for crossings. It checks the tips against the floor at open, halfway and closed positions. At 101 evenly spaced slider positions it tests the tray envelope against each sleeve plate or magnetic cover and its liners, including their displayed thickness. All 12 configurations passed these local checks. They do not establish visual parity or production clearance.
