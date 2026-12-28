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
  x106..106.75 y241.353..256.353, wall slots x165.25..166.5, wing edge
  below the base is a gusset fold not a cut, wing diagonal crease ends
  x164.5, notch-line vertical folds, base fold y218.853, bottom-flap
  folds y338.853/339.853, wall/lid folds inset x166..315, tab folds stop
  at the slot, diamond crease-end stub cuts. Bleed is one outline per
  piece wrapping the sleeve glue (paper 3 / corrugated 5); piece labels
  above each piece. Remaining known deltas vs the DXF: the panel column
  is modelled 150 wide where the DXF wall folds span 149 (tab hinge/diagonal
  sit 0.5 off), diamond rounded corners are chord-sampled (<=0.65).
- Unverified: window options; Inside/Outer mode geometry; internal
  geometry at non-default calipers beyond the recorded design areas;
  custom-thickness values between recorded points (formula, not live
  measured), incl. F-flute edited to t=1.0 spacing and corrugated-custom
  below t=1 spacing; sleeve W/D allowance split at non-square sizes;
  piece label text/placement and panel letters on live Pacdora; 3D
  open/mid staging and texture vs live.
