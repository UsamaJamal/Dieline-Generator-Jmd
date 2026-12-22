# Seal End Carton 116011

The [Pacdora editor](https://www.pacdora.com/dielines-detail/custom-dimensions-tuck-end-box-variations-adhesive-bottom-dieline-116011) was measured on 2026-12-21. Local slug `seal-end` at baseline `448676c` uses the folding carton preset with 120 × 80 × 150 mm Manufacture dimensions. The initial material is custom white at 0.4 mm. No flap controls were edited.

The [normalized reference](../../resources/js/lib/dieline/reference/seal-end-116011-editor.json) records the editor's stock label as a local slug, the displayed caliper `t`, cut width and height labels `w` and `h`, blue cut geometry, score coordinates and the green bleed path. All units are millimetres. The path coordinates use the editor's downward Y axis and retain eight decimal places where needed. The green path's origin shifts by the observed `bleedMm` on both axes. Labels are used for comparison only.

The catalogue marker, stock, caliper, dimensions and unchanged geometry must all match the reference. Edited sizes, other calipers and older unmarked designs continue to use the previous generator. An explicit bleed adjustment keeps the measured cut and folds. The existing 120.6 × 60.6 × 160.6 mm White 350 g proof remains a separate case.

## Panel layout

The individual editor faces define the production cut and score geometry. The union of the 27 faces supplies the single closed contour, including the small reliefs at the dust flap roots. Each edge shared by two faces becomes one score. Twenty-six are 3D fold hinges. The other nine score the glue extension and the gussets. The measured aggregate cut and score list stay separate for testing. The bleed uses the measured print contour, independently resampled for the reference and candidate.

The paper grades close around 120 × 80 mm walls. The final side wall is 79.5 mm wide on each measured paper grade. The front seal extends 80 mm less one caliper. The rear seal extends 80 mm less two calipers. Both have 6 mm outer corners. Each dust flap extends 40 mm and has 8 mm corners. Its hinge relief is one caliper. The gable rise on the flat sheet is 56 mm. The ridge return spans 3 mm on paper. On corrugated stock the last side is 79 mm wide and the return measures four calipers.

## Verification

Run `npx vitest run sealEnd116011Editor.test.ts sealEndPacdora.test.ts`. The regression exercises material selection through the editor store and exports the local DXF. A separate SVG parser samples the measured reference with 0.0005 mm chord error. The comparator aligns both cut origins in millimetres and samples the cut, score and bleed layers in both directions. The 0.02 mm tolerance covers rounded coordinates and sampled curves. Production tooling tolerances require separate validation.

All 16 material choices and the two additional custom corrugated calipers passed. Among the 16 initial choices, maximum deviations were 0.002691 mm for cut, at most 0.000001 mm for scores, and 0.001406 mm for bleed. Open, halfway and closed transforms were finite. The closed ridge meets at the 40 mm centre line. The bottom layers close one caliper apart. A separate local sweep of 501 positions per profile found no panel crossings using the zero-thickness collision check. Matched-camera 3D appearance, surface finish and flute rendering against Pacdora remain unverified.

| Material | Caliper (mm) | Cut width × height (mm) | Bleed (mm) |
| --- | ---: | ---: | ---: |
| `art-200g` | 0.2 | 415.5 × 329 | 3 |
| `art-350g` | 0.32 | 415.5 × 329 | 3 |
| `art-custom` | 0.4 | 415.5 × 329 | 3 |
| `corrugated-custom` | 1 | 415 × 330 | 5 |
| `corrugated-custom` | 0.8 | 415 × 329.2 | 5 |
| `corrugated-custom` | 0.9 | 415 × 329.6 | 5 |
| `corrugated-f` | 1 | 415 × 330 | 5 |
| `corrugated-n` | 1 | 415 × 330 | 5 |
| `kraft-190g` | 0.26 | 415.5 × 329 | 3 |
| `kraft-250g` | 0.33 | 415.5 × 329 | 3 |
| `kraft-350g` | 0.46 | 415.5 × 329 | 3 |
| `kraft-custom` | 0.4 | 415.5 × 329 | 3 |
| `white-210g` | 0.27 | 415.5 × 329 | 3 |
| `white-250g` | 0.35 | 415.5 × 329 | 3 |
| `white-300g` | 0.42 | 415.5 × 329 | 3 |
| `white-350g` | 0.5 | 415.5 × 329 | 3 |
| `white-400g` | 0.55 | 415.5 × 329 | 3 |
| `white-custom` | 0.4 | 415.5 × 329 | 3 |
