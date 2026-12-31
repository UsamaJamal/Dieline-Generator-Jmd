# Custom dimensions luxury box rigid box dieline 360090

[Pacdora template 360090](https://www.pacdora.com/dielines-detail/custom-dimensions-luxury-box-rigid-box-dieline-360090)
maps to product `luxury-rigid-box-360090`, style `rigid-luxury-360090`, a new generator
([rigid-luxury-360090.ts](../../resources/js/lib/dieline/styles/rigid-luxury-360090.ts)).
It is a rigid box of eight loose pieces: two board trays of the same size (the bottom box
and the top box), each under its own wrapping paper, joined along the back like a book by
two papers (one inside, one on the back), and an interior frame of board under its own
paper that stands in the bottom box and shows above its rim.

Default: Manufacture dimensions 208.6 × 158.6 × 42 mm, 2 mm board. L × W is a tray's floor
board and H its walls' height. Pacdora takes boards from 0.5 to 4 mm at the default size
(5 typed there becomes 4) and draws no overall-size arrows.

## Reference

Kept untouched in `resources/js/fixtures/dielines/`:

| File | What it is |
| --- | --- |
| `luxury-rigid-box-360090-<L>x<W>x<H>-rigid-2mm-reference.dxf` | Pacdora's DXF export at 208.6×158.6×42, 170.6×130.6×30, 250.6×158.6×42, 250.6×190.6×42 and 250.6×190.6×60, all in 2 mm board (23 December 2026). 376 entities each, the eight pieces stacked up the sheet: bottom wrap (40 cut lines, 12 cut arcs, 20 folds, 28 bleeds), frame wrap (25, 8, 13, 22), top wrap (as the bottom one), inside paper (6, 0, 3, 4), back paper (5, 0, 1, 4), the two tray boards (24, 0, 4, 0 each), frame board (26, 0, 3, 0). |
| `luxury-rigid-box-360090-pacdora-info.json` | The editor at the default size in 0.5, 1, 1.5, 2, 3 and 4 mm board (23 December 2026): the Info panel's inner and outer size, each piece's cut size, and each piece's own drawing (cut, creases, bleed, size arrows). |
| `luxury-rigid-box-360090-pacdora-sizes.json` | The lead's readings of 24 December 2026, taken after the generator was written: every piece's straight cuts, rounds and creases at 120×90×25 and 199×150×42 (2 mm), 208.6×220×42 in 0.7, 1.8, 2.5 and 3.5 mm, and 300×220×80 in 3 mm; and the frame's two piece sizes at twelve more heights. |

The DXF at the default size and the editor drawing at 2 mm are the same lines. The pieces
lie apart on Pacdora's sheet, and in another order than on its canvas, so each piece is
compared on its own, from its own cut corner; the whole sheet is not compared at once.

## Construction rules

t is the board's thickness, e = t + 0.5 the strip of wrap over a board's edge, h = H + 0.3
a wrap's wall. Lengths in mm.

- **T**, a tray wrap's turn-in: min(20, half of H to the whole millimetre below).
- **B**, the frame board's height: H + 10 − t.
- **F**, the frame wrap's turn-in: 20 while B is under 80 and 30 from 80, and never over
  half of B to the whole millimetre below.

| Piece (Pacdora's name) | Part key | Rule |
| --- | --- | --- |
| Hard board paper of bottom box | `base-board` | Floor L × W with a wall H on each side, the four corners cut off at 45°, H / 2 each way: (L + 2H) × (W + 2H). Four creases round the floor. Each corner square is cut loose from the two walls beside it along the walls' ends, but for a nick: with g = min(2t, 4), the cut runs from the floor's corner to 2g from the board's edge, and again from g to the edge. |
| Wrapping paper of bottom box | `base` | Face (L + 0.7) × (W + 0.7); a wall h on the front and on both sides, each with an edge strip e and a turn-in T beyond it; no wall at the back. (L + 0.7 + 2(T + e + h)) × (W + 0.7 + 2T + e + h + 10). See below. |
| Hard board paper of top box | `lid-board` | The same drawing as the bottom box's board. |
| Wrapping paper of top box | `lid` | The same drawing as the bottom box's wrap. |
| Hard board paper of interior frame | `sleeve-board` | Two halves, B high, 20 apart: (2(L + W) − 8t + 16.8) × B. The first is a long wall L − 2t − 0.8 and a short wall W − 2t − 0.8 with a crease between, and a notch t deep at each end over the middle half of the height. The second is L − 3t − 0.8 and W − 3t − 0.8 with a crease between, and a tongue t long at each end that fits the notch. Pacdora also draws a crease 0.0001 long at the top of the first half's crease. |
| wrapping paper of interior frame | `sleeve` | Two halves, 20 apart, F + e + B high, 2T + 20 + 2(L − 2t − 0.5) + 2(W − 2t − 1.3) − 0.3 long. The first: an ear T wide, a long wall L − 2t − 0.5, a short wall W − 2t − 1.3, an ear T wide; the ears' free edges slant in at 10°. The second: a long wall L − 2t − 0.8 and a short wall W − 2t − 1.3, no ears. Above every wall the edge strip e and the turn-in F, with a slot of the board's radius at each wall's end. |
| Inside - Connection paper | `lid-liner` | (L − 0.5 − 2t) × (2(T − 0.5) + 2t + 1.5): a flap T − 0.5, two strips t + 0.75, a flap T − 0.5; three creases. |
| Back - Connection paper | `back-strip` | (L − 0.5) × (2H − 1), one crease across the middle. |

Sizes: manufacture L × W × H; inner (L − 4t − 0.6) × (W − 4t − 0.6) × (2H − 2t);
outer (L + 0.3) × (W + 0.3) × (2H + t + 0.3).

### A tray's wrap

- Front corner ears: T wide, hung on the front wall's ends; the foot is max(2.5, t)
  above the face's corner and ends 0.15 short of it.
- At the back the face turns up by T between two 45° mitres, and each side wall goes on
  round the corner as an ear T + 10 long. The slots between them end in rounds of the
  board's radius, and so do the face's two back corners.
- Small cuts that follow the board (read at ten boards; see the hold-out list for where
  each step may lie):

| Board | 0.5 | 0.7 | 1 | 1.5 | 1.8 | 2 | 2.5 | 3 | 3.5 | 4 | Rule |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Side wall's edge below the face's corner | 0 | 0 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 1 | 1 | 1 | 0 under 1 mm, 0.5 from 1 mm, 1 from 3 mm |
| Round at a turn-in's corner | 0.5 | 0.5 | 1 | 1 | 1.5 | 1.5 | 2 | 2.5 | 3 | 3 | 0.8 t to the half millimetre, at least 0.5 |
| Cut up the corner line | 0.3 | 0.4 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 1 | 1 | 1 | (t + 0.1) / 2 up to 0.5, and never under the first row |
| Ear's foot | 2.5 | 2.5 | 2.5 | 2.5 | 2.5 | 2.5 | 2.5 | 3 | 3.5 | 4 | max(2.5, t) |
| Board's corner nick g | 1 | 1.4 | 2 | 3 | 3.6 | 4 | 4 | 4 | 4 | 4 | min(2t, 4) |

### Bleed

The papers carry a 3 mm bleed; the boards none. Pacdora's bleed is not its cut outline moved
out 3 mm. It is that outline, starting at the point its path starts at, with every round
taken as straight pieces of 18° at most (15° on the 0.5 mm rounds), then with every point
left out that lies within 0.1 mm of the line from the last point kept to the next point,
and what is left moved out 3 mm with sharp corners. `pacdoraBleed` does the same. That is
why Pacdora's bleed has 28 edges round a wrap at 2 mm but 74 at 4 mm.

### Size labels

Pacdora writes three sizes on its canvas, all on the bottom box's board, and so does the
editor (`pickBasicDimensions`): L across the floor, three quarters down it; H up the head
wall, a quarter across the floor; W down the floor, three quarters across it.

### Ours, not Pacdora's

- The lowest tray is 20 mm, which is Pacdora's own lowest too (29 December 2026).
- How the eight pieces are set out on our sheet (four rows, in Pacdora's canvas order).
- 3D: see Results. Each tray is fitted to its half of Pacdora's outer size, so the two
  rims meet when the box is shut (the wraps alone would leave t − 0.3 between them).
- The wrap's back flap and back ears are not drawn in 3D: they lie on the back wall under
  the back paper, which is shown on both back walls instead.

## Results

Gaps are the largest distance between the two drawings, both ways.

| Reference | Cut | Crease | Bleed | Result |
| --- | --- | --- | --- | --- |
| DXF 208.6 × 158.6 × 42, 2 mm, 8 pieces | 0.0006 | 0.0000 | 0.0015 | verified match |
| DXF 170.6 × 130.6 × 30, 2 mm, 8 pieces | 0.0006 | 0.0000 | 0.0013 | verified match |
| DXF 250.6 × 158.6 × 42, 2 mm, 8 pieces | 0.0006 | 0.0000 | 0.0015 | verified match |
| DXF 250.6 × 190.6 × 42, 2 mm, 8 pieces | 0.0006 | 0.0000 | 0.0015 | verified match |
| DXF 250.6 × 190.6 × 60, 2 mm, 8 pieces | 0.0006 | 0.0000 | 0.0018 | verified match |
| Editor drawing, 0.5 mm board, 8 pieces | 0.0002 | 0.0000 | 0.0043 | verified match |
| Editor drawing, 1 mm board, 8 pieces | 0.0003 | 0.0000 | 0.0011 | verified match |
| Editor drawing, 1.5 mm board, 8 pieces | 0.0005 | 0.0000 | 0.0014 | verified match |
| Editor drawing, 2 mm board, 8 pieces | 0.0006 | 0.0000 | 0.0015 | verified match |
| Editor drawing, 3 mm board, 8 pieces | 0.0009 | 0.0000 | 0.0012 | verified match |
| Editor drawing, 4 mm board, 8 pieces | 0.0012 | 0.0000 | 0.0012 | verified match |
| Lead's seven readings (120×90×25, 199×150×42, 208.6×220×42 in 0.7 / 1.8 / 2.5 / 3.5 mm, 300×220×80 in 3 mm), 8 pieces each | within 0.02 | within 0.02 | not read | verified match (cut and crease) |
| Lead's twelve frame probes (H 36 to 100 in 2 mm, 72 and 74 in 4 mm): the frame board's and frame wrap's sizes | equal to the tenth | – | – | verified match (sizes only) |

The DXF comparison is `compareDielineDxf` at 0.02 mm, piece by piece; every layer is
"sampled match", and the three boards have no bleed in either ("absent in both; not
checked"). The straight papers and the boards are 0.0000 throughout. The cut gaps are our
rounds drawn as 32 straight pieces; the bleed gaps are the union's rounding to 0.001 mm,
and at 0.5 mm board Pacdora's own bleed points round the 0.5 mm rounds, which lie about
0.001 mm off the round (not explained; 0.0043 mm at most).

| Check | Reference | Result | Label |
| --- | --- | --- | --- |
| Each piece's cut size at the six boards | Info panel | Equal to the hundredth | verified match |
| Inner and outer size at the six boards | Info panel | Equal | verified match |
| Turn-ins, edge strips, walls, face, back flap, back ears, front ears (width, foot, gap), cut up the corner line, side step, rounds; board floor, walls, corner cut and nicks; frame board halves, notches, tongues, stub crease; frame wrap turn-in, edge, wall, ears, slant, halves; the two papers' creases | measured on the DXFs (5 sizes) and on the drawings (6 boards) | Equal to the rules and to ours | verified match |
| Lines per piece: creases 4, 20, 4, 20, 3, 13, 3, 1; bleed edges of a wrap 28, 29, 29, 28, 40, 74 and of the frame wrap 21, 22, 22, 22, 26, 64 at the six boards | DXFs and drawings | Equal. Pacdora's frame wrap bleed at 1 mm has one point twice in the middle of a straight edge (23 lines for 22 edges), and its two straight papers' cuts have a point or two in the middle of an edge (6 and 5 lines for 4 edges): ours has the edges only. | verified match (the same lines; Pacdora's extra points not copied) |
| Piece count, order and names | editor | 8, as Pacdora names them | verified match |
| Three size labels: text, arrow ends, arrow place, at the six boards | editor drawings | Equal: `208.6 mm`, `42 mm`, `158.6 mm` | verified match |
| Size numbers wholly inside the bottom box's board | – | At the five DXF sizes and at 60 × 40 × 20 | local-only observation |
| Thickness limits at the default size | editor | 0.5 to 4 mm; 5 becomes 4 | verified match |
| Thickness limits at other sizes | editor, 51 sizes | Pacdora's top follows the size; ours follows it (`rigidBoardRange` in `lib/dieline/boardRange.ts`) | verified match at every size read |
| Lowest height 20 mm | Pacdora's own lowest (29 December 2026) | The same | verified match |
| 3D: shut size | Info panel's outer size, six boards | Equal: 208.9 × 158.9 × 86.3 at 2 mm | verified match (size only) |
| 3D: the top box hinged along the back, upright behind the bottom box at half way, flat behind it when open; the frame's lip above the rim | the lead's description of Pacdora's 3D view (shut, middle, open) | Built to that description; tested by the pieces' positions | compared by eye later (25 December 2026) |
| 3D: no panel through another | – | None at the five DXF sizes and the six boards (`clashesAt`), and `foldCollisions.test.ts -t "rigid-luxury-360090"` | local-only observation |

Controls: against the default DXF, a box 0.1 mm longer fails on all eight pieces; 0.1 mm
wider on all but the two hinge papers; 0.1 mm higher on all but the inside paper; 2.1 mm
board on all but the back paper and the two tray boards (their nicks stay 4 mm; 1.9 mm
fails them too). Against each board's drawing, the next board read and a box 0.1 mm bigger
are out of tolerance. A bleed left out fails the bleed layer.

Tests: [rigidLuxury360090.test.ts](../../resources/js/lib/dieline/rigidLuxury360090.test.ts)
(the helper's, 262 tests) and
[rigidLuxury360090Sizes.test.ts](../../resources/js/lib/dieline/rigidLuxury360090Sizes.test.ts)
(the lead's hold-outs, 59 tests).

## Lead's review (24 December 2026)

The helper built the box from the five DXF exports and the six default-size drawings. The
lead then read Pacdora's editor at sizes and boards the helper had not seen. Five of the
eight pieces matched everywhere; two rules were wrong (one in the frame's wrap, one in both
trays' wraps) and are now corrected by rule:

1. **Frame wrap's turn-in.** It was min(20, half the frame's height). Pacdora turns 30 mm
   over once the frame's board is 80 mm high (H + 10 − t ≥ 80: 72 high in 2 mm, 74 high in
   4 mm), 20 below that. At 300 × 220 × 80 in 3 mm the piece was 110.5 high; Pacdora's and
   ours are now 120.5. Now `luxury360090FrameTurnIn`.
2. **Round at the wraps' turn-in corners.** It was the edge strip less a straight part
   that stepped at the six default boards (0.5, 0.5, 1, 1, 1, 1.5). Pacdora's round is
   0.8 t to the half millimetre, at least 0.5: 0.5 at 0.7 mm (was 0.7), 1.5 at 1.8 mm
   (was 1.3), 3 at 3.5 mm (was 2.5). The side step, the cut up the corner line and the
   ear's foot already fitted the four new boards.

Also read by the lead and used: the tray's turn-in does not follow the length (199 long at
42 high is 20; 120 long at 25 high is 12); the board's nicks stop growing at 2 mm board;
the 3D motion; the size labels' place.

## Hold-out list

**Settled on 29 December 2026: rows 1, 1b, 2, 3 and 9 (208.6 × 158.6 × 31, 30 in 4 mm and 71.5 read on every piece, ours is right) and rows 5 to 8 (0.8, 2.2, 2.8 mm and every tenth). Row 10 is open; row 4's own size was not typed, but heights to 2000 match since.**

Rules the readings did not pin. For each: what to type on Pacdora, the piece to read, and
what each candidate gives there. "Ours" is what the generator draws today.

| # | Rule in doubt | Type on Pacdora | Read on | Ours | Other candidate |
| --- | --- | --- | --- | --- | --- |
| 1 | Half of an odd height: to the whole millimetre below, or to the even one (12.5 → 12 and 16.5 → 16 fit both) | 208.6 × 158.6 × 31, 2 mm | "Wrapping paper of bottom box" size | 306.9 × 233.1 (turn-in 15) | 308.9 × 235.1 (turn-in 16) |
| 1b | The same for the frame (board 39 high) | same | "wrapping paper of interior frame" size | 764.5 × 60.5 (turn-in 19, ears 15) | 766.5 × 61.5 (turn-in 20, ears 16) |
| 2 | Frame wrap's turn-in under 40 mm of frame board: half the board's height (ours) or half of H + 8 (the same in 2 mm) | 208.6 × 158.6 × 30, 4 mm | "wrapping paper of interior frame" height | 58.5 (turn-in 18) | 59.5 (turn-in 19) |
| 3 | Frame wrap's ears: the tray's turn-in, from H (ours), or from the frame board (half of B − 8) | 208.6 × 158.6 × 30, 4 mm | "wrapping paper of interior frame" length | 748.5 (ears 15) | 746.5 (ears 14) |
| 4 | A third step of the frame's turn-in, or a step of the tray's, on high boxes (highest read: frame board 108, tray 100) | 208.6 × 158.6 × 130, 2 mm | "wrapping paper of interior frame" height; "Wrapping paper of bottom box" width | 170.5; 514.9 | 180.5 if the frame turns 40; 534.9 if the tray turns 30 |
| 5 | Where the side step goes from 0 to 0.5 (between 0.7 and 1 mm) | 208.6 × 158.6 × 42, 0.9 mm | "Wrapping paper of bottom box": the level cut of the left side wall's edge next to the front ear | at y 63.7 (step 0) | at y 64.2 (step 0.5) |
| 6 | Where the side step, and the cut up the corner line, go from 0.5 to 1 (between 2.5 and 3 mm) | 208.6 × 158.6 × 42, 2.8 mm | same cut; and the upright cut up the corner line above the front wall's crease | at y 66.1; cut 0.5 long | at y 66.6; cut 1 long |
| 7 | Cut up the corner line between 0.7 and 1 mm: (t + 0.1) / 2 | 208.6 × 158.6 × 42, 0.8 mm | "Wrapping paper of bottom box": the upright cut up the corner line, x 63.6 | 0.45 long (y 20.85 to 21.3) | 0.4 or 0.5 long |
| 8 | Share of the board in the turn-in's round: 0.8 (0.786 to 0.8125 fit) | 208.6 × 158.6 × 42, 2.2 mm | "Wrapping paper of bottom box": radius of the round at a turn-in's corner | 2 | 1.5 if the share is under 0.795 |
| 9 | Frame's step at 80 for a height that is not a whole number | 208.6 × 158.6 × 71.5, 2 mm (frame board 79.5) | "wrapping paper of interior frame" height | 102 (turn-in 20) | 112 (turn-in 30) |
| 10 | Bleed round the rounds between 0.5 and 1 mm (the back slots at 0.6 to 0.9 mm board): pieces of 15° (ours) or 18° | 208.6 × 158.6 × 42, 0.7 mm; needs the drawing's bleed path, not a hand reading | "Wrapping paper of bottom box" bleed | 15° pieces | 18° pieces; the difference was not computed (at 0.5 mm board the wrong step was 0.01 to 0.09 mm off on a few short bleed edges) |

## Unverified

- **Thickness steps**: settled (rows 5 to 8 of the hold-out list).
- **Heights** that are not whole, heights over 100, and frames under 40 mm in a board
  other than 2 mm: rows 1 to 4 and 9.
- **Bleed** at any size or board other than the five DXFs and the six default drawings:
  the lead's hand readings have no bleed. The way it is built is the same everywhere; row 10.
- **Bleed's rounding at 0.5 mm board**: Pacdora's points round the 0.5 mm rounds lie about
  0.001 mm off where the rule puts them; ours is within 0.0043 mm, the reason not found.
- **Lowest and highest sizes** Pacdora takes: read since, 40 × 30 × 20 and 2000 each.
- **Label lettering**: the size of the labels' letters, and where the text sits beside
  its arrow, were not compared.
- **Whole sheet**: how the eight pieces are set out on our sheet is ours; Pacdora's canvas
  layout was not compared.
- **Inches**: checked, see the last section. **Other materials**: Pacdora offers none for this box, only the thickness of its board.
- **3D**: built to the lead's description of Pacdora's view; this helper had no browser and
  did not see either view. Checked by numbers only: shut size, the top box's place at shut,
  half way and open, the frame's place, no panel through another. Not checked: how it looks
  (textures, which half of the back paper shows on which back wall, the inside paper, the
  seam line drawn between the two trays when shut), the opening's timing against Pacdora's
  slider, and whether Pacdora shows a gap between the rims when shut.
- **In the local editor**: nothing was looked at in a browser by this helper (canvas,
  names above the pieces, size numbers, board field clamping 5 → 4, 3D). The tests cover
  the data those views draw from.
- **Migration** `2026_12_23_100500_add_luxury_rigid_box_360090.php`: written, not run.

## Range sweep (24 December 2026)

The box was read on Pacdora's own drawing at 55 sizes (L 60 to 417, W 30 to 317, H 20 to 105) on boards of 2 mm (21 sizes), 1 mm (29) and 0.5 mm (5): for each of the eight pieces the cut's extent and the summed lengths of its cut and crease lines. The readings are in `resources/js/fixtures/dielines/sweeps/luxury-rigid-box-360090.json`, checked by `resources/js/lib/dieline/pacdoraSweeps.test.ts`. 55 of 55 match.

What the sweep changed:

| Rule | Was | Pacdora |
| --- | --- | --- |
| Trays' turn-in, back ears, inside paper's flaps | min(20, H / 2) | also 15 at most on a box under 100 mm long (15 at 60 to 99.5 long, 20 at 100 and up), and never over half the width (17 at 35 wide, 15 at 30) |
| Trays' front corner ears, frame wrap's ears | the tray's turn-in | min(20, H / 2, W / 2): a short box does not shorten them (20 at 90, 97 and 99 long) |
| Frame's turn-in | 20 or 30 by the frame's height, at most half of it | also at most (W − 2 boards − 2) / 2 to the whole millimetre below (17 at 40 wide in 2 mm, 18 and 15 at 40 and 35 wide in 1 mm, 13 at 30 wide in 0.5 mm) |

Pacdora lowers the board by itself on small sizes (to 1 mm at a length of 60, to 0.5 mm at a width of 30): each reading's board was taken from the drawing, not from the field.

Not checked: a box both under 100 mm long and under 30 mm high; L under 60; W under 30.

## 3D compared with Pacdora (25 December 2026)

Pacdora's own 3D view (its preview enlarged, slider at closed, about three quarters, about half and open) and the local 3D in the editor were looked at side by side, by eye.

| Stage | Pacdora | Local | Result |
| --- | --- | --- | --- |
| Closed | one block | the same (the line where the two boxes meet shows) | same by eye |
| About three quarters | the top box lifting about the back edge; the frame's lip standing above the bottom box's rim | the same | same by eye |
| About half | top box upright behind the bottom box | the same | same by eye |
| Open | top box lying flat behind the bottom box, open side up | the same | same by eye |

Not compared: fold angles at each step, timing, paper texture and the board's thickness in 3D.

## Largest sizes (25 December 2026)

Pacdora's form keeps length, width and height at 2000 mm each (20000 typed; read off the labels). Ours now does the same (`PACDORA_DIMENSION_MAX` in `lib/dieline/index.ts`; it was 1200).

Reading tall boxes showed a rule the earlier readings (heights to 105) could not: from a height of 120 mm the frame wrap's ears and the trays' front corner ears are 30 mm long, not 20. Read 20 at every millimetre from 106 to 119 and at 119.5, 30 at 120, 121, 122, 150, 200, 300, 500, 800, 1200 and 2000; the step is on the height itself (the same at 119.5 / 120 in 0.5 and 2 mm board). Half the width still caps the ears (25 at 50 wide, 29 at 59, 30 at 61); the trays' turn-ins stay 20, and 15 on a box under 100 long. Fixed in `luxury360090TurnIns`. This also changes sizes the old limit allowed: every box 120 mm high or more.

25 readings added to the fixture (8 pieces each), all matching: 300 × 1999 at heights 106, 119.5, 120, 122, 150, 200, 300, 500, 800 and 1200 (0.5 mm) and 119, 119.5, 120, 121, 122 (2 mm); 300 × 50, 59, 61 and 120 × 150; 60, 99 and 100 × 120 × 150; 2000 × 120 × 42 and × 2000; 2000 × 1999 × 2000. Not checked: 3D at these sizes beyond one look in the editor at a height of 2000 (it draws and folds; not compared with Pacdora).

## Second board and other thicknesses (25 December 2026)

- The limit on 2 mm board is 2000 as on 0.5 mm: width and height drawn at 2000 after 20000 was typed, the length shown as 2000 in its field (its drawing was not seen to follow).

## Board range by size (28 December 2026)

The top of Pacdora's "Custom thickness" range was read at 51 sizes (`boardRangeTop` in the box's sizes fixture); `luxury360090BoardTop` in `lib/dieline/boardRange.ts` gives all of them. The length allows 0.5 mm up to 40, 1 mm up to 60, 3 up to 160, 4 up to 210 and 5 over that; a width of 30 or less stops at 0.5 mm and one of 80 or less at 3; 5 mm needs a width just over two fifths of the length (120 against 121 at L 300, 400 against 401 at 1000). Twice the height, which is the shut box, must reach a third of the width, or the box loses one step; no step is lost where the length allows 5 mm. On a size edit a board that is too thick comes down to the new top (`fitRigidBoard`); Pacdora leaves the old number in its field and draws the box in 0.5 mm board, which is not copied.

**Fixed on 30 December 2026:** at the least height of 20 mm the rule offers 5 mm, and our own check refused it as too thick (at 20.01 it drew). The box's own range now decides (`validateParams`, test `offeredStockDraws.test.ts`). Pacdora's range and drawing in 5 mm board at 20 mm high (300 x 200) read on 31 December 2026: equal.

## Thicknesses in hundredths, uneven sizes and inches (29 December 2026)

Read: every tenth of a millimetre from 0.5 to 5 mm, 47 boards between them at 208.6 × 158.6 × 42, boards in hundredths at 60 × 60 × 30, 150 × 100 × 80 and 400 × 300 × 120, boards to 5 mm at 1000 × 500 × 300, and 7.875 × 6.31 × 3.375 in in 0.07 in board (200.02 × 160.27 × 85.72, 1.78 mm). All rows are in the sweep fixture and match (size 0.02, creases 0.1, cut 0.15 mm).

- **Found and fixed:** the strip over a board's edge is the board and 0.5, to the tenth below, **and a tenth less at 0.6, 1.4, 1.9, 2.4, 2.9 and 3.4 mm** (1.0 at 0.6, but 1.2 at 0.7), where Pacdora's own sum falls just short in floating point. The code is `edgeStrip` in `styles/rigid-luxury-360090.ts`, for 360090 and 360151; wrap faces and walls go to the tenth as `toFixed(1)` rounds; the round of a cut is `min(t, round(1.6 t) / 2)`, 0.5 at least; the front turn-in's round is that round but never more than the strip less the corner nick; the frame slot is the board to the nearest 0.05 mm.
- Pacdora turns every typed inch into millimetres and rounds it to 0.01 mm (`toFixed(2)`) before drawing; its fields and labels then show the rounded size (7.8748 in for a typed 7.875). Ours does the same (`sizeToMm` in `geometry.ts`, `inchRounding.test.ts`).
- Pacdora's page for this box has no material menu: it offers the size, the board's thickness and the size mode only. So there is no other material to compare.
- No page can be read at every size: sizes and thicknesses between the readings come from the rules.

## Smallest sizes and other materials (29 December 2026)

Read, all matching, all eight pieces: 208.6 × 158.6 at heights of 20, 23, 27, 30, 31, 35 and 71.5 (30 in 1, 2 and 4 mm board), 80 × 70 × 25 in 1 and 2 mm, 60 × 50 × 20, 50 × 50 × 20, 40 × 158.6 × 30 and 208.6 × 30 × 30 in 0.5 mm. All these rows are in the sweep fixture.

- **Smallest size Pacdora's form takes:** 40 × 30 × 20. Our form now keeps the same smallest sizes (`formDimensionMin` in `lib/dieline/index.ts`, test `dimensionLimits.test.ts`). A saved design under them stays valid and is not changed.

## Print edge away from the default (30 December 2026)

Read at 10 sizes and boards (90 × 70 × 30 to 500 × 350 × 60, 0.5 to 3 mm): the print edge of each wrap matches. The readings are in `resources/js/fixtures/dielines/print-edges/`, checked by `pacdoraPrintEdges.test.ts`. The sleeve's two strips are two rings of one path: their areas must be summed ring by ring (90 × 70 × 30: 22128.64 mm² from Pacdora's coordinates).

## Lines in 3D (30 December 2026)

The comparisons above were made with the thin outlines on the boards' outside faces only. A later change drew them on the inside faces of every rigid box too; this box is back on the outside faces (`outsideLinesOnly` in `three/assembly.ts`). Not compared with Pacdora again since.

## Size modes (31 December 2026)

Read on Pacdora's page in mm, 31 December 2026 (`rigid-boxes-size-modes.json`, test `sizeMode.test.ts`). The numbers typed stay as they are when the mode or the board changes, and the Manufacture size follows by the Info panel's rule:
Inner L − 4t − 0.6, W − 4t − 0.6, 2H − 2t; Outer L + 0.3, W + 0.3, 2H + t + 0.3. The shut box is two trays high, so a height typed as Inner or Outer is about twice the Manufacture height.
Read: Inner 200 × 150 × 40 in 2 and 3 mm (208.6 × 158.6 × 22 and 212.6 × 162.6 × 23), Outer 260 × 200 × 120 in 2 and 1 mm (259.7 × 199.7 × 58.85 and 59.35), and Inner picked on the default with its numbers left alone (217.2 × 167.2 × 23).
Every piece's size and summed cut and crease and the bleed line's length are the same in ours. Our editor now has the Size mode for this box
(`lib/dieline/sizeMode.ts`); the box still stores its Manufacture size, so a saved design is drawn as before.

**Limits** (31 December 2026; 1 and 9999 typed in each field, on thin and thick board): the numbers typed go from 40 x 30 x 20 to 2000 each as Inner and as Outer, whatever Manufacture size that comes to. The board's top goes by the same numbers.
**The board's top in tenths**: it steps at 160.6/160.7 and 210.6/210.7 long and at 80.6/80.7 wide in Manufacture, so it is 366012's rule on L - 0.6, W - 0.6 and 2H (`luxury360090BoardTop`). A saved box keeps its board.
**Low trays**: the corner ear's foot is never more than half the turn-in (3.5 at a turn-in of 7, 2 at 4). The wrap's wall is H + 0.3 with the digits after the tenth cut off, but 32.2 at exactly 32 high (100 x 100 x 32 in 2 mm), as on 361030 and 36201102. Read in Manufacture on 31 December 2026 at 26.45, 26.55, 31.95, 32, 32.01, 33.07, 53.15, 85.72, 85.77 and 100.06 high (208.6 x 158.6 in 2 mm): every piece equal.
**In inches** the modes work the same, and an exact half of a hundredth of a millimetre goes down in all three (read 31 December 2026: 8.125 x 6.875 x 1.875 in 0.0787 board, drawn 206.37 x 174.62 x 47.62). The labels were read off the picture.
Every piece at those limits matches, in 0.5, 2 and 4 mm, and 211 x 150 x 20 as Inner in 5 mm (`rigid-boxes-size-modes.json`). Outer on 5 mm board (300 x 200 at 20, 32 and 100 high, 2000 x 2000 at 20 and 2000), Inner on 5 mm at the same three heights, Manufacture on 5 mm at 20, 26.55, 32 and 100 high, and 9999 typed in each side in Manufacture (2000 x 2000 x 2000 drawn) were read on 31 December 2026 and are equal.
