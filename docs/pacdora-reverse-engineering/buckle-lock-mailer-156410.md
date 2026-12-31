# Pacdora 156410 — flip top box with interlocking buckles (buckle-lock mailer)

- Pacdora: https://www.pacdora.com/dielines-detail/custom-dimensions-flip-top-boxes-interlocking-buckles-dieline-156410
- Local style `buckle-lock-mailer`, slug `buckle-lock-mailer-156410`.
- Default observed: 150 × 132 × 82 mm, Manufacture, E-flute t=1.5,
  inner 147 × 129 × 80.5, outer 153 × 135 × 85, overall dieline
  495 × 539, bleed 5 mm (corrugated).
- Source: DXF downloaded 2026-12-28
  (`buckle_lock_bottom_carton_gift_mailer_box_150_132_82_mm.dxf`);
  the export contains two copies offset +30/+60 mm — the fixture
  `resources/js/fixtures/dielines/buckle-lock-mailer-156410-150x132x82-e-flute-1.5mm-reference.dxf`
  keeps the first copy only (single overall 495 × 539 exact) and
  `resources/js/lib/dieline/reference/buckle-lock-mailer-156410.json`
  carries its 239 entities (78 cut lines, 38 cut arcs, 4 cut
  ellipses, 19 folds, 58 bleed lines, 42 bleed splines).

## Geometry (edge to edge from the DXF)

Base 150 × 132 with elliptical corner reliefs (8.5 × 10); side
walls 82 × 112 inset 10 mm from the base corners, each with a
10 mm spine and an 80.5 mm buckle wing (129 long, 21 × 10 notch
step) folding over the top; front wall 133 × 79, back wall
133 × 77.5 (inset 8.5 mm), hook-notched corner flaps reaching
93 mm; lid 127 wide, 123.5 from its fold (122.5 panel), 33 mm
rounded side flaps, 50 mm lock tab 32 long (fold 7 mm from root)
into the 51.5 × 2.5 slot in the front 10 mm top strip; front
inner panel 59 mm + 20 mm tab inside the front wall. Cut, crease
and bleed match the DXF both ways at the default (test
`buckleLockMailer156410.test.ts`, tolerance 0.02 mm). The editor
sheet is the DXF flipped vertically (lid at top); no mirror.

## White and art board — corrected 2026-12-31

Read again on Pacdora's page at 150 x 132 x 82: every white grade (210 to 400 g + custom) and art 200/350 g +
custom are selectable. Only kraft 120 g is greyed among the papers. The 2026-12-28 note below that white and art are
greyed no longer holds.

The sheet's width now runs to the corner flaps where they reach past the buckle wings (a box wide for its height,
e.g. 400 x 400 x 82); before, it stopped at the wings.

## Thickness and materials — live sweep 2026-12-28

Live Pacdora + DXFs (`sess-2374348698`, t 0.2/0.8/1.5/3):
white and art every grade incl. custom **greyed**; kraft
190/250/350 + custom 0.2–0.8 on, kraft-120 greyed; corrugated
N/F/E/B + custom on, C/BE/A and multiwall greyed. Bleed **5 mm
on kraft and corrugated alike**. No extra grades.

Wing is D−t and the spine jumps 5 → 10 mm at t=1.1, so overall
width is 488−2t below the jump and 498−2t above it. Overall
height 540−3t at t=0.2 (487.6×539.4 DXF), 539.5−3t across the
kraft grades (190: 487.48×538.72, 250: 487.34×538.51, 350:
487.08×538.12), 539−3t at t=0.8 (486.4×536.6 DXF), 545−4t on
thick board (E 495×539, B 492×533 DXFs). Front wall D−2t, back
wall D−3t, base gaps t, lid hinge gap 2t, front inset
5/4/8.5/7 and lid inset 0/2/3/6 at t 0.2/0.8/1.5/3; detail
anchors piecewise in t between those DXFs. Thicknesses between
measured points follow these formulas, not separate DXFs.

## Parametric size — unverified

Wing D−g, corner reach D+11 capped, lid W−8.5, lid side
flap/tab capped at 33/32, tab width min(50, round(L/3)), slot
51.5 capped, inner panel D−23, spine 10. Structural choices from
the single measured size; small/large/odd sizes stay finite with
the same panel/crease structure (local sweep), not Pacdora-checked.

## 3D

Corner flaps in first, walls up, front inner down inside, buckle
wings over the top, lid over them, lid side flaps and lock tab
last. Open/mid/closed bounds finite in tests; no live Pacdora 3D
side-by-side was run for this box.

## Every size and board, 30 December 2026

The sheet is now drawn from rules (`styles/buckleLock156410.ts`) instead of the default drawing stretched between anchors,
and the saved-sheet projection of `audit25Sheet.ts` is no longer used for this box. Held against 117 Pacdora answers
(die-line/knife, Manufacture): 111 match in cut and crease within 0.06 mm; the fixture `knife-156410.json` keeps 15 of them.

- The six others are sizes where Pacdora lowered the board itself (for example 60 mm long asked at 1.5 mm, drawn at 1 mm).
  It then keeps some allowances of the board that was asked for, so the same size and board has two drawings there.
- The height is kept within the length and the width, as Pacdora does.
- Known gaps: which flutes Pacdora greys at a size is not wired (thickest board 0.5 to 5 mm by size in the readings), and the
  bleed is our own offset of the cut, up to 0.24 mm from Pacdora's at its rounds.

## Board limit by size (read 2026-12-31)

- Read at 131 sizes and boards, all matched. The flutes go by the size (82 of 82 limits, `boardRange.ts`).
- The spine is 3 x the board over 10/3 mm, the slot and the lock tab's lip stop at 5 mm, and the lid's side flap is 15 mm
  at least only from 1.1 mm. 4 mm was read at two sizes, 5 mm at none.
