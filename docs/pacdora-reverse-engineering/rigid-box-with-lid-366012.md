# Rigid box with lid dieline 366012

[Pacdora template 366012](https://www.pacdora.com/dielines-detail/custom-dimensions-box-with-lid-luxury-box-dieline-366012)
maps to product `rigid-box-with-lid`, style `rigid-box-with-lid`, a new generator
([rigid-box-with-lid.ts](../../resources/js/lib/dieline/styles/rigid-box-with-lid.ts)).
It is a rigid box of four loose pieces: a board tray and a shallow board lid that lifts
off it, each one piece of board under its own wrapping paper.

Default: Manufacture dimensions 279 × 189 × 114 mm, 2 mm board. L × W is the tray's floor
board and H its walls' height, which is the inside of the tray. Pacdora takes boards from
0.5 to 5 mm, has no Details tab for this box and draws no overall-size arrows.

## Reference

All readings are of 23 December 2026 and are kept untouched in
`resources/js/fixtures/dielines/`:

| File | What it is |
| --- | --- |
| `rigid-box-with-lid-366012-<L>x<W>x<H>-rigid-2mm-reference.dxf` | Pacdora's DXF export at 279×189×114, 240×160×90, 320×189×114, 320×230×114 and 320×230×150, all in 2 mm board. 328 entities each (168 cut lines, 32 cut arcs, 56 folds, 72 bleeds), the four pieces stacked up the sheet: tray wrap (144), lid wrap (144), tray board (20), lid board (20). |
| `rigid-box-with-lid-366012-pacdora-info.json` | The editor at the default size in 0.5, 1, 1.5, 2, 3 and 5 mm board: the Info panel's inner and outer size, each piece's cut size, and each piece's own drawing (cut, creases, bleed, size arrows). |

The DXF at the default size and the editor drawing at 2 mm are the same lines. The pieces
lie apart on Pacdora's sheet, and in another order than on its canvas, so each piece is
compared on its own, from its own cut corner; the whole sheet is not compared at once.

## Construction rules

t is the board's thickness, e = t + 0.1 the strip of wrap over a board's edge. Lengths in mm.

| Piece (Pacdora's name) | Part key | Rule |
| --- | --- | --- |
| Hard board paper of bottom box | `base-board` | Floor L × W with a wall H on each side: (L + 2H) × (W + 2H). The head and foot walls are L + 2t wide, running a board past the floor at each end; four cuts of length t free them from the side walls. Four creases round the floor. |
| Wrapping paper of bottom box | `base` | Face (L + 2t + 0.15) × (W + 2t + 0.15); wall h = H + 0.43 + (√2 − 1)·t, to the hundredth. Overall face + 2 × (T + e + h) each way, T the turn-in. See below. |
| Hard board paper of top box | `lid-board` | Top (L + 2t + 1.8) × (W + 2t + 1.8) with a wall D = max(20, round((H − 15) / 3)) on each side (to the whole millimetre, never under 20); otherwise as the tray's board. |
| Wrapping paper of top box | `lid` | Face (L + 4t + 1.95) × (W + 4t + 1.95); wall D + 0.5 + 0.4·t, to the tenth. Otherwise as the tray's wrap. |

Sizes: inner and manufacture L × W × H; outer (L + 4t + 1.95) × (W + 4t + 1.95) × (H + 2t + 0.45).

### A wrap

Across and down, from each edge: turn-in T, edge strip e, wall, then the face.

**Turn-in T** = min(L ≥ 200 ? 20 : 15, floor(H / 2)): 20 mm on a box 200 mm long or longer,
15 mm on a shorter one (the width does not count), and never more than half the tray's
height, to the whole millimetre below. Both wraps use the same T.

24 creases:
the face's four sides, each wall's top and each turn-in's edge, the four corner lines of
each head and foot wall's ears.

- **Ears.** The head and foot walls each carry an ear at both ends, T round the corner
  onto the side wall. An ear's foot is T / 2 up from the face's corner; from there one cut
  runs to a round relief beside the corner. Its own turn-in is e shorter than the wall's
  (T − e).
- **Slots.** Between an ear's turn-in and the wall's, on the corner line, is a slot of
  half-width n with a round end of radius r. The round's centre is m + r short of the
  wall's top crease, so the slot's straight sides run T + e − m − 2r in from the sheet's
  edge.
- **Side walls.** A side wall is r shorter than the face at each end; its turn-in steps
  in by q more, the step starting q before the edge crease.
- **Thickness rules**, read on Pacdora's drawing at fifteen boards (0.5, 1, 1.5, 2, 3, 5 at
  the default size; 0.7, 1.2, 1.8, 1.9, 2.2, 2.9, 3.5, 4 at 199 × 140 × 131; 2.5 at
  230 × 140 × 90 and 230 × 140 × 33):

  | | 0.5 | 0.7 | 1 | 1.2 | 1.5 | 1.8 | 1.9 | 2 | 2.2 | 2.5 | 2.9 | 3 | 3.5 | 4 | 5 | Rule |
  | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
  | Round radius r | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.8 | 0.9 | 1 | 1.2 | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | clamp(t − 1, 0.5, 1.5) |
  | Corner relief's gap g | 0.5 | 0.7 | 0.7 | 0.7 | 0.7 | 0.7 | 0.7 | 0.7 | 0.7 | 0.7 | 0.7 | 0.7 | 0.7 | 0.7 | 0.7 | min(0.7, t) |
  | Slot half-width n | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | t < 2 ? 1.5 : 2 |
  | Slot end's sink m | 0.3 | 0.4 | 0.5 | 0.5 | 0.5 | 0.8 | 0.9 | 1 | 1.2 | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | r > 0.5 ? r : min(r, e / 2) |
  | Side turn-in's step q | 0.125 | 0.175 | 0.25 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 1 | 1 | 1 | 1.5 | t ≤ 1 ? t / 4 : t < 3 ? 0.5 : t < 5 ? 1 : 1.5 |

  The helper's first rules for n, m and q fitted only the six default-size boards and were
  wrong at 1.8, 2.5 and 4 mm; the lead's readings corrected them. Each step lies between
  two readings (n between 1.9 and 2; q between 1 and 1.2, 2.9 and 3, 4 and 5); exactly
  where is not verified.

- **Bleed** 3 mm: the outline without its reliefs and slots, each quarter moved straight
  out by 3 both ways (36 lines).
- Rounds are drawn as 32 straight pieces each; Pacdora's are arcs.

### Size labels

Pacdora writes three sizes on its canvas, all on the tray's board, and so does the editor
(`pickBasicDimensions`): L across the floor, three quarters down it; H up the head wall
and W down the floor, both three quarters across the floor.

### Ours, not Pacdora's

- The lowest tray is the editor's general 20 mm. Pacdora draws a 20 mm tray too; its own
  lowest was not read.
- How the four pieces are set out on our sheet.
- 3D: the tray stands on the ground; the lid sits over its rim and lifts straight off
  with the slider.

## Results

| Check | Reference | Result | Label |
| --- | --- | --- | --- |
| Cut, crease and bleed of each of the 4 pieces, 5 sizes at 2 mm (`compareDielineDxf`, 0.02 mm, piece by piece) | 5 DXF exports | Every layer "sampled match". Largest gap: wraps' cut 0.0009 mm (our rounds are 32-sided), every other layer 0.0000 mm. The boards have no bleed in either ("absent in both; not checked"). | verified match |
| Cut, crease and bleed of each of the 4 pieces at 0.5, 1, 1.5, 2, 3 and 5 mm, default size | editor drawings | Largest gap: wraps' cut 0.0006, 0.0007, 0.0007, 0.0012, 0.0019, 0.0019 mm; creases 0.0001 mm or less; bleed and boards 0.0000 mm | verified match |
| Each piece's cut size at the same six thicknesses | Info panel | Equal to the hundredth | verified match |
| Inner and outer size at the same six thicknesses | Info panel | Equal | verified match |
| Wrap turn-ins (20), edge strips (e), walls, face, ears (20 × 10, turn-in 20 − e), slots, side steps and round radii | measured on the DXFs (5 sizes) and on the drawings (6 thicknesses) | Equal to the rules and to ours | verified match |
| Turn-in and ear at 21 more sizes (L 80 to 230, H 20 to 131): 10, 12, 15, 16, 17, 20 | lead's readings of Pacdora's drawing | Equal to T = min(L ≥ 200 ? 20 : 15, floor(H / 2)) | verified match at those sizes |
| Ten more whole drawings (five sizes in 1, 2.5 and 4 mm; 199 × 140 × 131 in 0.7, 1.2, 1.8, 3.5, 4 mm): piece sizes, every straight cut and every crease in a quarter of each piece, both ways | lead's readings of Pacdora's drawing | Within 0.02 mm | verified match (rounds and the far three quarters not read) |
| Boards: floor, walls, the head and foot walls' run past the floor (t) | measured on the DXFs and on the drawings | Equal | verified match |
| Lid wall 25, 33, 45 mm at H = 90, 114, 150 | 5 DXF exports | Equal | verified match at those three heights |
| Lid wall at H = 20, 25, 30, 33, 35, 40, 60, 70, 90, 130, 131: 20 up to 70, then 25, 38, 39 | lead's readings of Pacdora's drawing | Equal to max(20, round((H − 15) / 3)) | verified match at those heights |
| Piece count, order and names | editor | 4, as Pacdora names them | verified match |
| Three size labels: text, arrow ends, arrow place, at the six thicknesses | editor drawings | Equal: `279 mm`, `114 mm`, `189 mm` | verified match |
| Thickness limits at the default size | editor | 0.5 to 5 mm | verified match |
| Thickness limits at other sizes | editor | Pacdora lowers the top on shorter boxes (see Unverified); ours stays 0.5 to 5 | **known difference, rule not found** |
| Lowest height 20 mm | Pacdora draws 20 mm | The editor's general limit | local-only observation |
| 3D: lid over the tray, shut size 288.95 × 198.95 × 118.45, lid lifts off | Info panel's outer size; Pacdora's 3D view at shut, half and open | Shut size equals the outer size; by eye the same box and the same motion (the lid lifts straight up off the tray) | compared by eye only |

Controls: against the default DXF, a box 0.1 mm longer or wider, or in 2.1 mm board, fails
on all four pieces; 0.1 mm higher fails on the tray's two pieces (the lid's wall is a whole
millimetre) and 3 mm higher on all four.

