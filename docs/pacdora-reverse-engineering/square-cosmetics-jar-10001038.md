# Square Cosmetics Jar Box — Pacdora 10001038

## Custom white thickness endpoints, live 2026-12-28

With entered Manufacture 50 × 50 × 45 mm, Custom white paperboard is selectable with a 0.2–0.8 mm range. After each edit settled for eight seconds, Pacdora Info showed:

| Thickness | Inner | Outer | Design area | Cut | Crease |
| --- | --- | --- | --- | --- | --- |
| 0.2 mm | 49.8 × 49.8 × 44.8 | 50.2 × 50.2 × 45.6 | 212.5 × 166.4 | 925.93 | 554.7 |
| 0.8 mm | 49 × 49 × 43.2 | 50.6 × 50.6 × 46.4 | 212 × 166.2 | 925.09 | 546.41 |

The size mode function now uses these measured endpoint triples. Nondefault die coordinates and downloaded exports are **not checked**. The crown-marked download step was not used. The older unqualified extrapolation notes below do not override these readings.

## Fresh default and mode capture, 2026-12-28

Pacdora Info at white 350 g, t0.5, entered Manufacture 50 × 50 × 45 mm: inner 49.4 × 49.4 × 43.9, outer 50.4 × 50.4 × 45.9, design 212.5 × 166, cut 926.59, crease 550.4 mm. This corrects the older 49/50.5 figures below. After an 8-second mode wait, entered Inner 50 × 50 × 45 gave Manufacture 50.6 × 50.6 × 46.1, outer 51 × 51 × 47, design 214.9 × 168.3, cut 935.99, crease 559.6. Entered Outer 50 × 50 × 45 gave Manufacture 49.6 × 49.6 × 44.1, inner 49 × 49 × 43, design 210.9 × 164.3, cut 912.81, crease 543.6. The entered fields and arrows remained 50 × 50 × 45.

Local size readings and default-board mode sheet interpretation were updated. Exact cut/crease coordinate and length parity in those modes, other board thicknesses, exports, and 20+ sizes remain **not checked**. Older notes below describe the previous implementation and are superseded where they conflict with this capture.

Local slug: `square-cosmetics-jar-box` · style `reverse-tuck` + `options.cosmeticsJar`
Pacdora: https://www.pacdora.com/dielines-detail/square-cosmetics-jar-box-dieline-10001038

## Observed on Pacdora (live inspection 2026-12-24)

- Manufacture dimensions 50 x 50 x 45 mm, default material 350 g white
  paperboard, 0.5 mm, bleed 3 mm.
- Overall arrows 212.5 x 166 mm on that board (screenshot, arrows outside
  the bleed outline); inner 49 x 49 x 44 mm, outer 50.5 x 50.5 x 45.5 mm.
  An earlier 212.5 x 163 read was wrong: 166 is the cut height, not
  bleed-inclusive — the 3 mm bleed runs past both tuck tips (166 + 6 high)
  and past the last wall (union 215.5 wide), so it cannot add exactly
  3 mm of height and no width. Inner arrows on Pacdora: 50 mm horizontal
  on the second panel from the left (back), 50 mm and 45 mm vertical.
- E-flute (1.5 mm, range 1.1-1.5) design size 212 x 165.5 mm, inner
  48 x 48 x 41.5 mm, outer 51 x 51 x 47.5 mm, bleed 5 mm (Manufacture
  size unchanged).
- Corrugated enabled: N, F, E and custom (0.8-1.5 mm) only; B and thicker
  disabled. 120 g kraft disabled.
- Local sheet before this fix was 213 x 166.5 mm.

## Fix applied (2026-12-24, code only — tests not run, no PC shell)

- Generator (`styles/tuck.ts`): `cosmeticsJar` now follows the board like the
  other measured reverse tucks — last side wall trimmed 0.5 mm on paper /
  1 mm on corrugated, lid crease raise and lock drop move with caliper, and
  the body is depth minus raise. That gives the width directly:
  glue 13 + 50 + 50 + 50 + 49.5 = 212.5 (white), 212 on E-flute.
