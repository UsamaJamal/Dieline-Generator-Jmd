# One-piece insert divider 311050

The [signed-in editor](https://www.pacdora.com/dielines-detail/custom-dimensions-inserts-dividers-one-piece-dieline-311050) and the local `custom-dimensions-inserts-dividers-one-piece` catalogue entry were compared on 21 December 2026 at base commit `448676c`. The catalogue records model 1380 and E-flute stock ID 5. The editor opened in Manufacture mode at 52 × 32 × 41 mm with no additional flap options.

## Stock and sheet

E-flute at 1.5 mm is the initial drawing, although E is disabled in the material dropdown. The selected names and thickness fields showed N and custom corrugated at 1 mm with an adjustable range of 0.8–1 mm. F is fixed at 1 mm. The [catalogue gate](../../resources/js/lib/dieline/styles/insertDivider311050.ts) scopes these settings to the new 311050 preset. Saved designs without the marker and other dimensions keep their previous behaviour.

Custom white paperboard, kraft paperboard and art paper opened at 0.5 mm. The printed margin remained 5 mm after switching from E to 210 gsm white paperboard. The signed-in stock captures identify each selected material by its displayed grade and measured caliper. Numeric IDs for the alternate grades were unavailable in the captured editor fields.

The [fixture](../../resources/js/lib/dieline/reference/insert-divider-311050-editor.json) records the selected calipers and the observed bleed translations. Identical knife, face and score paths are stored once after comparison across the individual readings. The editor's 136 × 114 mm rectangle measures twice the length plus the width by twice the height plus the width. The central opening is 32 × 32 mm. The green 5 mm margin extends beyond the outside edges only.

The [test](../../resources/js/lib/dieline/insert311050Editor.test.ts) independently samples the editor SVG and compares each layer with the local DXF at 0.02 mm. The additional 0.9 mm custom corrugated setting is also checked against the [native DXF](../../resources/js/fixtures/dielines/insert-divider-311050-52x32x41-custom-corrugated-0.9mm-reference.dxf).

## Folding

The eight panels are a closed loop. The local fold tree represents seven hinges, with the eighth score joining the lower top to the upper far wall. In the old preview those two faces could separate by 139.7 mm during the swing and still meet in the closed test. The [new sequence](../../resources/js/lib/dieline/styles/insert-divider.ts) turns the paired ends and far walls together before raising the rows. That keeps the top parallel to the floor and both endpoints of the final seam attached. The flat layout and final wall heights remain unchanged.

The [edge renderer](../../resources/js/lib/three/edgeExposure.ts) treats the closing seam as continuous board on both faces. This keeps the corrugated core hidden along the eighth fold while preserving exposed cuts around the outside and the opening.

## Verification

The 16 selectable grades and the initial E-flute drawing passed the comparison. The largest sampled differences from the editor SVG were 0 mm for the two cut contours, at most 0.000001 mm for the scores and 0 mm for the bleed. All eight panel outlines passed at 0.02 mm. The additional 0.9 mm custom corrugated setting passed against both the SVG and the native DXF.

Local checks at 201 fold positions found no panel crossings. All eight hinges held both endpoints together within 0.000001 mm. The local edge test classified both sides of all eight scores as joined and all 16 cut segments as eligible for exposed edges. The four focused test files passed 41 tests, including changing from 350 gsm art paper to custom stock and reopening older unmarked settings. Matched-camera reference images were unavailable, so rendered appearance and animation timing remain unverified. Physical fit also remains unverified.