Tests: [rigidBoxWithLid366012.test.ts](../../resources/js/lib/dieline/rigidBoxWithLid366012.test.ts).

## Lead's review (23 December 2026)

The helper built the box from the five DXF exports and the six default-size drawings. The
lead then read Pacdora's editor at sizes the helper had not used, and found four rules
that only show away from those sizes; all four are now in the generator and tested:

1. **Turn-in and ears** follow the box's length and height (they were a fixed 20 and 20 × 10).
2. **Lid wall** is a whole millimetre and never under 20 (it was (H − 15) / 3, which gave
   38.33 at H = 130 and 15 at H = 60; Pacdora draws 38 and 20).
3. **Slot half-width, slot sink and side step** step differently between the six default boards.
4. **Lid wrap's wall** is taken to the tenth (0.02 mm off at 0.7, 1.2 and 1.8 mm before).

Readings are in `resources/js/fixtures/dielines/rigid-box-with-lid-366012-pacdora-sizes.json`.
Pacdora's page saved a project of its own while the sizes were typed (its auto-save); nothing
was downloaded or deleted.

In the local editor: the default sheet next to Pacdora's canvas (same four pieces, order,
names and three size arrows); board 6 → 5 and 0.3 → 0.5; 320 × 230 × 150 and 150 × 100 × 25
redraw; piece names whole; size numbers inside the tray board; 3D shut, half and open.