- Tuck default (`flaps.ts`): a fixed 11 mm at every caliper, which is what
  both measured heights need (166 white: 44.5 body + 2 x (0.5 raise + 50 lid
  + 10.25 tuck reach); 165.5 E-flute with the 1.5 mm raise/drop). That
  matches the other measured reverse tucks, whose tuck length does not move
  with the board. Other calipers and the individual flap values behind them
  were not read on Pacdora.
- Inner arrows (`dielineAnnotations.ts` `pickBasicDimensions`): a
  `cosmeticsJar` case — 50 mm horizontal across the back (second panel from
  the left) near its top, 50 mm vertical down the top lid above it, 45 mm
  vertical down the front. The generic pick put both 50 mm horizontals on
  the top/bottom lids (length = width degeneracy) with 45 mm on the back.
  Overall arrows and the SHEET card now read 212.5 x 166 from the cut
  geometry itself; no editor-height/bleed label override is used.
- Inner/outer (`size.ts` `cosmeticsJarSizeModes`): anchored to both reads
  above (0.5 mm white and 1.5 mm E-flute). The offsets are not a plain
  caliper multiple, so between the reads they are interpolated linearly,
  below 0.5 mm the white rule (inner two calipers under, outer one over)
  is kept, and above 1.5 mm the E-flute offsets are held. Other calipers
  were not checked on Pacdora.
- Bleed (`flaps.ts`): 3 mm on paperboard, 5 mm above 0.8 mm board
  (corrugated). Exactly 0.8 mm was not checked and keeps 3. The generator
  (`styles/tuck.ts`) now passes that bleed into the result even when no
  flap bleed is set — before, E-flute drew/exported the 3 mm fallback
  while Flap Details showed 5. SVG slug now reads Manufacture, not Inside.
- Stock (`boxStock.ts`): `cosmeticsJar` is scoped to N/F/E flutes, so B,
  C, BE, A and the double-wall grades show disabled and 120 g kraft stays
  disabled; `boxMaxThickness` caps the template at 1.5 mm, which clamps
  the E-flute range to 1.1-1.5 and custom corrugated to 0.8-1.5 in
  `thicknessRange`.
- Editor label: `isManufactureTemplate` now returns true for
  `cosmeticsJar`, so Basics reads "Manufacture dimensions" instead of
  "Inside size". SHEET card already had the precise route and now shows
  212.5 x 166 at default, 212 x 165.5 on E-flute.
- Registration (already present, verified in code): seeder entry and
  migration `2026_12_23_230000_add_square_cosmetics_jar_box.php`
  (`firstOrCreate`, 50 x 50 x 45, 0.5 mm, folding, `cosmeticsJar: true`),
  `catalogueMeasurement` default board `white-350g` for the exact preset
  (does not mark it measured), category `gift`, and `cosmeticsJar` in
  `Product::STYLE_OPTIONS['reverse-tuck']`.
- Tests (`cosmeticsJar.test.ts`): default sheet 212.5 x 166, overall and
  inner arrow specs, E-flute
  212 x 165.5, inner/outer/manufacture values on both boards, bleed 3 vs
  5, cut/crease/bleed paths changing with thickness, custom size
  60 x 40 x 30 recalculation, flap defaults inside min/max, N/F/E/custom
  on with B-and-thicker and 120 g kraft greyed, E and custom corrugated
  ranges, SVG/DXF/PDF export smoke checks. Written, not run.

## Not checked — do not call this matched

- Cut/crease/bleed geometry against Pacdora: no .ai/DXF reference file, so
  only the two design sizes, inner/outer and bleed above are Pacdora reads.
  Flap-by-flap values (glue, lock, dust features) remain the earlier
  reference values, with only the tuck length adjusted to fit the heights.
