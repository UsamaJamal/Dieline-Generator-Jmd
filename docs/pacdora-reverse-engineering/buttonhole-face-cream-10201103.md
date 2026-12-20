# Buttonhole Face Cream Box 10201103 — board thickness

- Local style: `reverse-tuck` with `options.buttonholeFaceCream`, snap-lock bottom (`styles/tuck.ts`; bottom from shared `styles/options.ts`)
- Pacdora: https://www.pacdora.com/dielines-detail/buttonhole-face-cream-box-dieline-10201103 (ID 10201103)
- Units mm, "Manufacture dimensions", 75 × 75 × 60, default 350g white paperboard 0.5 mm
- Reference export: `resources/js/fixtures/dielines/buttonhole-face-cream-10201103-75x75x60-white-350g-0.5mm-reference.dxf`
- Stocks offered: White Paperboard, Kraft Paperboard, Art Paper, Corrugated N / F / E / B / custom; C-flute and thicker are disabled.

## Measured

| t | step | last wall | tuck inset | lock cut to crease | dust gap | relief R | lid gap | lid top | bottom relief R / flap inset | bottom tongue | bottom slot | sheet W × H |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 0.5 | 0.5 | 74.5 | 0.5 | 0.75 | 0.3 | 0.65 | 3.5 | 4.5 | 0.5 | 24.5 | 25 | 315.5 × 203.75 |
| 1.5 | 1.5 | 74 | 1.5 | 1.5 | 1.5 | 1.8 | 4.5 | 5.5 | 1 | 23 | 24 | 315 × 203 |
| 3.0 | 2.0 | 74 | 3.0 | 3.0 | 3.0 | 3.0 | 6.0 | 8.0 | 2 | 21 | 22 | 315 × 201.5 |

Fixed: thumb notch R 9, dust 37, dust radius 11, glue 16, bottom flap depth 56.5, side bottom flaps 35 / 35 / 35.5.
Top and walls equal `pacdoraTuckBoard` (see reverse-tuck-100010.md).

## Status

- Top, walls and sheet size changes verified at 0.5 / 1.5 / 3 mm (`buttonholeThumb.test.ts`); applies when the design carries flap sizes (the seeded product does).
- Not matched: the snap-lock bottom's own thickness details (relief radius and flap side inset 0.5 / 1 / 2, tongue 25 − 2 × inset, slot = tongue + 0.5 / 1). They live in shared `styles/options.ts` (`bottomPanels`), which this change may not edit.
- Not matched: local 0.5 mm baseline is 316 × 207.13 vs Pacdora 315.5 × 203.75 (bottom flap depths differ).
