# Abdullah: five Pacdora boxes — measured handover

This report separates a matching **overall sheet** from a matching
**die**. Pacdora FREE downloads and screen Info were used; no Pacdora
application code, premium feature, 3D work, commit, push, seeder or
`migrate:fresh` was used. Flap details were limited to basic defaults.
The browser permission was subsequently enabled. A fresh in-app browser
session reached all five public templates. Pacdora 150011's stock picker,
Info panel and E-flute thickness endpoints were measured, as were E-flute
thickness points on Sweet Box, the white custom range ends on Jar and
chipboard range ends on Magnetic. The previous saved design URL showed
“You don't have access to this design” after Pacdora enforced its
two-device limit; the public 150011 template was accessible. The other
four boxes still need complete material, size-boundary and die sweeps.

| Box | Pacdora material / thickness / entered size | Pacdora design | Local design | Status and fix | Not checked / mismatch |
| --- | --- | --- | --- | --- | --- |
| FEFCO 0217 · 112310 | E-flute 1.5 mm; 302 × 152 × 182 mm | 952 × 439 mm | 952 × 439 mm | Default E 1.5 CUT/FOLD/BLEED DXF samples match at 0.02 mm. E 2 and two 320 × 180 × 200 mm E exports also match. Captured thickness Info map at the default size was added. | Inner/Outer mode die geometry; t1.3/1.4 and other unrecorded calipers; 20+ custom sizes; other materials' DXF exports; PDF/file sizes. |
| Sweet Box · 15001002 | E-flute 1.5 mm; 315 × 202 × 80 mm | 648 × 644 mm | 648 × 644 mm | Corrected panel split, tab, corner relief and 19°/20° lid cuts. Default CUT/FOLD sampled match (≤0.013 mm). B 3 mm is 657 × 644 on both. Ten double-wall grades click-proven greyed. | **E 1.6 mismatch:** Pacdora 649 × 644.1, local 648 × 644. **E 2 mismatch:** Pacdora 651 × 644, local 648 × 644. BLEED differs up to 0.22 mm. Nondefault die coordinates, 20+ sizes and AI/PDF/SVG/file sizes are not checked. Pacdora shows Manufacture mode only. |
| Flip Top Magnetic · 361011 | Rigid chipboard 2 mm; 184 × 104 × 42.15 mm | Six separate pieces; no combined design extent | Six separate pieces | Default Manufacture/Inner/Outer Info and 0.5–4 mm input range are recorded; there is no material picker. Live 0.5/4 mm Inner/Outer Info was read; corrected local outer length at t4 from 190.3 to 192.3 mm. | Six-piece coordinate export comparison at all calipers; 20+ sizes, free export limits/file sizes. No material menu exists for greyed click proof. |
| FEFCO 0427 · 150011 | E-flute 1.5 mm; 315 × 202 × 62 mm | 590 × 576 mm | 590 × 576 mm | Corrected panel split, corner inset, asymmetric tabs and lid dust taper. Default CUT/FOLD sampled match (≤0.013 mm). Custom kraft/art were enabled after live clicks; E t1.1/1.6/2 inner/outer offsets recorded. | BLEED differs up to 0.185 mm; E t1.6 local sheet is 0.1 × 1 mm smaller and t2 is 1 mm shorter. Nondefault DXF was not downloaded at the crown-marked export step. 20+ sizes and other modes/material calipers remain unchecked. |
| Square Cosmetics Jar · 10001038 | White 350 g 0.5 mm; 50 × 50 × 45 mm | 212.5 × 166 mm | 212.5 × 166 mm | FREE DXF CUT/FOLD sampled coordinates match within 0.02 mm after hinge, dust gap and relief fixes. Three size-mode Info readings and entered-size behavior recorded. Custom white 0.2/0.8 mm Inner/Outer and sheet Info recorded and size mode values updated. | BLEED differs up to 0.029 mm; other material/caliper die exports, 20+ sizes, AI/PDF/SVG/file sizes and all greyed clicks. |

The material defaults and available ranges for FEFCO 0217, Sweet,
0427 and Jar are detailed in their individual reference notes and
tests. Enabled/greyed lists are only verified where those notes cite a
live selection or click. Thickness changes to an uncaptured caliper
fall back to local parametric geometry and must not be reported as
Pacdora exact. In particular, matching dimensions at one caliper do
not prove the next thickness step has the same cut or crease.

## Size and thickness boundary status

The local editor and `validateParams` currently apply a generic
20–1200 mm range to each length, width and depth field on these five
boxes. The accepted Pacdora minimum and maximum **per box, per enabled
material, and per size mode have not been read**; neither has a
side-to-side limit at those boundaries. A separate user-supplied
handover says that *some other templates* allow a 2000 mm inside size,
which is a reason to test the five, not evidence that any of their
limits are 2000 mm. An exploratory 0 mm length entry on 150011 at E
t2 changed both length and height to 26 mm, showed a printing-error
warning, and switched to white 350 g. This does **not** establish the
E-flute minimum. The template was restored to 315 × 202 × 62, E 1.5.
No guessed limit was entered into code.

Likewise, a local stock's allowed thickness range in `materials.ts`
only proves what our editor accepts. For every enabled stock, the
Pacdora min/max thickness, sheet size after each step, CUT/FOLD/BLEED
coordinates at the two ends and at an interior step need a settled
live read. Earlier default-caliper readings in the per-box notes are
not a substitute for that sweep. The user requested 6–10 seconds
after each stock/greyed click and 8 seconds after each size-mode
change; those waits still apply when the browser gate permits access.

The fixture regression in
`resources/js/lib/dieline/pacdoraExportParity.test.ts` asserts the
downloaded default sheet sizes and sampled CUT/FOLD matches for
Sweet, 0427 and Jar. BLEED remains mismatched on all three. The
coordinate differences are visible using
`scripts/compare-dieline-dxf.mjs` with the three FREE DXFs in
`resources/js/fixtures/dielines/`.

## Latest focused test result

Jar custom white 0.2/0.8 mm Info-mode and displayed sheet readings pass their focused regression. Magnetic 0.5/2/4 mm mode readings pass. Sweet E 1.6/2 mm sheet regression fails by the measured values above. FEFCO 0427 E t1.6/2 mm sheet regression also fails by the measured values above. These failures are retained as visible evidence of unfinished parity; they are not a 100% match claim.