- Every other material (white/kraft/art grades beyond 350 g white and
  disabled 120 g kraft, N/F flutes): which are greyed, their
  thickness/custom ranges, bleed, inner/outer and how the sheet changes
  with board: not checked. The editor still applies the generic family
  rules there (e.g. custom white 0.2-0.8 mm); those are not 10001038
  measurements. Inner/outer between 0.5 and 1.5 mm is interpolated.
- Inside/Outside size-mode switching on Pacdora for this template: not
  checked. The editor now has a Manufacture/Inner/Outer selector
  (`cosmeticsJarSizeMode`, stored dimensions stay Manufacture, shown
  numbers offset by `cosmeticsJarSizeModes` like the 128020 drawer);
  whether Pacdora's own switching behaves the same was not read.
- Missing picture `public/images/boxes/square-cosmetics-jar-box.webp` and
  `reference/` JSON — neither can be made without the running site / a
  Pacdora reference file; not faked from another box.
- Editor canvas, Flap Details placement and 3D: not checked (no 3D work
  in this pass). Overall/inner measurement arrows were matched in code to
  the Pacdora screenshot values/positions above, not seen rendered. The box
  has not been seen in the editor: Docker migrate/seed still has to run on
  the PC.
- Tests were written but not run: file access to the PC only, no shell.
  Run `npx vitest run cosmeticsJar` and `npx tsc --noEmit`, then the
  migration above, before relying on it. No commit/push was made.

## Audit 2026-12-24 (materials, size/die, flap, inner arrows)

Re-checked against the Pacdora summary above: overall 212.5 x 166
(white 350 g) and 212 x 165.5 (E-flute), inner arrows 50/50/45,
N/F/E/custom on with B-and-thicker and kraft 120 g disabled, E range
1.1-1.5 and custom corrugated 0.8-1.5. Three fixes:

- Picker (`pickerMaterialGroups.ts`) hid white-custom and every grade
  above B-flute; it now lists white-custom on and C/BE/A plus the
  multiwall grades disabled, as `boxStock` already said.
- Flap Details showed the 0.5 mm reference values at every caliper
  (lockOffset 0.75 on E-flute) while the die used the board-moved
  ones (1.5). Defaults now carry the board values
  (`cosmeticsJarBoard` in `flaps.ts`) and the generator no longer
  moves them again, so display, canvas marks and cut agree and a
  customer-set flap size is drawn as set. Default geometry is
  unchanged at every caliper (checked against the old moved values
  at 0.2-1.5 mm on the VM); saved designs with flap sizes set at a
  non-0.5 mm caliper will draw those sizes literally now.
- Stale 212.5 x 163 comment in the migration corrected to 166.

Tests added for the picker states, N/F ranges and E-flute flap
fields. Still not run (no PC shell): vitest/tsc, migration and the
editor check remain outstanding, so this box is not yet verified
in the editor or fully Pacdora-matched. No commit/push.

## Verify 2026-12-24 (10 checks executed, PC code)

PC source files were copied to a VM scratch tree and the generator,
flap fields, size modes, stock, picker, thickness ranges, arrows,
sheet labels and SVG/DXF export were executed directly (other
templates' reference JSON stubbed; no PC shell, so vitest/tsc on
the PC and the editor check remain outstanding). 10/10 pass: white
212.5 x 166 bleed 3; E 212 x 165.5 bleed 5; inner 49/49/44 outer
50.5/50.5/45.5 (white), inner 48/48/41.5 outer 51/51/47.5 (E),
manufacture 50/50/45 unchanged; bleed field 3 vs 5; N/F/E/custom
on, B/C/BE/A/multiwall + kraft 120 g greyed in stock and picker
(disabled, not hidden); ranges E 1.1-1.5, custom corrugated
0.8-1.5, N 0.8-1, F 1-1.2, cap 1.5; overall arrows 212.5/166,
inner arrows 50/50/45, SHEET 212.5 x 166 and 212 x 165.5,
manufacture template, catalogue white-350g; flap defaults inside
min/max, glue 13, tuck 11, 13 panels, custom 60 x 40 x 30 ->
212.5 x 131, SVG Manufacture slug, DXF CUT layer. No geometry fix
was needed; a 10th test (sheet/bleed at N/F/E thickness limits,
regression values between the two Pacdora reads) was added to
`cosmeticsJar.test.ts` (now 10 tests, syntax-checked, values
executed above). Seeder + migration verified read-only; catalogue
picture still missing; migration not run (Codex/PC step).
No commit/push.