## Unverified

- **Top of the thickness range.** Pacdora's "Custom thickness" range shrinks on shorter
  boxes: 0.5–5 at 279 long (heights 25 to 131), 0.5–4 at 199 long and 90 to 131 high,
  0.5–3 at 199 long and 25 to 60 high, 0.5–2 at 100 × 189 × 25. The rule was not found
  (13 readings, in the fixture's `boardRangeTop`). **Ours allows 0.5–5 at every size**, so
  on a short box ours takes a board Pacdora refuses; the dieline there follows the rules
  above but has no Pacdora drawing to compare with.
- **Lid depth** between the heights read, and for a height that is not a whole number
  (whether Pacdora rounds a half up or down): not checked.
- **Turn-in** on a box shorter than 80 mm, and whether its 200 mm step moves with anything
  but the length (the width was changed from 100 to 250 without moving it): not checked.
- **Tray wrap's wall** H + 0.43 + (√2 − 1)·t, to the hundredth: fits every board and size
  read; the slope is still a fit.
- **Boards between 4 and 5 mm**: not read (Pacdora's range stopped at 4 at the size used).
- **Rounds and slanted cuts** at the new sizes: the second reader took the slanted straight
  cuts of five drawings (they match); the round ends were not read there. The default-size
  drawings and the DXFs compare the rounds.
- **Label lettering**: the size of the label's letters and where the text sits beside
  its arrow were not compared.
- **Whole sheet**: how the four pieces are set out on our sheet is ours; Pacdora's canvas
  layout was not compared.
- **Inches**, and any material other than board under wrap paper: not checked.
- **3D**: no panel passes through another in our fold test at the five DXF sizes, at 0.5
  and 5 mm, and at the fourteen other sizes read or tried (down to a 20 mm tray). Compared
  with Pacdora's 3D by eye at shut, half and open only: angles, timing, texture and how
  the papers' turn-ins and ears look inside are not checked.

## Largest sizes (25 December 2026)

Pacdora's form keeps the length and the height at 2000 mm (20000 typed) and shows 2000 in the width field; a width of 1999 was drawn, and 2000 too (see the last section). Ours takes 2000 each (`PACDORA_DIMENSION_MAX` in `lib/dieline/index.ts`; it was 1200). One reading in 2 mm board (4 pieces), in the fixture, matching: 2000 × 1999 × 2000.

## Second board and other thicknesses (25 December 2026)

- A width of 2000 is drawn: 600 × 300 × 2000 and 600 × 2000 × 2000 on 2 mm board, 600 × 2000 × 2000 and 2000 × 2000 × 2000 on 3 mm board, each of the 4 pieces matching (in the fixture; the 3 mm rows as a set with its own board).
- The limit is 2000 for length, width and height on 3 mm board as on 2 mm (20000 typed from 1990 each).
