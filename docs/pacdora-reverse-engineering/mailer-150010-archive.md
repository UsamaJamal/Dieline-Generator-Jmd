# Standard Mailer 150010 archive check

On 21 December 2026 I checked the local `mailer-box` profile at base commit `448676c` against the saved [Pacdora 150010](https://www.pacdora.com/dielines-detail/custom-dimensions-flip-top-boxes-mailer-dieline-150010) exports. All four use 315 × 202 × 62 mm, plain corrugated construction in the app, no options or manual flap overrides, and 5 mm bleed. These numbers refer to the selected size mode. They represent distinct physical boxes in Inside and Manufacture modes.

The reference archive is `Dieline-Cloud-Verification/Cloud-transfers/Dieline-DXF-References.zip`. The original DXF filenames start with `rollover_hinged_lid_mailer_box_315×202×62_mm`. Their filename suffixes below distinguish the four exports dated 18 December. The stock, thickness and mode assignment uses the dimension records and B export checksums in [the fixture notes](../pacdora-live-fixture-notes.md). The other E DXF with a filename starting with `mailer-box-150010-manufacture` has local export layers and was excluded as an independent source.

| Suffix | Stock and thickness | Mode | Cut W × H mm | Max cut error mm | Max crease error mm | Max bleed error mm |
| --- | --- | --- | --- | --- | --- | --- |
| none | white-350g 0.50 | Manufacture | 566 × 590 | 0.002043 | <0.000001 | 0.002066 |
| (1) | corrugated-e 1.5 | Manufacture | 576 × 590 | 0.002012 | <0.000001 | 0.001960 |
| (3) | corrugated-b 3 | Manufacture | 585 × 590 | 0.001972 | <0.000001 | 0.001962 |
| (2) | corrugated-b 3 | Inside | 629 × 610 | 0.002043 | <0.000001 | 0.002034 |

I generated each editor DXF through `freshEditorProductSource`, `measuredMailerEditorInputs`, `generateDieline`, `measuredMailerEditorSheet` and `dielineToDxf`. The comparison script `scripts/compare-dieline-dxf.mjs` translated both cutting origins into the same frame and sampled the cut, crease and bleed layers in both directions. All four met the project's 0.02 mm sampling threshold. The threshold covers DXF curve tessellation and the four-decimal export precision. It does not measure press or tool tolerances.

The independent regression fixture `resources/js/fixtures/dielines/mailer-150010-folds.json` contains native sheet extents and all 86 native fold segments. Values are in mm from the top left of the cut bounds, with positive y downward. Run `npm test -- --maxWorkers=1 mailer150010` to check the fold endpoints to four decimal places, sheet dimensions, and profile selection.

## Stock switches and native layer regression

On 22 December 2026 the four native files in the Downloads folder had the same bytes as the archived copies. The repository fixtures retain only millimetre units and the DXF geometry entities. They omit handles, owner references and unrelated document metadata. This preserves the original lines, arcs, ellipses and quadratic splines. These are the checksums of the original files before normalization.

| Stock and mode | Geometry fixture | Original SHA-256 |
| --- | --- | --- |
| White 350 Manufacture | [DXF](../../resources/js/fixtures/dielines/mailer-150010-white-350g-manufacture.dxf) | `a592402072b708e01c4b214a8ad5ce9f13aa7793540ba7117d361ab736fd3557` |
| E Manufacture | [DXF](../../resources/js/fixtures/dielines/mailer-150010-corrugated-e-manufacture.dxf) | `e5b8de8960035b7ffaa43610058a1dffa87736b2a250ba66402fdad2b766089d` |
| B Manufacture | [DXF](../../resources/js/fixtures/dielines/mailer-150010-corrugated-b-manufacture.dxf) | `aba4dd1d4b6e8f80426ae827d39df281ce9aac6e99181fd4785b4bdfca2c8288` |
| B Inside | [DXF](../../resources/js/fixtures/dielines/mailer-150010-corrugated-b-inside.dxf) | `5264f8033910c82d30450507a7c2bed46abe9dc9fec50a1a58d031e1b0a39eb0` |

The [layer test](../../resources/js/lib/dieline/mailer150010ArchiveLayers.test.ts) starts with the fresh 300 × 200 × 60 mm editor design, changes stock and applies the selected 315 × 202 × 62 mm reference through the same input update as the editor button. It verifies that a later Kraft 250 switch and a saved copy both release the archived vectors. Only the four explicit button settings have paired DXF evidence. The [separate library check](../pacdora-live-fixture-notes.md#december-22-follow-up-on-the-library-preset) uses live SVG measurements at 300 × 200 × 60 mm Inner.

Run `node_modules/.bin/vitest run --maxWorkers=1 mailer150010ArchiveLayers` to repeat the layer checks. Rounding the observed maxima upward to six decimal places gives bounds of 0.002044 mm for the cut, 0.000001 mm for the scores and 0.002067 mm for bleed.

## White 210g Manufacture

On 22 December 2026 the [150010 editor](https://www.pacdora.com/dielines-detail/custom-dimensions-flip-top-boxes-mailer-dieline-150010) showed 315 × 202 × 62 mm in Manufacture mode. Selecting 210g white paperboard (local key `white-210g`, 0.27 mm) with default flaps produced a **566 × 589.77 mm** sheet. The [normalized SVG measurements](../../resources/js/lib/dieline/reference/mailer-150010-manufacture.json) retain the cut, 17 faces, 20 scores and 5 mm bleed. The [stock test](../../resources/js/lib/dieline/mailer150010Stocks.test.ts) checks both sides' dimension labels and compares the exported DXF layers in both directions within 0.02 mm.

At base commit `a6ce341`, entering those values in a fresh `mailer-box` treated them as inside dimensions and gave a 581.02 × 592.42 mm sheet. The new profile applies only to the matching stock, caliper and knife dimensions on new catalogue designs. Earlier saved designs retain their original interpretation. The 300 × 200 × 60 mm Inner comparison remains a separate case. Visual 3D parity was not assessed.

## All Manufacture grades at 315 × 202 × 62 mm

On 22 December 2026, the [Pacdora 150010 editor](https://www.pacdora.com/dielines-detail/custom-dimensions-flip-top-boxes-mailer-dieline-150010) was measured in Manufacture mode with default flaps and 5 mm bleed. The [normalized SVG measurements](../../resources/js/lib/dieline/reference/mailer-150010-manufacture.json) cover all 21 enabled stock options. Custom stocks were checked at the listed default thicknesses only.

The previous columns show what a fresh editor at `bcf71fc` produced when entering 315 × 202 × 62 mm directly. Only White 210g already matched. All values are in mm. The sheet is measured at the cut edges, excluding bleed.

| Stock | Previous thickness | Previous sheet | Pacdora thickness | Pacdora and corrected sheet |
| --- | ---: | ---: | ---: | ---: |
| white-210g | 0.27 | 566 × 589.77 | 0.27 | 566 × 589.77 |
| white-250g | 0.35 | 581.5 × 592.962 | 0.35 | 566 × 589.85 |
| white-300g | 0.42 | 581.92 × 593.435 | 0.42 | 566 × 589.92 |
| white-350g | 0.5 | 582.4 × 593.975 | 0.5 | 566 × 590 |
| white-400g | 0.55 | 582.7 × 594.313 | 0.55 | 566 × 590.05 |
| white-custom | 0.8 | 584.573 × 596.2 | 0.5 | 566 × 590 |
| kraft-190g | 0.26 | 580.96 × 592.355 | 0.26 | 566 × 589.76 |
| kraft-250g | 0.33 | 581.38 × 592.828 | 0.33 | 566 × 589.83 |
| kraft-350g | 0.46 | 582.16 × 593.705 | 0.46 | 566 × 589.96 |
| kraft-custom | 0.8 | 584.573 × 596.2 | 0.5 | 566 × 590 |
| art-200g | 0.2 | 580.6 × 591.95 | 0.2 | 566 × 590.2 |
| art-350g | 0.32 | 581.32 × 592.76 | 0.32 | 566 × 589.82 |
| art-custom | 0.5 | 582.4 × 593.975 | 0.2 | 566 × 590.2 |
| corrugated-a | 5 | 636.5 × 613 | 5 | 597 × 590 |
| corrugated-b | 3 | 629 × 610 | 3 | 585 × 590 |
| corrugated-be | 4 | 634.2 × 613 | 4 | 591 × 590 |
| corrugated-c | 4 | 634.2 × 613 | 4 | 591 × 590 |
| corrugated-e | 1.5 | 600.7 × 601.625 | 1.5 | 576 × 590 |
| corrugated-f | 1.2 | 593.06 × 599.3 | 1.2 | 573 × 590.2 |
| corrugated-n | 1 | 587.967 × 597.75 | 1 | 573 × 590 |
| corrugated-custom | 1.5 | 600.7 × 601.625 | 1.5 | 576 × 590 |

New catalogue designs use these measurements only for the listed stock, thickness and size with standard tooling. B-flute has a separate Inside selection at the same numbers, with a 629 × 610 mm sheet. Existing designs with the earlier White-only setting retain it. The 300 × 200 × 60 mm Inner preset remains independent.

Run `node_modules/.bin/vitest run --maxWorkers=1 mailer150010Stocks mailer150010ArchiveLayers` to check sheet sizes, annotations, and DXF cut, crease and bleed against the captured paths and the four archived exports. Set `MAILER_MANUFACTURE_150010_REPORT` to an output filename to record per-stock layer errors.

## Custom Manufacture dimensions in the Mailer editor

At `23603d0`, changing the length from 315 to 302 mm switched the editor to Inner mode. On E-flute this added 15.15 mm to the base length and 2.025 mm to both width and depth. At the 300 × 200 × 60 mm library preset the dimension arrows could also select the shorter front flap.

New `mailer-box` editor sessions start at 315 × 202 × 62 mm Manufacture. They keep the entered crease spans when changing dimensions, stock or tooling. The height arrow measures the back wall above the base. The library's 300 × 200 × 60 mm Inner preset, legacy saved parameters and explicit B-flute Inside choice remain separate.

On 22 December 2026 the [Pacdora 150010 editor](https://www.pacdora.com/dielines-detail/custom-dimensions-flip-top-boxes-mailer-dieline-150010) was set to Manufacture dimensions in mm with E-flute (`corrugated-e`, 1.5 mm), default flaps and 5 mm bleed. The dimensions and net sheet sizes came from the rendered SVG labels, the mode and material from Basic settings, and the paths and crease coordinates from the visible SVG.

| Entered length × width × height (mm) | Sheet width × height (mm) |
| --- | --- |
| 302 × 202 × 62 | 563 × 590 |
| 302 × 212 × 62 | 563 × 610 |
| 302 × 212 × 65 | 575 × 619 |
| 300 × 200 × 60 | 553 × 580 |

The [302 mm reference](../../resources/js/lib/dieline/reference/mailer-150010-length-e.json) tests a change in length independently of the generator. At fixed width and depth only the straight spans between the two side assemblies change length. The [other measured sections](../../resources/js/lib/dieline/reference/mailer-150010-custom-e.json) include faces, slot paths and scores. The stock suite checks the actual arrow spans, the sheet extents and both directions of sampled cut, crease and bleed at 0.02 mm tolerance. Other custom sizes use the parametric construction. The 302 mm length tests on the other stocks are local checks only. These results do not verify arbitrary sizes or 3D.

## Evidence still needed

The original comparison sheet listed an E-flute Inside candidate of 599 × 600 mm at 315 × 202 × 62 mm. The archive has no E Inside export, and its recovered source patch contains no E Inside dimensions. This candidate remains unverified. It cannot reuse the E Manufacture or B Inside vectors. These checks do not certify other stocks, other dimensions, the generic panel map or the folded 3D shape.
