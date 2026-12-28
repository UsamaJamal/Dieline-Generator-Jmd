# Gift Box with Window (112046)

Hassan, 2026-12-23. Starting revision `9227934c5095a937000e27007c904ddf762795f4`.
New product and style `gift-box-with-window`. There was no previous local geometry.

The [Pacdora editor](https://www.pacdora.com/dielines-detail/gable-top-display-box-with-round-window-box-dieline-112046) showed model 112046,
manufacture 180 × 100 × 210 mm on 350 g white paperboard (local `white-350g`, 0.5 mm).
Info displayed inner 179.4 × 99.4 × 209.4 and outer 180.4 × 100.4 × 211.4 mm.
Details showed glue 19, snap lock 22, gable top 158 and bleed 3 mm.
The local Flap Details tab has the same groups, codes and values as Pacdora and edits the cut (since 2026-12-23).
The window is fixed to the front face.

Use the supplied AI file as the 2D geometry reference. See `gift-box-with-window.test.ts`
for its digest, cut landmarks, crease endpoints and measurement tolerances.
The cut origin excludes bleed. At the default the sheet is 578.5 × 598 mm,
the circular window is centred at (389, 421) with nominal radius 53 mm,
and the body runs from y=316 to 526. The 17 scores include separate gable
and body segments. MC1 and MC2 vector lengths are approximately 2862.31 mm
of scores and 2979.92 mm of cuts. The website reports 3421.81 and 2977.14 mm
respectively. The totals disagree. Do not add a crease to reconcile statistics.

For local verification open `/editor/gift-box-with-window`, inspect Basic and Details,
switch artwork sides and compare the three dimension spans, then export SVG, DXF
and PDF. Run `npm test -- gift-box-with-window` for fixture checks.
Custom proportions and stock allowances are unverified. Only the reference size,
thickness and 3 mm bleed select the measured bleed curve. Other cases use the
engine offset. No paired DXF, alternate stock exports, editable window profile,
3D verification or production approval is recorded.

## Corrugated stock observations

At unchanged manufacture dimensions 180 × 100 × 210 mm the public editor's Info
panel reported 578 × 598 mm for N, F, E, B, C and BE. Details reported 5 mm
bleed and the same 19 / 22 / 158 mm glue, lock and gable dimensions. See
the stock cases in `gift-box-with-window.test.ts` for the recorded calipers
and K3, MT, BR and RY. The 1 mm free-edge deduction, relief
transitions and hook construction are inferred from the sheet size and controls.
No corrugated vector export has been compared. Custom calipers are estimates.

Read again on 2026-12-23. The overall size does not follow the board on Pacdora: 578.5 × 598 on every paper,
578 × 598 on every flute, and the same here. The board changes the flaps and the line lengths:

| Stock | Board mm | Pacdora cut | Pacdora crease | SD | K3 | MT | BR | RY | M2 | K2 |
|---|---|---|---|---|---|---|---|---|---|---|
| art 200 g | 0.2 | 2978.02 | 3427 | | | | | | | |
| white 350 g | 0.5 | 2977.14 | 3421.81 | 1 | 22.5 | 15 | 0.5 | 0.3 | | |
| white 400 g | 0.55 | 2976.99 | 3421.03 | | | | | | | |
| N | 1 | 2975.36 | 3412.34 | 2 | 22.5 | 15 | 0.5 | 0.3 | | |
| F | 1.2 | 2975.37 | 3409.22 | 2.4 | 22.5 | 15 | 0.5 | 0.3 | | |
| E | 1.5 | 2973.16 | 3401.46 | 3 | 22 | 15 | 1 | 0.7 | 51 | 50 |
| B | 3 | 2961.06 | 3369.28 | 6 | 21.5 | 0 | 2 | 1.3 | 52 | 50.5 |
| C | 4 | 2958.78 | 3350.11 | 8 | 21 | 0 | 2.5 | 1.7 | 52.5 | 51 |

Against paper, the local flute cut is 1 to 6 mm longer and the crease 1 to 4 mm off, in the small corner reliefs.

## Range check, 2026-12-28

19 sizes, all match. See [range-check.md](range-check.md). Where an older line above calls a size rule a guess, the range check takes its place.
