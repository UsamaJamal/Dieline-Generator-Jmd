# Inserts/Dividers Monolithic (Pacdora 310330)

- Local slug: `custom-dimensions-inserts-dividers-monolithic`; style: `divider-monolithic`.
- Page: https://www.pacdora.com/dielines-detail/custom-dimensions-inserts-dividers-monolithic-dieline-310330 (model id 2043).
- Default: 202 x 152 x 83.5 mm, Manufacture size, E-flute 1.5 mm, bleed 5; sheet 750.5 x 311 mm.
- Reference: `resources/js/lib/dieline/reference/divider-monolithic-310330.json`, the editor's own
  on-page drawing (SVG, mm 1:1) read 2026-12-29. These are not DXF exports.
- Tests:
  - `dividerMonolithic310330.test.ts` - catalogue SVG, cut/crease/bleed both ways under 0.03 mm.
  - `knife-310330.test.ts` - Pacdora's own drawings at fifteen sizes and boards.
  - `dividerMonolithicDxf.test.ts` - full cut outline vs exported DXFs, point-by-point (slow).
  - `dividerMonolithicOverall.test.ts` - CHEAP overall W x H vs every exported DXF's bbox. This is
    the guard against a size rule that was fitted on the catalogue band and breaks outside it (the
    root cause of the tabWidth, ledge-cap and flute-greying bugs: rules verified on a narrow sample
    - L 150-300, W 100-240, D >= L/5 - and extrapolated blindly). Keep its sweep at the CORNERS of
    the input space, not just catalogue points.
- Sweep to extend coverage: `node scripts/pacdora-extract/extract.mjs scripts/pacdora-extract/targets.310330-grid.json`
  (needs `PACDORA_COOKIE`; writes to `pacdora-dxf-out/310330-grid`, which the overall test then
  picks up automatically). The grid file samples shallow/deep, narrow/wide and thin/thick corners.

## Verified match (cut, crease and bleed, both ways, under 0.03 mm)

| Board | L x W x H |
| --- | --- |
| E 1.5 | 202x152x83.5, 300x152x83.5, 250x150x83.5, 250x100x83.5, 250x100x60, 250x120x60, 250x185x60, 250x240x60, 250x240x130 |
| N 1 | 150x150x83.5, 250x150x83.5 |
| Custom board (250x240x200) | 0.8, 0.9, 1.2, 1.4, 1.8, 1.9, 2, 2.3, 2.6, 3 |
| White paperboard (250x240x200) | 0.27 (210g), 0.5 (350g) |

On that box F 1.2, B 3 and E 1.1-1.6, 1.8-2 were the same drawing as custom board of the same
caliper. Overall width and height also match at every tenth from 0.8 to 3.

Shallow, long box: 400 x 152 x 22 on N-flute matches Pacdora's live editor exactly (915 x 528),
after the ledge was capped at D (see "What drives what"). Before the cap it was 1031 x 470.

## Pacdora's own drawings, 121 sizes and boards (2026-12-30)

Read from die-line/knife in Manufacture dimensions, 40 to 606 mm and 0.2 to 3 mm. Cut and crease agree within 0.06 mm
in all 121; twenty-one are kept in `resources/js/fixtures/dielines/knife-310330.json` for `knife-310330.test.ts`. A width over the
length is lowered to the length.

**Small and long sizes:** Pacdora draws the box on a thinner board than the chosen one (`dividerMonolithicLimit`) and greys the
flutes over it, but keeps the chosen board's sleeve offset. With that all 121 match (one measures 0.064 mm in the comparison, whose
large rounds are coarse). Where exactly the steps lie between the sizes read is not known. F-flute stays on where the limit is 1,
as Pacdora's own list showed at 400 x 152 x 22, though its caliper here is 1.2.
The exact share of the hole radius on a shallow box was fitted on two sizes only.

## What the caliper drives

Pacdora steps several parts by half millimetres, so the sheet width does not grow evenly
(1287.8 at 1.8, 1287.4 at 1.9). Sheet height is plainly 2t less.

| Part | Rule |
| --- | --- |
| Sleeve offset | floor(4t/3)/2; under 1 mm the same in steps of 0.05 (floor(40t/3)/20) |
| Relief cuts | the offset, or t up to 0.5 if longer |
| Divider bump | t + relief cut |
| Divider half | H less 1.5t rounded to 0.5 |
| Cover slot height | 2t + 1 rounded up to 0.5, at least 3 |

## What drives what

| Part | Rule | Driver |
| --- | --- | --- |
| Ledge / foot | min(max(20, round(L/5)), D) / less t | L, capped by D |
| Upper strip height | L - ledge - 2t | L (and D via the cap) |
| Cover slot | round(strip height / 3) + 1 long | L |
| Gusset radii | round((W+2t)/2), round(3/8 of it) | W |
| Holes | radius min(W/6, H/3) | W or H |
| Lock tab | width min(floor((W+6)/8), round(H/3), 25); inner height min(W/4, 50); ear ceil(inner/5)/4 capped at 2; lock slot height inner + 2·catchReach, catchReach = ear>=1.75 ? ear : ear-0.5 | W or H |

## Unverified

- Kraft, art paper and the other white grades; paper was read at 0.27 and 0.5 only.
- E at 1.7: the capture was not usable; custom board at 1.7 matches in overall size.
- Calipers away from 1 and 1.5 were read on one box size only.
- The 25 mm tab width cap and 50 mm tab height cap (one or two readings each), and sizes outside
  L 150-300, W 100-240, H 60-200. (The tab ear rule and lock-slot depth were pinned from a custom
  width sweep at H 100 and now match Pacdora's exported DXF vertices; see below.)
- The gusset radius limit on boxes far wider than long is ours, not Pacdora's.
- Custom (non-catalogue) sizes, pinned from a Pacdora DXF sweep at W 100-200, H 100 (and a few
  other H), all against the exported DXF vertices, which are exact even where the arcs are
  coarsely sampled:
  - OVERALL size: matches exactly, after the tab width was corrected from round(W/8) to
    floor((W+6)/8) (Pacdora width sweep W 125-175 at H 100: 125->16, 137->17, 153->19, 165->21;
    +6 constant and independent of t).
  - LOCK SLOT (catchReach) and tab EAR: matched. The slot height (a translation-invariant vertical
    segment) and the ear vertex were read straight off the DXF across W. ear = ceil(inner/5)/4
    capped at 2 (inner 25->1.25, 28/30->1.5, 31-35->1.75, 36+->2); catchReach = ear>=1.75 ? ear :
    ear-0.5 (the slot clears the ear once the ear is deep). Both preserve the catalogue sizes.
  - TAB CORNER: its radius is also held to round(inner/5), which closed the 0.3 mm (and, with the tab never narrower
    than three ears, the 1.1 mm at 250x100x60 on 3 mm) that these exports used to show.
- Inner and outer size modes.
- 3D: checked by numbers only (divider bump inside the cover slot); not compared by eye.
- Pacdora moved W to 150 and the board to N-flute when L was typed as 150; that is not copied.