## Audit 2026-12-24 (recorded-data re-check)

Code-traced again against the recorded reads only (no PC shell, tests
not run): white 212.5 x 166 (13 glue + 50 + 50 + 50 + 49.5; body 44.5
+ 2 x 60.75), E-flute 212 x 165.5 (trim 1; body 43.5 + 2 x 61),
inner/outer both boards, inner arrows 50 back / 50 top lid / 45 front,
bleed 3/5 in field and generator, tuck 11 at both calipers, E range
1.1-1.5 and custom corrugated 0.8-1.5 via the 1.5 cap, custom
white/kraft 0.2-0.8 (`PAPER_RANGE` + `thicknessRange`), N/F/E/custom
on with B, C, BE, A, BB, BC, AB, AC, AA, BCB, BAC, BAA, ACA, AAA and
kraft 120 g greyed in `boxStock` and listed disabled in the picker.
No geometry/stock mismatch found; the only fix was test coverage:
`cosmeticsJar.test.ts` now asserts the full disabled list in stock
and picker, kraft-custom on at 0.2-0.8, and flap defaults inside
min/max on E-flute as well as white. Still not checked: cut/crease
outlines, other paper grades, N/F ranges, flap values beyond the
11 mm tuck, size-mode switching on Pacdora, editor/3D rendering,
vitest/tsc and migration/seed on the PC. No commit/push, no seeder run.

## Frontend still 163 — cause and fix (2026-12-24)

Generator and label were not the cause: the built bundle served from
`public/build` (manifest `editor-core-CovRjYrx.js`, built 2026-12-24
10:04 UTC) already carries the 11 mm tuck, and executing that bundle
gives 212.5 x 166 for both the test params and the editor's fresh
catalogue params (which add `flapSizes: { standard: true }` via
`newBoxParams`). The SHEET card (`sheetStatSize.ts`) and overall arrows
(`dielineAnnotations.ts` `buildOverallDimensionSpecs`) only format
`result.overallSize`; neither subtracts bleed. The only input that
reproduces exactly 212.5 x 163 in the current bundle is a stored
`flapSizes.tuck = 9.5` override — the old wrong-default value fitted to
the earlier 163 read — carried by a saved design, a restored local draft
(`dieline-editor:draft`), or a stale catalogue `default_params` row from
before the seed. Because `flapSizes` overrides the corrected default,
that design would draw 163 forever. Fix: `withoutStaleCosmeticsJarTuck`
(`catalogueMeasurements.ts`) drops only that exact override at the exact
catalogue size (50 x 50 x 45 mm, 0.5 mm, mm units); it is applied in the
square-cosmetics catalogue preset and in `useEditorStore.loadDesign`
(saved/shared designs and draft restore). Any other size or tuck value
is left as a customer choice. Regression test added to
`cosmeticsJar.test.ts` (fresh standard marker 166, stale 163, migrated
166, custom tuck untouched). Still needs a frontend rebuild and a hard
reload of any tab opened before the build; an already-open tab keeps
running its old bundle. No commit/push, no images.

## Audit 2026-12-24 (every material/thickness, flap/die, arrows)

