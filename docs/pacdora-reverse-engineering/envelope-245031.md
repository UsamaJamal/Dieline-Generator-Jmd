# Envelope 245031

The [245031 template](https://www.pacdora.com/dielines-detail/custom-dimensions-envelopes-dieline-245031) maps to the local `envelope` slug and style. Baseline `448676c`. Measurements examined 2026-12-21.

The public metadata gives a 180.2 × 110.2 mm face, zero height and Art Paper (ID 40). A local placeholder depth of 20 mm allows validation of this flat construction and is excluded from geometry. The [public demo model](https://cloud.pacdora.com/demoProject/245031.json) has 0.2 mm extrusions. Its metadata gives no paper weight. The saved comparison sheet identifies Manufacture dimensions and a 220.20 × 265.19 mm net for these four settings.

| Stock in saved notes | Caliper in mm | Evidence |
| --- | ---: | --- |
| Custom, family unspecified | 0.20 | Sheet size and unchanged geometry across stock changes |
| Custom, family unspecified | 0.30 | Same |
| Custom, family unspecified | 0.40 | Same |
| Kraft 190 gsm (`kraft-190g`) | 0.26 | Same, with caliper from the recorded stock menu |

## How the dimensions were obtained

The normalized measurements are in `styles/envelope245031.ts`. They use the demo's unrotated planar extrusion profiles. The face runs from x=20 to 200.2 and y=54.780324883577066 to 164.98032488357705 mm. The two 20 mm side flaps have quadratic corners. The back starts with a 1 mm inset over 5 mm, runs 100.2 mm from the face crease, and has asymmetric bottom rounds. The adjoining back meshes share an internal edge, which is omitted from the cut outline.

The model reports totalY=265.18032488357704 mm. Its seal arc has radius 5 mm and centre y=4.990613119879625 mm, so the top cut actually reaches y=−0.009386880120375 mm. Subtracting that extremum gives 265.1897117636974 mm. The raw panel test checks this before normalization. The four face scores are checked at the local path writer's 0.001 mm precision. The sheet-size checks use the 0.01 mm precision of the separately recorded live labels. The derived sheet size agrees with those labels.

## Scope and limits

The measured profile uses the new catalogue standard-flaps marker, exact face size, no window and default flap settings. A change to one flap leaves the other default outlines in place. Saved envelopes without the marker and windowed envelopes retain proportional geometry. A resized new envelope follows Pacdora's own sizes since 2026-12-30 (range-check.md, "Custom size"). A reset restores the standard settings. The local tests exercise three custom thicknesses through the Art custom picker and Kraft 190, exported DXF stability, flap overrides, and finite transforms at 0%, 50% and 100% fold.

The demo does not expose a locking slit among its planar outlines or holes. The saved sheet mentions a 1.95 mm slit correction for a separate cloud candidate but gives no source endpoints for it.

## Signed-in editor measurements on 21 December 2026

The [ten measured options](../../resources/js/lib/dieline/reference/paper-editor-20261221.json) show an open half ellipse with endpoints (102.6, 220.4) and (117.6, 220.4) and radii 7.5 and 5 mm in the editor. The 3 mm print path uses a separate (−3, −3) shift. The seal crown supplies a common top origin for the panels, knife, four scores and bleed. Only the 180.2 × 110.2 mm standard face with the recorded calipers uses this profile. The local depth of 20 mm is an unused placeholder. Unmarked saved designs retain the earlier calculation.

The [overlay suite](../../resources/js/lib/dieline/paperEditorOverlay.test.ts) passed all ten selections at a bidirectional 0.02 mm tolerance. Each custom family was sampled at 0.2 mm. The evidence compares visible SVG measurements to local DXF output. Physical closure, visual 3D parity and other custom values remain unverified.
