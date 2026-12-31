# Cake box with handle dieline 11208301

[Pacdora template 11208301](https://www.pacdora.com/dielines-detail/cake-box-with-handle-dieline-11208301)
is sheet row 133. It maps to product `cake-box-with-handle`, style `cake-handle`,
a new generator. The Pacdora ID was confirmed by searching the model number, which
returns this one template.

## Reference

The public editor was read on 23 December 2026: Manufacture dimensions
150 × 150 × 151 mm, White 350 g at 0.5 mm, 3 mm bleed (5 mm on corrugated board).
Every enabled stock of the material menu was selected in turn in a freshly loaded
editor and its inline drawing recorded: 17 stocks, 14 distinct drawings.
[The recording](../../resources/js/lib/dieline/reference/cake-handle-11208301-editor.json)
holds, per drawing, the outline, both handle slots, both hand holes, 17 faces,
18 scores and the bleed line, and per stock the Info panel's sheet size, inner and
outer size, cut length and crease length. Two passes of every stock were identical.

Pacdora's own DXF of the default was downloaded the same day
([reference DXF](../../resources/js/fixtures/dielines/cake-box-with-handle-11208301-150x150x151-white-350g-0.5mm-reference.dxf)).
Its folds and bleeds equal the editor recording to 0.0000 mm and its cuts to the
sampling step, so the editor drawing stands in for the export on the other stocks.

| Stock | Menu caliper | Sheet W × H (mm) |
| --- | --- | --- |
| White 210 / 250 / 300 / 350 / 400 g, custom | 0.27 / 0.35 / 0.42 / 0.5 / 0.55 / 0.5 | 618.5 × 420.73 / .65 / .58 / .5 / .45 / .5 |
| Kraft 120 / 190 / 250 / 350 g, custom | 0.14 / 0.26 / 0.33 / 0.46 / 0.5 | 618.5 × 420.86 / .74 / .67 / .54 / .5 |
| Art 200 / 350 g, custom | 0.2 / 0.32 / 0.2 | 618.5 × 420.8 / .68 / .8 |
| Corrugated N / F / custom | 1 / 1 / 1 | 618 × 420 / 419.8 / 419.5 |

N, F and custom flute all show 1 mm in the thickness field (F is locked at 1 mm) but
fold with 1, 1.2 and 1.5 mm. The Info panel's crease total equals the recorded
scores; its cut total reads 2.61 to 2.75 mm below the true curve length on every
stock.

## Construction

[The drawing](../../resources/js/lib/dieline/styles/cakeHandleDrawing.ts) builds
every part from the size and a per-stock board row. Walls 1 and 3 are `L` wide and
`H` high; walls 2 and 4 are `W` wide and one board lower, wall 4 narrower by 0.5 mm
(1 mm on flute). Read off the editor:

- glue flap 13 mm up to `L + W` = 125, 16 to 250, 19 to 300, 25 to 350, 35 to 400, then
  45; its lower corner is an arc of radius `round(4/3 × flap)`, tangent to the outer
  edge, or on a low wall the same radius from the wall's foot to 0.3 mm below the top
  chamfer (see the range sweep);
- handle outer radius `round(0.375 W)`, at most `W/2 − 3`; hand hole `round(0.8 × outer)`
  from an outer radius of 25, 10 mm from 21, 2 mm below; the handle flap is `L/2` less
  the stock's gap; slot length twice the outer radius, starting `round(W/2 − outer)`
  below the flap edge; slot half width `2t` below 0.5 mm, `3t` from 0.5 mm, 2.5 mm on
  flute;
- slotted flap `W − t` high, free edge `round(L/2)` wide, corner radius
  `round(0.4 × inset)`, at most `round(W/2)`;
- lock flap depth `W/2 + round(0.6 W)/2`; its tab crease starts 4 mm out below
  `W` = 30, 6 below 55, 8 below 100, 10 below 150, 12 below 200, then 15; the tab stands
  0.5 mm in from the wall below `W` = 40, 2 below 100, then 3; the hook's step and the
  tab's corner radius are `min(4, round(W/10))`;
- the relief at each wall foot is a circle of radius 0.5 sunk 0.2 mm (radius 1,
  0.3 mm on custom flute);
- `H` moves the bottom only.

At the unedited preset the generator returns the recorded drawing of the selected
stock unchanged. Any other size, caliper or bleed uses the construction.

## Checks

[Per-stock tests](../../resources/js/lib/dieline/cakeHandle11208301Stocks.test.ts)
select each of the 17 stocks through the picker and compare outline, slots, hand
holes, scores, faces, bleed, sheet size and the written DXF with the recording, and
compare the written DXF with Pacdora's DXF on White 350 g.
[Size tests](../../resources/js/lib/dieline/cakeHandle11208301Sizes.test.ts) run the
construction against each recorded stock at the default, six keyboard-entered sizes
with all layers, and 19 further editor drawings (cut and scores) keyed by the size
their own creases show. The largest gap in those 42 cases is 0.002 mm. They also hold the
construction to every row of the range sweep below.

| Case | Result |
| --- | --- |
| 17 stocks at 150 × 150 × 151 mm Manufacture, 2D cut / crease / bleed | verified match |
| Pacdora DXF, White 350 g default | verified match |
| White 350 g at 23 other sizes (L 80–400, W 100–260, H 100–300) | verified match |
| White 350 g range sweep, 143 sizes (L 20.6–1000, W 20.6–600, H 20.6–1000): sheet, cut length, crease length | verified match (cut within the browser's arc error) |
| N-flute range sweep, 10 sizes | verified match |
| F-flute, 4 sizes, stock picked last | verified match |
| F-flute after a size is typed (10 sizes) | verified match since 25 December 2026: ours draws 1 mm once the size differs from the default, as Pacdora does |
| Sizes between the sampled ones | unverified: the glue and tab steps were sampled either side, not at every millimetre |
| Other stocks away from the default size | custom kraft, custom art and the named papers read and matching (29 December 2026, see "Smallest sizes and other materials" at the end) |
| A manually changed caliper | local-only observation |
| 3D folding | unverified, out of scope for this row |

## 3D compared with Pacdora (lead, 23 December 2026)

Pacdora's 3D for 11208301 and the local 3D (`http://localhost:8080/editor/cake-box-with-handle`) were looked at side by side at closed, about three quarters, half and open, by eye:

| Stage | Pacdora | Local | Result |
| --- | --- | --- | --- |
| Closed | a cube, the handle standing through the roof | the same | same box; **local-only difference:** Pacdora's opening view looks at the box with the handle edge on, ours ("Front") looks at the handle's face. Our "Left" view is Pacdora's opening view. |
| About three quarters | the two tall roof panels with the slits stand up, the two handle panels lean out | the same panels in the same order | same by eye |
| Half | body square, roof panels and handles standing | the same | same by eye |
| Open | flat sheet | flat sheet | same by eye |

Fold angles at each step, timing, texture and the board's thickness in 3D were not compared.

## Range sweep (24 December 2026)

Read on the public editor's own drawing, one size at a time: the cut's extent, the
summed length of the cut paths and of the crease paths (the browser's
`getTotalLength`), and, where a rule had to be found, the cut's own coordinates. Each
row is the size the drawing's dimension labels showed, not the size typed (the page
often leaves a typed value unapplied).
[The fixture](../../resources/js/fixtures/dielines/sweeps/cake-box-with-handle-11208301.json)
holds every row: 143 sizes on White 350 g (0.5 mm), 10 on N-flute, 4 on F-flute.
`pacdoraSweeps.test.ts` runs the generator against each row;
`cakeHandle11208301Sizes.test.ts` holds the construction to each row with the cut
allowed only the browser's own arc error.

Rules found or corrected (old → new):

| Part | Before | Now | Read at |
| --- | --- | --- | --- |
| Lock flap reach past the middle | `round(0.3 W)` | `round(0.6 W) / 2` | odd W 41 to 151: 25.5 at 85, 26 at 87, 27.5 at 91, 40.5 at 135, 45.5 at 151 |
| Hand hole radius | `round(0.3 W)` | `round(0.8 × handle radius)` from a handle radius of 25, 10 mm from 21, 2 mm below | 22 at W 75, 46 at 151; steps either side at W 54.6 / 54.8 and 65 / 65.4 |
| Handle radius | `round(0.375 W)` | the same, at most `W/2 − 3` | W 20.6, 21, 23 |
| Lock tab crease start | 8 below W 100 | 4 below W 30, 6 below 55, 8 below 100 | W 29 / 30, 54.8 / 55 |
| Lock tab stands in from the wall | 2 below W 100 | 0.5 below W 40, 2 below 100 | W 39 / 40 |
| Lock hook step and tab corner radius | 4 | `min(4, round(W/10))` | 2 at W 20.6 to 24, 3 at 25 to 34, 4 from 35 |
| Slotted flap corner radius | `round(0.4 × inset)` | the same, at most `round(W/2)` | W 20.6 to 29 at L 150; 1000 × 150 |
| Glue flap | 16 up to `L + W` = 250 | 13 up to 125, 16 to 250 | sums 43 to 125, then 126 |
| Glue flap lower corner on a low wall | always tangent to the outer edge | when the edge from the wall's foot to 0.3 mm below the top chamfer is shorter than the corner radius, the same radius runs between those two points | 19 mm flap H 31 / 31.2, 35 mm flap H 56.7 / 57.5; also 13, 16 and 45 mm flaps |

The glue steps at 250, 300, 350 and 400 were confirmed at the whole millimetre either
side. `H` moves the bottom only, down to 20.6 and up to 1000.

Limits of the page on 0.5 mm board: length, width and height are each held at 20.6 mm
or more (10 and 20 typed, 20.6 drawn). No upper limit was met: 1000 was drawn for
length and height, 600 for width.

The page draws a lock flap wider than its wall as it is: below a length of 59 at a
width of 150, and from a width of 400, the lock's diagonal passes the glue flap's edge (read at lengths 20.6 to 50 and widths 400 and 600),
and the cut is wider than the page's own sheet label. Ours draws the same.

Cut length: Chrome measures an arc up to 0.014 % long (bare half circles measured on
the page). Our cut reads 0.11 mm short at the default, 0.17 at a width of 250 and 0.39
at 600, all of it on the handle and hand hole arcs; the fixture's `cutWithin` is 0.45
for that reason.

F-flute is drawn two ways by the page itself. Right after the stock is picked, at any
size, it folds with 1.2 mm (four sizes read, all equal to ours). After a size is typed
with F-flute selected it redraws with the 1 mm of its thickness field, and the ten sizes
read that way equal the N-flute rows to the last digit (150 × 140 × 151: sheet height
402 against 401.8). Ours follows this since 25 December 2026 (see "F-flute after a size is typed").

Speed: the safe line and the bleed line of this box are now worked out when first read
(`cake-handle.ts`). Offsetting the sampled faces took 5 to 20 s a size, more than a
sweep row's test time; the values are unchanged.

Not checked: sizes between the sampled ones for the tab steps at W 150 and 200; a width
above 600 and a length or height above 1000 other than the sizes of the later sections; the limits on other boards;
the faces away from the default.

## F-flute (30 December 2026, corrects the reading of 25 December)

F-flute folds with 1.2 mm at every size, also after a reload; its thickness cannot be typed. A size typed on it turns the page's own material field to N-flute (`fitStockToSize`), and the drawing with it: the ten sizes once read as "F-flute after a size" were N-flute's. So a drawing needs only its stock, and the four sizes once kept as a known difference (picked after the size) now match.

## Largest sizes (25 December 2026)

Pacdora's form keeps length, width and height at 2000 mm each (5000 typed; read off the labels). Ours now does the same (`PACDORA_DIMENSION_MAX` in `lib/dieline/index.ts`; it was 1200). Three readings on the default board, in the fixture: 2000 × 150 × 151 (4344.5 × 1326.2, cut 14811.55, creases 9426.03) matches; 2000 × 2000 × 151 (8044.5 × 3750.5, 49698.89, 19992.33) and 2000 × 2000 × 2000 (8044.5 × 5599.5, 53396.89, 27388.33) match in size and creases and are 1.42 short in cut by the measure only: Pacdora's own path has two handle holes of radius 600 and two roof rounds of radius 750, the same boxes and lengths as ours cut for cut (outline 41219.59 for 41218.75, slots 3003.43 each, holes 3085.22 for 3084.93); the browser measures those four arcs as 8475.54 where they are 8474.30. Not checked: other boards at these sizes.

## Second board and other thicknesses (25 December 2026)

- **N-flute (1 mm) at large sizes**, 11 rows in the fixture's `corrugated-n` set: 2000 × 150 × 151, 2000 × 150 × 400, 2000 × 600 × 400, 800 × 600 × 400, 800 × 601 × 400, 800 × 1999 × 400, 800 × 1999 × 1999, 2000 × 1999 × 151, 2000 × 1999 × 1999, 2000 × 2000 × 151 and 2000 × 2000 × 2000. Size and creases equal on all; the cut reads 0.4 to 1.4 mm apart on the wide ones, the measuring gap of the handle holes' half circles and the roof's rounds already traced on 350 g white.
- **Size limit on N-flute:** length and width are drawn at 2000 (5000 typed from 1990); the height was shown at 2000 and never larger, its 1990 → 5000 step was not seen to redraw.
- **N-flute at its other thicknesses** (its range is 0.8 to 1 mm; 300 × 250 × 200 at 0.8, 0.9 and 1 mm, cut coordinates compared; also 2000 × 2000 × 200 and 2000 × 250 × 200 at 1 mm). **Found and fixed:** the handle gap stays 0.5 (ours took half a board), the slot is three boards and 2.5 at most (2.4 at 0.8 mm), and at an odd tenth (0.9 mm) the gap is 0.55 and the relief 0.55 round cutting 0.15, Pacdora's own rounding as on 112043. In `cakeHandleBoard` (a flute board away from its stock's caliper).
- Paperboard at other thicknesses: read since (28 and 29 December 2026, last sections).