Executed the PC's built editor bundle (public/build, built after the
stale-tuck fix) against the recorded reads: white 350 g overall
212.5 x 166, bleed 3, inner 49 x 49 x 44, outer 50.5 x 50.5 x 45.5;
E-flute 212 x 165.5, bleed 5, inner 48 x 48 x 41.5, outer
51 x 51 x 47.5; Manufacture 50 x 50 x 45 unchanged on both; inner
arrows 50 (back) / 50 (top lid) / 45 (front), and those panels keep
their 50/50/45 spans at every enabled caliper. The whole picker was
enumerated: 32 materials (white 6, kraft 5, art 3, corrugated 18),
17 enabled (white 210/250/300/350/400 g + custom, kraft 190/250/350 g
+ custom, art 200/350 g + custom, N/F/E/custom corrugated) and 15
disabled (kraft 120 g, B/C/BE/A and every multiwall grade), with
picker and boxStock agreeing on every slug and transparent/art-157g/
white/kraft/envelope stocks absent. Thickness: fixed papers at
0.2-0.55 mm, white/kraft custom 0.2-0.8, art custom 0.2-0.5, N 0.8-1,
F 1-1.2, E 1.1-1.5, custom corrugated 0.8-1.5 (box cap 1.5). At every
enabled caliper/limit (0.2, 0.26, 0.27, 0.32, 0.33, 0.35, 0.42, 0.46,
0.5, 0.55, 0.8, 1, 1.1, 1.2, 1.5 mm) the die generates 13 panels with
cut/crease/bleed paths, flap defaults (glue 13, tuck 11, dust 25)
sit inside min/max, and inner < Manufacture < outer. No geometry or
stock mismatch against the recorded data was found; the gap was test
coverage — the paper grades, art-custom range and per-caliper flap/die
validity were unasserted — so two tests were added to
cosmeticsJar.test.ts (now 13) locking in the full picker states,
ranges and regression sheets. Sheet sizes between the two Pacdora
reads remain board-rule regressions, not Pacdora measurements; other
paper grades, N/F ranges, flap values beyond the 11 mm tuck,
cut/crease outlines, size-mode switching, editor/3D rendering,
vitest/tsc and migration/seed on the PC remain unchecked. No
commit/push, no seeder run, no images.

## Audit 2026-12-24 (die/arrows/size modes/exports/draft)

Re-traced against the recorded reads (white 212.5 x 166, E-flute
212 x 165.5, inner/outer both boards, inner arrows 50 back / 50 top
lid / 45 front, B-AAA + kraft 120 g greyed, E 1.1-1.5, kraft custom
0.2-0.8, bleed 3/5, picker White/Kraft/Art/Corrugated with the menu
below the trigger and white grades labelled 210g 0.27mm to 400g
0.55mm, stale tuck 9.5 draft auto-correcting to 11). Geometry,
glue flap (13 mm), lock slits/tuck reach (10.25 white, 9.5 E-flute)
and overall-arrow positions (12 mm clear of the bleed) checked in
code; no geometry change. Three scoped fixes:

- PDF export labelled the Manufacture size "Inside box size"
  (`lib/export/pdf.ts`); the SVG slug was already fixed. Now
  "Manufacture box size" for `cosmeticsJar`.
- DXF export dropped the bleed entirely (no `dxfBleed` on the
  result), while SVG/PDF carry the 3/5 mm bleed. The generator now
  sets `dxfBleed: true` for this box only, so DXF has CUT/FOLD/
  BLEED/DIMENSIONS layers.
- Inner arrows ignored the size-mode selector: fields read inner
  49 x 49 x 44 / outer 50.5 x 50.5 x 45.5 (E-flute 48/48/41.5 and
  51/51/47.5) while arrows stayed at Manufacture 50/50/45. Arrows
  now centre the shown mode's spans on the back/top-lid/front, like
  150011/160010; Manufacture arrows are unchanged.

Three tests added to `cosmeticsJar.test.ts` (now 16): size-mode
arrows + overall-arrow positions + glue/lock geometry, exact
E-flute flap min/max (editor limits, not Pacdora reads) + white
grade labels, and bleed layer/Manufacture label in SVG/DXF/PDF on
both boards. Changed files syntax-checked and read back on the PC;
size-mode and sheet arithmetic executed on the VM. Vitest/tsc on
the PC, frontend rebuild, editor/Chrome visual, remaining
paper/N/F grades and the cut/crease outline against Pacdora remain
not checked. No commit/push, no seeder/migrate, no images.

