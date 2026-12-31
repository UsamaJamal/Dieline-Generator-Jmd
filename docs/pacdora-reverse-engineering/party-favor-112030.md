# Party Favor Box 112030 — board thickness

- Local style: `reverse-tuck` with `options.partyFavor`, snap-lock bottom (`styles/tuck.ts` party branch, `styles/partyFavorReference.ts`; bottom from shared `styles/options.ts`)
- Pacdora: https://www.pacdora.com/dielines-detail/custom-dimensions-party-favor-box-gift-box-dieline-112030 (ID 112030)
- Units mm, "Manufacture dimensions", 160 × 160 × 160, default 350g white paperboard 0.5 mm
- Reference export: `resources/js/fixtures/dielines/party-favor-112030-160x160x160-white-350g-0.5mm-reference.dxf` (and the earlier `party-favor-160.json`)
- Stocks offered: White Paperboard, Kraft Paperboard, Art Paper, Corrugated N / F / E / B / custom; C-flute and thicker disabled.

## Earlier parametric drawing

These observations cover the retained older fallback for saved designs and unrecorded settings.

The captured outline was applied at 160 mm for every thickness, and the parametric net ignored the caliper.

## Measured (0.5 from the default stock; the rest custom corrugated, value typed)

Walls are 160 high with all creases on one line at every caliper; bottom flaps reach 112 below the walls.

| t | heart rise above wall | heart fold above wall | slot width | last wall | wall corner R | bottom relief R / flap inset | bottom tongue | sheet W × H |
|---|---|---|---|---|---|---|---|---|
| 0.5 | 199.5 | 79.75 | 2 | 159.5 | 0.5 | 0.5 | 52.5 | 664.5 × 471.5 |
| 1.0 | 199.0 | 79.5 | 2.5 | 159 | 1.0 | 0.5 | 52 | 664 × 471 |
| 1.5 | 198.5 | 79.25 | 3.5 | 159 | 1.5 | 1.0 | 51 | 664 × 470.5 |
| 1.8 | 198.2 | 79.1 | 4.1 | 159 | 1.8 | 1.0 | 51 | 664 × 470.2 |
| 2.0 | 198.0 | 79.0 | 4.5 | 159 | 2.0 | 1.0 | 51 | 664 × 470 |
| 2.5 | 197.5 | 78.75 | 5.5 | 159 | 2.0 | 1.5 | 50 | 664 × 469.5 |
| 3.0 | 197.0 | 78.5 | 6.5 | 159 | 2.0 | 2.0 | 49 | 664 × 469 |

A typed 0.8 did not apply (the render stayed at 1.5), so that row was dropped.

## Formula

- heart rise `200 − t`; fold line `80 − t / 2`; sheet height `472 − t`
- slot width `max(2, 2t + 0.5)`
- last wall `W − 0.5` at 0.5, `W − 1` from 1 mm (switch point taken as 0.8, as on 100010; not measured)
- wall corner radius `min(t, 2)`
- bottom relief radius / flap inset: 0.5 up to 1 mm, then `max(1, t − 1)`; tongue `53 − 2 × inset` (0.25 at 0.5 mm)

## Fix

- `applyPartyFavorReference` keeps the captured 0.5 mm outline only up to 0.55 mm board; above that the parametric net shows.
- The party branch lowers the hearts by `t − 0.5`, their fold by `(t − 0.5) / 2`, widens the slots to `2t + 0.5`, and narrows the last wall (`W − 0.5`, `W − 1` from 0.8 mm) with the glue flap at its full 25 mm (it had been 24.5 to make up for the untrimmed wall).

## Status

- Reacts, partly verified (`partyFavorDxf.test.ts`, 1–3 mm): sheet width 664, sheet height change, slot width, last wall 159, fold line change — equal to Pacdora's changes.
- Not matched: the parametric heart is 0.12 mm lower and its fold 0.25 mm higher than Pacdora's at every caliper; the parametric heart outline is not Pacdora's exact curve (only the captured 0.5 mm outline is), so the picture changes shape between 0.55 and 0.6 mm at 160 mm.
- Not matched: last heart's narrowed right lobe (shoulder at `626.5 − 2t`), wall corner radius, and the snap-lock bottom's thickness details (shared `styles/options.ts`).
- Not verified: below 0.5 mm (the captured outline is kept, as the existing test requires), other sizes.