## Other thicknesses (28 December 2026)

Custom white at 0.1 to 0.8 mm, custom corrugated and N-flute at 0.8 to 1 mm, read at 150 × 150 × 151 and 300 × 250 × 151 (all in the sweep fixture).

- **Found and fixed:** Pacdora starts this box's custom papers at 0.1 mm (white and kraft to 0.8, art to 0.5); our editor started them at 0.2.
- A size edit changes the stock as on Pacdora: custom corrugated and F-flute (held at 1 mm here) to N-flute; every paper stays, the custom ones too. The rule is `fitStockToSize` in `resources/js/lib/three/materials.ts`, the readings are in `resources/js/fixtures/dielines/stock-after-resize.json` (28 December 2026), checked by `lib/three/materialMenuBySize.test.ts`.

- **Found and fixed:** the handle's gap is half of Pacdora's room for a board (`lidFit`: 0.15 at 0.3 mm, 0.45 at 0.7); wall 4 is 1 mm narrower from 0.6 mm; custom corrugated has a gap of 0.55 from 0.84 to 0.9 mm and 0.5 at 0.81 and from 0.91.
- The material menu has no steps by size: N, F and custom corrugated are on at the default size and at 40 × 40 × 100 too.
- Custom kraft at 0.3, 0.5 and 0.7 mm and custom art paper at 0.1, 0.2, 0.4 and 0.5 mm, default size: all match (in the sweep fixture, 28 December 2026).
- Custom kraft and custom art away from the default size: read since, see "Smallest sizes and other materials" at the end.

