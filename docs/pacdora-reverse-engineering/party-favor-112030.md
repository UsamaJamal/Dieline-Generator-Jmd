# Party Favor Box 112030 — board thickness

- Local style: `reverse-tuck` with `options.partyFavor`, snap-lock bottom (`styles/tuck.ts` party branch, `styles/partyFavorReference.ts`; bottom from shared `styles/options.ts`)
- Pacdora: https://www.pacdora.com/dielines-detail/custom-dimensions-party-favor-box-gift-box-dieline-112030 (ID 112030)
- Units mm, "Manufacture dimensions", 160 × 160 × 160, default 350g white paperboard 0.5 mm
- Reference export: `resources/js/fixtures/dielines/party-favor-112030-160x160x160-white-350g-0.5mm-reference.dxf` (and the earlier `party-favor-160.json`)
- Stocks offered: White Paperboard, Kraft Paperboard, Art Paper, Corrugated N / F / E / B / custom; C-flute and thicker disabled.

## Problem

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

## Live editor follow-up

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
