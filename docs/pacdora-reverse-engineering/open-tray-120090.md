# Open Tray 120090, 22 December 2026

The local `tray` route maps to [Pacdora 120090](https://www.pacdora.com/dielines-detail/custom-dimensions-tray-boxes-thick-tray-dieline-120090).
The implementation starts from commit `448676c`. The [public editor vectors](../../resources/js/lib/dieline/reference/open-tray-120090-editor.json)
record the default 1 mm N-flute at 306 × 201 × 51.5 mm Manufacture dimensions. The visible size labels
are ordered length, height and width. The rectangular base and rollover creases corroborate the inputs.
The two 3 mm rims, 50 mm inner walls, 150 mm floor returns, four corner ears and 1 mm inner setbacks
are from the unedited faces and scores. The bleed SVG has a 5 mm margin on both axes.

## Stock checks

The [N-flute comparison](../../resources/js/lib/dieline/openTray120090Editor.test.ts) checks the
815 × 304 mm original. The [stock checks](../../resources/js/lib/dieline/openTray120090Stocks.test.ts)
start with the fresh product, change material in the editor and compare the flat sheet exported by
the editor. They cover 21 of the 21 enabled selections. The label and thickness control in the
signed-in editor identify each [additional drawing](../../resources/js/lib/dieline/reference/open-tray-120090-stocks.json).
The factory flaps were left unchanged. The 14 score positions and 15 white face outlines give the
rim widths, setbacks and floor returns at the indicated thickness. The bleed offsets on both axes
measure 5 mm. Each custom selection represents one caliper.

The [stock profiles](../../resources/js/lib/dieline/openTray120090Profile.ts) construct the outer
cut and bleed by reflecting a quarter around both axes. On 5 mm A-flute the 11 mm gap between
each corner ear and its return leaves a 1 mm channel after both 5 mm offsets. Intersecting those
edges with the sloped rim offset reproduces the channel. The smaller boards close the gap. The DXF comparisons use an independent SVG
parser with 0.0005 mm chord error and compare both directions within 0.02 mm. The last three columns
give upper bounds on sampled differences in millimetres.

| Stock | Caliper (mm) | Net (mm) | Cut | Crease | Bleed |
|---|---:|---:|---:|---:|---:|
| art-200g | 0.2 | 817.4 × 304 | 0.002305 | 0.000001 | 0.000057 |
| art-350g | 0.32 | 817.12 × 304 | 0.002305 | 0.000001 | 0.000043 |
| art-custom | 0.2 | 817.4 × 304 | 0.002305 | 0.000001 | 0.000057 |
| corrugated-a | 5 | 804 × 304 | 0.014465 | 0.000001 | 0.000043 |
| corrugated-b | 3 | 810 × 304 | 0.009667 | 0.000001 | 0.000043 |
| corrugated-be | 4 | 807 × 304 | 0.012019 | 0.000001 | 0.000043 |
| corrugated-c | 4 | 807 × 304 | 0.012019 | 0.000001 | 0.000043 |
| corrugated-custom | 1.5 | 814 × 304 | 0.004730 | 0.000001 | 0.000043 |
| corrugated-e | 1.5 | 814 × 304 | 0.004730 | 0.000001 | 0.000043 |
| corrugated-f | 1.2 | 814.2 × 304 | 0.002305 | 0.000001 | 0.000057 |
| corrugated-n | 1 | 815 × 304 | 0.002305 | 0.000001 | 0.000043 |
| kraft-190g | 0.26 | 817.26 × 304 | 0.002305 | 0.000001 | 0.000036 |
| kraft-250g | 0.33 | 817.08 × 304 | 0.002305 | 0.000001 | 0.000057 |
| kraft-350g | 0.46 | 816.76 × 304 | 0.002305 | 0.000001 | 0.000036 |
| kraft-custom | 0.5 | 816.6 × 304 | 0.002305 | 0.000001 | 0.000050 |
| white-210g | 0.27 | 817.22 × 304 | 0.002305 | 0.000001 | 0.000050 |
| white-250g | 0.35 | 817 × 304 | 0.002305 | 0.000001 | 0.000043 |
| white-300g | 0.42 | 816.82 × 304 | 0.002305 | 0.000001 | 0.000057 |
| white-350g | 0.5 | 816.6 × 304 | 0.002305 | 0.000001 | 0.000050 |
| white-400g | 0.55 | 816.5 × 304 | 0.001561 | 0.000001 | 0.000064 |
| white-custom | 0.5 | 816.6 × 304 | 0.002305 | 0.000001 | 0.000050 |

The new layers apply only to a fresh, unmodified 120090 at the measured dimensions and caliper.
Saved designs and edited trays retain their existing geometry. The N-flute editor uses the existing
15 measured faces for print and preview. The additional comparisons cover flat layers only.

## Local folding checks

The corner ears sit half a board further inward in the closed view, allowing for the 0.5 mm crease
setback and the 1 mm caliper. Both 150 mm returns meet at the centre. A 501-position local test checks
for centre-plane crossings with 0.002 mm plane tolerance and 0.01 mm inside margin. Both sides of each
joined hinge are classified as plain edges. The exposed back edge is still eligible for flute.

The [public demo](https://cloud.pacdora.com/demoProject/120090.json) has the same sheet size and
caliper. Its [face bounds and closed normals](../../resources/js/fixtures/dielines/open-tray-120090-demo.json)
use the base mesh H as the reference frame. The demo has 2.5 mm rims and 150.5 mm returns,
so it cannot verify exact placement of the editor's 3 mm rims and 150 mm returns. The 15 face
directions differ by up to 0.56 degrees. Matched camera views, motion timing, board texture and
physical assembly remain unverified.
