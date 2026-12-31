# Pacdora 188260 — Square box with lid

- Local slug: `square-box-with-lid`, style `square-lid-base`, branch `box-188260`.
- Reference: Pacdora DXF export at 120 × 120 × 161 mm, white-350g, thickness 0.5 mm,
  saved as `resources/js/fixtures/dielines/square-lid-188260-120x120x161-white-350g-0.5mm-reference.dxf`.
- Cut bounds 374.5 × 635.75 mm, bleed 3 mm, crease-to-crease (manufacture) sizes.

## Construction (from the DXF)

One sheet: hinged lid with a 14.25 mm tuck flap (r8 corners, lock slits past the
crease) over the 161 mm back wall, square base, front wall a board shorter
(160.5 mm), half side walls from front and back meeting mid-side (left W/2 − t,
right W/2 − 2t), shaped r16 dust flaps on the half sides (60 mm at the base,
56.684 mm at the lid), a double divider hinged on each left half side with a
16 mm glue flap (15° chamfered ends) to the right side, the floor lining between
the dividers (V notch, diamond cut, centre crease), and diagonal bottom gussets
beside the base. Thickness regenerates the half-side widths and front height.

Materials live 2026-12-28: white 210–400g all enabled, kraft 190/250/350g,
art 200/350g and customs enabled; kraft-120g greyed; corrugated N/F/Custom
on, E and thicker greyed. Custom thickness white/kraft 0.2–0.8, art 0.2–0.5,
corrugated 0.8–1 (F only 1); regenerates the dieline.

## Checklist

Done (tests in `resources/js/lib/dieline/squareLid188260.test.ts`, 9/9):

- [x] DXF point-by-point match at defaults, both directions: every cut line, arc
      and fold in the fixture lies on the generated paths (< 0.06 mm lines,
      < 0.12 mm arcs), and no generated cut/crease lies away from the DXF
- [x] Overall sheet 374.5 × 635.75, bleed 3 mm, safe area, SVG/DXF/PDF exports
- [x] Registry, preset, seeder and migration at 120 × 120 × 161 white-350g
- [x] Materials greyed as above; every enabled grade and edited thickness
      (0.1–0.5) regenerates cut, crease and bleed
- [x] Dimension arrows inside panels (120 / 120 / 161 + lid, blue)
- [x] Flap Details fields with blue labels (glue 16, tuck 14.25, dust 60, bleed 3)
- [x] Parametric custom size and inches generate the same 25-panel sheet
- [x] 3D flat-to-closed fold: closed bounds 120 × 120.5 footprint, 161.5 tall,
      lid shut on top, nothing under the table during the fold

Unverified (needs Pacdora live check):

- [ ] Exact greyed/enabled material list and thickness range on Pacdora 188260;
      geometry at other stocks/thicknesses (only white-350g t=0.5 has a DXF)
- [ ] Flap min/max on Pacdora; whether it has a Details panel at all
- [ ] Inner/outer size-mode switching and custom-size exactness
- [ ] Bleed outline segment-by-segment vs the DXF bleed splines (bounds and
      3 mm offset match; Pacdora clips bleed at neighbouring panels)
- [ ] 3D exactness vs Pacdora open/closed (divider/lining/gusset stacking and
      fold order are inferred from the net), material texture

Group D recheck 2026-12-28 (`parityGroupD161013188260311030.test.ts`, no live
Pacdora this round): material list exact with greyed visible (kraft-120g,
E/B/C/BE/A and multiwall greyed; white 210-400, kraft 190/250/350,
art 200/350, customs, N/F/Custom on), starts/ranges as above, every enabled
stock swept every 0.1 mm regenerates with paper bleed 3 / corrugated 5, and
the measured overall points (paper grades, art-custom t0.2/0.3, white-custom
t0.6, corrugated-custom t0.8, N/F t1) match. Custom t0.4/0.7, N/custom t0.9
overall and detail geometry between measured points are not Pacdora-checked.

## 2026-12-30: read at every size and board

Pacdora's own drawings (die-line/knife, Manufacture) at 101 sizes and boards, 20 to 483 mm, each direction alone, random
sizes, 0.2 to 3 mm asked. `knife-188260.test.ts` holds 17 of them (cut and crease under 0.06 mm). The tuck tip, dust flaps,
corner rounds and board steps follow `squareLidFlaps` and `squareLidBoard`; the blank editor now shows the generator's own
sheet, not the saved one. Pacdora lists no Details for this box: our limits stay local. Bleed was not compared at these sizes.

## Board limit by size (read 2026-12-31)

- Read at 115 sizes and boards, all matched. Supersedes the flute notes above, which hold at the default size.
- Limit (`squareLidTop`, 96 of 96 sizes): 0.5 mm to 40 mm of length (no flute), 1.5 mm over 60 to 160 mm of length on a box
  lower than a third of its width (E-flute on), 1 mm on any other.
