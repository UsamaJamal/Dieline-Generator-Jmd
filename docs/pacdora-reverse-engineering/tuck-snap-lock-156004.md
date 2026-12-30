# Pacdora 156004 — Tuck end box snap lock

URL: https://www.pacdora.com/dielines-detail/tuck-end-box-snap-lock-dieline-156004

## Evidence checked 2026-12-24
- Signed-in DXF download `tuck_end_box_snap_lock_162.5_102_82_mm.dxf`, saved as
  `resources/js/fixtures/dielines/tuck-snap-lock-156004-162.5x102x82-reference.dxf`:
  Manufacture 162.5 x 102 x 82 mm, layers cuts/folds/bleeds, DXF x 30..395.6,
  y 63..558.2. Cut bounds 365.6 x 495.2 mm, bleed bounds 371.6 x 501.2 mm
  (3 mm paper bleed).
- Flap Details (task evidence): tuck 28, dust 22, snap 15, glue 15.

## Build (DXF-exact at defaults)
- Dedicated generator `styles/tuck-snap-lock-156004.ts` read point-by-point
  from the DXF: centre loop lid (102, r4 corners, r9 finger notch) -> front
  wall (82) -> base (102) -> back wall (81.7, inset 0.5) -> snap flap
  (159.5 x 101.5, r9 thumb notch, 46-wide snap tongue with r11.5 U tip,
  split snap crease with relief diagonals); tuck tab 80 wide, r9 corners,
  fold split by the finger notch; ends with side walls (101.8 x 81), dust
  flaps with 33-wide raised centre tab, snap side flaps (53.5 deep) with
  34 x 2.5 slot on the crease, inner glue side panels (101.5 x 80.4).
- Export comparison (`scripts/compare-dieline-dxf.mjs`, tolerance 0.5 mm):
  cut sampled match (max 0.42 mm), crease sampled match (exact, 19/19
  segments), bleed sampled match (max 0.50 mm), overall 365.6 x 495.2 both.
- Flap Details fields glue/tuck/dust/snap/bleed default 15/28/22/15/3 with
  blue labels on the dieline; editing a field moves its flap from the DXF
  default by the same delta. Inside dimension lines 162.5/82/102, overall
  lines 365.6/495.2. 3D folds walls -> ends -> lid -> snap flap -> tuck;
  closed extents about 162.5 x 82 x 102. SVG/DXF/PDF from the same result.
- Bleed paper 3 mm / corrugated 5 mm; thickness editable in each stock
  range and regenerates trims/insets/slot/tongue/bleed.

## 2026-12-28/29 sweep and paper dieline fix
- Signed-in DXFs at every grade, custom min/max and flute extreme
  (sess-4205136258, 29 files): overall exact at those measured points,
  bleed paper 3 / corrugated 5, kraft-120g and A/multiwall greyed.
- 2026-12-29: paper (white/kraft/art) dieline had an extra blue cut
  along the lid edge inside the tuck tab width and a straight dust-flap
  corner; DXF cuts only outside the tab and across the centre step,
  with a relief diagonal at the dust corner. Fixed; cut compare against
  all 29 DXFs now both-ways max 0.048 mm, crease 0, bleed spline
  generic offset (max 0.28 reference-to-candidate).

## Still unverified
Custom thickness between measured points (every 0.1 mm in white/kraft/
art/corrugated-custom and inside each flute range) is interpolation,
not Pacdora-measured: overall and the paper-to-corrugated feature
switch between t=0.55 and t=0.8 need a live Pacdora sweep with DXFs at
the darmiyan values before any exact claim. Flap min/max, inner/outer
size-mode switching, 3D texture/visual compare, bleed spline shape
segment-by-segment also remain unverified.