## Census and known differences 2026-12-28 (FREE, flap basic only)

Supersedes the "other grades not checked" notes above where they
conflict. Pacdora reads: default Manufacture 50 x 50 x 45, White
350 g t0.5 thickness-locked, sheet 212.5 x 166, cut 926.59,
crease 550.4, flap basic G13/C11/A25/Bleed3. Fixed calipers
locked: White 210/250/300/350/400 = 0.27/0.35/0.42/0.5/0.55,
Kraft 190/250/350 = 0.26/0.33/0.46, Art 200/350 = 0.2/0.32.
Kraft 120 g (0.14) greyed, click rejected. Corrugated N range
0.8-1, F 1-1.2, E 1.1-1.5 (cap 1.5), custom corrugated 0.8-1.5;
B-and-thicker greyed, and clicking greyed B converts to Custom
corrugated 1.5 (scoped in `pickerMaterialGroups`). Sheet anchors:
White400 212.5 x 166.45, N t1 212 x 166, E t1.5 212 x 165.5.
Custom white/kraft/art were not individually opened on this box,
so the enabled count (17 local vs 16) is unresolved: do not treat
the local white-custom `on` state as a Pacdora read.

Known differences (proven, not patched by guessing): local die
cut 926.98 (+0.39) and crease 548.61 (-1.79) against Pacdora
926.59/550.4 at the default — segment endpoints from a Pacdora
SVG are required, totals alone are underdetermined. Pacdora Info
reads inner 49.4 x 49.4 x 43.9 / outer 50.4 x 50.4 x 45.9 while
the local selector values are 49/49/44 and 50.5/50.5/45.5, and
Pacdora mode fields stay 50 x 50 x 45 (reinterpret direction)
while local fields/arrows convert; Inner/Outer sheet, Info,
arrows and cut/crease in one screen (wait 7-8 s per mode,
Manufacture restore exactly 212.5 x 166) are still required
before any mode/geometry patch.

Code fixes applied on the PC 2026-12-28 (Chrome hard-refresh
verify by Abdullah still outstanding, no commit/push): default
material guard to white-350g on fresh open and same-style pick;
greyed-B conversion above; closed stock list with envelope
0.2-1.5 in JS validation and the PHP mirror, including
measured-stock and colour-smuggle guards; colour materials
(white/kraft/#rrggbb) now keep that envelope in the thickness
stepper instead of kraft 0.14 or the general 0.1-10 mm limits.

Not checked: enabled sweep sheet/cut/crease per grade, remaining
greyed clicks (C/BE/A and double-wall, wait >= 5 s each),
thickness ends and the t0.8 bleed boundary on Pacdora, custom
sizes and size limits on two boards, truncate-vs-round display
(Art 200/350 discriminator), Pacdora FREE export sheet/layers/
dims on/off for AI/PDF/DXF/SVG, Pacdora SVG segment diff,
PC vitest/tsc/build, and Abdullah's Chrome same-state verify.
This box is NOT clear.
# Fresh default DXF coordinate audit, 2026-12-28

Downloaded the FREE DXF at Manufacture 50 × 50 × 45 mm, White 350 g
0.5 mm: `resources/js/fixtures/dielines/square-jar-10001038-50x50x45-white350-reference.dxf`.
The local sheet and Pacdora export are both 212.5 × 166 mm. After
correcting the default lid hinge, bottom dust gap and relief arcs,
sampled CUT and FOLD coordinates agree within 0.02 mm (maximum
0.0095/0.0004 mm). BLEED still differs by up to 0.029 mm, so this is
**not a fully matched die**. Pacdora Info at the default reads cut
926.59 mm and crease 550.4 mm. The earlier total differences in the
archive below were from the former geometry. Other stock/caliper
coordinate comparisons, custom sizes and AI/PDF/SVG export parity are
**not checked**.
