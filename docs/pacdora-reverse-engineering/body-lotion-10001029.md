# Body Lotion Box 10001029 — board thickness

- Local style: `reverse-tuck` with `options.bodyLotion` (`styles/tuck.ts`, same code path and rule as Reverse Tuck 100010)
- Pacdora: https://www.pacdora.com/dielines-detail/body-lotion-box-dieline-10001029 (ID 10001029)
- Units mm, "Manufacture dimensions", 60 × 45 × 120, default 350g white paperboard 0.5 mm
- Reference export: `resources/js/fixtures/dielines/body-lotion-10001029-60x45x120-white-350g-0.5mm-reference.dxf`
- Stocks offered: White Paperboard, Kraft Paperboard, Art Paper, Corrugated (N, F, E, custom, B … listed)

## Measured

| t | step | last wall | tuck inset | lock cut to crease | dust gap | relief R | lid gap | lid top | sheet W × H |
|---|---|---|---|---|---|---|---|---|---|
| 0.5 | 0.5 | 44.5 | 0.5 | 0.75 | 0.3 | 0.65 | 3.5 | 4.5 | 222.5 × 235 |
| 1.5 (E-flute) | 1.5 | 44 | 1.5 | 1.5 | 1.5 | 1.8 | 4.5 | 5.5 | 222 × 234.5 |

Fixed: glue 13, tuck 13, tuck radius 7, lock 6, dust 29, dust radius 7, dust foot 4. Both rows equal `pacdoraTuckBoard` (see reverse-tuck-100010.md).

## Earlier observations

- Landmarks checked at 0.5 and 1.5 mm only (`components/editor/bodyLotion.test.ts`). A B-flute click did not apply in the session, so 3 mm is not measured here; the 100010 rule is assumed.
- Baseline offset as 100010: local 223 × 235.5 at 0.5 mm vs Pacdora 222.5 × 235.

## White 350 bleed comparison on 22 December 2026

