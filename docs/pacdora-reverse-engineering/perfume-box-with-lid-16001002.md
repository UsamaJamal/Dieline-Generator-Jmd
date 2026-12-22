# Perfume Box with Lid — Pacdora 16001002

## Local style
`lid-base` with `options.perfumeLid` → `generatePerfumeLid` (`resources/js/lib/dieline/styles/perfume-lid.ts`).
Test: `resources/js/lib/dieline/perfumeLid.test.ts`.

## Pacdora reference
- URL: https://www.pacdora.com/dielines-detail/perfume-box-with-lid-dieline-16001002
- Units mm, size mode "Manufacture dimensions", L × W × H = 240 × 200 × 60, default stock E-flute 1.5 mm.
- Read on 2026-12-20 from the on-screen dieline SVG (crease `<line stroke="#fa0000">`, cut path `#2028b0`), after waiting for the redraw and checking the thickness input each time. The lid wall (always 60 + t) confirmed the caliper of every row.
- DXF evidence: `resources/js/fixtures/dielines/perfume-box-with-lid-16001002-240x200x60-e-flute-1.5mm-reference.dxf` (downloaded at E-flute 1.5 mm and compared in the full-layer check below).

## Initial material survey
White Paperboard 210/250/300/350/400 g (0.27/0.35/0.42/0.5/0.55 mm); Kraft Paperboard 120 g (0.14, greyed out), 190/250/350 g (0.26/0.33/0.46), Custom kraft (0.2–0.8 mm); Art Paper 200/350 g (0.2/0.32), Custom art paper; Corrugated N-flute 1.0, F-flute 1.2, E-flute 1.5 (field 1.1–2), B-flute 3.0 (field 2.5–3), Custom corrugated (0.8–3 mm).
The old library has N at 0.8 and F at 0.9. New 16001002 stock selections use N at 1 and F at 1.2 mm.
The drawing depends on the caliper only: Custom kraft 0.8 and Custom corrugated 0.8 gave the same geometry, as did 350 g white 0.5 and Custom kraft 0.5.

## Measured thickness behaviour
Tray (base) never changes size: floor 240 × 200, walls 60, sheet 360 × 320. Only its corner relief changes.

| t (mm) | source | lid floor L | lid floor W | lid wall | relief radius | side-crease inset | lid sheet |
|---|---|---|---|---|---|---|---|
| 0.2 | art 200 g | 240.7 | 200.9 | 60.2 | 1 | 0 | 361.1 × 321.3 |
| 0.24 | custom kraft | 240.93 | 201.17 | 60.24 | 1 | 0 | 361.41 × 321.65 |
| 0.26 | kraft 190 g | 240.97 | 201.23 | 60.26 | 1 | 0.5 | 361.49 × 321.75 |
| 0.27 | white 210 g | 240.99 | 201.26 | 60.27 | 1 | 0.5 | 361.53 × 321.80 |
| 0.32 | art 350 g | — | — | — | — | — | 361.88 × 322.20 |
| 0.33 | kraft 250 g | 241.26 | 201.59 | 60.33 | 1 | 0.5 | 361.92 × 322.25 |
| 0.35 | white 250 g | 241.3 | 201.65 | 60.35 | 1 | 0.5 | 362 × 322.35 |
| 0.42 | white 300 g | 241.59 | 202.01 | 60.42 | 1 | 0.5 | 362.43 × 322.85 |
| 0.46 | kraft 350 g | 241.82 | 202.28 | 60.46 | 1 | 0.5 | 362.74 × 323.2 |
| 0.5 | white 350 g | 241.9 | 202.4 | 60.5 | 1 | 0.5 | 362.9 × 323.4 |
| 0.52 | custom kraft | 241.94 | 202.46 | 60.52 | 1.5 | 0.5 | 362.98 × 323.5 |
| 0.55 | white 400 g | 242.15 | 202.7 | 60.55 | 1.5 | 0.5 | 363.25 × 323.8 |
| 0.6 | custom kraft | 242.25 | 202.85 | 60.6 | 1.5 | 0.5 | 363.45 × 324.05 |
| 0.7 | custom kraft | 242.75 | 203.45 | 60.7 | 1.5 | 0.5 | 364.15 × 324.84 |
| 0.8 | custom kraft / custom corrugated | 243.1 | 203.9 | 60.8 | 1.5 | 1 | 364.69 × 325.5 |
| 1.0 | N-flute | 243.5 | 204.5 | 61 | 1.5 | 1 | 365.5 × 326.5 |
| 1.1 | E field | 243.7 | 204.8 | 61.1 | 1.5 | 1 | — |
| 1.2 | F-flute / E field | 243.9 | 205.1 | 61.2 | 1.5 | 1 | 366.3 × 327.5 |
| 1.3 | E field | 244.1 | 205.4 | 61.3 | 1.5 | 1 | 366.69 × 328 |
| 1.4 | E field | 244.3 | 205.7 | 61.4 | 1.5 | 1 | 367.1 × 328.5 |
| 1.5 | E-flute (default) | 246 | 207.5 | 61.5 | 1.5 | 1 | 369 × 330.5 |
| 1.6 | E field | 246.2 | 207.8 | 61.6 | 1.5 | 1 | 369.4 × 331 |
| 1.7 | E field | 246.4 | 208.1 | 61.7 | 1.5 | 1 | — |
| 1.8 | E field | 246.6 | 208.4 | 61.8 | 2 | 1 | 370.19 × 332 |
| 2.0 | E field | 247 | 209 | 62 | 2 | 1 | 371 × 333 |
| 2.2 | custom corrugated | 247.4 | 209.6 | 62.2 | 2 | 1 | 371.8 × 334 |
| 2.3 | custom corrugated | 249.1 | 211.4 | 62.3 | 2.5 | 2 | 373.69 × 336 |
| 2.4 | custom corrugated | 249.3 | 211.7 | 62.4 | 2.5 | 2 | 374.1 × 336.5 |
| 2.5 | B field | 249.5 | 212 | 62.5 | 2.5 | 2 | 374.5 × 337 |
| 2.8 | B field | 250.1 | 212.9 | 62.8 | 3 | 2 | 375.69 × 338.5 |
| 2.9 | custom corrugated | 250.3 | 213.2 | 62.9 | 3 | 2 | 376.1 × 339 |
| 3.0 | B-flute | 252 | 215 | 63 | 3 | 2 | 378 × 341 |

