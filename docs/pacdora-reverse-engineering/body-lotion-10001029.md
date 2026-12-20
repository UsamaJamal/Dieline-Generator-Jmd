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

## Status

- Verified at 0.5 and 1.5 mm only (`components/editor/bodyLotion.test.ts`). A B-flute click did not apply in the session, so 3 mm is not measured here; the 100010 rule is assumed.
- Baseline offset as 100010: local 223 × 235.5 at 0.5 mm vs Pacdora 222.5 × 235.
