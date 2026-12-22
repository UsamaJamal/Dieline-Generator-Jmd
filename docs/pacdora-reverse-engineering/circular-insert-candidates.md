# Circular Insert Tray Box · 310016

The product `box-insert` uses [Pacdora 310016](https://www.pacdora.com/dielines-detail/custom-dimensions-buffering-six-dieline-310016). The 22 December 2026 comparison used the live editor in Manufacture mode with millimetres. The repository baseline was `448676c`.

## Reference and dimensions

The 300 × 200 × 60 mm opening drawing has six 60 mm holes centred at X 120, 210 and 300 mm and Y 115 and 205 mm on a 420 × 320 mm sheet. It agrees with the [older drawing](../../resources/js/lib/dieline/insertPacdora.test.ts) on those dimensions. The older drawing alone does not identify the stock or certify the bleed. Candidate 310011 showed three holes in a single row.

At 180 × 120 mm the editor changed a 30 mm height to 40 mm on E-flute and 210 g white board. The new catalogue preset uses the approved 40 mm height. Existing saved 30 mm designs retain their original 240 × 180 mm sheet. The new sheet is 260 × 200 mm before the 5 mm bleed.

## Observed stock changes

The starting settings were X 3, Y 2, RR 18 mm, A 18 mm and B 15 mm. Changing the material can reduce the hole count even though the 36 mm diameter stays constant. Coordinates in mm start at the top left of the cut sheet.

| Stock | Holes | X centres | Y centres | Corner relief |
| --- | ---: | --- | --- | --- |
| 13 paper samples, N, F, E and custom corrugated | 6 | 76, 130, 184 | 73, 127 | Sample thickness |
| B at 3 mm | 3 | 80, 130, 180 | 100 | 1.5 mm |
| C and BE at 4 mm | 2 | 93, 167 | 100 | 1.5 mm |

The [reference fixture](../../resources/js/lib/dieline/reference/insert-310016-editor.json) records each visible cut path, score, face, bleed outline and caliper. The [stock tests](../../resources/js/lib/dieline/insert310016Stocks.test.ts) exercise material switching, including returning to E-flute. They compare the local DXF in both directions with the captured geometry, including every hole, all four creases and the bleed. Maximum sampled differences were 0.002824 mm for cuts, 0.000001 mm for creases and 0.000015 mm for bleed. All 20 samples passed within 0.02 mm. Custom materials cover one thickness each. Other inputs and visual 3D matching remain unverified.