## Rule (fits every row above)
- Lid floor = (L + 2t + ease) × (W + 3t + ease); lid walls = D + t; lid sheet = floor + 2 × wall each way.
- `ease` = 2 × (t floored to a 0.075 mm grid) for t < 0.75; 2 × (t floored to a 0.75 mm grid) from 0.8 up → 1.5 (0.8–1.4), 3 (1.5–2.2), 4.5 (2.3–2.9), 6 (3.0). At 0.6 mm Pacdora drew 1.05 (seven fine steps, not eight); the generator reproduces that by counting a caliper exactly on a fine grid line as the step below — a single observation.
- Corner relief: a circle of radius `notch` centred on the floor/side-wall crease line, `notch − inset` above the side crease's end; it passes through the crease end, and the corner flap and the long wall both stop `notch` away from that crease. `notch` = 1 (t ≤ 0.5), 1.5 (0.52–1.7), 2 (1.8–2.2), 2.5 (2.3–2.5), 3 (2.8–3.0) → `t ≤ 0.5 ? 1 : max(1.5, round(2t)/2)`.
- `inset` (side-wall crease shorter than W at each end) = 0 (≤ 0.24), 0.5 (0.26–0.7), 1 (0.8–2.2), 2 (2.3–3.0).
- Part gap 15 mm, sheet order tray then lid.

## Problem found
Before: lid fit was `4t` / `5t`, which is right only at 1.5 mm (6 / 7.5) — e.g. at 0.5 mm it drew 242 × 202.5 where Pacdora draws 241.9 × 202.4, at 3 mm 252 × 215 (right by coincidence), at 1.2 mm 244.8 × 206 vs 243.9 × 205.1. The corner shape was also not Pacdora's at the default 1.5 mm: a fixed 1 mm gap beside a filleted flap and full-length walls, where Pacdora cuts a 1.5 mm-radius round relief centred on the crease, shortens the long walls by 1.5 mm each end and the side creases by 1 mm each end.

## Fix
`perfume-lid.ts` rebuilt on the rule above (`perfumeLidRule`), panel ids unchanged.

