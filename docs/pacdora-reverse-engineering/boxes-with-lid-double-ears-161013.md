# Boxes with lid, double ears (Pacdora 161013)

- Local slug `boxes-with-lid-double-ears`, style `double-ears-lid-base`.
- Source: Pacdora DXFs downloaded 2026-12-24 (signed in), fixtures in
  `resources/js/fixtures/dielines/double-ears-161013-*-reference.dxf`
  (mm units, layers cuts/folds/bleeds):
  - defaults 202.6 x 201.6 x 40.6 mm Manufacture, 350g white t=0.5,
    cut bounds 841 x 416, bleed bounds 847 x 422 (bleed 3);
  - 0.6x 121.56 x 120.96 x 24.36, cut 529 x 260.4, bleed 535 x 266.4;
  - 1.5x 303.9 x 302.4 x 60.9, cut 1206 x 598, bleed 1212 x 604;
  - corrugated N at defaults, cut 839.8 x 415.4, bleed 849.8 x 425.4 (bleed 5).
  Page: https://www.pacdora.com/dielines-detail/custom-dimensions-boxes-with-lid-double-ears-dieline-161013
- Defaults: Manufacture 202.6 x 201.6 x 40.6 mm, 350g white paperboard t=0.5,
  design area 841 x 416, bleed 3 mm paper / 5 mm corrugated.
- Two double-walled trays, base left (404 x 403), lid right (417 x 416),
  20 mm gap, centres aligned; sheet labels Base/Lid 8 mm above each piece.
  Base floor = L x W, walls D deep, inner returns D-t, fold-in tips
  min(20, round(min(L,W)/8)). Lid floor = (L+5) x (W+5), walls D+2 deep,
  returns D+2-t, same tips, so the closed lid wraps the whole base and its
  rim reaches the table. End tips taper at 20 degrees; side tips chamfer the
  full tip depth at 45 degrees.
- Double ears: back/front walls and their inner returns each carry an ear at
  both ends (two ears per corner, 42 panels total, 21 per piece). Base ears
  round(W/3) (67 at defaults), lid ears round((W+5)/3) (69), height H-3-t,
  outer corner radius round(H/7), inner corner diagonal tangent to a
  radius-t arc at the slit end. The wall ear wraps outside the side wall,
  the return ear inside the side return.
- Layer insets step by board thickness (end wall t, return 2t, end tip hinge
  1+2t, side tip hinge a fixed 1 mm), measured at t=0.5 paper and t=0.8 N,
  so every grade and edited thickness regenerates cut, crease and bleed.
  Sheet size at factory dimensions: 843-4t x 417-2t.
- Materials (live sweep 2026-12-24): corrugated N + Custom only, both at the
  single 0.8 mm board (N DXF returns D-0.8, ear hinges inset 0.8/1.6, slit
  arcs r0.8, not the generic 1 mm N caliper); F/E/B/C/BE/A and multiwall
  BB/BC/AB/AC/AA/BCB/BAC/BAA/ACA/AAA shown greyed, unselectable. White,
  kraft and art categories are on with custom ranges white/kraft 0.2-0.8 and
  art 0.2-0.5; custom starts white/kraft 0.5, art 0.2, corrugated 0.8.
- Checklist re-run 2026-12-28 (local, no live Pacdora this round), pinned in
  `resources/js/lib/dieline/doubleEars161013Pacdora.test.ts`:
  - every category/grade picker state, caliper, overall and bleed;
  - custom thickness min/mid/max per category (corrugated min=mid=max=0.8);
  - DXF cut, crease and bleed edge to edge, both ways, on all four fixtures
    (cut/crease < 0.05 mm; bleed < 0.04-0.13 mm, Pacdora's quadratic bleed
    splines approximate the offset arc), two bleed outlines, one per piece;
  - placement: base left / lid right, gap 20, labels, green bleed outlines,
    no orange turn-in shading (no turn-in panels), 42 unique panel letters,
    blue flap numbers on their panels (ear numbers centred on the ears);
  - L/W/H odd-value sweep (7 values each, editor range 20-1200 mm): panel
    counts 42/21/21, tip cap 20, ears uncapped, lid 13 mm taller, flap
    fields inside their bounds - local consistency only, see unverified;
  - 3D open (two flat nets, 20 mm gap), mid (trays forming, still apart),
    close (lid footprint 207.6 x 206.6 centred on the base, rim at the
    table, top 43.55), plus an odd size wrapping the same way;
  - SVG/DXF/PDF exports combined and per part.
- Unverified (never claim done): paper grade calipers and enabled state
  beyond white-350g, custom thickness starts, geometry at thicknesses
  between the measured t0.5/t0.8 points (interpolated), flap Details
  min/max, inner/outer/manufacture readouts and size-mode switching,
  sheet-label wording/position on Pacdora, non-proportional aspect ratios
  and size-by-stock combinations (only uniformly scaled 0.6x/1x/1.5x DXFs
  are Pacdora evidence; which dimension drives each cap is fitted), 3D
  staging fractions, texture and post-fix live visual side-by-side, saved
  designs after the ear-label move.

- Group D recheck 2026-12-28 (`parityGroupD161013188260311030.test.ts`, no
  live Pacdora this round): material list exact with greyed visible
  (corrugated F/E/B/C/BE/A and multiwall greyed; N/Custom on at the single
  0.8 board), every enabled stock swept every 0.1 mm regenerates with paper
  bleed 3 / corrugated 5, overall 843-4t x 417-2t. Paper grade enabled
  state/caliper beyond white-350g, custom starts and geometry between the
  t0.5/t0.8 measured points remain not Pacdora-checked.

- 2026-12-30: read from Pacdora's own drawings (die-line/knife, Manufacture) at 94 sizes and boards, each direction alone and
  random sizes. `knife-161013.test.ts` holds 15 of them (cut and crease under 0.06 mm, Details W1/TW1/WR/TWR/C/TC/OF2/X with
  their limits). This replaces the fitted rules above: a fold-in tip is 15 deep under 200 mm long and 20 from there (less on a
  small floor), and an ear is a third of the floor's width but no longer than two walls and the tip. See
  `doubleEars161013Specs`. Bleed on paper was 5 mm here, a rule copied from box 311030; corrected to 3 on 2026-12-31: the three white-350g exports and Pacdora's own project default (`bleedline` 3 on white-350g) agree. Corrugated stays 5 (N export). Other paper grades were not read one by one.
