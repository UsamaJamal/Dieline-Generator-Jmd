# Three additional closed poses, 21 December 2026

The baseline is `448676c`. The [original catalogue](../pacdora-catalogue-2026-12-21.csv) and [additional catalogue](../pacdora-catalogue-added-2026-12-21.csv) supply the product URLs, template and stock identifiers. All units below are mm. The public demo JSON files identify the extrusion thickness and flat wall dimensions. Stock names come from catalogue defaults. The public poses do not label the size mode.

| Template | Local slug | Default stock | Demo walls | Demo sheet | Moving panel directions within 0.8° |
|---|---|---|---|---|---|
| [150010](https://cloud.pacdora.com/demoProject/150010.json) | mailer-box | E, ID 5, 1.5 | 315 × 202 × 62 | 576 × 590 | 18 of 18 |
| [102610](https://cloud.pacdora.com/demoProject/102610.json) | gift-tuck-end-box | White 350 gsm, ID 103, 0.5 | 120.6 × 60.6 × 161.6 | 377.9 × 310.3 | 12 of 12 |
| [201010](https://cloud.pacdora.com/demoProject/201010.json) | half-slotted | B, ID 3, 3 | 434 × 214 × 274 | 1340 × 381 | 8 of 8 |

The [normal fixture](../../resources/js/fixtures/dielines/demo-fold-mailer-tuck-slotted-20261221.json) uses the [same pose method](demo-fold-orientations-20261221.md). Accumulate the 3 × 3 rotations of the scene hierarchy in parent-to-child order and normalize the columns. Select the extruded meshes by name and corresponding flat wall role. Express each local z axis in the anchor's frame, H on 150010 and F on the other two. Map the components from (x, y, z) to (−x, z, y). The 0.8° threshold measures direction agreement with slightly underfolded demo angles. It does not certify closure fit or clearance.

The [panel outlines](../../resources/js/lib/dieline/reference/demo-panels-102610-201010.json) preserve the planar line endpoints and quadratic control points of the demo solids, rounded to seven decimals. Shared edges supply the hinge endpoints. The generator resamples curves for its panel polygons. These are comparisons to public demonstration meshes. The folds and print bleed have no independent 2D export here. A pass does not establish press tolerances, stock appearance, other calipers or animated motion.

## Reproduction and limits

- 150010 uses the existing E Manufacture proof. The public sheet bounds and closed panel orientations agree. The 3D editor base starts at y = 326, while the demo base starts at 327.5. The existing [archived vectors](mailer-150010-archive.md) retain precedence for the 2D drawing.
- 102610 has a 16 mm glue flap, 15 mm tucks and a 60.1 mm last wall. Its four dust flaps turned 92° locally. The demo's closed orientation supports 89.8°. This correction applies to freshly marked White 350 profiles at both the original and observed sizes with matching flap settings. The original 120 × 60 × 160 mm preset keeps its 15.5 mm glue and 14.5 mm tuck. Only the recorded demo size and 16/15 mm flap settings use the observed outlines.
- 201010 in the public sample has 434 mm front and rear walls. The side creases stand 272 mm from the open rim and the long wall creases stand 274 mm from it. The earlier 108/110 mm flaps made the sample 1 mm tall. At the recorded dimensions only, 107/109 mm flaps terminate at 381 mm. The 300 × 200 × 150 mm catalogue preset has a [separate comparison for all 18 stock selections](half-slotted-201010.md).

The latter two local preset sizes differ from the samples so they cannot count as extra sheet matches in the default sweep. Unmarked designs, other materials including custom boards at identical calipers, changed sizes and additional flap edits keep their generators. Run `nice -n 18 env GOMAXPROCS=1 node_modules/.bin/vitest run --maxWorkers=1 demoMailerTuckSlotted.test mailer150010Archive.test straightTuck102600.test` for the checks.
