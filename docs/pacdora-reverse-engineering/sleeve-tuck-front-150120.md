# Pacdora 150120 — Sleeve box (tuck front)

Local slug `sleeve-tuck-front`, style `sleeve-tuck-front`, generator
`resources/js/lib/dieline/styles/sleeve-tuck-front.ts`, tests
`resources/js/lib/dieline/sleeveTuckFront150120.test.ts`.

Source: https://www.pacdora.com/dielines-detail/custom-dimensions-sleeve-box-tuck-front-box-dieline-150120
Public page observed in the browser without login on 2026-12-23. Download /
Design Online were not entered; no Pacdora export was downloaded.

## Observed

- Defaults: Length 11.811 in, Width 7.874 in, Height 2.3622 in
  (= 300 × 200 × 60 mm), Manufacture dimensions selected; Inside / Outside /
  Manufacture modes exist. Units toggle mm/in.
- Default material 350g white paperboard (t = 0.5 mm), design area
  30.0394 × 23.0217 in = 763.0 × 584.75 mm.
- Materials selected one by one, preview regenerated each time: White
  210g/0.27, 250g/0.35, 300g/0.42, 350g/0.5, 400g/0.55, Custom; Kraft
  120g/0.14, 190g/0.26, 250g/0.33, 350g/0.46, Custom (custom at t = 0.5 gave
  the same design area as 350g white); Art 350g/0.32 confirmed with design
  area 763.0 × 583.94 mm (Art also lists 200g/0.2 and Custom, selection not
  verified); Corrugated lists N, F, E, B, C, BE, A, Custom, BB, BC, AB, AC,
  AA, BCB, BAC, BAA, ACA, AAA — only E-flute (t = 1.5 mm) was actually
  selected, design area 773.0 × 588.75 mm. Other flutes are **unverified**.
- Detail defaults: corner flaps N = 80 mm, locking tabs/slots K = 50.8 mm,
  inner side panels DC = 61.5 mm, lid side flaps M = 59.5 mm, front flap
  side flaps TRH = 52 mm, sleeve LX = 200 mm, sleeve glue flap G = 19 mm,
  tray-to-sleeve spacing 20 mm, bleed 3 mm. Add-window button exists.
- Shape: two pieces. Left tray/base with side walls, diagonal corner flaps,
  back lid panel and a bottom front tuck flap with rounded corners and side
  notches; right a separate sleeve band with three creases and a 19 mm glue
  flap. No holes/windows by default.

## Local calibration (not verified parity)

Design area is treated as cut outline + 3 mm bleed per side. The generator
reproduces the three recorded design areas exactly at 300 × 200 × 60
Manufacture (t = 0.32 → 763.0 × 583.94; t = 0.5 → 763.0 × 584.75;
t = 1.5 → 773.0 × 588.75) via per-template allowances kept in
`SLEEVE_TUCK_FRONT_CALIBRATION`: sheet height +4.5 mm per mm of board up to
t = 0.5 and +4 mm/mm above (front tuck flap), sheet width fixed on
paperboard and +10 mm/mm above t = 0.5, capped at +60 mm (tray side walls).

Everything between/beyond those points — every other grade's exact design
area, all corrugated grades beyond E-flute, the internal panel split, slot
positions, Inside/Outside mode behaviour and the 3D fold fit — is
interpolated/extrapolated local geometry and **unverified** until an exact
per-grade/per-flute sweep or an authorized reference export is compared.
Recalibrate `SLEEVE_TUCK_FRONT_CALIBRATION` (and the test's recorded points)
when that sweep arrives; do not mark this template matched before then.

## Port to audit-25-main-2026-12-27 (2026-12-28)

Ported from the parked `sleeve-tuck-front-150120` worktree onto the audit
branch, with blue flap labels added (placement local, unverified live).
Local checklist run: the three recorded design areas exact; every listed
grade (white/kraft/art/corrugated incl. multiwall to AAA) offered and
generating, overall changing with thickness; custom thickness at both
range ends of every category/flute generating valid; flap defaults
N80 K50.8 DC61.5 M59.5 TRH52 LX200 G19 spacing20 bleed3; parametric
60%/150% sizes generating; SVG/DXF/PDF exports; 3D two-piece assembly
open/mid/closed at t=0.2/0.5/15.

Still UNVERIFIED (plain): no live Pacdora sweep or DXF for this template —
per-grade/per-flute design areas beyond white350/art350/E, greyed-out
states (all grades currently enabled locally), custom thickness ranges
(editor generic ranges used), internal panel split/crease/slot geometry,
corrugated bleed, flap min/max, Inside/Outside modes, parametric
exactness, editor dimension-line presentation, and 3D form/staging/
texture vs Pacdora. Interpolated calibration only; do not mark matched.

## 2026-12-28 local checklist re-verify
Material list now exactly Pacdora's list (admin extra grades hidden, as the
12 checklist boxes); white board fills to the green bleed outline in the
editor. Box (tray) and sleeve piece dimensions swept locally at every listed
grade and custom thickness in 0.1 steps: sleeve 200 wide, height
2W+2(D+t)+19; tray+sleeve+20 spacing = overall. Still only the three
recorded design areas are Pacdora-measured; other grades/flutes/greyed
states remain not checked live — do not mark matched.

## Live DXF evidence 2026-12-28

Signed-in Pacdora DXFs (sess-2374348698; duplicate copy offset +30/+60
removed before measuring):

- White custom t0.2 (`-1-`): box 543 x 580.2, sleeve 200 x 548.5
  (panels 19 / 202.6 / 62.4 / 202.6 / 61.9), overall cut 763 x 583.4,
  bleed bounds 773 x 593.4 (bleed 5).
- A-flute t5 (`-0-`): box 574 x 580, sleeve 200 x 595
  (panels 19 / 217 / 72 / 217 / 70), overall cut 794 x 603.5,
  bleed bounds 804 x 613.5 (bleed 5). Corrugated enabled to A-flute;
  multiwall greyed.

Calibration is now exact at t0.2 / 0.32 / 0.5 / 1.5 / 5 overall and at
t0.2 / 0.5 / 5 sleeve height. Between measured points it interpolates —
not checked against Pacdora, do not claim matched there. Internal
crease/slot geometry, flap min/max, Inside/Outside modes, parametric
sizes and 3D visual remain not checked.
