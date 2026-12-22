# Pizza Box with Lock 156216 · editor comparison

The [Pacdora editor](https://www.pacdora.com/dielines-detail/pizza-box-with-lock-dieline-156216-156216) showed **Manufacture dimensions 265 × 267 × 47 mm** for the local `tuck-top-tray` preset, style `hinged-lid-tray`, with standard flaps and no window. This comparison used the working tree based on `448676c2136601f48f154ec0a17b9d533dd667e1`. It covers the two-dimensional drawing and DXF export at the listed stock settings.

On 22 December 2026, each selection was recorded separately from the displayed stock and thickness fields, dimensions, overall sheet labels and rendered SVG. The capture includes every face, cut subpath and score, plus the print outline with its −5 mm translation on each axis. The first White 210g reading still showed the E sheet and was discarded. The replacement agreed with the [earlier measurements](pizza-156216.md) at 360.46 × 729.51 mm.

The [editor drawings](../../resources/js/lib/dieline/reference/pizza-156216-editor.json) and [5 mm print margins](../../resources/js/lib/dieline/reference/pizza-156216-bleeds.json) use up to eight decimals. A 180° axis rotation on an ellipse becomes its equivalent 0° orientation. The [original E drawing](../../resources/js/lib/dieline/reference/default-156216-editor.json) remains a separate control. Repeated dimensions across stocks reflect independent selections.

## Measured results

All values below are in millimetres. The last three columns give the largest sampled deviation in either direction, rounded upward to six decimals.

| Stock | Caliper | Flat width × height | Cut | Crease | Bleed |
| --- | ---: | ---: | ---: | ---: | ---: |
| art-200g | 0.2 | 360.6 × 729.6 | 0.019562 | 0.000251 | 0.001331 |
| art-350g | 0.32 | 360.36 × 729.46 | 0.019562 | 0.000251 | 0.001351 |
| art-custom | 0.2 | 360.6 × 729.6 | 0.019562 | 0.000251 | 0.001331 |
| corrugated-a | 5 | 351 × 715 | 0.019715 | 0.000126 | 0.001510 |
| corrugated-b | 3 | 355 × 720 | 0.019741 | 0.000141 | 0.001519 |
| corrugated-be | 4 | 353 × 717.5 | 0.019728 | 0.000433 | 0.001487 |
| corrugated-c | 4 | 353 × 717.5 | 0.019728 | 0.000433 | 0.001487 |
| corrugated-custom | 1.5 | 358 × 723 | 0.019558 | 0.000042 | 0.001308 |
| corrugated-e | 1.5 | 358 × 723 | 0.019558 | 0.000042 | 0.001308 |
| corrugated-f | 1.2 | 358.6 × 723.9 | 0.019558 | 0.000141 | 0.001307 |
| corrugated-n | 1 | 359 × 725.5 | 0.019558 | 0.000433 | 0.001319 |
| kraft-190g | 0.26 | 360.48 × 729.53 | 0.019562 | 0.000251 | 0.001310 |
| kraft-250g | 0.33 | 360.34 × 729.39 | 0.019562 | 0.000251 | 0.001326 |
| kraft-350g | 0.46 | 360.08 × 728.73 | 0.019562 | 0.000016 | 0.001300 |
| kraft-custom | 0.5 | 360 × 728.6 | 0.019562 | 0.000016 | 0.001304 |
| white-210g | 0.27 | 360.46 × 729.51 | 0.019562 | 0.000251 | 0.001323 |
| white-250g | 0.35 | 360.3 × 729.35 | 0.019562 | 0.000251 | 0.001343 |
| white-300g | 0.42 | 360.16 × 728.76 | 0.019562 | 0.000016 | 0.001344 |
| white-350g | 0.5 | 360 × 728.6 | 0.019562 | 0.000016 | 0.001304 |
| white-400g | 0.55 | 359.9 × 728.05 | 0.019558 | 0.000016 | 0.001324 |
| white-custom | 0.5 | 360 × 728.6 | 0.019562 | 0.000016 | 0.001304 |

## What changes with the stock

- Paperboard has 14 faces, 19 scores and two open locking clefts. The grip is a 10 mm radius circle. The measured front-face and score offset follows twice the difference between the radius and half-chord at half the lip bevel. It is 0.006251 mm for a 0.5 mm bevel and 0.025016 mm for a 1 mm bevel. The score adjustment leaves the shared cut clefts in place. A 48-segment semicircle keeps the grip inside the sampling tolerance.
- Corrugated board has 16 faces, 21 scores and two closed slots. It retains a double crease around the grip. Custom Corrugated matches E at 1.5 mm. Custom White and Kraft match White 350g at 0.5 mm, and Custom Art matches Art 200g at 0.2 mm.
- Each measured 5 mm bleed uses the editor's quadratic print outline. The ordinary offset of the sampled knife edge changed several joins. Production reads the measured margin and the regression checks it with a separate SVG parser and DXF serializer.

## Repeat the comparison

Run `npm test -- --maxWorkers=1 pizza156216Editor.test.ts`. The [test](../../resources/js/lib/dieline/pizza156216Editor.test.ts) selects every enabled stock, compares each face, and checks all 11 knife paths, scores and bleed against the exported DXF. The reference parser samples arcs and quadratic curves at 0.0005 mm chord error. After reversing SVG Y and removing the bleed translation, both exports align on their cut origin. The 0.02 mm tolerance covers sampled curve chords and DXF coordinate rounding. The test also switches back to E and checks saved designs, alternate dimensions, changed tooling and other calipers bypass the new corrections. Different dimensions and custom thicknesses require their own comparisons.
