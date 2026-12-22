# Open Square Mailer Box 15001001

The local product `open-square-mailer-box` uses the `square-mailer` style.
The working tree is based on `448676c2136601f48f154ec0a17b9d533dd667e1`.
On 21 December 2026, the [Pacdora editor for 15001001](https://www.pacdora.com/dielines-detail/custom-dimensions-square-shipping-box-square-tuck-front-box-dieline-15001001)
showed Manufacture dimensions of 150 × 150 × 50 mm, E-flute (`corrugated-e`),
and 1.5 mm thickness. The displayed thickness range was 1.1 to 2 mm.
All flap controls were left at their defaults.

## Verified drawing

The [saved measurements](../../resources/js/lib/dieline/reference/square-15001001-editor.json)
come from the editor's visible SVG. The drawing has its front wall above
the base and its lid below it. The cut spans 363 × 450 mm, in agreement with
the earlier Illustrator measurements. The fixture retains 19 face contours,
22 score lines and the 5 mm print margin. The editor repeats each slot in
its cut paths. The local sheet has four distinct 5 × 30 mm slots on 60 mm
centres, interrupting the two side creases. The returns have a 5 mm rim.
The front ears meet the 2.5 mm chamfers at 447.5 mm from the top of the sheet.

The fixture normalizes 180° axis-aligned arcs to 0° and stores coordinates
to eight decimal places. The bleed transform subtracts 5 mm on both axes.
The [regression test](../../resources/js/lib/dieline/square15001001Editor.test.ts)
uses a separate SVG reader and DXF writer for the reference. It compares
the local export in both directions within 0.02 mm to allow for chord
sampling and DXF rounding. The generator constructs the cut from panels
and uses the measured quadratic bleed at the default 5 mm margin.

| Layer | Prior maximum error in mm | Corrected maximum error in mm |
| --- | ---: | ---: |
| Cut including slots | 0.080189 | 0.006185 |
| Creases | 0.005 | <0.000001 |
| Bleed | Missing in DXF | 0.003762 |

Only a fresh catalogue selection with this stock, size and thickness
uses the measured chamfer, finer arc divisions and print margin.
Changing bleed alone preserves the knife and score geometry. Earlier saved
designs, edited flaps and other calipers keep their existing calculations.

## Local folding checks and limits

All four locking tabs enter separate slots in the closed pose. The lid lies
50 mm above the base. No panel crossings were detected at 501 positions
using a 0.025 mm plane tolerance and a 0.1 mm inside margin. These checks
model the fold planes. Visual agreement with Pacdora at matching camera
positions, material appearance and animation timing remain unverified.

The [22 December stock comparisons](square-mailer-15001001-stocks.md) cover all 18 local selections at their default calipers. Other thicknesses and alternate sizes still need paired drawings.
The local selector test changes between E-flute, White 350 and B-flute
and returns to E-flute to check regeneration of the net and folded pose.

Run `npm test -- --maxWorkers=1 square15001001Editor.test squareMailerPacdora.test`
to check the new profile and the archived Illustrator geometry.
