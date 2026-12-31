# Luxury jewelry gift box — Pacdora 36208001 (2026-12-28)

**Re-read 2026-12-30** through Pacdora's knife data (126 sizes and boards, 0.5 to 5 mm; test
`knife-36208001.test.ts`). The allowances that step with the board and the size are in `halfCenterOpenFit`
(`styles/rigid-half-center-open.ts`); where this page differs, the reading holds. Pacdora creases the cover wrap's wing
folds beside the four notches where ours was cut. The product `luxury-jewelry-gift-box` still has that cut.

Pacdora: https://www.pacdora.com/dielines-detail/luxury-jewelry-gift-box-dieline-36208001
Style `rigid-half-center-open`, slug `luxury-jewelry-gift-box`. Not to be
confused with 362080 (double-door, `rigid-362080*.json` fixtures).

## Measured (default DXF only)

Default 130 × 100 × 45 mm Manufacture, custom board thickness 2 mm, no
material chooser (rigid). Inner 126 × 96 × 43, outer 134.3 × 104.3 × 49.3.
Fixture: `resources/js/fixtures/dielines/luxury-jewelry-gift-box-36208001-130x100x45-board-2mm-reference.dxf`
(376 LINE + 32 ARC; cuts/folds/bleeds layers; one zero-length fold entity
on the lid board).

Seven sheets, DXF order (cut sizes at the default):

| Part | Cut size | Bleed |
|---|---|---|
| base (tray wrap cross) | 256.5 × 226.5 | 3 mm, DXF outline 262.5 × 232.5 |
| lid (exterior wrap, two doors) | 407.1 × 237.6 | 3 mm, DXF outline 413.1 × 243.6 |
| connect-right (glue flap on its left) | 33.4 × 105.6 | 3 mm |
| connect-left (mirrored: glue flap on its right, as in Pacdora's editor, 2026-12-31) | 33.4 × 105.6 | 3 mm |
| base-board (tray cross, floor 130 × 100, walls 45) | 220 × 190 | none |
| lid-board (two door boards, one cut between) | 232.2 × 240.5 | none |
| bottom-board | 131.4 × 105.1 | none |

Construction: tray stands on the bottom board; two doors hinge at the
bottom's left/right edges (3.4 mm hinge strip in the wrap, connection
papers inside) and meet at the centre of the top, front and back. Each
door board: 67.7 × 105.1 top with a 5 × 10 magnet notch in the meeting
edge, 48.4 side wall, 67.7 × 48.4 front/back halves. Wrap turn-ins 15 mm
over a 2.1 groove; corner ears 15 mm with relief slits (r1 arcs).

The generator (`styles/rigid-half-center-open.ts`) reproduces every DXF
cut, crease and bleed entity point by point per sheet at the default
(test `rigidHalfCenterOpen36208001.test.ts`, tolerance 0.06 mm, arcs
sampled). 3D reuses the double-door assembly: open/mid/closed grounded,
closed cover footprint/height near the outer reading, centre seam drawn.

## Formulas (only the default is measured)

Board thickness t editable 0.5–4 mm (rigid pattern range, unverified
live for this template). Groove t + 0.1, hinge strip 1.7t, door side wall
D + 1.7t, bottom width W + 2t + 1.1, door top (L + 1.4)/2 + t, tray wrap
floor L/W + 0.7 and walls D + 0.8, inner L−2t × W−2t × D−t, outer
L/W/D + 0.3 + 2t. Flap Details: turn-in 15, corner ear 15, connection
flap 15, bleed 3 (min/max unverified).

## Not checked

- Live Pacdora editor/3D side-by-side (placement, labels, dimension
  lines, open/close staging) — placement and sheet labels follow the
  double-door rigid pattern, not a live capture of this template.
- Any thickness or size other than the default (formulas above are
  inferred from the one DXF; outer/thickness range unverified live).
- Flap min/max, size-mode switching (inner/outer entry), catalogue
  picture (none; the browser draws it, as for 36011001).
- Magnet appearance in 3D (notch is in the board dieline only).
