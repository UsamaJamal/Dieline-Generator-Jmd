# Inserts & Dividers 310260 · selected materials

The [Pacdora editor](https://www.pacdora.com/dielines-detail/custom-dimensions-inserts-dividers-dieline-310260) and local `inserts-dividers` product use **52 × 52 × 150 mm Manufacture**. This comparison used the working tree based on `448676c2136601f48f154ec0a17b9d533dd667e1` and the original flap settings. The material menu on 22 December 2026 offered 21 selections at this size. Kraft 120g was unavailable. The catalogue keeps its earlier selection rules for unmarked saved drawings.

The [E-flute archive](inserts-dividers-310260.md) retains the native 225 × 150 mm comparison. The [additional editor measurements](../../resources/js/lib/dieline/reference/inserts-dividers-310260-stocks.json) preserve the cut, score, bleed and face outlines for the selected stock and thickness shown in the 22 December editor. The length, height and width on the drawing read 52, 150 and 52. In each drawing the three full wall spans measure 52 mm and the marks at 15 and 135 mm leave matching end bands.

## Recorded allowances

The centre line of each locking pair is the crease through the midpoint of the two corresponding slits. Each leaf spans half the slit length. The last wall ends short of the nominal width of four 52 mm walls and the 18 mm glue flap. The [grade table](../../resources/js/lib/dieline/styles/divider310260Profile.ts) stores that trim and the leaf length independently. For example White 350g and White 400g each trim 0.5 mm, while their leaves measure 25.5 and 25 mm respectively. The glue flap uses a 15° bevel on each end.

All dimensions are in millimetres. The flat height is 150 mm for each grade. The three error columns report the largest sampled deviation in either direction, rounded upward to six decimal places.

| Stock | Caliper | Leaf length | Last wall trim | Flat width | Cut | Crease | Bleed |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| art-200g | 0.2 | 25.5 | 0.5 | 225.5 | 0.000083 | 0.000001 | 0.000436 |
| art-350g | 0.32 | 25.5 | 0.5 | 225.5 | 0.000083 | 0.000001 | 0.000436 |
| art-custom | 0.2 | 25.5 | 0.5 | 225.5 | 0.000083 | 0.000001 | 0.000436 |
| corrugated-a | 5 | 21 | 2 | 224 | 0.000083 | 0.000001 | 0.000436 |
| corrugated-b | 3 | 23 | 1 | 225 | 0.000083 | 0.000001 | 0.000436 |
| corrugated-be | 4 | 22 | 1 | 225 | 0.000083 | 0.000001 | 0.000436 |
| corrugated-c | 4 | 22 | 1 | 225 | 0.000083 | 0.000001 | 0.000436 |
| corrugated-custom | 1.5 | 24.5 | 1 | 225 | 0.000083 | 0.000001 | 0.000436 |
| corrugated-e | 1.5 | 24.5 | 1 | 225 | 0.000083 | 0.000001 | 0.000436 |
| corrugated-f | 1.2 | 24.5 | 1 | 225 | 0.000083 | 0.000001 | 0.000436 |
| corrugated-n | 1 | 25 | 1 | 225 | 0.000083 | 0.000001 | 0.000436 |
| kraft-190g | 0.26 | 25.5 | 0.5 | 225.5 | 0.000083 | 0.000001 | 0.000436 |
| kraft-250g | 0.33 | 25.5 | 0.5 | 225.5 | 0.000083 | 0.000001 | 0.000436 |
| kraft-350g | 0.46 | 25.5 | 0.5 | 225.5 | 0.000083 | 0.000001 | 0.000436 |
| kraft-custom | 0.5 | 25.5 | 0.5 | 225.5 | 0.000083 | 0.000001 | 0.000436 |
| white-210g | 0.27 | 25.5 | 0.5 | 225.5 | 0.000083 | 0.000001 | 0.000436 |
| white-250g | 0.35 | 25.5 | 0.5 | 225.5 | 0.000083 | 0.000001 | 0.000436 |
| white-300g | 0.42 | 25.5 | 0.5 | 225.5 | 0.000083 | 0.000001 | 0.000436 |
| white-350g | 0.5 | 25.5 | 0.5 | 225.5 | 0.000083 | 0.000001 | 0.000436 |
| white-400g | 0.55 | 25 | 0.5 | 225.5 | 0.000083 | 0.000001 | 0.000436 |
| white-custom | 0.5 | 25.5 | 0.5 | 225.5 | 0.000083 | 0.000001 | 0.000436 |

## Verification

Run `npm test -- --maxWorkers=1 divider310260Stocks.test.ts`. The [test](../../resources/js/lib/dieline/divider310260Stocks.test.ts) applies each picker grade to a fresh catalogue drawing. It checks the tab settings, four horizontal slits, 16 physical scores, 13 flat regions in the SVG and 5 mm bleed. The independent reference reader removes the 5 mm translation from the print margin and reverses the DXF vertical axis. The comparator aligns the two cut origins and samples each of the three layers in both directions within 0.02 mm to allow for export rounding. Switching back to E-flute restores the archived drawing.

The [generator](../../resources/js/lib/dieline/styles/inserts-dividers.ts) selects the measured dimensions only for the marked preset, its selected stock and its actual recorded caliper. Changed sizes, manual flap overrides, other calipers and unmarked drawings keep their existing calculations. These checks cover the 2D layers.