## Thicknesses in hundredths, uneven sizes and inches (29 December 2026)

Read at 150 × 150 × 151: custom white paperboard at 20 thicknesses from 0.12 to 0.78 mm, custom corrugated at 13 from 0.82 to 1 and N-flute at 5; and 7.875 × 5.125 × 6.31 in (200.02 × 130.17 × 160.27). All rows are in the sweep fixture and match (size 0.02, creases 0.1, cut 0.15 mm).

- **Custom corrugated board of 1 mm: two drawings on Pacdora.** As picked, at any size, it has wider allowances. Once its thickness was typed it is N-flute's drawing, also when that is 1 mm again and after a reload (100 × 400 × 60, 30 December 2026); a typed size turns the material field to N-flute. Ours remembers a typed thickness (`typedThickness`, set by the editor's store) and draws both.
- Pacdora turns every typed inch into millimetres and rounds it to 0.01 mm (`toFixed(2)`) before drawing; its fields and labels then show the rounded size (7.8748 in for a typed 7.875). Ours does the same (`sizeToMm` in `geometry.ts`, `inchRounding.test.ts`).
- No page can be read at every size: sizes and thicknesses between the readings come from the rules.

## Smallest sizes and other materials (29 December 2026)

- Custom kraft at 0.1, 0.2, 0.33, 0.46, 0.5, 0.59, 0.6 and 0.8 mm and custom art paper at 0.1, 0.2, 0.32, 0.45 and 0.5 mm, each at 60 × 40 × 52, 187.3 × 93.5 × 141, 300 × 250 × 151 and 400 × 300 × 250: all match. So do 120 g and 350 g kraft, 350 g art, 210 g and 400 g white at 300 × 250 × 151, and 400 g white at 150 × 199 × 151, 150 × 149 × 151 and 20.7 mm sizes. All these rows are in the sweep fixture.
- **Smallest size Pacdora's form takes:** 20 mm and the board's room (`lidFit`) on each side: 20.6 in 0.5 mm board. Our form now keeps the same smallest sizes (`formDimensionMin` in `lib/dieline/index.ts`, test `dimensionLimits.test.ts`). A saved design under them stays valid and is not changed.

