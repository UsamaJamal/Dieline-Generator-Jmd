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

## Evidence still needed

The original comparison sheet listed an E-flute Inside candidate of 599 × 600 mm at 315 × 202 × 62 mm. The archive has no E Inside export, and its recovered source patch contains no E Inside dimensions. This candidate remains unverified. It cannot reuse the E Manufacture or B Inside vectors. The Kraft 250 gsm Manufacture case still has only a screen measurement of 566 × 589.83 mm. These checks do not certify other stocks, other dimensions, the generic panel map or the folded 3D shape.