## Earlier live editor size checks

The table above records the earlier exported geometry. The current visible Pacdora editor
at the same 160 × 160 × 160 mm Manufacture settings measures width 664.5 mm for paperboard
and 664 mm for the flutes. Its heart rise is `200 − 1.25t` mm above the wall, and the
full sheet height annotation is `472 − 1.25t` mm. The fold remains `80 − t/2`.
For example, the live chart shows 471.38 mm at 0.5 mm, 470.13 mm at E-flute, and
468.25 mm at B-flute. A 2.2 mm custom board gives 469.25 mm. The thin DXF is retained
only at its own 0.5 mm stock; switching stocks no longer reuses those same cuts.
All 14 selectable presets and two custom calipers are covered by exact-width and
sub-micron-height generator assertions. These assertions are not a full vector overlay:
the heart-lobe arcs, corner relief, and bottom edges at other stocks still need a
point-by-point test. Inside/Outside size modes and other box dimensions are not
certified by this check.


## Measured catalogue drawing

The fresh `party-favor-box` catalogue selection uses a 160 × 160 × 160 mm Manufacture cube, 25 mm glue flap and snap-lock bottom. The 21 December 2026 signed-in editor gave White 350 g at 0.5 mm as the starting selection. The original 0.4 mm seed and existing saved designs retain their original behaviour. Baseline commit `448676c`.

The 18 primary readings include 1.5 mm custom corrugated. A separate 1 mm custom check matches N-flute. The [normalised editor readings](../../resources/js/lib/dieline/reference/party-112030-editor.json) retain each observed picker stock and thickness, mode-specific sheet label, combined knife, 18 score segments, bleed offset and 17 face masks. Actual cut height is the distance from the highest lobe to the bottom tongue. On the 160 mm cube the visible height label uses the distance from the editor's origin to the tongue. The lobes project a quarter of a caliper above that origin. For White 350 g the first point at the crown is at −0.125 mm and the tongue ends at 471.375 mm. This gives a 471.5 mm knife span, which agrees with the supplied DXF.

| Stock | Caliper (mm) | Display height (mm) | Knife span (mm) | Heart slot (mm) | Bottom relief radius (mm) | Bleed (mm) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| art-200g | 0.2 | 471.75 | 664.5 × 471.8 | 2 | 0.5 | 3 |
| art-350g | 0.32 | 471.60 | 664.5 × 471.68 | 2 | 0.5 | 3 |
| art-custom | 0.5 | 471.38 | 664.5 × 471.5 | 2 | 0.5 | 3 |
| corrugated-b | 3 | 468.25 | 664 × 469 | 6.5 | 2 | 5 |
| corrugated-custom | 1.5 | 470.13 | 664 × 470.5 | 3.5 | 1 | 5 |
| corrugated-custom (additional reading) | 1 | 470.75 | 664 × 471 | 2.5 | 0.5 | 5 |
| corrugated-e | 1.5 | 470.13 | 664 × 470.5 | 3.5 | 1 | 5 |
| corrugated-f | 1.2 | 470.50 | 664 × 470.8 | 2.9 | 0.5 | 5 |
| corrugated-n | 1 | 470.75 | 664 × 471 | 2.5 | 0.5 | 5 |
| kraft-190g | 0.26 | 471.68 | 664.5 × 471.74 | 2 | 0.5 | 3 |
| kraft-250g | 0.33 | 471.59 | 664.5 × 471.67 | 2 | 0.5 | 3 |
| kraft-350g | 0.46 | 471.42 | 664.5 × 471.54 | 2 | 0.5 | 3 |
| kraft-custom | 0.5 | 471.38 | 664.5 × 471.5 | 2 | 0.5 | 3 |
| white-210g | 0.27 | 471.66 | 664.5 × 471.73 | 2 | 0.5 | 3 |
| white-250g | 0.35 | 471.56 | 664.5 × 471.65 | 2 | 0.5 | 3 |
| white-300g | 0.42 | 471.48 | 664.5 × 471.58 | 2 | 0.5 | 3 |
| white-350g | 0.5 | 471.38 | 664.5 × 471.5 | 2 | 0.5 | 3 |
| white-400g | 0.55 | 471.31 | 664.5 × 471.45 | 2 | 0.5 | 3 |
| white-custom | 0.5 | 471.38 | 664.5 × 471.5 | 2 | 0.5 | 3 |

