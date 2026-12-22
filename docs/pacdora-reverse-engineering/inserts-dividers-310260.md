# Inserts & Dividers 310260

The 22 December 2026 Pacdora Library search for 310260, result thumbnail
and Replace action identified the local `inserts-dividers` product. The
[replacement template URL](https://www.pacdora.com/dielines-detail/custom-dimensions-inserts-dividers-dieline-310260)
and geometry confirm the same design. The Chrome tab title retained the
initial 100010 template number after replacement. The reference identity
comes from the library result, replacement URL, selected stock, dimensions
and drawing. Baseline commit `448676c`.

The public editor at 01:54 PKT displayed Manufacture, E-flute and 1.5 mm
under Custom thickness. Its labelled length, width and height fields read
52 × 52 × 150 mm. The drawing text order of 52, 150, 52 means length,
height and width. The native file confirms three 52 mm wall spans, a 51 mm
closing wall and 150 mm height. Default options give an 18 mm glue flap
with 15° bevels, 15 mm end bands and two locking pairs with 24.5 mm leaves.
The 225 × 150 mm sheet has 5 mm bleed including the glue flap.

## Native drawing

The authorized archive file `inserts_dividers_52×52×150_mm.dxf` identifies
Pacdora as creator. Its original SHA-256 is
`ab5b5ea056b1e148f95003b9d811300df2bf273e06567fd42f9be046c67e3c38`.
The [geometry fixture](../../resources/js/fixtures/dielines/inserts-dividers-310260-52x52x150-corrugated-e-reference.dxf)
retains the millimetre units and every ENTITIES line in original order,
including the original layer names and endpoint precision. It omits account
metadata, duplicate block definitions and unused object handles. Comparing
the original file and the fixture against the same local export gave
identical comparison reports.

The [native regression](../../resources/js/lib/dieline/divider310260Native.test.ts)
picks E-flute, switches to White 350 and back to E-flute. It checks the
Manufacture mode and compares the resulting exported DXF to the fixture
in both directions. With the comparator at 0.02 mm and a stricter 0.001 mm
assertion for these straight segments, the observed maxima rounded up were
0.000083 mm on 10 cut lines, 0.000001 mm on 16 scores and 0.000436 mm on
six bleed lines. The printable geometry already matched the reference.

## Local folding

The uncut return edges run from y = 15 to 135 mm at x = 94.5 and 198.5 mm.
In the measured geometry the preview now treats both sides of each edge as
joined. The horizontal slits remain exposed cuts. This changes edge
rendering only, leaving the existing panels, fold motion and DXF intact.
The setting guard uses the physical dimensions and caliper. A custom 1.5 mm
board with identical geometry also shares this visual seam treatment.

At 501 positions the eight tree hinges and both return joins stayed attached
within 0.000001 mm. The zero-thickness crossing check used a 0.002 mm plane
tolerance and 0.01 mm inside margin. It found no crossings. The closed
centre planes span 52 × 52 × 150 mm and the glue flap sits one layer
inward. No matched Pacdora fold views were available. The [additional stock checks](inserts-dividers-310260-stocks.md) list each verified flat drawing and the currently available stock choices. Matched 3D appearances remain unverified.
