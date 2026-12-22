# Square Double Opening Perfume Box — Pacdora 36001004

The [21 December native DXF and stock checks](rigid-cad-20261221.md) supersede the earlier pending DXF status and describe the currently supported size modes. The observations below record the earlier editor readings.

## Local style
`rigid-lid-base` with `rigid.reference = 'square-double-opening-perfume'` → `generateRigidLidBase` (`resources/js/lib/dieline/styles/rigid-lid-base.ts`, perfume branch; cut/fold/bleed lines are Pacdora's own DXF entities from `reference/square-double-opening-perfume.json` re-anchored on the generated panels).
Test: `resources/js/lib/dieline/squareDoubleOpeningPerfume.test.ts`.

## Pacdora reference
- URL: https://www.pacdora.com/dielines-detail/square-double-opening-perfume-box-dieline-36001004
- Units mm, "Manufacture dimensions", 230 × 220 × 60, default board 2 mm. No material picker: only "Custom thickness" (0.5–4 mm), i.e. the greyboard.
- Four sheets: hard board of bottom box, wrapping paper of bottom box, hard board of top box, wrapping paper of top box.
- Read on 2026-12-20 from the four on-screen SVGs (crease lines and cut-path bounding boxes). The lid board wall (60 + board) confirmed each row's caliper. One row whose typed value did not apply was dropped.
- DXF evidence: `resources/js/fixtures/dielines/square-double-opening-perfume-36001004-230x220x60-greyboard-2mm-reference.dxf` (downloaded at 2 mm after re-entering the thickness; **not parsed or compared**).
- Note: the page's first render at the default 2 mm differs slightly from the render after typing 2 again (wrap face 230.5 vs 230.7, base wrap wall 60 vs 60.3, rim 2 vs 2.1, lid top 236 vs 236.3). All rows below are from typed values, which are self-consistent.

## Measured thickness behaviour (x direction; every sheet's height is its width − 10)
| board | base board sheet | base wrap: rim / wall / face / sheet | lid board: wall / top / sheet | lid wrap: rim / wall / face / sheet |
|---|---|---|---|---|
| 0.5 | 350 | 0.6 / 60.3 / 230.7 / 392.5 | 60.5 / 233.3 / 354.3 | 0.6 / 61 / 234 / 397.2 |
| 0.7 | 350 | 0.8 / 60.3 / 230.7 / 392.9 | 60.7 / 233.7 / 355.1 | 0.8 / 61.2 / 234.4 / 398.4 |
| 1 | 350 | 1.1 / 60.3 / 230.7 / 393.5 | 61 / 234.3 / 356.3 | 1.1 / 61.5 / 235 / 400.2 |
| 1.5 | 350 | 1.6 / 60.3 / 230.7 / 394.5 | 61.5 / 235.3 / 358.3 | 1.6 / 62 / 236 / 403.2 |
| 2 | 350 | 2.1 / 60.3 / 230.7 / 395.5 | 62 / 236.3 / 360.3 | 2.1 / 62.5 / 237 / 406.2 |
| 2.5 | 350 | 2.6 / 60.3 / 230.7 / 396.5 | 62.5 / 237.3 / 362.3 | 2.6 / 63 / 238 / 409.2 |
| 3 | 350 | 3.1 / 60.3 / 230.7 / 397.5 | 63 / 238.3 / 364.3 | 3.1 / 63.5 / 239 / 412.2 |
| 3.5 | 350 | 3.6 / 60.3 / 230.7 / 398.5 | 63.5 / 239.3 / 366.3 | 3.6 / 64 / 240 / 415.2 |
| 4 | 350 | 4.1 / 60.3 / 230.7 / 399.5 | 64 / 240.3 / 368.3 | 4.1 / 64.5 / 241 / 418.2 |

## Rule (linear, no steps found)
- Base board: floor L × W, walls D — fixed.
- Base wrap: face (L + 0.7) × (W + 0.7), wall D + 0.3, rim strip board + 0.1, turn-in 20.
- Lid board: top (L + 2·board + 2.3) × (W + 2·board + 2.3), walls D + board.
- Lid wrap: face = lid board top + 0.7, wall D + board + 0.5, rim strip board + 0.1, turn-in 20.

## Problem found
The generator already followed the board, but not the way Pacdora does, and it was off at the default 2 mm: board walls were D − board (base 58, sheet 346 × 336) and D (lid 60) where Pacdora has 60 and 62; wrap walls followed (58.3 / 60.5 vs 60.3 / 62.5); wrap faces were 0.15 mm too big (230.85, 237.15 vs 230.7, 237).

## Fix
In the perfume branch only: board walls are `s.base.height` (D) and `s.lid.height` (D + board); wrap face allowance is 0.7 mm including the wrap edge. Other rigid lid & base boxes are untouched (`rigidLidBasePacdora.test.ts` still 6/6).

## Status
- **Verified match (panel sizes, rim creases, sheet extents)** at the nine boards above, 230 × 220 × 60.
- **Reacts, not verified line by line:** the cut/crease/bleed paths are the stored DXF entities stretched between the generated anchors; only the panel geometry was compared with Pacdora, not the remapped paths' corner details (ear shape, slots, the board's cut corners) at other boards.
- **Not verified:** other L/W/H, turn-in other than 20, 3D, the downloaded DXF's contents.
