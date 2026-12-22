# Flip-top DXF export comparisons

Local baseline `448676c`, 21 December 2026. The exact source URLs and catalogue identifiers are in [the register](../pacdora-catalogue-2026-12-21.csv). The [regression test](../../resources/js/lib/dieline/flipTopDxfLayers.test.ts) names the original DXF files in the project. Inputs are Manufacture mm with standard flaps. The archives have 5 mm bleed, measured on all four sides. White 350 in the current Lock and Easy editors has 3 mm by default, so the comparison explicitly selects 5 mm. E uses 5 mm by default.

| Template and slug | Size | Stock | Maximum cut error | Maximum crease error | Maximum bleed error |
| --- | --- | --- | ---: | ---: | ---: |
| 151070 custom-dimensions-flip-top-flip-covers | 302 × 205.5 × 52 | corrugated-e, 1.5 mm, ID 5 | 0.00537 | <0.000001 | 0.00159 |
| 152020 lock-flip-top-152020 | 151.6 × 100.6 × 60.6 | white-350g, 0.5 mm, ID 103 | 0.00522 | <0.000001 | 0.00176 |
| 152210 easy-flip-top-box | 100.6 × 150.6 × 101.1 | white-350g, 0.5 mm, ID 103 | 0.01063 | 0.00034 | 0.00279 |

Coordinates are millimetres, X right and Y down from the cut origin. To reproduce the bleed data, join the DXF bleeds layer lines and quadratic splines by coincident endpoints within 0.001 mm. Apply (X − 30, top − Y) using 658, 411.9 and 414.8 respectively for top. Each JSON begins with a start point then uses pairs for line endpoints and four numbers for control and endpoint coordinates. The renderer samples each quadratic with 32 chords. The 152020 left front score includes a short return cut drawn twice in the original and once locally. The measured shoulder polygons use finer arc samples.

The bidirectional sample test uses the repository DXF writer and comparator at 0.02 mm, allowing for chord sampling and coordinate rounding. The normalized curves derive from these same files, so this verifies export fidelity. It cannot verify other dimensions, 3 mm print contours, 3D fit, physical tooling or material rendering. Default editor measurements and the public demo orientations are separate evidence.
