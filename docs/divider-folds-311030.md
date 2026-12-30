# Inserts/Dividers Folds (Pacdora 311030)

- Local slug: `custom-dimensions-inserts-dividers-folds`; style: `divider-folds`.
- Default: 202 × 154 × 52 mm, B-flute corrugated, 3 mm board, crease to crease.
- Source: downloaded Pacdora DXF `inserts_dividers_folds_202_154_52_mm.dxf`
  (2026-12-24). Normalized measurements are kept in
  `resources/js/lib/dieline/reference/divider-folds-311030.json`; regression
  checks are in `resources/js/lib/dieline/dividerFolds311030.test.ts`.

## Measured geometry

Sheet 516 × 258 mm; bleed 5 mm (526 × 268 mm with a 20 mm wide notch whose
floor sits 48.5 mm from the sheet edge — the bleed does not wrap the tie
straps). Two 202 × 154 bases are joined by a central strip: 52 × 151 wall,
8 mm centre band, 52 × 151 wall. Front/back walls are 52 deep, run 2 mm past
the base crease, then 39 mm corner flaps; a 30 × 3 mm tie strap (r1.5
rounded ends, no crease) joins the corner flaps on each side. Twelve fold
lines exactly as in the DXF.

Folded locally, the central strip turns back on itself into a double divider
wall and the two bases form two trays sharing it (396 × 154 mm footprint,
52 mm tall), corner flaps wrapping the divider ends and straps tying them.

## Parametric sizes (DXFs sess-1338815756, B-flute)

| Box (L × W × D) | Sheet | Corner flap | Tie strap |
| --- | --- | --- | --- |
| 121.2 × 92.4 × 31.2 | 312.8 × 154.8 | 23 | 20.4 × 3 |
| 202 × 154 × 52 | 516 × 258 | 39 | 30 × 3 |
| 303 × 231 × 78 | 770 × 387 | 58 | 44 × 3 |

Sheet is `2L + 2D + band` by `W + 2D`; the corner flap is `floor(3D/4)`
(23.4/39/58.5 floored) and the strap takes the remainder
`2D + band − 2·overhang − 2·corner`. Band (8 on B), overhang (2), strap
thickness/inset (1.5) and bleed (5, notch included) are size-constant.
Flap bounds: corner min 5, max `D + band/2 − overhang − 6` (27.2/48/74 at
the three sizes) so at least 12 mm of strap remains; band min 2, max
`min(30, W/4)` but never below its flute default; bleed 0–15, and a bleed
at least half the strap closes the bleed notch. The three DXF sizes scale
proportionally, so the `3D/4` basis is the clean fit — a size changing only
one dimension has not been measured.

## Later checks

Per-flute DXFs (2026-12-24) fix the overall on every flute (N 511, F 511.8,
E 512, B 516, C/BE 519, A 522, all × 258; multiwall greyed, white/kraft/art
on, kraft-120g on). B-flute edited to t=2.5 still cuts 516 × 258 live
(2026-12-26). Group audit 2026-12-28 (`auditGroup20261228.test.ts`): stock
switch opens each flute at its DXF caliper (library calipers N0.8/F0.9/BE4.5
previously cut 510.2/510.6/520.5 wide), custom min/mid/max in every category
regenerates with bleed 3 paper / 5 corrugated, inside + overall dimensions,
blue corner/band labels, and 3D open/mid/close grounded.

## Unverified

Paper-grade and custom-thickness detail geometry (overall only, band held
at 8 on paper), custom-stock starting calipers, thicknesses between the
measured flute points, non-proportional custom sizes, inner/outer size
modes, Pacdora flap Details bounds, and the 3D open/close visual comparison
remain unverified. Do not mark 311030 as matched in the audit lists until
those are compared per `docs/pacdora-parity.md`.

Group D recheck 2026-12-28 (`parityGroupD161013188260311030.test.ts`, no live
Pacdora this round): the per-flute DXFs (sess-1385303146 downloads -49..-55)
are now fixtures `inserts-dividers-311030-202x154x52-corrugated-*-reference.dxf`
and cut/crease/bleed match both ways under 0.01 mm on N/F/E/B/C/BE/A.
Two fixes came out of it: stock-switch starts use the DXF calipers
(N1 F1.2 E1.5 B3 C4 BE4 A5, customs white/kraft 0.5, art 0.2, corrugated
1.5) instead of the deployed library's N0.8/F0.9/BE4.5, and the thick-flute
tab arcs offset their centre only on the left-front/right-back diagonal
(exact r-circle centre), with the exact-arc diagonal's short cut line
restored — previously cut was up to 0.09 mm off the DXF. Every enabled
stock swept every 0.1 mm inside its range regenerates with paper bleed 3 /
corrugated 5; overall between measured points (edited flute/custom
thicknesses other than B 2.5/2.9/3, paper grades other than custom t0.8)
is formula interpolation, not Pacdora-checked.
