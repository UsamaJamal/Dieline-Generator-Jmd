# Pacdora 157080 Packaging Renovate Box

- Local slug `packaging-renovate-box`, style `flip-top-renovate`.
- Source: https://www.pacdora.com/dielines-detail/custom-dimensions-packaging-renovate-box-dieline-157080
  public page observed 2026-12-23 (no login) + free DXF download at defaults
  saved as `resources/js/fixtures/dielines/packaging-renovate-157080-150x60x60-white-350g-0.5mm-reference.dxf`.
- Defaults: Manufacture dimensions 150 x 60 x 60 mm, 350g white t=0.5,
  design area 15.1575 x 15.7226 in (385.0 x 399.35 mm), inner
  148.9 x 58.9 x 58.9, outer 150.9 x 60.9 x 60.9.
- DXF: mm units, layers cuts/folds/bleeds, two identical sheets offset
  (30, 60); one sheet cut bounds 385.0 x 399.35. Two pieces: sleeve strip
  (glue 13 + four ~62.25 panels, band 90) and main blank (tip 13, lid 84.85
  with three 30 x 36.74 oval holes + diamond side flaps, four 60 panels,
  wing flaps 59.5 with diagonal gussets, trapezoidal bottom flap 61.5).
- Exact design areas (mm), authoritative sweep 2026-12-23, every enabled
  grade at fixed Manufacture size: white210 t0.27 385.46x398.66, 250 t0.35
  385.3x398.9, 300 t0.42 385.16x399.11, 350/custom t0.5 385x399.35, 400
  t0.55 384.9x399.5; kraft190 t0.26 385.48x398.63, 250 t0.33 385.34x398.84,
  350 t0.46 385.08x399.23; art200 t0.2 385.6x398.45, 350 t0.32
  385.36x398.81; corrugated N t1 384x400.85, F t1.2 387.6x401.45, E/custom
  t1.5 387x402.35, B t3 384x406.85. Calibration in
  `styles/flip-top-renovate.ts` RENOVATE_157080_CALIBRATION; edited
  thicknesses between points are interpolated, not measured.
- Calipers selected on the page are generic: kraft 190g 0.26, 250g 0.33,
  350g 0.46 (120g greyed, menu label 0.17); art 200g 0.2, 350g 0.32.
  White/kraft custom start 0.5, art custom 0.2 (range 0.2-0.5), white
  custom range 0.2-0.8.
- Stepped thickness formula (checklist 2026-12-28, local): every recorded
  design area is exact under wing = W + 10 - t, piece spacing stepped
  6 (t <= 1) / 10 (t > 1), sheet height 397.853 + 3t at factory size, lid
  D + 23.353 + 3t, and sleeve panels top-down D/W/D/W by regime (paper [D+1.5+t, W+2+t,
  D+1.5+t, W+1.5+t], total 259.5+4t incl. glue at 60x60; corrugated
  [D+0.5+3t, W+0.5+4t, D+0.5+3t, W-0.5+4t], total 254+14t; largest
  panel second in every material/thickness — checklist point added
  2026-12-28 after the corrugated sleeve creases sat one panel low). This replaces
  design-area interpolation, which smoothed over the spacing step (E-flute
  at its 1.1 floor was 385.8 wide, formula 387.8) and interpolated the
  sleeve across the paper/corrugated regime (white custom at 0.8 was
  265.4 tall, paper formula 262.7; white-400g 262.15 -> 261.7).
- DXF edge-to-edge vs the fixture (2026-12-28): wing slit opens inward
  x106..106.75 y241.353..256.353, wall slots x165.25..166.5 (mouth ends
  11 from the wall centre, vertical ends 10.5), wing edge
  below the base is a gusset fold not a cut, wing diagonal crease ends
  x164.5, notch-line vertical folds, base fold y218.853, bottom-flap
  folds y338.853/339.853, wall/lid folds inset x166..315, tab folds stop
  at the slot, diamond crease-end stub cuts. Bleed is one outline per
  piece wrapping the sleeve glue (paper 3 / corrugated 5); piece labels
  above each piece.
- 149-wide walls + diamond arcs (2026-12-28, from the fixture): the lid,
  base and front wall are 150 wide (x165.5..315.5) but the two walls
  above the base are 149 (x166..315); their side tabs are 10 wide hinged
  at x166/315 (outer edge x156/325, so overall dimensions are unchanged
  on every grade/flute), with DXF diagonals — upper tab
  (166,98.353)-(156,108.353) and (156,147.646) to the r0.5 relief arc at
  (165.854,157.499) through (166,157.853), lower tab mirrored to
  (166,217.853) — plus the 0.5 step cuts where the 149 walls meet the
  150 column (lid y97.853..98.353, base diagonal
  (166,217.853)-(165.5,218.853), bottom-flap diagonals
  (165.5,338.853)-(166,339.853)). The diamond lid-flap corners are the
  DXF r3 arcs (centres (144.374,85.92), (135.007,76.552), (135.007,34.301),
  (144.374,24.933) and mirrors), each sampled in 6 chords so the polygon
  stays within ~0.02 of the arc instead of cutting across it by up to
  0.65. A regression test parses the fixture and checks every cuts/folds
  LINE is covered by the generated sheet within 0.02; arc/ellipse
  entities are checked by centre/endpoint/midpoint assertions.
- Unverified: window options; Inside/Outer mode geometry; internal
  geometry at non-default calipers beyond the recorded design areas
  (the 149-wall inset, tab diagonals/relief arc and diamond r3 arcs are
  exact at the default DXF; at other sizes the inset/tab/arc x-offsets
  scale with L/150 and diamond y with the lid row, not live-measured);
  custom-thickness values between recorded points (formula, not live
  measured), incl. F-flute edited to t=1.0 spacing and corrugated-custom
  below t=1 spacing; sleeve W/D allowance split at non-square sizes;
  piece label text/placement and panel letters on live Pacdora; 3D
  open/mid staging and texture vs live.

## Every size and board, 30 December 2026

Both pieces are now drawn from rules (`styles/flipTopRenovate157080Rules.ts`) instead of the default DXF scaled to size.
Held against 120 Pacdora answers (die-line/knife, Manufacture) all match in cut and crease within 0.06 mm; the fixture
`knife-157080.json` keeps 15 of them. This settles the "not live-measured" points above for the flat sheet at other sizes and boards.

- Nothing scales with the size: tabs, slots, rounds and hinges go by the board, and only the lid ovals, the lid flaps' tabs, the
  wing slit and the bottom flap's notch go by length, width and height.
- Pacdora never lets the width pass the length; `pacdoraFormSize` does the same.
- The tip flap and the sleeve's glue strip are 13 or 16 mm. Read as 13 up to width + height 144 and 16 from 148.1; the step is
  placed at 146.
- On a box much lower than wide Pacdora's own cut crosses itself at the bottom flap's notch. The sheet repeats that; the 3D panel
  leaves the notch out.
- The sleeve's paper formula (259.5 + 4t high) recorded above was a guess that only fits 0.5 mm: it is 254.5 + 14t, and 254 + 14t
  from 0.6 mm.
- Known gap: the bleed is our own offset of the cut, up to 0.25 mm off at the lid flaps' tabs, and 3 to 6 mm off in the corners of
  boxes 20 wide and of ones where Pacdora's cut crosses itself.
