# Double Door Open Luxury Box — Pacdora 362080

The [21 December native DXF and stock checks](rigid-cad-20261221.md) supersede the earlier pending DXF status and describe the currently supported size modes. The observations below record the earlier editor readings.

Source: https://www.pacdora.com/dielines-detail/custom-dimensions-double-door-open-luxury-box-dieline-362080
Local style: `rigid-double-door-open` → `generateRigidDoubleDoor` (`resources/js/lib/dieline/styles/rigid-double-door.ts`).
Measured 2026-12-20 from the on-screen SVG (mm, 1:1), Size mode "Manufacture dimensions", 123 × 103 × 41.5 mm.
Fixture: `resources/js/fixtures/dielines/double-door-open-luxury-362080-123x103x41.5-greyboard-1.5mm-reference.dxf` (Pacdora DXF at 1.5 mm, kept as evidence; not parsed by a test).

## What Pacdora lets you change

No material dropdown. One "Custom thickness" field, 0.5–3 mm (default 1.5). The wrap paper has no thickness input.
Each value was typed into the field, committed, and read after the redraw (4–5 s); the row's thickness was confirmed from the rim crease (board + 0.1) and the door board size.

## Problem

The generator already rebuilt every board from the board thickness and matched Pacdora at 1.5 mm. At other boards three things differed:

1. the hinge strip between the bottom board and a door's side wall was `board + 1`; Pacdora's is 1.7 × board;
2. the tray wrap's allowance over its board was a fixed 0.5 mm; Pacdora steps it at 2 mm and 3 mm;
3. the tray wrap's corner relief radius / short-wall lining inset was a fixed 0.5 mm; Pacdora opens it with the board.

## Measured thickness behaviour (sheet width × height, mm)

Tray board 206 × 186 at every thickness (it is the manufacture size).

| board | tray wrap | door board | door wrap | bottom board | connection paper | hinge strip | lining inset |
|---|---|---|---|---|---|---|---|
| 0.5 | 238.7 × 218.7 | 212.2 × 230.5 | 371.9 × 224.6 | 124.4 × 105.1 | 58.7 × 105.6 | 0.8 | 0.5 |
| 1.0 | 239.7 × 219.7 | 214.2 × 232.5 | 376.7 × 227.6 | 124.4 × 106.1 | 59.6 × 106.6 | 1.7 | 0.5 |
| 1.2 | 240.1 × 220.1 | 215.0 × 233.3 | 378.5 × 228.8 | 124.4 × 106.5 | 59.9 × 107.0 | 2.0 | 0.5 |
| 1.5 | 240.7 × 220.7 | 216.2 × 234.5 | 381.3 × 230.6 | 124.4 × 107.1 | 60.4 × 107.6 | 2.5 | 0.5 |
| 1.8 | 241.3 × 221.3 | 217.4 × 235.7 | 384.3 × 232.4 | 124.4 × 107.7 | 61.0 × 108.2 | 3.1 | 0.8 |
| 1.9 | 241.5 × 221.5 | 217.8 × 236.1 | 385.1 × 233.0 | 124.4 × 107.9 | 61.1 × 108.4 | 3.2 | 0.9 |
| 2.0 | 242.5 × 222.5 | 218.2 × 236.5 | 386.1 × 233.6 | 124.4 × 108.1 | 61.3 × 108.6 | 3.4 | 1.0 |
| 2.2 | 242.9 × 222.9 | 219.0 × 237.3 | 387.9 × 234.8 | 124.4 × 108.5 | 61.6 × 109.0 | 3.7 | 1.2 |
| 2.5 | 243.5 × 223.5 | 220.2 × 238.5 | 390.7 × 236.6 | 124.4 × 109.1 | 62.1 × 109.6 | 4.2 | 1.5 |
| 2.9 | 244.3 × 224.3 | 221.8 × 240.1 | 394.5 × 239.0 | 124.4 × 109.9 | 62.8 × 110.4 | 4.9 | 1.5 |
| 3.0 | 245.0 × 225.0 | 222.2 × 240.5 | 395.5 × 239.6 | 124.4 × 110.1 | 63.0 × 110.6 | 5.1 | 1.5 |

## Rules (piecewise)

- Fixed: tray board (manufacture size), bottom board length 124.4, turn-ins 15, ears 15, rim = board + 0.1.
- Linear, already in the generator: door board +4 mm per mm of board each way, bottom board width +2, door wrap height +6.
- Hinge strip = 1.7 × board, to 0.1 mm with halves rounded down (0.85 → 0.8, 2.55 → 2.5, 4.25 → 4.2). It adds twice to the door wrap's width and once to each connection paper.
- Tray wrap allowance over the board (wall / floor): board < 2 → 0.5 / 0.5; 2 ≤ board < 3 → 0.8 / 0.7; board = 3 → 1.0 / 0.8.
- Tray wrap corner relief radius and short-wall lining inset = clamp(board − 1, 0.5, 1.5); the relief's tip stays 0.7 mm from the corner (cut path at 3 mm shows `A1.5,1.5`).

## Fix

`rigid-double-door.ts`: `hingeStrip`, `trayWrapAllowance`, `trayRelief` replace the three fixed values. Geometry at 1.5 mm is unchanged (existing tests untouched and passing).
Regression: `rigidDoubleDoorOpenPacdora.test.ts` — the table above with `it.each`, the lining inset, and that the cut path changes with the board.

## Status

Reacts to board thickness; partly verified. Verified against Pacdora at 11 thicknesses: every sheet's overall size, the hinge strip, the rim, wall and floor crease positions and the lining inset.
Not verified / known differences (do not mark as matched):
- crease end points beside the turn-in slots differ by up to 0.8 mm away from 1.5 mm board (Pacdora's slot shape changes with the board; ours keeps the 1.5 mm rule), and the short lining's rim crease end by 0.26 mm at 3 mm;
- the door wrap's own corner reliefs were not measured at other boards;
- Pacdora draws the line between the two door boards as a crease; we draw it as a cut;
- cut paths were compared by bounding box only; the DXF was not parsed.
- Pacdora holds the manufacture size when the board changes; the app stores the inside size, so "Choose board" keeps the inside and grows the manufacture size by two boards. The tests convert (inside = manufacture − 2 × board, depth − board).