### Editor dimensions

The height arrow and **Editor size** use the recorded Manufacture height from the nominal origin. For 350 g white paperboard the distance is 471.375 mm and the editor shows 471.38 mm. **Cut size** includes the extra 0.125 mm at the top of the hearts. The 471.5 mm knife span still determines the export bounds. The editor uses the measured label for each recorded material and the unrounded span for inch conversions. Other sizes keep their calculated bounds.

### Geometry and motion

The two enclosed slots split the associated scores. The other two hearts have open slots. At larger calipers their lower face masks and score lines retain the original 80 mm shoulder span while the knife starts at a narrower corner on the upper lobe. The generator uses the measured corner for the cut and keeps the recorded shoulder scores. A redundant collinear return in the slotted face mask is removed before triangulation. It encloses no area. Scores are subtracted before rounding so the small wall reliefs close completely.

The [regression](../../resources/js/lib/dieline/party112030Editor.test.ts) constructs cuts from faces and tests the exported DXF against the separate combined contour, two slot outlines, original score paths and translated bleed. The sampler checks both directions within 0.02 mm. White 350 g has two separate print checks. The signed-in editor uses a 3 mm bleed and the [supplied DXF](../../resources/js/fixtures/dielines/party-favor-112030-160x160x160-white-350g-0.5mm-reference.dxf) uses 5 mm.

Maximum sampled differences over all 18 primary selections were 0.005784 mm for cuts, 0.000143 mm for scores and 0.002843 mm for bleed, rounded up. The additional 5 mm bleed DXF passed at 0.005533 mm, 0.000001 mm and 0.002938 mm respectively.

The local preview uses 17 measured face outlines. Three extra moving pieces model the snap-lock tongue and the two closed-slot crowns. The open slots on B and D fold first. Their bases turn to 94° to give the other pair room. A and C then slide over the lobes as the board flexes 0.2 mm beyond the end of each 50 mm slot. The crowns track 0.25 mm from centre before easing into their final positions. On 3 mm B-flute the shoulder sits 1.5 mm from centre and the narrower mating slot edge allows 1 mm. The preview tips the lobes inward by 0.71° to clear this edge 50 mm from the shoulder. These are local motion adjustments. The temporary bends introduce no score or cut and return to zero in both the flat and closed poses.

The regression reconstructs the full face outlines and compares the end transforms on both sides of each virtual crown bend. For each of the 18 stocks and the extra 1 mm custom board, 501 positions passed the local intersection sweep with a 0.002 mm plane tolerance and 0.01 mm edge margin. This checks the centre surfaces of the panels. Physical board flex, material appearance and matched Pacdora views and motion remain unverified.

## 2026-12-30 pass

Live readings: L = W, height minimum 20.6 mm, kraft 120 g and custom art greyed, corrugated N/F/E/B + custom 0.8–3 mm on (C/BE/A and multiwall greyed), bleed 3 paper / 5 corrugated, custom white at the 160 mm cube 664.5 × 471.75 at 0.2 mm and 664 × 471 at 0.8 mm. Parametric glue tiers by L (13/16/25/35/45) matched a 9-size sweep exactly; those rows are recorded in [party-112030-range.json](../../resources/js/lib/dieline/reference/party-112030-range.json) as a note, not as invented readings, with [party112030Range.test.ts](../../resources/js/lib/dieline/party112030Range.test.ts) covering the fixture rows, custom mids (overall `472 − 1.25t` high at 160 mm, bleed by stock at 0.8 mm), the size sweep formula, stock states and Flap Details at changed size/caliper.

Fixed in this pass: custom art and multiwall grades greyed in `boxStock` (multiwall was hidden by the picker leak guard), parametric bleed by stock in the generator, `resolveFlaps` and Flap Details (custom corrugated at 0.8 mm took the paper 3 mm), stock identity kept after a flap edit, Flap Details glue/slot/BR following the drawn tiers instead of the 160 mm seed, and the 20.6 mm height minimum converted in inches.

Not checked: last-wall trim switch between 0.55 and 0.8 mm custom paper, cut/crease totals at changed sizes, inner/outer modes, inches on Pacdora, 3D at swept sizes, editor visual after rebuild.
