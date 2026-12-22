# Tray boxes with handles 120290

On 21 December 2026 the [signed-in Pacdora editor](https://www.pacdora.com/dielines-detail/custom-dimensions-tray-boxes-handles-dieline-120290) opened at 90.6 × 60.6 × 40.6 mm in Manufacture dimensions with 350 gsm white paperboard at 0.5 mm. The [catalogue entry](../pacdora-catalogue-added-2026-12-21.csv) identifies local slug `tray-boxes-handle`, model 823 and stock 103. Other selections use the editor's displayed grade and caliper. Numeric stock IDs for these selections were unavailable. No flap options were changed. The base commit was `448676c`.

## Status

The 22 December 2026 follow-up completed the 2D comparison for all 18 stock choices, including custom Art at its initial 0.2 mm and a manually entered 0.5 mm, and custom corrugated at 1.5 mm and 2 mm. Those two additional calipers do not count as separate stock choices. The external closed pose comparison covers White 350 only.

All samples have a 430.6 mm knife height. Paper has 3 mm bleed and corrugated board has 5 mm. The sheet width and locking features below come from the visible editor paths. The Kraft 190 measurement uses the repeated selection at 298.1 mm. The first selection still displayed the Kraft 120 drawing and was discarded. Repeating F after custom 2 mm confirmed that N and F share their 297.4 mm paths.

| Stock | Thickness (mm) | Knife width (mm) | Locks |
| --- | ---: | ---: | --- |
| White 210 | 0.27 | 298.1 | Slits |
| White 250 | 0.35 | 298.0 | Slits |
| White 300 | 0.42 | 297.9 | Slots |
| White 350 | 0.50 | 297.8 | Slots |
| White 400 | 0.55 | 297.7 | Slots |
| Custom White | 0.50 | 297.8 | Slots |
| Kraft 120 | 0.14 | 298.3 | Slits |
| Kraft 190 | 0.26 | 298.1 | Slits |
| Kraft 250 | 0.33 | 298.0 | Slits |
| Kraft 350 | 0.46 | 297.8 | Slots |
| Custom Kraft | 0.50 | 297.8 | Slots |
| Art 200 | 0.20 | 298.2 | Slits |
| Art 350 | 0.32 | 298.0 | Slits |
| Custom Art | 0.20 | 298.2 | Slits |
| Custom Art, manual | 0.50 | 297.8 | Slots |
| N-flute | 1.00 | 297.4 | Slots |
| F-flute | 1.20 | 297.4 | Slots |
| E-flute | 1.50 | 296.4 | Slots |
| Custom corrugated | 1.50 | 296.4 | Slots |
| Custom corrugated, manual | 2.00 | 296.4 | Slots |

## Flat pattern

The [normalized measurements](../../resources/js/lib/dieline/reference/tray-handles-120290-editor.json) retain independent cut, bleed and face paths, 16 scores and the sheet dimensions per selection. Circular arcs with equal radii were normalized to zero rotation. The bleed path has a margin on both axes which the generator subtracts once.

The original 91 × 61 × 41 mm catalogue seed opens the [measured preset](../../resources/js/lib/dieline/styles/handle120290Profile.ts) on a fresh selection. Choosing custom White after White 400 starts at the observed 0.5 mm. Choosing custom Art after Art 350 starts at 0.2 mm. Its manual 0.5 mm sample has rounded slots in place of the slits. Saved drawings without the marker keep their original geometry. Resizing, changing flap options and using an unmeasured caliper use the existing generator.

The 0.5 mm white stock yields 297.8 × 430.6 mm. Each handle has a 50 mm diameter hole centred on the sheet's vertical centre line, 36 mm from the end. The outer handle radius is 36 mm. The [generator](../../resources/js/lib/dieline/styles/handle120290Editor.ts) includes the apex of each arc to preserve the exact overall height. The 210 and 250 gsm white grades have a 26 mm slit at each tab, represented by a doubled-back line in the reference. The flat knife draws this line once. At 300 gsm the opening becomes a 6 mm wide rounded slot. The two tab hinges move as the stock changes.

## Fold geometry

The [closed reference](../../resources/js/fixtures/dielines/tray-handles-120290-demo.json) retains the 13 face transforms from the [public demo](https://cloud.pacdora.com/demoProject/120290.json), whose mesh depths were 0.5 mm and whose sheet was 297.8 × 430.6 mm. Each transform is expressed in the local axes of the base mesh B, then converted from `(x,y,z)` to the preview's `(-x,z,y)`. The fixture composes each hinge and face matrix down the scene tree starting at B. It uses the midpoint of the extrusion, 0.25 mm from the surface, and measures height from the base midplane. The stored origin is the transformed sheet origin for that face. Its two unit vectors follow increasing sheet x and y.

For White 350, all 13 closed normals agree to within 0.001°. The two transforms place every sampled face vertex and hole boundary point within 0.001 mm of each other. These are numerical checks of the closed transforms only. Camera, textures, timing and other stocks' folded poses still need visual comparison.

The four gussets fold about their diagonal scores. Their four other edges stay joined to the side walls and suppress exposed flute on both sides of each score. As a cover rises through angle c, the tangent of half the wall angle equals sin(c), while the tangent of half the diagonal angle equals √2 tan(c). The final angles include the small offsets measured in the demo. The left tab closes first, then the right tab and the two handles. This order is a local choice.

The [regression](../../resources/js/lib/dieline/handle120290Editor.test.ts) switches material through the editor store, checks the score joins, compares both handle holes and all face boundaries individually, and compares the exported DXF with the editor paths sampled by an independent SVG reader. The bidirectional 0.02 mm tolerance accommodates curve sampling and rounding. The collision test uses a 0.025 mm plane tolerance and a 0.1 mm inside margin over 201 local fold positions. It reuses a run only for identical panel arrays.

Across the paired DXF comparisons, the largest sampled deviations were 0.002770 mm for cuts, 0.000534 mm for creases and 0.005735 mm for bleed. Recheck with `npm test -- --maxWorkers=1 handle120290Editor.test.ts`.
