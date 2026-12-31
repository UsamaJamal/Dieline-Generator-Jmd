# Flip top box, folio (156260)

2026-12-23. Base: branch `dieline/usama-pending-133-142` at `13de3bb`.
New product `flip-top-boxes-folio` ("Custom dimensions flip top boxes folio dieline 156260"), new style `flip-top-folio`. There was no local geometry before.

- Source: [Pacdora 156260](https://www.pacdora.com/dielines-detail/custom-dimensions-flip-top-boxes-folio-dieline-156260), read on 2026-12-23.
- Size mode: Manufacture (crease to crease). Default 211 × 302 × 62 mm, E-flute 1.5 mm. Units mm.
- Geometry reference: five of Pacdora's own DXF exports on E-flute 1.5 mm, `resources/js/fixtures/dielines/flip-top-boxes-folio-156260-*-reference.dxf` (211 × 302 × 62, 180 × 350 × 45, 260 × 302 × 62, 260 × 350 × 62, 260 × 350 × 90). X right, Y up, layers `cuts` (lines and arcs), `folds` (lines), `bleeds` (lines and splines).
- Info panel, material menu and Details panel: `...-156260-pacdora-info.json` (21 stocks at the default size; Details at the default on E-flute, with where each number is drawn).
- The editor's own drawing on six stocks (E-flute, F-flute, A-flute, 210 g, 350 g and 400 g white), with the Details values of each: `...-156260-pacdora-svg.json`.

## Result

| Reference DXF | Cut | Crease | Bleed |
|---|---|---|---|
| 211 × 302 × 62 E-flute 1.5 | 0.0009 | 0.0000 | 0.0007 |
| 180 × 350 × 45 E-flute 1.5 | 0.0009 | 0.0000 | 0.0007 |
| 260 × 302 × 62 E-flute 1.5 | 0.0009 | 0.0000 | 0.0007 |
| 260 × 350 × 62 E-flute 1.5 | 0.0009 | 0.0000 | 0.0007 |
| 260 × 350 × 90 E-flute 1.5 | 0.0009 | 0.0000 | 0.0007 |

Largest gap in mm, both ways, `compareDielineDxf` at 0.02 mm: all three layers of all five files are a `sampled match`. A length, width or height 0.1 mm out, or one flap 0.1 mm short, is a `mismatch` (tested).

The editor drawing on the six stocks: every crease line end for end within 0.002 mm, every corner of its cut on ours within 0.002 mm, cut within 0.0046 mm and print edge within 0.0017 mm both ways (its screen drawing rounds corners with flat curves, not arcs), its 23 faces (21 on paperboard) the size and place of ours, its three size numbers at the middle of our arrows.

## The drawing

```
                     [ tuck flap ]
           [wing]    [    lid    ]    [wing]
  [corner flap ]     [ end strip ]     [corner flap ]
  [tabs][inner wall][rim][side wall][   base   ][side wall][rim][inner wall][tabs]
  [corner flap ]     [ end strip ]     [corner flap ]
           [wing]    [    lid    ]    [wing]
                     [ tuck flap ]
```

One formula in L, W, H (Manufacture) and the board thickness t: `styles/flipTopFolioDrawing.ts` (`flipTopFolioBoard`, `flipTopFolioRules`, `flipTopFolioDrawing`). Nothing is scaled, stored per size or taken from another box. The sheet is the same mirrored left to right and top to bottom. `round½` is rounding to 0.5 mm (a quarter goes up), `ceil½` up to 0.5 mm, `round⅒` to 0.1 mm.

What the board sets (found on E-flute, 350 g, 400 g, 210 g white, F-flute and A-flute drawings plus the crease coordinates of N, B, C flute and 200 g art; checked on stocks not used: 250 g and 300 g white, 190 g, 250 g and 350 g kraft, 350 g art):

| Name | Rule | What it is |
|---|---|---|
| end `e` | round½(t) | the end strip's crease stands this far inside the base crease; rim of a tab |
| slot `m` | round½(2.5 t), plus round½(t / 2) on flute | width of a slot, of the rim of a doubled wall, and what each lid side is narrower than L |
| tab `k` | 1.5; 2 from t = 3 | a tab is k + 1.5 e long |
| short `v` | ceil½(t) | the lid flap is H − v deep |
| fit `h` | flute: round(1.2 t); paperboard: round⅒(1.2 t) | the two lids are each W / 2 − t + h / 2 deep; Info panel inside and outside |
| slit `q` | t up to 0.5 mm, t + 0.15 above | paperboard only: a slot is a cut on three sides, this far outside the base crease |
| notch | t / 2 | small V between the tuck flap and the wing, both sides at the tuck flap's angle |

Parts (the Details panel's names in brackets):

| Part | Rule | Sampled |
|---|---|---|
| Base | L × W between its creases | all files |
| End strip | H high, from e inside the base crease | all files |
| Side wall, rim, inner wall, tabs | H; m (flute only); H − 1.5 e; k + 1.5 e | 21 stocks |
| Base crease from the sheet's edge | the wider of the doubled wall and corner flap − e | all files |
| Corner flap length (Corner flaps) | min(2 H + m + k, W / 2 − t) | H 45, 62, 90; 21 stocks; the W / 2 − t stop on one file (260 × 350 × 90) |
| Gap under a corner flap (NY) | 2 up to t = 0.5; 3 up to 1.5; t + 1 above | 21 stocks |
| Round end of that gap (R) | min(e, NY / 2) | 6 drawings, 5 files |
| Slots per wall (Locking tabs and slots) | 1 below W 120, 2 from 120, 3 from 350 | 30 widths from 40 to 800 (range sweep, 24 December 2026): 1 at 40 to 119, 2 at 120 to 349, 3 at 350 to 800 |
| Slot spacing, middle to middle (SP) | 2 · round(W / (2 n + 1)); a slot is SP / 2 long, the row centred on the wall. A lone slot is 2 · round(W / 5) long | 120 at 302, 100 at 350, 140 (slot 70) at 349, 158 (slot 79) at 550; lone slot 48 at 119, 32 at 80 |
| Inner wall end step (SX) | round⅒(t) up to 1.5; (t + 1) / 2 above | 21 stocks |
| Lid depth | W / 2 − t + h / 2 | W 302, 350; 21 stocks |
| Lid flap depth = wing width (Lid side flaps) | the smaller of H − t and W / 2, down to the half millimetre | every thickness, uneven sizes (29 December 2026) |
| Wing angle, corner radius (MT, MR) | 20°, 15 | all files and drawings |
| Tuck flap side angle, corner radius (MT1, MR1) | 15°; round(lid / 10), 15 at most, half the flap at most | all files and drawings; 15 widths round the steps (29 December 2026) |
| Round at the foot of a wing (R1) | min(m − e, 0.75 below t = 1.5, floor(t + 1) / 2 from 1.5) | 6 drawings, 21 stocks' crease coordinates |
| Thumb cut (Thumb cut, R3) | half circle of radius 7.5 on the tuck crease, cut into the lid | all files and drawings |
| Print edge | the cut outline moved out 5 mm, the gap under each corner flap closed, mitred corners | 5 files, 6 drawings |

Per board at 211 × 302 × 62 (ours; the sheet equals Pacdora's on every row, see the next table):

| t | e | m | k | v | h | NY | R | SX | R1 | Corner flap | Lid flap | Sheet |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 0.2 | 0 | 0.5 | 1.5 | 0.5 | 0.2 | 2 | 0 | 0.2 | 0.5 | 126 | 61.5 | 463 × 850.8 |
| 0.26 | 0.5 | 0.5 | 1.5 | 0.5 | 0.3 | 2 | 0.5 | 0.3 | 0 | 126 | 61.5 | 462 × 850.78 |
| 0.27 | 0.5 | 0.5 | 1.5 | 0.5 | 0.3 | 2 | 0.5 | 0.3 | 0 | 126 | 61.5 | 462 × 850.76 |
| 0.32 | 0.5 | 1 | 1.5 | 0.5 | 0.4 | 2 | 0.5 | 0.3 | 0.5 | 126.5 | 61.5 | 463 × 850.76 |
| 0.33 | 0.5 | 1 | 1.5 | 0.5 | 0.4 | 2 | 0.5 | 0.3 | 0.5 | 126.5 | 61.5 | 463 × 850.74 |
| 0.35 | 0.5 | 1 | 1.5 | 0.5 | 0.4 | 2 | 0.5 | 0.4 | 0.5 | 126.5 | 61.5 | 463 × 850.7 |
| 0.42 | 0.5 | 1 | 1.5 | 0.5 | 0.5 | 2 | 0.5 | 0.4 | 0.5 | 126.5 | 61.5 | 463 × 850.66 |
| 0.46 | 0.5 | 1 | 1.5 | 0.5 | 0.6 | 2 | 0.5 | 0.5 | 0.5 | 126.5 | 61.5 | 463 × 850.68 |
| 0.5 | 0.5 | 1.5 | 1.5 | 0.5 | 0.6 | 2 | 0.5 | 0.5 | 0.75 | 127 | 61.5 | 464 × 850.6 |
| 0.55 | 0.5 | 1.5 | 1.5 | 1 | 0.7 | 3 | 0.5 | 0.6 | 0.75 | 127 | 61 | 464 × 849.6 |
| 1 (N) | 1 | 3 | 1.5 | 1 | 1 | 3 | 1 | 1 | 0.75 | 128.5 | 61 | 468 × 849 |
| 1.2 (F) | 1 | 3.5 | 1.5 | 1.5 | 1 | 3 | 1 | 1.2 | 0.75 | 129 | 60.5 | 469 × 847.6 |
| 1.5 (E) | 1.5 | 5 | 1.5 | 1.5 | 2 | 3 | 1.5 | 1.5 | 1 | 130.5 | 60.5 | 472 × 848 |
| 3 (B) | 3 | 9 | 2 | 3 | 4 | 4 | 2 | 2 | 2 | 135 | 59 | 481 × 844 |
| 4 (C, BE) | 4 | 12 | 2 | 4 | 5 | 5 | 2.5 | 2.5 | 2.5 | 138 | 58 | 487 × 841 |
| 5 (A) | 5 | 15 | 2 | 5 | 6 | 6 | 3 | 3 | 3 | 141 | 57 | 493 × 838 |

Flute against paperboard: on flute a wall has a rim (two creases), the slots are closed rectangles and the tabs are part of the inner wall; on paperboard a wall has one crease and each slot is a cut on three sides.

Flap sizes are also measured in the test off each reference DXF itself (its lines and arcs, without the generator) and compared with what our Details panel shows for that size:

| File | Corner flap | NY | R | Slots | SP | SX | Lid flap | MT | MR | MT1 | MR1 | R1 | Thumb, R3 | Sheet |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 211 × 302 × 62 | 130.5 | 3 | 1.5 | 2 | 120 | 1.5 | 60.5 | 20 | 15 | 15 | 15 | 1 | 7.5, 7.5 | 472 × 848 |
| 180 × 350 × 45 | 96.5 | 3 | 1.5 | 3 | 100 | 1.5 | 43.5 | 20 | 15 | 15 | 15 | 1 | 7.5, 7.5 | 373 × 876 |
| 260 × 302 × 62 | 130.5 | 3 | 1.5 | 2 | 120 | 1.5 | 60.5 | 20 | 15 | 15 | 15 | 1 | 7.5, 7.5 | 521 × 848 |
| 260 × 350 × 62 | 130.5 | 3 | 1.5 | 3 | 100 | 1.5 | 60.5 | 20 | 15 | 15 | 15 | 1 | 7.5, 7.5 | 521 × 944 |
| 260 × 350 × 90 | 173.5 | 3 | 1.5 | 3 | 100 | 1.5 | 88.5 | 20 | 15 | 15 | 15 | 1 | 7.5, 7.5 | 633 × 1056 |

The size rules were found on 211 and 260 long, 302 and 350 wide, 62 and 90 high and checked on the file not used, 180 × 350 × 45.

## Info panel at the default size (Pacdora's figures; ours are equal)

Sheet (design area and cut box) equal to the last digit on all 21, every crease coordinate within 0.005 mm of Pacdora's list, crease length within 0.006 mm, inside and outside exactly.

| Stock | t | Sheet W × H | Inside | Outside | Crease | Cut (Pacdora) | Ours − Pacdora cut |
|---|---|---|---|---|---|---|---|
| White 210 g | 0.27 | 462 × 850.76 | 209.76 × 301.7 × 61.7 | 211.24 × 302.24 × 62.24 | 3074.15 | 4182.39 | +0.966 |
| White 250 g | 0.35 | 463 × 850.7 | 208.7 × 301.6 × 61.6 | 211.3 × 302.3 × 62.3 | 3067.62 | 4189.19 | +0.971 |
| White 300 g | 0.42 | 463 × 850.66 | 208.66 × 301.5 × 61.5 | 211.34 × 302.34 × 62.34 | 3067.19 | 4187.94 | +0.964 |
| White 350 g | 0.5 | 464 × 850.6 | 207.6 × 301.4 × 61.4 | 211.4 × 302.4 × 62.4 | 3061.66 | 4195.37 | +0.988 |
| White 400 g | 0.55 | 464 × 849.6 | 207.6 × 301.3 × 61.3 | 211.4 × 302.4 × 62.4 | 3057.41 | 4192.32 | +0.993 |
| White custom | 0.5 | 464 × 850.6 | 207.6 × 301.4 × 61.4 | 211.4 × 302.4 × 62.4 | 3061.66 | 4195.37 | +0.988 |
| Kraft 190 g | 0.26 | 462 × 850.78 | 209.78 × 301.7 × 61.7 | 211.22 × 302.22 × 62.22 | 3074.24 | 4182.36 | +0.966 |
| Kraft 250 g | 0.33 | 463 × 850.74 | 208.74 × 301.6 × 61.6 | 211.26 × 302.26 × 62.26 | 3067.81 | 4189.4 | +0.967 |
| Kraft 350 g | 0.46 | 463 × 850.68 | 208.68 × 301.4 × 61.4 | 211.32 × 302.32 × 62.32 | 3067.03 | 4188.02 | +0.971 |
| Kraft custom | 0.5 | 464 × 850.6 | 207.6 × 301.4 × 61.4 | 211.4 × 302.4 × 62.4 | 3061.66 | 4195.37 | +0.988 |
| Art 200 g | 0.2 | 463 × 850.8 | 209.8 × 301.8 × 61.8 | 211.2 × 302.2 × 62.2 | 3070.59 | 4179.75 | +0.970 |
| Art 350 g | 0.32 | 463 × 850.76 | 208.76 × 301.6 × 61.6 | 211.24 × 302.24 × 62.24 | 3067.9 | 4189.37 | +0.967 |
| Art custom | 0.2 | 463 × 850.8 | 209.8 × 301.8 × 61.8 | 211.2 × 302.2 × 62.2 | 3070.59 | 4179.75 | +0.970 |
| N flute | 1 | 468 × 849 | 204 × 301 × 61 | 212 × 303 × 63 | 3643.93 | 4457.78 | +1.044 |
| F flute | 1.2 | 469 × 847.6 | 202.6 × 301 × 61 | 212.4 × 303.4 × 63.4 | 3637.31 | 4460.51 | +1.045 |
| E flute | 1.5 | 472 × 848 | 200 × 300 × 60 | 212 × 303 × 63 | 3624.39 | 4488.86 | +1.082 |
| B flute | 3 | 481 × 844 | 191 × 298 × 58 | 213 × 304 × 64 | 3570.78 | 4554.19 | +1.160 |
| C flute | 4 | 487 × 841 | 184 × 297 × 57 | 214 × 305 × 65 | 3531.71 | 4598.05 | +1.202 |
| BE flute | 4 | 487 × 841 | 184 × 297 × 57 | 214 × 305 × 65 | 3531.71 | 4598.05 | +1.202 |
| A flute | 5 | 493 × 838 | 177 × 296 × 56 | 215 × 306 × 66 | 3492.64 | 4641.95 | +1.253 |
| Custom corrugated | 1.5 | 472 × 848 | 200 × 300 × 60 | 212 × 303 × 63 | 3624.39 | 4488.86 | +1.082 |

- Sheet width: 2 · max(wall, corner flap − e) + L, with wall = (k + 1.5 e) + (H − 1.5 e) + m (flute) + H. Sheet height: 2 · ((H − v) + (W / 2 − t + h / 2) + H) + W.
- Inside: L − 2 m − (2 t − h), W − h, H − h. Outside: each Manufacture size − h + 2 t. Read at the default size only.
- Cut length: Pacdora's Info figure is less than the cut lines and arcs of its own DXF add up to (E-flute: 4488.86 in the panel, 4489.95 in the file). Ours equals the DXF at all five reference sizes (within 0.01 mm, tested). Against the panel ours is 0.96 to 1.25 mm more, growing with the board; the test accepts 0.96 to 1.27 and nothing else.
- Menu: every stock above is on. Greyed on Pacdora and here: 120 g kraft. AC to AAA flute are greyed on Pacdora; our menu does not list them (as on the other boxes). What is on follows the size: see the last section.
- Thickness set when a stock is picked: N 1, F 1.2, E 1.5, B 3, C 4, BE 4, A 5, BB 6, BC 7, AB 7, custom corrugated 1.5, custom white 0.5, custom kraft 0.5, custom art 0.2 (`FLIP_TOP_FOLIO_CALIPER`; AB in `materials.ts`).
- Custom thickness range: read 28 December 2026, see the last section.

## Details panel

Every number comes out of the drawing's rules (`flipTopFolio156260Details`), none is stored. Spec: `flipTopFolio` in `lib/dieline/flapSpecs.ts`.

| Group | Value at the default | Fields |
|---|---|---|
| Corner flaps | 130.5 | NX 3 (shown, cannot be set), NY 3, R 1.5 |
| Locking tabs and slots | 2 | SP 120, SX 1.5 |
| Lid side flaps | 60.5 | MT 20°, MR 15, MT1 15°, MR1 15, R1 1 |
| Thumb cut | 7.5 | R3 7.5 |
| Bleed | 5 | |

The same 16 numbers are Pacdora's on all six stocks whose drawing was saved (tested): for example 350 g white 127 / 2 / 2 / 0.5, SX 0.5, 61.5, R1 0.75; A-flute 141 / 6 / 6 / 3, SX 3, 57, R1 3.

What a customer's number changes (tested: only these faces move, and by the number set):

| Field | Changes |
|---|---|
| Corner flaps | length of the four corner flaps |
| NY | lower cut of the corner flaps; R follows down when the gap gets narrower than two radii |
| R | the two round ends of each gap |
| Locking tabs and slots | number of slots and tabs per wall; SP follows the count until it is set too |
| SP | slot spacing; a slot and its tab are SP / 2 long |
| SX | the two ends of the inner walls |
| Lid side flaps | depth of the tuck flaps and width of the wings (one number in Pacdora's panel too); the sheet's height follows |
| MT, MR | the wings' leaning ends and their corners |
| MT1, MR1 | the tuck flaps' sides and corners (with MT1 the small notch at their foot) |
| R1 | the round at the foot of each wing, and with it the top of the end strip's ends and of the corner flaps |
| Thumb cut | how far the cut reaches into the lid (straight sides, then the round end) |
| R3 | radius of its round end; the cut is 2 · R3 wide |
| Bleed | the print edge |

Limits at the default size (**ours**: Pacdora's limits were not read; they keep the drawing whole, and a number past one is brought back to it): Corner flaps 10 to 149.5 (W / 2 − t), NY 1 to 12, R 0 to 1.5, slots 1 to 14, SP 20 to 188, SX 0 to 6.2, Lid side flaps 10 to 60.5, MT 5 to 35, MR 0 to 30.2, MT1 0 to 30, MR1 0 to 73.4, R1 0 to 3.5, Thumb cut 2 to 30, R3 1 to 7.5. **Bleed is Pacdora's own**, typed on its page on 31 December 2026 and read off the green line: 5 to 10 on E-flute (0 and 1 give 5; 6.5, 7, 8 and 9 stay; 20 gives 10), 3 to 10 on 350 g white (0 and 1 give 3, 4 stays, 20 gives 10); a typed 7 stays when paper is picked (`heldBleed`, test `store/flapSizes.test.ts`). A design saved with less opens as it was saved. Not checked: other boards.

## Flap Details: where each number is drawn

`case 'flip-top-folio'` in `components/editor/boxFlapPlaces.ts`, from the places recorded in the info fixture (`details.groups`: one screenshot with every group closed and one of each opened group; read by eye, not measured). Pacdora writes small plain numbers; ours are labels, drawn at 0.6 of the usual size. Tested at the five reference sizes, on the six drawing stocks and on a 120 × 80 × 40 paperboard box, with all groups closed and with each group opened: no label over another, and none over the arrow or corner it (or another shown number) measures.

| Number | Arrow or lead | Label |
|---|---|---|
| Corner flaps | across the upper left corner flap from its outer cut to its crease, at mid height | under the arrow, as far right as NY's arrows leave room |
| NY | in the gap under that flap, 15 mm left of the base crease | right of the arrows, just above the gap |
| NX | right corner: across the base crease, in the gap | above the arrows |
| R | lead from the round end of the gap at the left base-crease corner, going right and down | inside the base, under the length arrow |
| SP | just right of the left wall's slots, middle of the first to middle of the second | right of the arrow, at mid height |
| SX | on the step at the top of the left wall's fold strip | left of the arrows, above the wall |
| Lid side flaps | down the tuck flap from the top cut to the tuck crease, a little right of the middle | right of the arrow |
| MT | lead to the wing's lower leaning edge, near the lid crease | under it, below the wing |
| MR | lead to the wing's lower left corner | left of the wing at that level |
| MT1 | lead to the tuck flap's leaning left side at two thirds of its height | left of the flap |
| MR1 | lead to the tuck flap's top left corner | up and left of the corner |
| R1 | lead to the round at the foot of the left wing | right and down, inside the end strip |
| Thumb cut | down the middle of the cut, from the crease to its deepest point | under the cut |
| R3 | lead to the right of the cut's round end | right of the cut, on the crease line |

Different from Pacdora, or not clear:

- Count (Locking tabs and slots 2) is not drawn, as on Pacdora, and is shown in the panel as a plain number with no unit (lead's change, 23 December 2026; it had read "2 mm" and was drawn at the right wall's first slot). Bleed is not drawn by Pacdora; ours draws it beside the right wall's first tab, as on our other boxes.
- Corner flaps: Pacdora writes the number near the arrow's right end; our label is 94 mm wide on a 130 mm flap and stops left of NY's arrows.
- NY: Pacdora writes it "right of the arrows, at the corner"; ours is right of the arrows but just above the gap, so that the label does not hide the 3 mm gap and its round end.
- R: Pacdora's number is right of a short lead inside the base; ours is further down, under the length arrow, to stay off that arrow's number.
- Thumb cut: the fixture describes "two small arrows across the cut just under the crease". Ours is one arrow down the cut, because in our drawing the number sets how deep the cut is. What exactly Pacdora's number measures at another value is not known (see below).
- NX: nothing in the drawing is NX long by itself (it reads the same as NY on all six stocks). Ours draws a 3 mm arrow across the base crease where Pacdora draws its two small arrows; the value is shown and not settable.
- The fixture's group list has NY before NX; the panel's own text (`details.raw`) and the drawing fixture have NX first. Ours follows the panel's text.

## Size arrows

`pickBasicDimensions`: length across the base W / 12 under its top edge, width down the base at 0.7 of its length, height up the upper end strip at 0.75. These are the places of Pacdora's three numbers on all six drawings (within 0.002 mm, tested). Overall arrows read 472 and 848; ours writes the width under the sheet as on every box in the app, Pacdora above it.

## 3D

A real fold tree (`styles/flip-top-folio.ts`), base on the ground. Order (Pacdora's, 28 December 2026): the end strips stand up with their corner flaps turned in; the side walls stand up outside them; both walls are rolled over together (rim and inner wall together), or on a box too short for that one a little after the other (`rollTogether.ts`); the wings turn in on the standing lids, one lid just after the other, and the tuck flaps turn square with them; the two lids come down and meet over the middle. On the way down a tuck flap opens a few degrees past square where its edge would otherwise swing past the middle into the other lid's flap (ours). On paperboard, which has one crease per wall, the tabs are bent back while the wall is turned over and let into the slots afterwards.

Tested: no panel passes through another on all 21 stocks at the default size, at the other four reference sizes, and at 120 × 80 × 40, 100 × 100 × 80, 300 × 100 × 30, 130 × 200 × 100 and 400 × 400 × 150 on 350 g white and E-flute; shut, the lids lie level at height H, the tuck flaps hang upright inside, walls, wings and corner flaps are upright. `foldCollisions.test.ts -t "flip-top-folio"` passes.

Compared with Pacdora's 3D by eye (sections below); bending the paper tabs is our choice. The thumb tab stays level with its lid. Known limits of the fold (rigid panels, found by trying sizes): a box shorter than about its height (for example 60 × 60 × 60, 100 × 100 × 90 on A-flute) has the inner wall swing into the far side while it is rolled over, and a box deeper than about 0.85 of its width (150 × 90 × 120) has the wings reach the other end as the lids close. The dieline is drawn all the same.

## Known differences and what is not checked

- Other stocks at other sizes: read on the editor drawing (last section). The five DXF size files are E-flute 1.5 mm.
- Step rules that fit every sample but are not pinned down between samples: the number of slots and SP (only W 302 and 350); the corner flap's stop at W / 2 − t (one file); tab `k` between t 1.5 and 3; NY, SX, R and R1 between t 1.5 and 3; `m` between the sampled thicknesses; slit `q` above 0.5 mm (400 g only); the 200 g art rules (no drawing of it: its sheet, crease coordinates and Info row match, its Details values were not read).
- Angles and radii (20°, 15°, 15, 15, 7.5) were the same on every reference. On a box much smaller than the references they are made to fit by limits of ours (wing ends at most 0.7 of the lid's depth, tuck sides 0.6 of its width, radii to the room left, thumb cut at most across / 8 and lid / 4). What Pacdora draws there was not read.
- Details panel: values read at the default size on six stocks; values at other sizes are the rules, compared with the geometry of the five DXFs (table above), not with the panel. Limits not read (ours). What a changed value does to the rest of Pacdora's drawing was not read: one number for the tuck flap's depth and the wings' width, both notch sides following MT1, and "Thumb cut" as depth with R3 as end radius are our reading of the default drawing.
- Inside and outside sizes: read at the default size only.
- Where each Details number sits follows the written description of screenshots; not compared pixel by pixel.
- 3D: compared with Pacdora by eye on E-flute at two sizes only.
- Safe area is the local rule (faces moved in), not a Pacdora reading.
- The migration `2026_12_23_100300_add_flip_top_boxes_folio.php` and the seeder entry were written, not run.

Check: `resources/js/lib/dieline/flipTopFolio156260.test.ts` (110 tests), `resources/js/lib/three/foldCollisions.test.ts -t "flip-top-folio"`.

## Lead's checks in the local editor (23 December 2026)

Seen in the editor at `http://localhost:8080/editor/flip-top-boxes-folio`, by eye and from the page's own read-outs:

| Check | Result |
| --- | --- |
| Sheet size per stock at 211 x 302 x 62 | E-flute 472 x 848, N-flute 468 x 849, B-flute 481 x 844, A-flute 493 x 838, white 210g 462 x 850.76: equal to Pacdora's Info figures. White 400g read 464 x 849.6 locally; Pacdora's figure for 400g was not compared in the editor. |
| Custom thickness range shown | E 1.1 to 2, N 0.8 to 1, B 2.5 to 3, A 4.5 to 5 mm. Pacdora's own ranges by size were read later (see the board sections). |
| Disabled stock | 120g kraft paperboard greyed, as on Pacdora. |
| Custom size 260 x 350 x 90 on E-flute | sheet 633 x 1056, drawing whole, arrows 90 / 260 / 350 (the DXF of this size is in the tests). |
| Flap Details | every group opened on its own: each number at the place recorded from Pacdora, no label over another. |
| 3D at closed, 73 %, 48 %, 24 %, open | closed flat folio box; lids with their wings standing open at half; flat sheet with the slots when open. Same stages as Pacdora's 3D by eye; angles, texture and timing not compared. |

## Range sweep (24 December 2026)

A tester set 211 × 602 × 62 and found three slots a wall on Pacdora where ours drew five: the slot count had been fitted at W 302 and 350 only. The box was then read on Pacdora's own drawing at 55 sizes (E-flute 1.5 mm and 350 g white 0.5 mm; L 100 to 500, W 40 to 800, H 30 to 150): the sheet's cut extent and the summed lengths of its cut and crease lines, and where they differed from ours the coordinates of the cut. The readings are in `resources/js/fixtures/dielines/sweeps/flip-top-boxes-folio-156260.json`, checked by `resources/js/lib/dieline/pacdoraSweeps.test.ts`. All 55 match.

What the sweep changed:

| Rule | Was | Pacdora |
| --- | --- | --- |
| Slots a wall | max(1, floor((W / 50 − 1) / 2)) | 1 below W 120, 2 from 120, 3 from 350 |
| Slot length | floor(W / (2 n + 1)) | round(W / (2 n + 1)); a lone slot 2 · round(W / 5) |
| Lid flap depth | H − board | min(H − board, W / 2): 60 at W 120, 50 at W 100 (H 62) |
| Corner radius of the wings and tuck flaps | 15, with limits of ours | one radius for both: min(15, floor(W / 20), flap / 2, (lid − 2 · flap · tan 20°) / 4) |
| Wing angle | 20°, less where the lid was shallow | 20° at every size read |
| Thumb cut | 7.5, at most a quarter of the lid | 7.5 down to W 40 (ours: at most half the lid) |

Not read: widths between the count changes other than 119/120 and 349/350 on one board each (119 on paperboard, 120 on both, 349 and 350 on both); the Details panel's values at the sizes where the flap is capped. Read since: widths from 20.6 to 2000, and flutes other than E away from the default size.

## 3D compared with Pacdora (25 December 2026)

Pacdora's own 3D view (its preview enlarged, slider at closed, about three quarters, about half and open) and the local 3D in the editor were looked at side by side, by eye.

| Stage | Pacdora | Local | Result |
| --- | --- | --- | --- |
| Closed | flat box, the two lid halves meeting across the top | the same | same by eye |
| About three quarters / half | tray formed; the front lid half standing with the thumb cut in its edge, the back half behind it with its two wings | the same two halves, the front one leaning out | same by eye |
| Open | flat sheet | flat sheet | same by eye |

Not compared: fold angles at each step, timing, paper texture and the board's thickness in 3D.

### Order of the fold (28 December 2026)

Everything below is by eye, from Pacdora's 3D view (preview enlarged) and ours at the same size and slider place, looked at one after the other: 211 × 302 × 62 and 400 × 302 × 80, 1.5 mm E-flute. Ours used to turn the tuck flaps back flat on the lids first and roll one side wall after the other; both are changed.

| Slider | Pacdora | Local, after the change | Result |
| --- | --- | --- | --- |
| Closed | shut, lids meeting over the middle | the same | same by eye, both sizes |
| 87 % (default size) | lids coming down like a tent, tuck flaps square on them | the same, ours a little further down | same order by eye |
| 75 % | lids standing, wings and tuck flaps turned in square | the same | same by eye, both sizes |
| Half | tray made or all but made, lids standing, wings and tuck flaps flat in the lids' plane | the same; at the default size Pacdora's inner walls are still on the way down, ours are down | same by eye |
| 38 % (default size) | inner walls about 45° over | about 30° over | same order by eye |
| Open | flat sheet | flat sheet | same by eye, both sizes |

That both of Pacdora's walls roll at once was seen on 156000; here only one of them was in the picture. Angles were judged, not measured.

## Largest sizes (25 December 2026)

Pacdora's form keeps length, width and height at 2000 mm each (5000 typed; a width of 2001 or more stays in the field but is not drawn). Ours now does the same (`PACDORA_DIMENSION_MAX` in `lib/dieline/index.ts`; it was 1200). Four readings on E flute, in the fixture, all matching: 2000 × 302 × 62 (2261 × 848, cut 8067.97, creases 14358.39), 2000 × 302 × 2000 (10013 × 4905, 32272.02, 22110.39), 2000 × 1999 × 2000 (10013 × 9996, 56176.17, 34210.39) and 2000 × 2000 × 2000 (10013 × 9999, 56188.49, 34218.39). Not checked: other boards at these sizes.

## Second board and other thicknesses (25 December 2026)

Read on Pacdora's editor drawing on E-flute; 45 rows in the fixture's `corrugated-e` set, all matching.

- **Found and fixed, E-flute at its own other thicknesses.** At 800 × 600 × 100 on 1.1, 1.2, 1.3, 1.4, 1.6, 1.7, 1.8, 1.9 and 2 mm (cut coordinates compared at each), and 2000 × 2000 × 2000 on 1.1 and 2 mm, 2000 × 2000 × 100 and 800 × 2000 × 100 on 2 mm:
  - the fit is 1 up to 1.4 mm and 2 from 1.5 (ours rounded 1.2 boards, so 2 from 1.3);
  - the tab is 1.5 up to 1.5 mm and 2 from 1.6 (ours: 2 from 3 mm);
  - the doubled wall's slot is 3.5, 3.5, 4, 4, 5, 5 from 1.1 to 1.6 mm and stays 5 to 2 mm (ours grew to 6);
  - the inner wall's step is the board itself up to 2 mm, and the wing's foot radius 1 from 1.5 to 2 mm (ours changed both above 1.5).
  The stocks' own calipers (N 1, F 1.2, E 1.5, B 3, C 4, A 5) draw as before.
- Not checked: 350 g white at 2000 mm sizes beyond the rows already in the fixture.

## Every stock at its other thicknesses (28 December 2026)

Read on Pacdora's editor drawing at 300 × 302 × 80 mm: N 0.8, 0.9, 1; F 1; B 2.5, 2.7, 2.9; C 3.5, 3.7, 3.9; custom corrugated 0.8, 1.5, 2.1 to 2.4, 3.2, 3.4, 4.2, 4.4, 4.5, 4.7, 4.9; custom white 0.2, 0.3, 0.4, 0.45, 0.5, 0.51, 0.6, 0.7, 0.8. All 34 are in the fixture and match.

- **Found and fixed:** the fit (`lidFit`), the doubled wall's slot (`foldSlot`), the slit over 0.5 mm, and over 2 mm the gap under the corner flap and the three radii and steps that are half the fit. The stocks' own calipers draw as before.
- 0.8 mm is drawn as flute whatever the stock.

### The material menu follows the size (28 December 2026)

Read off the menu itself at 146 sizes, all in `material-menu-by-size.json`; the rule is `folio156260BoardTop` in `lib/dieline/boardRange.ts` and fits every one. It goes by the longer and the shorter side, whichever is typed as the length.

- By the longer side: F to 60 mm, B to 160, BE to 210, A above. At 161 to 210 mm on a box lower than a third of the shorter side: B.
- Narrow box (shorter side under 0.4 of the longer): no more than B to 30 mm of the shorter side, BE to 80, A to 120, BB to 150, BC and AB above; double wall only where the height is half the shorter side or more.
- Any other box: BB, BC and AB over 300 × 250 mm where the height is 0.665 of the shorter side or more (266 at 400 on, 200 at 302 off).
- Under 30 mm of height: E at most, and only to 1.5 mm, custom corrugated too (read at 21, 25, 28 and 29 mm; ours said 2 until this was read).
- Custom corrugated board: to 5.5 mm where BB is the last, to 7 where AB is. AB itself is fixed at 7 (BC 6 to 7, BB 5.5 to 6).
- A size edit changes the stock as on Pacdora: a flute whose own range the size cuts short, and any custom board, does not outlast it. They change to BC where 7 mm is the most (AB too), A at 5 and 5.5, C at 4 (BE too), B at 3, F at 1.5 (E too) and N at 1; custom papers to 200 g art paper. B at 3 and N at 1 were read on 102051 and 156000, not here. The rule is `fitStockToSize` in `resources/js/lib/three/materials.ts`, the readings are in `resources/js/fixtures/dielines/stock-after-resize.json` (28 December 2026), checked by `lib/three/materialMenuBySize.test.ts`.

### Double wall (28 December 2026)

Custom board at 5.5, 5.8, 6, 6.2, 6.5, 6.8 and 7 mm, BB (6), BC (7) and AB (7) at 600 × 230 × 150, 600 × 230 × 120 (BC, AB) and 600 × 150 × 90 (custom 5.5); the cut coordinates at 5.5, 6.2, 7 and on AB were compared too. All match.

- **Found and fixed:** over 5 mm the doubled wall's slot is three boards again (A-flute's 15 is its own); the gap under the corner flap is never over 6 mm.
- AB-flute is cut as a 7 mm board, but its lids, its fit (10) and its Info sizes (inner 552 × 220 × 110, outer 606 × 236 × 126 at 600 × 230 × 120) are those of 8 mm.
- Not checked: Details panel, print edge and 3D view on double wall.

## Thicknesses in hundredths, uneven sizes and inches (29 December 2026)

Read: custom corrugated board at 46 thicknesses (0.9 to 7 mm) at 320 × 280 × 240, 54 (0.81 to 2.95) at 130 × 110 × 40 and 8 at 1000 × 700 × 600; custom white at 31 (0.21 to 0.78) at 1000 × 700 × 600; custom kraft, custom art, B-, C- and A-flute away from the default size; 17 uneven sizes; 15 widths round the steps of the corner radius; 5.93 × 7.875 × 3.375 in on E-flute (150.62 × 200.02 × 85.72). All rows are in the sweep fixture and match (size 0.02, creases 0.1, cut 0.15 mm).

- **Found and fixed:** the fit and the doubled wall's slot have steps between the tenths (`lidFit`, `foldSlot`); the lid flap's depth goes **down** to the half millimetre; the corner radius is `round(lid / 10)`, not a twentieth of the width.
- Pacdora turns every typed inch into millimetres and rounds it to 0.01 mm (`toFixed(2)`) before drawing; its fields and labels then show the rounded size (7.8748 in for a typed 7.875). Ours does the same (`sizeToMm` in `geometry.ts`, `inchRounding.test.ts`).
- No page can be read at every size: sizes and thicknesses between the readings come from the rules.

## Smallest sizes and other materials (29 December 2026)

Read, all matching: 80 × 85 × 50 and 200 × 60 × 80 on E-flute, 60 × 60 × 60 on N-flute, 200 × 150 × 50 on B-flute, 200 × 150 × 24 and 200 × 21 × 24 on F-flute, and 15 small or low sizes in 350 g white from 20.4 × 20.6 × 20.4 up. All these rows are in the sweep fixture.

- **Found and fixed:** the tuck flap's corners are also no rounder than a quarter of what its two leaning ends leave of the length: (L − 2 · flap · tan 15°) / 4, 2.57 at 21 × 60 × 20.6.
- **A height above the length is drawn as the length** (60 × 100 × 80 came out 60 high); above the width it stays (200 × 60 × 80). Our form does the same (`pacdoraFormSize`).
- **Smallest size Pacdora's form takes:** length 20 + 2 boards − the board's room (20.4 in 0.5 mm), width and height 20 + the room (20.6). Our form now keeps the same smallest sizes (`formDimensionMin` in `lib/dieline/index.ts`, test `dimensionLimits.test.ts`). A saved design under them stays valid and is not changed.
- **No flute at all** at 40 × 40 × 35: E-flute turned to 350 g white. Ours does the same.
- Info panel at 300 × 302 × 80: 350 g white inner 296.6 × 301.4 × 79.4, outer 300.4 × 302.4 × 80.4; E-flute inner 289 × 300 × 78, outer 301 × 303 × 81. Ours are the same.

## Print edge away from the default (30 December 2026)

Read at 12 sizes on E-flute (90 × 80 × 45 to 500 × 300 × 62) and 4 on B-flute. **Found and fixed:** at 100 × 100 × 50, 300 × 150 × 100, 200 × 120 × 60 and 90 × 80 × 45 our line missed the corner that the wall's slanted end adds beside the corner flap. The print edge now follows the cut itself round that gap, by the shared `lib/dieline/printEdge.ts`; the sheet labels were right. The readings are in `resources/js/fixtures/dielines/print-edges/`, checked by `pacdoraPrintEdges.test.ts`.

## What a typed number holds (31 December 2026)

Read on Pacdora step by step: sizes 211 × 302 × 62, 260 × 350 × 90, 320 × 420 × 80, 180 × 300 × 45 and others, E-, B-, C- and A-flute, 350 g white and kraft. The rows are the test `resources/js/store/heldDetails156260.test.ts`: every printed number, sheet, summed cut and crease, print edge.

- Opening the Details tab, or typing the bleed alone, holds nothing: all numbers follow the box.
- One other number typed (Corner flaps and MT1 were read) holds all the others over a new size and board, NX, the number of slots and SP among them. **SX is not held**: it is the board's own (0.5 paper, 1.5 E, 2 B, 2.5 C, 3 A).
- A held number is only shown within its limits; the number itself comes back when the box lets it (129.5 and 60.5 after 96.5 and 43.5 at 45 high).
- Limits the held numbers showed: Corner flaps and Lid side flaps not over the box's own; NX not under the board; NY not under 3 mm on flute (read on C-flute; a held 3 stays on A and B).
- The slots of a held number are W / (2 n + 1) long, to the millimetre, not half of SP: 70 at W 350 and 84 at W 420 with two slots, SP still 120.
- Bleed: a typed 4 stays over a size, rises to 5 on flute, and stays 5 when paper is picked again.

Ours: in the store (`HOLDS_DETAILS`, `HOLDS_BLEED`) and, for a box that holds, in `flipTopFolio` (`flapSpecs.ts`). A design saved with typed numbers before this has only those stored: it opens, and follows a new size, as before, until another number is typed.

Found on the way: in an inch design the typed number of slots was taken as inches (3 became 76, held to the most the wall takes). It is a plain number now for a box that holds; an inch design saved with a typed number of slots before this still draws as it did.

Not read: what typing SX, the number of slots or SP itself does to the others (ours holds them the same way; a held SP leaves 10 mm between the slots and at each corner), a second number typed while a first is shown clamped, holding over a typed thickness or in inches.

- Not checked (31 December 2026): which way an exact half of a hundredth of a millimetre goes when a size is typed in inches (8.125 in is 206.375 mm). The page took it down on every box where it was read; here it was not read, and ours still rounds as before (`HALF_INCHES_DOWN` in `lib/dieline/geometry.ts`).
