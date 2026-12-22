# Square drawer gift box 36201101

On 21 December 2026 the [Pacdora drawing](https://www.pacdora.com/dielines-detail/custom-dimensions-square-drawer-box-flat-square-box-dieline-36201101) for `square-drawer-gift-box` opened at 100 × 100 × 25 mm. The local seed at baseline `448676c` is 210 × 210 × 60 mm. I entered that size in Manufacture mode with the standard flaps. The Basic panel showed Custom thickness (0.5–4 mm), initially 2 mm. The editor did not show a separate wrap stock selector. The catalogue records material 48. Each thickness below was observed separately in the live editor.

| Custom core, mm | Drawer board | Outer wrap | Floor liner | Sleeve board | Sleeve wrap |
|---|---|---|---|---|---|
| 1.5 | 330 × 330 | 462.3 × 462.3 | 206 × 206 | 297.5 × 560 | 299.4 × 581.8 |
| 2 | 330 × 330 | 462.3 × 462.3 | 205 × 205 | 299 × 564 | 301.4 × 585.8 |
| 2.5 | 330 × 330 | 462.3 × 462.3 | 204 × 204 | 300.5 × 568 | 303.4 × 589.8 |
| 3 | 330 × 330 | 462.3 × 462.3 | 203 × 203 | 302 × 572 | 305.4 × 593.8 |

## Measurements

The [recorded layers](../../resources/js/lib/dieline/reference/rigid-36201101.json) store the visible SVG cut paths with circular arcs, red crease line endpoints as x1,y1,x2,y2, and green print contours. All coordinates are in mm, positive Y down. The three print contours include a 3 mm shift on both axes. The export subtracts that shift to align with the local cut origin. No bleed is recorded on either board. The editor displays five separate sheets. Their combined layout in this editor is local.

The 330 mm tray board has corner bridges 3 to 6 mm from the edges on the 1.5 mm core and 4 to 8 mm on the other three. At each thickness the drawer wrap keeps its outside dimensions as the crease over the rim widens by the same amount that the return shortens. The sleeve locking teeth project at one end and recess at the other. The liner clears the drawer walls. The printed outlines are preserved independently for each thickness, including changes in the number of points where the bleed joins the corner reliefs.

The [regression tests](../../resources/js/lib/dieline/rigidDrawer36201101.test.ts) compare the five cut sizes, path coordinate counts and ordered sums captured from the visible drawings, including all 4 + 32 + 0 + 3 + 16 crease runs. Six-decimal rounding is applied to reference coordinates. The 0.00005 threshold on weighted sums accounts for floating-point addition of those rounded values. It does not imply a physical production tolerance. The tests also check the presence of bleed in three local DXF exports per core and finite preview bounds at open, half closed and closed. An independent DXF comparison, matched 3D views, physical fit, other calipers, other sizes and separately named wrap grades remain unverified.

Only a fresh factory selection with its standard marker, unchanged 16 mm turn-in, 1.5 mm clearance and ribbon pull can use the four profiles. The generic drawer, unmarked saved designs and altered inputs keep the existing parametric generator.

## Piece overlays on 21 December 2026

[Independent sampling of the recorded editor SVGs](../../resources/js/lib/dieline/drawerSvgOverlay.test.ts) against local single-piece DXFs passed for 20 outlines, 16 sets of scores and 12 print margins across the 1.5, 2, 2.5 and 3 mm board selections. The [part results](../pacdora-drawer-parts-2026-12-21.json) keep absent board bleed and liner scores separate. All eight local finish selections retained the same 2 mm cutting data. This verifies the four core configurations only. Wrap appearance, the combined sheet layout and matching 3D views still need separate checks.
