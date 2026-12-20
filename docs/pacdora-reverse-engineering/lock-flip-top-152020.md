# Lock Flip Top — Pacdora 152020

Source: https://www.pacdora.com/dielines-detail/custom-dimensions-flip-top-boxes-lock-flip-top-dieline-152020
Local generator: `resources/js/lib/dieline/styles/lock-flip-top.ts` (`flip-top` + `options.lockFlipTop`)
Test: `resources/js/lib/dieline/lockFlipTop.test.ts`
DXF evidence (default stock, 0.5 mm): `resources/js/fixtures/dielines/lock-flip-top-152020-151.6x100.6x60.6-white-350g-0.5mm-reference.dxf`

## Problem

`generateLockFlipTop` built every panel from L/W/D only, so changing the material (board thickness)
did not change the dieline.

## How it was measured

Pacdora editor, size 151.6 × 100.6 × 60.6 mm, size mode "Manufacture dimensions", material
"Custom corrugated board" with the custom thickness field (allowed range 0.5–3 mm). Values are read
from the on-screen dieline SVG: crease lines (`#fa0000`) and the cut path bounding box (`#2028b0`),
both in mm. The SVG redraws a few seconds after the thickness changes and a typed value does not
always apply, so each row's true caliper was confirmed from the lid length (W − t). Named stocks
(350 g paperboard 0.5 mm, N-flute 1 mm, B-flute 3 mm) gave the same geometry as the custom field at
the same caliper.

An earlier version of this note claimed a linear rule (side wall = D − (t − 0.5), front wall the
same). That came from readings taken before the SVG had redrawn and was wrong; the table below
replaces it.

## Measured table

| t (mm) | overall W | overall H | glue flap | side wall | lid (crease to crease) | rear wall | front wall |
|---|---|---|---|---|---|---|---|
| 0.5 | 304.8 | 346.9 | 16 | 60.6 | 100.1 | 60.6 | 60.6 |
| 0.8 | 304.8 | 346.6 | 16 | 60.6 | 99.8 | 60.6 | 60.6 |
| 1.0 | 304.8 | 346.4 | 16 | 60.6 | 99.6 | 60.6 | 60.6 |
| 1.2 | 304.8 | 346.2 | 16 | 60.6 | 99.4 | 60.6 | 60.6 |
| 1.3 | 304.8 | 346.1 | 16 | 60.6 | 99.3 | 60.6 | 60.6 |
| 1.4 | 304.8 | 346.0 | 16 | 60.6 | 99.2 | 60.6 | 60.6 |
| 1.5 | 302.8 | 345.9 | 16 | 59.6 | 99.1 | 60.6 | 60.6 |
| 1.8 | 302.8 | 345.6 | 16 | 59.6 | 98.8 | 60.6 | 60.6 |
| 2.0 | 302.8 | 345.4 | 16 | 59.6 | 98.6 | 60.6 | 60.6 |
| 2.2 | 303.8 | 345.2 | 16.5 | 59.6 | 98.4 | 60.6 | 60.6 |
| 2.5 | 303.8 | 344.9 | 17 | 59.1 | 98.1 | 60.6 | 60.6 |
| 3.0 | 304.8 | 344.4 | 18 | 58.6 | 97.6 | 60.6 | 60.6 |

Base L × W = 151.6 × 100.6 in every row. Tuck flap 25 mm above its crease in every row.

## Rule implemented

- base L × W, rear wall, front wall: fixed (D for the walls)
- lid, rear crease to tuck crease: `W − t`
- side walls: `D` for t < 1.5, otherwise `D − max(1, floor½(t − 1))`
- glue flaps: `16 + max(0, round½(2·(t − 2)))`

`floor½`/`round½` round to 0.5 mm. The local generator reproduces the table for these dimensions
and for the overall width and height (test `matches the Pacdora 152020 panel sizes`; the 1.3 mm row
is not in the test).

The lid length at 0.5 mm changed with this work: the local lid was 99.35 mm crease to crease
(overall height 346.15), Pacdora's is 100.1 (346.9). The folded lid now stands 0.25 mm proud of the
base width at 0.5 mm board, and the fold test expects that.

## Not replicated / not verified

- Dust-flap details also change with caliper in Pacdora and are not reproduced. Measured: the dust
  hinge sits inboard of the base edge by 0.5 (t = 0.5), 1 (0.8–2.2), 1.5 (2.5), 2 (3.0) mm; the
  hinge end gaps (rear top / rear bottom / front top / front end) are 1.5/1/1/2 at 0.5 mm,
  2/1.5/1.5/3 for 0.8–1.5 mm, and (5 − inset)/2.5/2.5/5 from 1.8 mm. The local dust flaps keep the
  earlier 2 mm setback at both ends and a hinge on the base edge at every caliper.
- The wall creases overrun the base edge by 0.5 mm (≤ 1.5 mm), then 1.5/1/0.5 mm at 1.8–2.2/2.5/3.0;
  not reproduced.
- Exact thresholds are bracketed only: side-wall step between 1.4 and 1.5 mm, dust regime changes
  between 0.5–0.8 and 1.5–1.8 mm.
- Pacdora offers 0.5–3 mm for this box. The app's thicker flutes (C 4 mm and up) extrapolate the
  rule and have no Pacdora reference.
- Pacdora's named flute calipers differ from the app's (Pacdora N-flute = 1.0 mm, app 0.8 mm), so
  the same material name can give a slightly different dieline until the calipers are aligned.
- Only the 151.6 × 100.6 × 60.6 size was measured; how the allowances scale with other sizes is
  unverified.
- "Inside" and "Outside" size modes are not implemented in the app and were not measured.
- The cut path outline (corner radii, tuck shoulders, slit shapes) was not compared point by point
  with the DXF.

## Parity status

Panel sizes and overall extents: verified against Pacdora at 12 calipers for one size.
Dust-flap and slit detail: measured, not matched. Do not mark this template as fully matched.