## Print edge and sheet label away from the default (30 December 2026)

Seen on 50 × 150 × 20.6 on F-flute, where cut and crease were equal but the rest was not. Read at 12 sizes from 25 × 150 × 151 to 1000 × 150 × 151 and on N- and F-flute; the readings are in `resources/js/fixtures/dielines/print-edges/`, checked by `pacdoraPrintEdges.test.ts`.

- **Print edge:** the cut without the glue flap, moved out by a path stroker: a corner keeps its point up to a mitre limit of 4 (the 45° lock hooks stand 2.414 bleeds out), a round is a few quadratic curves, and parts nearer than two bleeds run together (`lib/dieline/printEdge.ts`, shared with the other boxes). It follows the cut, not the faces: under a wall narrower than its lock flap a crease runs outside the board.
- **Sheet label:** glue flap + L + W + L + (W − last wall's allowance), from the glue flap's edge. A lock hook standing out past the glue flap is not in it: 415 beside a cut of 424 at 50 × 150 × 20.6.
- Our sheet now starts at its leftmost cut, so that hook is not cut off an SVG or PDF export.
- **Size numbers on the drawing:** length on wall 1, width on wall 2, height on wall 3, as Pacdora writes them; on a low box the height's number stands beside its arrow in the same wall. Ours put the length on a slotted flap and the height over the glue flap's cut at 50 × 150 × 20.6.

## Bleed field

No Bleed field on the page (no Details tab; seen 31 December 2026): the page draws 3 mm on 350 g white. Our field, 0 to 10 mm, is an addition of ours.

- Not checked (31 December 2026): which way an exact half of a hundredth of a millimetre goes when a size is typed in inches (8.125 in is 206.375 mm). The page took it down on every box where it was read; here it was not read, and ours still rounds as before (`HALF_INCHES_DOWN` in `lib/dieline/geometry.ts`).
