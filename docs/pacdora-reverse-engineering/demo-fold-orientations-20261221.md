# Closed panel orientations from 11 Pacdora demos

Measurements on 2026-12-21, local baseline `448676c` plus the working tree.
The [fixture](../../resources/js/fixtures/dielines/demo-fold-orientations-20261221.json)
records each preset slug, Pacdora demo URL, template ID, catalogue stock ID,
local stock, extrusion thickness, catalogue inputs, sheet bounds and named mesh
normal. See the `docs/pacdora-catalogue*.csv` rows for model IDs and product URLs.

Public demos supply a single scene pose. The source does not identify the
editor size mode or independently confirm the grade. Catalogue ID 103 is
White 350 gsm (`white-350g`, 0.50 mm) and ID 5 is E flute
(`corrugated-e`, 1.50 mm). Each demo extrusion depth agrees with the
corresponding preset. Inputs are in mm, using the catalogue defaults with the
same local interpretation as a fresh selection. A zero polygon width means
the app reuses the length. Templates 156216 and 121082 have no demo URLs in
the available catalogue rows and remain unverified here.

## Results

Counts exclude the 13 root frames. Of 240 independent moving mesh normals,
239 differ by less than 0.8° and one has a larger discrepancy. These are
checks of panel direction only. They do not verify panel positions,
collision clearance, animation, print surfaces, flat paths, bleed or other stocks.