## Scope of the initial study
- **Verified match (panel sizes, crease positions, sheet and cut-line extents)** at the 29 calipers in the test table (0.2–3.0 mm; 1.1 and 1.7 measured but not in the table's sheet columns), 240 × 200 × 60 only.
- **Not verified:** other L/W/H; calipers outside 0.2–3 mm (the app's C/BC/… flutes extrapolate the rule); the exact step boundaries between measured neighbours (0.24/0.26, 0.5/0.52, 0.7/0.8, 1.7/1.8, 2.2/2.3, 2.5/2.8); fine-grid lines other than 0.6; the relief's curve between its four measured points per corner (Pacdora draws quadratic curves, the generator a circular arc through the same points); bleed outline; 3D; the DXF file's contents.


## Editor measurement follow-up, 21 December 2026

At base commit `448676c`, the local `perfume-box-with-lid` preset uses 240 × 200 × 60 mm Manufacture dimensions with default flaps. The signed-in 16001002 drawing places the 360 × 320 tray at x = 0 and the lid at x = 375. White 210 (`white-210g`, 0.27 mm) gave a combined 736.53 × 321.80 mm. The visible F coordinates ran from approximately 0 to 321.80 mm, superseding the earlier 321.79 display reading. Art 350 (`art-350g`, 0.32 mm) gave a 361.88 × 322.20 lid and a combined 736.88 × 322.20. E (`corrugated-e`, 1.5 mm) gave 744 × 330.50. The Art 350 check establishes sheet bounds only.

The [Details panel and annotations](../../resources/js/components/editor/perfumeLidMeasurements.ts) use the generator’s stepped clearance, relief and side crease inset. The [regression checks](../../resources/js/components/editor/perfumeLidMeasurements.test.ts) compare the lid allowances with the local geometry, check mirrored callouts and verify a leader for zero inset. These annotation checks covered the previous generator. The subsequent comparison below measures full cuts and bleed.

The first signed-in material survey recorded five White grades, Kraft 190, 250 and 350 plus custom, Art 200 and 350 plus custom, and N, F, E and B plus custom. Kraft 120 was disabled. The first survey covered 14 named grades and three local custom samples. The full comparison below also covers Custom white.


## Full editor and native DXF comparison, 21 December 2026

The working tree based on `448676c` uses the catalogue slug `perfume-box-with-lid` and the Pacdora 16001002 URL above. All 18 captures used the standard flaps and Manufacture dimensions of 240 × 200 × 60 mm. The signed-in editor showed the stock name, actual caliper and dimensions. The two blue contours, score endpoints, green contours and 18 face outlines are stored by local stock ID in [the normalized SVG fixture](../../resources/js/lib/dieline/reference/perfume-box-16001002-editor.json). This fixture is used by tests only.

| Grade | Caliper in mm | Lid corner flap length in mm |
| --- | --- | --- |
| White 210 g, Kraft 190 g, Art 200 g | 0.27, 0.26, 0.20 | 60 |
| White 250, 300, 350, 400 g and custom | 0.35, 0.42, 0.50, 0.55, 0.50 | 60.5 |
| Kraft 250, 350 g | 0.33, 0.46 | 60.5 |
| Art 350 g and custom | 0.32, 0.50 | 60.5 |
| Custom kraft, N and F flutes | 0.8, 1, 1.2 | 61 |
| E flute and custom corrugated | 1.5, 1.5 | 61.5 |
| B flute | 3 | 63 |

Custom white was selectable with a 0.2–0.8 mm range and 0.5 mm initial caliper. Kraft 120 g remained disabled. The tray stays 360 × 320 mm, with 60 mm corner flaps. The lid walls measure 60 mm plus the caliper. Its corner flap reach is a separate stock-specific measurement, which also determines the step in the 5 mm bleed. The preview and flap dimensions use the same values. The original generator remains available to saved boxes without the new catalogue marker, resized boxes and unmeasured configurations.

The two pieces share a horizontal centreline with a 15 mm gap. Previously, top alignment shifted the tray by 5.25 mm on E-flute. The corner relief uses quadratic curves with the control point at the tangent intersection. The editor and native DXF each include a 0.001 mm marker on the right tray crease. Both reference comparisons retain that marker. Local DXF output scores the line once and keeps eight hinges per part, including the collinear Art 200 g hinges.

[The regression test](../../resources/js/lib/dieline/perfume16001002Editor.test.ts) independently samples the editor curves at a 0.0005 mm chord bound, subtracts the SVG bleed translation and checks both directions at a 0.02 mm limit. The limit covers the 16 chords per local quadratic and 0.001 mm drawing precision. Each part passed individually and the combined DXF passed at all 18 inputs. Across the combined sheets the largest sampled errors were 0.004098 mm on cuts, 0.000428 mm on folds and 0.000032 mm on bleed. The archived E-flute DXF also passed at 744 × 330.5 mm with cut error below 0.003 mm and both other layers below 0.001 mm.

Local folding checks compare 18 face outlines and sample 101 fold positions. The short walls rise before the corner flaps swing in, then the long walls close. This sequence cleared the previously detected wall crossings. A second 101-position assembly check follows the lid as it turns about its own floor, moves over the tray and closes. The earlier sheet-origin pivot sent the rotated E-flute lid more than 1 m to the right. Matched-camera renders, finish, exposed flutes, other sizes and intermediate custom calipers remain unverified by this comparison.
