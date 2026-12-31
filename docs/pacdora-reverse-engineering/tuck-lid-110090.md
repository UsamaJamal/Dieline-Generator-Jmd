# Tuck-end (lid) 110090 — heart-tab gift carton

- Local slug/style: `tuck-lid-110090` (distinct from `tuck-lid` = Pacdora 110900;
  same URL slug, different template ID, size and shape — identity by slug + ID).
- Pacdora: https://www.pacdora.com/dielines-detail/custom-dimensions-tuck-end-box-variations-lid-dieline-110090
- Observed 2026-12-23 on the public page, no login. Default 164 × 164 × 270 mm,
  Manufacture dimensions (Inner/Outer options also offered), white-350g t=0.5 mm.
- Reference export: free DXF download at defaults, saved as
  `resources/js/fixtures/dielines/tuck-lid-110090-164x164x270-white-350g-0.5mm-reference.dxf`
  (mm, layers cuts/folds/bleeds; one net). Cut bounds 680.5 × 529 mm = editor
  Design area 26.7913 × 20.8268 in. Generator sheet = DXF (x−30, 448−y).
- Net read point-by-point from the DXF: glue 25, taper 15°; walls 164/164/164/163.5,
  height 270; panels 1/3 lid 82 deep, relief-inset 0.5, 3 × 40 centre slit notch
  (r1.5 end), true heart tab 62: base 41 wide, diagonal sides to (∓37.904, −30.026),
  r21 lobes centred (±20, −41), dip (0, −47.403); panels 2/4 trapezoidal tuck 103
  deep, shoulder 81 wide at 82, tip lobes r4, 2-wide centre slit from the tip
  through the 82 tip crease to 52 deep (r1 end); bottom 115 deep: panel 1
  notched rectangle (55 wide, 33 deep, r8 spline corners), panel 3 tapered
  tuck flap (diagonal sides from root corners inset 0.4 to a 54.5-wide waist
  at 82 deep, r8 spline corners, 38.5 bottom edge) tucking into panel 1's
  notch, mirrored diagonal trapezoids (54.5/68.5/76.5 depths, r8 spline,
  diagonal foot at the untrimmed panel centre) on 2/4. Panel 3 was drawn as
  a second notched rectangle until 2026-12-28, when a fixture edge-to-edge
  compare caught it (cut max error 34.7 → 0.28 mm white, 0.91 mm B-flute;
  creases exact; bleed ≤0.5/1.67 mm at relief corners). Panel 3 waist half
  27.25 at t0.5, 25.5 at t3 (27.6 − 0.7t; other calipers interpolated,
  unverified). Creases: top hinges full width, bottom
  hinges inset 0.4 (last right end to edge), verticals stop 0.2 short of bottom,
  heart/tip hinges split by slits. Bleed 3 mm, glue unprinted.

## Picker (authoritative sweep 2026-12-23)

Enabled: white 210/250/300/350/400g + Custom (0.27/0.35/0.42/0.5/0.55);
kraft 190/250/350g + Custom (0.26/0.33/0.46); art 200/350g + Custom (0.2/0.32);
corrugated N/F/E/B/C/BE + Custom (1/1.2/1.5/3/4/4; Custom starts 1.5, range
0.8–4). Greyed (shown disabled): kraft 120g; corrugated A/BB/BC/AB/AC/AA/
BCB/BAC/BAA/ACA/AAA. An earlier kraft 200/300/400 report was wrong and has
been reverted.

## Thickness behaviour (per-template)

Design area is a category step, swept grade by grade: every paper grade
exactly 680.5 × 529 mm, every corrugated grade exactly 680 × 529 mm, at every
caliper — no interpolation. Relief inset, centre slit and notch move with t
so cut geometry differs per thickness. Inner ≈ manufacture − (1.2t, 1.2t, 3.2t),
Outer ≈ manufacture + 0.8t (fitted at t=0.27…0.55). Internal geometry at
non-default calipers, Inner/Outer modes and add-window behaviour are
**unverified**, not matched. No flap/detail controls were exposed; local flap
fields use DXF sizes.

## Every size and board, 30 December 2026

The sheet is now drawn from rules (`styles/tuckLid110090Rules.ts`) instead of the default drawing scaled by the shorter side.
Held against 135 Pacdora answers (die-line/knife, Manufacture): 133 match in cut and crease within 0.06 mm; the fixture
`knife-110090.json` keeps 16 of them.

- The two others are sizes where Pacdora lowered the board itself (164 x 164 x 270 asked at 4.5 mm, 59.8 x 84 x 315.3 asked at
  1.5 mm). It then keeps some allowances of the board that was asked for.
- The last wall is 0.5 mm narrower under 0.6 mm and 1 mm from there, whatever the stock: this replaces "paper 0.5, corrugated 1".
- On a box much narrower than long the tuck flaps' shoulders are wider than their wall and lie over the lid flaps on the
  sheet, exactly as Pacdora draws it.
- Known gap: the bleed is our own offset of the cut and does not run round the glue flap.

## Board limit by size (read 2026-12-31)

- Read at 140 sizes and boards, all matched (cut and crease within 0.06 mm).
- Thickest board by size: `narrowTop` in `boardRange.ts` (87 of 87 sizes). A-flute opens where it is 5 mm.
- Over 4 mm the last wall gives up 2 mm instead of 1. A board over the limit is drawn at the limit (`drawnBoard.ts`).