| Source | Stock ID | Within 0.8° / moving meshes | Largest error | Outstanding issues |
| --- | ---: | ---: | ---: | --- |
| [100242](https://cloud.pacdora.com/demoProject/100242.json) | 103 | 18/18 | <0.00001° | Measured window preset only |
| [102010](https://cloud.pacdora.com/demoProject/102010.json) | 103 | 12/12 | <0.8° | Static pose only |
| [105014](https://cloud.pacdora.com/demoProject/105014.json) | 103 | 16/16 | <0.8° | Static pose only |
| [109020](https://cloud.pacdora.com/demoProject/109020.json) | 5 | 12/12 | 0.78° | Arc outline extents differ by up to 4.5 mm |
| [112700](https://cloud.pacdora.com/demoProject/112700.json) | 103 | 18/18 | <0.8° | Demo dust extent differs by 47 mm |
| [113010](https://cloud.pacdora.com/demoProject/113010.json) | 103 | 23/24 | 44.4° | HL bends 89.8° relative to H in demo, inconsistent with a regular octagon seam |
| [151070](https://cloud.pacdora.com/demoProject/151070.json) | 5 | 14/14 | <0.8° | Flat extents differ |
| [152020](https://cloud.pacdora.com/demoProject/152020.json) | 103 | 12/12 | <0.8° | Flat extents differ |
| [152210](https://cloud.pacdora.com/demoProject/152210.json) | 103 | 18/18 | 0.58° | Static pose only |
| [160160](https://cloud.pacdora.com/demoProject/160160.json) | 5 | 48/48 | 0.4° | Lid and base compared independently |
| [161080](https://cloud.pacdora.com/demoProject/161080.json) | 103 | 48/48 | 0.4° | Lid and base compared independently. Local blank is 0.50 mm wider |

For 100242, the 120.6 × 120.6 × 301.1 window/double-tray drawing
matches the 497.9 × 537.5 mm demo sheet and all 19 flat panel bounds.
The two top pins previously stopped at 90° and now fold to 179.8°.
The two diagonal hook bends use −1.8°. The other measured rotations
also come from the child matrix relative to its local parent role.
Only the existing 0.50 mm reference branch in `styles/windowReference.ts`
uses these angles. Its flat contours, fold segments and saved inputs are unchanged.

On 151070 and 152020 the demo FL1 and FR1 normals face down. The measured
presets now fold those flaps 90° under the lid. On 151070 the two front wings
also close at 90°. All 17 fresh grade checks place them between the front walls
and keep the side flaps inside the base footprint. The legacy drawings retain
their original returns. The public demo flat extents differ by up to 7 mm and
2 mm respectively, so these comparisons establish directions only. The same
motion on other grades is a local fit check. The measured 102010 and 105014
profiles close the top dust flaps at 90° to remove the previous 2° overfold.

## Glue seams and linked tabs

The signed-in [105014](auto-lock-105014.md) and
[112700 and 113010](polygon-112700-113010.md) measurements use Manufacture
mode with default flaps. Use the 120.6 × 60.6 × 161.6 mm auto-lock carton and
120.6 mm polygon sides with 161.6 mm height. Only freshly selected White 350
presets at 0.50 mm and the corresponding demo dimensions use the measured
bends. Existing unmarked designs and custom stock at 0.50 mm keep the old angles.

- For 105014, HBR and FBR tilt −1.8° relative to the long bottom flaps at
  closure. The tilt ramps in over the last 20° of the linked flap motion.
  The public closed normals now differ by less than 0.013° on each tab.
- For 112700, the 16 mm HL flap closes at 62.415769° relative to its parent,
  replacing the earlier 60.4°. Its normal differs by less than 0.00001°.
- For 113010, applying the public 89.8° HL bend to the local 16 mm flap puts
  the tip 11.274 mm from the last wall plane. The retained 45.4° bend gives
  0.112 mm. These are perpendicular distances in the local hinge model
  before extrusion or layer offsets. The 44.4° difference remains unresolved.

[poseSeams.test.ts](../../resources/js/lib/dieline/poseSeams.test.ts)
checks these distances and the effect of each adjusted angle. At 0%, 50%
and 100% progress both hinge endpoints follow their parent. The hexagon
seams have already seated halfway, while the auto-lock adjustment appears
later. Restoring only the old bend fields reproduces the whole unmarked
drawing, including panel paths, cuts, creases and bleed. These are local
regression checks. Only the final panel directions have a public reference.

## Reproducing the comparison

1. Read each source JSON's `scene.object` tree. Accumulate each local
   column-major 4 × 4 transform from parent to child. Strip translation
   and uniform scale from each rotation. Match nonzero-depth extruded
   meshes to the local face roles by flat contour bounds and panel order.
   The fixture stores the accepted mapping by mesh name. The local 102010
   FB and 105014 FB/HB each split a source role into two panels, both
   checked against that role and counted only once.
2. For each independently folded piece use the anchor named in the fixture.
   Apply the transpose of its rotation to the third column of the mesh's
   accumulated rotation. Convert the resulting `(x, y, z)` to local
   `(-x, z, y)` and round to eight decimals.
3. Run `nice -n 18 env GOMAXPROCS=1 node_modules/.bin/vitest run --maxWorkers=1 resources/js/lib/dieline/{demoFoldOrientations,windowReference,hexagon112730Pose,poseSeams}.test.ts`.
   The test transforms +Y by the local closed panel matrix and compares
   the angle to the independent normal. A separate ceiling for 113010 HL
   records the unresolved discrepancy. Open and halfway poses have local
   checks only.

## Separate 112730 hexagonal variation comparison

A follow-up on 2026-12-21 compared
[112730](https://www.pacdora.com/dielines-detail/custom-dimensions-tuck-end-box-variations-hexagon-dieline-112730)
to the [public scene](https://cloud.pacdora.com/demoProject/112730.json)
for `custom-dimensions-tuck-end-hexagon`. Local baseline 448676c.
This is separate from the 11 demo poses above. Catalogue stock 103,
White 350, agrees with the 0.50 mm extrusion depth. Mode and exact grade
are unconfirmed in the demo itself. The local width control denotes
height for this preset. The source 60.6 mm side and 161.6 mm height
give a 376.1 × 371.524558 mm sheet with the standard six sides and
perforated hexagon lid. The app rounds to 376.1 × 371.525 mm.

In `hexagon-112730-pose-20261221.json`, the 19 mesh normals use the
same convention described above, with F as the reference frame.
`hexagon112730Pose.test.ts` verifies all 18 moving faces within 1°.
The 13 mm HL glue flap closes at 62.836216° with a normal within 0.00001°
of the public scene. This applies when the measured side and height are
entered on the fresh variation preset with White 350 selected. The
catalogue's 61 mm side, 160 mm height and original stock remain unchanged.
The stock switch, full contour, perforations, bleed and animated pose do
not have paired evidence in this check.
