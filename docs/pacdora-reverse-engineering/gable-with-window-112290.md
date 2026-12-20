# Gable Box with Window — Pacdora 112290

Source: https://www.pacdora.com/dielines-detail/gable-box-with-window-dieline-112290
Local generator: `generateGable` → `handleBoxPanels(params, 'gable')` in `styles/handle.ts` (bottom from the shared `bottomPanels`)
Test: `resources/js/lib/dieline/gableWindow112290.test.ts`
DXF evidence (default 350 g white paperboard, 0.5 mm): `resources/js/fixtures/dielines/gable-with-window-112290-300x150x180-white-350g-0.5mm-reference.dxf`

## Result

On this box Pacdora's dieline is almost independent of the board: the wall panels, roof, handle and
overall height are identical from 0.3 mm to 4 mm. Two small things move with the board. The wall
split (glue flap and free side wall) is now reproduced; the bottom corner relief is still not (below).

## Measured (300 × 150 × 180 mm, Manufacture dimensions)

Read from the on-screen dieline SVG (creases and cut bounding box, mm), 4 s after each change.
Left to right Pacdora has: glue flap 45, wall 300, wall 150, wall 300 (window), free side wall.

| t (mm) | stock | overall W × H | free side wall | bottom crease inset | wall crease bottom gap |
|---|---|---|---|---|---|
| 0.3 | custom kraft | 944.5 × 446.6 | 149.5 | 0.4 | 0.2 |
| 0.5 | 350 g white paperboard, custom kraft | 944.5 × 446.6 | 149.5 | 0.4 | 0.2 |
| 0.6 | custom kraft | 944 × 446.6 | 149 | 0.4 | 0.2 |
| 0.7 | custom kraft | 944 × 446.6 | 149 | 0.4 | 0.2 |
| 0.8 | custom kraft | 944 × 446.6 | 149 | 0.4 | 0.2 |
| 1.0 | N-flute | 944 × 446.6 | 149 | 0.4 | 0.2 |
| 1.2 | corrugated (second flute in the list) | 944 × 446.6 | 149 | 0.4 | 0.2 |
| 1.5 | corrugated | 944 × 446.6 | 149 | 0.71 | 0.3 |
| 3.0 | corrugated | 944 × 446.6 | 149 | 1.52 | 0.7 |
| 4.0 | C-flute | 944 × 446.6 | 149 | 1.83 | 0.8 |

"Bottom crease inset" is how far each bottom-flap crease stops short of the wall crease on both
sides; "wall crease bottom gap" is how far the vertical wall creases stop above the bottom crease.
Both describe the corner relief notch, which grows with the board.

Wall creases at x = 45 / 345 / 495 / 795, top crease y = 161.6, bottom crease y = 341.6, handle
crease y = 75, window 240 × 120 at every thickness.

Materials offered by Pacdora: white paperboard, kraft paperboard (incl. custom 0.2–0.8 mm), art
paper, corrugated N to C flute; the triple-wall flutes are greyed out.

## Local generator

- Overall 944.5 × 446.6 at 0.5 mm, walls 300 / 150 / 300 × 180, window 240 × 120: same as Pacdora.
- The wall split now matches Pacdora (`generateGable` in `styles/handle.ts`, 2026-12-20): glue flap
  45 mm (= W·0.3 at the reference W = 150) and free side wall W − 0.5 for board ≤ 0.5 mm / W − 1 for
  ≥ 0.6 mm. The wall creases sit at 45 / 345 / 495 / 795 from the glue-flap edge, exactly Pacdora's,
  and the free side wall's roof-gable flap and bottom flap are trimmed to the same width so nothing
  overhangs it (one affine x-squish about the side-2 hinge, gated to the plain gable).
- Overall width is now 944.5 at ≤ 0.5 mm and 944 from 0.6 mm, matching Pacdora. (Previously it was
  stuck at 944.5 with glue flap 44.5 / free side wall 150, so every wall crease was 0.5 mm off.)
- The bottom is the shared snap-lock `bottomPanels`, which already takes the thickness; its corner
  relief was not compared with Pacdora's inset values above.

## Implemented and verified (2026-12-20)

- The 45 mm glue flap and the free side wall W − 0.5 (≤ 0.5 mm) / W − 1 (≥ 0.6 mm), with the wall
  creases at 45 / 345 / 495 / 795 and the overall width 944.5 (≤ 0.5 mm) / 944 (≥ 0.6 mm). Covered by
  `gableWindow112290.test.ts` ("splits the walls exactly as Pacdora").

## Not implemented / not verified

- Corner relief growth with thickness (the shared snap-lock bottom's reliefs were not compared with
  the measured bottom-crease inset / wall-crease bottom gap above).
- Only one size (300 × 150 × 180) was measured. The cut outline was not compared point by point with
  the DXF, so the free side wall rule above is the measured 0.5 / 1 mm trim, not a confirmed formula
  at other dimensions.

## Parity status

Wall panels, wall split and overall size across 0.3–4 mm board: verified against the live Pacdora
measurement and reproduced. Bottom corner relief: measured but not reproduced. Do not mark the whole
box as fully matched until the bottom relief and a second size are verified.
