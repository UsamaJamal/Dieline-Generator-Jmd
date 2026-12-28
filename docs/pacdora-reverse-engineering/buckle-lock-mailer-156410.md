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

## Thickness and materials — unverified beyond E-flute

Only the E-flute default DXF was measured. The material list
follows the corrugated-mailer pattern verified on 156200/150040:
white 210–400 + custom, kraft 190/250/350 + custom (120 g greyed),
art 200/350 + custom, corrugated N/F/E/B/C/BE/A + custom on,
multiwall BB/BC/AB/AC/AA/BCB/BAC/BAA/ACA/AAA shown greyed, no
extra grades. Greyed states for this box were not read live.

Thickness uses the stepped 0.5 mm caliper grid measured on the
sibling mailer 150040: g = max(0.5, round(t to 0.5)); wing D−g,
front D−2g, back D−3g, base gaps g, lid hinge gap 2g. Overall at
default flaps: width L+4D+20−2g, height 112.5+2D+2W−g
(495 × 539 at t=1.5). Paper bleed 3 mm by the paper/corrugated
rule — not measured for this box. Every flute range end/middle,
paper grade and custom caliper regenerates a finite sheet
(local checklist sweep in the test); geometry there is
interpolation, not Pacdora parity.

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
