# Square jewelry box · Pacdora 36018006

> **Read again on 30 December 2026** (Pacdora's knife data, 108 sizes and boards from 0.5 to 5 mm; fixture
> `resources/js/fixtures/dielines/knife-36018006.json`, test `knife-36018006.test.ts`). All 108 match within 0.03 mm.
> The DXF below was taken for a 1 mm board; it is the drawing at **1.5 mm**, the board Pacdora opens the box with, and
> the 1 mm drawing is a different one. The product now opens at 1.5 mm. The rules are in `styles/vslotCover.ts`; the
> "board + 1", "board + 0.5" and "2 x board + 2.1" readings below are replaced by them. Not settled: the custom-thickness
> field was seen to stop at 1 mm, which our field still does (`boardRange.ts`).

Implemented from the Pacdora DXF at the default **55 × 55 × 27 mm
Manufacture, 1 mm rigid board** (custom thickness; range seen live
0.5–1 mm, no material chooser shown)
(`resources/js/lib/dieline/reference/square-jewelry-36018006-55x55x27-t1-reference.dxf`,
downloaded 2026-12-28, 384 entities: 239 cuts, 62 folds, 83 bleeds;
project/author IDs scrubbed from the fixture header).
Pacdora: https://www.pacdora.com/dielines-detail/jewelry-box-dieline-36018006

Style `rigid-vslot-frame`, slug `square-jewelry-box`. The entered depth is
each half's wall: bottom and top are identical trays that close rim to rim
over an interior frame, so the closed box stands about twice the entered
depth high.

## Measured from the DXF (cuts / folds / bleeds layers)

Eight sheets. In DXF file order: two identical tray wraps, left/right
interior-frame wraps, two identical tray boards, left/right
interior-frame boards. The editor grid shows bottom / top / left frame /
right frame rows, board then wrap, named in full as on the shoulder
family ("Hard board paper of bottom box", "Left - wrapping paper of
interior frame", …). Editor placement order was not captured live.

| Sheet | Cut size (mm) | Notes |
| --- | --- | --- |
| Bottom / top board | 109 × 109 | face 55 × 55, walls 27, corner chamfer 13.5 (half the wall), waste nicks bridged 3–6 from each edge, no bleed |
| Bottom / top wrap | 144.3 × 144.3 | face 55.7 × 55.7 (footprint + 0.7), walls 27.3 (depth + 0.3), rim strip 2, turn-in 15, corner ears 20 with rim tails, bleed 3 |
| Left frame board | 101.8 × 51.3 | panels 50.9 + 50.9, ends notched 1.5 over the middle half, V-groove stops 6 short, 3 mm cut ticks, no bleed |
| Right frame board | 101.8 × 51.3 | complement of the left (tabbed middle, notched quarters) — the V-slot joint |
| Left frame wrap | 141.6 × 73.3 | panels 51.2 + 50.4, rim 2, turn-in 20 inset 0.75 with r0.75 reliefs, end flaps 20 tapered 10°, bleed 3 |
| Right frame wrap | 101.3 × 73.3 | panels 50.9 + 50.4, no end flaps, bleed 3 (107.3 wide) |

Details read off the coordinates:

- Tray wrap front/back walls carry the corner ears: ear top edge stops
  2.5 short of the face, 45° diagonal to a point 0.15 inside the wall
  edge; below the ear's rim fold a thin tail (0.5 deep at the wall, 1.5
  deep 1.5 in, long diagonal back to the ear tip) folds over the rim.
  Side walls stop 0.5 short of the front/back walls with a 0.5 × 0.5
  chamfer offset 0.15 from the face corner. The 0.15 stubs along the
  face fold lines are not cut.
- Front/back turn-ins are relieved at the corners by an r1 arc into the
  rim strip and a diagonal to a point 3 past the rim fold; side turn-ins
  round the rim corner with r1 arcs. Rim strip 2 = board + 1.
- Frame panels 50.9 = footprint − 2·board − 2.1; frame height 51.3, so
  24.3 stands above the bottom rim and the 27-deep top half closes over
  it. Left frame wrap long wall is board + 0.3, both short walls
  board − 0.5 (the 36018007 pattern).

## Wiring

- Generator: `styles/rigid-vslot-frame-36018006.ts` (tray wrap custom;
  tray board and frame board/wrap reuse the shoulder construction with
  this template's groove stop/tick and relief radius). Parametric in
  L/W/D and board thickness from the formulas above.
- Catalogue: slug `square-jewelry-box`, seeder row + migration
  `2026_12_28_190000_add_square_jewelry_box`, Gift/Beauty categories,
  Manufacture size mode, wrap-paper material, precise sheet-stat route.
  No catalogue picture file (the browser draws it, as for 36018007).
- Material: rigid kind, so no paper/flute chooser; greyboard grades
  0.5/1 mm and custom board thickness editable in the 0.5–1 mm range
  (`rigidOuter.ts`). Outer size 55.7 × 55.7 × 54.6 is inferred from the
  DXF construction (wrap face across, two wrap walls high), not a live
  Pacdora reading.
- Flap Details: Wrap turn-in 15, Corner ear width 20, Frame turn-in 20,
  Frame end flap 20, Bleed 3, with plain blue numbers on the wraps;
  edits move the geometry. Min/max are local editor bounds.
- Dimensions: 55/55/27 inside the bottom board face and back wall;
  large overall lines per sheet from the generic sheet boxes. No panel
  letters, no orange turn-in shading.
- 3D: `shoulderAssembly` with flush seating — base grounded, frame
  standing on the base floor showing while the top is lifted, top
  closing rim to rim with the frame concealed.

## Verified / unverified

Verified by `squareJewelry36018006.test.ts` (16 tests): two-way
cut/fold match against the DXF at 0.05/0.01 mm on all eight sheets,
sheet sizes, bleed 3 on wraps and none on boards, labels and grid
placement, chipboard list, thickness 0.5/0.75/1 regeneration, dimension
scenarios (30×30×15 up to 200×150×80, odd sizes, inches), flap fields +
blue labels + edited flaps, in-panel dimensions, 3D open/half/closed
bounds with the frame concealed when closed.

Not checked (only the default DXF was captured):

- Geometry at other board thicknesses vs Pacdora: rim = board + 1,
  relief radius = board, frame key = board + 0.5, frame panel/height
  formulas and the 0.5–1 mm range ends are parametric readings, not
  measured DXFs. Whether Pacdora floors the board in its outer
  derivation (as on other rigid templates) is unknown; the outer size
  itself was not read live.
- Custom sizes vs Pacdora (ear width, chamfers, groove stops and other
  constants may scale or clamp differently; non-square L ≠ W ear
  placement is assumed front/back), size-mode switching
  (inner/outer), Pacdora flap min/max and whether Pacdora exposes a
  Details panel for this template.
- Editor sheet placement/order and label wording live on Pacdora,
  material list/greyed states beyond "no chooser, custom thickness",
  3D texture/visual compare against live Pacdora (open staging, frame
  corner appearance), saved-design round-trip in the editor UI.
