# Pacdora 110080 — Tuck-end round lock / mortiselock

- Local slug/style: `tuck-round-lock`; Pacdora ID 110080
- URL: https://www.pacdora.com/dielines-detail/custom-dimensions-tuck-end-box-variations-round-lock-mortiselock-boxes-dieline-110080
- Observed 2026-12-23 on the public page, no login. DXF downloaded freely at
  defaults (no sign-in/trial/payment) and archived as
  `resources/js/fixtures/dielines/tuck-round-lock-110080-230x10x310-white-350g-0.5mm-reference.dxf`.
- Defaults: Manufacture dimensions 230 x 10 x 310 mm, 350g white, t = 0.5 mm.
  Inner 229.4 x 9.4 x 309.4, outer 230.4 x 10.4 x 310.4 (from inch readouts).
- Design area (= cut bounds): t=0.42 -> 488.0 x 469.27; t=0.5 -> 488.0 x
  469.25; t=0.55 -> 488.0 x 469.50. Width fixed, height moves slightly.
- DXF (mm, layers cuts/folds/bleeds) contains the same blank twice offset by
  (30, 60); one blank's cut bounds equal the reported design area. Measured:
  glue 8.5, back 230 x 309, spine 10, front 230 x 310, side strip 9.5;
  lid wall 10.5, arched flap straight 52 + half-ellipse rise 77.5 (rx 115);
  mortise slot 12 x 45.5, corner radius 2; bottom wall 9.25 + notched tuck
  10; round lock in back panel: opposing semicircular cuts r=21.5, centres
  10 apart, two neck creases, 1.5 relief arcs; bleed 3.
- Listed but NOT individually verified (speed wrap-up): white 210/250/Custom,
  kraft 120/190/250/350/Custom, art 200/350/Custom, corrugated
  N/F/E/B/Custom/C/BE/A/BB/BC/AB/AC/AA/BCB/BAC/BAA/ACA/AAA selectability and
  exact design areas; Add-window options; Design Online login stop.
- Local status: generator calibrated to the three recorded design areas and
  DXF panel geometry; every distinct thickness changes geometry and crease
  lines; every editor flap field changes the dieline (tests in
  `tuckRoundLock110080.test.ts`). Unverified grades are extrapolated, not
  matched.
- Corrugated B-flute t=3 DXF downloaded 2026-12-24 (signed-in, no payment),
  fixture `tuck-round-lock-110080-230x10x310-corrugated-b-3mm-reference.dxf`,
  design area 487 x 469.5, cut 2270.23, crease 2242. Edge-to-edge diff vs
  paper: bleed 5 (paper 3), glue 8, side 9, back 230 x 306.5, lid wall 13
  (W + t), arch 52 + 77.5 unchanged, slot 22 x 58 r2 centre y 51.5, bottom
  wall 7 (W - t) + tuck 10 inset 3 with 3 mm notch steps and 3 mm relief
  slits, lock r21.5/neck 10 unchanged, dust tips angular with 3 mm relief
  and dust creases offset 1.75. Generator now matches both DXFs; other
  corrugated thicknesses interpolate in t (design areas sweep-verified,
  internal geometry unverified), edited B 2.5 likewise unverified.

- Checklist audit 2026-12-28 (local): all six DXF fixtures compared edge
  to edge (entity sampling both directions, generator coords). Folds
  exact (<=0.001 mm, equal length) on every fixture; cuts within
  0.15 mm after fixes: bottom-wall corner ears run slit-length past the
  tuck crease (paper to y460, B-flute y462.5), paper relief slit
  straddles the crease (458.75..459.5), relief curve control at
  (crease x, notch y), side dust tip mirrored in W (paper x481), dust
  shoulder/notch spline constants anchored per measured flute
  (paper/N/F/E/B2.5/B3) instead of a paper-to-B blend (was up to
  1.3 mm off at N/F/E), no cut segment along dust clip edges past the
  crease end, finer arch/slot sampling. Bleed bounds exact (3 paper /
  5 corrugated) but bleed outline shape deviates in dust-tip
  concavities (generic offset vs Pacdora: up to ~4.6 mm corrugated,
  0.41 mm paper) — not fixed, shared offset engine. Flap editor maxima
  no longer clamp defaults at small sizes (D=60 arch was 30+30 instead
  of 52+77.5). Stale 3D tests updated to the live 2026-12-25 pose
  (plain front to camera, arch concealed on the back face).
  Still unverified live: custom-thickness interpolation between
  measured points (incl. paper t0.6-0.8 height step at 469.5 with
  width 488, corrugated extremes/midpoints, paper grade midpoints),
  parametric L/W/H geometry, greyed list re-confirmation, 3D
  arch/slot visibility and the B-flute slot-vs-lock offset in the DXF
  itself (slot centre 78 below the lid hinge vs lock 67.5 below the
  front top). Regression: `tuckRoundLockChecklist.test.ts`.

## Every size and board, 30 December 2026

The sheet is now drawn from rules (`styles/tuckRoundLock110080Rules.ts`) instead of the default drawing scaled to size.
Held against 106 Pacdora answers (die-line/knife, Manufacture) all match in cut and crease within 0.06 mm; the fixture
`knife-110080.json` keeps 13 of them. The fifteen per-board DXFs at 230 x 10 x 310 are met as well (cut within 0.03 mm).

- The arch and the rise go by the height: at 60 high they are 10 and 15, not the 52 and 77.5 assumed before.
- Placed, not read: where the slot and arch steps fall between two sizes read. The width was read at 20 only, with 25 and 30 at
  one size, and at 10 in the DXFs.
- Known gap: the bleed is our own offset of the cut and does not run round the glue flap.