[Pacdora 10001029](https://www.pacdora.com/dielines-detail/body-lotion-box-dieline-10001029) corresponds to `body-lotion-box`, a reverse tuck with Body Lotion enabled. The baseline was `448676c`. The public editor showed 60 × 45 × 120 mm Manufacture dimensions and 0.5 mm White 350. The original tooling includes a 13 mm glue panel, 13 mm tucks, 6 mm locks and 29 mm dust flaps. At this size the material tree offered six White, four Kraft, three Art and four corrugated choices. Kraft 120 was disabled. The stock menu establishes availability only.

The [recorded public SVG](../../resources/js/lib/dieline/reference/default-10001029-editor.json) has a 3 mm margin. The [native DXF](../../resources/js/fixtures/dielines/body-lotion-10001029-60x45x120-white-350g-0.5mm-reference.dxf) uses a 5 mm margin, measured at both tuck extremities. It has the same cut and 12 creases as the default. The original file in Downloads and the copy in the DXF reference archive agree byte for byte. The source SHA-256 is `5df55493d9580ce4cd766750c1664a04a6c2e15c6bba8b80cae672d0f4d895a4`.

The [5 mm outline](../../resources/js/lib/dieline/reference/bleed-10001029-5mm.json) preserves native straight and quadratic segments. A point at DXF coordinates (x, y) becomes (x − 30, 300 − y) in the top-left cut frame. The print margin follows the 13 mm glue score at x = 10 mm on the default and x = 8 mm on the archive setting. An explicit 5 mm setting previously switched to the generic knife. It now retains the measured tool paths. Existing unmarked designs and changed tooling continue to bypass this profile.

The [2D regression](../../resources/js/lib/dieline/bodyLotion10001029Native.test.ts) switches stock and changes the bleed from 3 to 5 mm and back. It checks the margin label, leader endpoint, unchanged knife and native DXF layers. At a 0.02 mm bidirectional tolerance the measured maxima round upward to 0.002341 mm cut, 0.000332 mm crease and 0.001243 mm bleed. Both margins belong to the same White 350 material. No additional material pass follows from this comparison.

## Material comparisons

On 22 December 2026 the [Body Lotion editor](https://www.pacdora.com/dielines-detail/body-lotion-box-dieline-10001029) used model 11174 and stock ID 103 for White 350. With Manufacture dimensions fixed at 60 × 45 × 120 mm and factory tooling, the [additional editor records](../../resources/js/lib/dieline/reference/lotion-10001029-stocks.json) capture each selected grade label, caliper, blank dimensions, scores, face outlines, cut and bleed. Numeric identifiers for alternate stocks were unavailable. The table uses local stock keys.

| Stock | Caliper, mm | Width, mm | Height, mm | Lock offset, mm | Lock notch, mm | Relief, mm | Dust offset, mm | Bleed, mm |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| art-200g | 0.2 | 222.5 | 235.4 | 0.3 | 0.2 | 0 | 0.0 | 3 |
| art-350g | 0.32 | 222.5 | 235 | 0.5 | 0.3 | 0 | 0.0 | 3 |
| art-custom | 0.2 | 222.5 | 235.4 | 0.3 | 0.2 | 0 | 0.0 | 3 |
| corrugated-custom | 1.5 | 222 | 234.5 | 1.5 | 1.5 | 1.8 | 1.5 | 5 |
| corrugated-e | 1.5 | 222 | 234.5 | 1.5 | 1.5 | 1.8 | 1.5 | 5 |
| corrugated-f | 1.2 | 222 | 234.8 | 1.2 | 1.2 | 1.45 | 1.2 | 5 |
| corrugated-n | 1 | 222 | 235 | 1.0 | 1.0 | 1.2 | 1 | 5 |
| kraft-190g | 0.26 | 222.5 | 235.2 | 0.4 | 0.25 | 0 | 0.0 | 3 |
| kraft-250g | 0.33 | 222.5 | 235 | 0.5 | 0.35 | 0 | 0.0 | 3 |
| kraft-350g | 0.46 | 222.5 | 235.06 | 0.7 | 0.45 | 0.6 | 0.46 | 3 |
| kraft-custom | 0.5 | 222.5 | 235 | 0.75 | 0.5 | 0.65 | 0.5 | 3 |
| white-210g | 0.27 | 222.5 | 235.2 | 0.4 | 0.25 | 0 | 0.0 | 3 |
| white-250g | 0.35 | 222.5 | 235.35 | 0.5 | 0.35 | 0.45 | 0.35 | 3 |
| white-300g | 0.42 | 222.5 | 235.12 | 0.65 | 0.4 | 0.55 | 0.42 | 3 |
| white-350g | 0.5 | 222.5 | 235 | 0.75 | 0.5 | 0.65 | 0.5 | 3 |
| white-400g | 0.55 | 222.5 | 235.45 | 0.55 | 0.55 | 0.65 | 0.55 | 3 |
| white-custom | 0.5 | 222.5 | 235 | 0.75 | 0.5 | 0.65 | 0.5 | 3 |

The [stock regression](../../resources/js/lib/dieline/lotion10001029Stocks.test.ts) selects each eligible material on a fresh catalogue drawing. For all four slits, it checks that the paths stay open and compares their dimensions and contours. It checks 13 panel outlines, 12 red scores, the blue profile and the translated green bleed. The independent SVG reader uses 0.0005 mm reference chord error. DXF comparison aligns both cut origins in millimetres with positive Y up. Each measured layer must pass in both directions within 0.02 mm. Disabling bleed preserves the knife.

Maximum sampled errors were 0.002341 mm cut, 0.000411 mm crease and 0.001292 mm bleed. These results apply only to the listed inputs. Changed dimensions, unmeasured custom calipers, structural edits and unmarked saved designs follow the earlier generator. Run `node_modules/.bin/vitest run --maxWorkers=1 lotion10001029Stocks bodyLotion10001029Native` to repeat both comparisons.

## Generic board rule (30 December 2026, fitted to the 17 stocks above)

`lotion10001029Board(t)` in `styles/lotion10001029Profile.ts` reproduces every measured stock's tooling and both sheet labels: lockOffset round05(1.5t) to 0.5 mm then t, lockNotch round05(t) then t, dustGap round05(0.6t) then t, raise/dustOffset and dustRelief switch on past 1/3 mm (relief round05(1.3t) on paper, round05(min(1.2t, 1.5+0.5t)) above), dust lid gap/top round05(3+t), foot 1 more, last-wall trim 0.5 stepping to 1 at 0.6 (boundary from the shared tuck family, not probed here). Sheet height is D + 2W + 26 + raise - 2*lockOffset and width glue + 2L + 2W - trim while glue/tuck stay 13. The generator, Flap Details and bleed (3 paper / 5 corrugated) now follow this at changed sizes and custom calipers; the material menu stays N/F/E with E and custom corrugated capped at 1.5 mm at every size, and the template stays Manufacture dimensions. Not checked: Pacdora at changed L/W/H (glue/tuck/dust lengths, flute menu growth, size limits, labels/overall arrows, safe line, inside view, 3D), custom calipers between the measured stocks, and the trim boundary between 0.55 and 1 mm. A Pacdora range sweep is still required before this box is called done.
