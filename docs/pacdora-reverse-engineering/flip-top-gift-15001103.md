# Flip Top Gift Box — Pacdora 15001103

- Local style: `flip-top-gift` (`generateFlipTopGift` / `flipTopGiftSizes` in `resources/js/lib/dieline/styles/mailer.ts`)
- Pacdora reference: https://www.pacdora.com/dielines-detail/flip-top-gift-box-dieline-15001103
- Units mm, size mode **Manufacture dimensions**, L × W × H = 304 × 304 × 101, default stock E-flute 1.5 mm
- Fixture (DXF downloaded from Pacdora at the default stock, 2026-12-20):
  `resources/js/fixtures/dielines/flip-top-gift-15001103-304x304x101-e-flute-1.5mm-reference.dxf`
- Materials offered: Corrugated Board from N-flute to AB-flute plus "Custom corrugated board" (0.8–7 mm); heavier walls (AC… AAA) are greyed out, and so are the White Paperboard weights. Kraft and Art Paper were not opened.

## Problem

The generator followed the board with continuous rules (rim `10t/3`, front wall `D − t`, gaps `2t` capped at 5). Pacdora steps them, so only the 1.5 mm sheet matched.

## Measured thickness behaviour

Custom corrugated board, read from the on-screen SVG (mm from the cut outline's top left). Upright creases: front wall, base/back, back/lid, lid/front flap. Level creases (upper half): inner wall, rim, side wall/base, back corner flap, front corner flap, lid.

| t | sheet W × H | upright creases | level creases, upper half | rim |
|---|---|---|---|---|
| 0.8 | 910.8 × 710 | 100, 404, 505, 809.8 | 102, 203, 203.8, 204, 205.5 (one crease, no rim) | 0 |
| 1.0 | 911 × 717 | 100, 404, 505, 810 | 102.5, 105.5, 206.5, 207.5, 208, 209.5 | 3 |
| 1.2 | 911.2 × 718 | 100, 404, 505, 810.2 | 102.5, 106, 207, 208.2, 209, 210.5 | 3.5 |
| 1.4 | 910.9 × 719 | 99.5, 403.5, 504.5, 809.9 | 102.5, 106.5, 207.5, 208.9, 209.5, 211.5 | 4 |
| 1.5 | 911 × 721 | 99.5, 403.5, 504.5, 810 | 102.5, 107.5, 208.5, 210, 211, 213.5 | 5 |
| 1.8 | 910.8 × 722 | 99, 403, 504, 809.8 | 103, 108, 209, 210.8, 211.5, 214 | 5 |
| 2.0 | 911 × 722 | 99, 403, 504, 810 | 103, 108, 209, 211, 212, 214 | 5 |
| 2.2 | 911.2 × 725 | 99, 403, 504, 810.2 | 103, 109.5, 210.5, 212.7, 214, 217 | 6.5 |
| 2.5 | 911 × 730 | 98.5, 402.5, 503.5, 810 | 103, 112, 213, 215.5, 217, 222 | 9 |
| 3.0 | 911 × 730 | 98, 402, 503, 810 | 103, 112, 213, 216, 217.5, 222 | 9 |
| 4.0 | 911 × 736 | 97, 401, 502, 810 | 103, 115, 216, 220, 222, 228 | 12 |
| 5.0 | 911 × 742 | 96, 400, 501, 810 | 103, 118, 219, 224, 226.5, 234 | 15 |

Fixed: base 304 × 304, back wall 101, side walls 101, lid front flap 101.

Moves with t:

- front wall `D − t rounded to 0.5` (1.2 → 1.0, 1.4 → 1.5, 2.2 → 2.0);
- lid length `W + t` (already so locally);
- double-wall rim: the same stepped table as Flip Covers 151070 (3, 3.5, 4, 5, 5, 5, 6.5, 9, 9, 12, 15 from 1 mm); the lid is inset by the rim on each side and the lock slots are as deep as the rim (3 mm: slot 158.5,213 → 219.5,222 with 4.5 mm round ends);
- inner side wall with tabs `D + 1.5` up to 1.5 mm, `D + 2` from 1.8 mm;
- back corner flap crease `t` from the side wall's, front corner flap crease `1.5t rounded to 0.5`;
- gap beside the corner flaps and the inner wall's setback: 3 mm / 1.5 mm at 1.5 mm board, 4 mm / 2 mm at 3 mm (coded as the `e` rule seen on 151070: t up to 1.5, then 1.5, then t − 1 capped at 3).

## Fix

In `flipTopGiftSizes`, for `flip-top-gift` from 1 mm board up: rim from `flipCoverRim`, front wall, corner flap creases, gap, setback, inner wall length and the front flap's side creases follow the rules above (sizes the user set by hand are kept). `square-mailer` and `flip-top-insert`, which share the function, are untouched, as is everything below 1 mm. The 1.5 mm sheet is unchanged.

## Historical status before the 21 December overlay

- **Verified match**: sheet size and all crease positions (4 upright, 12 level) at the 11 calipers from 1 to 5 mm; at 3 mm also 27 cut outline points and the four slots. Tests: `flipTopGiftPacdora.test.ts` ("follows the board thickness as Pacdora 15001103 does").
- **Verified mismatch (not fixed)**:
  - 0.8 mm: Pacdora drops the rim to a single crease (sheet 910.8 × 710, lid inset 2.5); locally the sheet is 911 × 714.9 with a 2.67 mm rim.
  - 3 mm: the gap ends beside the corner flaps are 2 mm circles on Pacdora, 3 × 2 mm ovals locally, so the front and back wall creases start 1 mm earlier than Pacdora's; the front flap's corner chamfer is 3 mm (4 locally) and its ears 86 mm (87 locally); lock tabs taper 3.5 mm (1.5 locally) from a 61 mm base (60 locally). Fixing these needs `rollEndPanels`, which the other mailers share.
- **Unverified**: cut outline at calipers other than 1.5 and 3 mm; the gap rule at calipers other than 1.5 and 3 mm; 6–7 mm board; other box sizes.


## Cut and bleed comparison, 21 December 2026

The local `flip-top-gift-box` at base commit `448676c` uses the Pacdora 15001103 URL above in Manufacture mode, 304 × 304 × 101 mm. The independently supplied E-flute export named above records default flaps, 1.5 mm board (`corrugated-e`, stock ID 5) and a 5 mm bleed. The original DXF uses explicit mm. Distances below are the larger of the two directed distance samples after translation of both cut origins. The 0.02 mm project threshold accounts for chord approximation and export precision. These are sampled errors without a production tolerance claim.

| Layer | Prior maximum mm | Corrected maximum mm |
| --- | ---: | ---: |
| Cut, including all four slots | 0.441177 | 0.007729 |
| 22 scores | 0.005000 | <0.000001 |
| Bleed | 0.339706 | 0.003959 |

The two pairs of tabs have different foot widths. From the upper edge of the sheet, the first pair has a 61 mm foot and a 2 mm lead on each side. The opposite pair has a 60 mm foot and a 1.5 mm lead. Both tips span 57 mm. The front chamfer measures 2.5 mm. Tighter curve sampling applies to the measured profiles. The [measured 5 mm print contour](../../resources/js/lib/dieline/styles/gift15001103Bleed.ts) preserves the two sets of shoulders and the quadratic printer curves. A geometric offset from the corrected cut alone still differed by 0.09229 mm around the front ear. The measured E profile supplies a separate BLEED layer in the DXF. Zero bleed suppresses the contour. Other bleed widths use the calculated offset and are unverified.

The archived custom corrugated observations at 3 mm give 2 mm circular gap ends, a 61 mm tab foot with 3.5 mm lead per side, 86 mm front ears and a 3 mm chamfer. These changes are scoped to the recorded size, default structural flaps and exact caliper. The available outline anchors, crease levels, slots and local no-clash checks are covered. Complete 3 mm cut and bleed overlays and the named B stock remain unverified. Custom 0.8 mm and the 300/350 gsm White profiles already had single-rim paths before this follow-up. The 1.5 mm custom measurement is an independent sheet and crease-level reading. The DXF above is E only.

Run `npm test -- --maxWorkers=1 giftDxfOverlay.test flipTopGiftPacdora.test doubleSnapLock153080.test`. Local fold tests check orientation and self-intersections. Neither these tests nor the flat export establish matched-view 3D material appearance, closure fit or physical performance.

## Editor comparison on 22 December 2026

The [visible editor drawing](https://www.pacdora.com/dielines-detail/flip-top-gift-box-dieline-15001103)
showed E-flute at 1.5 mm with Manufacture dimensions of 304 × 304 × 101 mm.
The local product `flip-top-gift-box` at base commit `448676c` uses stock
`corrugated-e`. The default flaps remained in place. The paired sheet
measured 911 × 721 mm, with 61 × 5 mm slots on 122 mm centres.
The fresh E-flute preset now shows the editor's size mode. Existing
drawings and stock calculations are unchanged.

The [normalized SVG measurements](../../resources/js/lib/dieline/reference/flip-gift-15001103-editor.json)
retain the 19 face outlines, four slots, 22 crease lines and 5 mm print margin
in millimetres. The reference reader subtracts the 5 mm translation from both
bleed axes, then checks the generated DXF in both directions within 0.02 mm
for curve sampling and export precision. The maximum sampled errors were
0.007729 mm for cut, under 0.000001 mm for creases and 0.003773 mm for bleed.
These results provide a second source for the E-flute drawing above.

The [local stock and folding tests](../../resources/js/lib/dieline/flipGift15001103Editor.test.ts)
switch through E-flute, White 350, B-flute and back to E-flute. The E-flute
lid closes 101 mm above the base. All four lock tips enter their own slots.
The local simulation found no panel crossings at 501 positions with a
0.025 mm plane tolerance and a 0.1 mm inside margin. Matched-camera
appearance and animation timing are still unverified.

## Full editor stock comparison

On 22 December 2026 the team compared all 24 active materials for the 304 × 304 × 101 mm Manufacture preset using the default flaps. Local material keys identify the corresponding selected stock labels. Numeric grade IDs were unavailable. These measurements apply to the current material picker. The older custom thickness observations above remain separate.

| Stock | Caliper, mm | Sheet width, mm | Sheet height, mm | Rim, mm | Scores | Bleed, mm |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| art-200g | 0.2 | 911.2 | 711 | 0 | 20 | 5 |
| art-350g | 0.32 | 910.82 | 709.5 | 0 | 20 | 5 |
| art-custom | 0.2 | 911.2 | 711 | 0 | 20 | 5 |
| corrugated-a | 5 | 911 | 742 | 15 | 22 | 5 |
| corrugated-ab | 7 | 911 | 754 | 21 | 22 | 5 |
| corrugated-b | 3 | 911 | 730 | 9 | 22 | 5 |
| corrugated-bb | 6 | 911 | 748 | 18 | 22 | 5 |
| corrugated-bc | 7 | 911 | 754 | 21 | 22 | 5 |
| corrugated-be | 4 | 911 | 736 | 12 | 22 | 5 |
| corrugated-c | 4 | 911 | 736 | 12 | 22 | 5 |
| corrugated-custom | 1.5 | 911 | 721 | 5 | 22 | 5 |
| corrugated-e | 1.5 | 911 | 721 | 5 | 22 | 5 |
| corrugated-f | 1.2 | 911.2 | 718 | 3.5 | 22 | 5 |
| corrugated-n | 1 | 911 | 717 | 3 | 22 | 5 |
| kraft-190g | 0.26 | 910.76 | 709.5 | 0 | 20 | 5 |
| kraft-250g | 0.33 | 910.83 | 709.5 | 0 | 20 | 5 |
| kraft-350g | 0.46 | 910.96 | 710.5 | 0 | 20 | 5 |
| kraft-custom | 0.5 | 911 | 710.5 | 0 | 20 | 5 |
| white-210g | 0.27 | 910.77 | 709.5 | 0 | 20 | 5 |
| white-250g | 0.35 | 910.85 | 709.5 | 0 | 20 | 5 |
| white-300g | 0.42 | 910.92 | 710.5 | 0 | 20 | 5 |
| white-350g | 0.5 | 911 | 710.5 | 0 | 20 | 5 |
| white-400g | 0.55 | 911.05 | 710.5 | 0 | 20 | 5 |
| white-custom | 0.5 | 911 | 710.5 | 0 | 20 | 5 |

The follow-up on base commit `980feb3` used the same [15001103 editor](https://www.pacdora.com/dielines-detail/flip-top-gift-box-dieline-15001103) and default tooling. BB allows 5.5–6 mm, BC allows 6–7 mm and AB is fixed at 7 mm. The table covers the default calipers only. BC and AB have equal sheet dimensions but distinct inner setbacks (4.5 and 5 mm) and root radii (6.75 and 7.5 mm). Their profiles are keyed by stock. The new boards have no visual 3D sign-off.

The 101 mm depth arrow spans the two creases of the spine between the base and lid. The BE-flute editor reference at 4 mm places it from x = 401 to 502 mm at y = 292 mm, one quarter of the way down the base, with the label below. The inside view mirrors the span. This annotation is excluded from the manufacturing geometry and DXF comparison.

Paper uses four open slits and 20 scores. Corrugated sheets use four closed slots and 22 scores. The editor shows a 5 mm print margin for both families. On paper the knife begins and ends at each split score. Closing the slit would add a cut through the side flap. The paper drawing has 17 panel outlines. On corrugated board the two additional strips between paired scores bring the total to 19. The E-flute 1.5 mm preset retains its existing generator and native DXF calibration. Other choices use [the measured replacement profiles](../../resources/js/lib/dieline/reference/flip-gift-15001103-editor.json) only at the listed settings. Saved designs without a measured preset, other dimensions, unmeasured calipers and custom tooling retain their previous construction.

The [2D picker test](../../resources/js/lib/dieline/flipGift15001103Stocks.test.ts) compares all panel contours, cut topology, score lines and exported DXF against an independent SVG reader. It removes the 5 mm bleed translation from both axes and uses a single common origin for all three layers. The bidirectional tolerance is 0.02 mm. A second export with bleed set to zero checks that sheet cuts stay in place.

Maximum sampled errors were 0.007729 mm cut, 0.000001 mm crease and 0.005928 mm bleed. Results apply to these 2D configurations. Run `node_modules/.bin/vitest run --maxWorkers=1 flipGift15001103Stocks` to repeat the comparison.
