# Double Door Rigid Gift Box — Pacdora 362081

The [21 December native DXF and stock checks](rigid-cad-20261221.md) supersede the earlier pending DXF status and describe the currently supported size modes. The observations below record the earlier editor readings.

Source: https://www.pacdora.com/dielines-detail/custom-dimensions-double-door-open-luxury-box-dieline-362081
Local style: `rigid-double-door` → `generateRigidDoubleDoor` (`resources/js/lib/dieline/styles/rigid-double-door.ts`), shared with 362080.
Measured 2026-12-20 from the on-screen SVG (mm, 1:1), Size mode "Manufacture dimensions", 123 × 103 × 41.5 mm.
Fixture: `resources/js/fixtures/dielines/double-door-rigid-gift-362081-123x103x41.5-greyboard-1.5mm-reference.dxf` (Pacdora DXF at 1.5 mm, evidence only).

## What Pacdora lets you change

No material dropdown; one "Custom thickness" field, 0.5–3 mm (default 1.5). Values were typed, committed and read after the redraw; one read taken too early (0.5 mm, still showing the 1.5 mm drawing) was dropped and repeated.

## Problem

Same three differences as 362080 (see `double-door-open-luxury-362080.md`): hinge strip, stepped tray wrap allowance, tray relief / lining inset. Here the tray wrap lines the walls to the floor, so the wall allowance counts four times across the sheet.

## Measured thickness behaviour (sheet width × height, mm)

Tray board 206 × 186 at every thickness. "Tray wrap" is Pacdora's sheet with the floor paper under it.

| board | tray wrap + floor paper | door board | door wrap | bottom board | connection paper |
|---|---|---|---|---|---|
| 0.5 | 291.7 × 382.8 | 212.2 × 230.5 | 467.3 × 224.6 | 124.4 × 105.1 | 58.7 × 105.6 |
| 1.0 | 291.7 × 381.8 | 214.2 × 232.5 | 472.1 × 227.6 | 124.4 × 106.1 | 59.6 × 106.6 |
| 1.2 | 291.7 × 381.4 | 215.0 × 233.3 | 473.9 × 228.8 | 124.4 × 106.5 | 59.9 × 107.0 |
| 1.5 | 291.7 × 380.8 | 216.2 × 234.5 | 476.7 × 230.6 | 124.4 × 107.1 | 60.4 × 107.6 |
| 1.8 | 291.7 × 380.2 | 217.4 × 235.7 | 479.7 × 232.4 | 124.4 × 107.7 | 61.0 × 108.2 |
| 1.9 | 291.7 × 380.0 | 217.8 × 236.1 | 480.5 × 233.0 | 124.4 × 107.9 | 61.1 × 108.4 |
| 2.0 | 293.1 × 381.2 | 218.2 × 236.5 | 481.5 × 233.6 | 124.4 × 108.1 | 61.3 × 108.6 |
| 2.2 | 293.1 × 380.8 | 219.0 × 237.3 | 483.3 × 234.8 | 124.4 × 108.5 | 61.6 × 109.0 |
| 2.5 | 293.1 × 380.2 | 220.2 × 238.5 | 486.1 × 236.6 | 124.4 × 109.1 | 62.1 × 109.6 |
| 2.9 | 293.1 × 379.4 | 221.8 × 240.1 | 489.9 × 239.0 | 124.4 × 109.9 | 62.8 × 110.4 |
| 3.0 | 294.0 × 380.1 | 222.2 × 240.5 | 490.9 × 239.6 | 124.4 × 110.1 | 63.0 × 110.6 |

## Rules

Identical to 362080: hinge strip 1.7 × board (to 0.1, halves down); tray wrap allowance 0.5/0.5 below 2 mm, 0.8/0.7 from 2 mm, 1.0/0.8 at 3 mm (wall/floor); relief and lining inset clamp(board − 1, 0.5, 1.5). The tray wrap's width is constant below 2 mm because the lining shortens by the board while the rim grows by it; the floor paper shrinks 2 mm per mm of board.

## Fix

Same change in `rigid-double-door.ts`. Geometry at 1.5 mm unchanged. Regression: `rigidDoubleDoorPacdora.test.ts`, the table above with `it.each`, plus a check that cut and crease paths change with the board.

## Status

Reacts to board thickness; partly verified. Verified at 11 thicknesses: every sheet's overall size and the main crease positions (rim, wall, floor, hinge strip, lining inset).
Not verified: crease end points beside the turn-in slots away from 1.5 mm (up to about 0.8 mm), the door wrap's corner reliefs, the centre line of the door boards (crease in Pacdora, cut here), cut paths beyond their bounding boxes, and the DXF contents. Size mode note as for 362080.
